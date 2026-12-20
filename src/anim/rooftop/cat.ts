// The rooftop cat: an original, soft and round "kawaii sticker" black cat in a cap,
// drawn as vector shapes (clean dark-brown outline, one shade, one highlight).
// It sits facing the viewer on the ledge: big round head, large shiny eyes,
// a tiny nose and "w" mouth, a round body and a fluffy tail curling up beside it.
//
// Pure: `catMarkup()` builds the SVG group once; `catPose()` gives continuous
// joint values for time t (deterministic); the hero sets a handful of transforms
// per frame and may override the gaze (`lookX`, `lookY`) with the mouse pointer.
// Parts carry data-f / data-s colour roles from CAT_PALETTE, so the hero
// recolours them per theme (night: cooler tones and a pale rim light).
//
// Local frame: x to the right, y down, the ledge at y = 0, head centre (0, -42).

export type CatTheme = 'light' | 'dark';

export const CAT_PALETTE: Record<CatTheme, Record<string, string>> = {
  // A black cat: near-black fur, a cool grey outline that doubles as a sheen, bright
  // green-gold eyes (catWhite is the iris disc, catEye the pupil) and pink accents.
  light: {
    catFur: '#1f1e25', catShade: '#0f0e13', catHi: '#7d7b8e', catCream: '#2d2c35', catCreamSh: '#5a5868',
    catLine: '#5b5a6e', catStripe: '#16151b', catPink: '#f59aaa', catEye: '#120f16', catIris: '#fff09a',
    catWhite: '#c9dc4a', catGlint: '#ffffff', catRim: '#c8cde0', catSmile: '#a9a7ba',
    catCap: '#e0473b', catCapSh: '#a8302b', catCapHi: '#ff8a70', catCapLine: '#5a1f1f',
  },
  dark: {
    catFur: '#1b1a20', catShade: '#0c0b10', catHi: '#7f86a8', catCream: '#2a2933', catCreamSh: '#5d6080',
    catLine: '#6d7194', catStripe: '#131218', catPink: '#e98ea0', catEye: '#0e0c13', catIris: '#fff4a8',
    catWhite: '#d3e65a', catGlint: '#ffffff', catRim: '#bcd0ff', catSmile: '#b2b7d6',
    catCap: '#d8463e', catCapSh: '#9c2d2e', catCapHi: '#ff8f7a', catCapLine: '#3a1420',
  },
};

/** Pivots (local units). */
export const PIV = {
  tail: [14, -4] as const,
  head: [0, -26] as const,
  ear: [-13, -57] as const,
  paw: [6.5, -2] as const,
  eyeL: [-8.6, -41] as const,
  eyeR: [8.6, -41] as const,
};

/** How far the gaze moves things (local units at lookX/lookY = ±1). */
export const GAZE = { pupilX: 1.35, pupilY: 1.15, faceX: 2.2, faceY: 1.4, headX: 1.2, headY: 0.8, tilt: 6 };

const L = 'data-s="catLine" stroke-width="1.15"';

