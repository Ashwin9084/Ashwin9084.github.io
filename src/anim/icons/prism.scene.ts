// PRISM icon: a whole-slide plane with procedural tissue zooms between two
// resolutions (fine grid <-> coarse grid), tiles lift off and regroup into a
// bag, and one unfamiliar tile glows with an accent uncertainty halo.

import { type IconDef, type Frame, clamp01, easeInOut, envelope, gauss, lerp, rng, smooth, ink, polyPath, wash } from './kit.ts';

const PERIOD = 11;
const HU = 0.96, HV = 0.64; // slide half size (plane coords)
const CELL = 0.16; // fine tile; coarse = 2 * CELL
const NU = 12, NV = 8;
const PC = [-0.66, -0.12, 0] as const;
const SS = 0.92; // slide scale // slide centre
const PRX = -1.05; // slide tilt (lies back)
const SNAP = 0.05; // coarse "pixel" size for the low-resolution look
const ODD = { u: -0.96 + CELL * 9.5, v: -0.64 + CELL * 2.5 }; // the unfamiliar tissue

// ---- tissue ----
const r = rng(23);
const tu: number[] = [], tv: number[] = [], ta: number[] = [], ts: number[] = [], tz: number[] = [], todd: number[] = [];
const inTissue = (u: number, v: number) => (u / 0.9) ** 2 + (v / 0.58) ** 2 + 0.12 * Math.sin(5 * u + 2 * v) < 1;
const add = (u: number, v: number, a: number, s: number, size: number, odd = 0) => {
  if (Math.abs(u) > HU - 0.01 || Math.abs(v) > HV - 0.01) return;
  if (!odd && Math.hypot(u - ODD.u, v - ODD.v) < 0.1) return; // keep the odd tile distinct
  tu.push(u); tv.push(v); ta.push(a); ts.push(s); tz.push(size); todd.push(odd);
};
for (let k = 0; k < 30; k++) { // nuclei clusters
  const cu = (r() * 2 - 1) * 0.85, cv = (r() * 2 - 1) * 0.55;
  if (!inTissue(cu, cv)) continue;
  for (let j = 0; j < 13; j++) add(cu + gauss(r) * 0.028, cv + gauss(r) * 0.028, 0.65 + 0.35 * r(), 0, 1.5 + 0.6 * r());
}
for (let k = 0; k < 9; k++) { // clear-cell nests (rings)
  const cu = (r() * 2 - 1) * 0.8, cv = (r() * 2 - 1) * 0.5, rr = 0.05 + 0.05 * r();
  if (!inTissue(cu, cv)) continue;
  for (let j = 0; j < 16; j++) { const a = (j / 16) * 2 * Math.PI; add(cu + rr * Math.cos(a), cv + rr * Math.sin(a), 0.55 + 0.3 * r(), 0.1, 1.4); }
}
for (let k = 0; k < 360; k++) { // stroma
  const u = (r() * 2 - 1) * HU, v = (r() * 2 - 1) * HV;
  if (inTissue(u, v)) add(u, v, 0.35 + 0.4 * r(), 0.7, 1.1 + 0.4 * r());
}
for (let k = 0; k < 34; k++) { // unfamiliar texture: a tight whorl
  const a = k * 0.55, rr = 0.012 + 0.0019 * k;
  add(ODD.u + rr * Math.cos(a), ODD.v + rr * Math.sin(a), 0.85, 0.05, 1.5, 1);
}
const NT = tu.length;
/** H&E stain: nuclei hematoxylin purple, clear-cell rims lilac, stroma eosin pink, the odd whorl amber. */
const INK_OF = (s: number) => (s === 0 ? ink(0) : s === 0.1 ? ink(1) : s === 0.05 ? ink(3) : ink(2));

