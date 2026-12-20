// The rooftop cat: a chibi pixel-art tabby loafing on the ledge (big round head,
// big eyes, blush, fluffy chest and tail), facing the sky. Pure data (no DOM): every idle frame is built once, deterministically,
// on a CW x CH grid of palette indices with a 1-px dark outline.
//
// Frame = tail (0..4, swishing) x head (0 ahead, 1 up at the sky, 2 back over the
// shoulder) x blink x ear twitch x bat (a paw raised at a passing leaf).
import { gridPaths, pixelGrid, type PixelGrid } from '../pixel/grid.ts';

export const CW = 32;
export const CH = 30;
/** Row the paws stand on (the ledge top is just below it). */
export const GROUND = 28;

export const CAT_ROLES = ['clear', 'outline', 'fur', 'furSh', 'stripe', 'pale', 'paleSh', 'pink', 'eye', 'glint'] as const;
export type CatRole = (typeof CAT_ROLES)[number];
export const CAT_COLORS: Record<CatRole, string> = {
  clear: 'none',
  outline: '#2a1d1b',
  fur: '#e0914a',
  furSh: '#c4722f',
  stripe: '#9b5023',
  pale: '#f7ead2',
  paleSh: '#dfc8a4',
  pink: '#e8999a',
  eye: '#2b2a22',
  glint: '#ffffff',
};
const C = Object.fromEntries(CAT_ROLES.map((r, i) => [r, i])) as Record<CatRole, number>;

export interface CatPose { tail: number; head: 0 | 1 | 2; blink: boolean; ear: boolean; bat: boolean }

/** Two extra frames after the idle table: purring (eyes squeezed shut, tail curled round the paws). */
export const N_PURR_FRAMES = 2;

export const N_CAT_FRAMES = 5 * 3 * 2 * 2 * 2;
export const catFrameIndex = (p: CatPose) =>
  p.tail + 5 * p.head + 15 * (p.blink ? 1 : 0) + 30 * (p.ear ? 1 : 0) + 60 * (p.bat ? 1 : 0);
export function catPoseOf(i: number): CatPose {
  return {
    tail: i % 5, head: (Math.floor(i / 5) % 3) as 0 | 1 | 2, blink: Math.floor(i / 15) % 2 === 1,
    ear: Math.floor(i / 30) % 2 === 1, bat: Math.floor(i / 60) % 2 === 1,
  };
}

function tail(p: PixelGrid, phase: number) {
  // a fluffy tail rising from the back of the loaf; the swish bends it left or right
  const bend = (phase - 2) * 0.2;
  let x = 26, y = 25;
  for (let k = 0; k < 12; k++) {
    const u = k / 11;
    const a = -0.9 - 1.1 * u * u + bend * u;
    x += Math.cos(a) * 1.05;
    y += Math.sin(a) * 1.05;
    const X = Math.round(x), Y = Math.round(y);
    const c = k >= 10 ? C.pale : k % 3 === 1 ? C.stripe : C.fur; // pale tip, ringed
    p.rect(X - 1, Y, X + 1, Y, c); // fluffy: three wide
    p.px(X, Y - 1, c);
    if (k < 10) p.px(X + 1, Y + 1, C.furSh);
  }
}

function body(p: PixelGrid, bat: boolean) {
  // a plump loaf
  p.ellipse(18.5, 22.5, 10, 6.3, C.fur);
  p.rect(10, GROUND - 1, 27, GROUND, C.fur);
  p.rect(12, GROUND, 26, GROUND, C.furSh); // belly shadow on the ledge
  // stripes over the back
  for (const [x, y0, y1] of [[18, 16, 19], [21, 16, 20], [24, 17, 20], [27, 19, 21]] as const) p.rect(x, y0, x, y1, C.stripe);
  // fluffy chest
  p.ellipse(11.5, 21, 4.2, 5, C.pale);
  for (const [x, y] of [[8, 19], [8, 22], [15, 20], [15, 23], [9, 25], [14, 25]] as const) p.px(x, y, C.pale);
  p.px(11, 23, C.paleSh); p.px(13, 21, C.paleSh); p.px(10, 20, C.paleSh);
  // little round front paws
  p.rect(13, GROUND - 1, 15, GROUND, C.pale);
  p.px(14, GROUND, C.paleSh);
  if (!bat) { p.rect(8, GROUND - 1, 10, GROUND, C.pale); p.px(9, GROUND, C.paleSh); }
}

