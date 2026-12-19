// SurgTrack icon: pure timeline/pose maths (no DOM, no three.js). poseAt(t)
// writes every number the SVG needs into a preallocated SurgPose; surgtrack.ts
// applies them as attributes. Coordinates are in the 640x400 viewBox (the
// operating-room side is drawn inside a fixed 1.1x scale group in surgtrack.ts).
//
// Story (PERIOD s): a stick-figure surgeon with a head camera works on the field
// while the inset shows the egocentric view, a 7x7 point grid and a box locked
// on the field (an assistant reaches in once) -> the surgeon looks up at the
// lamp: the view swings off the table, the field slides out of the inset, the
// points scatter and fade, the box freezes dashed ("lost") -> the surgeon looks
// back; a heatmap glow re-finds the field (relocaliser), the points re-seed on
// the grid and the box snaps back -> hold, repeat.

import { envelope, lerp, rng, smooth } from './kit.ts';

export const PERIOD = 11;
/** Poster / reduced-motion time: tracking, with the assistant's hand in. */
export const STILL = 2.3;
export const GRID = 7;
export const N_PTS = GRID * GRID;

export type Phase = 'tracking' | 'lost' | 'relocalising' | 'locked';

// ---- timeline (s) ----
const TURN_A = 3.6, TURN_B = 4.5; // head turns away
const BACK_A = 5.8, BACK_B = 6.8; // head turns back
const LOST_T = 3.9; // tracker gives up (points freeze + scatter)
const RELOC_T = 6.5; // heatmap starts
const RESEED_T = 7.0; // first re-seeded point
const SNAP_A = 7.55, SNAP_B = 7.8; // box snaps back
const LOCK_T = 8.0;

export function phaseAt(time: number): Phase {
  const t = wrap(time);
  if (t < LOST_T) return 'tracking';
  if (t < RELOC_T) return 'lost';
  if (t < LOCK_T) return 'relocalising';
  return 'locked';
}

const wrap = (t: number) => ((t % PERIOD) + PERIOD) % PERIOD;
const TAU = Math.PI * 2;
const W = TAU / PERIOD; // one cycle per loop: any integer multiple closes the loop
const RAD = Math.PI / 180;

// ---- fixed layout ----
export const LAYOUT = {
  neck: [286, 196] as const,
  hip: [316, 268] as const,
  footL: [302, 352] as const,
  footR: [332, 352] as const,
  headR: 13,
  field: [180, 264] as const, // surgical field on the patient (world view)
  inset: { x: 372, y: 52, w: 248, h: 186, r: 12 },
  strip: { x0: 384, x1: 608, y: 262 }, // tracking timeline under the inset
  lostSpan: [LOST_T / PERIOD, LOCK_T / PERIOD] as const,
  // field-local 7x7 grid extents inside the field oval
  gridHalf: [42, 24] as const,
  boxHalf: [74, 47] as const,
};
const HEAD_OFF = [-10, -16]; // head centre from neck
const CAM_R = 15, CAM_ANG = 40; // camera sits on the forehead, CAM_ANG deg from gaze towards the crown
const INSET_CX = LAYOUT.inset.x + LAYOUT.inset.w / 2;
const INSET_CY = LAYOUT.inset.y + LAYOUT.inset.h / 2 + 4;
const TURN = 70; // deg the head turns away
const SLIDE_X = 3.3, SLIDE_Y = 2.5; // inset px per deg of head turn
const ARM = 56, ASST_ARM = 35;

// Base gaze: camera -> field, computed once so the cone lands on the field.
const BASE_GAZE = (() => {
  let g = 135;
  for (let k = 0; k < 4; k++) {
    const hx = LAYOUT.neck[0] + HEAD_OFF[0], hy = LAYOUT.neck[1] + HEAD_OFF[1];
    const cx = hx + CAM_R * Math.cos((g + CAM_ANG) * RAD), cy = hy + CAM_R * Math.sin((g + CAM_ANG) * RAD);
    g = Math.atan2(LAYOUT.field[1] - cy, LAYOUT.field[0] - cx) / RAD;
  }
  return g;
})();

// Per-point scatter direction/speed and jitter phase (deterministic).
const SCAT = new Float64Array(N_PTS * 3);
{
  const r = rng(0x5eed7);
  for (let i = 0; i < N_PTS; i++) {
    const a = r() * TAU;
    const s = 14 + r() * 26;
    SCAT[3 * i] = Math.cos(a) * s;
    SCAT[3 * i + 1] = Math.sin(a) * s * 0.8 + 10; // and sag a little
    SCAT[3 * i + 2] = r() * TAU;
  }
}

