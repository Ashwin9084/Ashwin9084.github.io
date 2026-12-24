// Trackerless 3D ultrasound icon: fan-shaped 2D ultrasound frames sweep along a path and stack into
// a 3D volume. The estimated path drifts; a second, reversed pass (dotted) runs
// back and disagrees the other way; the two are combined, the path is pulled
// straight and the volume holds and breathes. (No method internals: under review.)

import { type IconDef, type Frame, clamp01, easeInOut, envelope, gauss, lerp, rng, smooth, ink, wash } from './kit.ts';

const PERIOD = 11;
const K = 13; // frames
const M = 170; // speckle points per frame
const X0 = -1.1, X1 = 1.1;
const APEX = 0.6; // apex height (local y)
const TH = 0.62, R0 = 0.13, R1 = 1.0;
const T1 = 0.3, T1E = 4.1; // pass 1
const T2 = 4.5, T2E = 6.7; // pass 2 (reversed)
const TC = 6.9, TCE = 8.2; // combine
const FADE = 10.1;

// Organ: an ellipsoid the volume reveals; a small vessel runs along the sweep.
const ORG = { cy: 0.02, cz: 0.02, rx: 1.0, ry: 0.27, rz: 0.33 };
const VES = { y: -0.25, z: 0.16, r: 0.065 };

const FY = new Float32Array(K * M), FZ = new Float32Array(K * M), FA = new Float32Array(K * M), FS = new Float32Array(K * M);
(() => {
  const r = rng(5);
  for (let i = 0; i < K; i++) {
    const x = lerp(X0, X1, i / (K - 1));
    const sc = Math.sqrt(Math.max(0, 1 - (x / ORG.rx) ** 2));
    const ey = ORG.ry * sc, ez = ORG.rz * sc;
    const inFan = (y: number, z: number) => {
      const dy = APEX - y, rr = Math.hypot(dy, z);
      return dy > 0 && rr > R0 && rr < R1 && Math.abs(Math.atan2(z, dy)) < TH;
    };
    let n = 0;
    while (n < M) {
      const j = i * M + n;
      const kind = r();
      let y: number, z: number, a: number, s: number;
      if (kind < 0.36 && ey > 0.04) { // organ wall: bright rim
        const ang = r() * 2 * Math.PI, j1 = 1 + gauss(r) * 0.035;
        y = ORG.cy + ey * j1 * Math.sin(ang); z = ORG.cz + ez * j1 * Math.cos(ang);
        a = 0.75 + 0.25 * r(); s = 0;
      } else if (kind < 0.46) { // vessel rim
        const ang = r() * 2 * Math.PI, rr = VES.r * (1 + gauss(r) * 0.06);
        y = VES.y + rr * Math.sin(ang); z = VES.z + rr * Math.cos(ang);
        a = 0.7 + 0.3 * r(); s = 0.1;
      } else { // speckle
        const rr = Math.sqrt(lerp(R0 * R0, R1 * R1, r())), th = (r() * 2 - 1) * TH;
        y = APEX - rr * Math.cos(th); z = rr * Math.sin(th);
        const insideOrg = ((y - ORG.cy) / Math.max(ey, 1e-3)) ** 2 + ((z - ORG.cz) / Math.max(ez, 1e-3)) ** 2 < 0.85;
        const insideVes = Math.hypot(y - VES.y, z - VES.z) < VES.r * 0.8;
        if ((insideOrg && r() > 0.2) || insideVes) continue; // hypoechoic: mostly empty
        a = 0.3 + 0.5 * r() * (1 - 0.5 * (rr - R0) / (R1 - R0)); s = 0.4 + 0.45 * r();
      }
      if (!inFan(y, z)) continue;
      FY[j] = y; FZ[j] = z; FA[j] = a; FS[j] = s; n++;
    }
  }
})();

