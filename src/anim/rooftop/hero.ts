// Home hero "Night shift on the roof" (lazy chunk, pure SVG, no three.js; runs on
// phones too). The maths is pure (./scene.ts); this file builds the SVG once and
// only updates attributes each frame. The poster script mounts this same code in
// jsdom (reduced motion) and serialises it, so poster and live hero match.
import type { AnimHandle, MountFn } from '../runtime';
import {
  ARC, BUILDING, CLOUD, DISH, DRIFT, CAT, H, MAX_FLIES, MOON_Y, N_BIRDS, STARS, STILL, TOP, TREES, W, WINDOWS,
  counts, createState, stateAt, type Detail, type RoofState, type Tree,
} from './scene.ts';
import { rng } from '../icons/kit.ts';
import { BANDS, buildMeadow, canvasPen, drawMeadow, svgPen, type MeadowStyle, type Pen } from './meadow.ts';
import { CAT_PALETTE, catMarkup, catPose, catPoseOf, catRig } from './cat.ts';

/** Fired on document when someone pets the cat (see src/scripts/cat-purr.ts). */
export const PURR_EVENT = 'hero:purr';
const wall = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export const needsWebgl = false;

type Theme = 'light' | 'dark';

const BASE = {
  light: { accent: '#E0674B', bg: '#ECE6D8' },
  dark: { accent: '#F2B66D', bg: '#111826' },
} as const;

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** mix(a, b, k): k = 0 -> a, 1 -> b. */
export function mix(a: string, b: string, k: number): string {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

/**
 * Every colour in the hero, per theme, by role: a painterly-flat palette. Day is a
 * golden-hour sky over green hills; night is indigo to violet with warm windows.
 * The tracker keeps the site accent (coral by day, amber by night).
 */
export const PALETTE: Record<Theme, Record<string, string>> = {
  light: {
    ...CAT_PALETTE.light,
    accent: BASE.light.accent, bg: BASE.light.bg,
    skyTop: '#2a5db0', skyMid: '#4f86cf', skyPale: '#a6c4e8', skyLow: '#f6d0ad', skyHorizon: '#fbe0bd',
    sun: '#fff3c9', sunGlow: '#ffc773', moon: '#fff3c9', moonGlow: '#ffc773', star: '#ffffff', milky: '#ffffff',
    cloud: '#fff4e8', cloudSh: '#b8c0e4', cloudHi: '#ffffff', cloudS: '#b9bfdc',
    hillFar: '#a6c2ad', hillNear: '#79a86a', city: '#b9b3d2', citySh: '#a29cc0',
    groundA: '#8cba63', groundB: '#4d8b45',
    trunk: '#7a5236', crown: '#4f8f4a', crownHi: '#86bd62', crownS: '#356b36',
    line: '#6e4a3c', soft: '#a88570', face: '#f7ead6', side: '#e3b38c', roof: '#d6936c', rail: '#a88570',
    glassTop: '#7fb0e6', glassLow: '#e6f0fa', litTop: '#7fb0e6', litLow: '#e6f0fa', glint: '#ffffff',
    curtain: '#f4a08a', signPlate: '#2d62b8', signCross: '#ffffff', signGlow: '#2d62b8', beat: '#e2412f',
    dish: '#eef0f3', dishS: '#4a5670', craft: '#34405e', craftFill: '#e9b949', panel: '#3d6bc4',
    halo: '#ffffff', beam: '#ffffff', trail: '#ffffff', bird: '#3a3552', leaf: '#6aa84f', helipad: '#f6e9d8', firefly: '#fff6b0',
  },
  dark: {
    ...CAT_PALETTE.dark,
    accent: BASE.dark.accent, bg: BASE.dark.bg,
    skyTop: '#100b35', skyMid: '#22195a', skyPale: '#3b2873', skyLow: '#5a3a82', skyHorizon: '#8a4d87',
    sun: '#f7f2d8', sunGlow: '#b9b0ff', moon: '#f7f2d8', moonGlow: '#b9b0ff', star: '#fff8e8', milky: '#d2c4ff',
    cloud: '#3d3577', cloudSh: '#241e52', cloudHi: '#7a70bd', cloudS: '#5a52a0',
    hillFar: '#2f2c60', hillNear: '#1f3a48', city: '#3b3570', citySh: '#2e2960',
    groundA: '#1f4b3d', groundB: '#0e2a24',
    trunk: '#2b2236', crown: '#1f4642', crownHi: '#2f645a', crownS: '#122f2c',
    line: '#1a1530', soft: '#6e64a0', face: '#5b5378', side: '#443c64', roof: '#4c4372', rail: '#7a70ae',
    glassTop: '#28306a', glassLow: '#46518e', litTop: '#ffd57a', litLow: '#ffad4a', glint: '#b9b0ff',
    curtain: '#ff9f6b', signPlate: '#2f8a8f', signCross: '#ffffff', signGlow: '#5fe0d0', beat: '#ff8a7a',
    dish: '#c9c4e6', dishS: '#1a1530', craft: '#fff4dc', craftFill: '#ffe08a', panel: '#6d8ee8',
    halo: '#fff4dc', beam: '#c9c2ff', trail: '#e9e2ff', bird: '#1a1530', leaf: '#7fd0a0', helipad: '#6a6290', firefly: '#fff6b0',
  },
};

export const TITLE =
  'Night shift on a hospital roof: a small black cat in a red cap sits on a lookout platform watching a dish track a satellite across the sky, above a meadow of flowers swaying in the wind';

let seq = 0;
const f1 = (n: number) => Math.round(n * 10) / 10;
const f2 = (n: number) => Math.round(n * 100) / 100;
const fh = (n: number) => Math.round(n * 2) / 2; // half px: plenty for thin stems, keeps posters small

// ------------------------------------------------------------- shapes ----

/** Scalloped blob around an ellipse; `flat` closes it with a straight base (clouds, bushes). */
function scallop(cx: number, cy: number, rx: number, ry: number, n: number, r: () => number, flat = false): string {
  const a0 = flat ? Math.PI : -Math.PI / 2 + r() * 0.6;
  const span = flat ? Math.PI : Math.PI * 2;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const j = i === 0 || i === n ? 0 : (r() - 0.5) * 0.35;
    const a = a0 + (span * (i + j)) / n;
    const k = 1 + (i === 0 || i === n ? 0 : (r() - 0.5) * 0.12);
    pts.push([cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]);
  }
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const ch = Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    const rad = f1(ch * (0.56 + r() * 0.12));
    d += `A${rad} ${rad} 0 0 1 ${f1(x)} ${f1(y)}`;
  }
  return d + 'Z';
}

