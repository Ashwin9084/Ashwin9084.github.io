// Procedural point targets for the Slices hero. Everything is built from simple
// primitives (fans, boxes, capsules, ellipsoids, lines) with a seeded PRNG, so
// it is deterministic and needs no model files.
//
// Each shape = body parts + optional group A + optional group B, laid out in that
// index order. Groups are the bits that move during a hold (the docking chaser,
// the surgical instrument, the reticle ...). choreo() describes that motion.

import type { ShapeId } from './timeline';
export type { ShapeId } from './timeline';

export type V3 = [number, number, number];
type Rng = () => number;

function mulberry32(a: number): Rng {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(TAU * r());

// ---------- primitives (all return a point on / in the primitive) ----------

function onEllipsoid(r: Rng, c: V3, rad: V3, upperOnly = false): V3 {
  const u = r() * 2 - 1, th = r() * TAU, s = Math.sqrt(1 - u * u);
  let y = u;
  if (upperOnly) y = Math.abs(u);
  return [c[0] + rad[0] * s * Math.cos(th), c[1] + rad[1] * y, c[2] + rad[2] * s * Math.sin(th)];
}

function onBox(r: Rng, c: V3, h: V3): V3 {
  const areas = [h[1] * h[2], h[0] * h[2], h[0] * h[1]];
  const tot = areas[0] + areas[1] + areas[2];
  let pick = r() * tot, axis = 0;
  while (axis < 2 && pick > areas[axis]) { pick -= areas[axis]; axis++; }
  const p: V3 = [(r() * 2 - 1) * h[0], (r() * 2 - 1) * h[1], (r() * 2 - 1) * h[2]];
  p[axis] = (r() < 0.5 ? -1 : 1) * h[axis];
  return add(c, p);
}

/** Box with emphasised edges: reads as a crisp wireframe-ish solid. */
function onBoxEdgy(r: Rng, c: V3, h: V3, edgeShare = 0.45): V3 {
  if (r() > edgeShare) return onBox(r, c, h);
  const axis = Math.floor(r() * 3) % 3;
  const p: V3 = [(r() < 0.5 ? -1 : 1) * h[0], (r() < 0.5 ? -1 : 1) * h[1], (r() < 0.5 ? -1 : 1) * h[2]];
  p[axis] = (r() * 2 - 1) * h[axis];
  return add(c, p);
}

function basisFor(d: V3): [V3, V3] {
  const a: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm([d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]);
  const v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  return [u, v];
}

function onCapsule(r: Rng, p0: V3, p1: V3, rad0: number, rad1 = rad0): V3 {
  const d: V3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const [u, v] = basisFor(norm(d));
  const t = r(), th = r() * TAU, rr = lerp(rad0, rad1, t);
  const c = lerp3(p0, p1, t);
  return add(c, add(scale(u, Math.cos(th) * rr), scale(v, Math.sin(th) * rr)));
}

/** Point on a polyline of capsules (for tails, limbs). */
function onChain(r: Rng, pts: V3[], rad0: number, rad1: number): V3 {
  const segs = pts.length - 1;
  const i = Math.min(segs - 1, Math.floor(r() * segs));
  return onCapsule(r, pts[i], pts[i + 1], lerp(rad0, rad1, i / segs), lerp(rad0, rad1, (i + 1) / segs));
}

function onSegment(r: Rng, a: V3, b: V3, jitter = 0.002): V3 {
  const t = r();
  return add(lerp3(a, b, t), [gauss(r) * jitter, gauss(r) * jitter, gauss(r) * jitter]);
}

/** Dotted line: points cluster around `dots` evenly spaced beads. */
function onDotted(r: Rng, a: V3, b: V3, dots: number, beadR = 0.004): V3 {
  const t = (Math.floor(r() * dots) + 0.5) / dots;
  return add(lerp3(a, b, t), [gauss(r) * beadR, gauss(r) * beadR, gauss(r) * beadR]);
}

// ---------- rotation helpers ----------

/** Pitch about x (top toward viewer), then yaw about y. */
function bakeV(p: V3, yaw: number, pitch: number): V3 {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y1 = p[1] * cp - p[2] * sp, z1 = p[1] * sp + p[2] * cp;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  return [p[0] * cy + z1 * sy, y1, -p[0] * sy + z1 * cy];
}

/** Row-major rotation matrix about unit axis k by angle a (Rodrigues). */
export function axisAngle(k: V3, a: number): number[] {
  const [x, y, z] = norm(k), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [
    t * x * x + c, t * x * y - s * z, t * x * z + s * y,
    t * x * y + s * z, t * y * y + c, t * y * z - s * x,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c,
  ];
}
const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1];

// ---------- shape specs ----------

interface Part { w: number; tone?: number; raw?: boolean; gen: (r: Rng) => V3 }
interface Spec { yaw: number; pitch: number; s?: number; t?: V3; body: Part[]; a?: Part[]; b?: Part[] }
/** Local -> view space for a point (scale, shift, then rotate). */
const placeP = (sp: Spec, p: V3) => bakeV(add(scale(p, sp.s ?? 1), sp.t ?? [0, 0, 0]), sp.yaw, sp.pitch);
/** Local -> view space for a direction / offset (no shift). */
const placeV = (sp: Spec, v: V3) => bakeV(scale(v, sp.s ?? 1), sp.yaw, sp.pitch);

