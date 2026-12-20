// The meadow strip along the bottom of the home hero: many rows of thin ink stems
// and small flower heads, faint and dense at the back, larger and bolder at the
// front, all swaying on the travelling wind wave (front rows more: parallax).
//
// Pure: buildMeadow() lays it out once (typed arrays, deterministic), and
// drawMeadow() draws one frame through a tiny Pen interface. The live hero uses a
// Canvas 2D pen; posters and jsdom use an SVG-path pen over the same geometry, so
// the poster -> live crossfade lines up. drawMeadow allocates nothing per frame.

import { rng } from '../icons/kit.ts';
import { W, windAt, type Detail } from './scene.ts';

export const BANDS = 8; // depth bands (one stroke style each), 0 = back
export const HEAD_COLORS = 4; // flower colours
export const BACK_Y = 312; // back row base line
export const FRONT_Y = 414; // front row base line (bleeds past the window bottom; the mask feathers it)

const KIND_GRASS = 0, KIND_FLOWER = 1, KIND_SEED = 2;

export interface Meadow {
  n: number;
  x: Float32Array; y: Float32Array; h: Float32Array; lean: Float32Array;
  d: Float32Array; // depth 0 (back) .. 1 (front)
  band: Uint8Array; kind: Uint8Array; color: Uint8Array; big: Uint8Array;
  om: Float32Array; ph: Float32Array; // flutter frequency, phase
  /** stems sorted by band (and colour) so a frame is a handful of strokes/fills */
  order: Uint32Array; bandStart: Uint32Array;
}

/** Head radius per band and size class (0 small, 1 big), in viewBox units. */
export const headR = (band: number, big: number) => (0.7 + 4.4 * (band / (BANDS - 1)) ** 1.4) * (big ? 1.3 : 0.8);
/** Stroke width per band. */
export const stemW = (band: number) => 0.35 + 0.65 * (band / (BANDS - 1)) ** 1.2;

export function buildMeadow(detail: Detail = 'full'): Meadow {
  const r = rng(0x6d3ad0);
  const xs: number[] = [], ys: number[] = [], hs: number[] = [], ls: number[] = [], ds: number[] = [];
  const kinds: number[] = [], cols: number[] = [], bigs: number[] = [], oms: number[] = [], phs: number[] = [];
  const ROWS = 16;
  const thin = detail === 'lite' ? 2.3 : 1;
  for (let row = 0; row < ROWS; row++) {
    const d = row / (ROWS - 1);
    const base = BACK_Y + (FRONT_Y - BACK_Y) * d ** 1.35;
    const step = (3.4 + 11 * d ** 1.25) * thin;
    for (let x = -14 + r() * step; x < W + 14; x += step * (0.55 + r() * 0.9)) {
      const k = r();
      const kind = k < 0.46 ? KIND_GRASS : k < 0.9 ? KIND_FLOWER : KIND_SEED;
      xs.push(x);
      ys.push(base + (r() - 0.5) * (2 + 6 * d));
      hs.push((4 + 66 * d ** 1.5) * (0.5 + 0.9 * r()) * (kind === KIND_GRASS ? 1.15 : 1));
      ls.push((r() - 0.32) * 0.35);
      ds.push(d);
      kinds.push(kind);
      const c = r();
      cols.push(c < 0.38 ? 0 : c < 0.66 ? 1 : c < 0.86 ? 2 : 3);
      bigs.push(r() < 0.4 ? 1 : 0);
      oms.push((Math.PI * 2) / (1.5 + r() * 1.1));
      phs.push(r() * Math.PI * 2);
    }
  }
  const n = xs.length;
  const band = new Uint8Array(n);
  for (let i = 0; i < n; i++) band[i] = Math.min(BANDS - 1, Math.floor(ds[i] * BANDS));
  // order: by band, stable
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => band[a] - band[b] || a - b);
  const bandStart = new Uint32Array(BANDS + 1);
  for (let b = 0, i = 0; b <= BANDS; b++) {
    while (i < n && band[idx[i]] < b) i++;
    bandStart[b] = i;
  }
  return {
    n, x: Float32Array.from(xs), y: Float32Array.from(ys), h: Float32Array.from(hs), lean: Float32Array.from(ls),
    d: Float32Array.from(ds), band, kind: Uint8Array.from(kinds), color: Uint8Array.from(cols), big: Uint8Array.from(bigs),
    om: Float32Array.from(oms), ph: Float32Array.from(phs), order: Uint32Array.from(idx), bandStart,
  };
}

/** Everything a pen needs per theme: per band stroke colour/alpha, flower colours, ring colour. */
export interface MeadowStyle {
  stem: string[]; // per band
  stemA: number[]; // per band
  head: string[]; // HEAD_COLORS
  headA: number[]; // per band
  ring: string[]; // per band: dark ring under front flowers
  center: string;
}

