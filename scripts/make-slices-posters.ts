// Builds public/posters/slices-{light,dark}.svg: a vector still of the Slices
// stack, projected with the same camera as the WebGL hero so the poster -> live
// crossfade lines up. Run: node scripts/make-slices-posters.ts
import { writeFileSync, mkdirSync } from 'node:fs';
import { slicesOutlines } from '../src/anim/slices/shapes.ts';

type V3 = [number, number, number];
const W = 1020, H = 400;
const DIST = 0.5 / Math.tan((8 * Math.PI) / 180); // FOV 16, half-height 0.5
const px = (p: V3) => {
  const k = DIST / (DIST - p[2]);
  return [W / 2 + p[0] * k * (H / 2 / 0.5), H / 2 - p[1] * k * (H / 2 / 0.5)];
};
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
const path = (pts: V3[], close = false) =>
  pts.map((p, i) => { const [x, y] = px(p); return `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`; }).join('') + (close ? 'Z' : '');

const geo = slicesOutlines(20);

function svg(theme: 'light' | 'dark') {
  const night = theme === 'dark';
  const P = night ? '#7FE3D0' : '#2B3FA0';
  const WIN = night ? '#111826' : '#ECE6D8';
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="none" stroke-linecap="round" stroke-linejoin="round">`);
  out.push(`<title>A freehand stack of ultrasound slices forming a 3D volume</title>`);
  geo.fans.forEach((fan, i) => {
    const depth = i / (geo.fans.length - 1); // 0 far .. 1 near
    const o = (a: number) => f1(a * (0.55 + 0.45 * depth) * 100) + '%';
    out.push(`<g>`);
    if (night) out.push(`<path d="${path(fan.outline, true)}" stroke="${P}" stroke-opacity="${o(0.1)}" stroke-width="4"/>`);
    out.push(`<path d="${path(fan.outline, true)}" fill="${P}" fill-opacity="${night ? 0.045 : 0.022}" stroke="${P}" stroke-opacity="${o(night ? 0.7 : 0.6)}" stroke-width="0.9"/>`);
    out.push(`<path d="${fan.layers.slice(0, 4).map((l) => path(l)).join('')}" stroke="${P}" stroke-opacity="${o(0.55)}" stroke-width="1.5" stroke-dasharray="0.1 5.5"/>`);
    out.push(`<path d="${path(fan.vessel, true)}" fill="${WIN}" fill-opacity="0.8" stroke="${P}" stroke-opacity="${o(0.85)}" stroke-width="1.1"/>`);
    out.push(`</g>`);
  });
  // Faint probe glyph on the last slice's apex.
  const [x, y] = px(geo.probe);
  out.push(`<g stroke="${P}" stroke-opacity="0.45" stroke-width="1"><rect x="${f1(x - 9)}" y="${f1(y - 12)}" width="18" height="12" rx="2"/><path d="M${f1(x - 4)} ${f1(y - 12)}V${f1(y - 40)}h8V${f1(y - 12)}" /><path d="M${f1(x)} ${f1(y - 43)}v-6" stroke-dasharray="0.1 3"/></g>`);
  out.push(`</svg>`);
  return out.join('\n');
}

mkdirSync(new URL('../public/posters/', import.meta.url), { recursive: true });
for (const t of ['light', 'dark'] as const) {
  const s = svg(t);
  writeFileSync(new URL(`../public/posters/slices-${t}.svg`, import.meta.url), s);
  console.log(`slices-${t}.svg ${(s.length / 1024).toFixed(1)} KB`);
}