function treePaths(tr: Tree): { trunk: string; crown: string } {
  const r = rng(tr.seed + 1);
  const { w, h } = tr;
  // a light trunk and a few branches reaching into the crown
  const trunk =
    `M0 0Q${f1(w * 0.02)} ${f1(-h * 0.3)} ${f1(w * 0.03)} ${f1(-h * 0.6)}` +
    `M${f1(w * 0.01)} ${f1(-h * 0.3)}Q${f1(w * 0.15)} ${f1(-h * 0.42)} ${f1(w * 0.27)} ${f1(-h * 0.6)}` +
    `M${f1(w * 0.02)} ${f1(-h * 0.4)}Q${f1(-w * 0.12)} ${f1(-h * 0.5)} ${f1(-w * 0.23)} ${f1(-h * 0.65)}`;
  // crown: a few loose leaf clusters in one path (their union takes a light wash)
  let crown = '';
  const C = [[0, 0.8, 0.34, 0.18], [-0.26, 0.64, 0.24, 0.14], [0.27, 0.66, 0.25, 0.15], [0.04, 0.55, 0.2, 0.11]];
  for (const [cx, cy, rx, ry] of C) crown += scallop(cx * w, -cy * h, rx * w, ry * h, 6 + ((r() * 3) | 0), r);
  for (let i = 0; i < 7; i++) {
    const x = (r() - 0.5) * w * 0.6, y = -h * (0.55 + r() * 0.3);
    crown += `M${f1(x)} ${f1(y)}q1.5 -1.6 3 -.4`;
  }
  return { trunk, crown };
}

function treeMarkup(): string {
  let s = '';
  TREES.forEach((tr, i) => {
    const { trunk, crown } = treePaths(tr);
    // painterly crown: a shaded mass, a lit mass nudged up-left, a few sunlit dabs
    const hi = rng(tr.seed + 7);
    let dabs = '';
    for (let k = 0; k < 3; k++) {
      dabs += scallop(f1((-0.18 + 0.16 * k) * tr.w), f1(-(0.78 + 0.06 * (k % 2)) * tr.h), f1(tr.w * 0.1), f1(tr.h * 0.06), 5, hi);
    }
    s += `<g data-tree="${i}" transform="translate(${tr.x} ${tr.y})">`;
    s += `<path data-s="trunk" stroke-width="1.6" d="${trunk}"/>`;
    s += `<g data-crown="${i}"><path data-f="crownS" d="${crown}"/>`;
    s += `<path data-f="crown" transform="translate(-2 ${f1(-0.098 * tr.h - 3)}) scale(.86)" d="${crown}"/>`;
    s += `<path data-f="crownHi" fill-opacity=".85" d="${dabs}"/></g></g>`;
  });
  return s;
}

/** Roof-plane mapping: (u along the front, v into depth 0..1). */
const roofPt = (x: number, v: number): [number, number] => [x + BUILDING.dx * v, BUILDING.roof + BUILDING.dy * v];

function helipad(): string {
  const cx = 722, cv = 0.5, R = 34, V = 0.36; // circle on the roof plane
  const map = (a: number, k = 1): string => {
    const [x, y] = roofPt(cx + R * k * Math.cos(a), cv + V * k * Math.sin(a));
    return `${f1(x)} ${f1(y)}`;
  };
  let d = '';
  for (let i = 0; i <= 36; i++) d += `${i ? 'L' : 'M'}${map((i / 36) * Math.PI * 2)}`;
  const hp = (u: number, v: number) => { const [x, y] = roofPt(cx + u, cv + v); return `${f1(x)} ${f1(y)}`; };
  const hd = `M${hp(-9, -0.2)}L${hp(-9, 0.2)}M${hp(9, -0.2)}L${hp(9, 0.2)}M${hp(-9, 0)}L${hp(9, 0)}`;
  return `<path data-s="helipad" stroke-width="1.4" d="${d}"/><path data-s="helipad" stroke-width="2" d="${hd}"/>`;
}

