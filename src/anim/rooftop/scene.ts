// Home hero "Night shift on the roof": pure layout + timeline maths (no DOM).
// stateAt(t, s) writes every number the SVG needs into a preallocated RoofState;
// hero.ts applies them as attributes. Coordinates are in a 1020 x 400 viewBox.
//
// Story: someone sits on a lookout platform on a hospital roof, a ukulele beside
// them. A small dish follows a spacecraft crossing the sky on a gentle arc; a
// tracker's corner brackets lock onto it. Once per pass the craft slips behind a
// cloud: the brackets freeze, go dashed ("lost"), then re-acquire with a small
// pulse when it comes out. After the pass the dish slews back and waits. Wind
// runs on its own slow cycles across the trees, leaves, a curtain and the clouds.
//
// Time t is a plain, unbounded clock in seconds. The craft cycle repeats every
// PERIOD; the ambient cycles (wind, clouds, leaves, birds, stars) are continuous
// in t, so nothing ever snaps.

import { clamp01, envelope, lerp, rng, smooth } from '../icons/kit.ts';

export const W = 1020;
export const H = 400;
/** The sky continues above y = 0 up to TOP (the window is ~2.1:1). */
export const TOP = -86;
export const PERIOD = 36;
/** Craft is in the sky for the first PASS seconds of each period. */
export const PASS = 26;
/** Poster / reduced-motion time: tracking, craft high in the sky. */
export const STILL = 14.2;

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

export type Phase = 'idle' | 'acquiring' | 'tracking' | 'lost' | 'reacquired';
export type Detail = 'full' | 'lite';

// ---------------------------------------------------------------- layout ----

/** Craft arc: u in [0,1] runs left to right. */
export const ARC = { x0: 40, x1: 980, base: 168, lift: 140 };
export const arcX = (u: number) => ARC.x0 + (ARC.x1 - ARC.x0) * u;
export const arcY = (u: number) => ARC.base - ARC.lift * Math.sin(Math.PI * clamp01(u));

/** Hospital block (front face) and its roof. */
export const BUILDING = { x0: 590, x1: 830, roof: 196, dx: 22, dy: -20 };
/** Dish pivot on the roof edge, next to the lookout platform. */
export const DISH = { x: 608, y: 170 };
/** Seated figure: hip, shoulder, head centre (facing left, legs over the edge). */
export const FIG = { hipX: 554, hipY: 193, scale: 1.5, headX: 555.5, headY: 146.5 };

/** The one cloud the craft passes behind (centre of its flat base, ellipse radii). */
export const CLOUD = { cx: 394, base: 66, rx: 80, ry: 54 };
const cloudDX = (t: number) => 5 * Math.sin((TAU * t) / PERIOD);
const cloudDY = (t: number) => 1.4 * Math.sin((2 * TAU * t) / PERIOD);
/** Conservative "fully hidden" test: the craft (radius `m`) is inside the cloud body. */
export function insideCloud(x: number, y: number, t: number, m = 12): boolean {
  const cx = CLOUD.cx + cloudDX(t), b = CLOUD.base + cloudDY(t);
  if (y > b - m) return false;
  const nx = (x - cx) / (CLOUD.rx - m), ny = (y - b) / (CLOUD.ry - m);
  return nx * nx + ny * ny < 1;
}

const uAt = (tc: number) => tc / PASS; // craft position along the arc (unclamped)

// Lost window, found from the geometry so the story always matches the drawing.
const [HIDE_A, HIDE_B, CLEAR] = (() => {
  let a = -1, b = -1, c = -1;
  for (let tc = 0; tc < PASS; tc += 0.01) {
    const u = uAt(tc);
    const inside = insideCloud(arcX(u), arcY(u), tc);
    if (inside && a < 0) a = tc;
    if (inside) b = tc;
    // clear of the drawn (scalloped) outline as well
    if (b > 0 && c < 0 && tc > b && !insideCloud(arcX(u), arcY(u), tc, -14)) c = tc;
  }
  if (a < 0 || c < 0) throw new Error('rooftop: craft never passes behind the cloud');
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return [r2(a), r2(b), r2(c)];
})();
/** Phase boundaries (s within the period). */
export const T = {
  acqA: 1.2, acqB: 2.4, // brackets lock on
  lost: HIDE_A + 0.15, // brackets give up shortly after the craft is fully hidden
  hideEnd: HIDE_B, // craft starts to reappear
  reacq: CLEAR + 0.1, // brackets snap back once the craft is clear of the cloud
  pulse: 1.4, // length of the re-acquire pulse
  endA: PASS - 2.6, endB: PASS - 1.2, // brackets let go near the right edge
  slewA: PASS + 1, slewB: PERIOD - 1.5, // dish slews back to the start
};

