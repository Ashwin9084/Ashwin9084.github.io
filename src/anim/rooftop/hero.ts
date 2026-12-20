// Home hero "Night shift on the roof" (lazy chunk, pure SVG, no three.js; runs on
// phones too). The maths is pure (./scene.ts); this file builds the SVG once and
// only updates attributes each frame. The poster script mounts this same code in
// jsdom (reduced motion) and serialises it, so poster and live hero match.
import type { AnimHandle, MountFn } from '../runtime';
import {
  ARC, BUILDING, CLOUD, DISH, DRIFT, FIG, H, N_BIRDS, STARS, STILL, TREES, W, WINDOWS,
  counts, createState, stateAt, type Detail, type RoofState, type Tree,
} from './scene.ts';
import { rng } from '../icons/kit.ts';

export const needsWebgl = false;

type Theme = 'light' | 'dark';

const BASE = {
  light: { line: '#2B3FA0', sec: '#B8B0A0', accent: '#E0674B', bg: '#ECE6D8', warm: '#E8A55A' },
  dark: { line: '#7FE3D0', sec: '#2A3550', accent: '#F2B66D', bg: '#111826', warm: '#F2B66D' },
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

/** Every colour in the hero, per theme, by role. Built from the site tokens. */
export const PALETTE: Record<Theme, Record<string, string>> = (() => {
  const out = {} as Record<Theme, Record<string, string>>;
  for (const th of ['light', 'dark'] as Theme[]) {
    const p = BASE[th], night = th === 'dark';
    out[th] = {
      line: p.line, sec: p.sec, accent: p.accent, bg: p.bg,
      skyTop: night ? mix(p.bg, '#05070c', 0.35) : p.bg,
      skyLow: night ? mix(p.bg, p.sec, 0.55) : mix(p.bg, '#F3E3C4', 0.55),
      soft: night ? mix(p.sec, p.line, 0.28) : mix(p.sec, p.line, 0.12), // distant / secondary ink
      hill: night ? mix(p.bg, p.sec, 0.42) : mix(p.bg, p.sec, 0.28),
      cloud: night ? mix(p.bg, p.sec, 0.32) : mix(p.bg, '#FFFFFF', 0.45),
      farS: night ? mix(p.sec, p.line, 0.2) : mix(p.sec, p.line, 0.1),
      midS: night ? mix(p.line, p.bg, 0.6) : mix(p.line, p.bg, 0.45),
      nearS: night ? mix(p.line, p.bg, 0.4) : mix(p.line, p.bg, 0.22),
      far: night ? mix(p.bg, p.sec, 0.75) : mix(p.bg, p.sec, 0.5),
      mid: night ? mix(p.bg, p.line, 0.08) : mix(mix(p.bg, p.sec, 0.22), p.line, 0.06),
      near: night ? mix(p.bg, p.line, 0.13) : mix(mix(p.bg, p.sec, 0.3), p.line, 0.13),
      face: night ? mix(p.bg, p.sec, 0.35) : mix(p.bg, '#FFFFFF', 0.35),
      side: night ? mix(p.bg, p.sec, 0.7) : mix(p.bg, p.sec, 0.35),
      roof: night ? mix(p.bg, p.sec, 0.5) : mix(p.bg, p.sec, 0.18),
      win: night ? mix(p.bg, '#05070c', 0.3) : mix(p.bg, p.line, 0.1),
      lit: night ? mix(p.bg, p.warm, 0.78) : mix(p.bg, p.line, 0.1),
      curtain: night ? mix(p.bg, p.warm, 0.3) : mix(p.bg, p.sec, 0.55),
      sun: mix(p.bg, '#F6C98A', 0.6),
      moon: mix(p.bg, p.line, 0.16),
      craft: night ? '#FFF4DC' : p.line,
      halo: night ? p.line : p.bg,
    };
  }
  return out;
})();

export const TITLE =
  'Night shift on a hospital roof: someone sits on a lookout platform with a ukulele beside them while a small dish tracks a spacecraft crossing the sky; trees sway in the wind below';

let seq = 0;
const f1 = (n: number) => Math.round(n * 10) / 10;
const f2 = (n: number) => Math.round(n * 100) / 100;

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
  if (tr.kind === 'pine') {
    const t = (k: number) => f1(-h * k);
    const x = (k: number) => f1(w * k);
    const crown =
      `M0 ${t(1)}Q${x(0.12)} ${t(0.86)} ${x(0.26)} ${t(0.7)}L${x(0.12)} ${t(0.7)}` +
      `Q${x(0.3)} ${t(0.55)} ${x(0.4)} ${t(0.42)}L${x(0.22)} ${t(0.42)}` +
      `Q${x(0.4)} ${t(0.26)} ${x(0.5)} ${t(0.14)}L${x(-0.5)} ${t(0.14)}` +
      `Q${x(-0.4)} ${t(0.26)} ${x(-0.22)} ${t(0.42)}L${x(-0.4)} ${t(0.42)}` +
      `Q${x(-0.3)} ${t(0.55)} ${x(-0.12)} ${t(0.7)}L${x(-0.26)} ${t(0.7)}` +
      `Q${x(-0.12)} ${t(0.86)} 0 ${t(1)}Z`;
    return { trunk: `M0 0V${t(0.18)}`, crown };
  }
  if (tr.kind === 'bush') {
    const crown = scallop(0, 0, w / 2, h, 5 + ((r() * 3) | 0), r, true);
    return { trunk: '', crown: crown + `M${f1(-w * 0.18)} ${f1(-h * 0.45)}q${f1(w * 0.08)} ${f1(-h * 0.18)} ${f1(w * 0.18)} 0` };
  }
  const ry = h * 0.4, cy = -h + ry, rx = w / 2;
  let crown = scallop(0, cy, rx, ry, 8 + ((r() * 4) | 0), r);
  // a couple of inner ink strokes for texture
  crown += `M${f1(-rx * 0.45)} ${f1(cy + ry * 0.25)}q${f1(rx * 0.22)} ${f1(-ry * 0.3)} ${f1(rx * 0.44)} ${f1(-ry * 0.05)}`;
  crown += `M${f1(rx * 0.05)} ${f1(cy - ry * 0.35)}q${f1(rx * 0.2)} ${f1(-ry * 0.2)} ${f1(rx * 0.38)} ${f1(ry * 0.05)}`;
  const top = f1(-h * 0.45);
  const trunk = `M0 0V${top}M0 ${f1(-h * 0.24)}L${f1(w * 0.14)} ${f1(-h * 0.44)}M0 ${f1(-h * 0.3)}L${f1(-w * 0.12)} ${f1(-h * 0.46)}`;
  return { trunk, crown };
}