/** The cat as one SVG group (place it with translate(x y) scale(k)). */
export function catMarkup(): string {
  const [tx, ty] = PIV.tail, [ex, ey] = PIV.ear;
  const eye = (k: number) => {
    const [x, y] = k === 0 ? PIV.eyeL : PIV.eyeR;
    return `<g transform="translate(${x} ${y})"><g data-r="eye${k}">` +
      `<ellipse data-f="catWhite" ${L} rx="5.3" ry="5.9"/>` +
      `<g data-r="pupil${k}"><ellipse data-f="catEye" rx="3.9" ry="4.6"/>` +
      `<ellipse data-f="catIris" fill-opacity=".75" cy="1.9" rx="2.7" ry="2.2"/>` +
      `<circle data-f="catGlint" cx="-1.3" cy="-1.8" r="1.55"/><circle data-f="catGlint" fill-opacity=".9" cx="1.4" cy="1.5" r=".7"/></g>` +
      `</g></g>`;
  };
  const tailPath = 'M0 0C8 1 14 -4 14 -12C14 -18 11.5 -21.5 8 -22.5';
  const curlPath = 'M0 0C6 1 9.5 -3 8.6 -9C8 -13 4.6 -15.4 1.4 -14.4';
  const tail = (r: string, p: string, hide: boolean) => {
    const d = hide ? ' display="none"' : '';
    return `<path data-r="${r}" data-s="catLine" stroke-width="7.6" d="${p}"${d}/>` +
      `<path data-r="${r}F" data-s="catFur" stroke-width="5.4" d="${p}"${d}/>` +
      `<path data-r="${r}S" data-s="catStripe" stroke-width="5.4" stroke-linecap="butt" stroke-dasharray="1.7 4.2" stroke-dashoffset="-4" d="${p}"${d}/>`;
  };
  return `<g data-r="catBody">
<g data-r="catTail" transform="translate(${tx} ${ty})">${tail('tailIdle', tailPath, false)}${tail('tailCurl', curlPath, true)}</g>
<g data-r="catTorso">
<path data-f="catFur" ${L} d="M-16 0C-19.5 -9 -17.5 -22 -9 -27.5L9 -27.5C17.5 -22 19.5 -9 16 0Z"/>
<path data-f="catShade" fill-opacity=".6" d="M16 -0.6C18.6 -8 17.8 -17 13 -23C14.6 -15 13.6 -7 10 -0.6Z"/>
<ellipse data-f="catCream" cx="0" cy="-11.5" rx="8.6" ry="10.5"/>
<path data-s="catCreamSh" stroke-width=".9" d="M-3 -15q1.5 1.1 3 0M0 -10q1.5 1.1 3 0"/>
<path data-s="catStripe" stroke-width="1.9" d="M-16.4 -17q3 .6 4.4 2.6M-17 -10q3 .5 4.4 2.4M16.4 -17q-3 .6 -4.4 2.6M17 -10q-3 .5 -4.4 2.4"/>
<ellipse data-f="catShade" fill-opacity=".45" cx="0" cy="-26" rx="11" ry="2.4"/>
<ellipse data-f="catCream" ${L} cx="-6.5" cy="-2" rx="5" ry="3.3"/>
<path data-s="catCreamSh" stroke-width=".8" d="M-7.6 -1.2v1.2M-5.4 -1.2v1.2"/>
<g data-r="catPaw"><ellipse data-f="catCream" ${L} cx="6.5" cy="-2" rx="5" ry="3.3"/>
<path data-s="catCreamSh" stroke-width=".8" d="M5.4 -1.2v1.2M7.6 -1.2v1.2"/>
<path data-f="catPink" fill-opacity=".8" data-r="beans" d="M5.8 -1.6a.9 .7 0 1 0 1.8 0a.9 .7 0 1 0 -1.8 0"/></g>
<path data-r="catRimB" data-s="catRim" stroke-opacity=".55" stroke-width="1.1" display="none" d="M14.5 -21C17.6 -15 18.6 -8 16.8 -2"/>
</g>
<g data-r="catHead">
<g data-r="catEar" transform="translate(${ex} ${ey})"><g transform="translate(${-ex} ${-ey})">
<path data-f="catFur" ${L} d="M-20 -46C-21 -54 -20.5 -61.5 -17.6 -66C-16.4 -67.6 -14.8 -67.2 -13.4 -65.8C-11 -63.2 -8.6 -60 -6.8 -57.2Z"/>
<path data-f="catPink" d="M-17.4 -51.5C-17.8 -56.5 -17.4 -60.6 -16.2 -62.8C-15.2 -62 -12.4 -59 -10.6 -56.4Z"/>
</g></g>
<path data-f="catFur" ${L} d="M20 -46C21 -54 20.5 -61.5 17.6 -66C16.4 -67.6 14.8 -67.2 13.4 -65.8C11 -63.2 8.6 -60 6.8 -57.2Z"/>
<path data-f="catPink" d="M17.4 -51.5C17.8 -56.5 17.4 -60.6 16.2 -62.8C15.2 -62 12.4 -59 10.6 -56.4Z"/>
<path data-f="catFur" ${L} d="M-21.5 -40.5C-21.5 -52.5 -12.5 -59.5 0 -59.5C12.5 -59.5 21.5 -52.5 21.5 -40.5C21.5 -34.5 19.6 -30.6 16.6 -28.4L18.6 -26.6L13.8 -26.6C9.8 -24.8 5.2 -24.1 0 -24.1C-5.2 -24.1 -9.8 -24.8 -13.8 -26.6L-18.6 -26.6L-16.6 -28.4C-19.6 -30.6 -21.5 -34.5 -21.5 -40.5Z"/>
<path data-f="catShade" fill-opacity=".5" d="M21.2 -38C20.6 -33.5 18.8 -30.4 16.6 -28.4L18.6 -26.6L13.8 -26.6C9.8 -24.8 5.2 -24.1 0 -24.1C7 -25.6 15.4 -28.8 21.2 -38Z"/>
<path data-f="catHi" fill-opacity=".85" d="M-13 -55C-8 -57.8 -2 -58.4 3 -57.8C-2.6 -56.8 -8 -56 -13 -55Z"/>
<path data-s="catStripe" stroke-width="2" d="M-4 -59L-3.2 -54.4M0 -59.4V-54.6M4 -59L3.2 -54.4"/>
<path data-r="catRim" data-s="catRim" stroke-opacity=".5" stroke-width="1" display="none" d="M4 -58.6C11 -57.8 17.6 -53.6 20.2 -46"/>
<g transform="rotate(-9 0 -60)">
<path data-f="catCapSh" data-s="catCapLine" stroke-width="1" d="M3 -58.6C9 -59.4 15 -58.8 18.6 -57.2C17.8 -55.6 12 -55.4 5 -56.6Z"/>
<path data-f="catCap" data-s="catCapLine" stroke-width="1.05" d="M-10.5 -57.4C-11 -64.6 -6 -69.6 0 -69.6C6 -69.6 11 -64.6 10.5 -57.4C4 -58.8 -4 -58.8 -10.5 -57.4Z"/>
<path data-s="catCapSh" stroke-opacity=".7" stroke-width=".7" d="M0 -69.4V-58.6M-5.6 -67.4C-6.6 -64 -6.6 -61 -6 -58.4M5.6 -67.4C6.6 -64 6.6 -61 6 -58.4"/>
<path data-f="catCapHi" fill-opacity=".75" d="M-8.4 -61C-8.6 -65 -5.6 -68 -2.4 -68.6C-5.2 -66.6 -7 -64 -8.4 -61Z"/>
<circle data-f="catCapSh" data-s="catCapLine" stroke-width=".6" cy="-69.8" r="1.25"/>
</g>
<g data-r="catFace">
<path data-s="catStripe" stroke-width="1.7" d="M-21.2 -43h3.2M-21 -39.6h2.8M21.2 -43h-3.2M21 -39.6h-2.8"/>
<ellipse data-f="catCream" cx="0" cy="-32.6" rx="6.2" ry="3.9"/>
<g data-r="catEyes">${eye(0)}${eye(1)}</g>
<path data-r="catHappy" data-s="catSmile" stroke-width="1.7" display="none" d="M-11.6 -40.4q3 -3.8 6 0M5.6 -40.4q3 -3.8 6 0"/>
<ellipse data-f="catPink" fill-opacity=".5" cx="-14.6" cy="-33.8" rx="3.1" ry="1.7"/>
<ellipse data-f="catPink" fill-opacity=".5" cx="14.6" cy="-33.8" rx="3.1" ry="1.7"/>
<path data-f="catPink" data-s="catLine" stroke-width=".6" d="M-1.5 -35.4h3l-1.5 1.7Z"/>
<path data-s="catLine" stroke-width=".95" d="M0 -33.7v.9M-2.7 -32.5q1.35 1.5 2.7 0q1.35 1.5 2.7 0"/>
<path data-s="catLine" stroke-opacity=".5" stroke-width=".6" d="M-8.5 -33.6L-17 -35.2M-8.5 -32L-16.6 -31.2M8.5 -33.6L17 -35.2M8.5 -32L16.6 -31.2"/>
</g>
</g>
</g>`;
}