function building(uid: string): string {
  const { x0, x1, roof, dx, dy } = BUILDING;
  const b = H + 10;
  let s = '';
  s += `<path data-f="side" data-s="line" stroke-width="1" d="M${x1} ${roof}L${x1 + dx} ${roof + dy}V${b}H${x1}Z"/>`;
  s += `<path data-f="face" data-s="line" stroke-width="1" d="M${x0} ${roof}H${x1}V${b}H${x0}Z"/>`;
  // late light: warm wash down the facade, a soft cast shadow under the parapet
  s += `<path fill="url(#${uid}-facade)" d="M${x0} ${roof}H${x1}V${b}H${x0}Z"/>`;
  s += `<path data-f="side" fill-opacity=".55" d="M${x0 + 1} ${roof + 1}H${x1 - 1}V${roof + 6}H${x0 + 1}Z"/>`;
  // floor bands on both faces
  s += `<path data-s="soft" stroke-width=".8" stroke-opacity=".6" d="M${x1} 230l${dx} ${dy}M${x1} 260l${dx} ${dy}M${x1} 290l${dx} ${dy}M${x0} 290H${x1}"/>`;
  s += `<path data-f="roof" data-s="line" stroke-width="1" d="M${x0} ${roof}H${x1}L${x1 + dx} ${roof + dy}H${x0 + dx}Z"/>`;
  s += `<path data-s="line" stroke-width="1.8" d="M${x0 - 1} ${roof}H${x1 + 1}"/>`;
  s += helipad();
  // windows: glass reflecting the sky (lit ones glow warm at night)
  let mull = '', glint = '';
  for (const w of WINDOWS) {
    const fill = w.lit ? `url(#${uid}-lit)` : `url(#${uid}-glass)`;
    const extra = w.flicker ? ' data-flicker' : '';
    s += `<rect fill="${fill}" data-s="line" stroke-width=".8" stroke-opacity=".55" x="${w.x}" y="${w.y}" width="16" height="14" rx="1.5"${extra}/>`;
    if (w.open) {
      s += `<path data-r="curtain" data-f="curtain" fill-opacity=".9"/>`;
      s += `<path data-s="line" stroke-width=".7" stroke-opacity=".6" d="M${w.x + 1} ${w.y + 0.5}H${w.x + 15}"/>`;
    } else {
      mull += `M${w.x + 8} ${w.y}V${w.y + 14}`;
      glint += `M${w.x + 3} ${w.y + 11}L${w.x + 7} ${w.y + 3}M${w.x + 11} ${w.y + 11}L${w.x + 13.5} ${w.y + 6}`;
    }
  }
  s += `<path data-s="line" stroke-width=".7" stroke-opacity=".45" d="${mull}"/>`;
  s += `<path data-s="glint" stroke-width="1.1" stroke-opacity=".55" d="${glint}"/>`;
  // hospital sign: a bold white cross on a rounded plate, a heartbeat under it
  s += `<rect data-f="signPlate" data-s="line" stroke-width=".8" x="793" y="205" width="30" height="30" rx="7"/>`;
  s += `<path data-r="plus" data-f="signCross" d="M804.5 210h7v6.5h6.5v7h-6.5v6.5h-7v-6.5h-6.5v-7h6.5z"/>`;
  s += `<path data-s="beat" stroke-width="1.4" d="M790 245h9l3 -6 4 11 3.5 -9 2.5 4h12"/>`;
  // back and side railing
  const [bx0, by0] = roofPt(x0, 1), [bx1, by1] = roofPt(x1, 1);
  let posts = '';
  for (let x = bx0 + 6; x < bx1; x += 24) posts += `M${f1(x)} ${by0}v-10`;
  s += `<path data-s="rail" stroke-width="1.1" d="M${bx0} ${by0 - 10}H${bx1}L${x1} ${roof - 10}${posts}M${bx1} ${by1}v-10M${x1 + 11} ${roof + dy / 2}v-10"/>`;
  // water tank on legs
  s += `<path data-s="line" stroke-width="1.1" d="M790 178V156M816 178V156M790 172L816 160M816 172L790 160"/>`;
  s += `<path data-f="face" data-s="line" stroke-width="1" d="M782 157V134L803 123L824 134V157Z"/>`;
  s += `<path data-f="side" fill-opacity=".7" d="M803 134H824V157H803Z"/>`;
  s += `<path data-s="soft" stroke-width=".9" d="M782 134H824M782 146H824"/>`;
  // dish mount
  s += `<path data-s="dishS" stroke-width="1.4" d="M${DISH.x} 193V${DISH.y + 2}M${DISH.x - 6} 194H${DISH.x + 6}M${DISH.x - 4} 194L${DISH.x} 186L${DISH.x + 4} 194"/>`;
  return s;
}

