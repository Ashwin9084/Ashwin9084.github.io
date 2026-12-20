// Builds public/posters/rooftop-{light,dark}.svg by mounting the live SVG hero
// in jsdom with reduced motion (one still frame at STILL) and serialising it, so
// the poster -> live crossfade lines up exactly.
// Run: node scripts/make-rooftop-posters.ts   (optional --out=<dir>)
import { writeFileSync, mkdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountWith, TITLE } from '../src/anim/rooftop/hero.ts';
import { W, H, TOP } from '../src/anim/rooftop/scene.ts';

const args = process.argv.slice(2);
const outArg = args.find((a) => a.startsWith('--out='));
const outDir = outArg ? new URL(`file:///${outArg.slice(6).replace(/\\/g, '/').replace(/\/?$/, '/')}`) : new URL('../public/posters/', import.meta.url);
mkdirSync(outDir, { recursive: true });

const dom = new JSDOM('<!doctype html><div id="h"></div>');
const host = dom.window.document.getElementById('h') as unknown as HTMLElement;

for (const theme of ['light', 'dark'] as const) {
  const h = mountWith(host, { theme, reducedMotion: true, meadow: 'svg', detail: 'lite' }); // lite meadow keeps the poster small
  for (const e of host.querySelectorAll('[display="none"]')) e.remove(); // the other theme's parts
  const s = host.innerHTML
    .replace(/ data-[a-z]+(="[^"]*")?/g, '') // runtime hooks only
    .replace(/ aria-hidden="true" focusable="false"/, '')
    .replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H - TOP}" `)
    .replace(/(<svg[^>]*>)/, `$1\n<title>${TITLE}</title>`)
    .replace(/ id="rt\d+-/g, ' id="p-')
    .replace(/url\(#rt\d+-/g, 'url(#p-');
  h.dispose();
  writeFileSync(new URL(`rooftop-${theme}.svg`, outDir), s);
  console.log(`rooftop-${theme}.svg ${(s.length / 1024).toFixed(1)} KB`);
}
