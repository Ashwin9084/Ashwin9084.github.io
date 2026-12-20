// Pure (three-free) toolkit for the project icons. An icon is an IconDef: a
// fixed-period loop whose frame(t) writes world-space points and line segments
// into a preallocated Frame. The WebGL renderer (gl.ts) and the poster script
// (scripts/make-icon-posters.ts) consume the same frames, so posters match the
// live icon exactly. No allocations happen inside frame().

export type V3 = [number, number, number];

export interface IconView {
  eye: V3; // camera direction from the target (length irrelevant)
  target: V3;
  fov: number; // vertical, degrees
  halfW: number; // world half-extent that must stay visible (at the target)
  halfH: number;
}

/**
 * Colours for one theme. Vertex colour s in [0,1] mixes ink p -> s2 as before; s >= 2
 * picks `inks[round(s) - 2]` exactly (named colours: skin, probe green, ...). Either is
 * then mixed toward the accent by `a`.
 */
export interface IconInks { p: string; s: string; a: string; inks: string[] }
/** Projects a world point into the backdrop's W x H pixel space. */
export type Projector = (x: number, y: number, z: number) => [number, number];
export interface IconStyle {
  light: IconInks; dark: IconInks;
  /**
   * Static painterly layer under the lines and points: SVG markup for a W x H box
   * (gradients, soft fills of the still parts). `uid` keeps gradient ids unique.
   */
  paint?(theme: 'light' | 'dark', P: Projector, W: number, H: number, uid: string): string;
}
/** Ink slot helper: s value that selects inks[i]. */
export const ink = (i: number) => 2 + i;
export const MAX_INKS = 8;

export interface IconDef {
  /** Colour palette and painted backdrop (optional: falls back to the site inks). */
  style?: IconStyle;
  id: string;
  title: string; // poster <title>
  period: number; // seconds
  still: number; // time used for the poster and for reduced motion
  maxPts: number;
  maxSegs: number;
  view: IconView;
  frame(t: number, f: Frame): void;
}

// Colour per vertex = mix(mix(primary, secondary, s), accent, a); alpha in [0,1].
// Point size is in CSS px for a 200 px tall host.
export class Frame {
  readonly pPos: Float32Array;
  readonly pCol: Float32Array;
  readonly pSize: Float32Array;
  readonly sPos: Float32Array;
  readonly sCol: Float32Array;
  np = 0;
  ns = 0;
  /** Points/segments refused because the frame was full (should stay 0; tests check it). */
  dropped = 0;
  readonly maxPts: number;
  readonly maxSegs: number;
  // Current affine transform (row-major 3x4) applied by pt()/seg().
  readonly m = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  private q = new Float64Array(3);

  constructor(maxPts: number, maxSegs: number) {
    this.maxPts = maxPts;
    this.maxSegs = maxSegs;
    this.pPos = new Float32Array(3 * maxPts);
    this.pCol = new Float32Array(3 * maxPts);
    this.pSize = new Float32Array(maxPts);
    this.sPos = new Float32Array(6 * maxSegs);
    this.sCol = new Float32Array(6 * maxSegs);
  }

  reset(): void {
    this.np = 0;
    this.ns = 0;
    this.dropped = 0;
    this.identity();
  }

  identity(): void {
    const m = this.m;
    m[0] = 1; m[1] = 0; m[2] = 0; m[3] = 0;
    m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0;
    m[8] = 0; m[9] = 0; m[10] = 1; m[11] = 0;
  }

  /** Sets the transform to T(tx,ty,tz) * Ry(ry) * Rx(rx) * Rz(rz) * S(sc). */
  pose(tx: number, ty: number, tz: number, rx = 0, ry = 0, rz = 0, sc = 1): void {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    // R = Ry * Rx * Rz
    const r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r02 = sy * cx;
    const r10 = cx * sz, r11 = cx * cz, r12 = -sx;
    const r20 = -sy * cz + cy * sx * sz, r21 = sy * sz + cy * sx * cz, r22 = cy * cx;
    const m = this.m;
    m[0] = r00 * sc; m[1] = r01 * sc; m[2] = r02 * sc; m[3] = tx;
    m[4] = r10 * sc; m[5] = r11 * sc; m[6] = r12 * sc; m[7] = ty;
    m[8] = r20 * sc; m[9] = r21 * sc; m[10] = r22 * sc; m[11] = tz;
  }