// Drift of each pass at sweep position p in [0,1]; pass 2 accumulates from the far end.
const D = [0, 0, 0]; // dy, dz, yaw
function drift(pass: 1 | 2, p: number) {
  if (pass === 1) { D[0] = 0.3 * p * p; D[1] = -0.18 * Math.pow(p, 1.5); D[2] = 0.3 * p; }
  else { const q = 1 - p; D[0] = -0.26 * q * q; D[1] = 0.16 * Math.pow(q, 1.5); D[2] = -0.26 * q; }
}

const C = [0, 0, 0]; // scratch rotated centre
function yawPt(W: number, x: number, y: number, z: number) {
  const c = Math.cos(W), s = Math.sin(W);
  C[0] = c * x + s * z; C[1] = y; C[2] = -s * x + c * z;
}

function fanOutline(f: Frame, s: number, a: number, al: number) {
  const n = 12;
  for (let k = 0; k < n; k++) {
    const t0 = -TH + (2 * TH * k) / n, t1 = -TH + (2 * TH * (k + 1)) / n;
    f.seg(0, APEX - R1 * Math.cos(t0), R1 * Math.sin(t0), 0, APEX - R1 * Math.cos(t1), R1 * Math.sin(t1), s, a, al);
    if (k % 2 === 0) f.seg(0, APEX - R0 * Math.cos(t0), R0 * Math.sin(t0), 0, APEX - R0 * Math.cos(t1), R0 * Math.sin(t1), s, a, al);
  }
  for (let e = -1; e <= 1; e += 2) {
    f.seg(0, APEX - R0 * Math.cos(TH), e * R0 * Math.sin(TH), 0, APEX - R1 * Math.cos(TH), e * R1 * Math.sin(TH), s, a, al);
  }
}

