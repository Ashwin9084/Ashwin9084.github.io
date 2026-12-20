// Simulator icon, drawn after the paper's own set-up figures (the practice sketch
// and the to-scale test bed) and the lab rig photos: a CPR torso lies on an
// examination bed with the world tag on a small table across it at the waist;
// two webcams on tall tripods stand on the far side; a stick-figure learner on
// the near side holds the green mock probe (AprilTag cube on top) on the torso; a
// monitor at the head end shows the live B-mode fan. The probe glides and tilts
// towards the target view; the fan fills with speckle, the tissue-match bar
// rises and the target outline locks (accent). Hold, fade, repeat.
// Only what a learner sees and does: no method internals (the paper is under review).

import { type Frame, type IconDef, clamp01, easeInOut, envelope, gauss, ink, lerp, polyPath, rng, smooth, wash } from './kit.ts';

const PERIOD = 10;
const T_FILL0 = 0.35, T_FILL1 = 1.7; // first scan sweep fills the fan
const T_MOVE0 = 0.9, T_LOCK = 5.9; // probe glides, then locks
const T_FADE0 = 8.7, T_FADE1 = 9.9;

// ---- room (world units ~ metres; x along the bed, head end at +x; +z toward the viewer) ----
const BX0 = -1.45, BX1 = 0.35, BZ = 0.29, BY = -0.25, BT = 0.07, FY = -1.08; // bed top, slab, floor

// ---- torso: a half-cylinder along x on the bed (waist at TX0, shoulders at TX1) ----
const TX0 = -0.62, TX1 = 0.1, TR = 0.19, TY = BY + 0.015, TH0 = 1.3;
const rad = (x: number) => TR * (1 + 0.1 * Math.sin(Math.PI * clamp01((x - TX0) / (TX1 - TX0))));
const HX = 0.29, HY = BY + 0.1, HR = 0.095; // head

// World-tag table across the bed, just beyond the waist.
const WX0 = -0.93, WX1 = -0.7, WZ = 0.33, WY = BY + 0.24;
const TAGC = [1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1]; // 4x4 tag cells (fixed pattern)

// Probe path on the torso: (x, theta), theta = 0 on top, + toward the viewer (cameras' side).
const XS = -0.47, AS = -0.35, XT = -0.13, AT = 0.42;
const PP = [0, 0, 0]; // x, theta, rock (tilt)
function probeAt(e: number) {
  PP[0] = lerp(XS, XT, e) + 0.05 * Math.sin(3 * Math.PI * e) * (1 - e);
  PP[1] = lerp(AS, AT, e) + 0.18 * Math.sin(2 * Math.PI * e) * (1 - e);
  PP[2] = 0.36 * Math.sin(5 * e) * (1 - e) * (1 - e) + 0.12 * (1 - e);
}
// Probe geometry (local: y along the probe axis, 0 on the skin).
const P_HEAD = 0.045, P_HAND = 0.17, CUBE_H = 0.235, CUBE_S = 0.038, GRIP = 0.13;
/** Local probe point (0, h, 0) -> world, for probe base (bx,by,bz), surface angle pa and tilt rock. */
const W = [0, 0, 0];
function probePt(bx: number, by: number, bz: number, pa: number, rock: number, h: number) {
  const cr = Math.cos(rock);
  W[0] = bx - h * Math.sin(rock); W[1] = by + h * cr * Math.cos(pa); W[2] = bz + h * cr * Math.sin(pa);
}

// ---- webcams on tripods (far side, 20 cm off the bed, lenses ~0.76 m above it) ----
const CAMS = [[-0.5, 0.5, -0.52], [-0.16, 0.53, -0.5]] as const;
const CAM_GEO: number[][] = []; // per camera: apex + 4 base corners, flattened
(() => {
  const tx = -0.3, ty = TY + TR, tz = 0; // aimed at the scanning area
  for (const c of CAMS) {
    let dx = tx - c[0], dy = ty - c[1], dz = tz - c[2];
    const n = Math.hypot(dx, dy, dz); dx /= n; dy /= n; dz /= n;
    let ux = -dz, uz = dx; const un = Math.hypot(ux, uz); ux /= un; uz /= un;
    const vx = -uz * dy, vy = uz * dx - ux * dz, vz = ux * dy;
    const L = 0.1, w = 0.055, h = 0.035, g: number[] = [c[0], c[1], c[2]];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.push(c[0] + dx * L + ux * w * a + vx * h * b, c[1] + dy * L + vy * h * b, c[2] + dz * L + uz * w * a + vz * h * b);
    }
    CAM_GEO.push(g);
  }
})();