export interface Pen {
  begin(): void;
  move(x: number, y: number): void;
  quad(cx: number, cy: number, x: number, y: number): void;
  dot(x: number, y: number, r: number): void;
  stroke(color: string, alpha: number, width: number): void;
  fill(color: string, alpha: number): void;
}

const AMP = (d: number) => 0.05 + 0.3 * d; // tip travel as a fraction of height (front sways more)

/** Tip x of stem i at time t (exported for tests). */
export function tipX(m: Meadow, i: number, t: number): number {
  const sway = windAt(m.x[i], t) - 0.3 + 0.14 * Math.sin(m.om[i] * t + m.ph[i]);
  return m.x[i] + m.h[i] * (m.lean[i] + sway * AMP(m.d[i]));
}

function stems(m: Meadow, pen: Pen, b: number, t: number) {
  for (let k = m.bandStart[b]; k < m.bandStart[b + 1]; k++) {
    const i = m.order[k];
    const x = m.x[i], y = m.y[i], h = m.h[i];
    const tx = tipX(m, i, t);
    pen.move(x, y);
    pen.quad(x + (tx - x) * 0.25, y - h * 0.55, tx, y - h);
    if (m.kind[i] === KIND_GRASS && h > 14) {
      // a second, shorter blade from the same tuft
      const tx2 = x + (tx - x) * 0.7 - h * 0.12;
      pen.move(x + 1, y);
      pen.quad(x + 1 + (tx2 - x) * 0.2, y - h * 0.4, tx2, y - h * 0.68);
    }
  }
}

const RING = -2, SEED = -1, CENTER = -3;
/** mode: RING (dark ring under front flowers), SEED (seed heads), or a flower colour index. */
function heads(m: Meadow, pen: Pen, b: number, t: number, mode: number, big: number) {
  const r = headR(b, big);
  for (let k = m.bandStart[b]; k < m.bandStart[b + 1]; k++) {
    const i = m.order[k];
    if (m.big[i] !== big) continue;
    const kind = m.kind[i];
    if (mode === SEED ? kind !== KIND_SEED : kind !== KIND_FLOWER || (mode >= 0 && m.color[i] !== mode)) continue;
    pen.dot(tipX(m, i, t), m.y[i] - m.h[i], mode === RING ? r + 0.55 : mode === SEED ? r * 0.6 : mode === CENTER ? r * 0.36 : r);
  }
}

/** Draws the whole meadow for time t, back band first. */
export function drawMeadow(m: Meadow, pen: Pen, st: MeadowStyle, t: number): void {
  for (let b = 0; b < BANDS; b++) {
    pen.begin(); stems(m, pen, b, t); pen.stroke(st.stem[b], st.stemA[b], stemW(b));
    const front = b >= BANDS / 2;
    for (let big = 0; big < 2; big++) {
      pen.begin(); heads(m, pen, b, t, SEED, big); pen.fill(st.stem[b], st.stemA[b]);
      for (let c = 0; c < HEAD_COLORS; c++) {
        pen.begin(); heads(m, pen, b, t, c, big); pen.fill(st.head[c], st.headA[b]);
      }
      if (front) { pen.begin(); heads(m, pen, b, t, CENTER, big); pen.fill(st.center, st.headA[b]); }
    }
  }
}

/** Canvas 2D pen. */
export function canvasPen(ctx: CanvasRenderingContext2D): Pen {
  let any = false;
  return {
    begin() { ctx.beginPath(); any = false; },
    move(x, y) { ctx.moveTo(x, y); any = true; },
    quad(cx, cy, x, y) { ctx.quadraticCurveTo(cx, cy, x, y); },
    dot(x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); any = true; },
    stroke(c, a, w) { if (!any) return; ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); },
    fill(c, a) { if (!any) return; ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fill(); },
  };
}

/** SVG pen: collects `<path>` markup (static: posters, jsdom, frame renders). */
export function svgPen(): Pen & { markup(): string } {
  const q = (n: number) => Math.round(n * 2) / 2;
  let d = '', out = '', lx = 0, ly = 0;
  return {
    begin() { d = ''; },
    move(x, y) { lx = q(x); ly = q(y); d += `M${lx} ${ly}`; },
    quad(cx, cy, x, y) {
      d += `q${q(cx - lx)} ${q(cy - ly)} ${q(x - lx)} ${q(y - ly)}`;
      lx = q(x); ly = q(y);
    },
    dot(x, y, r) { d += `M${q(x)} ${q(y)}h0`; lx = r; }, // drawn as round-capped zero-length strokes
    stroke(c, a, w) { if (d) out += `<path d="${d}" stroke="${c}" stroke-opacity="${a}" stroke-width="${Math.round(w * 100) / 100}"/>`; },
    fill(c, a) {
      // dots: width = 2r (lx holds the last r)
      if (d) out += `<path d="${d}" stroke="${c}" stroke-opacity="${a}" stroke-width="${Math.round(lx * 200) / 100}"/>`;
    },
    markup() { return out; },
  };
}