// SLICES: a freehand sweep of ultrasound fans with a vessel running through them.
const SL = { K: 15, x0: -0.8, x1: 0.8, apex: 0.31, r0: 0.08, r1: 0.7, phi: 0.6 };
function sliceFrame(s: number) {
  return {
    x: lerp(SL.x0, SL.x1, s) + 0.012 * Math.sin(s * 17),
    roll: 0.07 * Math.sin(5.1 * s + 1),
    yaw: 0.06 * Math.sin(3.7 * s + 0.4),
    dy: 0.018 * Math.sin(3.3 * s),
    vy: -0.1 + 0.08 * Math.sin(2.2 * s + 0.3),
    vz: 0.11 * Math.sin(2.8 * s + 0.5),
    vr: 0.085 + 0.025 * Math.sin(4.1 * s),
  };
}
function slicePoint(s: number, y: number, z: number): V3 {
  const f = sliceFrame(s);
  const cr = Math.cos(f.roll), sr = Math.sin(f.roll);
  const y1 = y * cr - z * sr, z1 = y * sr + z * cr;
  const cy = Math.cos(f.yaw), sy = Math.sin(f.yaw);
  return [f.x + z1 * sy, y1 + f.dy, z1 * cy];
}
function fanSample(r: Rng): V3 {
  for (let tries = 0; tries < 40; tries++) {
    const k = Math.floor(r() * SL.K), s = k / (SL.K - 1);
    const rad = Math.sqrt(SL.r0 * SL.r0 + r() * (SL.r1 * SL.r1 - SL.r0 * SL.r0));
    const ph = (r() * 2 - 1) * SL.phi;
    const y = SL.apex - rad * Math.cos(ph), z = rad * Math.sin(ph);
    const f = sliceFrame(s);
    const dv = Math.hypot((y - f.vy) / (f.vr * 0.8), (z - f.vz) / f.vr);
    const layers = 0.5 + 0.5 * Math.sin(rad * 23 + 1.4 * Math.sin(ph * 3 + s * 4));
    let acc = 0.35 + 0.65 * layers;
    if (dv < 1) acc = 0.04;
    else if (dv < 1.3) acc = 1;
    acc *= 1 - 0.45 * smooth(0.5, 0.7, rad); // fade with depth, like attenuation
    if (r() < acc) return slicePoint(s, y, z);
  }
  return slicePoint(0.5, 0, 0);
}
function fanOutline(r: Rng): V3 {
  const k = Math.floor(r() * SL.K), s = k / (SL.K - 1);
  const e = r();
  let rad: number, ph: number;
  if (e < 0.5) { rad = SL.r1; ph = (r() * 2 - 1) * SL.phi; }
  else if (e < 0.62) { rad = SL.r0; ph = (r() * 2 - 1) * SL.phi; }
  else { rad = lerp(SL.r0, SL.r1, r()); ph = (r() < 0.5 ? -1 : 1) * SL.phi; }
  return slicePoint(s, SL.apex - rad * Math.cos(ph), rad * Math.sin(ph));
}
function vesselWall(r: Rng): V3 {
  const s = Math.floor(r() * SL.K) / (SL.K - 1), f = sliceFrame(s), th = r() * TAU;
  return slicePoint(s, f.vy + f.vr * 0.8 * Math.cos(th), f.vz + f.vr * Math.sin(th));
}
// Probe glyph sitting on the last slice's apex (glides in during the hold).
function slicesProbe(r: Rng): V3 {
  const base = slicePoint(1, SL.apex - SL.r0, 0);
  const e = r();
  if (e < 0.45) return add(base, onBoxEdgy(r, [0, 0.035, 0], [0.022, 0.028, 0.085], 0.6));
  if (e < 0.9) return add(base, onCapsule(r, [0, 0.065, 0], [0, 0.14, 0], 0.026, 0.02));
  return add(base, onDotted(r, [0, 0.15, 0], [0, 0.17, 0], 3, 0.003)); // cable
}

// DOCKING: tumbling target with panels and a port; chaser approaches on an arc.
const DK = {
  T: [0.32, 0, 0] as V3,
  port: [0.1, 0, 0] as V3,
  start: [-0.6, 0.17, 0.2] as V3,  // chaser offset at the start of the approach
  ctrl: [-0.12, 0.26, -0.06] as V3, // bezier control (offset space)
  contact: 0.72,
};
const bez = (t: number): V3 => {
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t;
  return [a * DK.start[0] + b * DK.ctrl[0], a * DK.start[1] + b * DK.ctrl[1], a * DK.start[2] + b * DK.ctrl[2]];
};
function panel(r: Rng, x: number, z0: number, z1: number, hy: number): V3 {
  const e = r();
  if (e < 0.55) {
    // cell grid lines: 5 columns x 2 rows
    if (r() < 0.5) { const z = lerp(z0, z1, Math.floor(r() * 6) / 5); return [x, (r() * 2 - 1) * hy, z + gauss(r) * 0.002]; }
    const y = lerp(-hy, hy, Math.floor(r() * 3) / 2);
    return [x, y + gauss(r) * 0.002, lerp(z0, z1, r())];
  }
  return [x + gauss(r) * 0.003, (r() * 2 - 1) * hy, lerp(z0, z1, r())];
}
function onRingX(r: Rng, x0: number, x1: number, rad: number, cy = 0, cz = 0): V3 {
  const th = r() * TAU;
  return [lerp(x0, x1, r()), cy + rad * Math.cos(th), cz + rad * Math.sin(th)];
}

// PROBE (simulator): CPR torso on a table, tracked probe with an AprilTag cube, two webcams.
// Torso = a superellipse slab with a rounded top (reads as a manikin, not a pill).
const PR = { a: 0.55, c: 0.25, b: 0.17, base: -0.17, px: 0.16, table: -0.175 };
const torsoField = (x: number, z: number) => 1 - Math.abs(x / PR.a) ** 4 - Math.abs(z / PR.c) ** 4;
const torsoY = (x: number, z: number) =>
  PR.base + PR.b * Math.pow(Math.max(0, torsoField(x, z)), 0.3) + 0.035 * Math.exp(-((x + 0.24) ** 2) / 0.03) * (1 - Math.abs(z / PR.c));
