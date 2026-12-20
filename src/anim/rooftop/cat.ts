// The rooftop cat: a small pixel-art tabby sitting side-on on the ledge, facing
// the sky. Pure data (no DOM): every idle frame is built once, deterministically,
// on a CW x CH grid of palette indices with a 1-px dark outline.
//
// Frame = tail (0..4, swishing) x head (0 ahead, 1 up at the sky, 2 back over the
// shoulder) x blink x ear twitch x bat (a paw raised at a passing leaf).
import { gridPaths, pixelGrid, type PixelGrid } from '../pixel/grid.ts';

export const CW = 26;
export const CH = 24;
/** Row the paws stand on (the ledge top is just below it). */
export const GROUND = 22;

export const CAT_ROLES = ['clear', 'outline', 'fur', 'furSh', 'stripe', 'pale', 'paleSh', 'pink', 'eye'] as const;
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
  // a curve from the base that rises at the tip; the swish bends it left or right
  const bend = (phase - 2) * 0.3;
  let x = 18.5, y = 21;
  for (let k = 0; k < 10; k++) {
    const u = k / 9;
    const a = -0.15 - 1.55 * u * u + bend * u;
    x += Math.cos(a) * 1.05;
    y += Math.sin(a) * 1.05;
    const c = k >= 8 ? C.stripe : k % 3 === 2 ? C.stripe : C.fur;
    p.rect(Math.round(x), Math.round(y), Math.round(x) + 1, Math.round(y), c);
    if (k < 7) p.px(Math.round(x), Math.round(y) + 1, k % 3 === 2 ? C.stripe : C.furSh);
  }
}

function body(p: PixelGrid, bat: boolean) {
  // haunch, back, chest
  p.ellipse(14.5, 17.5, 5.2, 4.8, C.fur);
  p.rect(11, 21, 18, GROUND, C.fur);
  p.ellipse(10, 15.5, 3, 4.6, C.pale);
  // stripes over the back and haunch
  for (const [x, y0, y1] of [[13, 13, 15], [15, 13, 16], [17, 14, 17], [19, 16, 18]] as const) p.rect(x, y0, x, y1, C.stripe);
  p.rect(14, GROUND, 17, GROUND, C.furSh); // hind foot shadow
  p.rect(12, GROUND, 13, GROUND, C.pale); // hind toes
  // far front leg
  p.rect(11, 18, 12, GROUND, C.paleSh);
  // near front leg: standing, or raised to bat at a leaf
  if (!bat) {
    p.rect(8, 17, 9, GROUND, C.pale);
    p.rect(7, GROUND, 9, GROUND, C.pale);
  }
}

function head(p: PixelGrid, pose: CatPose) {
  const back = pose.head === 2;
  const up = pose.head === 1 ? 1 : 0;
  const X = (x: number) => (back ? 17 - x : x); // look back over the shoulder: mirror the face
  const Y = (y: number) => y - up;
  p.ellipse(X(8.5), Y(8.6), 4.6, 3.9, C.fur);
  // ears (far one first), inner pink; the near one twitches
  for (const [x, y] of [[10, 2], [10, 3], [11, 3], [10, 4], [11, 4], [12, 4]] as const) p.px(X(x), Y(y), C.furSh);
  if (pose.ear) {
    for (const [x, y] of [[3, 4], [4, 4], [4, 5], [5, 5], [6, 5]] as const) p.px(X(x), Y(y), C.fur);
  } else {
    for (const [x, y] of [[5, 2], [5, 3], [6, 3], [5, 4], [6, 4], [7, 4]] as const) p.px(X(x), Y(y), C.fur);
    p.px(X(6), Y(4), C.pink);
  }
  // forehead stripes
  p.px(X(8), Y(5), C.stripe); p.px(X(9), Y(6), C.stripe); p.px(X(10), Y(5), C.stripe);
  // muzzle, nose, cheek fluff
  p.ellipse(X(5.6), Y(10.2), 1.9, 1.3, C.pale);
  p.px(X(4), Y(9), C.pink);
  p.px(X(12), Y(10), C.furSh); p.px(X(13), Y(9), C.stripe);
  // eye: two pixels tall, a line when blinking; looking up lifts the pupil
  if (pose.blink) p.rect(X(6), Y(8), X(7), Y(8), C.eye);
  else { p.px(X(6), Y(7), C.eye); p.px(X(6), Y(8), C.eye); }
}

/** Purring: content squint, a little blush, the tail wrapped forward round the paws (k = tip up/down). */
export function buildPurr(k: number): Uint8Array {
  const p = pixelGrid(CW, CH);
  body(p, false);
  head(p, { tail: 0, head: 0, blink: true, ear: false, bat: false });
  // replace the blink line with a happy squint (an upturned arc), add a blush
  p.rect(6, 8, 7, 8, C.fur);
  p.px(5, 8, C.eye); p.px(6, 7, C.eye); p.px(7, 8, C.eye);
  p.px(8, 9, C.pink);
  // tail: from the haunch down to the ledge and forward along the front of the paws
  for (let x = 19; x >= 6; x--) p.px(x, GROUND, (x - 6) % 3 === 0 ? C.stripe : C.fur);
  p.rect(18, 20, 19, 21, C.fur);
  p.px(5, GROUND - (k ? 1 : 0), C.stripe);
  p.px(4, GROUND - 1 - (k ? 1 : 0), C.stripe);
  p.outline(C.outline);
  return p.g;
}

export function buildCat(pose: CatPose): Uint8Array {
  const p = pixelGrid(CW, CH);
  tail(p, pose.tail);
  body(p, pose.bat);
  head(p, pose);
  if (pose.bat) {
    // near front paw reaching forward and up, in front of the chest
    p.line(9, 16, 4, 13, C.pale, 2);
    p.rect(2, 12, 4, 13, C.pale);
    p.px(2, 12, C.pink);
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