// ---- tiles: the densest fine cells (spaced out) plus the odd one ----
const cellOf = (u: number, v: number) => Math.min(NU - 1, Math.floor((u + HU) / CELL)) + NU * Math.min(NV - 1, Math.floor((v + HV) / CELL));
const counts = new Array(NU * NV).fill(0);
for (let i = 0; i < NT; i++) if (!todd[i]) counts[cellOf(tu[i], tv[i])] += ts[i] < 0.5 ? 1 : 0.3;
const oddCell = cellOf(ODD.u, ODD.v);
const picked: number[] = [];
for (const c of counts.map((n, c) => [n, c]).sort((a, b) => b[0] - a[0]).map((x) => x[1])) {
  if (picked.length >= 6) break;
  const ci = c % NU, cj = Math.floor(c / NU);
  const ok = [...picked, oddCell].every((p) => Math.max(Math.abs((p % NU) - ci), Math.abs(Math.floor(p / NU) - cj)) >= 2);
  if (ok) picked.push(c);
}
picked.push(oddCell);
const NTILE = picked.length;
const TILE_CU = picked.map((c) => -HU + CELL * ((c % NU) + 0.5));
const TILE_CV = picked.map((c) => -HV + CELL * (Math.floor(c / NU) + 0.5));
const tileOf = new Int8Array(NT).fill(-1);
for (let i = 0; i < NT; i++) tileOf[i] = picked.indexOf(cellOf(tu[i], tv[i]));
// Bag slots (world), the odd tile last and set a little apart.
const SLOTS = [[-0.18, 0.17, 0.02], [0.02, 0.21, -0.04], [0.2, 0.14, 0.03], [-0.2, -0.03, -0.03], [-0.01, 0, 0.04], [0.19, -0.05, 0], [0.05, -0.24, 0.06]];
const BAG = [0.96, 0.1, 0.1] as const;

const T_RES0 = 0.9, T_RES1 = 2.1, T_RES2 = 2.9, T_RES3 = 4.0;
const T_SEL = 4.0, T_LIFT = 4.5, LIFT_DUR = 1.5, LIFT_STAG = 0.2;
const T_BAG = 5.1, T_HALO = 6.9, FADE = 9.9;

/** Lift progress of tile j at time t (0 on the slide, 1 in the bag). */
const lift = (t: number, j: number) => easeInOut(clamp01((t - T_LIFT - j * LIFT_STAG) / LIFT_DUR));

const pX = (u: number, _v: number, sc: number) => PC[0] + u * sc;
const pY = (u: number, v: number, sc: number) => PC[1] + v * Math.cos(PRX) * sc;
const pZ = (u: number, v: number, sc: number) => PC[2] + v * Math.sin(PRX) * sc;

function grid(f: Frame, step: number, s: number, al: number) {
  for (let u = -HU; u <= HU + 1e-6; u += step) f.seg(u, -HV, 0, u, HV, 0, s, 0, al);
  for (let v = -HV; v <= HV + 1e-6; v += step) f.seg(-HU, v, 0, HU, v, 0, s, 0, al);
}