const torsoTop = (x: number) => torsoY(x, 0);
function torso(r: Rng): V3 {
  if (r() < 0.16) { // rim where the torso meets the table
    const th = r() * TAU, c = Math.cos(th), s = Math.sin(th);
    const k = Math.pow(c ** 4 + s ** 4, -0.25);
    return [PR.a * c * k, PR.base + r() * 0.03, PR.c * s * k];
  }
  for (let i = 0; i < 30; i++) {
    const x = (r() * 2 - 1) * PR.a, z = (r() * 2 - 1) * PR.c;
    if (torsoField(x, z) > 0) return [x, torsoY(x, z), z];
  }
  return [0, torsoY(0, 0), 0];
}
const TAG = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1]; // 4x4 tag bits
function tagCube(r: Rng, c: V3, h: number): V3 {
  const face = Math.floor(r() * 6);
  const axis = face % 3, sign = face < 3 ? 1 : -1;
  let u: number, v: number;
  if (r() < 0.35) { // border
    const t = r() * 2 - 1, side = Math.floor(r() * 4);
    [u, v] = side === 0 ? [t, 1] : side === 1 ? [t, -1] : side === 2 ? [1, t] : [-1, t];
  } else {
    let cell = 0;
    do { cell = Math.floor(r() * 16); } while (!TAG[cell]);
    u = ((cell % 4) + r()) / 4 * 1.5 - 0.75; v = (Math.floor(cell / 4) + r()) / 4 * 1.5 - 0.75;
  }
  const p: V3 = [0, 0, 0];
  p[axis] = sign * h; p[(axis + 1) % 3] = u * h; p[(axis + 2) % 3] = v * h;
  return add(c, p);
}
function frustum(r: Rng, cam: V3, target: V3, len: number, half: number): V3 {
  const d = norm([target[0] - cam[0], target[1] - cam[1], target[2] - cam[2]]);
  const [u, v] = basisFor(d);
  const far = add(cam, scale(d, len));
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => add(far, add(scale(u, a * half * len), scale(v, b * half * len * 0.7))));
  const e = r();
  if (e < 0.12) return onBoxEdgy(r, cam, [0.03, 0.022, 0.022], 0.7);
  if (e < 0.6) { const i = Math.floor(r() * 4); return onDotted(r, cam, corners[i], 14, 0.002); }
  const i = Math.floor(r() * 4); return onDotted(r, corners[i], corners[(i + 1) % 4], 10, 0.002);
}
const PROBE_HEAD: V3 = [PR.px, torsoTop(PR.px), 0];
const CUBE_C: V3 = add(PROBE_HEAD, [0.0, 0.23, 0]);
const PR_VIEW = { yaw: 0.32, pitch: 0.34 };
const CUBE_BAKED = bakeV(CUBE_C, PR_VIEW.yaw, PR_VIEW.pitch);
/** The scan path the probe follows during the hold (offset from PROBE_HEAD in x/z). */
const probePath = (t: number): [number, number] => [0.15 * Math.sin(TAU * t), 0.05 * Math.sin(2 * TAU * t)];
/** Dotted trail of the probe path, drawn on the torso skin. */
function scanTrail(r: Rng): V3 {
  const t = (Math.floor(r() * 46) + 0.5) / 46;
  const [dx, dz] = probePath(t);
  const x = PR.px + dx, z = dz;
  return [x + gauss(r) * 0.003, torsoY(x, z) + 0.006, z + gauss(r) * 0.003];
}
/** Ultrasound fan emanating below the probe face into the torso (x-y plane). */
function probeFan(r: Rng): V3 {
  const apex = add(PROBE_HEAD, [0, 0.005, 0]), R = 0.2, PHI = 0.55;
  const e = r();
  let rad: number, ph: number;
  if (e < 0.4) { rad = R; ph = (r() * 2 - 1) * PHI; }
  else if (e < 0.65) { rad = r() * R; ph = (r() < 0.5 ? -1 : 1) * PHI; }
  else { rad = R * (Math.floor(r() * 4) + 1) / 5; ph = (r() * 2 - 1) * PHI; } // depth arcs
  return add(apex, [rad * Math.sin(ph), -rad * Math.cos(ph), gauss(r) * 0.003]);
}
/** 6-DoF pose triad on the tag cube: three axes with arrow beads at the ends. */
function poseTriad(r: Rng): V3 {
  const axes: V3[] = [[0.16, 0.0, 0.02], [0.0, 0.15, 0.0], [-0.03, 0.0, 0.16]];
  const d = axes[Math.floor(r() * 3)];
  if (r() < 0.25) return add(add(CUBE_C, d), [gauss(r) * 0.008, gauss(r) * 0.008, gauss(r) * 0.008]);
  return onSegment(r, CUBE_C, add(CUBE_C, d), 0.0025);
}
/** Tracking brackets around the cube, in the screen plane (raw view space). */
function cubeBrackets(r: Rng): V3 {
  const c = CUBE_BAKED, h = 0.105, L = 0.04;
  const sx = r() < 0.5 ? -1 : 1, sy = r() < 0.5 ? -1 : 1;
  const t = r() * L;
  return r() < 0.5 ? [c[0] + sx * (h - t), c[1] + sy * h, c[2] + 0.1] : [c[0] + sx * h, c[1] + sy * (h - t), c[2] + 0.1];
}

