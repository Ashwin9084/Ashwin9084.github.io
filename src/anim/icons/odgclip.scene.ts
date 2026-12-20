// ODG-CLIP icon (CVPR 2024, co-author): a cloud of noise points denoises step by
// step into a simple "ghost" silhouette, the generated proxy for the unknown
// class. It turns accent and settles apart from three tidy known-class clusters,
// a faint boundary ring separating known from unknown; hold; it dissolves back to
// noise and the loop repeats. Once clean it is a little cartoon ghost: pupils and a
// small smile appear, it bobs softly, its scalloped hem ripples, and it blinks once
// during the hold.

import { type Frame, type IconDef, clamp01, easeInOut, envelope, gauss, lerp, rng, smooth, ink } from './kit.ts';

const PERIOD = 11;
const T_D0 = 0.8, STEPS = 6, STEP = 0.68; // denoising steps
const T_D1 = T_D0 + STEPS * STEP; // ~4.9
const T_SET0 = 5.0, T_SET1 = 6.6; // settle apart
const T_DIS0 = 8.5, T_DIS1 = 10.2; // dissolve back to noise
const NC = [0.5, 0.02, 0] as const; // noise / denoise centre
const GC = [0.86, 0.04, 0] as const; // settled ghost centre
const GS = 0.78; // ghost scale

// ---- ghost silhouette (local coords, unit scale) ----
const HEAD_Y = 0.1, HR = 0.3, BOT = -0.36;
const bottom = (x: number) => BOT + 0.05 * Math.cos((3 * Math.PI * x) / HR);
const EYES = [[-0.1, 0.13], [0.1, 0.13]] as const, ER = 0.05;
const MOUTH_Y = 0.035, MOUTH_W = 0.055, MOUTH_D = 0.022; // small smile under the eyes
const T_BLINK = 7.95, BLINK_HALF = 0.12; // one blink in the hold (the poster frame, 7.4, has eyes open)
function insideGhost(x: number, y: number) {
  for (const e of EYES) if (Math.hypot(x - e[0], y - e[1]) < ER + 0.02) return false;
  if (Math.abs(x) < MOUTH_W + 0.03 && Math.abs(y - (MOUTH_Y - MOUTH_D / 2)) < 0.04) return false;
  if (y > HEAD_Y) return Math.hypot(x, y - HEAD_Y) < HR;
  return Math.abs(x) < HR && y > bottom(x);
}

const r = rng(47);
const TX: number[] = [], TY: number[] = [], TZ: number[] = [], TOUT: number[] = [];
const TEYE: number[] = []; // which eye a point outlines (-1: none)
(() => {
  // Outline: sample uniformly along the perimeter polyline.
  const poly: number[][] = [];
  for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI; poly.push([HR * Math.cos(a), HEAD_Y + HR * Math.sin(a)]); }
  for (let k = 0; k <= 36; k++) { const x = -HR + (2 * HR * k) / 36; poly.push([x, bottom(x)]); }
  poly.push(poly[0]);
  const cum = [0];
  for (let k = 1; k < poly.length; k++) cum.push(cum[k - 1] + Math.hypot(poly[k][0] - poly[k - 1][0], poly[k][1] - poly[k - 1][1]));
  const total = cum[cum.length - 1], NOUT = 92;
  for (let i = 0; i < NOUT; i++) {
    const d = ((i + 0.5 * r()) / NOUT) * total;
    let k = 1; while (cum[k] < d) k++;
    const u = (d - cum[k - 1]) / (cum[k] - cum[k - 1]);
    TX.push(lerp(poly[k - 1][0], poly[k][0], u)); TY.push(lerp(poly[k - 1][1], poly[k][1], u)); TZ.push(gauss(r) * 0.01); TOUT.push(1); TEYE.push(-1);
  }
  EYES.forEach((e, ei) => {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 2 * Math.PI; TX.push(e[0] + ER * Math.cos(a)); TY.push(e[1] + ER * Math.sin(a)); TZ.push(0); TOUT.push(1); TEYE.push(ei);
    }
  });
  let n = 0;
  while (n < 72) { // interior fill
    const x = (r() * 2 - 1) * HR, y = BOT - 0.05 + r() * (HEAD_Y + HR - BOT + 0.05);
    if (!insideGhost(x, y)) continue;
    TX.push(x); TY.push(y); TZ.push(gauss(r) * 0.04); TOUT.push(0); TEYE.push(-1); n++;
  }
})();
const G = TX.length;
// Hem weight per point: 0 on the head, rising to 1 at the scalloped skirt.
const HEM = new Float32Array(G);
for (let i = 0; i < G; i++) { const h = clamp01((HEAD_Y - TY[i]) / (HEAD_Y - BOT)); HEM[i] = h * h; }
// Noise start (relative to the centre) and per-step jitter.
const NX = new Float32Array(G), NY = new Float32Array(G), NZ = new Float32Array(G);
const J = new Float32Array((STEPS + 1) * G * 3);
for (let i = 0; i < G; i++) {
  NX[i] = gauss(r) * 0.42; NY[i] = gauss(r) * 0.32; NZ[i] = gauss(r) * 0.25;
}
for (let k = 0; k < J.length; k++) J[k] = gauss(r);