function platformAndCat(): string {
  let s = '';
  // lookout platform cantilevered off the roof edge
  s += `<path data-s="rail" stroke-width="1.2" d="M520 194V176M520 176H590M588 194V176"/>`;
  s += `<path data-f="roof" data-s="line" stroke-width="1" d="M514 194H590V200H514Z"/>`;
  s += `<path data-s="line" stroke-width="1" stroke-opacity=".7" d="M526 200L590 232M560 200L590 216"/>`;
  // the cat sits on the ledge, facing the sky (vector, cel-shaded; see ./cat.ts)
  s += `<g data-r="cat" transform="translate(${CAT.x} ${CAT.y}) scale(${CAT.k})">${catMarkup()}</g>`;
  // dish (local frame: opens towards +x)
  s += `<g data-r="dish"><path data-f="dish" data-s="dishS" stroke-width="1.3" d="M3 -14Q-11 0 3 14Z"/>`;
  s += `<path data-s="dishS" stroke-width=".9" d="M3 -14L14 0L3 14M-4 0H14"/><circle data-f="accent" cx="14.5" cy="0" r="1.7"/><circle data-f="dishS" r="1.8"/></g>`;
  return s;
}

/** A soft, shaded cumulus: shadowed underside, lit body nudged up, a bright crown. */
let UID = '';
function puff(cx: number, cy: number, w: number, h: number, seed: number): string {
  const r = rng(seed);
  const body = scallop(cx, cy, w / 2, h, 6, r, true);
  const lit = scallop(cx - w * 0.05, cy - h * 0.12, w * 0.42, h * 0.84, 6, r, true);
  // the shaded mass sits a touch right and low; the lit mass carries a top-to-base gradient
  return `<path data-f="cloudSh" fill-opacity=".7" transform="translate(${f1(w * 0.025)} ${f1(h * 0.06)})" d="${body}"/>` +
    `<path fill="url(#${UID}-cloud)" d="${lit}"/>`;
}