// SURGERY: egocentric view of a draped field, two instruments, tracked tip + reticle.
const SG = { yaw: 0, pitch: 0.78, y: -0.1, tipR: [0.1, -0.075, -0.03] as V3, tipL: [-0.14, -0.07, 0.03] as V3 };
const inOpening = (x: number, z: number) => (x / 0.38) ** 2 + ((z + 0.02) / 0.24) ** 2;
function tissueY(x: number, z: number) {
  return SG.y - 0.03 + 0.03 * Math.exp(-((x + 0.12) ** 2 + (z - 0.05) ** 2) / 0.02) + 0.025 * Math.exp(-((x - 0.15) ** 2 + (z + 0.06) ** 2) / 0.015);
}
function glove(r: Rng, wrist: V3, dir: number): V3 {
  if (r() < 0.55) return onEllipsoid(r, wrist, [0.09, 0.04, 0.07]);
  const f = Math.floor(r() * 4);
  const base = add(wrist, [-dir * 0.05, 0, -0.04 + f * 0.027]);
  return onCapsule(r, base, add(base, [-dir * 0.07, -0.02, -0.03 + f * 0.01]), 0.012, 0.009);
}
/** Query points of the tracked grid over the surgical field (local coords). */
const SG_GRID = { cols: 7, rows: 4, x0: -0.27, x1: 0.27, z0: -0.17, z1: 0.13 };
const gridPt = (c: number, k: number): V3 => {
  const x = lerp(SG_GRID.x0, SG_GRID.x1, c / (SG_GRID.cols - 1)) + 0.012 * Math.sin(k * 2.1 + c);
  const z = lerp(SG_GRID.z0, SG_GRID.z1, k / (SG_GRID.rows - 1)) + 0.01 * Math.cos(c * 1.7 + k);
  return [x, tissueY(x, z) + 0.012, z];
};
/** Egocentric head motion during the hold (local offset); the scene drifts, tracks stick. */
const surgDrift = (t: number): V3 => [0.07 * Math.sin(TAU * t), 0, 0.04 * Math.sin(2 * TAU * t + 0.6) - 0.04 * Math.sin(0.6)];
/** Tracked points: a bead per query point, a short fading motion trail, faint mesh links. */
function trackedGrid(r: Rng): V3 {
  const c = Math.floor(r() * SG_GRID.cols), k = Math.floor(r() * SG_GRID.rows);
  const p = gridPt(c, k);
  const e = r();
  if (e < 0.5) return add(p, [gauss(r) * 0.007, gauss(r) * 0.003, gauss(r) * 0.007]);
  if (e < 0.8) { // trail: 3 shrinking beads behind the point
    const j = 1 + Math.floor(r() * 3), sz = 0.005 - j * 0.001;
    return add(p, [-0.036 * j + gauss(r) * sz, gauss(r) * 0.002, 0.014 * j + gauss(r) * sz]);
  }
  // mesh links to the right / far neighbour, dotted
  const q = r() < 0.5 && c < SG_GRID.cols - 1 ? gridPt(c + 1, k) : k < SG_GRID.rows - 1 ? gridPt(c, k + 1) : gridPt(c, k - 1);
  return onDotted(r, p, q, 6, 0.002);
}
function surgViewfinder(r: Rng): V3 { // camera frame corners + a REC dot, raw screen space
  const e = r();
  if (e < 0.12) { const th = r() * TAU, rr = Math.sqrt(r()) * 0.016; return [-0.68 + rr * Math.cos(th), 0.29 + rr * Math.sin(th), 0.25]; }
  if (e < 0.22) { // centre crosshair
    const t = (r() * 2 - 1) * 0.03;
    return r() < 0.5 ? [t, 0.0, 0.25] : [0, t, 0.25];
  }
  const cx = r() < 0.5 ? -1 : 1, cy = r() < 0.5 ? -1 : 1, L = 0.13;
  return r() < 0.5 ? [cx * (0.76 - r() * L), cy * 0.36, 0.25] : [cx * 0.76, cy * (0.36 - r() * L), 0.25];
}

// TILES: a whole-slide image (glass slide + tissue) zoomed into a patch grid, one
// column per hospital, each with its own stain (tone) and cell density.
const WS = { cx: -0.5, cy: 0, hx: 0.36, hy: 0.14, zoom: [-0.42, 0.02] as V3, zh: 0.045 };
const blobR = (th: number) => 0.1 * (1 + 0.22 * Math.sin(3 * th + 0.5) + 0.12 * Math.sin(5 * th + 2));
function slideTissue(r: Rng): V3 { // irregular tissue section on the slide
  const th = r() * TAU, R = blobR(th);
  const e = r();
  const rr = e < 0.35 ? R : R * Math.sqrt(r());
  return [WS.cx + 0.07 + 1.5 * rr * Math.cos(th), WS.cy + 0.9 * rr * Math.sin(th) * 0.95, 0];
}
function slideFrame(r: Rng): V3 { // glass outline + hatched label at the left end
  const e = r();
  if (e < 0.7) {
    const t = r() * 2 - 1, side = Math.floor(r() * 4);
    const [u, v] = side === 0 ? [t, 1] : side === 1 ? [t, -1] : side === 2 ? [1, t] : [-1, t];
    return [WS.cx + u * WS.hx, WS.cy + v * WS.hy, 0];
  }
  const x = WS.cx - WS.hx + 0.015 + r() * 0.1, y = (r() * 2 - 1) * (WS.hy - 0.015);
  return [x, Math.round(y * 40) / 40, 0];
}
const TL = { cols: 3, rows: 3, size: 0.17, pitch: 0.2, x0: 0.24 };
const tileC = (col: number, row: number): V3 => [TL.x0 + col * TL.pitch, (1 - row) * TL.pitch, 0.02 * Math.sin(col + row)];
function zoomLines(r: Rng): V3 { // zoom box on the tissue + dotted rays to the grid
  const z = WS.zoom, h = WS.zh, e = r();
  if (e < 0.4) {
    const t = r() * 2 - 1, side = Math.floor(r() * 4);
    const [u, v] = side === 0 ? [t, 1] : side === 1 ? [t, -1] : side === 2 ? [1, t] : [-1, t];
    return [z[0] + u * h, z[1] + v * h, 0];
  }
  const hs = TL.size / 2, g0 = tileC(0, 0), g1 = tileC(0, TL.rows - 1);
  return r() < 0.5
    ? onDotted(r, [z[0] + h, z[1] + h, 0], [g0[0] - hs, g0[1] + hs, 0], 16, 0.003)
    : onDotted(r, [z[0] + h, z[1] - h, 0], [g1[0] - hs, g1[1] - hs, 0], 16, 0.003);
}
const STAIN = [0, 0.5, 1]; // per-hospital tone
function tilePoint(r: Rng): V3 {
  const col = Math.floor(r() * TL.cols), row = Math.floor(r() * TL.rows);
  const c = tileC(col, row), hs = TL.size / 2, tone = STAIN[col];
  const e = r();
  let u: number, v: number;
  if (e < 0.2) { // patch border
    const t = r() * 2 - 1, side = Math.floor(r() * 4);
    [u, v] = side === 0 ? [t, 1] : side === 1 ? [t, -1] : side === 2 ? [1, t] : [-1, t];
    u *= hs; v *= hs;
  } else { // nuclei: ring + dense core, placed from a per-tile hash
    const tr = mulberry32(col * 31 + row * 7 + 3);
    const count = [6, 9, 5][col] + Math.floor(tr() * 3);
    const pick = Math.floor(r() * count);
    for (let i = 0; i < pick; i++) { tr(); tr(); tr(); }
    const nx = (tr() * 2 - 1) * hs * 0.72, ny = (tr() * 2 - 1) * hs * 0.72, nr = [0.022, 0.016, 0.027][col] * (0.8 + 0.4 * tr());
    const th = r() * TAU, rr = r() < 0.55 ? nr : nr * 0.45 * Math.sqrt(r());
    u = nx + rr * Math.cos(th); v = ny + rr * Math.sin(th) * 0.8;
  }
  const p: V3 = [c[0] + clamp(u, -hs, hs), c[1] + clamp(v, -hs, hs), c[2]];
  (p as V3 & { tone?: number }).tone = tone;
  return p;
}
function hospitalMarks(r: Rng): V3 { // 1, 2, 3 dots above each column = hospital id
  const col = Math.floor(r() * TL.cols), k = Math.floor(r() * (col + 1));
  const c = tileC(col, 0);
  const x = c[0] + (k - col / 2) * 0.03, y = c[1] + TL.size / 2 + 0.05;
  const p: V3 = [x + gauss(r) * 0.005, y + gauss(r) * 0.005, 0];
  (p as V3 & { tone?: number }).tone = STAIN[col];
  return p;
}