export function phaseAt(time: number): Phase {
  const t = wrap(time);
  if (t < T.acqA || t >= T.endB) return 'idle';
  if (t < T.acqB) return 'acquiring';
  if (t >= T.lost && t < T.reacq) return 'lost';
  if (t >= T.reacq && t < T.reacq + T.pulse) return 'reacquired';
  return 'tracking';
}

const wrap = (t: number) => ((t % PERIOD) + PERIOD) % PERIOD;
const frac = (x: number) => x - Math.floor(x);

// A few light, open trees behind the meadow. Base point (x, y) = foot of the trunk.
export interface Tree { x: number; y: number; w: number; h: number; seed: number }
export const TREES: Tree[] = [
  { x: 92, y: 322, w: 74, h: 96, seed: 11 },
  { x: 236, y: 318, w: 50, h: 62, seed: 23 },
  { x: 352, y: 317, w: 36, h: 42, seed: 31 },
  { x: 478, y: 320, w: 60, h: 78, seed: 47 },
  { x: 894, y: 322, w: 68, h: 88, seed: 59 },
  { x: 990, y: 320, w: 46, h: 58, seed: 61 },
];
export const N_TREES = TREES.length;

// The meadow: clumps of thin stems in three depths, densest along the bottom edge.
// Each clump bends from its base as one (skewX); the wind wave rolls across them.
export type ClumpKind = 'grass' | 'oat' | 'reed' | 'umbel' | 'puff' | 'fern';
export interface Clump { x: number; y: number; depth: 0 | 1 | 2; kind: ClumpKind; h: number; seed: number; flowers: number; lite: boolean }
export const CLUMPS: Clump[] = (() => {
  const r = rng(0x3eadd0);
  const out: Clump[] = [];
  const layer = (depth: 0 | 1 | 2, y0: number, y1: number, step: number, h0: number, h1: number, pFlower: number) => {
    let n = 0;
    for (let x = -24 + r() * step; x < W + 24; x += step * (0.6 + r() * 0.8)) {
      const k = r();
      const kind: ClumpKind = k < 0.44 ? 'grass' : k < 0.61 ? 'oat' : k < 0.71 ? 'reed' : k < 0.84 ? 'umbel' : k < 0.94 ? 'puff' : 'fern';
      const flowers = r() < pFlower ? 1 + ((r() * 3) | 0) : 0;
      out.push({
        x: Math.round(x), y: Math.round(y0 + r() * (y1 - y0)), depth, kind, h: h0 + r() * (h1 - h0), seed: (r() * 1e6) | 0, flowers,
        lite: depth === 2 ? n % 3 === 2 : n % 2 === 1,
      });
      n++;
    }
  };
  layer(0, 318, 328, 27, 12, 24, 0.1);
  layer(1, 338, 354, 19, 26, 54, 0.18);
  layer(2, 386, 404, 15, 46, 100, 0.2);
  return out;
})();
export const N_CLUMPS = CLUMPS.length;

/** Drifting low clouds (behind the building, below the craft's arc). */
export const DRIFT = [
  { x0: 120, y: 214, w: 120, h: 22, v: 4.2 },
  { x0: 560, y: 236, w: 90, h: 17, v: 5.6 },
  { x0: 920, y: 200, w: 70, h: 14, v: 3.4 },
] as const;
const DRIFT_SPAN = W + 320;

