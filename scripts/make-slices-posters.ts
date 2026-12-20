// Builds public/posters/slices-{light,dark}.svg: a vector still of the first hero
// shape (the cheetah), drawn as the same point cloud and projected with the same
// camera as the WebGL hero so the poster -> live crossfade lines up.
// Run: node scripts/make-slices-posters.ts
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildShape } from '../src/anim/slices/shapes.ts';
import { ORDER } from '../src/anim/slices/timeline.ts';

type V3 = [number, number, number];
const W = 1020, H = 400;
const DIST = 0.5 / Math.tan((8 * Math.PI) / 180); // FOV 16, half-height 0.5
const px = (p: V3) => {
  const k = DIST / (DIST - p[2]);
  return [W / 2 + p[0] * k * (H / 2 / 0.5), H / 2 - p[1] * k * (H / 2 / 0.5)];
};
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

const N = 3600;
const shape = buildShape(ORDER[0], N, 1);

// Same palette as hero.ts.
const PALETTE = {
  light: { p: '#2B3FA0', s: '#B8B0A0', w: 2.0, o: 0.82 },
  dark: { p: '#7FE3D0', s: '#2A3550', w: 2.6, o: 0.66 },
};

function svg(theme: 'light' | 'dark') {
  const c = PALETTE[theme];
  const prim: string[] = [], sec: string[] = [];
  for (let i = 0; i < N; i++) {
    const [x, y] = px([shape.pos[3 * i], shape.pos[3 * i + 1], shape.pos[3 * i + 2]]);
    (shape.tone[i] > 0.5 ? sec : prim).push(`M${f1(x)} ${f1(y)}h0`);
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="none" stroke-linecap="round">`,
    `<title>A point-cloud cheetah in a flying gallop over a simulation floor grid</title>`,
    `<path d="${sec.join('')}" stroke="${c.s}" stroke-opacity="${c.o}" stroke-width="${c.w * 0.85}"/>`,
    `<path d="${prim.join('')}" stroke="${c.p}" stroke-opacity="${c.o}" stroke-width="${c.w}"/>`,
    `</svg>`,
  ].join('\n');
}

mkdirSync(new URL('../public/posters/', import.meta.url), { recursive: true });
for (const t of ['light', 'dark'] as const) {
  const s = svg(t);
  writeFileSync(new URL(`../public/posters/slices-${t}.svg`, import.meta.url), s);
  console.log(`slices-${t}.svg ${(s.length / 1024).toFixed(1)} KB`);
}
