// Dev helper: renders still frames of the rooftop hero to PNG for visual review.
// Run: node scripts/render-rooftop-frames.ts --out=<dir> [--purr] [t ...]   (themes: both)
// --purr: the cat mid-purr, with the page's "purrr~" bubble drawn in (approximating Hero.astro's CSS).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';
import { PURR_EVENT, mountWith } from '../src/anim/rooftop/hero.ts';

const args = process.argv.slice(2);
const out = (args.find((a) => a.startsWith('--out=')) ?? '--out=.').slice(6);
const lite = args.includes('--lite');
const purr = args.includes('--purr');
const times = args.filter((a) => !a.startsWith('--')).map(Number);
mkdirSync(out, { recursive: true });

const dom = new JSDOM('<!doctype html><div id="h"></div>');
const host = dom.window.document.getElementById('h') as unknown as HTMLElement;

for (const t of times.length ? times : [14.2]) {
  for (const theme of ['light', 'dark'] as const) {
    const h = mountWith(host, { theme, reducedMotion: true, still: t, detail: lite ? 'lite' : 'full', meadow: 'svg' });
    if (purr) dom.window.document.dispatchEvent(new dom.window.CustomEvent(PURR_EVENT, { detail: { ms: 60000 } }));
    let svg = host.innerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="2040" height="972" ');
    if (purr) {
      // bubble: centred at 52.5 % across, bottom at 53.6 % up (see .purr-bubble in Hero.astro)
      const cx = 0.525 * 1020, by = (1 - 0.536) * 486 - 86;
      svg = svg.replace(/<\/svg>$/, `<g font-family="system-ui, sans-serif" font-weight="600" font-size="14"><rect x="${cx - 33}" y="${by - 23}" width="66" height="23" rx="11.5" fill="#fffdf8" stroke="#28203c" stroke-opacity=".12"/><path d="M${cx - 5} ${by - 0.5}L${cx} ${by + 5}L${cx + 5} ${by - 0.5}Z" fill="#fffdf8"/><text x="${cx}" y="${by - 7}" text-anchor="middle" fill="#3a2a24">purrr~</text></g></svg>`);
    }
    h.dispose();
    const file = join(out, `rooftop-${theme}-${purr ? 'purr-' : ''}${String(t).replace('.', '_')}.png`);
    await sharp(Buffer.from(svg)).png().toFile(file);
    console.log(file);
  }
}
