// Docking icon, told in one continuous shot: a small chaser drifts in from deep
// space, flies a slow arc round a gold target with its camera cone held on it
// (dots on the target turn from grey to green as the cone sweeps over them),
// then lines up in front of the red docking port, closes in and docks with a
// soft contact pulse. A brief hold, a fade, and the loop repeats.

import { type IconDef, type Frame, clamp01, envelope, rng, smooth, easeInOut, ink, wash } from './kit.ts';

const PERIOD = 18;
// Timeline (s)
const T_APP0 = 0.3, T_APP1 = 3.6; // approach from far away
const T_ORB1 = 11.0; // end of the inspection arc
const T_LINE = 12.0; // lined up in front of the port
const T_DOCK = 14.6; // contact
const T_FADE0 = 16.4, T_FADE1 = 17.6;

const R = 1.2; // inspection radius
const TH0 = -2.54; // arc start angle (behind, left)
const TH1 = 2 * Math.PI; // arc end: straight in front of the port (+x)
const BOB = 1.0; // the arc rises over the top, then dips under the bottom
const HT = 0.3; // target half size
const PORT_X = HT + 0.06; // tip of the target's docking collar
const C_SC = 1.5; // chaser drawing scale
const C_PORT = (0.085 + 0.06) * C_SC; // chaser centre -> tip of its own port
const X_DOCKED = PORT_X + C_PORT;
const VIEW_CONE = (16 * Math.PI) / 180;
const COS_WIDE = Math.cos(VIEW_CONE * 1.4); // the cone edge is soft
const APP_CONE = Math.tan((14 * Math.PI) / 180);
const START: readonly [number, number, number] = [-2.5, 0.85, 0.9];

// Viewer direction (for dimming far faces and the chaser when it is behind).
const EYE = (() => { const n = Math.hypot(0.55, 0.45, 1); return [0.55 / n, 0.45 / n, 1 / n] as const; })();

// ---- chaser path, written into C (no allocation) ----
const C = [0, 0, 0];
function orbit(k: number) {
  const th = TH0 + (TH1 - TH0) * k;
  C[0] = R * Math.cos(th); C[2] = R * Math.sin(th); C[1] = BOB * Math.sin(2 * Math.PI * k) * (1 - 0.25 * k);
}
// Approach: cubic Bezier from START into the arc start, tangent to it.
const O0 = (() => { orbit(0); return [C[0], C[1], C[2]] as const; })();
const TAN0 = (() => { const tx = -Math.sin(TH0), tz = Math.cos(TH0); return [tx, 2 * Math.PI * BOB / (TH1 - TH0) / R, tz] as const; })();
const B1 = [START[0] + 0.5, START[1] - 0.1, START[2] - 0.9];
const B2 = [O0[0] - 0.9 * TAN0[0], O0[1] - 0.9 * TAN0[1], O0[2] - 0.9 * TAN0[2]];
function pos(t: number) {
  if (t <= T_APP1) {
    const u = easeOutSoft(clamp01((t - T_APP0) / (T_APP1 - T_APP0))), v = 1 - u;
    for (let i = 0; i < 3; i++) C[i] = v * v * v * START[i] + 3 * v * v * u * B1[i] + 3 * v * u * u * B2[i] + u * u * u * O0[i];
  } else if (t <= T_ORB1) {
    orbit(easeInOut(clamp01((t - T_APP1) / (T_ORB1 - T_APP1))));
  } else {
    const k = easeInOut(clamp01((t - T_LINE) / (T_DOCK - T_LINE)));
    C[0] = R + (X_DOCKED - R) * k; C[1] = 0; C[2] = 0;
  }
}
function easeOutSoft(k: number) { return 1 - Math.pow(1 - k, 2.2) * (1 - 0.4 * k); }

/** Unit look direction from the chaser (C, already set) toward a slowly wandering aim point on the target. */
const LK = [1, 0, 0];
function look(t: number) {
  const w = envelope(t, T_APP1 - 0.5, T_APP1 + 0.8, T_ORB1 - 0.8, T_ORB1 + 0.2) * 0.17;
  const ax = w * Math.sin(2.3 * t), ay = w * Math.sin(1.7 * t + 1), az = w * Math.cos(2.9 * t);
  const lx = ax - C[0], ly = ay - C[1], lz = az - C[2], n = Math.hypot(lx, ly, lz);
  LK[0] = lx / n; LK[1] = ly / n; LK[2] = lz / n;
  return n;
}

