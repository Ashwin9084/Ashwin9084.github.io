// One-off: crop the owner's About photos into 4:5 framings and strip ALL metadata (EXIF/GPS/XMP/ICC).
// Sources are the raw uploads (never committed); pass their folder as the first argument.
// Run: node scripts/make-about-photos.mjs <uploads-dir>
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('usage: node scripts/make-about-photos.mjs <uploads-dir>');
const out = (f) => fileURLToPath(new URL(`../src/assets/photos/${f}`, import.meta.url));

// [source, output, crop in auto-rotated pixels (4:5)]
const jobs = [
  ['133fa2f4-image.png', 'about-ukulele.jpg', { left: 0, top: 700, width: 1100, height: 1375 }],
  ['d6b82e3b-image.jpg', 'climbing.jpg', { left: 0, top: 330, width: 1290, height: 1612 }],
  ['719c1d4f-image.jpg', 'muay-thai.jpg', { left: 150, top: 300, width: 1200, height: 1500 }],
  ['9fc46bc1-image.jpg', 'music.jpg', { left: 0, top: 138, width: 1656, height: 2070 }],
  ['9da0fd97-image.jpg', 'sandboarding.jpg', { left: 0, top: 30, width: 1512, height: 1890 }],
  ['6aba186d-image.jpg', 'karting.jpg', { left: 0, top: 641, width: 1100, height: 1375 }],
  ['ad87754d-image.jpg', 'lookout.jpg', { left: 100, top: 391, width: 1300, height: 1625 }],
];
for (const [src, dst, crop] of jobs) {
  // rotate() applies EXIF orientation; no withMetadata(), so sharp writes no EXIF/GPS/XMP/ICC.
  const rotated = await sharp(join(dir, src)).rotate().toBuffer();
  await sharp(rotated).extract(crop)
    .resize({ width: 1280, height: 1600, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(out(dst));
  const m = await sharp(out(dst)).metadata();
  console.log(dst, `${m.width}x${m.height}`, 'exif:', !!m.exif, 'xmp:', !!m.xmp, 'icc:', !!m.icc, 'iptc:', !!m.iptc);
}