export const freehand: IconDef = {
  id: 'freehand',
  title: 'Fan-shaped ultrasound frames sweep along a path and stack into a 3D volume; a drifting path is pulled straight by a second, reversed pass',
  period: PERIOD,
  still: 5.6,
  maxPts: K * M + 120,
  maxSegs: K * 32 + 140,
  style: {
    // ultrasound teal and blue slices; a warm organ wall and a red vessel build a coloured volume
    light: { p: '#1f8f9c', s: '#86b9e2', a: '#e0674b', inks: ['#17a3a1', '#2b86d2', '#4f6de0', '#7d57d6', '#f08a4b', '#e2445c', '#334155'] },
    dark: { p: '#62dccf', s: '#5a8fd6', a: '#f2b66d', inks: ['#3fd6c9', '#5aaaf2', '#7f8cff', '#b08cff', '#ffad66', '#ff6b80', '#cbd5e1'] },
    paint(th, _P, W, H, uid) {
      const n = th === 'dark';
      return wash(uid, W, H, n ? '#071a26' : '#e8f7f6', n ? '#0e2238' : '#dde8fa', [
        [0.5, 0.55, 0.7, n ? '#1aa3a8' : '#7fd8d2', n ? 0.22 : 0.4], [0.82, 0.3, 0.5, n ? '#5b6ee8' : '#b7c2ff', n ? 0.18 : 0.4],
      ]);
    },
  },
  view: { eye: [0.95, 0.5, 1], target: [0.02, 0.17, 0], fov: 30, halfW: 1.5, halfH: 0.86 },
  frame(t, f) {
    const g = envelope(t, 0, 0.5, FADE, PERIOD - 0.05);
    const W = 0.14 * Math.sin((2 * Math.PI * t) / PERIOD - 0.6); // slow sway shows depth
    const c = easeInOut(clamp01((t - TC) / (TCE - TC))); // combine progress
    const breathe = 1 + 0.018 * smooth(TCE, TCE + 0.6, t) * Math.sin((t - TCE) * 2.4);
    const merged = smooth(TC, TCE, t) * (1 - smooth(TCE + 0.6, FADE, t)); // accent tint as paths agree

    // Frames.
    for (let i = 0; i < K; i++) {
      const p = i / (K - 1);
      const ti = lerp(T1, T1E, p);
      const age = t - ti;
      if (age < 0) continue;
      const fresh = Math.exp(-age * 2.2);
      drift(1, p);
      const dy = D[0] * (1 - c), dz = D[1] * (1 - c), yaw = D[2] * (1 - c);
      const x = lerp(X0, X1, p) * breathe;
      yawPt(W, x, dy, dz);
      f.pose(C[0], C[1], C[2], 0, W + yaw, 0, breathe);
      const appear = smooth(0, 0.25, age);
      const ramp = ink(Math.min(3, Math.floor(p * 4))); // slices shade teal -> blue -> violet along the sweep
      fanOutline(f, ramp, 0, g * appear * (0.45 + 0.5 * fresh));
      const spA = g * appear * (0.5 + 0.5 * fresh) * (0.9 + 0.1 * Math.sin(t * 1.7 + i));
      for (let k = 0; k < M; k++) {
        const j = i * M + k;
        const sj = FS[j] === 0 ? ink(4) : FS[j] < 0.2 ? ink(5) : FS[j] < 0.62 ? ramp : FS[j];
        f.pt(0, FY[j], FZ[j], sj, 0, FA[j] * spA, 1.15 + 0.5 * (FS[j] < 0.2 ? 1 : 1 - FS[j]));
      }
    }
    f.pose(0, 0, 0, 0, W, 0);

    // Pass 1 path (solid): apex positions; head = probe.
    const head1 = clamp01((t - T1) / (T1E - T1));
    const N = 40;
    for (let k = 0; k < N; k++) {
      const p0 = k / N, p1 = (k + 1) / N;
      if (p0 > head1) break;
      const pe = Math.min(p1, head1);
      drift(1, p0); const y0 = APEX + 0.04 + D[0] * (1 - c), z0 = D[1] * (1 - c);
      drift(1, pe); const y1 = APEX + 0.04 + D[0] * (1 - c), z1 = D[1] * (1 - c);
      f.seg(lerp(X0, X1, p0) * breathe, y0, z0, lerp(X0, X1, pe) * breathe, y1, z1, 0, merged * 0.8, 0.85 * g);
    }
    // Probe glyph rides the head of pass 1, then of pass 2.
    const inPass2 = t >= T2 && t < T2E + 0.3;
    const pr = inPass2 ? 1 - clamp01((t - T2) / (T2E - T2)) : head1;
    const probeA = g * (t < T1E + 0.3 ? smooth(T1 - 0.2, T1, t) : inPass2 ? smooth(T2 - 0.2, T2, t) : 0);
    if (probeA > 0.01) {
      drift(inPass2 ? 2 : 1, pr);
      const px = lerp(X0, X1, pr) * breathe, py = APEX + 0.04 + D[0], pz = D[1];
      f.pose(0, 0, 0, 0, W, 0);
      f.box(px, py + 0.07, pz, 0.035, 0.07, 0.11, ink(6), 0, 0.85 * probeA);
      f.pt(px, py, pz, 0, inPass2 ? 0.5 : 0, 0.9 * probeA, 2.6);
    }

    // Pass 2 path (dotted), reversed; converges onto the merged path while combining.
    const head2 = clamp01((t - T2) / (T2E - T2));
    if (head2 > 0) {
      const dots = 44, a2 = g * (1 - smooth(TCE - 0.2, TCE + 0.6, t));
      for (let k = 0; k <= dots; k++) {
        const p = 1 - k / dots;
        if (k / dots > head2) break;
        drift(2, p);
        const y = APEX + 0.04 + D[0] * (1 - c), z = D[1] * (1 - c);
        f.pt(lerp(X0, X1, p) * breathe, y, z, 0.25, 0.35 + 0.65 * merged, 0.8 * a2, 1.7);
      }
    }
  },
};
