// Home hero "Night shift on the roof" (lazy chunk, pure SVG, no three.js; runs on
// phones too). The maths is pure (./scene.ts); this file builds the SVG once and
// only updates attributes each frame. The poster script mounts this same code in
// jsdom (reduced motion) and serialises it, so poster and live hero match.
import type { AnimHandle, MountFn } from '../runtime';
import {
  ARC, BUILDING, CLOUD, CLUMPS, DISH, DRIFT, FIG, H, MOON_Y, N_BIRDS, STARS, STILL, TOP, TREES, W, WINDOWS,
  counts, createState, stateAt, type Clump, type Detail, type RoofState, type Tree,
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
      // meadow stems: day cobalt / warm grey washes; night teal and dark blue
      farS: night ? mix(p.sec, p.line, 0.35) : mix(p.sec, p.line, 0.22),
      midS: night ? mix(p.line, p.sec, 0.55) : mix(p.line, p.bg, 0.5),
      nearS: night ? mix(p.line, p.bg, 0.3) : mix(p.line, p.bg, 0.28),
      bloom: p.accent,
      bloom2: night ? mix(p.line, p.bg, 0.15) : mix(p.bg, p.line, 0.55),
      groundA: night ? mix(p.bg, p.sec, 0.3) : mix(p.bg, p.sec, 0.25),
      groundB: night ? mix(p.bg, '#05070c', 0.25) : mix(mix(p.bg, p.sec, 0.34), p.line, 0.04),
      treeS: night ? mix(p.sec, p.line, 0.35) : mix(p.sec, p.line, 0.3),
      leafy: night ? mix(p.bg, p.line, 0.3) : mix(p.bg, p.line, 0.32),
      // hospital sign: white cross on cobalt / teal (never red on white)
      signPlate: night ? mix(p.line, p.bg, 0.35) : p.line,
      signCross: night ? '#F2FFFC' : '#FFFFFF',
      signGlow: p.line,
      // figure
      hoodie: night ? mix(p.bg, p.line, 0.3) : mix(p.bg, p.line, 0.42),
      pants: night ? mix(p.sec, p.line, 0.3) : mix(p.line, '#1C1B19', 0.35),
      wood: night ? mix(p.bg, p.warm, 0.5) : mix(p.bg, '#C98B4F', 0.6),
      panel: night ? mix(p.bg, p.line, 0.35) : mix(p.bg, p.line, 0.25),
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
  'Night shift on a hospital roof: someone sits on a lookout platform with a ukulele beside them while a small dish tracks a spacecraft crossing the sky; a meadow of grasses sways in the wind below';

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
    s += `<g data-tree="${i}" transform="translate(${tr.x} ${tr.y})" data-s="treeS" stroke-width=".9">`;
    s += `<path stroke-width="1.2" d="${trunk}"/><path data-crown="${i}" data-f="leafy" fill-opacity=".28" d="${crown}"/></g>`;
  });
  return s;
}

// --------------------------------------------------------------- meadow ----