function markup(uid: string, nStars: number, nLeaves: number): string {
  UID = uid;
  let stars = '';
  for (let i = 0; i < nStars; i++) {
    stars += `<circle data-star data-f="star" cx="${f1(STARS[5 * i])}" cy="${f1(STARS[5 * i + 1])}" r="${f2(STARS[5 * i + 2])}"/>`;
  }
  // a static field of faint stars (one path of dots) and a band of milky way dust
  const rs = rng(0x57a5);
  let dust = '', band = '';
  for (let i = 0; i < (nStars > 30 ? 140 : 70); i++) {
    const x = rs() * W, y = TOP + rs() * 300;
    dust += `M${f1(x)} ${f1(y)}h0`;
  }
  for (let i = 0; i < (nStars > 30 ? 120 : 60); i++) {
    const u = rs(), v = (rs() + rs() + rs() - 1.5) * 26;
    band += `M${f1(60 + u * 900)} ${f1(-70 + u * 260 + v)}h0`;
  }
  let leaves = '';
  for (let i = 0; i < nLeaves; i++) leaves += `<path data-leaf data-f="leaf" fill-opacity=".9" d="M-3.6 0Q0 -2.4 3.6 0Q0 2.4 -3.6 0Z"/>`;
  let birds = '';
  for (let i = 0; i < N_BIRDS; i++) birds += `<path data-bird data-s="bird" stroke-width="1.3" d="M-7 -1Q-3.5 -4 0 0Q3.5 -4 7 -1"/>`;
  let flies = '';
  for (let i = 0; i < (nStars > 30 ? MAX_FLIES : 8); i++) {
    flies += `<g data-fly><circle fill="url(#${uid}-fly)" r="9"/><circle data-f="firefly" r="1.6"/></g>`;
  }
  let drift = '';
  DRIFT.forEach((d, i) => { drift += `<g data-drift="${i}">${puff(0, d.y, d.w, d.h, 0xc10d + i)}</g>`; });
  const arcPath = (() => {
    let d = '';
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      d += `${i ? 'L' : 'M'}${f1(ARC.x0 + (ARC.x1 - ARC.x0) * u)} ${f1(ARC.base - ARC.lift * Math.sin(Math.PI * u))}`;
    }
    return d;
  })();
  const L = 7, Q = 20; // bracket leg / half-size
  const brackets =
    `M${-Q} ${-Q + L}V${-Q}H${-Q + L}M${Q - L} ${-Q}H${Q}V${-Q + L}` +
    `M${Q} ${Q - L}V${Q}H${Q - L}M${-Q + L} ${Q}H${-Q}V${Q - L}`;
  const hz = (y: number) => f2((y - TOP) / (H - TOP));

  return `<svg viewBox="0 ${TOP} ${W} ${H - TOP}" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="skyTop"/><stop offset="${hz(60)}" data-sc="skyMid"/><stop offset="${hz(170)}" data-sc="skyPale"/><stop offset="${hz(240)}" data-sc="skyLow"/><stop offset="${hz(300)}" data-sc="skyHorizon"/></linearGradient>
<linearGradient id="${uid}-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="skyHorizon" stop-opacity="0"/><stop offset="1" data-sc="skyHorizon" stop-opacity=".7"/></linearGradient>
<linearGradient id="${uid}-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" data-sc="beam" stop-opacity=".3"/><stop offset="1" data-sc="beam" stop-opacity="0"/></linearGradient>
<radialGradient id="${uid}-halo"><stop offset="0" data-sc="halo" stop-opacity=".55"/><stop offset="1" data-sc="halo" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}-sun"><stop offset="0" data-sc="sunGlow" stop-opacity=".75"/><stop offset=".35" data-sc="sunGlow" stop-opacity=".28"/><stop offset="1" data-sc="sunGlow" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}-sign"><stop offset="0" data-sc="signGlow" stop-opacity=".45"/><stop offset="1" data-sc="signGlow" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}-fly"><stop offset="0" data-sc="firefly" stop-opacity=".9"/><stop offset="1" data-sc="firefly" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}-milky" cx=".5" cy=".5" r=".5"><stop offset="0" data-sc="milky" stop-opacity=".3"/><stop offset="1" data-sc="milky" stop-opacity="0"/></radialGradient>
<linearGradient id="${uid}-cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="cloudHi"/><stop offset=".55" data-sc="cloud"/><stop offset="1" data-sc="cloudSh"/></linearGradient>
<linearGradient id="${uid}-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="groundA"/><stop offset="1" data-sc="groundB"/></linearGradient>
<linearGradient id="${uid}-glass" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" data-sc="glassTop"/><stop offset="1" data-sc="glassLow"/></linearGradient>
<linearGradient id="${uid}-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="litTop"/><stop offset="1" data-sc="litLow"/></linearGradient>
<linearGradient id="${uid}-facade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="sunGlow" stop-opacity=".18"/><stop offset="1" data-sc="side" stop-opacity=".35"/></linearGradient>
<radialGradient id="${uid}-warm"><stop offset="0" data-sc="litLow" stop-opacity=".55"/><stop offset="1" data-sc="litLow" stop-opacity="0"/></radialGradient>
<clipPath id="${uid}-trail"><rect data-r="trailClip" x="0" y="${TOP}" width="0" height="${H - TOP}"/></clipPath>
</defs>
<rect y="${TOP}" width="${W}" height="${H - TOP}" fill="url(#${uid}-sky)"/>
<g data-only="night"><ellipse fill="url(#${uid}-milky)" cx="500" cy="40" rx="560" ry="70" transform="rotate(16 500 40)"/>
<path data-s="milky" stroke-opacity=".5" stroke-width="1" d="${band}"/>
<path data-s="star" stroke-opacity=".45" stroke-width=".9" d="${dust}"/>
<g data-r="stars">${stars}</g>
<circle fill="url(#${uid}-sun)" cx="912" cy="${MOON_Y}" r="70" opacity=".6"/>
<path data-f="moon" d="M914 ${MOON_Y - 14}A17 17 0 1 0 920 ${MOON_Y + 16}A13 13 0 1 1 914 ${MOON_Y - 14}Z"/></g>
<g data-only="day"><circle fill="url(#${uid}-sun)" cx="905" cy="${MOON_Y}" r="110"/>
<circle data-f="sun" cx="905" cy="${MOON_Y}" r="17"/></g>
${drift}
<path data-f="hillFar" d="M-10 292C70 270 150 262 240 274S420 252 520 266S700 258 800 270S960 262 1030 272V320H-10Z"/>
<path data-f="city" d="M150 284V268H166V262H178V284ZM200 284V258H214V284ZM236 284V270H262V284ZM392 280V256H402V250H410V280ZM430 280V266H452V280ZM880 278V262H894V278ZM910 278V254H922V278Z"/>
<path fill="url(#${uid}-haze)" d="M-10 240H1030V300H-10Z"/>
<path data-f="hillNear" d="M-10 304C90 286 190 290 280 296S470 280 560 290L600 294V320H-10Z"/>
${treeMarkup()}
<g data-r="trailG" clip-path="url(#${uid}-trail)"><path data-s="trail" stroke-opacity=".8" stroke-width="1.8" stroke-dasharray="0.1 7" d="${arcPath}"/></g>
<g data-only="night"><path data-r="beam" fill="url(#${uid}-beam)"/></g>
<g data-r="craft">
<circle fill="url(#${uid}-halo)" r="24"/>
<g data-r="craftBody">
<path data-f="panel" data-s="craft" stroke-width=".9" d="M-17 -4.5h10v9h-10zM7 -4.5h10v9h-10z"/>
<path data-s="craft" stroke-width=".55" d="M-13.7 -4.5v9M-10.3 -4.5v9M10.3 -4.5v9M13.7 -4.5v9M-17 0h10M7 0h10"/>
<path data-s="craft" stroke-width="1" d="M-7 0h3M4 0h3M0 -4v-3.6M-2.4 -8.4q2.4 1.8 4.8 0"/>
<rect data-f="craftFill" data-s="craft" stroke-width=".8" x="-4" y="-4" width="8" height="8" rx="1"/>
</g>
</g>
<g data-r="cloud">${puff(CLOUD.cx, CLOUD.base, (CLOUD.rx + 4) * 2, CLOUD.ry + 3, 0xc1)}</g>
<g data-only="day">${birds}</g>
<g data-only="night"><ellipse fill="url(#${uid}-warm)" cx="676" cy="249" rx="30" ry="20"/><ellipse fill="url(#${uid}-sign)" cx="808" cy="222" rx="38" ry="34"/></g>
${building(uid)}
${platformAndCat()}
<g data-r="brackets"><path data-r="brPath" data-s="accent" stroke-width="1.8" d="${brackets}"/></g>
<circle data-r="pulse" data-s="accent" stroke-width="1.5" r="10"/>
<path fill="url(#${uid}-ground)" d="M-10 318C120 311 250 321 400 315S700 319 860 313S1000 317 1030 315V${H + 10}H-10Z"/>
<path data-f="groundB" fill-opacity=".45" d="M-10 372C140 364 300 374 470 368S800 372 1030 366V${H + 10}H-10Z"/>
<g data-r="meadowSvg"></g>
<g data-only="night">${flies}</g>
<g>${leaves}</g>
</svg>`;
}

