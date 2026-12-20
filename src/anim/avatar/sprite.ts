// Pixel-art Ashwin: a small sprite sitting on a ledge, legs dangling. Pure data
// (no DOM): frames are built once, deterministically, from a few drawing
// primitives on a W x H grid of palette indices, then given a 1-px dark outline.
//
// Idle variants: look (0 = ahead, 1 = up and to the left, at the sky), blink,
// legs (0/1/2: a slow swing), hair (0/1: a tuft lifting in the wind), sway
// (0/1: the whole upper body one pixel to the side), strum (0/1: ledge sprite only,
// which holds a ukulele; the stool avatar has none). frameIndex() picks one.

export const SW = 32;
export const SH = 44;
/** Row of the seat (top of the ledge) in sprite pixels. */
export const SEAT = 29;

/** Palette roles; index 0 is transparent. Colours work on both the day and night sky. */
export const ROLES = [
  'clear', 'outline', 'hair', 'hairHi', 'skin', 'skinSh', 'lens', 'mouth', 'hoodie', 'hoodieSh', 'string', 'uke', 'ukeDk', 'neck',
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
  hoodie: '#3f5b4c', // forest green: reads on the cream day sky and the navy night
  hoodieSh: '#2c4236',
  string: '#ece6d8',
  uke: '#c4783a',
  ukeDk: '#7a3f1a',
  neck: '#5a321a',
  ink: '#3e4b66',
  pants: '#2b2e3b',
  pantsSh: '#41465a',
  shoe: '#efebe2',
  sole: '#9b958a',
  stool: '#b98a55',
  stoolSh: '#8c6438',
};
const I = Object.fromEntries(ROLES.map((r, i) => [r, i])) as Record<Role, number>;

export interface Pose { look: 0 | 1; blink: boolean; legs: 0 | 1 | 2; hair: 0 | 1; sway: 0 | 1; strum?: 0 | 1; stool?: boolean; side?: boolean }

type Grid = Uint8Array;
const grid = (): Grid => new Uint8Array(SW * SH);
function px(g: Grid, x: number, y: number, c: number) {
  if (x >= 0 && y >= 0 && x < SW && y < SH) g[y * SW + x] = c;
}
function rect(g: Grid, x0: number, y0: number, x1: number, y1: number, c: number) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(g, x, y, c);
}
function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, c: number, yMin = -1) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    if (y < yMin) continue;
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / (rx + 0.35), ny = (y - cy) / (ry + 0.35);
      if (nx * nx + ny * ny <= 1) px(g, x, y, c);
    }
  }
}
function line(g: Grid, x0: number, y0: number, x1: number, y1: number, c: number, w = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    rect(g, x, y, x + w - 1, y, c);
  }
}

