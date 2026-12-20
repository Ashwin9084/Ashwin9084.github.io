// Docking icon, told in one continuous shot: a small chaser drifts in from deep
// space and tours a gold target face by face: it glides to a station, holds while its
// camera cone scans that face dot by dot (grey to green), then glides on to the next,
// then lines up in front of the red docking port, closes in and docks with a
// soft contact pulse. A brief hold, a fade, and the loop repeats.

import { type IconDef, type Frame, clamp01, envelope, rng, smooth, easeInOut, ink, wash } from './kit.ts';

const PERIOD = 37;
// Timeline (s): approach, then a slow face-by-face tour (glide to a station,
// hold and scan that face, glide on), then line up and dock.
const T_APP0 = 0.3, T_APP1 = 3.8; // approach to the first station
const HOLD = 2.4, MOVE = 2.0; // per station
// Stations: viewing positions in front of each face (back, front, top, far side, bottom, port side).
const STATIONS: readonly (readonly [number, number, number])[] = [
  [-1.2, 0.15, 0.25], [0.2, 0.35, 1.1], [0.25, 0.98, 0.3], [-0.1, 0.4, -1.25], [0.3, -0.88, 0.2], [1.2, 0.2, 0.15],
];
const FACE_OF = [[-1, 0, 0], [0, 0, 1], [0, 1, 0], [0, 0, -1], [0, -1, 0], [1, 0, 0]] as const; // normal each station inspects
const holdStart = (i: number) => T_APP1 + i * (HOLD + MOVE);
const T_ORB1 = holdStart(STATIONS.length - 1) + HOLD; // tour ends
const T_LINE = T_ORB1 + 1.8; // lined up in front of the port
const T_DOCK = T_LINE + 3.2; // contact
const T_FADE0 = T_DOCK + 2.0, T_FADE1 = T_DOCK + 3.2;

const R = 1.2; // stand-off before the final approach
const HT = 0.3; // target half size
const PORT_X = HT + 0.06; // tip of the target's docking collar
const C_SC = 1.5; // chaser drawing scale
const C_PORT = (0.085 + 0.06) * C_SC; // chaser centre -> tip of its own port
const X_DOCKED = PORT_X + C_PORT;
const VIEW_CONE = (16 * Math.PI) / 180;
const SCAN0 = 0.35, SCAN_LEN = HOLD - 0.75; // scan window inside each hold
const APP_CONE = Math.tan((14 * Math.PI) / 180);
const START: readonly [number, number, number] = [-2.5, 0.85, 0.9];

// Viewer direction (for dimming far faces and the chaser when it is behind).
const EYE = (() => { const n = Math.hypot(0.55, 0.45, 1); return [0.55 / n, 0.45 / n, 1 / n] as const; })();

// ---- chaser path, written into C (no allocation) ----
const C = [0, 0, 0];
/** Slow glide between two stations round the target (direction slerp-ish, a little wider mid-way). */
function glide(a: readonly number[], b: readonly number[], k: number) {
  const e = easeInOut(k);
  const ra = Math.hypot(a[0], a[1], a[2]), rb = Math.hypot(b[0], b[1], b[2]);
  let x = a[0] / ra + (b[0] / rb - a[0] / ra) * e, y = a[1] / ra + (b[1] / rb - a[1] / ra) * e, z = a[2] / ra + (b[2] / rb - a[2] / ra) * e;
  const n = Math.hypot(x, y, z), rr = ra + (rb - ra) * e + 0.25 * Math.sin(Math.PI * e);
  x /= n; y /= n; z /= n;
  C[0] = x * rr; C[1] = y * rr; C[2] = z * rr;
}
// Approach: cubic Bezier from START into the first station.
const S0 = STATIONS[0];
const B1 = [START[0] + 0.5, START[1] - 0.1, START[2] - 0.6];
const B2 = [S0[0] - 0.6, S0[1] + 0.2, S0[2] + 0.5];
const END_TOUR = [R, 0, 0];
function pos(t: number) {
  if (t <= T_APP1) {
    const u = easeOutSoft(clamp01((t - T_APP0) / (T_APP1 - T_APP0))), v = 1 - u;
    for (let i = 0; i < 3; i++) C[i] = v * v * v * START[i] + 3 * v * v * u * B1[i] + 3 * v * u * u * B2[i] + u * u * u * S0[i];
  } else if (t <= T_ORB1) {
    const i = Math.min(STATIONS.length - 1, Math.floor((t - T_APP1) / (HOLD + MOVE)));
    const into = t - holdStart(i);
    if (into <= HOLD || i === STATIONS.length - 1) { C[0] = STATIONS[i][0]; C[1] = STATIONS[i][1]; C[2] = STATIONS[i][2]; }
    else glide(STATIONS[i], STATIONS[i + 1], (into - HOLD) / MOVE);
    // a tiny drift while holding so it never looks frozen
    C[1] += 0.015 * Math.sin(t * 1.3);
  } else if (t <= T_LINE) {
    const k = easeInOut(clamp01((t - T_ORB1) / (T_LINE - T_ORB1))), L = STATIONS[STATIONS.length - 1];
    C[0] = L[0] + (END_TOUR[0] - L[0]) * k; C[1] = (L[1] + 0.015 * Math.sin(T_ORB1 * 1.3)) * (1 - k); C[2] = L[2] * (1 - k);
  } else {
    const k = easeInOut(clamp01((t - T_LINE - 0.2) / (T_DOCK - T_LINE - 0.2)));
    C[0] = R + (X_DOCKED - R) * k; C[1] = 0; C[2] = 0;
  }
}
function easeOutSoft(k: number) { return 1 - Math.pow(1 - k, 2.2) * (1 - 0.4 * k); }

