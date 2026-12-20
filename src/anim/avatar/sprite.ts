// Pixel-art Ashwin on a little stool: the still avatar beside "Hi, I'm Ashwin".
// Pure data (no DOM): built once, deterministically, on a SW x SH grid of
// palette indices with a 1-px dark outline (see ../pixel/grid.ts).
import { gridPaths, gridSvg, pixelGrid, type PixelGrid } from '../pixel/grid.ts';

export const SW = 32;
export const SH = 44;
/** Row of the seat (top of the stool) in sprite pixels. */
export const SEAT = 29;

/** Palette roles; index 0 is transparent. */
export const ROLES = [
  'clear', 'outline', 'hair', 'hairHi', 'skin', 'skinSh', 'lens', 'mouth', 'hoodie', 'hoodieSh', 'string',
  'ink', 'pants', 'pantsSh', 'shoe', 'sole', 'stool', 'stoolSh',
] as const;
export type Role = (typeof ROLES)[number];
export const COLORS: Record<Role, string> = {
  clear: 'none',
  outline: '#231b27',
  hair: '#2a2127',
  hairHi: '#4b3d46',
  skin: '#b27a54',
  skinSh: '#8e5c3e',
  lens: '#dbe6ea',
  mouth: '#6e3a2f',
  hoodie: '#3f5b4c', // forest green: reads on the cream page and in dark mode
  hoodieSh: '#2c4236',
  string: '#ece6d8',
  ink: '#3e4b66',
  pants: '#2b2e3b',
  pantsSh: '#41465a',
  shoe: '#efebe2',
  sole: '#9b958a',
  stool: '#b98a55',
  stoolSh: '#8c6438',
};
const I = Object.fromEntries(ROLES.map((r, i) => [r, i])) as Record<Role, number>;

function head(p: PixelGrid) {
  const X = (x: number) => x, Y = (y: number) => y + 2;
  // hair volume (messy, fuller on top)
  p.ellipse(X(16), Y(6.6), 7.6, 5.7, I.hair);
  for (const [x, y] of [[10, 1], [13, 0], [14, 0], [18, 0], [19, 0], [22, 1], [8, 4], [24, 5], [23, 1], [24, 2]] as const) p.px(X(x), Y(y), I.hair);
  for (const [x, y] of [[12, 2], [13, 2], [16, 1], [17, 2], [20, 3]] as const) p.px(X(x), Y(y), I.hairHi);
  // face
  p.ellipse(X(16), Y(10.6), 6, 5.2, I.skin, Y(6));
  p.rect(X(10), Y(7), X(22), Y(8), I.skin);
  // fringe falling over the forehead, sideburns, ears
  p.rect(X(10), Y(6), X(22), Y(6), I.hair);
  for (const x of [10, 11, 12, 15, 16, 20, 21, 22]) p.px(X(x), Y(7), I.hair);
  p.px(X(9), Y(9), I.hair); p.px(X(23), Y(9), I.hair);
  p.px(X(9), Y(10), I.skin); p.px(X(23), Y(10), I.skin); p.px(X(9), Y(11), I.skinSh); p.px(X(23), Y(11), I.skinSh);
  // beard along the jaw and chin, moustache, cheeks left bare
  p.ellipse(X(16), Y(13), 6.2, 3.6, I.hair, Y(13));
  p.rect(X(10), Y(11), X(10), Y(13), I.hair); p.rect(X(22), Y(11), X(22), Y(13), I.hair);
  p.px(X(11), Y(12), I.hair); p.px(X(21), Y(12), I.hair);
  p.rect(X(14), Y(13), X(18), Y(13), I.hair);
  // smile
  p.rect(X(15), Y(14), X(17), Y(14), I.mouth);
  p.px(X(14), Y(14), I.skinSh); p.px(X(18), Y(14), I.skinSh);
  // round glasses: frames in the outline colour, lenses light, eyes dark
  const ey = 10;
  for (const cx of [13, 19]) {
    p.rect(X(cx - 1), Y(ey - 1), X(cx + 1), Y(ey - 1), I.outline);
    p.rect(X(cx - 1), Y(ey + 1), X(cx + 1), Y(ey + 1), I.outline);
    p.px(X(cx - 2), Y(ey), I.outline); p.px(X(cx + 2), Y(ey), I.outline);
    p.rect(X(cx - 1), Y(ey), X(cx + 1), Y(ey), I.lens);
    p.px(X(cx), Y(ey), I.outline);
  }
  p.px(X(16), Y(ey), I.outline); // bridge
}