function head(g: Grid, p: Pose, dx: number, dy: number) {
  const X = (x: number) => x + dx, Y = (y: number) => y + dy;
  // hair volume (messy, fuller on top)
  ellipse(g, X(16), Y(6.6), 7.6, 5.7, I.hair);
  for (const [x, y] of [[10, 1], [13, 0], [14, 0], [18, 0], [19, 0], [22, 1], [8, 4], [24, 5]] as const) px(g, X(x), Y(y), I.hair);
  if (p.hair === 0) { px(g, X(23), Y(1), I.hair); px(g, X(24), Y(2), I.hair); }
  else { px(g, X(24), Y(1), I.hair); px(g, X(25), Y(2), I.hair); px(g, X(25), Y(3), I.hair); px(g, X(20), Y(-1), I.hair); }
  for (const [x, y] of [[12, 2], [13, 2], [16, 1], [17, 2], [20, 3]] as const) px(g, X(x), Y(y), I.hairHi);
  // face
  ellipse(g, X(16), Y(10.6), 6, 5.2, I.skin, Y(6));
  rect(g, X(10), Y(7), X(22), Y(8), I.skin);
  // fringe falling over the forehead
  rect(g, X(10), Y(6), X(22), Y(6), I.hair);
  for (const x of [10, 11, 12, 15, 16, 20, 21, 22]) px(g, X(x), Y(7), I.hair);
  px(g, X(9), Y(9), I.hair); px(g, X(23), Y(9), I.hair); // sideburns
  // ears
  px(g, X(9), Y(10), I.skin); px(g, X(23), Y(10), I.skin); px(g, X(9), Y(11), I.skinSh); px(g, X(23), Y(11), I.skinSh);
  // beard: along the jaw and chin, moustache, cheeks left bare
  ellipse(g, X(16), Y(13), 6.2, 3.6, I.hair, Y(13));
  rect(g, X(10), Y(11), X(10), Y(13), I.hair); rect(g, X(22), Y(11), X(22), Y(13), I.hair);
  rect(g, X(11), Y(12), X(11), Y(12), I.hair); rect(g, X(21), Y(12), X(21), Y(12), I.hair);
  rect(g, X(14), Y(13), X(18), Y(13), I.hair);
  // smile
  rect(g, X(15), Y(14), X(17), Y(14), I.mouth);
  px(g, X(14), Y(14), I.skinSh); px(g, X(18), Y(14), I.skinSh);
  // round glasses: frames in the outline colour, lenses light, eyes dark
  const lx = 13, rx = 19, ey = 10;
  for (const cx of [lx, rx]) {
    rect(g, X(cx - 1), Y(ey - 1), X(cx + 1), Y(ey - 1), I.outline);
    rect(g, X(cx - 1), Y(ey + 1), X(cx + 1), Y(ey + 1), I.outline);
    px(g, X(cx - 2), Y(ey), I.outline); px(g, X(cx + 2), Y(ey), I.outline);
    rect(g, X(cx - 1), Y(ey), X(cx + 1), Y(ey), I.lens);
    if (p.blink) rect(g, X(cx - 1), Y(ey), X(cx + 1), Y(ey), I.skinSh);
    else px(g, X(cx - (p.look ? 1 : 0)), Y(ey), I.outline);
  }
  px(g, X(16), Y(ey), I.outline); // bridge
  if (p.look) { px(g, X(lx - 1), Y(ey - 1), I.outline); px(g, X(rx - 1), Y(ey - 1), I.outline); }
}

function body(g: Grid, p: Pose, dx: number) {
  const X = (x: number) => x + dx;
  // neck, and the hood bunched down behind it
  rect(g, X(14), 16, X(18), 18, I.skinSh);
  ellipse(g, X(16), 18.5, 5.4, 1.8, I.hoodieSh, 17);
  // hoodie: rounded shoulders down to the waistband
  ellipse(g, X(16), 21.5, 6.6, 3.6, I.hoodie, 19);
  rect(g, X(10), 21, X(22), SEAT - 1, I.hoodie);
  rect(g, X(14), 19, X(18), 19, I.skinSh); // neckline
  rect(g, X(10), SEAT - 1, X(22), SEAT - 1, I.hoodieSh); // waistband
  // drawstrings and the kangaroo pocket
  rect(g, X(14), 20, X(14), 22, I.string); rect(g, X(18), 20, X(18), 22, I.string);
  rect(g, X(12), 24, X(20), 24, I.hoodieSh);
  px(g, X(11), 25, I.hoodieSh); px(g, X(21), 25, I.hoodieSh);
  rect(g, X(12), 26, X(20), 26, I.hoodieSh);
  // left arm: full sleeve with a cuff, hand on the seat
  rect(g, X(7), 20, X(8), 26, I.hoodie);
  rect(g, X(7), 27, X(8), 27, I.hoodieSh);
  rect(g, X(6), SEAT - 1, X(8), SEAT, I.skin);
  // right arm: sleeve pushed up, the tattoo on the forearm
  rect(g, X(24), 20, X(25), 22, I.hoodie);
  rect(g, X(24), 23, X(25), 23, I.hoodieSh);
  rect(g, X(24), 24, X(25), SEAT - 1, I.skin);
  rect(g, X(24), SEAT - 1, X(26), SEAT, I.skin);
  for (const [x, y] of [[24, 24], [25, 25], [24, 26], [25, 26], [24, 27]] as const) px(g, X(x), y, I.ink);
}