// Known-class clusters, each with a class anchor (its text prompt).
const KC = [[-1.06, 0.4, 0.06], [-1.14, -0.38, -0.08], [-0.42, -0.04, 0.1]] as const;
const KS = [0, 0.22, 0.42]; // shade per class
const NK = 46;
const KX = new Float32Array(3 * NK), KY = new Float32Array(3 * NK), KZ = new Float32Array(3 * NK);
for (let i = 0; i < 3 * NK; i++) { KX[i] = gauss(r); KY[i] = gauss(r); KZ[i] = gauss(r); }
const BC = [-0.84, 0.0] as const, BR = 0.8; // known/unknown boundary ring

// Position of ghost point i at denoising level k (0 = pure noise .. STEPS = clean).
const Q = [0, 0, 0];
function level(i: number, k: number, cx: number, cy: number) {
  const a = Math.pow(k / STEPS, 1.25), sig = 0.11 * (1 - a), j = 3 * (k * G + i);
  Q[0] = lerp(NC[0] + NX[i], cx + GS * TX[i], a) + sig * J[j];
  Q[1] = lerp(NC[1] + NY[i], cy + GS * TY[i], a) + sig * J[j + 1];
  Q[2] = lerp(NZ[i], GS * TZ[i], a) + sig * J[j + 2];
}

function ring(f: Frame, cx: number, cy: number, rr: number, n: number, sweep: number, dashed: boolean, s: number, a: number, al: number) {
  for (let k = 0; k < n; k++) {
    if (k / n >= sweep) break;
    if (dashed && k & 1) continue;
    const a0 = (k / n) * 2 * Math.PI + 1.9, a1 = ((k + 1) / n) * 2 * Math.PI + 1.9;
    f.seg(cx + rr * Math.cos(a0), cy + rr * Math.sin(a0), 0, cx + rr * Math.cos(a1), cy + rr * Math.sin(a1), 0, s, a, al);
  }
}