// ---- inspection dots on the six target faces ----
interface Dot { p: [number, number, number]; n: [number, number, number]; seen: number; front: boolean }
const DOTS: Dot[] = [];
{
  const g = [-0.6, 0, 0.6];
  for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) for (const a of g) for (const b of g) {
    if (a === 0 && b === 0) continue; // face centre holds the port or a boom
    const p: [number, number, number] = [0, 0, 0], n: [number, number, number] = [0, 0, 0];
    p[ax] = sg * HT; n[ax] = sg;
    p[(ax + 1) % 3] = a * HT; p[(ax + 2) % 3] = b * HT;
    DOTS.push({ p, n, seen: T_ORB1, front: n[0] * EYE[0] + n[1] * EYE[1] + n[2] * EYE[2] > 0 });
  }
  // When does the camera cone first cover each dot from a good angle?
  // A dot that never passes the strict test lights when it was seen best.
  const best = DOTS.map(() => [-1, T_ORB1 - 0.5]);
  for (let t = T_APP1; t <= T_ORB1; t += 0.01) {
    pos(t); look(t);
    DOTS.forEach((d, i) => {
      if (d.seen < T_ORB1) return;
      const vx = d.p[0] - C[0], vy = d.p[1] - C[1], vz = d.p[2] - C[2], vl = Math.hypot(vx, vy, vz);
      const inCone = (vx * LK[0] + vy * LK[1] + vz * LK[2]) / vl > COS_WIDE;
      const facing = -(vx * d.n[0] + vy * d.n[1] + vz * d.n[2]) / vl;
      if (inCone && facing > (d.n[1] ? 0.3 : 0.8)) d.seen = t;
      else if (inCone && facing > best[i][0]) { best[i][0] = facing; best[i][1] = t; }
    });
  }
  DOTS.forEach((d, i) => { if (d.seen >= T_ORB1) d.seen = best[i][1]; });
}
export const DOCKING_DOTS = DOTS; // for tests

const r = rng(23);
const STARS = Array.from({ length: 70 }, () => [r(), r(), r()] as const);

