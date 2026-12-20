// Discovery icon (generalized class discovery: cryo-ET prototypes, GraphVL): a
// cloud of unlabelled samples. Known classes settle around their prototype rings;
// the remaining scattered group condenses, then splits into new clusters, each
// given its own new (accent) prototype ring; faint graph edges link neighbours.
// Hold, fade, repeat.

import { type Frame, type IconDef, clamp01, easeInOut, envelope, gauss, lerp, rng, smooth, ink, wash } from './kit.ts';

const PERIOD = 12;
const T_K0 = 0.5, T_K1 = 3.4; // known samples settle
const T_C0 = 3.6, T_C1 = 5.6; // unknown group condenses
const T_S0 = 5.9, T_S1 = 7.5; // ...and splits
const T_FADE0 = 10.7, T_FADE1 = 11.9;

// Cluster centres: three known, two new; the new ones condense at BLOB first.
const CC = [[-1.02, 0.4, 0.05], [-1.1, -0.4, -0.1], [-0.3, 0.06, 0.12], [0.72, 0.42, -0.05], [0.92, -0.36, 0.08]] as const;
const KNOWN = 3, NC = CC.length;
const BLOB = [0.8, 0.03, 0] as const;
const PER = 38, N = NC * PER, RING = 0.27;

const SX = new Float32Array(N), SY = new Float32Array(N), SZ = new Float32Array(N); // scattered start
const FX = new Float32Array(N), FY = new Float32Array(N), FZ = new Float32Array(N); // final (in cluster)
const BX = new Float32Array(N), BY = new Float32Array(N), BZ = new Float32Array(N); // condensed blob
const DL = new Float32Array(N), PH = new Float32Array(N);
const CX = new Float32Array(N), CY = new Float32Array(N), CZ = new Float32Array(N); // current (scratch)
const K_NN = 2;
const EDGE = new Int16Array(N * K_NN);
(() => {
  const r = rng(73);
  for (let i = 0; i < N; i++) {
    const c = Math.floor(i / PER), C = CC[c];
    SX[i] = (r() * 2 - 1) * 1.5; SY[i] = (r() * 2 - 1) * 0.78; SZ[i] = (r() * 2 - 1) * 0.4;
    FX[i] = C[0] + gauss(r) * 0.085; FY[i] = C[1] + gauss(r) * 0.08; FZ[i] = C[2] + gauss(r) * 0.07;
    BX[i] = BLOB[0] + gauss(r) * 0.17; BY[i] = BLOB[1] + gauss(r) * 0.2; BZ[i] = BLOB[2] + gauss(r) * 0.1;
    DL[i] = r(); PH[i] = r() * 2 * Math.PI;
  }
  // Graph edges: each sample's nearest neighbours within its own (final) cluster.
  for (let i = 0; i < N; i++) {
    const c = Math.floor(i / PER), best: [number, number][] = [];
    for (let j = c * PER; j < (c + 1) * PER; j++) {
      if (j === i) continue;
      best.push([Math.hypot(FX[i] - FX[j], FY[i] - FY[j], FZ[i] - FZ[j]), j]);
    }
    best.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < K_NN; k++) EDGE[i * K_NN + k] = best[k][1];
  }
})();

function ring(f: Frame, cx: number, cy: number, cz: number, rr: number, sweep: number, s: number, a: number, al: number) {
  const n = 40;
  for (let k = 0; k < n; k++) {
    if (k / n >= sweep) break;
    const a0 = (k / n) * 2 * Math.PI + 1.2, a1 = ((k + 1) / n) * 2 * Math.PI + 1.2;
    f.seg(cx + rr * Math.cos(a0), cy + rr * Math.sin(a0), cz, cx + rr * Math.cos(a1), cy + rr * Math.sin(a1), cz, s, a, al);
  }
}