// ---- learner (near side, facing -z; the webcams stand on the other side, as in the paper) ----
const LX = -0.48, LZ = 0.6, HIP_Y = -0.18, SH_Y = 0.32, SH_W = 0.13, ARM1 = 0.31, ARM2 = 0.32;
const E = [0, 0, 0]; // elbow scratch
/** Two-bone arm: elbow for shoulder S and hand H, bending away from the body (down and outward). */
function elbow(sx: number, sy: number, sz: number, hx: number, hy: number, hz: number, out: number) {
  let dx = hx - sx, dy = hy - sy, dz = hz - sz;
  let d = Math.hypot(dx, dy, dz);
  const maxD = ARM1 + ARM2 - 1e-3;
  if (d > maxD) { const k = maxD / d; dx *= k; dy *= k; dz *= k; d = maxD; }
  dx /= d; dy /= d; dz /= d;
  const a = (ARM1 * ARM1 - ARM2 * ARM2 + d * d) / (2 * d); // along S->H
  const h = Math.sqrt(Math.max(0, ARM1 * ARM1 - a * a));
  // bend direction: (out, -1, 0) made orthogonal to S->H
  let bx = out, by = -0.45, bz = 0.55;
  const dot = bx * dx + by * dy + bz * dz;
  bx -= dot * dx; by -= dot * dy; bz -= dot * dz;
  const bn = Math.hypot(bx, by, bz) || 1;
  E[0] = sx + dx * a + (bx / bn) * h; E[1] = sy + dy * a + (by / bn) * h; E[2] = sz + dz * a + (bz / bn) * h;
}

// ---- monitor at the head end (screen drawn in its local XY plane) ----
const MX = 0.9, MY = 0.1, MZ = -0.1, MRY = -0.32, MW = 0.44, MH = 0.34;
const MTY = -0.5; // side-table top (world y)
// B-mode fan inside the screen (local coords).
const FAX = 0, FAY = 0.3, FTH = 0.62, FR0 = 0.04, FR1 = 0.53;
const fanX = (rr: number, th: number) => FAX + rr * Math.sin(th);
const fanY = (rr: number, th: number) => FAY - rr * Math.cos(th);
function inFan(x: number, y: number) {
  const dx = x - FAX, dy = FAY - y, rr = Math.hypot(dx, dy);
  return dy > 0 && rr > FR0 && rr < FR1 && Math.abs(Math.atan2(dx, dy)) < FTH;
}
const OTX = 0.05, OTY = -0.0, ORX = 0.11, ORY = 0.065; // target organ in the fan
const BAR_Y = -0.3, BAR_X0 = -0.3, BAR_X1 = 0.3; // tissue-match bar

const NS = 560; // speckle
const SR = new Float32Array(NS), STH = new Float32Array(NS), SA = new Float32Array(NS), SS = new Float32Array(NS), SPH = new Float32Array(NS);
const NRIM = 52; // organ wall
const RPH = new Float32Array(NRIM), RJ = new Float32Array(NRIM);
const NVES = 14; // small vessel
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
  const al = ghost ? 0.45 * g : 0.95 * g, s = ghost ? 0.55 : ink(1); // the green printed probe
  taper(f, 0.003, 0.05, 0.02, P_HEAD, 0.036, 0.019, s, lock, al); // curved-array head
  taper(f, P_HEAD, 0.024, 0.017, P_HAND, 0.02, 0.015, s, lock, al * 0.85); // handle
  if (ghost) return;
  f.seg(0, P_HAND, 0, 0, CUBE_H - CUBE_S, 0, ink(1), 0, 0.7 * g); // stalk
  f.box(0, CUBE_H, 0, CUBE_S, CUBE_S, CUBE_S, ink(2), lock * 0.6, 0.95 * g); // tag cube
  f.rect(0, CUBE_H, CUBE_S + 0.002, CUBE_S * 0.55, CUBE_S * 0.55, 0.3, 0, 0.75 * g); // tag pattern (front)
  f.pt(0, CUBE_H, CUBE_S + 0.004, 0, lock, 0.9 * g, 1.8);
  f.pt(0, 0, 0, 0, Math.max(0.5, lock), 0.85 * g, 2 + 1.8 * lock);
}

