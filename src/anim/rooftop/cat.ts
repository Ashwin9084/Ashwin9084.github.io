// The rooftop cat: an original, soft anime-style orange tabby drawn as vector
// shapes (cel shading: one shadow tone, one highlight; a thin dark-brown line).
// It sits side-on on the ledge facing the sky (left), three-quarter face.
//
// Pure: `catMarkup()` builds the SVG group once; `catPose()` gives continuous
// joint values for time t (deterministic); the hero sets a handful of transforms
// per frame. Parts carry data-f / data-s colour roles from CAT_PALETTE, so the
// hero recolours them per theme (night: cooler tones and a pale rim light).
//
// Local frame: x to the right, y down, the ledge at y = 0, cat facing -x.

export type CatTheme = 'light' | 'dark';

export const CAT_PALETTE: Record<CatTheme, Record<string, string>> = {
  light: {
    catFur: '#f0a04b', catShade: '#d27a32', catHi: '#ffd29a', catCream: '#fff4e2', catCreamSh: '#ecd3b4',
    catLine: '#5b3421', catStripe: '#b8601f', catPink: '#f59aa0', catEye: '#2a1b17', catIris: '#7a9a3c', catGlint: '#ffffff', catRim: '#ffffff',
  },
  dark: {
    catFur: '#d9894a', catShade: '#a8603a', catHi: '#f3bb86', catCream: '#efe3d6', catCreamSh: '#c8b6b2',
    catLine: '#3a2230', catStripe: '#93502c', catPink: '#e48c9a', catEye: '#1c1420', catIris: '#9cc06a', catGlint: '#ffffff', catRim: '#bcd0ff',
  },
};

/** Pivots (local units). */
export const PIV = {
  tail: [21, -4] as const,
  head: [-6, -33] as const,
  ear: [-17, -58] as const,
  paw: [-10, -17] as const,
  eyeNear: [-17, -48] as const,
  eyeFar: [-4.5, -48.5] as const,
};

const L = 'data-s="catLine" stroke-width="1.1"';