// CHEETAH: flying-gallop silhouette over a sim floor grid.
const CH = {
  limbs: [
    { pts: [[0.24, -0.02, 0.06], [0.38, -0.18, 0.07], [0.58, -0.26, 0.07]] as V3[], r: [0.034, 0.02] },
    { pts: [[0.22, -0.02, -0.06], [0.33, -0.2, -0.07], [0.5, -0.33, -0.07]] as V3[], r: [0.034, 0.02] },
    { pts: [[-0.26, 0.0, 0.06], [-0.42, -0.16, 0.07], [-0.66, -0.24, 0.07]] as V3[], r: [0.04, 0.02] },
    { pts: [[-0.24, 0.0, -0.06], [-0.38, -0.2, -0.07], [-0.6, -0.34, -0.07]] as V3[], r: [0.04, 0.02] },
  ],
  tail: [[-0.34, 0.09, 0], [-0.5, 0.07, 0], [-0.66, 0.06, 0], [-0.8, 0.1, 0], [-0.88, 0.17, 0]] as V3[],
};

/** Gallop pose. amp 0 is exactly the rest silhouette; floor scrolls by `floor` (grid spacing units). */
interface CheetahPose { cyc: number; amp: number; floor: number }
const CH_REST: CheetahPose = { cyc: 0, amp: 0, floor: 0 };
const CH_GAIT = [0, 0.08, 0.5, 0.6];   // rotary gallop: near/far fore, near/far hind
const CH_GRID = 1.9 / 13;

function rotXY(p: V3, c: V3, a: number): V3 {
  const dx = p[0] - c[0], dy = p[1] - c[1], cs = Math.cos(a), sn = Math.sin(a);
  return [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs, p[2]];
}

function cheetahParts(q: CheetahPose): Part[] {
  const ph = q.cyc * TAU;
  const bob = q.amp * 0.025 * Math.sin(2 * ph);
  const up = (p: V3): V3 => [p[0], p[1] + bob, p[2]];
  const limbs = CH.limbs.map((l, k) => {
    const s = Math.sin(ph - CH_GAIT[k] * TAU), fore = k < 2;
    const swing = q.amp * (fore ? 0.55 : 0.5) * (s - (fore ? 0.75 : -0.75)); // 0 at rest = extended flight pose
    const fold = q.amp * 0.9 * Math.max(0, fore ? -s : s) * (fore ? -1 : 1);  // knee folds during recovery
    const hip = l.pts[0], knee = rotXY(l.pts[1], hip, swing);
    const foot = rotXY(rotXY(l.pts[2], hip, swing), knee, fold);
    return { pts: [hip, knee, foot].map(up), r: l.r };
  });
  const tail = CH.tail.map((p, i) => up([p[0], p[1] + q.amp * 0.04 * (i / 4) * Math.sin(ph * 1 - i * 0.7), p[2]]));
  const fx = (x: number) => { // scroll the floor's cross lines backwards, wrapped into the grid
    const v = x - q.floor * CH_GRID + 0.95;
    return ((v % 1.9) + 1.9) % 1.9 - 0.95;
  };
  const e = (c: V3, rad: V3) => (r: Rng) => onEllipsoid(r, up(c), rad);
  return [
    { w: 0.2, gen: e([0.0, 0.06, 0], [0.34, 0.1, 0.09]) },
    { w: 0.1, gen: e([0.21, 0.04, 0], [0.16, 0.12, 0.1]) },
    { w: 0.06, gen: e([-0.25, 0.0, 0], [0.11, 0.1, 0.085]) },
    { w: 0.04, gen: (r) => onCapsule(r, up([0.32, 0.09, 0]), up([0.45, 0.14, 0]), 0.06, 0.045) },
    { w: 0.06, gen: e([0.52, 0.15, 0], [0.08, 0.058, 0.055]) },
    { w: 0.02, gen: e([0.6, 0.125, 0], [0.04, 0.03, 0.03]) },
    { w: 0.01, gen: (r) => onEllipsoid(r, up([0.49, 0.205, r() < 0.5 ? 0.03 : -0.03]), [0.018, 0.02, 0.012]) },
    ...limbs.map((l) => ({ w: 0.065, gen: (r: Rng) => onChain(r, l.pts, l.r[0], l.r[1]) })),
    { w: 0.07, gen: (r) => onChain(r, tail, 0.026, 0.014) },
    { w: 0.18, tone: 1, gen: (r) => { // sim floor grid
      if (r() < 0.6) { const z = lerp(-0.26, 0.26, Math.floor(r() * 5) / 4); return [lerp(-0.95, 0.95, r()), -0.37, z]; }
      const x = lerp(-0.95, 0.95, Math.floor(r() * 14) / 13); return [fx(x), -0.37, lerp(-0.26, 0.26, r())];
    } },
  ];
}