  /** Sets the transform to a rotation by angle about unit axis (ax,ay,az), then translation. */
  axisPose(tx: number, ty: number, tz: number, ax: number, ay: number, az: number, angle: number): void {
    const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c, m = this.m;
    m[0] = c + ax * ax * k; m[1] = ax * ay * k - az * s; m[2] = ax * az * k + ay * s; m[3] = tx;
    m[4] = ay * ax * k + az * s; m[5] = c + ay * ay * k; m[6] = ay * az * k - ax * s; m[7] = ty;
    m[8] = az * ax * k - ay * s; m[9] = az * ay * k + ax * s; m[10] = c + az * az * k; m[11] = tz;
  }

  private xf(x: number, y: number, z: number): Float64Array {
    const m = this.m, q = this.q;
    q[0] = m[0] * x + m[1] * y + m[2] * z + m[3];
    q[1] = m[4] * x + m[5] * y + m[6] * z + m[7];
    q[2] = m[8] * x + m[9] * y + m[10] * z + m[11];
    return q;
  }

  pt(x: number, y: number, z: number, s: number, a: number, alpha: number, size: number): void {
    if (alpha <= 0.002) return;
    if (this.np >= this.maxPts) { this.dropped++; return; }
    const i = this.np++, q = this.xf(x, y, z);
    this.pPos[3 * i] = q[0]; this.pPos[3 * i + 1] = q[1]; this.pPos[3 * i + 2] = q[2];
    this.pCol[3 * i] = s; this.pCol[3 * i + 1] = a; this.pCol[3 * i + 2] = alpha;
    this.pSize[i] = size;
  }

  seg(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, s: number, a: number, alpha: number, alpha2 = alpha): void {
    if (alpha <= 0.002 && alpha2 <= 0.002) return;
    if (this.ns >= this.maxSegs) { this.dropped++; return; }
    const i = this.ns++, P = this.sPos, C = this.sCol;
    let q = this.xf(x1, y1, z1);
    P[6 * i] = q[0]; P[6 * i + 1] = q[1]; P[6 * i + 2] = q[2];
    q = this.xf(x2, y2, z2);
    P[6 * i + 3] = q[0]; P[6 * i + 4] = q[1]; P[6 * i + 5] = q[2];
    C[6 * i] = s; C[6 * i + 1] = a; C[6 * i + 2] = alpha;
    C[6 * i + 3] = s; C[6 * i + 4] = a; C[6 * i + 5] = alpha2;
  }

  /** Circle in the local XY plane (after the current transform). */
  circle(cx: number, cy: number, cz: number, r: number, n: number, s: number, a: number, alpha: number): void {
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      this.seg(cx + r * Math.cos(a0), cy + r * Math.sin(a0), cz, cx + r * Math.cos(a1), cy + r * Math.sin(a1), cz, s, a, alpha);
    }
  }

  /** Axis-aligned box edges centred at (cx,cy,cz) with half sizes (hx,hy,hz). */
  box(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, s: number, a: number, alpha: number): void {
    for (let k = 0; k < 12; k++) {
      const e = BOX_EDGES[k];
      this.seg(
        cx + e[0] * hx, cy + e[1] * hy, cz + e[2] * hz,
        cx + e[3] * hx, cy + e[4] * hy, cz + e[5] * hz, s, a, alpha,
      );
    }
  }

  /** Rectangle outline in the local XY plane. */
  rect(cx: number, cy: number, cz: number, hx: number, hy: number, s: number, a: number, alpha: number): void {
    this.seg(cx - hx, cy - hy, cz, cx + hx, cy - hy, cz, s, a, alpha);
    this.seg(cx + hx, cy - hy, cz, cx + hx, cy + hy, cz, s, a, alpha);
    this.seg(cx + hx, cy + hy, cz, cx - hx, cy + hy, cz, s, a, alpha);
    this.seg(cx - hx, cy + hy, cz, cx - hx, cy - hy, cz, s, a, alpha);
  }
}