export const docking: IconDef = {
  id: 'docking',
  title: 'A small chaser flies round a gold satellite, its camera lighting up every face green, then lines up and docks with the red port',
  period: PERIOD,
  still: 7.6,
  maxPts: 260,
  maxSegs: 480,
  style: {
    // inks: 0 gold foil, 1 panel blue, 2 chaser silver, 3 unseen grey, 4 seen green, 5 port red, 6 camera cyan, 7 white
    light: { p: '#e6ebff', s: '#8f9be0', a: '#ffe7a8', inks: ['#f4c34f', '#62a8ff', '#eef1ff', '#97a0c8', '#5df5a2', '#ff5d6c', '#8cf2ff', '#ffffff'] },
    dark: { p: '#dfe6ff', s: '#6874c4', a: '#ffe7a8', inks: ['#ffd062', '#74b4ff', '#e4e9ff', '#7d86b0', '#62ffaa', '#ff6676', '#8cf2ff', '#ffffff'] },
    paint(th, _P, W, H, uid) {
      const n = th === 'dark';
      const cx = Math.round(W * 0.06), cy = Math.round(H * 1.95), rr = Math.round(H * 1.05);
      let stars = '';
      for (const s of STARS) {
        const x = Math.round(s[0] * W), y = Math.round(s[1] * H * 0.9);
        stars += `<circle cx="${x}" cy="${y}" r="${(0.5 + s[2] * 1.1).toFixed(1)}" fill="#fff" fill-opacity="${(0.25 + 0.5 * s[2]).toFixed(2)}"/>`;
      }
      return wash(uid, W, H, n ? '#050920' : '#1a2763', n ? '#150f3a' : '#43378a', [
        [0.2, 0.18, 0.7, '#ff7eb6', n ? 0.13 : 0.22], [0.9, 0.8, 0.8, '#36d1c4', n ? 0.1 : 0.18], [0.55, 0.45, 0.55, '#8f7dff', 0.16],
      ]) + stars +
        `<defs><radialGradient id="${uid}-pl" cx=".4" cy=".15" r=".9"><stop offset="0" stop-color="${n ? '#2f5fa8' : '#5f9ee6'}"/><stop offset=".7" stop-color="${n ? '#173a73' : '#2e5fae'}"/><stop offset="1" stop-color="${n ? '#0c1f45' : '#1f3f86'}"/></radialGradient></defs>` +
        `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="url(#${uid}-pl)"/><circle cx="${cx}" cy="${cy}" r="${rr + 2}" stroke="#9fd8ff" stroke-opacity=".4" stroke-width="5" fill="none"/>`;
    },
  },
  view: { eye: [0.55, 0.45, 1], target: [0.05, 0.08, 0], fov: 30, halfW: 2.0, halfH: 1.15 },
  frame(t, f) {
    const g = envelope(t, 0, 0.9, T_FADE0, T_FADE1); // global fade
    const since = t - T_DOCK;
    const pulse = since > 0 ? Math.exp(-since * 2.2) * (1 - Math.exp(-since * 25)) : 0;
    const docked = smooth(T_DOCK, T_DOCK + 0.3, t);

    pos(t);
    const cx = C[0], cy = C[1], cz = C[2];
    const cl = look(t);
    const ux0 = LK[0], uy0 = LK[1], uz0 = LK[2];
    const behind = cx * EYE[0] + cy * EYE[1] + cz * EYE[2] < -0.25 ? 1 : 0;
    const depthDim = 1 - 0.55 * smooth(-0.1, -0.6, cx * EYE[0] + cy * EYE[1] + cz * EYE[2]);
    const camOn = envelope(t, T_APP1 - 0.8, T_APP1, T_ORB1 - 0.2, T_ORB1 + 0.6);

    // Short dotted trail.
    for (let k = 1; k <= 22; k++) {
      const tk = t - k * 0.09;
      if (tk < T_APP0) break;
      pos(tk);
      const fade = (1 - k / 23) * (1 - docked);
      f.pt(C[0], C[1], C[2], ink(7), 0, 0.5 * fade * g, 1.6 - k * 0.03);
    }

    if (behind) chaser(f, t, cx, cy, cz, g * depthDim, pulse);

    // Target: gold body with soft hatched faces (lit top, mid front, darker side).
    target(f, g, pulse);

    // Inspection dots.
    for (const d of DOTS) {
      const lit = smooth(d.seen, d.seen + 0.35, t);
      const pop = t > d.seen ? Math.exp(-(t - d.seen) * 3) : 0;
      const vis = d.front ? 1 : 0.32;
      f.pt(d.p[0], d.p[1], d.p[2], ink(3), 0, (1 - lit) * 0.85 * vis * g, 2.1);
      f.pt(d.p[0], d.p[1], d.p[2], ink(4), 0, lit * vis * g, 2.4 + 2.2 * pop);
      if (pop > 0.02 && vis > 0.5) f.pt(d.p[0], d.p[1], d.p[2], ink(4), 0, 0.35 * pop * g, 9);
    }

    // Camera view cone from the chaser's lens to the target.
    if (camOn > 0.01) {
      // basis perpendicular to the look direction
      let ax = uz0, ay = 0, az = -ux0; const an = Math.hypot(ax, az) || 1; ax /= an; az /= an;
      const bx = uy0 * az - uz0 * ay, by = uz0 * ax - ux0 * az, bz = ux0 * ay - uy0 * ax;
      const lx = cx + ux0 * C_PORT, ly = cy + uy0 * C_PORT, lz = cz + uz0 * C_PORT;
      const L = cl - C_PORT + 0.1, rad = L * Math.tan(VIEW_CONE);
      const ex = lx + ux0 * L, ey = ly + uy0 * L, ez = lz + uz0 * L;
      const al = 0.55 * camOn * g;
      const N = 28;
      for (let k = 0; k < N; k++) {
        const a0 = (k / N) * 2 * Math.PI, a1 = ((k + 1) / N) * 2 * Math.PI;
        const c0 = Math.cos(a0) * rad, s0 = Math.sin(a0) * rad, c1 = Math.cos(a1) * rad, s1 = Math.sin(a1) * rad;
        f.seg(ex + ax * c0 + bx * s0, ey + ay * c0 + by * s0, ez + az * c0 + bz * s0, ex + ax * c1 + bx * s1, ey + ay * c1 + by * s1, ez + az * c1 + bz * s1, ink(6), 0, al * 0.7);
        if (k % 2 === 0) f.seg(lx, ly, lz, ex + ax * c0 + bx * s0, ey + ay * c0 + by * s0, ez + az * c0 + bz * s0, ink(6), 0, al * 0.5, al * 0.08);
      }
    }

    // Approach corridor in front of the port while lining up and closing in.
    const corr = envelope(t, T_ORB1 - 0.2, T_LINE, T_DOCK - 0.4, T_DOCK + 0.8) * g;
    if (corr > 0.01) {
      const L = 1.15;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 2 * Math.PI;
        f.seg(PORT_X, 0, 0, PORT_X + L, L * APP_CONE * Math.cos(a), L * APP_CONE * Math.sin(a), ink(5), 0, 0.45 * corr, 0.05 * corr);
      }
      for (let i = 1; i <= 3; i++) { const x = 0.33 * i; ringX(f, PORT_X + x, x * APP_CONE, 22, ink(5), 0, 0.4 * corr * (1 - x / 1.4)); }
      for (let k = 1; k <= 9; k++) f.pt(PORT_X + k * 0.11, 0, 0, ink(7), 0, 0.5 * corr, 1.3);
    }

    if (!behind) chaser(f, t, cx, cy, cz, g * depthDim, pulse);

    // Contact pulse: soft rings expanding round the joined ports.
    if (since > 0 && since < 1.6) {
      const k = since / 1.6;
      ringX(f, PORT_X, 0.1 + 0.55 * Math.sqrt(k), 40, ink(7), 1, (1 - k) * 0.85 * g);
      ringX(f, PORT_X, 0.06 + 0.3 * Math.sqrt(k), 32, ink(4), 0.3, (1 - k) * 0.6 * g);
    }
  },
};

