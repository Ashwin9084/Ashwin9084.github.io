// Chibi pixel Ashwin on a little stool: the avatar beside "Hi, I'm Ashwin".
// Big head (about 45 % of the height), big eyes behind thin round-square glasses,
// curly hair, a trimmed beard, a black hoodie, jeans and white sneakers.
// Pure data (no DOM): every frame is built once, deterministically, on a SW x SH
// grid of palette indices with a 1-px dark outline (see ../pixel/grid.ts).
//
// Frames = pose (front, look left, look right, look up) x blink. The page swaps
// frames to follow the cursor (see PixelAvatar.astro); `poseFor` picks the pose.
import { gridPaths, pixelGrid, type PixelGrid } from '../pixel/grid.ts';

export const SW = 30;
export const SH = 40;
/** Row of the seat (top of the stool) in sprite pixels. */
export const SEAT = 30;

/** Palette roles; index 0 is transparent. */
export const ROLES = [
  'clear', 'outline', 'hair', 'hairHi', 'skin', 'skinSh', 'blush', 'eye', 'glint', 'lens', 'frame', 'mouth',
  'hoodie', 'hoodieSh', 'string', 'pants', 'pantsSh', 'shoe', 'sole', 'stool', 'stoolSh',
] as const;
export type Role = (typeof ROLES)[number];
export const COLORS: Record<Role, string> = {
  clear: 'none',
  outline: '#2a1f24',
  hair: '#2b1f1d',
  hairHi: '#4d3731',
  skin: '#e7b58f', // light-medium warm
  skinSh: '#cf9673',
  blush: '#ee9f86',
  eye: '#3b2418',
  glint: '#ffffff',
  lens: '#fcefe4',
  frame: '#6b4434', // warm tortoiseshell, so the frames don't swallow the eyes
  mouth: '#9a4a3c',
  hoodie: '#1e1f24', // black (charcoal) hoodie
  hoodieSh: '#3a3c46', // one lighter shade: folds, pocket, hood, cuffs
  string: '#6b6e7a', // drawstrings, a step lighter still so they read small
  pants: '#3e5d8c',
  pantsSh: '#2d4670',
  shoe: '#f7f5ef',
  sole: '#b7b0a4',
  stool: '#c58e55',
  stoolSh: '#97663a',
};
const I = Object.fromEntries(ROLES.map((r, i) => [r, i])) as Record<Role, number>;

export const POSES = ['front', 'left', 'right', 'up'] as const;
export type Pose = (typeof POSES)[number];
export const N_FRAMES = POSES.length * 2;
export const frameIndex = (pose: Pose, blink: boolean) => POSES.indexOf(pose) * 2 + (blink ? 1 : 0);

/**
 * Which way to look, from the cursor offset (dx, dy) in CSS px relative to the
 * avatar's eyes (+x right, +y down). Close by: front. Above: up. Otherwise the
 * side the cursor is on, unless it is nearly straight below.
 */
export function poseFor(dx: number, dy: number, dead = 28): Pose {
  if (dx * dx + dy * dy < dead * dead) return 'front';
  const ax = Math.abs(dx);
  if (dy < 0 && -dy > ax * 0.9) return 'up';
  if (dy > 0 && ax < dy * 0.4) return 'front';
  return dx < 0 ? 'left' : 'right';
}

const CX = 15; // head centre column

