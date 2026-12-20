// Builds public/favicon.svg: the rooftop cat (resting idle frame) as the tab icon.
// Run: node scripts/make-favicon.ts
import { writeFileSync } from 'node:fs';
import { CAT_COLORS, CAT_ROLES, CH, CW, catFrameIndex, catFrames } from '../src/anim/rooftop/cat.ts';

const frame = catFrames()[catFrameIndex({ tail: 2, head: 0, blink: false, ear: false, bat: false })];
const S = Math.max(CW, CH); // square canvas, cat centred
const dx = (S - CW) / 2, dy = (S - CH) / 2;
let body = '';
frame.forEach((d, c) => { if (d) body += `<path fill="${CAT_COLORS[CAT_ROLES[c]]}" d="${d}"/>`; });
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" shape-rendering="crispEdges"><g transform="translate(${dx} ${dy})">${body}</g></svg>\n`;
writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg);
console.log(`favicon.svg written (${svg.length} bytes)`);
