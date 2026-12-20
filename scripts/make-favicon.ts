// Builds public/favicon.svg: a crisp, simplified head of the rooftop cat (reads at 16-32 px).
// Run: node scripts/make-favicon.ts
import { writeFileSync } from 'node:fs';
import { catFaviconSvg } from '../src/anim/rooftop/cat.ts';

const svg = catFaviconSvg();
writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg);
console.log(`favicon.svg written (${svg.length} bytes)`);