/** Panel outline in the local XZ plane: x in [-pw, pw], z from zi to zo. */
function rectZ(f: Frame, pw: number, zi: number, zo: number, s: number, al: number) {
  f.seg(-pw, 0, zi, pw, 0, zi, s, 0, al);
  f.seg(pw, 0, zi, pw, 0, zo, s, 0, al);
  f.seg(pw, 0, zo, -pw, 0, zo, s, 0, al);
  f.seg(-pw, 0, zo, -pw, 0, zi, s, 0, al);
}

/** Circle in the YZ plane at x (current transform). */
function ringX(f: Frame, x: number, r0: number, n: number, s: number, a: number, al: number) {
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * 2 * Math.PI, a1 = ((k + 1) / n) * 2 * Math.PI;
    f.seg(x, r0 * Math.cos(a0), r0 * Math.sin(a0), x, r0 * Math.cos(a1), r0 * Math.sin(a1), s, a, al);
  }
}

function target(f: Frame, g: number, pulse: number) {
  f.identity();
  const h = HT, gold = ink(0), blue = ink(1);
  f.box(0, 0, 0, h, h, h, gold, 0.35 * pulse, 0.95 * g);
  // hatch "fill": top (lit), front +z, side +x
  for (let i = 1; i < 14; i++) {
    const v = -h + (2 * h * i) / 14;
    f.seg(-h, h, v, h, h, v, gold, 0.3, 0.3 * g);
    f.seg(v, -h, h, v, h, h, gold, 0, 0.2 * g);
    f.seg(h, -h, v, h, h, v, gold, 0, 0.12 * g);
  }
  // rim light along the top-front edges
  f.seg(-h, h, h, h, h, h, ink(7), 0, 0.55 * g);
  f.seg(h, h, -h, h, h, h, ink(7), 0, 0.4 * g);
  // solar wings on booms along +-z
  for (let sg = -1; sg <= 1; sg += 2) {
    const zi = sg * 0.44, zo = sg * 0.98, pw = 0.17;
    f.seg(0, 0, sg * h, 0, 0, zi, gold, 0, 0.7 * g);
    rectZ(f, pw, zi, zo, blue, 0.9 * g);
    for (let k = 1; k < 4; k++) { const z = zi + ((zo - zi) * k) / 4; f.seg(-pw, 0, z, pw, 0, z, blue, 0, 0.5 * g); }
    f.seg(0, 0, zi, 0, 0, zo, blue, 0, 0.45 * g);
    f.seg(-pw * 0.5, 0, zi, -pw * 0.5, 0, zo, blue, 0, 0.25 * g);
    for (let k = 1; k < 9; k++) { const x = -pw + (2 * pw * k) / 9; f.seg(x, 0, zi, x, 0, zo, blue, 0, 0.22 * g); }
  }
  // docking port: collar and red ring on +x
  ringX(f, h + 0.005, 0.1, 18, ink(5), 0, 0.6 * g);
  ringX(f, PORT_X, 0.1, 18, ink(5), 0.4 * pulse, 0.95 * g);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * 2 * Math.PI + 0.4; f.seg(h, 0.1 * Math.cos(a), 0.1 * Math.sin(a), PORT_X, 0.1 * Math.cos(a), 0.1 * Math.sin(a), ink(5), 0, 0.5 * g); }
  f.pt(PORT_X, 0, 0, ink(5), 0, 0.7 * g, 2.6);
}

