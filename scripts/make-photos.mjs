// One-off: crop the owner's photos (1450x2576 originals) into the framings the site uses.
// Astro's <Image> then resizes/optimises them at build (it can position a crop but not zoom into one).
// Run: node scripts/make-photos.mjs
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const p = (f) => fileURLToPath(new URL(`../src/assets/photos/${f}`, import.meta.url));

// Avatar: a face square from gold-medal-1 (face centre at about 52% x, 47% y of the full photo).
await sharp(p('gold-medal-1.jpg'))
  .extract({ left: 645, top: 1085, width: 230, height: 230 })
  .resize(288, 288)
  .jpeg({ quality: 88 })
  .toFile(p('avatar.jpg'));

// About: a 4:5 portrait of the medal moment from gold-medal-2 (person, medal and stole, less sky).
await sharp(p('gold-medal-2.jpg'))
  .extract({ left: 260, top: 1000, width: 1000, height: 1250 })
  .jpeg({ quality: 88 })
  .toFile(p('medal-portrait.jpg'));

console.log('avatar.jpg and medal-portrait.jpg written');