/** Joint values for one moment (continuous; degrees; eye scale 0..1; gaze -1..1, +y down). */
export interface CatPose { tail: number; head: number; lookX: number; lookY: number; eye: number; ear: number; paw: number; breath: number }
export const catPoseOf = (): CatPose => ({ tail: 0, head: 0, lookX: 0, lookY: 0, eye: 1, ear: 0, paw: 0, breath: 1 });

const frac = (x: number) => x - Math.floor(x);
const bump = (x: number, w: number) => (x < w ? Math.sin((Math.PI * x) / w) : 0); // 0 -> 1 -> 0 over [0, w]
const hash = (n: number, k: number) => frac(Math.sin(n * k) * 43758.5453);
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Where the eyes wander on their own: a new spot every ~1.7 s, a quick glance between. */
export function wander(t: number): [number, number] {
  const SEG = 1.7, i = Math.floor(t / SEG), u = smooth((t - i * SEG) / 0.28);
  const at = (n: number): [number, number] => [hash(n + 1, 12.9898) * 1.8 - 0.9, hash(n + 1, 78.233) * 1.3 - 0.85];
  const a = at(i - 1), b = at(i);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

/**
 * Idle motion for time t. `look` says where the satellite is relative to the cat's head
 * (-1 left, 0 overhead, 1 right; -2 when there is none) and the eyes follow it, otherwise
 * they wander; `bat` is set by the scene while a drifting leaf passes the paw.
 */
export function catPose(t: number, look: number, bat: boolean, out: CatPose): CatPose {
  out.tail = 10 * Math.sin((Math.PI * 2 * t) / 3.1 + 0.8 * Math.sin((Math.PI * 2 * t) / 7.3));
  if (look > -1.5) {
    out.lookX = 0.9 * Math.max(-1, Math.min(1, look));
    out.lookY = -0.9;
  } else {
    const w = wander(t);
    out.lookX = w[0]; out.lookY = w[1];
  }
  out.head = 2.5 * Math.sin(t * 0.7);
  out.breath = 1 + 0.018 * Math.sin((Math.PI * 2 * t) / 3.4);
  // blinks: a quick close every few seconds
  const b = Math.max(bump(frac(t / 4.1) * 4.1, 0.2), bump(frac((t + 2.3) / 11) * 11, 0.2));
  out.eye = bat ? 1 : 1 - 0.92 * b;
  out.ear = -14 * bump(frac((t + 0.7) / 6.3) * 6.3, 0.35);
  out.paw = bat ? 60 : 0;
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

const clamp1 = (v: number) => (v < -1 ? -1 : v > 1 ? 1 : v);

/** Finds the cat's moving parts once; `set()` writes a pose (only attributes, no allocation). */
export function catRig(root: ParentNode) {
  const q = (r: string) => {
    const e = root.querySelector(`[data-r="${r}"]`);
    if (!e) throw new Error(`cat: missing ${r}`);
    return e;
  };
  const tail = q('catTail'), head = q('catHead'), face = q('catFace'), ear = q('catEar'), paw = q('catPaw');
  const body = q('catBody'), torso = q('catTorso');
  const eyes = [q('eye0'), q('eye1')], pupils = [q('pupil0'), q('pupil1')];
  const eyesG = q('catEyes'), happy = q('catHappy');
  const idle = [q('tailIdle'), q('tailIdleF'), q('tailIdleS')], curl = [q('tailCurl'), q('tailCurlF'), q('tailCurlS')];
  const rims = [q('catRim'), q('catRimB')];
  const r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100;
  const [hx, hy] = PIV.head, [px, py] = PIV.paw;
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
      const lx = purring ? 0 : clamp1(p.lookX), ly = purring ? 0 : clamp1(p.lookY);
      const br = p.breath || 1;
      tail.setAttribute('transform', `translate(${PIV.tail[0]} ${PIV.tail[1]}) rotate(${r1(purring ? 0 : p.tail)})`);
      torso.setAttribute('transform', `scale(1 ${r2(br * 1000) / 1000})`);
      const tilt = purring ? 7 : p.head + GAZE.tilt * lx;
      head.setAttribute('transform',
        `translate(${r2(GAZE.headX * lx)} ${r2(GAZE.headY * ly + 27.5 * (1 - br))}) rotate(${r1(tilt)} ${hx} ${hy})`);
      face.setAttribute('transform', `translate(${r2(GAZE.faceX * lx)} ${r2(GAZE.faceY * ly)})`);
      ear.setAttribute('transform', `translate(${PIV.ear[0]} ${PIV.ear[1]}) rotate(${r1(p.ear)})`);
      paw.setAttribute('transform', purring || !p.paw ? 'translate(0 0)' : `rotate(${r1(-p.paw)} ${px + 4} ${py - 4}) translate(0 ${r1(-p.paw / 12)})`);
      for (let k = 0; k < 2; k++) {
        eyes[k].setAttribute('transform', `scale(1 ${r2(p.eye)})`);
        pupils[k].setAttribute('transform', `translate(${r2(GAZE.pupilX * lx)} ${r2(GAZE.pupilY * ly)})`);
      }
    },
    /** Night shows a cool rim light along the head and back. */
    night(on: boolean) { for (const e of rims) e.setAttribute('display', on ? 'inline' : 'none'); },
  };
}