export const odgclip: IconDef = {
  id: 'odgclip',
  title: 'Noise points denoise step by step into a little cartoon ghost marked as the unknown class, which settles apart from three known-class clusters behind a boundary ring and bobs gently',
  period: PERIOD,
  still: 7.4,
  maxPts: G + 3 * NK + 40,
  maxSegs: 200,
  style: {
    // a pale ghost against a colourful sweep of domains (sketch, photo, cartoon); classes coral, teal, violet
    light: { p: '#3a3168', s: '#8a86b8', a: '#ffd166', inks: ['#d9452f', '#0f8a80', '#5b3fc0', '#ffffff', '#2b2350', '#ffffff'] },
    dark: { p: '#e8e4ff', s: '#6f6aa0', a: '#ffd27a', inks: ['#ff7a66', '#3fd6c4', '#a78bff', '#f4f0ff', '#1a1030', '#d9d4ff'] },
    paint(th, _P, W, H, uid) {
      const n = th === 'dark';
      return `<defs><linearGradient id="${uid}-d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${n ? '#2a1650' : '#ffd3b8'}"/><stop offset=".45" stop-color="${n ? '#3a1f5e' : '#f7a8c4'}"/><stop offset="1" stop-color="${n ? '#0f2a4a' : '#9cc0ff'}"/></linearGradient>` +
        `<radialGradient id="${uid}-h"><stop offset="0" stop-color="${n ? '#8f7dff' : '#ffffff'}" stop-opacity="${n ? 0.35 : 0.55}"/><stop offset="1" stop-color="${n ? '#8f7dff' : '#ffffff'}" stop-opacity="0"/></radialGradient></defs>` +
        `<rect width="${W}" height="${H}" fill="url(#${uid}-d)"/><circle cx="${Math.round(W * 0.27)}" cy="${Math.round(H * 0.5)}" r="${Math.round(H * 0.5)}" fill="url(#${uid}-h)"/>`;
    },
  },
  view: { eye: [0.12, 0.28, 1], target: [-0.12, 0.0, 0], fov: 30, halfW: 1.62, halfH: 0.86 },
  frame(t, f) {
    const g = envelope(t, 0, 0.6, PERIOD - 1.0, PERIOD - 0.05);
    f.pose(0, 0, 0, 0, 0.2 * Math.sin((2 * Math.PI * t) / PERIOD - 0.9), 0); // slow sway shows depth

    // Known clusters tighten from loose to tidy.
    const tight = easeInOut(clamp01((t - 0.5) / 4.2));
    const spread = lerp(0.3, 0.085, tight);
    for (let c = 0; c < 3; c++) {
      const C = KC[c];
      for (let i = 0; i < NK; i++) {
        const j = c * NK + i;
        f.pt(C[0] + KX[j] * spread, C[1] + KY[j] * spread * 0.9, C[2] + KZ[j] * spread * 0.8, ink(c), 0, (0.6 + 0.3 * tight) * g, 1.8);
      }
      f.pt(C[0], C[1], C[2], ink(c), 0, 0.95 * g * smooth(2.5, 4.0, t), 3.6); // class anchor
    }

    // Boundary ring between known and unknown.
    const ringIn = smooth(T_SET0, T_SET1, t);
    ring(f, BC[0], BC[1], BR, 64, ringIn, true, ink(5), 0, 0.55 * g * (1 - 0.4 * smooth(T_DIS0, T_DIS1, t)));

    // Ghost: noise -> silhouette (stepwise), settle apart, then dissolve.
    const settle = easeInOut(clamp01((t - T_SET0) / (T_SET1 - T_SET0)));
    const cx = lerp(NC[0], GC[0], settle), cy = lerp(NC[1], GC[1], settle);
    const sd = (t - T_D0) / STEP;
    const k0 = Math.max(0, Math.min(STEPS, Math.floor(sd)));
    const w = sd < 0 ? 0 : sd >= STEPS ? 1 : easeInOut(clamp01((sd - k0) / 0.45));
    const k1 = Math.min(STEPS, k0 + 1);
    const clean = clamp01(sd / STEPS);
    const dis = easeInOut(clamp01((t - T_DIS0) / (T_DIS1 - T_DIS0)));
    const mark = smooth(T_D1 - 0.5, T_D1 + 0.5, t);
    // Cartoon life once the ghost is clean: soft bob, rippling hem, a blink in the hold.
    const live = smooth(T_D1 - 0.4, T_D1 + 0.5, t) * (1 - dis);
    const tc = t - T_D1;
    const bob = live * 0.032 * Math.sin(2.5 * tc);
    const hemA = live * 0.026, hemPh = 3.4 * tc, hemSway = live * 0.012 * Math.sin(2.2 * tc);
    let bk = clamp01(1 - Math.abs(t - T_BLINK) / BLINK_HALF);
    bk = bk * bk * (3 - 2 * bk);
    const squash = 1 - 0.9 * bk;
    for (let i = 0; i < G; i++) {
      let x: number, y: number, z: number;
      if (sd >= STEPS) { x = cx + GS * TX[i]; y = cy + GS * TY[i]; z = GS * TZ[i]; }
      else {
        level(i, k0, cx, cy); x = Q[0]; y = Q[1]; z = Q[2];
        if (w > 0) { level(i, k1, cx, cy); x = lerp(x, Q[0], w); y = lerp(y, Q[1], w); z = lerp(z, Q[2], w); }
      }
      const e = TEYE[i];
      if (e >= 0 && bk > 0) y -= GS * (TY[i] - EYES[e][1]) * (1 - squash) * clean; // blink: the eye ring flattens to a line
      const hw = HEM[i];
      if (hw > 0) {
        y += hw * hemA * Math.sin((3 * Math.PI * TX[i]) / HR - hemPh);
        x += hw * hemSway;
      }
      y += bob;
      if (dis > 0) { // diffuse back out around where it stands
        x = lerp(x, cx + NX[i] * 1.15, dis); y = lerp(y, cy + NY[i] * 1.15, dis); z = lerp(z, NZ[i], dis);
      }
      const out = TOUT[i] * clean;
      const al = (0.3 + 0.55 * out) * g * (1 - 0.75 * dis);
      f.pt(x, y, z, ink(3), mark * TOUT[i] * (1 - 0.5 * dis), Math.min(1, al * 1.25), 1.45 + 0.6 * out);
    }

    // Face: pupils and a small smile, only while the ghost is clean.
    const face = g * smooth(T_D1, T_D1 + 0.6, t) * (1 - smooth(T_DIS0 - 0.2, T_DIS0 + 0.4, t));
    if (face > 0.01) {
      for (let k = 0; k < 2; k++) {
        f.pt(cx + GS * EYES[k][0], cy + GS * EYES[k][1] + bob, 0.01, ink(4), 0, 0.95 * face * (1 - 0.6 * bk), 3.1 * (1 - 0.65 * bk));
      }
      for (let k = 0; k < 4; k++) {
        const u0 = k / 2 - 1, u1 = (k + 1) / 2 - 1;
        f.seg(
          cx + GS * MOUTH_W * u0, cy + GS * (MOUTH_Y - MOUTH_D * (1 - u0 * u0)) + bob, 0.01,
          cx + GS * MOUTH_W * u1, cy + GS * (MOUTH_Y - MOUTH_D * (1 - u1 * u1)) + bob, 0.01,
          ink(4), 0, 0.9 * face,
        );
      }
    }

    // Unknown halo while it holds apart.
    const halo = g * smooth(T_SET1 - 0.6, T_SET1 + 0.4, t) * (1 - smooth(T_DIS0 - 0.3, T_DIS0 + 0.6, t));
    if (halo > 0.01) {
      const p = 0.5 + 0.5 * Math.sin((t - T_SET1) * 2.4);
      ring(f, cx, cy - 0.02 + 0.5 * bob, 0.36 + 0.02 * p, 40, 1, false, 0, 1, (0.35 + 0.2 * p) * halo);
    }

    // Diffusion step ticks under the ghost.
    const tickA = g * envelope(t, T_D0 - 0.4, T_D0, T_D1 + 0.4, T_SET1);
    for (let k = 0; k < STEPS; k++) {
      const lit = smooth(k, k + 0.4, sd);
      f.pt(NC[0] - 0.25 + (0.5 * k) / (STEPS - 1), -0.66, 0, 1 - lit, lit * mark, (0.35 + 0.5 * lit) * tickA, 2.2);
    }
  },
};