const DEPTH_ROLE = ['far', 'mid', 'near'] as const;
const DEPTH_STROKE = [
  `data-s="farS" stroke-width="0.9"`,
  `data-s="midS" stroke-width="1"`,
  `data-s="nearS" stroke-width="1.2"`,
];

function treeMarkup(depth: 0 | 1 | 2): string {
  let s = '';
  TREES.forEach((tr, i) => {
    if (tr.depth !== depth) return;
    const { trunk, crown } = treePaths(tr);
    s += `<g data-tree="${i}" transform="translate(${f1(tr.x)} ${f1(tr.y)})" ${DEPTH_STROKE[depth]}>`;
    if (trunk) s += `<path d="${trunk}"/>`;
    s += `<path data-f="${DEPTH_ROLE[depth]}" d="${crown}"/></g>`;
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
  return `<path data-s="soft" stroke-width="1" d="${d}"/><path data-s="soft" stroke-width="1.6" d="${hd}"/>`;
}

function building(): string {
  const { x0, x1, roof, dx, dy } = BUILDING;
  const b = H + 10;
  let s = '';
  s += `<path data-f="side" data-s="line" stroke-width="1.2" d="M${x1} ${roof}L${x1 + dx} ${roof + dy}V${b}H${x1}Z"/>`;
  s += `<path data-f="face" data-s="line" stroke-width="1.3" d="M${x0} ${roof}H${x1}V${b}H${x0}Z"/>`;
  // floor lines on the side face
  s += `<path data-s="soft" stroke-width=".8" d="M${x1} 230l${dx} ${dy}M${x1} 260l${dx} ${dy}M${x1} 290l${dx} ${dy}"/>`;
  s += `<path data-f="roof" data-s="line" stroke-width="1.2" d="M${x0} ${roof}H${x1}L${x1 + dx} ${roof + dy}H${x0 + dx}Z"/>`;
  s += `<path data-s="line" stroke-width="2" d="M${x0 - 1} ${roof}H${x1 + 1}"/>`;
  s += helipad();
  // windows
  for (const w of WINDOWS) {
    const role = w.lit ? 'lit' : 'win';
    const extra = w.flicker ? ' data-flicker' : '';
    s += `<rect data-f="${role}" data-s="line" stroke-width=".8" stroke-opacity=".75" x="${w.x}" y="${w.y}" width="16" height="14" rx="1"${extra}/>`;
    if (w.open) {
      s += `<path data-r="curtain" data-f="curtain" data-s="line" stroke-width=".7" stroke-opacity=".6"/>`;
      s += `<path data-s="line" stroke-width=".7" stroke-opacity=".7" d="M${w.x + 1} ${w.y + 0.5}H${w.x + 15}"/>`;
    } else {
      s += `<path data-s="line" stroke-width=".6" stroke-opacity=".45" d="M${w.x + 8} ${w.y}V${w.y + 14}"/>`;
    }
  }
  // hospital sign: a plain plus on a small plate
  s += `<rect data-f="face" data-s="line" stroke-width="1.1" x="800" y="206" width="20" height="20" rx="3"/>`;
  s += `<path data-r="plus" data-s="line" stroke-width="2.6" d="M810 210V222M804 216H816"/>`;
  // back and side railing
  const [bx0, by0] = roofPt(x0, 1), [bx1, by1] = roofPt(x1, 1);
  let posts = '';
  for (let x = bx0 + 6; x < bx1; x += 24) posts += `M${f1(x)} ${by0}v-10`;
  s += `<path data-s="soft" stroke-width="1" d="M${bx0} ${by0 - 10}H${bx1}L${x1} ${roof - 10}${posts}M${bx1} ${by1}v-10M${x1 + 11} ${roof + dy / 2}v-10"/>`;
  // water tank on legs
  s += `<path data-s="line" stroke-width="1.1" d="M790 178V156M816 178V156M790 172L816 160M816 172L790 160"/>`;
  s += `<path data-f="face" data-s="line" stroke-width="1.2" d="M782 157V134L803 123L824 134V157Z"/>`;
  s += `<path data-s="soft" stroke-width=".9" d="M782 134H824M782 146H824"/>`;
  // dish mount
  s += `<path data-s="line" stroke-width="1.4" d="M${DISH.x} 193V${DISH.y + 2}M${DISH.x - 6} 194H${DISH.x + 6}M${DISH.x - 4} 194L${DISH.x} 186L${DISH.x + 4} 194"/>`;
  return s;
}

function platformAndFigure(): string {
  const { hipX, hipY, shX, shY, headX, headY, headR } = FIG;
  let s = '';
  // lookout platform cantilevered off the roof edge
  s += `<path data-s="soft" stroke-width="1.1" d="M544 194V177M544 177H590M567 194V177"/>`;
  s += `<path data-f="roof" data-s="line" stroke-width="1.2" d="M540 194H590V198H540Z"/>`;
  s += `<path data-s="line" stroke-width="1" stroke-opacity=".7" d="M550 198L590 224M570 198L590 212"/>`;
  // ukulele leaning on the rail post
  s += `<g transform="translate(577 195) rotate(-64)">`;
  s += `<path data-s="line" stroke-width="2" d="M17 0H33"/><rect data-f="bg" data-s="line" stroke-width="1" x="32" y="-2" width="6" height="4" rx="1"/>`;
  s += `<circle data-f="near" data-s="line" stroke-width="1.1" cx="14" cy="0" r="4.3"/>`;
  s += `<circle data-f="near" data-s="line" stroke-width="1.1" cx="6" cy="0" r="5.6"/>`;
  s += `<path data-s="line" stroke-width="1.1" d="M10.4 -4.2Q11.6 0 10.4 4.2"/><circle data-s="line" stroke-width=".9" cx="8.6" cy="0" r="1.5"/>`;
  s += `</g>`;
  // figure: back leg, front leg, torso, arms, head
  s += `<path data-r="legB" data-s="line" stroke-width="1.7" stroke-opacity=".6"/>`;
  s += `<path data-s="line" stroke-width="1.6" stroke-opacity=".6" d="M${shX + 1} ${shY + 2}L565 181L569 193.5"/>`;
  s += `<path data-s="line" stroke-width="1.9" d="M${hipX} ${hipY}Q${hipX + 4} ${hipY - 12} ${shX} ${shY}"/>`;
  s += `<path data-r="legA" data-s="line" stroke-width="1.9"/>`;
  s += `<path data-s="line" stroke-width="1.6" d="M${shX} ${shY + 2}L549 180.5L541 188"/>`;
  s += `<circle data-f="bg" data-s="line" stroke-width="1.7" cx="${headX}" cy="${headY}" r="${headR}"/>`;
  // hair cap drawn for a left-facing gaze; rotated with the gaze each frame
  const arc = (a: number) => `${f1(headX + (headR + 0.2) * Math.cos((a * Math.PI) / 180))} ${f1(headY + (headR + 0.2) * Math.sin((a * Math.PI) / 180))}`;
  s += `<path data-r="hair" data-s="line" stroke-width="3" d="M${arc(262)}A${headR} ${headR} 0 0 1 ${arc(408)}"/>`;
  // dish (local frame: opens towards +x)
  s += `<g data-r="dish"><path data-f="roof" data-s="line" stroke-width="1.5" d="M3 -14Q-11 0 3 14Z"/>`;
  s += `<path data-s="line" stroke-width=".9" d="M3 -14L14 0L3 14M-4 0H14"/><circle data-f="accent" cx="14.5" cy="0" r="1.7"/><circle data-f="line" r="1.8"/></g>`;
  return s;
}

function markup(uid: string, nStars: number, nLeaves: number): string {
  let stars = '';
  for (let i = 0; i < nStars; i++) {
    stars += `<circle data-star data-f="line" cx="${f1(STARS[5 * i])}" cy="${f1(STARS[5 * i + 1])}" r="${f2(STARS[5 * i + 2])}"/>`;
  }
  let leaves = '';
  for (let i = 0; i < nLeaves; i++) leaves += `<path data-leaf data-f="line" fill-opacity=".75" d="M-3.6 0Q0 -2.4 3.6 0Q0 2.4 -3.6 0Z"/>`;
  let birds = '';
  for (let i = 0; i < N_BIRDS; i++) birds += `<path data-bird data-s="line" stroke-width="1.3" d="M-7 -1Q-3.5 -4 0 0Q3.5 -4 7 -1"/>`;
  const r = rng(0xc10d);
  let drift = '';
  DRIFT.forEach((d, i) => {
    drift += `<path data-drift="${i}" data-f="cloud" data-s="soft" stroke-width="1" d="${scallop(0, d.y, d.w / 2, d.h, 5, r, true)}"/>`;
  });
  const occl = scallop(CLOUD.cx, CLOUD.base, CLOUD.rx + 4, CLOUD.ry + 3, 7, rng(0xc1), true);
  const arcPath = (() => {
    let d = '';
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      d += `${i ? 'L' : 'M'}${f1(ARC.x0 + (ARC.x1 - ARC.x0) * u)} ${f1(ARC.base - ARC.lift * Math.sin(Math.PI * u))}`;
    }
    return d;
  })();
  const L = 6, Q = 13; // bracket leg / half-size
  const brackets =
    `M${-Q} ${-Q + L}V${-Q}H${-Q + L}M${Q - L} ${-Q}H${Q}V${-Q + L}` +
    `M${Q} ${Q - L}V${Q}H${Q - L}M${-Q + L} ${Q}H${-Q}V${Q - L}`;

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="skyTop"/><stop offset=".72" data-sc="skyLow"/></linearGradient>
<linearGradient id="${uid}-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" data-sc="line" stop-opacity=".22"/><stop offset="1" data-sc="line" stop-opacity="0"/></linearGradient>
<radialGradient id="${uid}-halo"><stop offset="0" data-sc="halo" stop-opacity=".55"/><stop offset="1" data-sc="halo" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}-warm"><stop offset="0" data-sc="lit" stop-opacity=".5"/><stop offset="1" data-sc="lit" stop-opacity="0"/></radialGradient>
<clipPath id="${uid}-trail"><rect data-r="trailClip" x="0" y="0" width="0" height="${H}"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="url(#${uid}-sky)"/>
<g data-only="night"><g data-r="stars">${stars}</g>
<path data-f="moon" data-s="line" stroke-width="1.2" d="M914 58A17 17 0 1 0 920 88A13 13 0 1 1 914 58Z"/></g>
<g data-only="day"><circle data-f="sun" data-s="soft" stroke-width="1" cx="905" cy="72" r="15"/>
<circle data-s="soft" stroke-width=".8" stroke-opacity=".5" stroke-dasharray="1 5" cx="905" cy="72" r="23"/></g>
${drift}
<path data-f="hill" data-s="soft" stroke-width="1" d="M-10 300C90 270 190 276 280 282S470 262 560 276L600 280V320H-10Z"/>
<path data-f="hill" data-s="soft" stroke-width=".9" d="M150 284V268H166V262H178V284M200 284V258H214V284M236 284V270H262V284M392 280V256H402V250H410V280M430 280V266H452V280"/>
${treeMarkup(0)}
<g data-r="trailG" clip-path="url(#${uid}-trail)"><path data-s="line" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray="0.1 7" d="${arcPath}"/></g>
<g data-only="night"><path data-r="beam" fill="url(#${uid}-beam)"/></g>
<g data-r="craft">
<circle data-only="night" fill="url(#${uid}-halo)" r="16"/>
<g data-r="craftBody"><path data-s="craft" stroke-width="1.2" d="M-9 -3.5V3.5M-9 0H-3M3 0H9M9 -3.5V3.5M-6.5 -2.5L-6.5 2.5M6.5 -2.5L6.5 2.5"/><rect data-f="craft" x="-3" y="-2.2" width="6" height="4.4" rx="1"/></g>
</g>
<g data-r="cloud"><path data-f="cloud" data-s="soft" stroke-width="1.1" d="${occl}"/>
<path data-s="soft" stroke-width=".9" d="M${CLOUD.cx - 34} ${CLOUD.base - 12}q14 -10 30 -4M${CLOUD.cx + 8} ${CLOUD.base - 26}q12 -8 26 -1"/></g>
<g data-only="day">${birds}</g>
<g data-only="night"><ellipse fill="url(#${uid}-warm)" cx="676" cy="249" rx="26" ry="18"/></g>
${building()}
${platformAndFigure()}
<g data-r="brackets"><path data-r="brPath" data-s="accent" stroke-width="1.6" d="${brackets}"/></g>
<circle data-r="pulse" data-s="accent" stroke-width="1.4" r="10"/>
${treeMarkup(1)}
${treeMarkup(2)}
<g>${leaves}</g>
</svg>`;
}

export interface MountOpts { theme: Theme; reducedMotion: boolean; detail?: Detail; still?: number }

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
      pulse: el('pulse'), dish: el('dish'), hair: el('hair'), legA: el('legA'), legB: el('legB'),
      curtain: el('curtain'), stars: el('stars'),
    };
    const trees = Array.from(root.querySelectorAll('[data-tree]'));
    const treeIdx = trees.map((e) => Number(e.getAttribute('data-tree')));
    const drifts = Array.from(root.querySelectorAll('[data-drift]'));
    const leaves = Array.from(root.querySelectorAll('[data-leaf]'));
    const birds = Array.from(root.querySelectorAll('[data-bird]'));
    const stars = Array.from(root.querySelectorAll('[data-star]'));
    const flick = root.querySelector('[data-flicker]');
    const strokeEls = Array.from(root.querySelectorAll('[data-s]'));
    const fillEls = Array.from(root.querySelectorAll('[data-f]'));
    const stopEls = Array.from(root.querySelectorAll('[data-sc]'));
    const dayEls = Array.from(root.querySelectorAll('[data-only="day"]'));
    const nightEls = Array.from(root.querySelectorAll('[data-only="night"]'));
    const win = WINDOWS.find((w) => w.open)!;
    let dashed: boolean | null = null;

    const set = (e: Element, a: string, v: string | number) => e.setAttribute(a, String(v));
    const leg = (kx: number, ky: number, a: number) => {
      const r = (a * Math.PI) / 180;
      const ax = kx - 18 * Math.sin(r), ay = ky + 18 * Math.cos(r);
      return `M${FIG.hipX} ${FIG.hipY}L${kx} ${ky}L${f1(ax)} ${f1(ay)}l${f1(-4.5 * Math.cos(r) - 0.5)} ${f1(-4.5 * Math.sin(r) + 0.6)}`;
    };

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
      } else {
        for (let i = 0; i < birds.length; i++) {
          const o = 4 * i;
          set(birds[i], 'transform', `translate(${f1(s.birds[o])} ${f1(s.birds[o + 1])}) scale(1 ${f2(s.birds[o + 2])})`);
          set(birds[i], 'opacity', f2(s.birds[o + 3]));
        }
      }
      set(E.hair, 'transform', `rotate(${f1(s.gaze - 180)} ${FIG.headX} ${FIG.headY})`);
      set(E.legA, 'd', leg(537, 190, s.legA));
      set(E.legB, 'd', leg(540, 191.5, s.legB));
      const c = s.curtain;
      set(E.curtain, 'd',
        `M${win.x + 1} ${win.y + 1}H${win.x + 7}Q${f1(win.x + 7 + 2.5 * c)} ${win.y + 7} ${f1(win.x + 6 + 4 * c)} ${win.y + 13}H${win.x + 1}Z`);
      for (let i = 0; i < trees.length; i++) {
        const tr = TREES[treeIdx[i]];
        set(trees[i], 'transform', `translate(${tr.x} ${tr.y}) skewX(${f2(s.skew[treeIdx[i]])})`);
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
      apply(stateAt(clock, st)); // night-only / day-only parts are only updated while shown
    };

    const frame = (now: number) => {
      raf = 0;
      if (!running || disposed) return;
      if (last >= 0) clock += Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;
      apply(stateAt(clock, st));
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