/** Windows on the front face: 6 columns x 4 rows (the bottom row hides in the trees). */
export const WINDOWS = (() => {
  const r = rng(0x11d);
  const out: { x: number; y: number; lit: boolean; open: boolean; flicker: boolean }[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const open = row === 1 && col === 2;
      const flicker = row === 0 && col === 4;
      out.push({ x: 606 + 31 * col, y: 212 + 30 * row, lit: open || flicker || r() < 0.34, open, flicker });
    }
  }
  return out;
})();

export const MAX_STARS = 46;
/** Sun (day) / moon (night) centre height. */
export const MOON_Y = 18;
export const MAX_LEAVES = 7;
export const N_BIRDS = 2;
export const counts = (d: Detail) => (d === 'lite' ? { stars: 22, leaves: 3 } : { stars: MAX_STARS, leaves: MAX_LEAVES });

export const STARS = (() => {
  const r = rng(0x5a75);
  const out = new Float64Array(MAX_STARS * 5); // x, y, r, period, phase
  let i = 0, guard = 0;
  while (i < MAX_STARS && guard++ < 5000) {
    const x = 40 + r() * 940, y = TOP + 26 + r() * 280;
    const rr = r(), per = 3 + r() * 5, ph = r() * TAU;
    if (x > BUILDING.x0 - 70 && x < BUILDING.x1 + 40 && y > 118) continue; // not over the roof
    if (y > 236 - (x < 560 ? 0 : 40)) continue;
    if (Math.hypot(x - 905, y - MOON_Y) < 34) continue; // moon
    out.set([x, y, 0.55 + rr * 0.75, per, ph], 5 * i);
    i++;
  }
  return out;
})();

const LEAF = (() => {
  const r = rng(0x1eaf);
  const out = new Float64Array(MAX_LEAVES * 5); // period, offset, y0, spin, phase
  for (let i = 0; i < MAX_LEAVES; i++) {
    out.set([17 + r() * 13, r() * 40, 210 + r() * 120, (r() < 0.5 ? -1 : 1) * (260 + r() * 300), r() * TAU], 5 * i);
  }
  return out;
})();

// Dish angles (deg, screen) at the ends of the pass, to wait and slew between.
const dishAngleTo = (x: number, y: number) => Math.atan2(y - DISH.y, x - DISH.x) * DEG;
const A_START = dishAngleTo(arcX(uAt(T.acqA)), arcY(uAt(T.acqA)));
const A_END = dishAngleTo(arcX(uAt(T.endB)), arcY(uAt(T.endB)));
const LOST_X = arcX(uAt(T.lost)), LOST_Y = arcY(uAt(T.lost));

// ------------------------------------------------------------------ state ----

export interface RoofState {
  phase: Phase;
  // craft cycle (repeats every PERIOD)
  craftX: number; craftY: number; craftA: number; craftRot: number;
  trail: number; trailA: number; // revealed x of the dotted path, its opacity
  brX: number; brY: number; brS: number; brA: number; brDashed: boolean;
  pulseR: number; pulseA: number;
  dish: number; // deg
  beamLen: number; beamA: number;
  gaze: number; // figure's gaze, deg (180 = looking left)
  cloudX: number; cloudY: number; // occluding cloud offset
  // ambient (continuous in t)
  wind: number; // 0..1 gust strength at the figure, for the curtain
  skew: Float64Array; // per tree: lean from the trunk base, deg
  rock: Float64Array; // per tree: canopy rocking about the crown centre, deg
  sway: Float64Array; // per meadow clump, deg
  drift: Float64Array; // per drifting cloud x
  leaves: Float64Array; // per leaf: x, y, rot, alpha
  birds: Float64Array; // per bird: x, y, wing (0..1), alpha
  stars: Float64Array; // per star alpha
  legA: number; legB: number; // deg
  curtain: number; // -1..1
  flicker: number; // 0..1, one window's light
}