function chaser(f: Frame, t: number, x: number, y: number, z: number, g: number, pulse: number) {
  // Local -x (its port and camera) always faces the target.
  const dx = LK[0], dy = LK[1], dz = LK[2];
  f.pose(x, y, z, 0, Math.atan2(dz, -dx), -Math.asin(Math.max(-1, Math.min(1, dy))), C_SC);
  const hx = 0.085, hy = 0.07, hz = 0.07, silver = ink(2), blue = ink(1);
  f.box(0, 0, 0, hx, hy, hz, silver, 0.4 * pulse, 0.95 * g);
  for (let i = 1; i < 7; i++) {
    const v = -hz + (2 * hz * i) / 7, w = -hy + (2 * hy * i) / 7;
    f.seg(-hx, hy, v, hx, hy, v, silver, 0, 0.4 * g);
    f.seg(-hx, w, hz, hx, w, hz, silver, 0, 0.28 * g);
  }
  // little solar panels
  for (let sg = -1; sg <= 1; sg += 2) {
    const zi = sg * 0.1, zo = sg * 0.27, pw = 0.055;
    f.seg(0, 0, sg * hz, 0, 0, zi, silver, 0, 0.7 * g);
    rectZ(f, pw, zi, zo, blue, 0.95 * g);
    f.seg(0, 0, zi, 0, 0, zo, blue, 0, 0.5 * g);
    for (let k = 1; k < 4; k++) { const zm = zi + ((zo - zi) * k) / 4; f.seg(-pw, 0, zm, pw, 0, zm, blue, 0, 0.45 * g); }
  }
  // docking port with a camera lens
  ringX(f, -hx - 0.06, 0.045, 12, ink(5), 0.4 * pulse, 0.85 * g);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * 2 * Math.PI + 0.4; f.seg(-hx, 0.045 * Math.cos(a), 0.045 * Math.sin(a), -hx - 0.06, 0.045 * Math.cos(a), 0.045 * Math.sin(a), silver, 0, 0.5 * g); }
  const blink = 0.6 + 0.4 * Math.sin(t * 2 * Math.PI * 0.5);
  f.pt(-hx - 0.06, 0, 0, ink(6), 0, 0.95 * g, 3);
  f.pt(-hx - 0.06, 0, 0, ink(6), 0, 0.25 * g * blink, 7);
  // antenna with a soft beacon
  f.seg(0, hy, 0, 0.03, hy + 0.07, 0, silver, 0, 0.7 * g);
  f.pt(0.03, hy + 0.07, 0, ink(5), 0, (0.4 + 0.5 * blink) * g, 2.2);
  f.identity();
}