export const discovery: IconDef = {
  id: 'discovery',
  title: 'Samples settle around known class prototypes; a scattered group condenses and splits into new clusters, each with its own new prototype ring',
  period: PERIOD,
  still: 9.0,
  maxPts: N + NC + 20,
  maxSegs: N * K_NN + NC * 40 + 2 * 40 + 20,
  style: {
    // known classes coral, teal and blue; the two new classes arrive in magenta and lime
    light: { p: '#3a4a7a', s: '#a9b0c4', a: '#f5b83d', inks: ['#e8604c', '#1a9e94', '#3a78d8', '#d8409c', '#6cb82e'] },
    dark: { p: '#c9d2f0', s: '#5b6380', a: '#ffd27a', inks: ['#ff8a73', '#3fd6c4', '#6aa6ff', '#ff6fc0', '#a6e85a'] },
    paint(th, _P, W, H, uid) {
      const n = th === 'dark';
      return wash(uid, W, H, n ? '#11142a' : '#f6f2fc', n ? '#0e1d2b' : '#e9f4f6', [
        [0.22, 0.35, 0.55, n ? '#e8604c' : '#ffd0c6', n ? 0.12 : 0.5], [0.25, 0.75, 0.5, n ? '#1a9e94' : '#c4efe9', n ? 0.12 : 0.55],
        [0.78, 0.5, 0.6, n ? '#d8409c' : '#f9d0ea', n ? 0.12 : 0.5],
      ]);
    },
  },
  view: { eye: [0.15, 0.32, 1], target: [-0.08, 0.0, 0], fov: 30, halfW: 1.6, halfH: 0.86 },
  frame(t, f) {
    const g = envelope(t, 0, 0.7, T_FADE0, T_FADE1);
    f.pose(0, 0, 0, 0, 0.2 * Math.sin((2 * Math.PI * t) / PERIOD - 1.2), 0); // slow sway shows depth
    const newTint = smooth(T_S1 - 0.3, T_S1 + 0.7, t);

    // Samples.
    for (let i = 0; i < N; i++) {
      const c = Math.floor(i / PER), d = DL[i] * 0.9;
      const drift = 0.025 * Math.sin(t * 0.9 + PH[i]);
      let x: number, y: number, z: number, s: number, a: number;
      if (c < KNOWN) {
        const k = easeInOut(clamp01((t - T_K0 - d) / (T_K1 - T_K0 - 0.9)));
        x = lerp(SX[i], FX[i], k); y = lerp(SY[i], FY[i], k); z = lerp(SZ[i], FZ[i], k);
        s = k > 0.6 ? ink(c) : 0.6 * (1 - k); a = 0; // takes its class colour as it settles
      } else {
        const kc = easeInOut(clamp01((t - T_C0 - d * 0.7) / (T_C1 - T_C0 - 0.6)));
        const ks = easeInOut(clamp01((t - T_S0 - d * 0.5) / (T_S1 - T_S0 - 0.45)));
        x = lerp(lerp(SX[i], BX[i], kc), FX[i], ks); y = lerp(lerp(SY[i], BY[i], kc), FY[i], ks); z = lerp(lerp(SZ[i], BZ[i], kc), FZ[i], ks);
        s = ks > 0.6 ? ink(c) : 0.6 * (1 - ks); a = 0; // the new classes pop in fresh colours
      }
      x += drift; y += drift * 0.6 * Math.cos(PH[i]);
      CX[i] = x; CY[i] = y; CZ[i] = z;
      f.pt(x, y, z, s, a, (s > 1.5 ? 0.85 : 0.55 + 0.25 * (1 - s)) * g, 1.45 + (s > 1.5 ? 0.4 : 0));
    }

    // Graph edges between neighbours: known ones once settled, new ones after the split.
    const eK = smooth(T_K1 - 0.6, T_K1 + 0.8, t), eN = smooth(T_S1 - 0.4, T_S1 + 1.0, t);
    for (let i = 0; i < N; i++) {
      const c = Math.floor(i / PER), e = c < KNOWN ? eK : eN;
      if (e <= 0) continue;
      for (let k = 0; k < K_NN; k++) {
        const j = EDGE[i * K_NN + k];
        if (j < i && EDGE[j * K_NN] === i) continue; // mutual pair: draw once
        f.seg(CX[i], CY[i], CZ[i], CX[j], CY[j], CZ[j], ink(c), 0, 0.3 * e * g);
      }
    }

    // Prototype rings: known ones draw in as their samples settle; new ones after the split.
    for (let c = 0; c < NC; c++) {
      const C = CC[c];
      const known = c < KNOWN;
      const sw = known ? smooth(T_K1 - 1.0, T_K1 + 0.6, t) : smooth(T_S1 - 0.5, T_S1 + 0.7, t);
      if (sw <= 0) continue;
      ring(f, C[0], C[1], C[2], RING, sw, ink(c), 0, (known ? 0.7 : 0.9) * g);
      f.pt(C[0], C[1], C[2], ink(c), 0, 0.95 * g * sw, 3.6); // prototype
    }

    // The condensed group: a faint dashed hull while it waits to split.
    const hull = g * envelope(t, T_C1 - 0.8, T_C1, T_S0, T_S0 + 0.8);
    if (hull > 0.01) {
      for (let k = 0; k < 40; k += 2) {
        const a0 = (k / 40) * 2 * Math.PI, a1 = ((k + 1) / 40) * 2 * Math.PI;
        f.seg(BLOB[0] + 0.42 * Math.cos(a0), BLOB[1] + 0.5 * Math.sin(a0), 0, BLOB[0] + 0.42 * Math.cos(a1), BLOB[1] + 0.5 * Math.sin(a1), 0, 0.6, 0, 0.5 * hull);
      }
    }
    // A pulse from each new prototype as it is born.
    const since = t - T_S1;
    if (since > 0 && since < 1.4) {
      const k = since / 1.4;
      for (let c = KNOWN; c < NC; c++) ring(f, CC[c][0], CC[c][1], CC[c][2], RING * (1 + 0.7 * Math.sqrt(k)), 1, ink(c), 0.3, 0.7 * (1 - k) * g);
    }
  },
};