/** The cat as one SVG group (place it with translate(x y) scale(k)). */
export function catMarkup(): string {
  const [tx, ty] = PIV.tail, [hx, hy] = PIV.head, [ex, ey] = PIV.ear, [px, py] = PIV.paw;
  const eye = (k: number, far: boolean) => {
    const sx = far ? 0.78 : 1;
    return `<g transform="translate(${k === 0 ? PIV.eyeNear.join(' ') : PIV.eyeFar.join(' ')}) scale(${sx} 1)"><g data-r="eye${k}">` +
      `<ellipse data-f="catEye" rx="3.5" ry="4.6"/>` +
      `<ellipse data-f="catIris" fill-opacity=".85" cy="1.4" rx="2.6" ry="2.7"/>` +
      `<g data-r="pupil${k}"><ellipse data-f="catEye" rx="1.3" ry="2.6"/>` +
      `<circle data-f="catGlint" cx="-1.4" cy="-2" r="1.35"/><circle data-f="catGlint" fill-opacity=".85" cx="1.3" cy="1.6" r=".6"/></g>` +
      `</g></g>`;
  };
  const tailPath = 'M0 0C9 -1 16 -9 15 -19C14.5 -26 18 -32 23 -33';
  const curlPath = 'M0 0C-4 6 -18 6 -30 5C-35 4.6 -37 2.5 -36 0';
  return `<g data-r="catBody">
<g data-r="catTail" transform="translate(${tx} ${ty})">
<path data-r="tailIdle" data-s="catLine" stroke-width="7.4" d="${tailPath}"/>
<path data-r="tailIdleF" data-s="catFur" stroke-width="5.2" d="${tailPath}"/>
<path data-r="tailIdleS" data-s="catStripe" stroke-width="5.2" stroke-dasharray="2.2 5.5" stroke-dashoffset="-4" d="${tailPath}"/>
<path data-r="tailCurl" data-s="catLine" stroke-width="7.4" d="${curlPath}" display="none"/>
<path data-r="tailCurlF" data-s="catFur" stroke-width="5.2" d="${curlPath}" display="none"/>
<path data-r="tailCurlS" data-s="catStripe" stroke-width="5.2" stroke-dasharray="2.2 5.5" stroke-dashoffset="-4" d="${curlPath}" display="none"/>
</g>
<path data-f="catShade" ${L} d="M-6 0V-14"/>
<path data-f="catFur" ${L} d="M-14 0C-16.5 -10 -15.5 -22 -10.5 -30C-6 -37 3 -39 9.5 -34.5C19 -28.5 26 -17 26 -7C26 -2.5 24 0 19.5 0Z"/>
<path data-f="catShade" d="M19.5 -0.6C24 -2 25.6 -8 24.8 -14C23 -9 19 -4.5 10 -0.6Z"/>
<path data-f="catShade" fill-opacity=".55" d="M3 -1C10 -6 18 -7 22 -3C20 -0.8 12 -0.6 3 -1Z"/>
<path data-f="catHi" fill-opacity=".8" d="M-1 -36C5 -37 11 -34 15 -30C10 -32.5 5 -34 -1 -36Z"/>
<path data-s="catStripe" stroke-width="2.4" d="M7.5 -33C9 -30 9.5 -27.5 9 -25M13.5 -29.5C15 -27 15.5 -24 15 -21.5M19 -23.5C20.2 -21 20.4 -18.5 19.8 -16"/>
<path data-f="catCream" d="M-14 -0.5C-16.3 -10 -15 -21 -10 -29.5C-6.5 -24 -6 -13 -7.5 -0.5Z"/>
<path data-s="catCreamSh" stroke-width="1" d="M-12.5 -20q1.5 1.2 3 0M-13 -14q1.5 1.2 3 0"/>
<ellipse data-f="catCream" ${L} cx="-3.5" cy="-1.6" rx="3.6" ry="2"/>
<g data-r="catPaw" transform="translate(${px} ${py})">
<path data-f="catCream" d="M-4.2 0C-5 5 -5 10 -4.6 13.6C-5.2 15.6 -3.6 17.3 -0.8 17.3C2.2 17.3 3.6 15.8 3 13.6C3.4 9.6 3.6 4.6 3 0Z"/>
<path data-s="catLine" stroke-width="1.1" d="M-4.2 1C-5 5 -5 10 -4.6 13.6C-5.2 15.6 -3.6 17.3 -0.8 17.3C2.2 17.3 3.6 15.8 3 13.6C3.4 9.6 3.6 4.6 3 1"/>
<path data-s="catCreamSh" stroke-width=".8" d="M-2 15.4v1.4M0.4 15.4v1.4"/>
<path data-f="catPink" fill-opacity=".8" data-r="beans" d="M-3.6 16.6a1 .8 0 1 0 2 0a1 .8 0 1 0 -2 0M0.4 16.6a1 .8 0 1 0 2 0a1 .8 0 1 0 -2 0"/>
</g>
<g data-r="catHead" transform="translate(${hx} ${hy})"><g transform="translate(${-hx} ${-hy})">
<path data-f="catShade" ${L} d="M-2.5 -57.5C-1 -62 0.5 -67 3 -68.5C5 -69.2 6 -66 6.6 -61C7 -57.5 6.8 -54.5 6 -52Z"/>
<path data-f="catPink" fill-opacity=".6" d="M0 -57.5C1 -61 2 -64.5 3.4 -65.2C4.6 -65.4 5 -60 4.8 -55Z"/>
<path data-f="catFur" ${L} d="M-25.5 -46C-25.5 -56 -18.5 -62.5 -10 -62.5C-0.5 -62.5 5.5 -56 5.5 -47C5.5 -41 2.5 -36.5 -2 -34.5L-5 -32.8L-8 -34.4L-11 -32.4L-14.2 -34.2L-17.5 -32.6L-20 -34.6C-23.6 -36.5 -25.5 -41 -25.5 -46Z"/>
<path data-f="catHi" fill-opacity=".75" d="M-21 -55C-17 -60.5 -9 -61.5 -4 -59C-10 -59.6 -16 -58.4 -21 -55Z"/>
<path data-f="catShade" fill-opacity=".5" d="M5.3 -46C5 -40.5 2 -36.5 -2 -34.5L-5 -32.8L-6 -34.5C-1 -37 3.5 -41 5.3 -46Z"/>
<path data-s="catStripe" stroke-width="1.9" d="M-13.5 -61.8L-12.6 -56.5M-9.8 -62.4V-56.8M-6 -61.8L-6.8 -56.5"/>
<g data-r="catEar" transform="translate(${ex} ${ey})"><g transform="translate(${-ex} ${-ey})">
<path data-f="catFur" ${L} d="M-24 -54C-24.4 -59 -24.2 -65 -22.8 -69C-22 -71 -20.4 -70.8 -19 -69.4C-16.6 -67 -13.6 -63.4 -11.5 -60.4Z"/>
<path data-f="catPink" d="M-21.8 -57.4C-22 -61 -21.8 -64.6 -21 -66.6C-20.6 -67.4 -19.8 -67.2 -19 -66.2C-17.6 -64.4 -16 -62.4 -14.8 -60.6Z"/>
</g></g>
<ellipse data-f="catCream" cx="-12" cy="-40.8" rx="7" ry="4.2"/>
<g data-r="catEyes">${eye(0, false)}${eye(1, true)}</g>
<path data-r="catHappy" data-s="catEye" stroke-width="1.6" display="none" d="M-20.6 -47q3.6 -4 7.2 0M-7.4 -47.5q2.9 -3.4 5.8 0"/>
<ellipse data-r="blush0" data-f="catPink" fill-opacity=".45" cx="-21.5" cy="-42" rx="2.6" ry="1.4"/>
<ellipse data-r="blush1" data-f="catPink" fill-opacity=".45" cx="-1.6" cy="-42.4" rx="2" ry="1.3"/>
<path data-f="catPink" data-s="catLine" stroke-width=".6" d="M-13.6 -43.7h2.6l-1.3 1.6Z"/>
<path data-s="catLine" stroke-width=".9" d="M-12.3 -42.1v1M-15 -40.4q1.35 1.6 2.7 0q1.35 1.6 2.7 0"/>
<path data-s="catLine" stroke-opacity=".55" stroke-width=".6" d="M-21 -42.5L-33 -45M-21 -41L-33 -41M-20.6 -39.6L-31.5 -37.2M-1 -42L8.5 -44M-1 -40.6L8.5 -40.2"/>
<path data-r="catRim" data-s="catRim" stroke-opacity=".7" stroke-width="1.1" display="none" d="M-23.6 -53C-19 -61 -6 -64 2 -57.5"/>
</g></g>
<path data-r="catRimB" data-s="catRim" stroke-opacity=".55" stroke-width="1.1" display="none" d="M2 -37.4C12 -36 22 -26 25.4 -14"/>
</g>`;
}