export interface MountOpts {
  theme: Theme; reducedMotion: boolean; detail?: Detail; still?: number;
  /** How the meadow strip is drawn: a canvas layer (live) or static SVG paths (posters, jsdom). */
  meadow?: 'canvas' | 'svg';
}

/** Meadow colours per theme: hazy blue-green stems at the back, deep green at the front; wildflowers. */
export const MEADOW_STYLE: Record<Theme, MeadowStyle> = (() => {
  const out = {} as Record<Theme, MeadowStyle>;
  for (const th of ['light', 'dark'] as Theme[]) {
    const night = th === 'dark';
    const haze = night ? '#3a4f6e' : '#a9c7a0';
    const ink = night ? '#123a30' : '#2f6b34';
    const stem: string[] = [], stemA: number[] = [], headA: number[] = [], ring: string[] = [];
    for (let b = 0; b < BANDS; b++) {
      const k = b / (BANDS - 1);
      stem.push(mix(haze, ink, Math.pow(k, 0.8)));
      stemA.push(night ? 0.55 + 0.4 * k : 0.6 + 0.4 * k);
      headA.push(night ? 0.3 + 0.4 * k : 0.55 + 0.45 * k);
      ring.push(ink);
    }
    // poppy, daisy, lavender, marigold
    const head = night
      ? ['#c2577a', '#d8d2f2', '#8f80d8', '#d9a24e']
      : ['#e2412f', '#fffdf6', '#9b7fd1', '#f2a531'];
    out[th] = { stem, stemA, head, headA, ring, center: night ? '#b88a3a' : '#e0a21c' };
  }
  return out;
})();