const SPECS: Record<ShapeId, Spec> = {
  slices: {
    yaw: 0.78, pitch: 0.16, s: 0.94, t: [0, 0.015, 0],
    body: [{ w: 0.36, gen: fanSample }, { w: 0.43, gen: fanOutline }, { w: 0.16, gen: vesselWall }],
    a: [{ w: 0.05, tone: 0.35, gen: slicesProbe }],
  },
  docking: {
    yaw: 0.42, pitch: 0.24, s: 1.12, t: [-0.12, 0, 0],
    body: [
      { w: 0.2, gen: (r) => onBoxEdgy(r, DK.T, [0.16, 0.13, 0.13]) },
      { w: 0.24, gen: (r) => panel(r, DK.T[0], 0.17, 0.62, 0.11) },
      { w: 0.24, gen: (r) => panel(r, DK.T[0], -0.17, -0.62, 0.11) },
      { w: 0.03, gen: (r) => onCapsule(r, [DK.T[0], 0, 0.13], [DK.T[0], 0, 0.17], 0.012) },
      { w: 0.03, gen: (r) => onCapsule(r, [DK.T[0], 0, -0.13], [DK.T[0], 0, -0.17], 0.012) },
      { w: 0.06, gen: (r) => { const rho = Math.sqrt(r()) * 0.1, th = r() * TAU; return [0.49 + 5 * rho * rho, 0.02 + rho * Math.cos(th), rho * Math.sin(th)]; } },
      { w: 0.05, gen: (r) => onRingX(r, DK.port[0], 0.16, 0.05) },
    ],
    a: [ // chaser, drawn docked
      { w: 0.06, gen: (r) => onBoxEdgy(r, [-0.05, 0, 0], [0.09, 0.07, 0.07]) },
      { w: 0.02, gen: (r) => onRingX(r, 0.04, DK.port[0], 0.045) },
      { w: 0.03, gen: (r) => panel(r, -0.05, 0.08, 0.27, 0.05) },
      { w: 0.03, gen: (r) => panel(r, -0.05, -0.08, -0.27, 0.05) },
    ],
    b: [{ w: 0.04, tone: 0.2, gen: (r) => { const t = (Math.floor(r() * 26) + 0.5) / 26; return add(add(DK.port, bez(t)), [gauss(r) * 0.004, gauss(r) * 0.004, gauss(r) * 0.004]); } }],
  },
  probe: {
    yaw: PR_VIEW.yaw, pitch: PR_VIEW.pitch,
    body: [
      { w: 0.3, tone: 0.45, gen: torso },
      { w: 0.05, tone: 0.45, gen: (r) => onEllipsoid(r, [-0.7, -0.08, 0], [0.1, 0.095, 0.09]) },
      { w: 0.015, tone: 0.45, gen: (r) => onCapsule(r, [-0.62, -0.09, 0], [-0.53, -0.08, 0], 0.05) },
      { w: 0.1, tone: 1, gen: (r) => {
        if (r() < 0.5) { const z = lerp(-0.36, 0.36, Math.floor(r() * 7) / 6); return [lerp(-0.88, 0.88, r()), PR.table, z]; }
        const x = lerp(-0.88, 0.88, Math.floor(r() * 12) / 11); return [x, PR.table, lerp(-0.36, 0.36, r())];
      } },
      // two webcams whose view rays converge on the tag cube
      { w: 0.065, tone: 0.2, gen: (r) => frustum(r, [-0.62, 0.36, 0.34], CUBE_C, 0.5, 0.3) },
      { w: 0.065, tone: 0.2, gen: (r) => frustum(r, [0.72, 0.38, -0.22], CUBE_C, 0.48, 0.3) },
      { w: 0.05, gen: scanTrail },
    ],
    a: [ // probe + cube + ultrasound fan, sweeps the torso during the hold
      { w: 0.04, gen: (r) => onBoxEdgy(r, add(PROBE_HEAD, [0, 0.03, 0]), [0.03, 0.025, 0.07], 0.6) },
      { w: 0.045, gen: (r) => onCapsule(r, add(PROBE_HEAD, [0, 0.055, 0]), add(PROBE_HEAD, [0, 0.17, 0]), 0.03, 0.024) },
      { w: 0.07, gen: (r) => tagCube(r, CUBE_C, 0.05) },
      { w: 0.07, tone: 0.15, gen: probeFan },
    ],
    b: [ // tracking overlay: pose triad + brackets, accent, rides with the cube
      { w: 0.045, gen: poseTriad },
      { w: 0.035, raw: true, gen: cubeBrackets },
    ],
  },
  surgery: {
    yaw: SG.yaw, pitch: SG.pitch,
    body: [ // the head-camera frame stays fixed on screen
      { w: 0.07, raw: true, gen: surgViewfinder },
    ],
    a: [ // the scene: drape edge, field outline, tissue, one instrument (drifts with the head)
      { w: 0.1, tone: 1, gen: (r) => { // drape, sparse grid, cut-out
        for (let i = 0; i < 30; i++) {
          const x = lerp(-0.85, 0.85, r()), z = lerp(-0.45, 0.5, r());
          if (inOpening(x, z) > 1.2) return r() < 0.5 ? [Math.round(x * 12) / 12, SG.y, z] : [x, SG.y, Math.round(z * 12) / 12];
        }
        return [-0.8, SG.y, 0.45];
      } },
      { w: 0.1, gen: (r) => { const th = r() * TAU; return [0.38 * 1.05 * Math.cos(th), SG.y + 0.005, -0.02 + 0.24 * 1.05 * Math.sin(th)]; } },
      { w: 0.2, tone: 0.6, gen: (r) => { // tissue in the opening
        for (let i = 0; i < 30; i++) {
          const x = (r() * 2 - 1) * 0.38, z = -0.02 + (r() * 2 - 1) * 0.24;
          if (inOpening(x, z) < 1) return [x, tissueY(x, z), z];
        }
        return [0, tissueY(0, 0), 0];
      } },
      { w: 0.05, gen: (r) => onSegment(r, [0.84, 0.07, 0.42], SG.tipR, 0.006) },
      { w: 0.012, gen: (r) => onSegment(r, SG.tipR, add(SG.tipR, [-0.05, -0.005, -0.03]), 0.004) },
      { w: 0.012, gen: (r) => onSegment(r, SG.tipR, add(SG.tipR, [-0.055, -0.005, 0.0]), 0.004) },
      { w: 0.06, gen: (r) => glove(r, [0.88, 0.08, 0.44], 1) },
    ],
    b: [ // tracked points with trails, accent; they stick to the drifting tissue
      { w: 0.22, gen: trackedGrid },
    ],
  },
  tiles: {
    yaw: 0.2, pitch: 0.1, t: [0.08, 0, 0],
    body: [
      { w: 0.14, tone: 0.6, gen: slideFrame },
      { w: 0.22, gen: slideTissue },
      { w: 0.1, tone: 0.3, gen: zoomLines },
      { w: 0.51, gen: tilePoint },
      { w: 0.03, gen: hospitalMarks },
    ],
  },
  cheetah: {
    yaw: 0.26, pitch: 0.1,
    body: cheetahParts(CH_REST),
  },
};