function head(p: PixelGrid, pose: CatPose) {
  // big round chibi head; the eyes (not the whole head) look ahead / up / back
  const ex = pose.head === 2 ? 1 : pose.head === 0 ? -1 : 0, ey = pose.head === 1 ? -1 : 0;
  const tilt = pose.head === 1 ? -1 : 0; // looking up lifts the whole face a pixel
  const Y = (y: number) => y + tilt;
  // ears first (rounded, pink inside); the right one twitches flat
  p.ellipse(5.5, Y(4), 2.6, 3, C.fur); p.rect(5, Y(4), 6, Y(5), C.pink);
  if (pose.ear) { p.ellipse(18.5, Y(6), 3.2, 1.8, C.furSh); p.rect(18, Y(6), 19, Y(6), C.pink); }
  else { p.ellipse(16.5, Y(4), 2.6, 3, C.fur); p.rect(16, Y(4), 17, Y(5), C.pink); }
  p.ellipse(11, Y(10.5), 8.4, 7, C.fur);
  // forehead stripes
  for (const [x, y] of [[9, 4], [11, 4], [13, 4], [10, 5], [12, 5]] as const) p.px(x, Y(y), C.stripe);
  p.px(3, Y(9), C.stripe); p.px(19, Y(9), C.stripe);
  // cheeks: soft pale muzzle and fluff
  p.ellipse(11, Y(13.6), 3.6, 2.2, C.pale);
  p.px(3, Y(14), C.pale); p.px(19, Y(14), C.pale);
  // blush
  p.px(5, Y(13), C.pink); p.px(6, Y(13), C.pink); p.px(16, Y(13), C.pink); p.px(17, Y(13), C.pink);
  // tiny pink nose and a little "w" mouth
  p.px(11, Y(12), C.pink);
  p.px(10, Y(13), C.eye); p.px(12, Y(13), C.eye);
  // big round eyes, 2 x 3 with a white highlight; a happy line when blinking
  for (const cx of [7, 14]) {
    const x = cx + ex, y = Y(9) + ey;
    if (pose.blink) { p.rect(x, y + 2, x + 1, y + 2, C.eye); p.px(x - 1, y + 1, C.eye); p.px(x + 2, y + 1, C.eye); }
    else { p.rect(x, y, x + 1, y + 2, C.eye); p.px(x, y, C.glint); }
  }
}

/** Purring: eyes squeezed into happy arcs, the tail wrapped forward round the paws (k = tip up/down). */
export function buildPurr(k: number): Uint8Array {
  const p = pixelGrid(CW, CH);
  body(p, false);
  head(p, { tail: 0, head: 1, blink: true, ear: false, bat: false });
  // squint: upturned arcs instead of the blink line
  for (const cx of [7, 14]) {
    p.rect(cx - 1, 7, cx + 2, 10, C.fur);
    p.px(cx - 1, 9, C.eye); p.px(cx, 8, C.eye); p.px(cx + 1, 8, C.eye); p.px(cx + 2, 9, C.eye);
  }
  // tail: from the haunch along the ledge and round the front paws
  for (let x = 27; x >= 6; x--) p.px(x, GROUND, (x - 6) % 3 === 0 ? C.stripe : C.fur);
  for (let x = 25; x >= 7; x--) p.px(x, GROUND - 1, x > 16 ? C.fur : p.g[(GROUND - 1) * CW + x] || C.fur);
  p.rect(26, GROUND - 3, 27, GROUND - 1, C.fur);
  p.px(5, GROUND - (k ? 1 : 0), C.pale);
  p.px(4, GROUND - 1 - (k ? 1 : 0), C.pale);
  p.outline(C.outline);
  return p.g;
}

export function buildCat(pose: CatPose): Uint8Array {
  const p = pixelGrid(CW, CH);
  tail(p, pose.tail);
  body(p, pose.bat);
  head(p, pose);
  if (pose.bat) {
    // near front paw reaching forward and up at the leaf
    p.line(9, 20, 4, 16, C.pale, 2);
    p.rect(2, 15, 4, 16, C.pale);
    p.px(2, 15, C.pink);
  }
  p.outline(C.outline);
  return p.g;
}

let FRAMES: string[][] | null = null;
/** Every frame (idle table, then the purr frames) as one run-length path per palette index (built once). */
export function catFrames(): string[][] {
  if (!FRAMES) {
    FRAMES = [];
    for (let i = 0; i < N_CAT_FRAMES; i++) FRAMES.push(gridPaths(buildCat(catPoseOf(i)), CW, CH, CAT_ROLES.length));
    for (let k = 0; k < N_PURR_FRAMES; k++) FRAMES.push(gridPaths(buildPurr(k), CW, CH, CAT_ROLES.length));
  }
  return FRAMES;
}

/**
 * Idle timeline (deterministic in t). `look` says where the satellite is relative to
 * the cat's head (-1 left, 0 overhead, 1 behind; -2 when there is none); `bat` is set
 * by the scene while a drifting leaf passes the paw.
 */
export function catPose(t: number, look: number, bat: boolean, out: CatPose): CatPose {
  const frac = (x: number) => x - Math.floor(x);
  const sw = Math.sin((Math.PI * 2 * t) / 2.9 + 0.8 * Math.sin((Math.PI * 2 * t) / 7.1));
  out.tail = Math.max(0, Math.min(4, Math.round(2 + 2.2 * sw)));
  out.bat = bat;
  out.head = bat || look < -1.5 ? 0 : look > 0.5 ? 2 : 1;
  out.blink = !bat && (frac(t / 4.1) > 0.955 || frac((t + 2.3) / 11) > 0.982);
  out.ear = frac((t + 0.7) / 6.3) > 0.93;
  return out;
}