export function createState(): RoofState {
  return {
    phase: 'idle', craftX: 0, craftY: 0, craftA: 0, craftRot: 0, trail: 0, trailA: 0,
    brX: 0, brY: 0, brS: 1, brA: 0, brDashed: false, pulseR: 0, pulseA: 0,
    dish: A_START, beamLen: 0, beamA: 0, gaze: 195, cloudX: 0, cloudY: 0,
    wind: 0, skew: new Float64Array(N_TREES), rock: new Float64Array(N_TREES), sway: new Float64Array(N_CLUMPS), drift: new Float64Array(DRIFT.length),
    leaves: new Float64Array(MAX_LEAVES * 4), birds: new Float64Array(N_BIRDS * 4),
    stars: new Float64Array(MAX_STARS), legA: 0, legB: 0, curtain: 0, flicker: 1,
  };
}

/** Wind strength (0..1) at x: two slow waves travelling left to right. */
export const windAt = (x: number, t: number) =>
  0.55 + 0.28 * Math.sin(TAU * (t / 11 - x / 760)) + 0.17 * Math.sin(TAU * (t / 4.7 - x / 410) + 1.3);

const STEM_AMP = [6, 9, 12]; // stem lean in deg, far -> near
const TREE_AMP = 8;
const TREE_LAG = 0.8; // s: trees answer the gust a little after the meadow

