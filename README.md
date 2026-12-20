# Ashwin Nair: portfolio site

Source for **https://ashwin9084.github.io**, a static portfolio: projects (each with a small
animated icon), papers with copyable BibTeX, a lab of from-scratch learning projects, and an
About page. Built with [Astro](https://astro.build). The home hero ("night shift on the roof") and
the SurgTrack icon are plain SVG and animate everywhere; the other animations (including the
Slices header on the Projects page) use three.js. All load lazily, with a still poster image
shown first (and kept for reduced motion; the three.js ones also keep it on narrow screens or
without WebGL).

## Run it locally

Needs Node 22.12 or newer.

```sh
npm i            # install
npm run dev      # dev server at http://localhost:4321 (also serves /dev/icons/, an icon test page)
npm test         # unit tests (vitest)
npm run check    # production build + checks on dist/ (pages exist, posters have alt text,
                 # no private repo links or unexpected contact details, no dev pages)
```

## Editing content

All text lives in typed data files; pages are built from them.

| What | File |
| --- | --- |
| Name, tagline, public emails, profile links (Scholar, LinkedIn) | `src/data/site.ts` |
| Projects (text, results, links, credits, chapters) | `src/data/projects.ts` |
| Papers (authors, venue, BibTeX) | `src/data/papers.ts` |
| Lab cards | `src/data/lab.ts` |
| Experience timeline | `src/data/experience.ts` |
| Bio, photos, interests | `src/pages/about.astro` |

Only link **public** repositories. `npm run check` fails the build if a known private repo URL
appears anywhere in the output.

## Placeholders still to fill

Unfinished items show on the site as visible `[[TODO: ...]]` markers (or `TODO_...` values,
which render as plain text, not links). List them with:

```sh
grep -rn "TODO" src
```

These include the Scholar and LinkedIn URLs (`src/data/site.ts`), the CV PDF, the About bio,
some dates and a collaborator list.

### Adding your photos

About shows real photos for the portrait, climbing, Muay Thai & lifting, music and the
outdoors strip; **Art** (tattoos and drawing) and **Swimming** still use drawings from
`public/placeholder/<name>.svg`. To add one, crop it to 4:5 into `src/assets/photos/` with
metadata stripped (add a line to `scripts/make-about-photos.mjs`, which reads the raw photos
from a folder you pass it and never copies them into the repo), import it at the top of
`src/pages/about.astro` and move its entry from `soon` to `interests`. The avatar and medal
portrait come from `photo-sources/` via `node scripts/make-photos.mjs`. The beach clip lives in
`public/media/` (H.264 MP4 + WebM + poster, muted, no metadata); it plays only on screen and
never on its own under reduced motion.

### Animation posters

If you change an icon or a hero animation, regenerate its posters:

```sh
node scripts/make-icon-posters.ts [id ...]   # WebGL project icons
node scripts/make-surgtrack-posters.ts       # SurgTrack stick-figure icon
node scripts/make-rooftop-posters.ts         # home hero (night shift on the roof)
node scripts/make-slices-posters.ts          # Slices header on the Projects page
node scripts/render-rooftop-frames.ts --out=<dir> 9.6 14.2   # PNG frames of the home hero at given times, to review
node scripts/render-sprites.ts cat|avatar <out.png> [scale]  # the pixel cat's frames / every avatar pose, to review
```

(These run TypeScript directly, which needs Node 22.18+; on older 22.x add `--experimental-strip-types`.)

### Hero and avatar

The home hero is SVG (`src/anim/rooftop/`) with its meadow strip drawn on a canvas layer on top
(`meadow.ts`; the posters use the same geometry as SVG paths). The tabby cat on the ledge is
pixel data in `src/anim/rooftop/cat.ts`; the avatar next to "Hi, I'm Ashwin" is in
`src/anim/avatar/sprite.ts` (`PixelAvatar.astro` renders it; `src/scripts/avatar-look.ts` turns
him toward the cursor and makes him blink). Both use `src/anim/pixel/grid.ts`. Clicking the cat
(`src/scripts/cat-purr.ts`) shows a "purrr~" bubble and plays a synthesised purr
(`src/anim/rooftop/purr.ts`, Web Audio, created only on that click). Posters may be up to 100 KB.
The site opens in light mode; the toggle choice is kept in `localStorage.theme`.

## Deploying

`.github/workflows/deploy.yml` runs on every push to `main` (or by hand from the Actions tab):
it installs, runs the unit tests and `npm run check`, and only if both pass publishes `dist/`
to GitHub Pages.

One-time setup (by the owner):

1. Create a public GitHub repository named **`Ashwin9084.github.io`**.
2. The work lives on branch `build`; `main` is only an empty initial commit. Fast-forward `main` to it, add the remote, and push `main`:
   ```sh
   git checkout main && git merge --ff-only build
   git remote add origin https://github.com/Ashwin9084/Ashwin9084.github.io.git
   git push -u origin main
   ```
   (Alternatively, without touching local `main`: `git remote add origin ...` then `git push -u origin build:main`.)
3. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The first workflow run then publishes the site at https://ashwin9084.github.io.