/** Joint values for one moment (all continuous; degrees; eye scale 0..1). */
export interface CatPose { tail: number; head: number; pupilX: number; pupilY: number; eye: number; ear: number; paw: number }
export const catPoseOf = (): CatPose => ({ tail: 0, head: 0, pupilX: 0, pupilY: 0, eye: 1, ear: 0, paw: 0 });

const frac = (x: number) => x - Math.floor(x);
const bump = (x: number, w: number) => (x < w ? Math.sin((Math.PI * x) / w) : 0); // 0 -> 1 -> 0 over [0, w]

/**
 * Idle motion for time t. `look` says where the satellite is relative to the cat's head
 * (-1 ahead/left, 0 overhead, 1 behind; -2 when there is none); `bat` is set by the scene
 * while a drifting leaf passes the paw.
 */
export function catPose(t: number, look: number, bat: boolean, out: CatPose): CatPose {
  out.tail = 9 * Math.sin((Math.PI * 2 * t) / 3.1 + 0.8 * Math.sin((Math.PI * 2 * t) / 7.3));
  const seen = look > -1.5;
  const l = seen ? Math.max(-1, Math.min(1, look)) : -1;
  // head lifts toward the satellite (most when it is overhead), eyes follow it
  out.head = seen ? 9 + 10 * (1 - Math.abs(l)) : 2 * Math.sin(t * 0.7);
  out.pupilX = seen ? 0.9 * l : -0.4;
  out.pupilY = seen ? -1 : 0;
  // blinks: a quick close every few seconds
  const b = Math.max(bump(frac(t / 4.1) * 4.1, 0.22), bump(frac((t + 2.3) / 11) * 11, 0.22));
  out.eye = bat ? 1 : 1 - 0.9 * b;
  out.ear = -16 * bump(frac((t + 0.7) / 6.3) * 6.3, 0.35);
  out.paw = bat ? 72 : 0;
  return out;
}