function body(p: PixelGrid) {
  // neck, and the hood bunched down behind it
  p.rect(14, 16, 18, 18, I.skinSh);
  p.ellipse(16, 18.5, 5.4, 1.8, I.hoodieSh, 17);
  // hoodie: rounded shoulders down to the waistband
  p.ellipse(16, 21.5, 6.6, 3.6, I.hoodie, 19);
  p.rect(10, 21, 22, SEAT - 1, I.hoodie);
  p.rect(14, 19, 18, 19, I.skinSh); // neckline
  p.rect(10, SEAT - 1, 22, SEAT - 1, I.hoodieSh); // waistband
  // drawstrings and the kangaroo pocket
  p.rect(14, 20, 14, 22, I.string); p.rect(18, 20, 18, 22, I.string);
  p.rect(12, 24, 20, 24, I.hoodieSh);
  p.px(11, 25, I.hoodieSh); p.px(21, 25, I.hoodieSh);
  p.rect(12, 26, 20, 26, I.hoodieSh);
  // left arm: full sleeve with a cuff, hand on the seat
  p.rect(7, 20, 8, 26, I.hoodie);
  p.rect(7, 27, 8, 27, I.hoodieSh);
  p.rect(6, SEAT - 1, 8, SEAT, I.skin);
  // right arm: sleeve pushed up, the tattoo on the forearm
  p.rect(24, 20, 25, 22, I.hoodie);
  p.rect(24, 23, 25, 23, I.hoodieSh);
  p.rect(24, 24, 25, SEAT - 1, I.skin);
  p.rect(24, SEAT - 1, 26, SEAT, I.skin);
  for (const [x, y] of [[24, 24], [25, 25], [24, 26], [25, 26], [24, 27]] as const) p.px(x, y, I.ink);
}

function legs(p: PixelGrid) {
  // thighs come towards us over the stool, knees a touch wider; shins with a gap; sneakers
  p.rect(10, SEAT, 22, SEAT + 2, I.pants);
  p.rect(10, SEAT + 2, 15, SEAT + 2, I.pantsSh);
  p.rect(17, SEAT + 2, 22, SEAT + 2, I.pantsSh);
  p.rect(11, SEAT + 3, 14, SEAT + 9, I.pants);
  p.rect(18, SEAT + 3, 21, SEAT + 9, I.pants);
  p.rect(13, SEAT + 3, 13, SEAT + 6, I.pantsSh);
  p.rect(20, SEAT + 3, 20, SEAT + 6, I.pantsSh);
  p.rect(10, SEAT + 10, 15, SEAT + 11, I.shoe);
  p.rect(10, SEAT + 12, 15, SEAT + 12, I.sole);
  p.rect(17, SEAT + 10, 22, SEAT + 11, I.shoe);
  p.rect(17, SEAT + 12, 22, SEAT + 12, I.sole);
}

function stool(p: PixelGrid) {
  p.rect(6, SEAT + 1, 26, SEAT + 2, I.stool);
  p.rect(6, SEAT + 2, 26, SEAT + 2, I.stoolSh);
  p.rect(8, SEAT + 3, 9, SH - 1, I.stool);
  p.rect(23, SEAT + 3, 24, SH - 1, I.stool);
  p.rect(10, SEAT + 9, 22, SEAT + 9, I.stoolSh);
}

/** The avatar grid (palette indices, SW x SH). */
export function buildAvatar(): Uint8Array {
  const p = pixelGrid(SW, SH);
  stool(p);
  legs(p);
  body(p);
  head(p);
  p.outline(I.outline);
  return p.g;
}

export const avatarPaths = () => gridPaths(buildAvatar(), SW, SH, ROLES.length);

/** The avatar as standalone SVG markup (for PixelAvatar.astro). */
export function spriteSvg(opts: { title?: string; cls?: string } = {}): string {
  return gridSvg(avatarPaths(), ROLES.map((r) => COLORS[r]), SW, SH, opts);
}