/** Side-on (3/4, facing left) sitting pose for the ledge: thighs on the ledge, knees over the edge. */
function sideFigure(g: Grid, p: Pose) {
  const dx = p.sway, hy = p.look ? -1 : 0;
  const X = (x: number) => x + dx, Y = (y: number) => y + hy;
  const sw = [0, 1, -1][p.legs];
  const S = SEAT;
  // far leg (behind, darker), swinging opposite
  rect(g, 8, S + 1, 9, S + 7, I.pantsSh);
  rect(g, 8 - sw, S + 7, 9 - sw, S + 8, I.pantsSh);
  rect(g, 5 - sw, S + 9, 9 - sw, S + 9, I.sole);
  rect(g, 5 - sw, S + 8, 7 - sw, S + 8, I.shoe);
  // seat and thighs along the ledge, knee at the edge
  rect(g, 6, S - 2, 19, S, I.pants);
  rect(g, 6, S, 19, S, I.pantsSh);
  rect(g, 15, S - 4, 20, S - 2, I.pants); // hips
  // near shin dangling, swinging
  rect(g, 5, S + 1, 7, S + 5, I.pants);
  rect(g, 5 + sw, S + 6, 7 + sw, S + 8, I.pants);
  rect(g, 7, S + 1, 7, S + 4, I.pantsSh);
  rect(g, 2 + sw, S + 9, 7 + sw, S + 10, I.shoe);
  rect(g, 2 + sw, S + 11, 7 + sw, S + 11, I.sole);
  // torso in the hoodie, a slight lean back
  ellipse(g, X(17), 19.5, 4.6, 2.6, I.hoodie, 17);
  rect(g, X(13), 20, X(21), S - 3, I.hoodie);
  rect(g, X(14), S - 3, X(21), S - 3, I.hoodieSh);
  // hood bunched behind the neck
  ellipse(g, X(20.5), Y(16.5), 2.6, 1.8, I.hoodieSh);
  rect(g, X(16), Y(15), X(18), Y(17), I.skinSh); // neck
  // drawstring and pocket edge
  rect(g, X(14), 19, X(14), 22, I.string);
  rect(g, X(13), 24, X(17), 24, I.hoodieSh);
  // near arm: sleeve pushed up, tattooed forearm, hand resting on the thigh
  rect(g, X(16), 19, X(18), 23, I.hoodie);
  rect(g, X(15), 24, X(17), 24, I.hoodieSh);
  // ukulele across the lap, neck forward and up; the far hand on the neck
  ellipse(g, X(14), S - 4, 3, 2.2, I.uke);
  ellipse(g, X(11), S - 5, 2, 1.6, I.uke);
  px(g, X(13), S - 4, I.ukeDk); px(g, X(12), S - 4, I.ukeDk);
  rect(g, X(13), S - 2, X(16), S - 2, I.ukeDk);
  line(g, X(9), S - 6, X(4), S - 10, I.neck, 1);
  line(g, X(9), S - 7, X(5), S - 10, I.neck, 1);
  rect(g, X(2), S - 12, X(4), S - 11, I.ukeDk);
  rect(g, X(6), S - 10, X(7), S - 9, I.skin);
  // near forearm (tattooed) down to the strumming hand over the sound hole
  const sy = S - 5 + 2 * (p.strum ?? 0);
  line(g, X(15), 25, X(14), sy, I.skin, 2);
  rect(g, X(13), sy, X(15), sy + 1, I.skin);
  px(g, X(15), 25, I.ink); px(g, X(16), 26, I.ink); px(g, X(14), 26, I.ink);
  // head, 3/4 facing left
  const H = (x: number) => X(x), V = (y: number) => Y(y);
  ellipse(g, H(17.2), V(6.8), 6.6, 5.2, I.hair);
  for (const [x, y] of [[15, 1], [19, 1]] as const) px(g, H(x), V(y), I.hair);
  if (p.hair === 0) px(g, H(23), V(3), I.hair);
  else { px(g, H(23), V(2), I.hair); px(g, H(24), V(3), I.hair); }
  for (const [x, y] of [[14, 2], [15, 2], [18, 1], [19, 2], [22, 3]] as const) px(g, H(x), V(y), I.hairHi);
  ellipse(g, H(14.5), V(10.3), 5.4, 5.2, I.skin, V(6));
  rect(g, H(9), V(10), H(9), V(11), I.skin); // nose
  rect(g, H(10), V(6), H(20), V(6), I.hair);
  for (const x of [10, 11, 14, 15, 19, 20]) px(g, H(x), V(7), I.hair);
  rect(g, H(20), V(6), H(23), V(11), I.hair); // back of the head
  px(g, H(19), V(10), I.skin); px(g, H(19), V(11), I.skinSh); // ear
  // beard along the jaw to the ear, moustache
  ellipse(g, H(14.5), V(13.2), 4.8, 2.6, I.hair, V(13));
  rect(g, H(17), V(11), H(19), V(13), I.hair);
  rect(g, H(11), V(12), H(13), V(12), I.hair);
  rect(g, H(11), V(13), H(12), V(13), I.mouth);
  px(g, H(10), V(13), I.skin);
  // round glasses (near lens), temple to the ear
  const cx = 12, ey = 10;
  rect(g, H(cx - 1), V(ey - 1), H(cx + 1), V(ey - 1), I.outline);
  rect(g, H(cx - 1), V(ey + 1), H(cx + 1), V(ey + 1), I.outline);
  px(g, H(cx - 2), V(ey), I.outline); px(g, H(cx + 2), V(ey), I.outline);
  rect(g, H(cx - 1), V(ey), H(cx + 1), V(ey), I.lens);
  rect(g, H(cx + 3), V(ey - 1), H(18), V(ey - 1), I.outline);
  if (p.blink) rect(g, H(cx - 1), V(ey), H(cx + 1), V(ey), I.skinSh);
  else px(g, H(cx - 1), V(ey - (p.look ? 1 : 0)), I.outline);
}

