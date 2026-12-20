// Builds public/posters/<id>-{light,dark}.svg for the project icons: the icon's
// own frame(still), projected with the same camera rule as the WebGL renderer,
// so the poster -> live crossfade lines up.
// Run: node scripts/make-icon-posters.ts [id ...]   (optional --t=<seconds> --out=<dir>)
import { writeFileSync, mkdirSync } from 'node:fs';
import { Frame, camFor, project, projector, type IconDef, type IconInks } from '../src/anim/icons/kit.ts';
import { ICON_SCENES } from '../src/anim/icons/scenes.ts';

const W = 640, H = 400;
const PAL = {
  light: { p: '#2B3FA0', s: '#B8B0A0', a: '#E0674B', size: 1, alpha: 0.9, line: 0.85 },
  dark: { p: '#7FE3D0', s: '#2A3550', a: '#F2B66D', size: 1.35, alpha: 0.75, line: 0.8 },
} as const;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

function colour(ik: IconInks, theme: 'light' | 'dark', s: number, a: number) {
  const p = rgb(ik.p), sec = rgb(ik.s);
  let base: number[];
  if (s > 1.5) base = rgb(ik.inks[Math.round(s) - 2] ?? ik.p); // named ink slot
  else base = mix(p, theme === 'dark' ? mix(sec, p, 0.35) : sec, s);
  return toHex(mix(base, rgb(ik.a), a));
}
const q = (v: number, n: number) => Math.round(v * n) / n;

function svg(def: IconDef, theme: 'light' | 'dark', t: number) {
  const night = theme === 'dark';
  const P = PAL[theme];
  const ik: IconInks = def.style?.[theme] ?? { p: P.p, s: P.s, a: P.a, inks: [] };
  const sq = (v: number) => (v > 1.5 ? Math.round(v) : q(v, 4));
  const f = new Frame(def.maxPts, def.maxSegs);
  def.frame(t, f);
  const cam = camFor(def.view, W / H);
  const o = [0, 0, 0], o2 = [0, 0, 0];

  // Lines grouped by (colour, opacity) bucket.
  const lineBuckets = new Map<string, string[]>();
  for (let i = 0; i < f.ns; i++) {
    const S = f.sPos, C = f.sCol;
    const al = q(((C[6 * i + 2] + C[6 * i + 5]) / 2) * P.line * (night ? 1.15 : 1), 20);
    if (al < 0.03) continue;
    project(cam, W, H, S[6 * i], S[6 * i + 1], S[6 * i + 2], o);
    project(cam, W, H, S[6 * i + 3], S[6 * i + 4], S[6 * i + 5], o2);
    const key = `${colour(ik, theme, sq(C[6 * i]), q(C[6 * i + 1], 4))}|${Math.min(1, al)}`;
    const arr = lineBuckets.get(key) ?? [];
    arr.push(`M${f1(o[0])} ${f1(o[1])}L${f1(o2[0])} ${f1(o2[1])}`);
    lineBuckets.set(key, arr);
  }

  // Points as zero-length round-capped strokes, grouped by (colour, opacity, diameter).
  const ptBuckets = new Map<string, string[]>();
  const stride = Math.max(1, Math.ceil(f.np / 1300));
  for (let i = 0; i < f.np; i += stride) {
    const C = f.pCol;
    const al = q(Math.min(1, C[3 * i + 2] * P.alpha * (night ? 1.25 : 1)), 10);
    if (al < 0.05) continue;
    project(cam, W, H, f.pPos[3 * i], f.pPos[3 * i + 1], f.pPos[3 * i + 2], o);
    if (o[0] < -10 || o[0] > W + 10 || o[1] < -10 || o[1] > H + 10) continue;
    const d = q(f.pSize[i] * P.size * (H / 200) * (cam.dist / o[2]) * (night ? 0.62 : 0.82), 2);
    const key = `${colour(ik, theme, sq(C[3 * i]), q(C[3 * i + 1], 4))}|${al}|${Math.max(0.8, d)}`;
    const arr = ptBuckets.get(key) ?? [];
    arr.push(`M${f1(o[0])} ${f1(o[1])}h0`);
    ptBuckets.set(key, arr);
  }

  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="none" stroke-linecap="round">`);
  out.push(`<title>${def.title}</title>`);
  if (def.style?.paint) out.push(def.style.paint(theme, projector(def.view, W, H), W, H, `ip-${def.id}`));
  if (night) out.push(`<defs><filter id="g" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>`);
  const lines: string[] = [];
  for (const [key, ds] of lineBuckets) {
    const [c, a] = key.split('|');
    lines.push(`<path d="${ds.join('')}" stroke="${c}" stroke-opacity="${a}"/>`);
  }
  const pts: string[] = [], glow: string[] = [];
  for (const [key, ds] of ptBuckets) {
    const [c, a, d] = key.split('|');
    pts.push(`<path d="${ds.join('')}" stroke="${c}" stroke-opacity="${a}" stroke-width="${d}"/>`);
    // Night glow halo only for the larger points (keeps the file small).
    if (Number(d) >= 2.4 && Number(a) >= 0.3) glow.push(`<path d="${ds.join('')}" stroke="${c}" stroke-opacity="${a}" stroke-width="${f1(Number(d) * 2.4)}"/>`);
  }
  out.push(`<g stroke-width="1.1">${lines.join('')}</g>`);
  if (night && glow.length) out.push(`<g filter="url(#g)" opacity="0.6">${glow.join('')}</g>`);
  out.push(`<g>${pts.join('')}</g>`);
  out.push(`</svg>`);
  return out.join('\n');
}

const args = process.argv.slice(2);
const tArg = args.find((a) => a.startsWith('--t='));
const outArg = args.find((a) => a.startsWith('--out='));
const ids = args.filter((a) => !a.startsWith('--'));
const outDir = outArg ? new URL(`file:///${outArg.slice(6).replace(/\\/g, '/').replace(/\/?$/, '/')}`) : new URL('../public/posters/', import.meta.url);
mkdirSync(outDir, { recursive: true });
for (const def of ICON_SCENES) {
  if (ids.length && !ids.includes(def.id)) continue;
  for (const th of ['light', 'dark'] as const) {
    const s = svg(def, th, tArg ? Number(tArg.slice(4)) : def.still);
    writeFileSync(new URL(`${def.id}-${th}.svg`, outDir), s);
    console.log(`${def.id}-${th}.svg ${(s.length / 1024).toFixed(1)} KB`);
  }
}
