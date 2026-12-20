// Builds public/favicon.svg: the head of Ashwin's pixel-art avatar (reads at 16-32 px).
// Run: node scripts/make-favicon.ts
import { writeFileSync } from 'node:fs';
import { avatarPaths, COLORS, ROLES } from './avatar/sprite.ts';

// Head + shoulders crop of the 30x40 sprite, square.
const [x, y, s] = [3, -1, 24];
let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${s} ${s}" shape-rendering="crispEdges">`;
avatarPaths().forEach((d, i) => { if (i && d) svg += `<path fill="${COLORS[ROLES[i]]}" d="${d}"/>`; });
svg += '</svg>';
writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg);
console.log(`favicon.svg written (${svg.length} bytes)`);