function legs(g: Grid, p: Pose) {
  // thighs come towards us over the ledge edge, knees a touch wider
  rect(g, 10, SEAT, 22, SEAT + 2, I.pants);
  rect(g, 10, SEAT + 2, 15, SEAT + 2, I.pantsSh);
  rect(g, 17, SEAT + 2, 22, SEAT + 2, I.pantsSh);
  const sw = [0, 1, -1][p.legs];
  // shins dangle, a gap between them; the right one swings opposite to the left
  rect(g, 11, SEAT + 3, 14, SEAT + 8, I.pants);
  rect(g, 18, SEAT + 3, 21, SEAT + 8, I.pants);
  rect(g, 11 + sw, SEAT + 8, 14 + sw, SEAT + 9, I.pants);
  rect(g, 18 - sw, SEAT + 8, 21 - sw, SEAT + 9, I.pants);
  rect(g, 13, SEAT + 3, 13, SEAT + 6, I.pantsSh);
  rect(g, 20, SEAT + 3, 20, SEAT + 6, I.pantsSh);
  // sneakers
  rect(g, 10 + sw, SEAT + 10, 15 + sw, SEAT + 11, I.shoe);
  rect(g, 10 + sw, SEAT + 12, 15 + sw, SEAT + 12, I.sole);
  rect(g, 17 - sw, SEAT + 10, 22 - sw, SEAT + 11, I.shoe);
  rect(g, 17 - sw, SEAT + 12, 22 - sw, SEAT + 12, I.sole);
}

function stool(g: Grid) {
  rect(g, 6, SEAT + 1, 26, SEAT + 2, I.stool);
  rect(g, 6, SEAT + 2, 26, SEAT + 2, I.stoolSh);
  rect(g, 8, SEAT + 3, 9, SH - 1, I.stool);
  rect(g, 23, SEAT + 3, 24, SH - 1, I.stool);
  rect(g, 10, SEAT + 9, 22, SEAT + 9, I.stoolSh);
}
/** Transparent pixels touching a filled one (4-neighbourhood) become outline. */
function outline(g: Grid) {
  const src = g.slice();
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    if (src[y * SW + x]) continue;
    const n = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < SW && yy < SH && src[yy * SW + xx] !== 0;
    if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) g[y * SW + x] = I.outline;
  }
}