export interface SurgPose {
  phase: Phase;
  // surgeon
  baseGaze: number; gaze: number; // deg
  neckX: number; neckY: number;
  headX: number; headY: number;
  camX: number; camY: number;
  coneAX: number; coneAY: number; coneBX: number; coneBY: number;
  shX: number; shY: number;
  el1X: number; el1Y: number; hand1X: number; hand1Y: number; tip1X: number; tip1Y: number;
  el2X: number; el2Y: number; hand2X: number; hand2Y: number; tip2X: number; tip2Y: number;
  breath: number; // patient chest rise, px
  // assistant (far side of the table, reaches in once)
  asst: number; // 0..1 reach
  aHeadX: number; aHeadY: number; aShX: number; aShY: number;
  aElX: number; aElY: number; aHandX: number; aHandY: number; aTipX: number; aTipY: number;
  // inset (egocentric view)
  fieldX: number; fieldY: number; // field centre in the inset
  instX: number; instY: number; // instrument tip, field-local
  retract: number; // assistant retractor in view, 0..1
  pts: Float64Array; // N_PTS x (x, y, alpha, radius scale)
  boxX: number; boxY: number; boxAlpha: number; boxDashed: boolean;
  glow: number; // relocaliser heatmap 0..1
  lost: number; // 0..1
  rec: number; // REC dot opacity
  play: number; // 0..1 position in the loop
}

export function createPose(): SurgPose {
  return {
    phase: 'tracking', baseGaze: BASE_GAZE, gaze: BASE_GAZE,
    neckX: 0, neckY: 0, headX: 0, headY: 0, camX: 0, camY: 0,
    coneAX: 0, coneAY: 0, coneBX: 0, coneBY: 0, shX: 0, shY: 0,
    el1X: 0, el1Y: 0, hand1X: 0, hand1Y: 0, tip1X: 0, tip1Y: 0,
    el2X: 0, el2Y: 0, hand2X: 0, hand2Y: 0, tip2X: 0, tip2Y: 0,
    breath: 0, asst: 0, aHeadX: 0, aHeadY: 0, aShX: 0, aShY: 0,
    aElX: 0, aElY: 0, aHandX: 0, aHandY: 0, aTipX: 0, aTipY: 0,
    fieldX: 0, fieldY: 0, instX: 0, instY: 0, retract: 0,
    pts: new Float64Array(N_PTS * 4),
    boxX: 0, boxY: 0, boxAlpha: 1, boxDashed: false,
    glow: 0, lost: 0, rec: 1, play: 0,
  };
}

const turnAt = (t: number) => smooth(TURN_A, TURN_B, t) * (1 - smooth(BACK_A, BACK_B, t));
const swayAt = (t: number) => 2.6 * Math.sin(3 * W * t) + 1.2 * Math.sin(5 * W * t + 1);
const gazeAt = (t: number) => BASE_GAZE + swayAt(t) + TURN * turnAt(t);
const fieldXAt = (t: number) => INSET_CX + SLIDE_X * (gazeAt(t) - BASE_GAZE);
const fieldYAt = (t: number) => INSET_CY + SLIDE_Y * (gazeAt(t) - BASE_GAZE);
const ANCHOR_X = fieldXAt(LOST_T), ANCHOR_Y = fieldYAt(LOST_T); // where the tracker last saw the field

/** Two-link arm with equal links; writes the elbow (bent towards +y). Returns elbow via out fields. */
function elbow(sx: number, sy: number, hx: number, hy: number, L: number, p: SurgPose, which: 1 | 2 | 3): void {
  const dx = hx - sx, dy = hy - sy;
  const d = Math.min(Math.hypot(dx, dy), 2 * L - 0.01);
  const phi = Math.atan2(dy, dx);
  const a = Math.acos(d / (2 * L));
  // pick the bend whose elbow sits lower (larger y)
  const e1 = phi - a, e2 = phi + a;
  const ang = Math.sin(e1) >= Math.sin(e2) ? e1 : e2;
  const ex = sx + L * Math.cos(ang), ey = sy + L * Math.sin(ang);
  if (which === 1) { p.el1X = ex; p.el1Y = ey; }
  else if (which === 2) { p.el2X = ex; p.el2Y = ey; }
  else { p.aElX = ex; p.aElY = ey; }
}

