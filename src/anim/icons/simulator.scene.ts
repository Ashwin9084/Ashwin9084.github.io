// Simulator icon: a mock probe with a tiny tag cube glides over a torso surface,
// watched by two faint webcams. Beside it a B-mode fan fills in with speckle and
// the imaged organ slides with the probe; when the probe reaches the target pose
// the organ sits inside the target-view outline, which turns accent and locks.
// Hold, fade, repeat. (No method internals: the paper is under review.)

import { type Frame, type IconDef, clamp01, easeInOut, envelope, gauss, lerp, rng, smooth } from './kit.ts';

const PERIOD = 10;
const T_FILL0 = 0.35, T_FILL1 = 1.7; // first scan sweep fills the fan
const T_MOVE0 = 0.9, T_LOCK = 5.9; // probe glides, then locks
const T_FADE0 = 8.7, T_FADE1 = 9.9;

// ---- torso: a half-cylinder lying along x (axis at y = TY, z = 0) ----
const TX0 = -1.6, TX1 = -0.2, TR = 0.42, TY = -0.42, TH0 = 1.2;
const rad = (x: number) => TR * (1 + 0.07 * Math.sin(Math.PI * clamp01((x - TX0) / (TX1 - TX0))));

// Probe path on the surface: (x, theta), theta = 0 on top, + toward the viewer.
const XS = -1.28, AS = -0.55, XT = -0.66, AT = 0.3;
const PP = [0, 0, 0]; // x, theta, rock
function probeAt(e: number) {
  PP[0] = lerp(XS, XT, e) + 0.1 * Math.sin(3 * Math.PI * e) * (1 - e);
  PP[1] = lerp(AS, AT, e) + 0.2 * Math.sin(2 * Math.PI * e) * (1 - e);
  PP[2] = 0.32 * Math.sin(5 * e) * (1 - e) * (1 - e);
}

// ---- B-mode fan (in the z = 0 plane, to the right) ----
const FAX = 0.7, FAY = 0.58, FTH = 0.6, FR0 = 0.08, FR1 = 0.98;
const fanX = (rr: number, th: number) => FAX + rr * Math.sin(th);
const fanY = (rr: number, th: number) => FAY - rr * Math.cos(th);
function inFan(x: number, y: number) {
  const dx = x - FAX, dy = FAY - y, rr = Math.hypot(dx, dy);
  return dy > 0 && rr > FR0 && rr < FR1 && Math.abs(Math.atan2(dx, dy)) < FTH;
}
// Target organ position in the fan (where it sits when the probe is on target).
const OTX = 0.74, OTY = -0.04, ORX = 0.2, ORY = 0.12;

const NS = 640; // speckle
const SR = new Float32Array(NS), STH = new Float32Array(NS), SA = new Float32Array(NS), SS = new Float32Array(NS), SPH = new Float32Array(NS);
const NRIM = 64; // organ wall
const RPH = new Float32Array(NRIM), RJ = new Float32Array(NRIM);
const NVES = 18; // small vessel
(() => {
  const r = rng(31);
  for (let i = 0; i < NS; i++) {
    SR[i] = Math.sqrt(lerp(FR0 * FR0, FR1 * FR1, r()));
    STH[i] = (r() * 2 - 1) * FTH;
    const depth = (SR[i] - FR0) / (FR1 - FR0);
    SA[i] = (0.35 + 0.55 * r()) * (1 - 0.45 * depth);
    SS[i] = 0.35 + 0.5 * r();
    SPH[i] = r() * 2 * Math.PI;
  }
  for (let i = 0; i < NRIM; i++) { RPH[i] = ((i + r() * 0.6) / NRIM) * 2 * Math.PI; RJ[i] = 1 + gauss(r) * 0.045; }
})();

