// Dev helper: renders the pixel avatar to PNG at an integer scale for review.
// Run: node scripts/render-avatar.ts <out.png> [scale]
import sharp from 'sharp';
import { spriteSvg, buildFrame, framePaths, COLORS, ROLES, SW, SH, poseOf } from '../src/anim/avatar/sprite.ts';

const out = process.argv[2] ?? 'avatar.png';
const k = Number(process.argv[3] ?? 8);
// a row of poses: still with stool, then a few idle frames without
const only = process.argv[4] === 'one';
const poses = (only ? [process.argv[5] ? Number(process.argv[5]) : 0] : [0, 1, 2, 48, 8, 61, 25]).map((i, n) => ({ g: buildFrame(n === 0 && !only ? { ...poseOf(0), stool: true } : poseOf(i, false, true)), x: n * (SW + 4) }));
let body = '';
for (const { g, x } of poses) framePaths(g).forEach((d, i) => { if (d) body += `<path transform="translate(${x} 0)" fill="${COLORS[ROLES[i]]}" d="${d}"/>`; });
const W = poses.length * (SW + 4);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${SH * k}" viewBox="0 0 ${W} ${SH}" shape-rendering="crispEdges"><rect width="${W}" height="${SH}" fill="#ECE6D8"/>${body}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(out, spriteSvg().length);