function head(p: PixelGrid, pose: Pose, blink: boolean) {
  const fx = pose === 'left' ? -1 : pose === 'right' ? 1 : 0; // face features follow the turn
  const fy = pose === 'up' ? -1 : 0;
  const X = (x: number) => CX + x + fx, Y = (y: number) => y + fy;
  // hair mass behind the face, then curls round the crown
  p.ellipse(CX - fx * 0.4, 7.6, 9.6, 6.6, I.hair);
  for (const [x, y, r] of [[-8, 4.2, 2], [-5.5, 1.8, 2.2], [-1.5, 0.9, 2.3], [2.5, 0.9, 2.3], [6.2, 2, 2.2], [8.6, 4.8, 1.8]] as const) {
    p.ellipse(CX + x - fx * 0.4, y, r, r * 0.85, I.hair);
  }
  for (const [x, y] of [[-6, 1], [-5, 1], [-2, 0], [-1, 0], [2, 0], [3, 0], [6, 1], [7, 2], [-3, 3], [-2, 3], [4, 3], [5, 3]] as const) {
    p.px(CX + x - (fx > 0 ? 1 : 0), y, I.hairHi);
  }
  // ears (the far one tucks away when the head turns)
  if (fx >= 0) { p.rect(X(-9), Y(11), X(-9), Y(13), I.skin); p.px(X(-9), Y(13), I.skinSh); }
  if (fx <= 0) { p.rect(X(9), Y(11), X(9), Y(13), I.skin); p.px(X(9), Y(13), I.skinSh); }
  // face: a broad soft oval
  p.ellipse(CX + fx * 0.6, Y(12.2), 8, 6.3, I.skin, Y(6));
  // fringe: a few curls falling onto the forehead
  for (const x of [-7, -6, -5, -2, -1, 0, 3, 4, 6, 7]) p.px(X(x), Y(6), I.hair);
  for (const x of [-6, -1, 4]) p.px(X(x), Y(7), I.hair);
  p.px(X(-1), Y(6), I.hairHi); p.px(X(4), Y(6), I.hairHi);
  // sideburns into a neat, short beard along the jaw; short moustache
  for (const s of [-1, 1]) {
    p.rect(X(s * 8), Y(8), X(s * 8), Y(14), I.hair);
    p.px(X(s * 7), Y(15), I.hair); p.px(X(s * 7), Y(16), I.hair);
    p.px(X(s * 6), Y(17), I.hair); p.px(X(s * 5), Y(17), I.hair);
  }
  p.rect(X(-4), Y(18), X(4), Y(18), I.hair);
  p.rect(X(-2), Y(17), X(2), Y(17), I.hair); // chin
  p.rect(X(-2), Y(15), X(2), Y(15), I.hair); // moustache
  // smile, corners up
  p.rect(X(-1), Y(16), X(1), Y(16), I.mouth);
  p.px(X(-2), Y(16), I.skinSh); p.px(X(2), Y(16), I.skinSh);
  // nose
  p.px(X(fx), Y(14), I.skinSh);
  // blush
  p.px(X(-5), Y(15), I.blush); p.px(X(5), Y(15), I.blush);
  // brows
  for (const s of [-1, 1]) {
    const c = s * 4;
    p.px(X(c - 1), Y(pose === 'up' ? 7 : 8), I.hair); p.rect(X(c), Y(7), X(c + 1), Y(7), I.hair);
    if (s > 0) { p.px(X(c - 1), Y(7), I.hair); p.px(X(c + 1), Y(pose === 'up' ? 7 : 8), I.hair); }
  }
  // glasses: thin dark frames, faintly tinted lenses, and big eyes behind them
  for (const s of [-1, 1]) {
    const x0 = X(s * 4 - 2), x1 = x0 + 3; // lens interior 4 x 4
    p.rect(x0, Y(10), x1, Y(13), I.lens);
    p.rect(x0, Y(9), x1, Y(9), I.frame); p.rect(x0, Y(14), x1, Y(14), I.frame);
    p.rect(x0 - 1, Y(10), x0 - 1, Y(13), I.frame); p.rect(x1 + 1, Y(10), x1 + 1, Y(13), I.frame);
    // eye: a tall 2 x 3 iris with a glint, set toward where he looks
    const ix = pose === 'left' ? x0 : pose === 'right' ? x0 + 2 : x0 + 1;
    const top = pose === 'up' ? Y(10) : Y(11);
    if (blink) {
      p.rect(x0, Y(12), x1, Y(12), I.eye);
      p.px(x0, Y(11), I.eye); p.px(x1, Y(11), I.eye);
    } else {
      p.rect(ix, top, ix + 1, top + 2, I.eye);
      p.px(ix, top, I.glint);
    }
  }
  p.rect(X(-1), Y(10), X(1), Y(10), I.frame); // bridge
}