/** Ink for one clump, drawn from its base at (0, 0): thin stems plus (separately) flower heads. */
function clumpPaths(c: Clump): { stems: string; heads: string } {
  const r = rng(c.seed + 7);
  const h = c.h;
  let d = '', heads = '';
  // a stem is a quadratic curve; pt(s) samples it
  let P0x = 0, P1x = 0, P1y = 0, P2x = 0, P2y = 0;
  const stem = (o: number, hh: number, lean: number) => {
    P0x = o; P1x = o + lean * 0.15; P1y = -hh * 0.55; P2x = o + lean; P2y = -hh;
    d += `M${Math.round(o)} 0Q${Math.round(P1x)} ${Math.round(P1y)} ${Math.round(P2x)} ${Math.round(P2y)}`; // whole px: keeps posters small
  };
  const ptX = (u: number) => (1 - u) * (1 - u) * P0x + 2 * (1 - u) * u * P1x + u * u * P2x;
  const ptY = (u: number) => 2 * (1 - u) * u * P1y + u * u * P2y;
  const blade = (k: number) => stem((r() - 0.5) * 10, h * k * (0.5 + 0.5 * r()), (r() - 0.3) * h * 0.4);
  const ring = (x: number, y: number, rr: number) =>
    `M${fh(x - rr)} ${fh(y)}a${rr} ${rr} 0 1 0 ${fh(2 * rr)} 0a${rr} ${rr} 0 1 0 ${fh(-2 * rr)} 0`;

  switch (c.kind) {
    case 'grass': {
      const n = 4 + ((r() * 3) | 0);
      for (let i = 0; i < n; i++) blade(1);
      break;
    }
    case 'oat': {
      blade(0.6); blade(0.5);
      const n = 2 + ((r() * 2) | 0);
      for (let i = 0; i < n; i++) {
        stem((r() - 0.5) * 8, h * (0.8 + 0.2 * r()), (r() - 0.2) * h * 0.3);
        for (let j = 0; j < 5; j++) {
          const u = 0.7 + 0.065 * j, side = j % 2 ? 1 : -1;
          d += `M${fh(ptX(u))} ${fh(ptY(u))}q${fh(side * 2.2)} .6 ${fh(side * 2.4)} 3.6`;
        }
      }
      break;
    }
    case 'reed': {
      blade(0.7); blade(0.6); blade(0.5);
      stem((r() - 0.5) * 4, h, (r() - 0.3) * h * 0.15);
      const x = ptX(0.86), y = ptY(0.86);
      d += `M${fh(x)} ${fh(y - 5)}a1.6 5 0 0 1 0 10a1.6 5 0 0 1 0 -10M${fh(x)} ${fh(y - 5)}l${fh(P2x - x)} ${fh(P2y - y + 5)}`;
      break;
    }
    case 'umbel': {
      blade(0.5); blade(0.4);
      stem((r() - 0.5) * 4, h * (0.85 + 0.15 * r()), (r() - 0.3) * h * 0.2);
      const nx = P2x, ny = P2y;
      for (let i = 0; i < 5; i++) {
        const a = (-150 + (120 * i) / 4) * (Math.PI / 180), len = 6 + r() * 3;
        const ex = nx + len * Math.cos(a), ey = ny + len * Math.sin(a) * 0.7;
        d += `M${fh(nx)} ${fh(ny)}L${fh(ex)} ${fh(ey)}` + ring(ex, ey - 0.6, 0.9);
      }
      break;
    }
    case 'puff': {
      blade(0.45); blade(0.35);
      stem((r() - 0.5) * 4, h * (0.75 + 0.2 * r()), (r() - 0.3) * h * 0.2);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        d += `M${fh(P2x + 1.2 * Math.cos(a))} ${fh(P2y + 1.2 * Math.sin(a))}l${fh(3.4 * Math.cos(a))} ${fh(3.4 * Math.sin(a))}`;
      }
      break;
    }
    case 'fern': {
      stem(0, h * 0.8, h * 0.32);
      for (let j = 1; j < 9; j++) {
        const u = j / 9, L = (1 - u) * 6 + 1.4, x = ptX(u), y = ptY(u);
        d += `M${fh(x)} ${fh(y)}l${fh(-L)} ${fh(-L * 0.55)}M${fh(x)} ${fh(y)}l${fh(L * 0.9)} ${fh(-L * 0.7)}`;
      }
      blade(0.4);
      break;
    }
  }
  // wildflowers: a few thin stems with small round heads
  for (let i = 0; i < c.flowers; i++) {
    stem((r() - 0.5) * 12, h * (0.55 + 0.4 * r()), (r() - 0.3) * h * 0.25);
    heads += ring(P2x, P2y, 1.6 + r() * 0.8);
  }
  return { stems: d, heads };
}

const STEM_ROLE = ['farS', 'midS', 'nearS'] as const;
const STEM_W = [0.6, 0.75, 0.9];