/** A simple four-legged table: top rectangle at height y, legs to the floor. */
function table(f: Frame, x0: number, x1: number, z0: number, z1: number, y: number, y0: number, s: number, al: number) {
  f.seg(x0, y, z0, x1, y, z0, s, 0, al); f.seg(x1, y, z0, x1, y, z1, s, 0, al);
  f.seg(x1, y, z1, x0, y, z1, s, 0, al); f.seg(x0, y, z1, x0, y, z0, s, 0, al);
  const ix = 0.03 * Math.sign(x1 - x0), iz = 0.03 * Math.sign(z1 - z0);
  f.seg(x0 + ix, y, z0 + iz, x0 + ix, y0, z0 + iz, s, 0, al * 0.8);
  f.seg(x1 - ix, y, z0 + iz, x1 - ix, y0, z0 + iz, s, 0, al * 0.8);
  f.seg(x1 - ix, y, z1 - iz, x1 - ix, y0, z1 - iz, s, 0, al * 0.8);
  f.seg(x0 + ix, y, z1 - iz, x0 + ix, y0, z1 - iz, s, 0, al * 0.8);
}

export const simulator: IconDef = {
  id: 'simulator',
  title: 'A stick-figure learner holds a mock ultrasound probe with a tag cube on a CPR torso while two webcams on tripods watch; on the monitor a B-mode fan fills with speckle and the target view locks when the probe reaches the target pose',
  period: PERIOD,
  still: 7.0,
  maxPts: NS + NRIM + NVES + 140,
  maxSegs: 760,
  style: {
    // a warm room: skin-tone torso, the green printed probe, a glowing monitor with a grey B-mode fan
    light: { p: '#2f6f8a', s: '#a7b4bd', a: '#e0674b', inks: ['#c9805a', '#2fa35a', '#2a2f38', '#e9ecee', '#2b3038'] },
    dark: { p: '#8fd8e6', s: '#4f6070', a: '#f2b66d', inks: ['#f0b48c', '#5fd884', '#d6dde4', '#e9ecee', '#8b96a6'] },
    paint(th, P, W, H, uid) {
      const n = th === 'dark';
      let s = wash(uid, W, H, n ? '#121a26' : '#f7efe4', n ? '#1b2331' : '#eadccb', [[0.78, 0.42, 0.55, n ? '#ffb36b' : '#ffd6a8', n ? 0.22 : 0.6], [0.3, 0.55, 0.6, n ? '#3a6f8a' : '#ffe9d6', n ? 0.15 : 0.5]]);
      // floor shadow and the bed slab
      const [fx, fy] = P(-0.4, FY, 0.1);
      s += `<ellipse cx="${fx}" cy="${fy}" rx="${Math.round(W * 0.42)}" ry="${Math.round(H * 0.05)}" fill="${n ? '#000' : '#b9a48c'}" fill-opacity="${n ? 0.3 : 0.25}"/>`;
      s += `<path d="${polyPath(P, [[BX0, BY, -BZ], [BX1, BY, -BZ], [BX1, BY, BZ], [BX0, BY, BZ]])}" fill="${n ? '#2c4656' : '#cfe4ea'}"/>`;
      s += `<path d="${polyPath(P, [[BX0, BY, BZ], [BX1, BY, BZ], [BX1, BY - BT, BZ], [BX0, BY - BT, BZ]])}" fill="${n ? '#1f3442' : '#a9cbd6'}"/>`;
      // torso: shaded strips of skin, lit from above
      const skin = n ? ['#9a6a52', '#b9826a', '#d29a7e', '#e2ad90', '#d29a7e', '#b9826a'] : ['#d79a74', '#e6ad88', '#f1c09e', '#f6cfb2', '#efbd9b', '#e2a882'];
      for (let j = 0; j < 6; j++) {
        const a0 = -TH0 + (2 * TH0 * j) / 6, a1 = -TH0 + (2 * TH0 * (j + 1)) / 6;
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 10; k++) { const x = lerp(TX0, TX1, k / 10), r0 = rad(x); pts.push([x, TY + r0 * Math.cos(a0), r0 * Math.sin(a0)]); }
        for (let k = 10; k >= 0; k--) { const x = lerp(TX0, TX1, k / 10), r0 = rad(x); pts.push([x, TY + r0 * Math.cos(a1), r0 * Math.sin(a1)]); }
        s += `<path d="${polyPath(P, pts)}" fill="${skin[j]}"/>`;
      }
      const [hx, hy] = P(HX, HY, 0), [hx2] = P(HX + HR, HY, 0);
      s += `<circle cx="${hx}" cy="${hy}" r="${Math.abs(hx2 - hx).toFixed(1)}" fill="${skin[3]}"/>`;
      // monitor: dark screen, warm glow around it, grey B-mode fan
      const mp = (x: number, y: number) => [MX + Math.cos(MRY) * x, MY + y, MZ - Math.sin(MRY) * x] as const;
      const [gx, gy] = P(MX, MY, MZ);
      s += `<defs><radialGradient id="${uid}-mg"><stop offset="0" stop-color="#ffb35c" stop-opacity="${n ? 0.5 : 0.45}"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>` +
        `<radialGradient id="${uid}-fan" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#6b7178"/><stop offset="1" stop-color="#3a3f46"/></radialGradient></defs>`;
      s += `<ellipse cx="${gx}" cy="${gy}" rx="${Math.round(H * 0.42)}" ry="${Math.round(H * 0.36)}" fill="url(#${uid}-mg)"/>`;
      s += `<path d="${polyPath(P, [mp(-MW, -MH), mp(MW, -MH), mp(MW, MH), mp(-MW, MH)])}" fill="#1d2127"/>`;
      const fan: (readonly [number, number, number])[] = [];
      for (let k = 0; k <= 16; k++) { const th = -FTH + (2 * FTH * k) / 16; fan.push(mp(fanX(FR1, th), fanY(FR1, th))); }
      for (let k = 16; k >= 0; k--) { const th = -FTH + (2 * FTH * k) / 16; fan.push(mp(fanX(FR0, th), fanY(FR0, th))); }
      s += `<path d="${polyPath(P, fan)}" fill="url(#${uid}-fan)"/>`;
      return s;
    },
  },
  view: { eye: [0.35, 0.6, 1], target: [-0.1, -0.28, 0], fov: 30, halfW: 1.75, halfH: 1.0 },
  frame(t, f) {
    const g = envelope(t, 0, 0.6, T_FADE0, T_FADE1);
    const e = easeInOut(clamp01((t - T_MOVE0) / (T_LOCK - T_MOVE0)));
    const lock = smooth(T_LOCK - 0.05, T_LOCK + 0.35, t);
    const since = t - T_LOCK;
    probeAt(e);
    const px = PP[0], pa = PP[1], rock = PP[2];
    const furn = 0.42 * g; // furniture: secondary, quiet

    // Examination bed: slab and legs.
    f.box((BX0 + BX1) / 2, BY - BT / 2, 0, (BX1 - BX0) / 2, BT / 2, BZ, 1, 0, furn);
    for (let k = 0; k < 4; k++) {
      const x = k & 1 ? BX1 - 0.06 : BX0 + 0.06, z = k & 2 ? BZ - 0.05 : -BZ + 0.05;
      f.seg(x, BY - BT, z, x, FY, z, 1, 0, furn * 0.8);
    }

    // Torso wireframe: longitudinal lines and cross-section arcs; neck and head.
    const ta = 0.5 * g;
    for (let j = 0; j <= 6; j++) {
      const th = -TH0 + (2 * TH0 * j) / 6;
      for (let k = 0; k < 10; k++) {
        const x0 = lerp(TX0, TX1, k / 10), x1 = lerp(TX0, TX1, (k + 1) / 10);
        const r0 = rad(x0), r1 = rad(x1);
        f.seg(x0, TY + r0 * Math.cos(th), r0 * Math.sin(th), x1, TY + r1 * Math.cos(th), r1 * Math.sin(th), ink(0), 0, ta);
      }
    }
    for (let i = 0; i <= 6; i++) {
      const x = lerp(TX0, TX1, i / 6), r0 = rad(x), edge = i === 0 || i === 6;
      for (let k = 0; k < 12; k++) {
        const a0 = -TH0 + (2 * TH0 * k) / 12, a1 = -TH0 + (2 * TH0 * (k + 1)) / 12;
        f.seg(x, TY + r0 * Math.cos(a0), r0 * Math.sin(a0), x, TY + r0 * Math.cos(a1), r0 * Math.sin(a1), ink(0), 0, (edge ? 1.1 : 0.8) * ta);
      }
    }
    f.seg(TX1, TY + 0.09, 0.05, HX - HR * 0.7, HY + 0.02, 0.04, ink(0), 0, ta);
    f.seg(TX1, TY + 0.09, -0.05, HX - HR * 0.7, HY + 0.02, -0.04, ink(0), 0, ta);
    f.pose(HX, HY, 0);
    f.circle(0, 0, 0, HR, 18, ink(0), 0, 0.8 * ta);
    f.pose(HX, HY, 0, Math.PI / 2);
    f.circle(0, 0, 0, HR, 18, ink(0), 0, 0.5 * ta);
    f.identity();

    // World tag on its small table across the bed at the waist.
    table(f, WX0, WX1, -WZ, WZ, WY, BY, 1, furn);
    const tq = 0.085, cell = (2 * tq * 0.75) / 4;
    f.pose((WX0 + WX1) / 2, WY + 0.002, 0, -Math.PI / 2);
    f.rect(0, 0, 0, tq, tq, 0, 0, 0.75 * g);
    for (let i = 0; i < 16; i++) {
      if (!TAGC[i]) continue;
      const cx = -tq * 0.75 + cell * ((i & 3) + 0.5), cy = -tq * 0.75 + cell * ((i >> 2) + 0.5);
      f.rect(cx, cy, 0, cell * 0.42, cell * 0.42, 0.2, 0, 0.6 * g);
    }
    f.identity();

    // Tripods with webcams; faint frustums.
    for (let c = 0; c < 2; c++) {
      const C = CAMS[c];
      f.seg(C[0], C[1] - 0.03, C[2], C[0], FY + 0.22, C[2], 1, 0, furn * 1.3);
      for (let k = 0; k < 3; k++) {
        const a = 0.6 + (k * 2 * Math.PI) / 3;
        f.seg(C[0], FY + 0.22, C[2], C[0] + 0.17 * Math.cos(a), FY, C[2] + 0.17 * Math.sin(a), 1, 0, furn * 1.3);
      }
      f.box(C[0], C[1], C[2], 0.045, 0.022, 0.022, ink(2), 0, 0.8 * g);
      const G = CAM_GEO[c];
      for (let k = 0; k < 4; k++) {
        const i = 3 + 3 * k, j = 3 + 3 * ((k + 1) & 3);
        f.seg(G[0], G[1], G[2], G[i], G[i + 1], G[i + 2], 0.5, 0, 0.35 * g);
        f.seg(G[i], G[i + 1], G[i + 2], G[j], G[j + 1], G[j + 2], 0.5, 0, 0.35 * g);
      }
    }

    // Probe pose on the torso; sight lines from both cameras to the tag cube and the world tag.
    const r0 = rad(px);
    const bx = px, by = TY + r0 * Math.cos(pa), bz = r0 * Math.sin(pa);
    probePt(bx, by, bz, pa, rock, CUBE_H);
    const cx = W[0], cy = W[1], cz = W[2];
    const wx = (WX0 + WX1) / 2;
    for (let c = 0; c < 2; c++) {
      const C = CAMS[c];
      for (let k = 1; k < 12; k++) {
        const u = k / 12, bell = Math.sin(Math.PI * u);
        f.pt(lerp(C[0], cx, u), lerp(C[1], cy, u), lerp(C[2], cz, u), 0.4, 0, 0.42 * g * bell, 1.2);
        if (k & 1) f.pt(lerp(C[0], wx, u), lerp(C[1], WY, u), lerp(C[2], 0, u), 0.8, 0, 0.22 * g * bell, 1);
      }
    }

    // Target pose ghost, then the probe itself.
    const rt = rad(XT);
    f.pose(XT, TY + rt * Math.cos(AT), rt * Math.sin(AT), AT, 0, 0);
    probe(f, g * (1 - 0.7 * lock), lock, true);
    f.pose(bx, by, bz, pa, 0, rock);
    probe(f, g, lock, false);
    f.identity();

    // Stick-figure learner on the near side: leans in, holds the probe; glances at the monitor near the lock.
    probePt(bx, by, bz, pa, rock, GRIP);
    const gx = W[0], gy = W[1], gz = W[2];
    const sway = 0.3 * (px - lerp(XS, XT, 0.5)), lean = 0.05 - 0.05 * (pa - AS);
    const la = 0.95 * g;
    const hipx = LX + sway * 0.25;
    const nx = LX + sway, ny = SH_Y + 0.05, nz = LZ - 0.1 - lean; // neck (leaning toward the bed)
    const look = smooth(T_LOCK - 1.6, T_LOCK - 0.2, t) * (1 - smooth(T_LOCK + 1.4, T_LOCK + 2.4, t));
    const hx = nx + 0.01 + 0.03 * look, hy = ny + 0.085, hz = nz - 0.02;
    f.pose(hx, hy, hz);
    f.circle(0, 0, 0, 0.07, 20, 0, 0, la);
    const gzx = 0.35 + 0.65 * look, gzz = -1 + 0.5 * look, gn = Math.hypot(gzx, gzz); // gaze: torso -> monitor
    f.seg(0.07 * gzx / gn, -0.008, 0.07 * gzz / gn, 0.105 * gzx / gn, -0.01, 0.105 * gzz / gn, 0, 0, 0.7 * la); // nose
    f.identity();
    f.seg(nx, ny, nz, hipx, HIP_Y, LZ, 0, 0, la); // spine
    const s1x = nx + SH_W, s2x = nx - SH_W, sy = SH_Y, sz = nz + 0.02;
    f.seg(s1x, sy, sz, s2x, sy, sz, 0, 0, la); // shoulders
    for (let k = -1; k <= 1; k += 2) { // legs, knees soft
      const kx = hipx + 0.09 * k, fx = LX + 0.13 * k;
      f.seg(hipx + 0.07 * k, HIP_Y, LZ, kx, (HIP_Y + FY) / 2, LZ - 0.03, 0, 0, la);
      f.seg(kx, (HIP_Y + FY) / 2, LZ - 0.03, fx, FY, LZ + 0.02, 0, 0, la);
      f.seg(fx, FY, LZ + 0.02, fx, FY, LZ - 0.08, 0, 0, 0.8 * la); // foot
    }
    f.seg(hipx + 0.07, HIP_Y, LZ, hipx - 0.07, HIP_Y, LZ, 0, 0, 0.8 * la);
    elbow(s1x, sy, sz, gx + 0.015, gy, gz, 1); // probe hand
    f.seg(s1x, sy, sz, E[0], E[1], E[2], 0, 0, la);
    f.seg(E[0], E[1], E[2], gx + 0.015, gy, gz, 0, 0, la);
    const rhx = LX - 0.2, rhy = BY + 0.01, rhz = BZ - 0.03; // other hand rests on the bed edge
    elbow(s2x, sy, sz, rhx, rhy, rhz, -1);
    f.seg(s2x, sy, sz, E[0], E[1], E[2], 0, 0, la);
    f.seg(E[0], E[1], E[2], rhx, rhy, rhz, 0, 0, la);

    // Side table and monitor at the head end.
    table(f, MX - 0.22, MX + 0.22, MZ - 0.18, MZ + 0.18, MTY, FY, 1, furn);
    f.pose(MX, MY, MZ, 0, MRY);
    f.rect(0, 0, 0, MW, MH, ink(4), 0, 0.9 * g); // screen bezel
    f.seg(0, -MH, -0.01, 0, MTY - MY, -0.03, 1, 0, furn * 1.4); // stand
    f.seg(-0.12, MTY - MY, -0.03, 0.12, MTY - MY, -0.03, 1, 0, furn * 1.4);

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
    const ox = OTX + (px - XT) * 0.6 - rock * 0.3, oy = OTY + (pa - AT) * 0.2;
    const phase = px * 14 + pa * 7 + rock * 5; // speckle decorrelates while the probe moves
    for (let i = 0; i < NS; i++) {
      const th = STH[i], rr = SR[i];
      const rev = smooth(th - 0.12, th, sweep);
      if (rev <= 0) continue;
      const x = fanX(rr, th), y = fanY(rr, th);
      const q = ((x - ox) / ORX) ** 2 + ((y - oy) / ORY) ** 2;
      const hypo = q < 0.8 ? 0.15 : 1; // the organ is darker inside
      const shim = 0.62 + 0.38 * Math.sin(SPH[i] + phase * (1 + (i & 3)));
      f.pt(x, y, 0, ink(3), 0, SA[i] * hypo * shim * rev * g, 1.25); // grey B-mode speckle
    }
    const imgA = g * smooth(T_FILL0 + 0.6, T_FILL1, t);
    for (let i = 0; i < NRIM; i++) { // bright organ wall
      const x = ox + ORX * RJ[i] * Math.cos(RPH[i]), y = oy + ORY * RJ[i] * Math.sin(RPH[i]);
      if (!inFan(x, y)) continue;
      f.pt(x, y, 0, ink(3), 0.55 * lock, 0.95 * imgA, 1.5);
    }
    for (let i = 0; i < NVES; i++) { // a small vessel beside it
      const a = (i / NVES) * 2 * Math.PI, x = ox - 0.16 + 0.028 * Math.cos(a), y = oy + 0.11 + 0.028 * Math.sin(a);
      if (!inFan(x, y)) continue;
      f.pt(x, y, 0, ink(3), 0, 0.8 * imgA, 1.3);
    }

    // Target-view outline: dashed and quiet until the lock, then solid accent.
    const tA = g * smooth(T_FILL1 - 0.3, T_FILL1 + 0.3, t);
    const n = 32, TRX = ORX + 0.03, TRY = ORY + 0.025;
    for (let k = 0; k < n; k++) {
      if (k & 1 && lock < 0.5) continue;
      const a0 = (k / n) * 2 * Math.PI, a1 = ((k + 1) / n) * 2 * Math.PI;
      f.seg(OTX + TRX * Math.cos(a0), OTY + TRY * Math.sin(a0), 0, OTX + TRX * Math.cos(a1), OTY + TRY * Math.sin(a1), 0, 1 - lock, lock, (0.55 + 0.4 * lock) * tA);
    }
    const bk = 1 + 0.45 * (1 - easeInOut(lock)), hx2 = (TRX + 0.035) * bk, hy2 = (TRY + 0.035) * bk, L = 0.04;
    const bA = tA * (0.25 + 0.7 * lock);
    for (let c = 0; c < 4; c++) {
      const sx = c & 1 ? 1 : -1, sy2 = c & 2 ? 1 : -1;
      const X = OTX + sx * hx2, Y = OTY + sy2 * hy2;
      f.seg(X, Y, 0, X - sx * L, Y, 0, 1 - lock, lock, bA);
      f.seg(X, Y, 0, X, Y - sy2 * L, 0, 1 - lock, lock, bA);
    }
    if (since > 0 && since < 1.3) { // lock pulse
      const k = since / 1.3, s = 1 + 0.6 * Math.sqrt(k);
      for (let j = 0; j < 24; j++) {
        const a0 = (j / 24) * 2 * Math.PI, a1 = ((j + 1) / 24) * 2 * Math.PI;
        f.seg(OTX + TRX * s * Math.cos(a0), OTY + TRY * s * Math.sin(a0), 0, OTX + TRX * s * Math.cos(a1), OTY + TRY * s * Math.sin(a1), 0, 0, 1, (1 - k) * 0.8 * g);
      }
    }

    // Tissue-match bar under the fan: rises as the probe closes in, accent once locked.
    const match = 0.12 + 0.76 * smooth(0.15, 1, e) + 0.06 * lock;
    f.seg(BAR_X0, BAR_Y, 0, BAR_X1, BAR_Y, 0, 1, 0, 0.6 * imgA);
    f.seg(BAR_X0, BAR_Y + 0.008, 0, lerp(BAR_X0, BAR_X1, match), BAR_Y + 0.008, 0, 0, lock, 0.9 * imgA);
    f.seg(BAR_X0, BAR_Y - 0.008, 0, lerp(BAR_X0, BAR_X1, match), BAR_Y - 0.008, 0, 0, lock, 0.9 * imgA);
    f.identity();
  },
};
