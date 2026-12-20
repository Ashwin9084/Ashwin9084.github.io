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
