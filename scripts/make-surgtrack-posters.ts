// Builds public/posters/surgtrack-{light,dark}.svg by mounting the live SVG icon
// in jsdom with reduced motion (one still frame at STILL) and serialising it, so
// the poster -> live crossfade lines up exactly.
// Run: node scripts/make-surgtrack-posters.ts   (optional --out=<dir>)
import { writeFileSync, mkdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mount, TITLE } from '../src/anim/icons/surgtrack.ts';

const args = process.argv.slice(2);
const outArg = args.find((a) => a.startsWith('--out='));
const outDir = outArg ? new URL(`file:///${outArg.slice(6).replace(/\\/g, '/').replace(/\/?$/, '/')}`) : new URL('../public/posters/', import.meta.url);
mkdirSync(outDir, { recursive: true });

const dom = new JSDOM('<!doctype html><div id="h"></div>');
const host = dom.window.document.getElementById('h') as unknown as HTMLElement;

for (const theme of ['light', 'dark'] as const) {
  const h = mount(host, { theme, reducedMotion: true });
  let s = host.innerHTML
    .replace(/ data-[a-z]+(="[^"]*")?/g, '') // runtime hooks only
    .replace(/ aria-hidden="true" focusable="false"/, '')
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" ')
    .replace(/(<svg[^>]*>)/, `$1\n<title>${TITLE}</title>`)
    .replace(/ id="st\d+-/g, ' id="p-')
    .replace(/url\(#st\d+-/g, 'url(#p-');
  h.dispose();
  writeFileSync(new URL(`surgtrack-${theme}.svg`, outDir), s);
  console.log(`surgtrack-${theme}.svg ${(s.length / 1024).toFixed(1)} KB`);
}