/** Unit look direction from the chaser (C, already set) toward a slowly wandering aim point on the target. */
const LK = [1, 0, 0];
function look(t: number) {
  // While holding at a station the camera pans slowly from dot to dot across that face.
  let ax = 0, ay = 0, az = 0;
  if (t >= T_APP1 && t < T_ORB1 && FACE_DOTS.length) {
    const i = Math.min(STATIONS.length - 1, Math.floor((t - T_APP1) / (HOLD + MOVE)));
    const into = t - holdStart(i), list = FACE_DOTS[i];
    const w = 0.85 * envelope(into, 0, 0.35, HOLD - 0.25, HOLD + 0.4);
    if (w > 0) {
      const s = clamp01((into - SCAN0) / SCAN_LEN) * (list.length - 1);
      const j = Math.min(list.length - 2, Math.floor(s)), fr = smooth(0, 1, s - j);
      const p = list[j].p, q = list[j + 1].p;
      ax = w * (p[0] + (q[0] - p[0]) * fr); ay = w * (p[1] + (q[1] - p[1]) * fr); az = w * (p[2] + (q[2] - p[2]) * fr);
    }
  }
  const lx = ax - C[0], ly = ay - C[1], lz = az - C[2], n = Math.hypot(lx, ly, lz);
  LK[0] = lx / n; LK[1] = ly / n; LK[2] = lz / n;
  return n;
}

// ---- inspection dots on the six target faces ----
interface Dot { p: [number, number, number]; n: [number, number, number]; seen: number; front: boolean }
const DOTS: Dot[] = [];
const FACE_DOTS: Dot[][] = []; // per station, in scan order
{
  const g = [-0.6, 0, 0.6];
  for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) for (const a of g) for (const b of g) {
    if (a === 0 && b === 0) continue; // face centre holds the port or a boom
    const p: [number, number, number] = [0, 0, 0], n: [number, number, number] = [0, 0, 0];
    p[ax] = sg * HT; n[ax] = sg;
    p[(ax + 1) % 3] = a * HT; p[(ax + 2) % 3] = b * HT;
    DOTS.push({ p, n, seen: T_ORB1, front: n[0] * EYE[0] + n[1] * EYE[1] + n[2] * EYE[2] > 0 });
  }
  // Each station scans its own face, one dot at a time, in a snake order.
  STATIONS.forEach((_, i) => {
    const nf = FACE_OF[i];
    const list = DOTS.filter((d) => d.n[0] === nf[0] && d.n[1] === nf[1] && d.n[2] === nf[2]);
    const ax = nf[0] ? 0 : nf[1] ? 1 : 2, u = (ax + 1) % 3, v = (ax + 2) % 3;
    const row = (d: Dot) => Math.round(d.p[u] / (0.6 * HT)); // -1, 0, 1
    list.sort((a, b) => (row(b) - row(a)) || (row(a) === 0 ? b.p[v] - a.p[v] : a.p[v] - b.p[v]));
    list.forEach((d, j) => { d.seen = holdStart(i) + SCAN0 + (j * SCAN_LEN) / (list.length - 1); });
    FACE_DOTS.push(list);
  });
}
export const DOCKING_DOTS = DOTS; // for tests
export const DOCKING_TOUR = { stations: STATIONS.length, holdStart, HOLD, MOVE, faceOf: FACE_OF, faceDots: FACE_DOTS };

const r = rng(23);
const STARS = Array.from({ length: 70 }, () => [r(), r(), r()] as const);

export const docking: IconDef = {
  id: 'docking',
  title: 'A small chaser tours a gold satellite face by face, pausing to scan each one green with its camera, then lines up and docks with the red port',
  period: PERIOD,
  still: 14.6, // holding over the top face, mid-scan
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

    // Inspection dots (each capture also gives a soft shutter blink at the lens).
    let shutter = 0;
    for (const d of DOTS) {
      if (t > d.seen && t - d.seen < 0.4) shutter = Math.max(shutter, Math.exp(-(t - d.seen) * 9));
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
      const L = cl - C_PORT + 0.05, rad = L * Math.tan(VIEW_CONE) * 0.8;
      const ex = lx + ux0 * L, ey = ly + uy0 * L, ez = lz + uz0 * L;
      const al = (0.5 + 0.35 * shutter) * camOn * g;
      f.pt(lx, ly, lz, ink(7), 0, 0.8 * shutter * camOn * g, 5 + 5 * shutter);
      f.pt(ex, ey, ez, ink(6), 0, 0.35 * camOn * g, 4);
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