/** A crisp, simplified head for the favicon (viewBox 0 0 32 32). */
export function catFaviconSvg(): string {
  const c = CAT_PALETTE.light;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
    `<path fill="${c.catFur}" stroke="${c.catLine}" stroke-width="1.4" stroke-linejoin="round" d="M4.5 14.5L5.5 2.5L12.5 9.5Q16 8.6 19.5 9.5L26.5 2.5L27.5 14.5Q29.5 22 24 26.5Q20.5 29.4 16 29.4Q11.5 29.4 8 26.5Q2.5 22 4.5 14.5Z"/>` +
    `<path fill="${c.catPink}" d="M7.2 11.5L7.8 6.3L11 9.6ZM24.8 11.5L24.2 6.3L21 9.6Z"/>` +
    `<ellipse fill="${c.catCream}" cx="16" cy="23" rx="6" ry="4"/>` +
    `<ellipse fill="${c.catEye}" cx="10.6" cy="17.2" rx="2.6" ry="3.3"/><ellipse fill="${c.catEye}" cx="21.4" cy="17.2" rx="2.6" ry="3.3"/>` +
    `<circle fill="#fff" cx="9.6" cy="15.9" r="1.1"/><circle fill="#fff" cx="20.4" cy="15.9" r="1.1"/>` +
    `<path fill="${c.catPink}" d="M14.6 20.6h2.8L16 22.2Z"/>` +
    `<path fill="none" stroke="${c.catStripe}" stroke-width="1.4" stroke-linecap="round" d="M13.5 11v2.6M16 10.4v2.8M18.5 11v2.6"/>` +
    `</svg>\n`;
}

/** Finds the cat's moving parts once; `set()` writes a pose (only attributes, no allocation). */
export function catRig(root: ParentNode) {
  const q = (r: string) => {
    const e = root.querySelector(`[data-r="${r}"]`);
    if (!e) throw new Error(`cat: missing ${r}`);
    return e;
  };
  const tail = q('catTail'), head = q('catHead'), ear = q('catEar'), paw = q('catPaw'), body = q('catBody');
  const eyes = [q('eye0'), q('eye1')], pupils = [q('pupil0'), q('pupil1')];
  const eyesG = q('catEyes'), happy = q('catHappy');
  const idle = [q('tailIdle'), q('tailIdleF'), q('tailIdleS')], curl = [q('tailCurl'), q('tailCurlF'), q('tailCurlS')];
  const rims = [q('catRim'), q('catRimB')];
  const r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100;
  let purrNow: boolean | null = null;
  return {
    set(p: CatPose, purring: boolean) {
      if (purrNow !== purring) {
        purrNow = purring;
        for (const e of idle) e.setAttribute('display', purring ? 'none' : 'inline');
        for (const e of curl) e.setAttribute('display', purring ? 'inline' : 'none');
        eyesG.setAttribute('display', purring ? 'none' : 'inline');
        happy.setAttribute('display', purring ? 'inline' : 'none');
        // a slight, content squish
        body.setAttribute('transform', purring ? 'scale(1.035 .965)' : 'scale(1)');
      }
      tail.setAttribute('transform', `translate(${PIV.tail[0]} ${PIV.tail[1]}) rotate(${r1(purring ? 0 : p.tail)})`);
      head.setAttribute('transform', `translate(${PIV.head[0]} ${PIV.head[1]}) rotate(${r1(purring ? 4 : p.head)})`);
      ear.setAttribute('transform', `translate(${PIV.ear[0]} ${PIV.ear[1]}) rotate(${r1(p.ear)})`);
      paw.setAttribute('transform', `translate(${PIV.paw[0]} ${PIV.paw[1]}) rotate(${r1(purring ? 0 : p.paw)})`);
      for (let k = 0; k < 2; k++) {
        eyes[k].setAttribute('transform', `scale(1 ${r2(p.eye)})`);
        pupils[k].setAttribute('transform', `translate(${r2(p.pupilX)} ${r2(p.pupilY)})`);
      }
    },
    /** Night shows a cool rim light along the head and back. */
    night(on: boolean) { for (const e of rims) e.setAttribute('display', on ? 'inline' : 'none'); },
  };
}