function body(p: PixelGrid) {
  // neck and the hood bunched round it
  p.rect(CX - 2, 19, CX + 2, 20, I.skinSh);
  p.ellipse(CX, 20.5, 6, 1.6, I.hoodieSh);
  // hoodie: rounded shoulders down to the waistband
  p.ellipse(CX, 23.5, 7.4, 3.6, I.hoodie, 21);
  p.rect(CX - 7, 23, CX + 7, SEAT - 1, I.hoodie);
  p.rect(CX - 1, 21, CX + 1, 21, I.skinSh); // neckline
  p.rect(CX - 7, SEAT - 1, CX + 7, SEAT - 1, I.hoodieSh); // waistband
  // drawstrings, kangaroo pocket
  p.rect(CX - 2, 22, CX - 2, 24, I.string); p.rect(CX + 2, 22, CX + 2, 24, I.string);
  p.rect(CX - 4, 26, CX + 4, 26, I.hoodieSh);
  p.rect(CX - 4, 27, CX - 4, 28, I.hoodieSh); p.rect(CX + 4, 27, CX + 4, 28, I.hoodieSh);
  // arms: sleeves down the sides, hands resting on the knees
  for (const s of [-1, 1]) {
    const x = CX + s * 8;
    p.rect(Math.min(x, x + s), 22, Math.max(x, x + s), 28, I.hoodie);
    p.rect(Math.min(x, x + s), 28, Math.max(x, x + s), 28, I.hoodieSh);
    p.rect(Math.min(x, x + s), 29, Math.max(x, x + s), 30, I.skin);
  }
  p.px(CX - 7, 24, I.hoodieSh); p.px(CX + 7, 24, I.hoodieSh); // armpit creases
}

function legs(p: PixelGrid) {
  // thighs coming towards us over the seat, shins with a gap, white sneakers
  p.rect(CX - 6, SEAT, CX + 6, SEAT + 1, I.pants);
  p.rect(CX - 5, SEAT + 2, CX - 1, SEAT + 6, I.pants);
  p.rect(CX + 1, SEAT + 2, CX + 5, SEAT + 6, I.pants);
  p.rect(CX - 2, SEAT + 2, CX - 2, SEAT + 5, I.pantsSh);
  p.rect(CX + 4, SEAT + 2, CX + 4, SEAT + 5, I.pantsSh);
  p.rect(CX - 6, SEAT + 7, CX - 1, SEAT + 7, I.shoe);
  p.rect(CX + 1, SEAT + 7, CX + 6, SEAT + 7, I.shoe);
  p.rect(CX - 6, SEAT + 8, CX - 1, SEAT + 8, I.sole);
  p.rect(CX + 1, SEAT + 8, CX + 6, SEAT + 8, I.sole);
}

function stool(p: PixelGrid) {
  p.rect(CX - 10, SEAT + 1, CX + 10, SEAT + 2, I.stool);
  p.rect(CX - 10, SEAT + 2, CX + 10, SEAT + 2, I.stoolSh);
  p.rect(CX - 9, SEAT + 3, CX - 8, SH - 1, I.stool);
  p.rect(CX + 8, SEAT + 3, CX + 9, SH - 1, I.stool);
  p.rect(CX - 7, SEAT + 6, CX + 7, SEAT + 6, I.stoolSh);
}

/** One frame (palette indices, SW x SH). */
export function buildAvatar(pose: Pose = 'front', blink = false): Uint8Array {
  const p = pixelGrid(SW, SH);
  stool(p);
  legs(p);
  body(p);
  head(p, pose, blink);
  p.outline(I.outline);
  return p.g;
}

let FRAMES: string[][] | null = null;
/** Every frame as one run-length path per palette index (built once, on first use). */
export function avatarFrames(): string[][] {
  if (!FRAMES) {
    FRAMES = [];
    for (const pose of POSES) for (const b of [false, true]) FRAMES.push(gridPaths(buildAvatar(pose, b), SW, SH, ROLES.length));
  }
  return FRAMES;
}

export const avatarPaths = () => avatarFrames()[0];

/**
 * The front frame as inline SVG markup. Every colour gets a path (empty ones too,
 * tagged data-ap) so the page can swap frames by rewriting `d` only.
 */
export function spriteSvg(opts: { title?: string; cls?: string } = {}): string {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" shape-rendering="crispEdges"${opts.cls ? ` class="${opts.cls}"` : ''}${opts.title ? ` role="img" aria-label="${opts.title}"` : ' aria-hidden="true"'}>`;
  avatarPaths().forEach((d, i) => { if (i) s += `<path data-ap="${i}" fill="${COLORS[ROLES[i]]}" d="${d}"/>`; });
  return s + '</svg>';
}