// ---------- layout + sampling ----------

function counts(parts: Part[], n: number, startW: number, totalW: number) {
  let cum = startW;
  return parts.map((p) => { const s = Math.floor((cum / totalW) * n); cum += p.w; return Math.floor((cum / totalW) * n) - s; });
}

function plan(id: ShapeId, n: number) {
  const sp = SPECS[id];
  const groups = [sp.body, sp.a ?? [], sp.b ?? []];
  const total = groups.flat().reduce((s, p) => s + p.w, 0);
  let w = 0;
  const per = groups.map((g) => { const c = counts(g, n, w, total); w += g.reduce((s, p) => s + p.w, 0); return c; });
  const sizes = per.map((c) => c.reduce((s, x) => s + x, 0));
  return { sp, groups, per, sizes };
}

export interface Layout { a: [number, number]; b: [number, number] }

export function shapeLayout(id: ShapeId, n: number): Layout {
  const { sizes } = plan(id, n);
  const a0 = sizes[0], b0 = a0 + sizes[1];
  return { a: [a0, b0], b: [b0, b0 + sizes[2]] };
}

export interface BuiltShape { pos: Float32Array; tone: Float32Array; layout: Layout }

function samplePos(id: ShapeId, n: number, seed: number, body?: Part[]) {
  const { sp, groups, per } = plan(id, n);
  if (body) groups[0] = body;
  const r = mulberry32((seed * 2654435761) ^ hashStr(id));
  const pos = new Float32Array(3 * n);
  let i = 0;
  groups.forEach((g, gi) => g.forEach((part, pi) => {
    for (let k = 0; k < per[gi][pi]; k++, i++) {
      const p = part.gen(r) as V3;
      const q = part.raw ? p : placeP(sp, p);
      pos[3 * i] = clamp(q[0], -1, 1); pos[3 * i + 1] = clamp(q[1], -1, 1); pos[3 * i + 2] = clamp(q[2], -1, 1);
    }
  }));
  return pos;
}

const permCache = new Map<string, number[]>();
function bodyPerm(id: ShapeId, n: number, seed: number): number[] {
  const key = `${id}:${n}:${seed}`;
  let idx = permCache.get(key);
  if (!idx) {
    const pos = samplePos(id, n, seed), m = shapeLayout(id, n).a[0];
    idx = Array.from({ length: m }, (_, j) => j).sort((p, q) => pos[3 * p] - pos[3 * q] || p - q);
    permCache.set(key, idx);
  }
  return idx;
}

/**
 * The cheetah galloping at hold fraction h (0..1) of a hold lasting `holdSec`.
 * Same point identities and order as buildShape('cheetah'), and equal to it at h = 0 and 1.
 */
export function cheetahFrame(n: number, h: number, holdSec: number, seed = 1, out = new Float32Array(3 * n)): Float32Array {
  h = clamp(h, 0, 1);
  const amp = smooth(0, 0.14, h) * (1 - smooth(0.86, 1, h));
  const strides = Math.round(2.4 * holdSec);
  const pos = samplePos('cheetah', n, seed, cheetahParts({ cyc: strides * h, amp, floor: Math.round(3 * holdSec) * smooth(0, 1, h) }));
  const idx = bodyPerm('cheetah', n, seed);
  idx.forEach((src, dst) => { out[3 * dst] = pos[3 * src]; out[3 * dst + 1] = pos[3 * src + 1]; out[3 * dst + 2] = pos[3 * src + 2]; });
  out.set(pos.subarray(3 * idx.length), 3 * idx.length);
  return out;
}

