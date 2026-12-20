// Dev helper: renders the pixel sprites to PNG at an integer scale for review.
// Run: node scripts/render-sprites.ts cat <out.png> [scale]     (all cat frames incl. purr, 12 per row)
//      node scripts/render-sprites.ts avatar <out.png> [scale]  (every avatar frame, pose x blink)
import sharp from 'sharp';
import { CAT_COLORS, CAT_ROLES, CH, CW, catFrames } from '../src/anim/rooftop/cat.ts';
import { COLORS, POSES, ROLES, SH, SW, avatarFrames } from '../src/anim/avatar/sprite.ts';
import { gridPaths } from '../src/anim/pixel/grid.ts';

const [which = 'cat', out = 'sprites.png', ks = '4'] = process.argv.slice(2);
const k = Number(ks);
let body = '', W = 0, H = 0;
if (which === 'cat') {
  const cols = 12, gap = 3;
  const all = catFrames(); // idle table, then the purr frames
  for (let i = 0; i < all.length; i++) {
    const x = (i % cols) * (CW + gap), y = Math.floor(i / cols) * (CH + gap);
    all[i].forEach((d, c) => {
      if (d) body += `<path transform="translate(${x} ${y})" fill="${CAT_COLORS[CAT_ROLES[c]]}" d="${d}"/>`;
    });
  }
  W = cols * (CW + gap); H = Math.ceil(all.length / cols) * (CH + gap);
} else {
  // every frame side by side: front, front blink, left, left blink, right, ..., up blink
  const gap = 3;
  avatarFrames().forEach((f, i) => {
    f.forEach((d, c) => { if (d) body += `<path transform="translate(${i * (SW + gap)} 0)" fill="${COLORS[ROLES[c]]}" d="${d}"/>`; });
  });
  W = POSES.length * 2 * (SW + gap) - gap; H = SH;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><rect width="${W}" height="${H}" fill="#ECE6D8"/>${body}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(out);