export function buildFrame(p: Pose): Uint8Array {
  const g = grid();
  if (p.side) { sideFigure(g, p); outline(g); return g; }
  if (p.stool) stool(g);
  legs(g, p);
  body(g, p, p.sway);
  head(g, p, p.sway, p.look ? 1 : 2); // looking up lifts the head a pixel
  outline(g);
  return g;
}

/** All idle frames: index = look + 2*blink + 4*legs + 12*hair + 24*sway + 48*strum. */
export const N_FRAMES = 96;
export function poseOf(i: number, stoolOn = false, side = false): Pose {
  return {
    side,
    look: (i & 1) as 0 | 1, blink: ((i >> 1) & 1) === 1, legs: (Math.floor(i / 4) % 3) as 0 | 1 | 2,
    hair: (Math.floor(i / 12) % 2) as 0 | 1, sway: (Math.floor(i / 24) % 2) as 0 | 1, strum: (Math.floor(i / 48) % 2) as 0 | 1, stool: stoolOn,
  };
}
export const frameIndex = (p: Pose) => (p.look ? 1 : 0) + (p.blink ? 2 : 0) + 4 * p.legs + 12 * p.hair + 24 * p.sway + 48 * (p.strum ?? 0);

/** Idle timeline (deterministic, continuous t in seconds). `lookUp` 0..1 = how interesting the sky is. */
export function idlePose(t: number, lookUp: number, out: Pose): Pose {
  const frac = (x: number) => x - Math.floor(x);
  out.blink = frac(t / 4.3) > 0.965 || frac((t + 1.7) / 9.1) > 0.98;
  out.look = lookUp > 0.5 && frac(t / 11) < 0.62 ? 1 : 0;
  const leg = Math.sin((Math.PI * 2 * t) / 3.4);
  out.legs = leg > 0.45 ? 1 : leg < -0.45 ? 2 : 0;
  out.hair = Math.sin((Math.PI * 2 * t) / 1.9) + 0.6 * Math.sin((Math.PI * 2 * t) / 0.83) > 0.7 ? 1 : 0;
  out.sway = Math.sin((Math.PI * 2 * t) / 7.3) > 0.55 ? 1 : 0;
  // gentle strumming in phrases: a down-up every ~0.4 s for a few seconds, then a rest
  out.strum = frac(t / 13) < 0.55 && frac(t / 0.8) < 0.5 ? 1 : 0;
  return out;
}

/** Run-length path per palette index ("M x y h n v1 h-n z" rows), at `scale` units per pixel. */
export function framePaths(g: Uint8Array): string[] {
  const out: string[] = ROLES.map(() => '');
  for (let y = 0; y < SH; y++) {
    let x = 0;
    while (x < SW) {
      const c = g[y * SW + x];
      let e = x + 1;
      while (e < SW && g[y * SW + e] === c) e++;
      if (c) out[c] += `M${x} ${y}h${e - x}v1h${x - e}z`;
      x = e;
    }
  }
  return out;
}

/** A standalone still of the sprite as SVG markup (for the avatar component). */
export function spriteSvg(opts: { pose?: Partial<Pose>; stool?: boolean; title?: string; cls?: string } = {}): string {
  const p: Pose = { look: 0, blink: false, legs: 0, hair: 0, sway: 0, stool: opts.stool ?? true, ...opts.pose };
  const paths = framePaths(buildFrame(p));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" shape-rendering="crispEdges"${opts.cls ? ` class="${opts.cls}"` : ''}${opts.title ? ` role="img" aria-label="${opts.title}"` : ' aria-hidden="true"'}>`;
  paths.forEach((d, i) => { if (d) s += `<path fill="${COLORS[ROLES[i]]}" d="${d}"/>`; });
  return s + '</svg>';
}