function meadowMarkup(depth: 0 | 1 | 2, lite: boolean): string {
  let s = `<g data-s="${STEM_ROLE[depth]}" stroke-width="${STEM_W[depth]}">`;
  CLUMPS.forEach((c, i) => {
    if (c.depth !== depth || (lite && c.lite)) return;
    const { stems, heads } = clumpPaths(c);
    const tf = `transform="translate(${f1(c.x)} ${f1(c.y)})"`;
    const op = f2(0.6 + 0.4 * ((c.seed % 97) / 96)); // a little tonal depth between clumps
    s += `<path data-clump="${i}" ${tf} stroke-opacity="${op}" d="${stems}"/>`;
    if (heads) s += `<path data-bloom="${i}" ${tf} data-f="${c.seed % 3 ? 'bloom' : 'bloom2'}" stroke="none" fill-opacity="${depth === 0 ? 0.6 : 0.9}" d="${heads}"/>`;
  });
  return s + '</g>';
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
  // windows (mullions of the closed ones share one path)
  let mull = '';
  for (const w of WINDOWS) {
    const role = w.lit ? 'lit' : 'win';
    const extra = w.flicker ? ' data-flicker' : '';
    s += `<rect data-f="${role}" data-s="line" stroke-width=".8" stroke-opacity=".75" x="${w.x}" y="${w.y}" width="16" height="14" rx="1"${extra}/>`;
    if (w.open) {
      s += `<path data-r="curtain" data-f="curtain" data-s="line" stroke-width=".7" stroke-opacity=".6"/>`;
      s += `<path data-s="line" stroke-width=".7" stroke-opacity=".7" d="M${w.x + 1} ${w.y + 0.5}H${w.x + 15}"/>`;
    } else {
      mull += `M${w.x + 8} ${w.y}V${w.y + 14}`;
    }
  }
  s += `<path data-s="line" stroke-width=".6" stroke-opacity=".45" d="${mull}"/>`;
  // hospital sign: a bold white cross on a rounded cobalt / teal plate, a heartbeat under it
  s += `<rect data-f="signPlate" data-s="line" stroke-width="1" x="793" y="205" width="30" height="30" rx="7"/>`;
  s += `<path data-r="plus" data-f="signCross" d="M804.5 210h7v6.5h6.5v7h-6.5v6.5h-7v-6.5h-6.5v-7h6.5z"/>`;
  s += `<path data-s="signPlate" stroke-width="1.3" d="M790 245h9l3 -6 4 11 3.5 -9 2.5 4h12"/>`;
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
  let s = '';
  // lookout platform cantilevered off the roof edge
  s += `<path data-s="soft" stroke-width="1.1" d="M546 194V177M546 177H590M580 194V177"/>`;
  s += `<path data-f="roof" data-s="line" stroke-width="1.2" d="M540 194H590V198H540Z"/>`;
  s += `<path data-s="line" stroke-width="1" stroke-opacity=".7" d="M550 198L590 224M570 198L590 212"/>`;
  // the figure, drawn facing left in local units around the hip, then scaled up.
  // Limbs are ink tubes: a dark outline stroke with a coloured stroke on top.
  const tube = (r: string, role: string, d = '') =>
    `<path ${r ? `data-r="${r}"` : ''} data-s="line" stroke-width="2.9" d="${d}"/>` +
    `<path ${r ? `data-r="${r}i"` : ''} data-s="${role}" stroke-width="1.5" d="${d}"/>`;
  s += `<g transform="translate(${FIG.hipX} ${FIG.hipY}) scale(${FIG.scale})">`;
  s += tube('legB', 'pants');
  s += tube('legA', 'pants');
  // hoodie: body, hood behind the head, kangaroo pocket, drawstrings
  s += `<path data-f="hoodie" data-s="line" stroke-width="1" d="M5.5 0.6C7.4 -8 7.8 -15 6.2 -21.4Q3.4 -24.6 -1 -23.2Q-4.2 -21.2 -4.8 -16Q-5.6 -8 -5.2 0.6Z"/>`;
  s += `<path data-f="hoodie" data-s="line" stroke-width="1" d="M4.4 -22.6Q9.6 -27 7.6 -33.6Q5.6 -38 1.4 -37.4L3.6 -29Z"/>`;
  s += `<path data-s="line" stroke-width=".55" stroke-opacity=".7" d="M-4.6 -6.6Q0 -5.4 4 -6.8M-0.8 -22.6l-.4 4.2M0.9 -22.8l-.1 4"/>`;
  s += `<circle data-f="bg" data-s="line" stroke-width="1" cx="1" cy="-31" r="5.6"/>`;
  // hair cap drawn for a left-facing gaze; rotated with the gaze each frame
  const arc = (a: number) => `${f1(1 + 5.8 * Math.cos((a * Math.PI) / 180))} ${f1(-31 + 5.8 * Math.sin((a * Math.PI) / 180))}`;
  s += `<path data-r="hair" data-s="line" stroke-width="2.4" d="M${arc(258)}A5.6 5.6 0 0 1 ${arc(400)}"/>`;
  // ukulele resting across the lap, neck up and forward
  s += `<g transform="translate(4.5 -4.5) rotate(-138) scale(.78)">`;
  s += `<path data-s="line" stroke-width="2.6" d="M17 0H33"/><path data-s="wood" stroke-width="1.2" d="M17 0H33"/>`;
  s += `<rect data-f="wood" data-s="line" stroke-width="1" x="32" y="-2.2" width="6.5" height="4.4" rx="1.2"/>`;
  s += `<circle data-f="wood" data-s="line" stroke-width="1.1" cx="14" cy="0" r="4.4"/>`;
  s += `<circle data-f="wood" data-s="line" stroke-width="1.1" cx="6" cy="0" r="5.8"/>`;
  s += `<path data-s="line" stroke-width="1" d="M10.5 -4.3Q11.6 0 10.5 4.3"/><circle data-s="line" stroke-width=".9" cx="8.4" cy="0" r="1.6"/>`;
  s += `<path data-s="line" stroke-width=".4" stroke-opacity=".7" d="M3 -1H35M3 1H35"/></g>`;
  // arms: far one strums over the sound hole, near one frets the neck
  s += tube('', 'hoodie', 'M4.4 -20Q8.6 -13 6.6 -9.6L0 -9.4');
  s += tube('', 'hoodie', 'M-0.6 -20.4Q-5.6 -13.6 -6.8 -12.8L-9.4 -17.6');
  s += `</g>`;
  // dish (local frame: opens towards +x)
  s += `<g data-r="dish"><path data-f="roof" data-s="line" stroke-width="1.5" d="M3 -14Q-11 0 3 14Z"/>`;
  s += `<path data-s="line" stroke-width=".9" d="M3 -14L14 0L3 14M-4 0H14"/><circle data-f="accent" cx="14.5" cy="0" r="1.7"/><circle data-f="line" r="1.8"/></g>`;
  return s;
}