export function buildShape(id: ShapeId, n: number, seed = 1): BuiltShape {
  const { sp, groups, per } = plan(id, n);
  const r = mulberry32((seed * 2654435761) ^ hashStr(id));
  const pos = new Float32Array(3 * n), tone = new Float32Array(n);
  let i = 0;
  groups.forEach((g, gi) => g.forEach((part, pi) => {
    for (let k = 0; k < per[gi][pi]; k++, i++) {
      const p = part.gen(r) as V3 & { tone?: number };
      const q = part.raw ? p : placeP(sp, p);
      pos[3 * i] = clamp(q[0], -1, 1); pos[3 * i + 1] = clamp(q[1], -1, 1); pos[3 * i + 2] = clamp(q[2], -1, 1);
      tone[i] = p.tone ?? part.tone ?? 0;
    }
  }));
  // Sort the body by x so morphs flow left-to-right instead of scrambling.
  const layout = shapeLayout(id, n);
  const m = layout.a[0];
  const idx = Array.from({ length: m }, (_, j) => j).sort((p, q) => pos[3 * p] - pos[3 * q] || p - q);
  const bp = pos.slice(0, 3 * m), bt = tone.slice(0, m);
  idx.forEach((src, dst) => { pos.set(bp.subarray(3 * src, 3 * src + 3), 3 * dst); tone[dst] = bt[src]; });
  return { pos, tone, layout };
}

export function sampleShape(id: ShapeId, n: number, seed = 1): Float32Array {
  return buildShape(id, n, seed).pos;
}

// ---------- hold choreography ----------

export interface SideState {
  offA: V3; offB: V3;
  rot: number[];      // row-major 3x3, applied to body points about `pivot`
  pivot: V3;
  accA: number; accB: number; alphaB: number;
  pulse: [number, number, number, number]; // xyz + intensity of an accent glow
}

const env = (h: number) => smooth(0, 0.12, h) * (1 - smooth(0.88, 1, h));

/** State of a shape's moving parts at hold fraction h (0 = just formed, 1 = about to leave). */
export function choreo(id: ShapeId, h: number): SideState {
  const sp = SPECS[id];
  const bk = (v: V3) => placeV(sp, v);
  const bkP = (p: V3) => placeP(sp, p);
  const s: SideState = { offA: [0, 0, 0], offB: [0, 0, 0], rot: IDENT, pivot: [0, 0, 0], accA: 0, accB: 0, alphaB: 1, pulse: [0, 0, 0, 0] };
  h = clamp(h, 0, 1);
  if (id === 'slices') {
    // The probe sweeps the stack from first slice to last.
    const u = smooth(0.02, 0.85, h);
    s.offA = bk([(SL.x0 - SL.x1) * (1 - u), 0, 0]);
  } else if (id === 'docking') {
    const u = 1 - Math.pow(1 - clamp((h - 0.04) / (DK.contact - 0.04), 0, 1), 2.2); // decelerating approach
    s.offA = h >= DK.contact ? [0, 0, 0] : bk(bez(u));
    const settle = 1 - smooth(0, 0.62, h);
    s.rot = axisAngle(bk([0.25, 1, 0.45]), 0.5 * settle * Math.cos(4.2 * h));
    s.pivot = bkP(DK.T);
    s.alphaB = 0.9 * (1 - smooth(DK.contact, 0.95, h));
    const pw = smooth(DK.contact - 0.02, DK.contact + 0.01, h) * Math.exp(-Math.max(0, h - DK.contact - 0.01) / 0.1);
    const pp = bkP(DK.port);
    s.pulse = [pp[0], pp[1], pp[2], pw];
  } else if (id === 'probe') {
    // The probe traces the dotted scan path; the pose overlay rides along in accent.
    const e = env(h);
    const [px, pz] = probePath(h);
    const dx = px * e, dz = pz * e;
    s.offA = bk([dx, torsoY(PR.px + dx, dz) - torsoTop(PR.px), dz]);
    s.offB = s.offA;
    s.accB = 1;
  } else if (id === 'surgery') {
    // Head motion moves the whole field inside the fixed camera frame; tracks follow it.
    const e = env(h);
    s.offA = bk(scale(surgDrift(h), e));
    s.offB = s.offA;
    s.accB = 1;
  }
  return s;
}

// ---------- vector outlines (used by scripts/make-slices-posters.ts) ----------

/** The slices stack as 3D polylines in view space, ordered far -> near. */
export function slicesOutlines(arcSteps = 28) {
  const sp = SPECS.slices;
  const P = (s: number, y: number, z: number) => placeP(sp, slicePoint(s, y, z));
  const fanAt = (s: number, rad: number, ph: number) => P(s, SL.apex - rad * Math.cos(ph), rad * Math.sin(ph));
  const fans = [];
  for (let k = 0; k < SL.K; k++) {
    const s = k / (SL.K - 1), f = sliceFrame(s);
    const outline: V3[] = [];
    for (let i = 0; i <= arcSteps; i++) outline.push(fanAt(s, SL.r1, lerp(-SL.phi, SL.phi, i / arcSteps)));
    for (let i = 0; i <= 6; i++) outline.push(fanAt(s, SL.r0, lerp(SL.phi, -SL.phi, i / 6)));
    const layers: V3[][] = [];
    for (let j = 1; j <= 5; j++) {
      const rad = lerp(SL.r0, SL.r1, j / 6), line: V3[] = [];
      for (let i = 0; i <= arcSteps; i++) {
        const ph = lerp(-SL.phi, SL.phi, i / arcSteps);
        line.push(fanAt(s, rad + 0.012 * Math.sin(ph * 3 + s * 4 + j), ph));
      }
      layers.push(line);
    }
    const vessel: V3[] = [];
    for (let i = 0; i <= 24; i++) { const th = (i / 24) * TAU; vessel.push(P(s, f.vy + f.vr * 0.8 * Math.cos(th), f.vz + f.vr * Math.sin(th))); }
    fans.push({ s, outline, layers, vessel });
  }
  const top = placeP(sp, slicePoint(1, SL.apex - SL.r0, 0));
  return { fans: fans.reverse(), probe: top };
}