// Webcams: fixed tiny frustums aimed at the target pose's tag cube.
const CUBE_H = 0.37, CUBE_S = 0.048;
const CAMS = [[-1.55, 0.78, 0.35], [-0.12, 0.84, 0.4]] as const;
const CAM_GEO: number[][] = []; // per camera: apex + 4 base corners, flattened
(() => {
  const r0 = rad(XT);
  const tx = XT, ty = TY + r0 * Math.cos(AT) + CUBE_H * Math.cos(AT), tz = r0 * Math.sin(AT) + CUBE_H * Math.sin(AT);
  for (const c of CAMS) {
    let dx = tx - c[0], dy = ty - c[1], dz = tz - c[2];
    const n = Math.hypot(dx, dy, dz); dx /= n; dy /= n; dz /= n;
    // u = d x up, v = u x d
    let ux = -dz, uz = dx; const un = Math.hypot(ux, uz); ux /= un; uz /= un;
    const vx = -uz * dy, vy = uz * dx - ux * dz, vz = ux * dy;
    const L = 0.13, w = 0.06, h = 0.042, g: number[] = [c[0], c[1], c[2]];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.push(c[0] + dx * L + ux * w * a + vx * h * b, c[1] + dy * L + vy * h * b, c[2] + dz * L + uz * w * a + vz * h * b);
    }
    CAM_GEO.push(g);
  }
})();

/** Tapered box between two XZ rectangles at heights y0 and y1 (local frame). */
function taper(f: Frame, y0: number, hx0: number, hz0: number, y1: number, hx1: number, hz1: number, s: number, a: number, al: number) {
  for (let k = 0; k < 4; k++) {
    const sx = k === 0 || k === 3 ? -1 : 1, sz = k < 2 ? -1 : 1;
    const nk = (k + 1) & 3, nx = nk === 0 || nk === 3 ? -1 : 1, nz = nk < 2 ? -1 : 1;
    f.seg(sx * hx0, y0, sz * hz0, nx * hx0, y0, nz * hz0, s, a, al);
    f.seg(sx * hx1, y1, sz * hz1, nx * hx1, y1, nz * hz1, s, a, al);
    f.seg(sx * hx0, y0, sz * hz0, sx * hx1, y1, sz * hz1, s, a, al);
  }
}

function probe(f: Frame, g: number, lock: number, ghost: boolean) {
  const al = ghost ? 0.45 * g : 0.9 * g, s = ghost ? 0.55 : 0;
  taper(f, 0.004, 0.085, 0.032, 0.11, 0.06, 0.03, s, lock, al); // head
  taper(f, 0.11, 0.04, 0.026, 0.29, 0.034, 0.024, s, lock, al * 0.85); // handle
  if (ghost) return;
  f.seg(0, 0.29, 0, 0, CUBE_H - CUBE_S, 0, 0.4, 0, 0.7 * g); // stalk
  f.box(0, CUBE_H, 0, CUBE_S, CUBE_S, CUBE_S, 0, lock * 0.6, 0.95 * g); // tag cube
  f.rect(0, CUBE_H, CUBE_S + 0.002, CUBE_S * 0.55, CUBE_S * 0.55, 0.3, 0, 0.75 * g); // tag pattern (front)
  f.pt(0, CUBE_H, CUBE_S + 0.004, 0, lock, 0.9 * g, 1.9);
  f.pt(0, 0, 0, 0, Math.max(0.5, lock), 0.85 * g, 2.2 + 2 * lock);
}