export function stateAt(time: number, s: RoofState): RoofState {
  const tc = wrap(time);
  s.phase = phaseAt(tc);

  // ---- craft ----
  const u = uAt(tc);
  const uc = clamp01(u);
  s.craftX = arcX(uc);
  s.craftY = arcY(uc);
  s.craftA = u > 1 ? 0 : smooth(0, 0.05, u) * (1 - smooth(0.95, 1, u));
  // heading along the arc (for the craft glyph)
  s.craftRot = Math.atan2(-ARC.lift * Math.PI * Math.cos(Math.PI * uc), ARC.x1 - ARC.x0) * DEG;
  s.trail = s.craftX;
  s.trailA = smooth(0, 1.5, tc) * (1 - smooth(PASS - 0.5, PASS + 3, tc));
  s.cloudX = cloudDX(time);
  s.cloudY = cloudDY(time);

  // ---- brackets: lock on, follow, freeze dashed when lost, snap back with a pulse ----
  const lockIn = smooth(T.acqA, T.acqB, tc);
  const letGo = smooth(T.endA, T.endB, tc);
  const frozen = smooth(T.lost - 0.05, T.lost + 0.1, tc) * (1 - smooth(T.reacq, T.reacq + 0.45, tc));
  s.brX = lerp(s.craftX, LOST_X, frozen);
  s.brY = lerp(s.craftY, LOST_Y, frozen);
  const doubt = smooth(T.lost, T.reacq, tc) * (1 - smooth(T.reacq, T.reacq + 0.45, tc));
  s.brS = 1 + 0.9 * (1 - lockIn) + 0.3 * doubt + 0.25 * letGo;
  s.brA = lockIn * (1 - letGo) * (1 - 0.4 * frozen);
  s.brDashed = tc >= T.lost && tc < T.reacq + 0.1;
  const k = clamp01((tc - T.reacq) / T.pulse);
  const pulsing = tc >= T.reacq && tc < T.reacq + T.pulse;
  s.pulseR = pulsing ? 16 + 26 * (1 - (1 - k) * (1 - k)) : 0;
  s.pulseA = pulsing ? 0.85 * (1 - k) * smooth(0, 0.05, k) : 0;

  // ---- dish: follows the brackets during the pass, then slews back and waits ----
  if (tc < T.acqA) s.dish = A_START;
  else if (tc <= T.endB) s.dish = dishAngleTo(s.brX, s.brY);
  else s.dish = lerp(A_END, A_START, smooth(T.slewA, T.slewB, tc));
  const dx = s.brX - DISH.x, dy = s.brY - DISH.y;
  s.beamLen = Math.max(20, Math.hypot(dx, dy) - 14);
  s.beamA = s.brA * (1 - 0.55 * frozen);

  // ---- figure: watches the craft, legs swinging slowly ----
  const look = Math.atan2(s.craftY - FIG.headY, s.craftX - FIG.headX) * DEG; // -180..180
  const lookPos = look < 0 ? look + 360 : look; // 180 = left, 270 = straight up
  const want = Math.min(262, Math.max(192, lookPos));
  s.gaze = lerp(196, want, s.craftA);
  s.legA = 7 * Math.sin((TAU * time) / 6.1);
  s.legB = 6 * Math.sin((TAU * time) / 6.1 + 2.1);

  // ---- wind ----
  s.wind = windAt(FIG.hipX, time);
  for (let i = 0; i < N_TREES; i++) {
    const tr = TREES[i];
    const flutter = 0.12 * Math.sin(TAU * time / (1.9 + (tr.seed % 7) * 0.13) + tr.seed);
    const g = windAt(tr.x, time - TREE_LAG);
    s.skew[i] = -TREE_AMP * (g - 0.3 + flutter);
    s.rock[i] = (1 + 2.4 * g) * Math.sin(TAU * time / 3.3 - tr.x / 300 + tr.seed);
  }
  for (let i = 0; i < N_CLUMPS; i++) {
    const c = CLUMPS[i];
    // the wave leans every stem downwind and lets it spring back a little past upright
    const flutter = 0.1 * Math.sin(TAU * time / (1.6 + (c.seed % 9) * 0.11) + c.seed);
    s.sway[i] = -STEM_AMP[c.depth] * (windAt(c.x, time) - 0.3 + flutter);
  }
  for (let i = 0; i < DRIFT.length; i++) {
    const d = DRIFT[i];
    s.drift[i] = frac((d.x0 + 160 + d.v * time) / DRIFT_SPAN) * DRIFT_SPAN - 160;
  }
  for (let i = 0; i < MAX_LEAVES; i++) {
    const o = 5 * i, per = LEAF[o], q = frac((time + LEAF[o + 1]) / per);
    const k2 = q / 0.55; // each leaf crosses in 55% of its period, then rests
    const on = k2 < 1;
    const kk = on ? k2 : 1;
    const lo = 4 * i;
    s.leaves[lo] = -30 + kk * (W + 60);
    s.leaves[lo + 1] = LEAF[o + 2] + 26 * kk + 9 * Math.sin(TAU * kk * 2.2 + LEAF[o + 4]);
    s.leaves[lo + 2] = LEAF[o + 3] * kk + 20 * Math.sin(TAU * kk * 3 + LEAF[o + 4]);
    s.leaves[lo + 3] = on ? envelope(kk, 0.02, 0.1, 0.9, 0.98) : 0;
  }
  // two birds glide across together every ~47 s (day only)
  {
    const q = frac((time + 9) / 47), k3 = q / 0.42, on = k3 < 1, kk = on ? k3 : 1;
    for (let b = 0; b < N_BIRDS; b++) {
      const o = 4 * b;
      s.birds[o] = -40 + kk * (W + 80) - 22 * b;
      s.birds[o + 1] = 132 + 10 * b - 26 * Math.sin(Math.PI * kk) + 3 * Math.sin(TAU * kk * 2 + b);
      const flap = smooth(0.55, 0.9, Math.sin(TAU * time / 5.5 + b * 0.6)); // mostly gliding
      s.birds[o + 2] = 1 - 0.75 * flap * (0.5 + 0.5 * Math.sin(TAU * time * 1.6 + b));
      s.birds[o + 3] = on ? envelope(kk, 0, 0.06, 0.94, 1) : 0;
    }
  }
  for (let i = 0; i < MAX_STARS; i++) {
    const o = 5 * i;
    s.stars[i] = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin((TAU * time) / STARS[o + 3] + STARS[o + 4]));
  }
  s.curtain = Math.sin((TAU * time) / 3.4) * (0.35 + 0.65 * s.wind) + 0.25 * Math.sin((TAU * time) / 1.3);
  const fq = frac(time / 53) * 53;
  s.flicker = 1 - envelope(fq, 21, 21.4, 37, 37.6);
  return s;
}

export const CRAFT_KEYS = [
  'craftX', 'craftY', 'craftA', 'craftRot', 'trail', 'trailA', 'brX', 'brY', 'brS', 'brA',
  'pulseR', 'pulseA', 'dish', 'beamLen', 'beamA', 'gaze',
] as const;