const BOX_EDGES: readonly (readonly number[])[] = [
  [-1, -1, -1, 1, -1, -1], [1, -1, -1, 1, 1, -1], [1, 1, -1, -1, 1, -1], [-1, 1, -1, -1, -1, -1],
  [-1, -1, 1, 1, -1, 1], [1, -1, 1, 1, 1, 1], [1, 1, 1, -1, 1, 1], [-1, 1, 1, -1, -1, 1],
  [-1, -1, -1, -1, -1, 1], [1, -1, -1, 1, -1, 1], [1, 1, -1, 1, 1, 1], [-1, 1, -1, -1, 1, 1],
];

// ---- maths ----
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (e0: number, e1: number, x: number) => {
  const k = clamp01((x - e0) / (e1 - e0));
  return k * k * (3 - 2 * k);
};
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** 0 -> 1 over [a,b], hold 1, 1 -> 0 over [c,d]. */
export const envelope = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

/** Deterministic PRNG (LCG) so icons and posters agree. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
/** Approximate standard normal from a uniform source. */
export const gauss = (r: () => number) => (r() + r() + r() + r() - 2) * 1.7;

// ---- camera ----
export interface Cam {
  eye: V3;
  right: V3;
  up: V3;
  fwd: V3;
  dist: number;
  tanHalf: number;
}

/** Same framing rule as the WebGL renderer: fit halfW x halfH at the target. */
export function camFor(v: IconView, aspect: number): Cam {
  const tanHalf = Math.tan((v.fov * Math.PI) / 360);
  const dist = Math.max(v.halfH, v.halfW / aspect) / tanHalf;
  const n = Math.hypot(v.eye[0], v.eye[1], v.eye[2]);
  const back: V3 = [v.eye[0] / n, v.eye[1] / n, v.eye[2] / n];
  const eye: V3 = [v.target[0] + back[0] * dist, v.target[1] + back[1] * dist, v.target[2] + back[2] * dist];
  const fwd: V3 = [-back[0], -back[1], -back[2]];
  // right = fwd x worldUp, up = right x fwd
  let right: V3 = [-fwd[2], 0, fwd[0]];
  const rn = Math.hypot(right[0], right[2]) || 1;
  right = [right[0] / rn, 0, right[2] / rn];
  const up: V3 = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  return { eye, right, up, fwd, dist, tanHalf };
}

/** Projects a world point to pixel coords in a W x H image; returns depth too. */
export function project(c: Cam, W: number, H: number, x: number, y: number, z: number, out: number[]): void {
  const dx = x - c.eye[0], dy = y - c.eye[1], dz = z - c.eye[2];
  const zc = dx * c.fwd[0] + dy * c.fwd[1] + dz * c.fwd[2];
  const xc = dx * c.right[0] + dy * c.right[1] + dz * c.right[2];
  const yc = dx * c.up[0] + dy * c.up[1] + dz * c.up[2];
  const k = H / 2 / (c.tanHalf * zc);
  out[0] = W / 2 + xc * k;
  out[1] = H / 2 - yc * k;
  out[2] = zc;
}

/** A projector for a W x H box with the icon's own camera rule. */
export function projector(v: IconView, W: number, H: number): Projector {
  const c = camFor(v, W / H), o = [0, 0, 0];
  return (x, y, z) => { project(c, W, H, x, y, z, o); return [Math.round(o[0] * 10) / 10, Math.round(o[1] * 10) / 10]; };
}
/** Polygon path through projected world points. */
export const polyPath = (P: Projector, pts: readonly (readonly [number, number, number])[]) =>
  pts.map((q, i) => { const [x, y] = P(q[0], q[1], q[2]); return `${i ? 'L' : 'M'}${x} ${y}`; }).join('') + 'Z';

/**
 * A soft background: a vertical gradient plus a few blurred colour glows
 * (cx, cy as fractions of the box, r as a fraction of its height).
 */
export function wash(uid: string, W: number, H: number, top: string, bottom: string,
  glows: readonly (readonly [number, number, number, string, number])[] = []): string {
  let s = `<defs><linearGradient id="${uid}-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
  glows.forEach(([, , , c, o], i) => {
    s += `<radialGradient id="${uid}-g${i}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  });
  s += `</defs><rect width="${W}" height="${H}" fill="url(#${uid}-bg)"/>`;
  glows.forEach(([x, y, r], i) => {
    s += `<circle cx="${Math.round(x * W)}" cy="${Math.round(y * H)}" r="${Math.round(r * H)}" fill="url(#${uid}-g${i})"/>`;
  });
  return s;
}