export const prism: IconDef = {
  id: 'prism',
  title: 'A tissue slide switches between fine and coarse resolution; tiles lift into a bag and one unfamiliar tile glows with an uncertainty halo',
  period: PERIOD,
  still: 7.7,
  maxPts: NT * 2 + 40,
  maxSegs: 180 + NTILE * 8 + 120,
  style: {
    light: { p: '#6b3a98', s: '#c9a6d6', a: '#f0a030', inks: ['#4a2287', '#9a62c8', '#e27aa9', '#f0a030'] },
    dark: { p: '#c7a6ff', s: '#7a5a9a', a: '#ffbe55', inks: ['#b892ff', '#dca8ff', '#ff94c2', '#ffbe55'] },
    paint(th, P, W, H, uid) {
      const n = th === 'dark';
      // the glass slide and a pink wash of tissue under the stained points
      const at = (u: number, v: number) => [pX(u, v, SS), pY(u, v, SS), pZ(u, v, SS)] as const;
      const slide = polyPath(P, [at(-HU, -HV), at(HU, -HV), at(HU, HV), at(-HU, HV)]);
      const tissue = polyPath(P, Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * 2 * Math.PI; return at(0.86 * Math.cos(a), 0.55 * Math.sin(a)); }));
      return wash(uid, W, H, n ? '#1b0f25' : '#fbf0f6', n ? '#241431' : '#f0e2f3', [[0.75, 0.45, 0.6, n ? '#a0459a' : '#f4b6d4', n ? 0.2 : 0.45]]) +
        `<path d="${slide}" fill="${n ? '#2e2140' : '#ffffff'}" fill-opacity="${n ? 0.7 : 0.75}" stroke="${n ? '#5a4672' : '#e3cfe6'}"/>` +
        `<path d="${tissue}" fill="${n ? '#7a3a6a' : '#f7bcd5'}" fill-opacity="${n ? 0.45 : 0.55}"/>`;
    },
  },
  view: { eye: [0.3, 0.55, 1], target: [-0.04, -0.02, 0], fov: 30, halfW: 1.6, halfH: 0.86 },
  frame(t, f) {
    const g = envelope(t, 0, 0.6, FADE, PERIOD - 0.05);
    const res = smooth(T_RES0, T_RES1, t) * (1 - smooth(T_RES2, T_RES3, t)); // 0 fine, 1 coarse
    const sc = SS * (1 - 0.12 * res); // zooms out at the coarse resolution

    // Slide plane: frame, grids, tissue.
    f.pose(PC[0], PC[1], PC[2], PRX, 0, 0, sc);
    f.rect(0, 0, 0, HU, HV, 0, 0, 0.8 * g);
    grid(f, CELL, 0.85, 0.3 * g * (1 - res));
    grid(f, CELL * 2, 0.3, 0.38 * g * res);

    for (let i = 0; i < NT; i++) {
      const j = tileOf[i];
      const gone = j >= 0 ? smooth(0, 0.3, lift(t, j)) : 0;
      const u = lerp(tu[i], Math.round(tu[i] / SNAP) * SNAP, 0.7 * res);
      const v = lerp(tv[i], Math.round(tv[i] / SNAP) * SNAP, 0.7 * res);
      f.pt(u, v, 0, INK_OF(ts[i]), 0, ta[i] * g * (1 - 0.4 * res) * (1 - 0.75 * gone), tz[i] * (1 + 0.35 * res));
    }
    // Selected cells: outlines on the slide.
    for (let j = 0; j < NTILE; j++) {
      const sel = smooth(T_SEL + j * 0.06, T_SEL + j * 0.06 + 0.4, t);
      f.rect(TILE_CU[j], TILE_CV[j], 0, CELL / 2, CELL / 2, 0, 0, sel * 0.75 * g);
    }

    // Tiles travelling to the bag (after the resolution sweep, sc is 1 again).
    for (let j = 0; j < NTILE; j++) {
      const k = lift(t, j);
      if (k <= 0) continue;
      const cu = TILE_CU[j], cv = TILE_CV[j], sl = SLOTS[j];
      const hx = pX(cu, cv, SS), hy = pY(cu, cv, SS), hz = pZ(cu, cv, SS);
      const bx = BAG[0] + sl[0], by = BAG[1] + sl[1], bz = BAG[2] + sl[2];
      const arc = Math.sin(Math.PI * k) * 0.32;
      const odd = j === NTILE - 1;
      const wob = smooth(T_BAG, T_BAG + 1, t) * 0.03 * Math.sin(t * 1.3 + j * 1.7);
      f.pose(lerp(hx, bx, k), lerp(hy, by, k) + arc + wob, lerp(hz, bz, k), lerp(PRX, -0.22, k), lerp(0, -0.28 + 0.06 * (j % 3), k), 0, lerp(SS, 1.08, k));
      const halo = odd ? smooth(T_HALO, T_HALO + 0.8, t) : 0;
      f.rect(0, 0, 0, CELL / 2, CELL / 2, 0, halo, 0.9 * g);
      for (let i = 0; i < NT; i++) {
        if (tileOf[i] !== j) continue;
        f.pt(tu[i] - cu, tv[i] - cv, 0.002, INK_OF(ts[i]), halo * 0.5, ta[i] * g * smooth(0, 0.2, k), tz[i]);
      }
      if (halo > 0) {
        const pulse = 0.5 + 0.5 * Math.sin((t - T_HALO) * 3.2);
        f.circle(0, 0, 0.004, 0.13 + 0.02 * pulse, 40, 0, 1, halo * (0.5 + 0.4 * pulse) * g);
        f.circle(0, 0, 0.004, 0.17 + 0.035 * pulse, 48, 0, 1, halo * (0.18 + 0.22 * pulse) * g);
        for (let q = 0; q < 10; q++) { // soft scattered glow points
          const a = q * 0.628 + t * 0.4, rr = 0.15 + 0.03 * Math.sin(q * 2.1 + t * 2);
          f.pt(rr * Math.cos(a), rr * Math.sin(a), 0.004, 0, 1, halo * 0.6 * g, 2 + pulse);
        }
      }
    }

    // The bag: a dashed loop that closes around the arriving tiles.
    const bagK = smooth(T_BAG, T_BAG + 1.4, t);
    if (bagK > 0) {
      f.pose(BAG[0] + 0.01, BAG[1] - 0.01, BAG[2], -0.22, -0.25, 0);
      const n = 44, shown = Math.floor(n * bagK);
      for (let q = 0; q < shown; q += 2) {
        const a0 = (q / n) * 2 * Math.PI + 1.9, a1 = ((q + 1) / n) * 2 * Math.PI + 1.9;
        f.seg(0.41 * Math.cos(a0), 0.39 * Math.sin(a0), 0, 0.41 * Math.cos(a1), 0.39 * Math.sin(a1), 0, 0.2, 0, 0.7 * g);
      }
    }
  },
};
