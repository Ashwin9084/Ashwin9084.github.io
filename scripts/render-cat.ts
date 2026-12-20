// Dev helper: renders the vector rooftop cat large, in several poses (and both themes), for review.
// Run: node scripts/render-cat.ts <out.png>
import sharp from 'sharp';
import { JSDOM } from 'jsdom';
import { CAT_PALETTE, catMarkup, catPose, catPoseOf, catRig, type CatTheme } from '../src/anim/rooftop/cat.ts';

const out = process.argv[2] ?? 'cat.png';
const poses: [string, (p: ReturnType<typeof catPoseOf>) => void, boolean][] = [
  ['idle', (p) => { catPose(1, -2, false, p); p.lookX = 0; p.lookY = 0; }, false],
  ['look left', (p) => { catPose(1, -2, false, p); p.lookX = -1; p.lookY = 0; }, false],
  ['look right up', (p) => { catPose(1, -2, false, p); p.lookX = 1; p.lookY = -1; }, false],
  ['blink', (p) => { catPose(1, -0.6, false, p); p.eye = 0.1; }, false],
  ['ear flick', (p) => { catPose(1, -0.6, false, p); p.ear = -16; }, false],
  ['bat', (p) => catPose(1, -2, true, p), false],
  ['purr', (p) => catPose(1, -2, false, p), true],
];
const dom = new JSDOM('<!doctype html><body></body>');
const doc = dom.window.document;
let cells = '';
for (const theme of ['light', 'dark'] as CatTheme[]) {
  poses.forEach(([, fn, purr], i) => {
    const g = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = catMarkup();
    const rig = catRig(g);
    const p = catPoseOf(); fn(p); rig.set(p, purr); rig.night(theme === 'dark');
    const pal = CAT_PALETTE[theme];
    g.querySelectorAll('[data-f]').forEach((e) => e.setAttribute('fill', pal[e.getAttribute('data-f')!]));
    g.querySelectorAll('[data-s]').forEach((e) => e.setAttribute('stroke', pal[e.getAttribute('data-s')!]));
    const x = i * 90 + 45, y = theme === "light" ? 88 : 188;
    cells += `<rect x="${i * 90}" y="${y - 90}" width="90" height="100" fill="${theme === 'light' ? '#8fb6e6' : '#2a1d62'}"/><g transform="translate(${x} ${y})">${g.innerHTML}</g>`;
  });
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${630 * 4}" height="${200 * 4}" viewBox="0 0 630 200" fill="none" stroke-linecap="round" stroke-linejoin="round">${cells}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(out);
