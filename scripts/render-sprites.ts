// Dev helper: renders the pixel sprites to PNG at an integer scale for review.
// Run: node scripts/render-sprites.ts cat <out.png> [scale]     (all cat frames, 12 per row)
//      node scripts/render-sprites.ts avatar <out.png> [scale]  (the stool avatar)
import sharp from 'sharp';
import { CAT_COLORS, CAT_ROLES, CH, CW, N_CAT_FRAMES, buildCat, catPoseOf } from '../src/anim/rooftop/cat.ts';
import { COLORS, ROLES, SH, SW, avatarPaths } from '../src/anim/avatar/sprite.ts';
import { gridPaths } from '../src/anim/pixel/grid.ts';

const [which = 'cat', out = 'sprites.png', ks = '4'] = process.argv.slice(2);
const k = Number(ks);
let body = '', W = 0, H = 0;
if (which === 'cat') {
  const cols = 12, gap = 3;
  for (let i = 0; i < N_CAT_FRAMES; i++) {
    const x = (i % cols) * (CW + gap), y = Math.floor(i / cols) * (CH + gap);
    gridPaths(buildCat(catPoseOf(i)), CW, CH, CAT_ROLES.length).forEach((d, c) => {
      if (d) body += `<path transform="translate(${x} ${y})" fill="${CAT_COLORS[CAT_ROLES[c]]}" d="${d}"/>`;
    });
  }
  W = cols * (CW + gap); H = Math.ceil(N_CAT_FRAMES / cols) * (CH + gap);
} else {
  avatarPaths().forEach((d, c) => { if (d) body += `<path fill="${COLORS[ROLES[c]]}" d="${d}"/>`; });
  W = SW; H = SH;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><rect width="${W}" height="${H}" fill="#ECE6D8"/>${body}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(out);
