// Builds public/og.png (1200x630): the light hero poster on the cream page colour, with the name set in Instrument Serif.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
const poster = readFileSync(new URL('../public/posters/slices-light.svg', import.meta.url));
const pw = 1020, ph = 400;
const img = await sharp(poster, { density: 144 }).resize(pw, ph).png().toBuffer();
const font = readFileSync(new URL('../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff', import.meta.url)).toString('base64');
const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><style>@font-face{font-family:IS;src:url(data:font/woff;base64,${font})}text{font-family:IS,serif;fill:#1A1A1A}</style><text x="90" y="585" font-size="64">Ashwin Nair</text></svg>`);
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#F5F1E8' } })
  .composite([{ input: img, left: 90, top: 70 }, { input: text, left: 0, top: 0 }])
  .png().toFile(new URL('../public/og.png', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