/** Mount with an explicit level of detail / still time (tests, posters, frame renders). */
export function mountWith(host: HTMLElement, opts: MountOpts): AnimHandle {
  const uid = `rt${++seq}`;
  const detail: Detail = opts.detail ?? 'full';
  const n = counts(detail);
  const st: RoofState = createState();
  const still = opts.still ?? STILL;
  let svg: SVGSVGElement | null = null;
  let raf = 0, last = -1, clock = still, running = false, disposed = false;
  let theme: Theme = opts.theme === 'dark' ? 'dark' : 'light';

  const cancel = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };

  try {
    host.insertAdjacentHTML('beforeend', markup(uid, n.stars, n.leaves));
    svg = host.lastElementChild as SVGSVGElement;
    const root = svg;
    const el = (r: string) => {
      const e = root.querySelector(`[data-r="${r}"]`);
      if (!e) throw new Error(`rooftop: missing ${r}`);
      return e;
    };
    const E = {
      trailClip: el('trailClip'), trailG: el('trailG'), beam: el('beam'), craft: el('craft'),
      craftBody: el('craftBody'), cloud: el('cloud'), brackets: el('brackets'), brPath: el('brPath'),
      pulse: el('pulse'), dish: el('dish'), 
      curtain: el('curtain'), stars: el('stars'), meadowSvg: el('meadowSvg'),
    };
    const cat = catRig(root);
    const pose = catPoseOf();
    // ---- the cat watches the pointer (anywhere on the page) ----
    // Pointer events only record a target (one getScreenCTM read, no writes); the frame
    // loop eases the gaze toward it. Idle > 3 s, or no pointer at all: the eyes wander.
    const catEl = el('cat') as SVGGraphicsElement;
    let gx = 0, gy = 0, aimX = 0, aimY = 0, aimAt = -1e9, gazeT = -1;
    const onPointer = (ev: PointerEvent) => {
      if (!running) return; // paused (off-screen / hidden tab) or reduced motion
      if (ev.type === 'pointermove' && ev.pointerType === 'touch') return; // touch: only taps
      const m = catEl.getScreenCTM?.();
      if (!m) return;
      const cx = m.e - 42 * m.c, cy = m.f - 42 * m.d; // head centre (0, -42) on screen
      const dx = ev.clientX - cx, dy = ev.clientY - cy;
      const r = Math.max(1, Math.hypot(dx, dy)), k = Math.min(1, r / 160); // full deflection beyond ~160 px
      aimX = (dx / r) * k; aimY = (dy / r) * k;
      aimAt = wall();
    };
    const pointerWin = host.ownerDocument.defaultView;
    if (!opts.reducedMotion && pointerWin) {
      pointerWin.addEventListener('pointermove', onPointer, { passive: true });
      pointerWin.addEventListener('pointerdown', onPointer, { passive: true });
    }
    const gaze = (p: typeof pose) => {
      if (opts.reducedMotion) { p.lookX = 0.15; p.lookY = -0.3; return p; } // static: a calm look up at the sky
      const now = wall();
      const tracking = now - aimAt < 3000;
      const tx = tracking ? aimX : p.lookX, ty = tracking ? aimY : p.lookY;
      if (!running) { gx = tx; gy = ty; gazeT = -1; } else {
        const dt = gazeT < 0 ? 0.016 : Math.min(0.1, (now - gazeT) / 1000);
        const a = 1 - Math.exp(-dt * (tracking ? 9 : 6));
        gx += (tx - gx) * a; gy += (ty - gy) * a;
        gazeT = now;
      }
      p.lookX = gx; p.lookY = gy;
      return p;
    };
    const trees = Array.from(root.querySelectorAll('[data-tree]'));
    const crowns = trees.map((t) => t.querySelector('[data-crown]')!);
    const treeIdx = trees.map((e) => Number(e.getAttribute('data-tree')));
    const drifts = Array.from(root.querySelectorAll('[data-drift]'));
    const leaves = Array.from(root.querySelectorAll('[data-leaf]'));
    const birds = Array.from(root.querySelectorAll('[data-bird]'));
    const flies = Array.from(root.querySelectorAll('[data-fly]'));
    const stars = Array.from(root.querySelectorAll('[data-star]'));
    const flick = root.querySelector('[data-flicker]');
    const strokeEls = Array.from(root.querySelectorAll('[data-s]'));
    const fillEls = Array.from(root.querySelectorAll('[data-f]'));
    const stopEls = Array.from(root.querySelectorAll('[data-sc]'));
    const dayEls = Array.from(root.querySelectorAll('[data-only="day"]'));
    const nightEls = Array.from(root.querySelectorAll('[data-only="night"]'));
    const win = WINDOWS.find((w) => w.open)!;
    let dashed: boolean | null = null;
    let purrUntil = -1;
    let purrTimer: ReturnType<typeof setTimeout> | null = null;
    const onPurr = (ev: Event) => {
      const ms = Number((ev as CustomEvent<{ ms?: number }>).detail?.ms) || 1500;
      purrUntil = wall() + ms;
      if (!running) {
        // no frame loop (paused / still): show the purr frame now and put the idle one back after
        apply(stateAt(clock, st));
        if (purrTimer) clearTimeout(purrTimer);
        purrTimer = setTimeout(() => { purrTimer = null; if (!disposed && !running) apply(stateAt(clock, st)); }, ms + 20);
      }
    };
    const doc = host.ownerDocument;
    doc.addEventListener(PURR_EVENT, onPurr);

    const set = (e: Element, a: string, v: string | number) => e.setAttribute(a, String(v));

    // ---- meadow strip: a canvas layer stacked over the SVG (or static SVG paths) ----
    const meadow = buildMeadow(detail);
    let mode = opts.meadow ?? (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent) ? 'svg' : 'canvas');
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let pen: Pen | null = null;
    let cw = 0, ch = 0, lastDraw = -1e9;
    if (mode === 'canvas') {
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      ctx = canvas.getContext('2d');
      if (ctx) { host.appendChild(canvas); pen = canvasPen(ctx); }
      else { canvas = null; mode = 'svg'; }
    }
    const sizeCanvas = () => {
      if (!canvas) return;
      const w = host.clientWidth, h = host.clientHeight;
      const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
      if (w === cw && h === ch && canvas.width === Math.round(w * dpr)) return;
      cw = w; ch = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    const drawCanvas = (t: number) => {
      if (!canvas || !ctx || !pen) return;
      sizeCanvas();
      if (!cw || !ch) return;
      const dpr = canvas.width / cw;
      // same mapping as the SVG (viewBox 0 TOP W H-TOP, xMidYMid slice)
      const k = Math.max(cw / W, ch / (H - TOP));
      const ox = (cw - W * k) / 2, oy = (ch - (H - TOP) * k) / 2 - TOP * k;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);
      ctx.lineCap = 'round';
      drawMeadow(meadow, pen, MEADOW_STYLE[theme], t);
      ctx.globalAlpha = 1;
    };
    const drawSvgMeadow = (t: number) => {
      const sp = svgPen();
      drawMeadow(meadow, sp, MEADOW_STYLE[theme], t);
      E.meadowSvg.innerHTML = sp.markup();
    };
    const ro = typeof ResizeObserver !== 'undefined' && canvas
      ? new ResizeObserver(() => { if (!running) drawCanvas(clock); })
      : null;
    ro?.observe(host);

    const apply = (s: RoofState) => {
      const night = theme === 'dark';
      set(E.trailClip, 'width', f1(s.trail));
      set(E.trailG, 'opacity', f2(s.trailA));
      set(E.craft, 'transform', `translate(${f1(s.craftX)} ${f1(s.craftY)})`);
      set(E.craft, 'opacity', f2(s.craftA));
      set(E.craftBody, 'transform', `rotate(${f1(s.craftRot)})`);
      set(E.cloud, 'transform', `translate(${f2(s.cloudX)} ${f2(s.cloudY)})`);
      set(E.brackets, 'transform', `translate(${f1(s.brX)} ${f1(s.brY)}) scale(${f2(s.brS)})`);
      set(E.brackets, 'opacity', f2(s.brA));
      if (dashed !== s.brDashed) {
        dashed = s.brDashed;
        if (dashed) E.brPath.setAttribute('stroke-dasharray', '2.5 2.5');
        else E.brPath.removeAttribute('stroke-dasharray');
      }
      set(E.pulse, 'cx', f1(s.craftX));
      set(E.pulse, 'cy', f1(s.craftY));
      set(E.pulse, 'r', f1(Math.max(1, s.pulseR)));
      set(E.pulse, 'opacity', f2(s.pulseA));
      set(E.dish, 'transform', `translate(${DISH.x} ${DISH.y}) rotate(${f1(s.dish)})`);
      if (night) {
        const L = f1(s.beamLen), wd = f1(s.beamLen * 0.075);
        set(E.beam, 'd', `M14 -2L${L} -${wd}L${L} ${wd}L14 2Z`);
        set(E.beam, 'transform', `translate(${DISH.x} ${DISH.y}) rotate(${f1(s.dish)})`);
        set(E.beam, 'opacity', f2(s.beamA));
        for (let i = 0; i < stars.length; i++) set(stars[i], 'opacity', f2(s.stars[i]));
        if (flick) set(flick, 'fill-opacity', f2(0.25 + 0.75 * s.flicker));
        for (let i = 0; i < flies.length; i++) {
          const o = 3 * i;
          set(flies[i], 'transform', `translate(${f1(s.flies[o])} ${f1(s.flies[o + 1])})`);
          set(flies[i], 'opacity', f2(0.15 + 0.85 * s.flies[o + 2]));
        }
      } else {
        for (let i = 0; i < birds.length; i++) {
          const o = 4 * i;
          set(birds[i], 'transform', `translate(${f1(s.birds[o])} ${f1(s.birds[o + 1])}) scale(1 ${f2(s.birds[o + 2])})`);
          set(birds[i], 'opacity', f2(s.birds[o + 3]));
        }
      }
      cat.set(gaze(catPose(clock, s.look, s.bat === 1, pose)), wall() < purrUntil);
      const c = s.curtain;
      set(E.curtain, 'd',
        `M${win.x + 1} ${win.y + 1}H${win.x + 7}Q${f1(win.x + 7 + 2.5 * c)} ${win.y + 7} ${f1(win.x + 6 + 4 * c)} ${win.y + 13}H${win.x + 1}Z`);
      for (let i = 0; i < trees.length; i++) {
        const tr = TREES[treeIdx[i]];
        set(trees[i], 'transform', `translate(${tr.x} ${tr.y}) skewX(${f2(s.skew[treeIdx[i]])})`);
        set(crowns[i], 'transform', `rotate(${f2(s.rock[treeIdx[i]])} 0 ${f1(-0.68 * tr.h)})`);
      }
      for (let i = 0; i < drifts.length; i++) set(drifts[i], 'transform', `translate(${f1(s.drift[i])} 0)`);
      for (let i = 0; i < leaves.length; i++) {
        const o = 4 * i;
        set(leaves[i], 'transform', `translate(${f1(s.leaves[o])} ${f1(s.leaves[o + 1])}) rotate(${f1(s.leaves[o + 2])})`);
        set(leaves[i], 'opacity', f2(s.leaves[o + 3]));
      }
    };

    const applyTheme = (th: Theme) => {
      theme = th;
      const pal = PALETTE[th];
      for (const e of strokeEls) e.setAttribute('stroke', pal[e.getAttribute('data-s')!]);
      for (const e of fillEls) e.setAttribute('fill', pal[e.getAttribute('data-f')!]);
      for (const e of stopEls) e.setAttribute('stop-color', pal[e.getAttribute('data-sc')!]);
      for (const e of dayEls) e.setAttribute('display', th === 'dark' ? 'none' : 'inline');
      for (const e of nightEls) e.setAttribute('display', th === 'dark' ? 'inline' : 'none');
      cat.night(th === 'dark');
      apply(stateAt(clock, st)); // night-only / day-only parts are only updated while shown
      if (mode === 'canvas') drawCanvas(clock); else drawSvgMeadow(clock);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!running || disposed) return;
      if (last >= 0) clock += Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;
      apply(stateAt(clock, st));
      if (now - lastDraw >= 32) { lastDraw = now; drawCanvas(clock); } // meadow at ~30 fps
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (disposed || opts.reducedMotion || running) return;
      running = true;
      last = -1; // resume where we paused: the first frame only sets the time reference
      raf = requestAnimationFrame(frame);
    };

    applyTheme(theme);
    start();

    return {
      setTheme(th) { if (!disposed) applyTheme(th === 'dark' ? 'dark' : 'light'); },
      pause() { running = false; cancel(); },
      resume() { start(); },
      dispose() {
        if (disposed) return;
        disposed = true;
        running = false;
        cancel();
        ro?.disconnect();
        doc.removeEventListener(PURR_EVENT, onPurr);
        pointerWin?.removeEventListener('pointermove', onPointer);
        pointerWin?.removeEventListener('pointerdown', onPointer);
        if (purrTimer) clearTimeout(purrTimer);
        canvas?.remove();
        root.remove();
      },
    };
  } catch (e) {
    running = false;
    disposed = true;
    cancel();
    svg?.remove();
    throw e;
  }
}

const narrowScreen = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(max-width: 599px)').matches;

export const mount: MountFn = (host, opts) =>
  mountWith(host, { ...opts, detail: narrowScreen() ? 'lite' : 'full' });