export const simulator: IconDef = {
  id: 'simulator',
  title: 'A mock ultrasound probe with a tag cube glides over a torso while a B-mode fan fills with speckle; the target view locks when the probe reaches the target pose',
  period: PERIOD,
  still: 7.0,
  maxPts: NS + NRIM + NVES + 120,
  maxSegs: 520,
  view: { eye: [0.22, 0.5, 1], target: [-0.2, 0.12, 0], fov: 30, halfW: 1.62, halfH: 0.88 },
  frame(t, f) {
    const g = envelope(t, 0, 0.6, T_FADE0, T_FADE1);
    const e = easeInOut(clamp01((t - T_MOVE0) / (T_LOCK - T_MOVE0)));
    const lock = smooth(T_LOCK - 0.05, T_LOCK + 0.35, t);
    const since = t - T_LOCK;
    probeAt(e);
    const px = PP[0], pa = PP[1], rock = PP[2];

    // Torso wireframe: longitudinal lines and cross-section arcs.
    for (let j = 0; j <= 6; j++) {
      const th = -TH0 + (2 * TH0 * j) / 6;
      for (let k = 0; k < 12; k++) {
        const x0 = lerp(TX0, TX1, k / 12), x1 = lerp(TX0, TX1, (k + 1) / 12);
        const r0 = rad(x0), r1 = rad(x1);
        f.seg(x0, TY + r0 * Math.cos(th), r0 * Math.sin(th), x1, TY + r1 * Math.cos(th), r1 * Math.sin(th), 1, 0, 0.5 * g);
      }
    }
    for (let i = 0; i <= 7; i++) {
      const x = lerp(TX0, TX1, i / 7), r0 = rad(x), edge = i === 0 || i === 7;
      for (let k = 0; k < 14; k++) {
        const a0 = -TH0 + (2 * TH0 * k) / 14, a1 = -TH0 + (2 * TH0 * (k + 1)) / 14;
        f.seg(x, TY + r0 * Math.cos(a0), r0 * Math.sin(a0), x, TY + r0 * Math.cos(a1), r0 * Math.sin(a1), edge ? 0.6 : 1, 0, (edge ? 0.6 : 0.42) * g);
      }
    }

    // Webcams (faint) and dotted sight lines to the tag cube.
    const r0 = rad(px), cr = Math.cos(rock);
    const bx = px, by = TY + r0 * Math.cos(pa), bz = r0 * Math.sin(pa);
    const cx = bx - CUBE_H * Math.sin(rock), cy = by + CUBE_H * cr * Math.cos(pa), cz = bz + CUBE_H * cr * Math.sin(pa);
    for (let c = 0; c < 2; c++) {
      const G = CAM_GEO[c];
      for (let k = 0; k < 4; k++) {
        const i = 3 + 3 * k, j = 3 + 3 * ((k + 1) & 3);
        f.seg(G[0], G[1], G[2], G[i], G[i + 1], G[i + 2], 0.5, 0, 0.4 * g);
        f.seg(G[i], G[i + 1], G[i + 2], G[j], G[j + 1], G[j + 2], 0.5, 0, 0.4 * g);
      }
      for (let k = 1; k < 12; k++) {
        const u = k / 12;
        f.pt(lerp(G[0], cx, u), lerp(G[1], cy, u), lerp(G[2], cz, u), 0.6, 0, 0.28 * g * Math.sin(Math.PI * u), 1.1);
      }
    }

    // Target pose ghost on the torso, then the probe itself.
    const rt = rad(XT);
    f.pose(XT, TY + rt * Math.cos(AT), rt * Math.sin(AT), AT, 0, 0);
    probe(f, g * (1 - 0.7 * lock), lock, true);
    f.pose(bx, by, bz, pa, 0, rock);
    probe(f, g, lock, false);
    f.identity();

    // Fan outline.
    const fanA = 0.75 * g;
    for (let k = 0; k < 16; k++) {
      const t0 = -FTH + (2 * FTH * k) / 16, t1 = -FTH + (2 * FTH * (k + 1)) / 16;
      f.seg(fanX(FR1, t0), fanY(FR1, t0), 0, fanX(FR1, t1), fanY(FR1, t1), 0, 0, 0, fanA);
      if (k % 4 === 0) f.seg(fanX(FR0, t0), fanY(FR0, t0), 0, fanX(FR0, t1), fanY(FR0, t1), 0, 0, 0, fanA);
    }
    for (let s = -1; s <= 1; s += 2) f.seg(fanX(FR0, s * FTH), fanY(FR0, s * FTH), 0, fanX(FR1, s * FTH), fanY(FR1, s * FTH), 0, 0, 0, fanA);

    // First scan sweep fills the fan; a bright scan line rides the sweep.
    const sweep = lerp(-FTH - 0.15, FTH + 0.15, clamp01((t - T_FILL0) / (T_FILL1 - T_FILL0)));
    const scanA = g * envelope(t, T_FILL0, T_FILL0 + 0.15, T_FILL1 - 0.2, T_FILL1);
    if (scanA > 0.01) {
      const th = Math.max(-FTH, Math.min(FTH, sweep));
      f.seg(fanX(FR0, th), fanY(FR0, th), 0, fanX(FR1, th), fanY(FR1, th), 0, 0, 0.3, 0.7 * scanA, 0.1 * scanA);
    }

    // The imaged organ slides with the probe's offset from the target pose.
    const ox = OTX + (px - XT) * 0.75 - rock * 0.4, oy = OTY + (pa - AT) * 0.4;
    const phase = px * 9 + pa * 7 + rock * 5; // speckle decorrelates while the probe moves
    for (let i = 0; i < NS; i++) {
      const th = STH[i], rr = SR[i];
      const rev = smooth(th - 0.12, th, sweep);
      if (rev <= 0) continue;
      const x = fanX(rr, th), y = fanY(rr, th);
      const q = ((x - ox) / ORX) ** 2 + ((y - oy) / ORY) ** 2;
      const hypo = q < 0.8 ? 0.18 : 1; // the organ is darker inside
      const shim = 0.62 + 0.38 * Math.sin(SPH[i] + phase * (1 + (i & 3)));
      f.pt(x, y, 0, SS[i], 0, SA[i] * hypo * shim * rev * g, 1.4);
    }
    const imgA = g * smooth(T_FILL0 + 0.6, T_FILL1, t);
    for (let i = 0; i < NRIM; i++) { // bright organ wall
      const x = ox + ORX * RJ[i] * Math.cos(RPH[i]), y = oy + ORY * RJ[i] * Math.sin(RPH[i]);
      if (!inFan(x, y)) continue;
      f.pt(x, y, 0, 0, 0.55 * lock, 0.85 * imgA, 1.7);
    }
    for (let i = 0; i < NVES; i++) { // a small vessel beside it
      const a = (i / NVES) * 2 * Math.PI, x = ox - 0.3 + 0.05 * Math.cos(a), y = oy + 0.2 + 0.05 * Math.sin(a);
      if (!inFan(x, y)) continue;
      f.pt(x, y, 0, 0.1, 0, 0.7 * imgA, 1.4);
    }

    // Target-view outline: dashed and quiet until the lock, then solid accent.
    const tA = g * smooth(T_FILL1 - 0.3, T_FILL1 + 0.3, t);
    const n = 40, TRX = ORX + 0.05, TRY = ORY + 0.045;
    for (let k = 0; k < n; k++) {
      if (k & 1 && lock < 0.5) continue;
      const a0 = (k / n) * 2 * Math.PI, a1 = ((k + 1) / n) * 2 * Math.PI;
      f.seg(OTX + TRX * Math.cos(a0), OTY + TRY * Math.sin(a0), 0, OTX + TRX * Math.cos(a1), OTY + TRY * Math.sin(a1), 0, 1 - lock, lock, (0.55 + 0.4 * lock) * tA);
    }
    // Corner brackets close in on the lock.
    const bk = 1 + 0.45 * (1 - easeInOut(lock)), hx = (TRX + 0.06) * bk, hy = (TRY + 0.06) * bk, L = 0.07;
    const bA = tA * (0.25 + 0.7 * lock);
    for (let c = 0; c < 4; c++) {
      const sx = c & 1 ? 1 : -1, sy = c & 2 ? 1 : -1;
      const X = OTX + sx * hx, Y = OTY + sy * hy;
      f.seg(X, Y, 0, X - sx * L, Y, 0, 1 - lock, lock, bA);
      f.seg(X, Y, 0, X, Y - sy * L, 0, 1 - lock, lock, bA);
    }
    // Lock pulse.
    if (since > 0 && since < 1.3) {
      const k = since / 1.3, s = 1 + 0.6 * Math.sqrt(k);
      for (let j = 0; j < 32; j++) {
        const a0 = (j / 32) * 2 * Math.PI, a1 = ((j + 1) / 32) * 2 * Math.PI;
        f.seg(OTX + TRX * s * Math.cos(a0), OTY + TRY * s * Math.sin(a0), 0, OTX + TRX * s * Math.cos(a1), OTY + TRY * s * Math.sin(a1), 0, 0, 1, (1 - k) * 0.8 * g);
      }
    }
  },
};