export function poseAt(time: number, p: SurgPose): SurgPose {
  const t = wrap(time);
  p.phase = phaseAt(t);
  p.play = t / PERIOD;

  // ---- surgeon ----
  const g = gazeAt(t);
  p.gaze = g;
  p.baseGaze = BASE_GAZE;
  const bob = Math.sin(4 * W * t);
  p.neckX = LAYOUT.neck[0] + 1.2 * Math.sin(3 * W * t);
  p.neckY = LAYOUT.neck[1] + 0.8 * bob;
  p.headX = p.neckX + HEAD_OFF[0];
  p.headY = p.neckY + HEAD_OFF[1];
  const ca = (g + CAM_ANG) * RAD;
  p.camX = p.headX + CAM_R * Math.cos(ca);
  p.camY = p.headY + CAM_R * Math.sin(ca);
  const coneLen = 128, half = 13 * RAD, gr = g * RAD;
  p.coneAX = p.camX + coneLen * Math.cos(gr - half);
  p.coneAY = p.camY + coneLen * Math.sin(gr - half);
  p.coneBX = p.camX + coneLen * Math.cos(gr + half);
  p.coneBY = p.camY + coneLen * Math.sin(gr + half);
  p.shX = p.neckX + 3;
  p.shY = p.neckY + 7;
  // hands work at the field: small loops in sync with the inset instrument
  const u = 2 * W * t;
  p.hand1X = 200 + 4 * Math.sin(u);
  p.hand1Y = 251 + 2 * Math.sin(2 * u);
  p.tip1X = p.hand1X - 18;
  p.tip1Y = p.hand1Y + 11;
  p.hand2X = 224 + 2 * Math.sin(3 * W * t + 2);
  p.hand2Y = 247 + 1.5 * Math.sin(5 * W * t);
  p.tip2X = p.hand2X - 15;
  p.tip2Y = p.hand2Y + 13;
  elbow(p.shX, p.shY, p.hand1X, p.hand1Y, ARM, p, 1);
  elbow(p.shX + 4, p.shY + 2, p.hand2X, p.hand2Y, ARM, p, 2);
  p.breath = 1.8 * (0.5 - 0.5 * Math.cos(4 * W * t));

  // ---- assistant: across the table, reaches in once with a retractor ----
  const e = envelope(t, 0.9, 1.8, 2.9, 3.6);
  p.asst = e;
  p.aHeadX = 100 + 2 * e; p.aHeadY = 205 + 3 * e + 0.6 * bob;
  p.aShX = 107 + 2 * e; p.aShY = 226 + 2 * e + 0.6 * bob;
  p.aHandX = lerp(124, 158, e);
  p.aHandY = lerp(252, 266, e) + 1.2 * Math.sin(6 * W * t) * e;
  p.aTipX = p.aHandX + 12;
  p.aTipY = p.aHandY + 3;
  elbow(p.aShX, p.aShY, p.aHandX, p.aHandY, ASST_ARM, p, 3);

  // ---- inset ----
  p.fieldX = fieldXAt(t);
  p.fieldY = fieldYAt(t);
  p.instX = 20 + 9 * Math.sin(u);
  p.instY = -2 + 5 * Math.sin(2 * u);
  p.retract = e;

  const lost = smooth(LOST_T, LOST_T + 0.8, t) * (1 - smooth(RESEED_T - 0.6, RESEED_T, t));
  p.lost = lost;
  const fadeOld = smooth(RELOC_T - 0.1, RESEED_T - 0.1, t);
  const scat = smooth(LOST_T, LOST_T + 1.6, t);
  const ghx = LAYOUT.gridHalf[0], ghy = LAYOUT.gridHalf[1]; // no destructuring: no per-frame iterator
  for (let i = 0; i < N_PTS; i++) {
    const gx = -ghx + (2 * ghx * (i % GRID)) / (GRID - 1);
    const gy = -ghy + (2 * ghy * Math.floor(i / GRID)) / (GRID - 1);
    const ph = SCAT[3 * i + 2];
    const jx = 0.6 * Math.sin(5 * W * t + ph), jy = 0.6 * Math.cos(4 * W * t + ph);
    const o = 4 * i;
    if (t < RESEED_T) {
      // tracked, then frozen where last seen and scattering
      const k = smooth(LOST_T, LOST_T + 0.5, t);
      p.pts[o] = lerp(p.fieldX, ANCHOR_X, k) + gx + jx + scat * SCAT[3 * i];
      p.pts[o + 1] = lerp(p.fieldY, ANCHOR_Y, k) + gy + jy + scat * SCAT[3 * i + 1];
      p.pts[o + 2] = (1 - 0.72 * smooth(LOST_T, LOST_T + 1.2, t)) * (1 - fadeOld);
      p.pts[o + 3] = 1 - 0.3 * scat;
    } else {
      // re-seeded on the grid by the relocaliser, staggered
      const s0 = RESEED_T + 0.012 * i;
      const re = smooth(s0, s0 + 0.35, t);
      p.pts[o] = p.fieldX + gx + jx;
      p.pts[o + 1] = p.fieldY + gy + jy;
      p.pts[o + 2] = re;
      p.pts[o + 3] = 1 + 0.9 * (1 - re) * re * 4; // pop
    }
  }

  // box: follows while tracking, freezes dashed when lost, snaps back on relock
  const frozen = smooth(LOST_T, LOST_T + 0.15, t) * (1 - smooth(SNAP_A, SNAP_B, t));
  p.boxX = lerp(p.fieldX, ANCHOR_X, frozen);
  p.boxY = lerp(p.fieldY, ANCHOR_Y, frozen);
  p.boxDashed = t >= LOST_T + 0.1 && t < SNAP_A + 0.1;
  p.boxAlpha = 1 - 0.5 * frozen;

  p.glow = envelope(t, RELOC_T, RELOC_T + 0.6, LOCK_T - 0.1, LOCK_T + 0.8);
  // REC blinks once per second-ish (11 blinks per loop)
  p.rec = Math.sin(11 * W * t) > -0.2 ? 1 : 0.25;
  return p;
}
