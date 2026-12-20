// Dev helper: renders the pixel sprites to PNG at an integer scale for review.
// Run: node scripts/render-sprites.ts cat <out.png> [scale]     (all cat frames incl. purr, 12 per row)
import sharp from 'sharp';
import { CAT_COLORS, CAT_ROLES, CH, CW, catFrames } from '../src/anim/rooftop/cat.ts';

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
  throw new Error(`unknown sprite "${which}" (only "cat")`);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><rect width="${W}" height="${H}" fill="#ECE6D8"/>${body}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(out);
