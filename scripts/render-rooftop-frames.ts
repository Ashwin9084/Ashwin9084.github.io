// Dev helper: renders still frames of the rooftop hero to PNG for visual review.
// Run: node scripts/render-rooftop-frames.ts --out=<dir> [t ...]   (themes: both)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';
import { mountWith } from '../src/anim/rooftop/hero.ts';

const args = process.argv.slice(2);
const out = (args.find((a) => a.startsWith('--out=')) ?? '--out=.').slice(6);
const lite = args.includes('--lite');
const times = args.filter((a) => !a.startsWith('--')).map(Number);
mkdirSync(out, { recursive: true });

const dom = new JSDOM('<!doctype html><div id="h"></div>');
const host = dom.window.document.getElementById('h') as unknown as HTMLElement;

for (const t of times.length ? times : [14.2]) {
  for (const theme of ['light', 'dark'] as const) {
    const h = mountWith(host, { theme, reducedMotion: true, still: t, detail: lite ? 'lite' : 'full', meadow: 'svg' });
    const svg = host.innerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="2040" height="972" ');
    h.dispose();
    const file = join(out, `rooftop-${theme}-${String(t).replace('.', '_')}.png`);
    await sharp(Buffer.from(svg)).png().toFile(file);
    console.log(file);
  }
}