function markup(uid: string, nStars: number, nLeaves: number, lite: boolean): string {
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
  const L = 7, Q = 20; // bracket leg / half-size
  const brackets =
    `M${-Q} ${-Q + L}V${-Q}H${-Q + L}M${Q - L} ${-Q}H${Q}V${-Q + L}` +
    `M${Q} ${Q - L}V${Q}H${Q - L}M${-Q + L} ${Q}H${-Q}V${Q - L}`;

  return `<svg viewBox="0 ${TOP} ${W} ${H - TOP}" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="skyTop"/><stop offset=".72" data-sc="skyLow"/></linearGradient>
<linearGradient id="${uid}-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" data-sc="line" stop-opacity=".22"/><stop offset="1" data-sc="line" stop-opacity="0"/></linearGradient>
<radialGradient id="${uid}-halo"><stop offset="0" data-sc="halo" stop-opacity=".55"/><stop offset="1" data-sc="halo" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}-sign"><stop offset="0" data-sc="signGlow" stop-opacity=".4"/><stop offset="1" data-sc="signGlow" stop-opacity="0"/></radialGradient>
<linearGradient id="${uid}-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="groundA"/><stop offset="1" data-sc="groundB"/></linearGradient>
<radialGradient id="${uid}-warm"><stop offset="0" data-sc="lit" stop-opacity=".5"/><stop offset="1" data-sc="lit" stop-opacity="0"/></radialGradient>
<clipPath id="${uid}-trail"><rect data-r="trailClip" x="0" y="${TOP}" width="0" height="${H - TOP}"/></clipPath>
</defs>
<rect y="${TOP}" width="${W}" height="${H - TOP}" fill="url(#${uid}-sky)"/>
<g data-only="night"><g data-r="stars">${stars}</g>
<path data-f="moon" data-s="line" stroke-width="1.2" d="M914 ${MOON_Y - 14}A17 17 0 1 0 920 ${MOON_Y + 16}A13 13 0 1 1 914 ${MOON_Y - 14}Z"/></g>
<g data-only="day"><circle data-f="sun" data-s="soft" stroke-width="1" cx="905" cy="${MOON_Y}" r="15"/>
<circle data-s="soft" stroke-width=".8" stroke-opacity=".5" stroke-dasharray="1 5" cx="905" cy="${MOON_Y}" r="23"/></g>
${drift}
<path data-f="hill" data-s="soft" stroke-width="1" d="M-10 300C90 270 190 276 280 282S470 262 560 276L600 280V320H-10Z"/>
<path data-f="hill" data-s="soft" stroke-width=".9" d="M150 284V268H166V262H178V284M200 284V258H214V284M236 284V270H262V284M392 280V256H402V250H410V280M430 280V266H452V280"/>
${treeMarkup()}
<g data-r="trailG" clip-path="url(#${uid}-trail)"><path data-s="line" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray="0.1 7" d="${arcPath}"/></g>
<g data-only="night"><path data-r="beam" fill="url(#${uid}-beam)"/></g>
<g data-r="craft">
<circle data-only="night" fill="url(#${uid}-halo)" r="24"/>
<g data-r="craftBody">
<path data-f="panel" data-s="craft" stroke-width=".9" d="M-17 -4.5h10v9h-10zM7 -4.5h10v9h-10z"/>
<path data-s="craft" stroke-width=".55" d="M-13.7 -4.5v9M-10.3 -4.5v9M10.3 -4.5v9M13.7 -4.5v9M-17 0h10M7 0h10"/>
<path data-s="craft" stroke-width="1" d="M-7 0h3M4 0h3M0 -4v-3.6M-2.4 -8.4q2.4 1.8 4.8 0"/>
<rect data-f="craft" data-s="craft" stroke-width=".8" x="-4" y="-4" width="8" height="8" rx="1"/>
</g>
</g>
<g data-r="cloud"><path data-f="cloud" data-s="soft" stroke-width="1.1" d="${occl}"/>
<path data-s="soft" stroke-width=".9" d="M${CLOUD.cx - 34} ${CLOUD.base - 12}q14 -10 30 -4M${CLOUD.cx + 8} ${CLOUD.base - 26}q12 -8 26 -1"/></g>
<g data-only="day">${birds}</g>
<g data-only="night"><ellipse fill="url(#${uid}-warm)" cx="676" cy="249" rx="26" ry="18"/><ellipse fill="url(#${uid}-sign)" cx="808" cy="222" rx="34" ry="30"/></g>
${building()}
${platformAndFigure()}
<g data-r="brackets"><path data-r="brPath" data-s="accent" stroke-width="1.6" d="${brackets}"/></g>
<circle data-r="pulse" data-s="accent" stroke-width="1.4" r="10"/>
<path fill="url(#${uid}-ground)" data-s="soft" stroke-width=".8" stroke-opacity=".6" d="M-10 318C120 311 250 321 400 315S700 319 860 313S1000 317 1030 315V${H + 10}H-10Z"/>
${meadowMarkup(0, lite)}
${meadowMarkup(1, lite)}
<path fill="url(#${uid}-ground)" fill-opacity=".55" d="M-10 372C140 364 300 374 470 368S800 372 1030 366V${H + 10}H-10Z"/>
${meadowMarkup(2, lite)}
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
    host.insertAdjacentHTML('beforeend', markup(uid, n.stars, n.leaves, detail === 'lite'));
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
      curtain: el('curtain'), stars: el('stars'), legAi: el('legAi'), legBi: el('legBi'),
    };
    const clumps = Array.from(root.querySelectorAll('[data-clump]'));
    const clumpIdx = clumps.map((e) => Number(e.getAttribute('data-clump')));
    const blooms = Array.from(root.querySelectorAll('[data-bloom]'));
    const bloomIdx = blooms.map((e) => Number(e.getAttribute('data-bloom')));
    const trees = Array.from(root.querySelectorAll('[data-tree]'));
    const crowns = trees.map((t) => t.querySelector('[data-crown]')!);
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
      const ax = kx - 15 * Math.sin(r), ay = ky + 15 * Math.cos(r);
      return `M0 -0.6L${kx} ${ky}L${f1(ax)} ${f1(ay)}l${f1(-3.4 * Math.cos(r) - 0.4)} ${f1(-3.4 * Math.sin(r) + 0.5)}`;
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
      set(E.hair, 'transform', `rotate(${f1(s.gaze - 180)} 1 -31)`);
      const la = leg(-15, -1, s.legA), lb = leg(-13, 0.4, s.legB);
      set(E.legA, 'd', la); set(E.legAi, 'd', la);
      set(E.legB, 'd', lb); set(E.legBi, 'd', lb);
      const c = s.curtain;
      set(E.curtain, 'd',
        `M${win.x + 1} ${win.y + 1}H${win.x + 7}Q${f1(win.x + 7 + 2.5 * c)} ${win.y + 7} ${f1(win.x + 6 + 4 * c)} ${win.y + 13}H${win.x + 1}Z`);
      for (let i = 0; i < trees.length; i++) {
        const tr = TREES[treeIdx[i]];
        set(trees[i], 'transform', `translate(${tr.x} ${tr.y}) skewX(${f2(s.skew[treeIdx[i]])})`);
        set(crowns[i], 'transform', `rotate(${f2(s.rock[treeIdx[i]])} 0 ${f1(-0.68 * tr.h)})`);
      }
      for (let i = 0; i < clumps.length; i++) {
        const c = CLUMPS[clumpIdx[i]];
        set(clumps[i], 'transform', `translate(${f1(c.x)} ${f1(c.y)}) skewX(${f2(s.sway[clumpIdx[i]])})`);
      }
      for (let i = 0; i < blooms.length; i++) {
        const c = CLUMPS[bloomIdx[i]];
        set(blooms[i], 'transform', `translate(${f1(c.x)} ${f1(c.y)}) skewX(${f2(s.sway[bloomIdx[i]])})`);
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
