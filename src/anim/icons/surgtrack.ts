// SVG icon 'surgtrack' (lazy chunk, no three.js, runs on phones too). A
// stick-figure surgeon with a head camera works on a patient; the inset is the
// egocentric view with a 7x7 tracked point grid and a box on the field. The pose
// maths is pure (./surgtrack.scene.ts); this file builds the SVG once and only
// updates attributes each frame. The poster script mounts this same code in
// jsdom (reduced motion) and serialises it, so poster and live icon match.
import type { AnimHandle, MountFn } from '../runtime';
import { LAYOUT, N_PTS, PERIOD, STILL, createPose, poseAt, type SurgPose } from './surgtrack.scene.ts';

export const needsWebgl = false;

type Theme = 'light' | 'dark';
type Role = 'line' | 'sec' | 'accent' | 'bg' | 'gown' | 'drape' | 'drapeDk' | 'skin' | 'lamp' | 'bgTop' | 'bgLow' | 'wound' | 'tissue' | 'steel';

/** Colours: surgical-teal gowns and drapes, warm theatre light, a coral tracker. */
export const PALETTE: Record<Theme, Record<Role, string> & { insetFill: number; glow: boolean }> = {
  light: {
    line: '#2b4a5c', sec: '#9fb3bb', accent: '#ef5a3c', bg: '#fdf6ec', insetFill: 1, glow: false,
    gown: '#1f8f8a', drape: '#3fb3a8', drapeDk: '#23857c', skin: '#f0c3a0', lamp: '#ffd27a', bgTop: '#eaf6f3', bgLow: '#f8eedf',
    wound: '#e07a7a', tissue: '#f4b6a6', steel: '#7c8a94',
  },
  dark: {
    line: '#cfe6ec', sec: '#3c5560', accent: '#ff8a66', bg: '#0f1c22', insetFill: 1, glow: true,
    gown: '#3fd0c2', drape: '#1f6f6a', drapeDk: '#2a8f86', skin: '#e2ad8a', lamp: '#ffc964', bgTop: '#0c1a22', bgLow: '#1a1f2a',
    wound: '#c05b62', tissue: '#8a4a52', steel: '#a9b8c2',
  },
};

export const TITLE =
  'A stick-figure surgeon with a head camera; the inset shows the head-camera view where a 7 by 7 point grid and a box track the surgical field, lose it when the surgeon looks away, and re-find it with a heatmap';

let seq = 0;
const f1 = (n: number) => Math.round(n * 10) / 10;
const f2 = (n: number) => Math.round(n * 100) / 100;

function markup(uid: string): string {
  const I = LAYOUT.inset, S = LAYOUT.strip;
  const [bx, by] = LAYOUT.boxHalf;
  const c = 7, L = 15; // corner bracket inset / length
  const x0 = I.x + c, y0 = I.y + c, x1 = I.x + I.w - c, y1 = I.y + I.h - c;
  const brackets =
    `M${x0} ${y0 + L}V${y0}H${x0 + L}M${x1 - L} ${y0}H${x1}V${y0 + L}` +
    `M${x1} ${y1 - L}V${y1}H${x1 - L}M${x0 + L} ${y1}H${x0}V${y1 - L}`;
  const sx = (k: number) => f1(S.x0 + (S.x1 - S.x0) * k);
  const pts: string[] = [];
  for (let i = 0; i < N_PTS; i++) pts.push(`<circle data-pt data-f="accent" r="2.4"/>`);
  const R = LAYOUT.headR;
  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number) => `${f1(r * Math.cos((a * Math.PI) / 180))} ${f1(r * Math.sin((a * Math.PI) / 180))}`;
    return `M${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}`;
  };
  return `<svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid meet" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
<defs>
<clipPath id="${uid}-vb"><rect width="640" height="400"/></clipPath>
<clipPath id="${uid}-in"><rect x="${I.x}" y="${I.y}" width="${I.w}" height="${I.h}" rx="${I.r}"/></clipPath>
<radialGradient id="${uid}-heat"><stop offset="0" data-sc="accent" stop-opacity=".7"/><stop offset=".55" data-sc="accent" stop-opacity=".28"/><stop offset="1" data-sc="accent" stop-opacity="0"/></radialGradient>
<linearGradient id="${uid}-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="bgTop"/><stop offset="1" data-sc="bgLow"/></linearGradient>
<linearGradient id="${uid}-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-sc="lamp" stop-opacity=".55"/><stop offset="1" data-sc="lamp" stop-opacity="0"/></linearGradient>
<radialGradient id="${uid}-lampg"><stop offset="0" data-sc="lamp" stop-opacity=".8"/><stop offset="1" data-sc="lamp" stop-opacity="0"/></radialGradient>
<linearGradient id="${uid}-insbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" data-sc="drape"/><stop offset="1" data-sc="drapeDk"/></linearGradient>
<filter id="${uid}-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<g clip-path="url(#${uid}-vb)">
<rect width="640" height="400" fill="url(#${uid}-bg)"/>
<g transform="matrix(1.1 0 0 1.1 0 -40)">
<path fill="url(#${uid}-beam)" d="M126 44L176 44L250 278L60 278Z"/>
<ellipse fill="url(#${uid}-lampg)" cx="150" cy="40" rx="46" ry="22"/>
<path data-s="steel" stroke-width="1.4" d="M150 0V24M140 50h20"/>
<path data-s="steel" data-f="lamp" stroke-width="1.4" d="M124 44Q150 16 176 44Z"/>
<path data-s="sec" stroke-width="1.2" d="M8 356H336"/>
<path data-r="cone" data-f="line" fill-opacity=".08"/>
<path data-r="coneEdge" data-s="line" stroke-opacity=".5" stroke-width="1" stroke-dasharray="3 4"/>
<g data-r="asst" opacity=".72">
<path data-r="aBody" data-s="line" stroke-width="2"/>
<circle data-r="aHead" data-s="line" data-f="bg" stroke-width="2" r="12"/>
<path data-r="aArm" data-s="line" stroke-width="2"/>
</g>
<path data-s="steel" stroke-width="1.8" d="M18 284H284M24 284v6H278v-6M151 290V344M112 346H190"/>
<path data-f="drape" data-s="drapeDk" stroke-width="1.2" d="M58 284Q64 262 92 262H268Q282 264 284 284Z"/>
<circle data-s="line" data-f="skin" stroke-opacity=".8" stroke-width="1.8" cx="46" cy="270" r="10"/>
<path data-r="patient" data-s="drapeDk" stroke-opacity=".9" stroke-width="1.8"/>
<ellipse data-s="accent" stroke-width="1.3" cx="180" cy="266" rx="11" ry="2.6"/>
<path data-s="gown" stroke-width="3" d="M302 352L316 268L332 352M302 352h-9M332 352h-9"/>
<path data-r="torso" data-s="gown" stroke-width="3"/>
<path data-r="arm2" data-s="gown" stroke-width="3"/>
<path data-r="inst2" data-s="line" stroke-width="1.2"/>
<path data-r="arm1" data-s="gown" stroke-width="3"/>
<path data-r="inst1" data-s="line" stroke-width="1.2"/>
<g data-r="head">
<circle data-s="line" data-f="skin" stroke-width="2" r="${R}"/>
<path data-s="gown" stroke-width="3.6" d="${arc(55, 205, R)}"/>
<path data-s="sec" stroke-width="3" d="${arc(-80, -15, R - 1)}"/>
<g transform="translate(${f1((R + 2) * Math.cos(0.7))} ${f1((R + 2) * Math.sin(0.7))}) rotate(-5)">
<rect data-s="line" data-f="bg" stroke-width="1.4" x="-4.5" y="-3.2" width="9" height="6.4" rx="1.2"/>
<circle data-f="accent" cx="5.6" cy="0" r="1.6"/>
</g>
</g>
</g>
<rect data-s="line" fill="url(#${uid}-insbg)" data-inset stroke-opacity=".35" stroke-width="1" x="${I.x}" y="${I.y}" width="${I.w}" height="${I.h}" rx="${I.r}"/>
<g clip-path="url(#${uid}-in)">
<g data-r="field">
<ellipse data-s="drapeDk" data-f="tissue" fill-opacity=".9" stroke-width="1.4" rx="96" ry="62"/>
<ellipse data-s="wound" data-f="wound" fill-opacity=".75" stroke-width="1.5" rx="64" ry="40"/>
<path data-s="line" stroke-opacity=".45" stroke-width="1" d="M-44 -14Q-12 -26 34 -16M-50 6Q-46 18 -34 26M-22 30Q6 22 30 30M40 -4Q52 6 46 20M-8 -30Q10 -34 24 -28"/>
<path data-s="line" stroke-width="1.8" d="M-32 4Q0 -4 34 4"/>
<path data-s="steel" stroke-width="2.2" d="M170 30L58 -18M58 -18l-7 -1M58 -18l-3 -6"/>
<path data-r="vinst" data-s="steel" stroke-width="2.4"/>
<path data-r="vret" data-s="steel" stroke-width="2.4"/>
</g>
<g data-r="glow">
<ellipse fill="url(#${uid}-heat)" rx="88" ry="58"/>
<ellipse fill="url(#${uid}-heat)" cx="-14" cy="-5" rx="46" ry="28"/>
<ellipse fill="url(#${uid}-heat)" cx="20" cy="8" rx="30" ry="18"/>
</g>
<g data-r="acc">
<rect data-r="box" data-s="accent" stroke-width="1.7" width="${2 * bx}" height="${2 * by}" rx="4"/>
${pts.join('')}
</g>
</g>
<path data-s="bg" stroke-width="1.8" d="${brackets}"/>
<circle data-r="rec" data-f="accent" cx="${I.x + 18}" cy="${I.y + 18}" r="3.4"/>
<path data-s="sec" stroke-width="1.4" d="M${S.x0} ${S.y}H${S.x1}"/>
<path data-s="accent" stroke-opacity=".6" stroke-width="1.4" stroke-dasharray="2 4" d="M${sx(LAYOUT.lostSpan[0])} ${S.y}H${sx(LAYOUT.lostSpan[1])}"/>
<circle data-r="play" data-f="line" cy="${S.y}" r="3"/>
</g>
</svg>`;
}

export const mount: MountFn = (host, opts) => {
  const uid = `st${++seq}`;
  const pose: SurgPose = createPose();
  let svg: SVGSVGElement | null = null;
  let raf = 0, last = -1, clock = STILL, running = false, disposed = false;

  const cancel = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };

  try {
    host.insertAdjacentHTML('beforeend', markup(uid));
    svg = host.lastElementChild as SVGSVGElement;
    const root = svg;
    const el = (r: string) => {
      const e = root.querySelector(`[data-r="${r}"]`);
      if (!e) throw new Error(`surgtrack: missing ${r}`);
      return e;
    };
    const E = {
      cone: el('cone'), coneEdge: el('coneEdge'), patient: el('patient'), torso: el('torso'),
      arm1: el('arm1'), arm2: el('arm2'), inst1: el('inst1'), inst2: el('inst2'), head: el('head'),
      aHead: el('aHead'), aBody: el('aBody'), aArm: el('aArm'), field: el('field'), vinst: el('vinst'),
      vret: el('vret'), glow: el('glow'), acc: el('acc'), box: el('box'), rec: el('rec'), play: el('play'),
    };
    const strokeEls = Array.from(root.querySelectorAll('[data-s]'));
    const fillEls = Array.from(root.querySelectorAll('[data-f]'));
    const stopEls = Array.from(root.querySelectorAll('[data-sc]'));
    const insetEl = root.querySelector('[data-inset]');
    const ptEls = Array.from(root.querySelectorAll('[data-pt]'));
    const [bx, by] = LAYOUT.boxHalf;
    let dashed: boolean | null = null;

    const set = (e: Element, a: string, v: string | number) => e.setAttribute(a, String(v));

    const apply = (p: SurgPose) => {
      set(E.cone, 'd', `M${f1(p.camX)} ${f1(p.camY)}L${f1(p.coneAX)} ${f1(p.coneAY)}L${f1(p.coneBX)} ${f1(p.coneBY)}Z`);
      set(E.coneEdge, 'd', `M${f1(p.coneAX)} ${f1(p.coneAY)}L${f1(p.camX)} ${f1(p.camY)}L${f1(p.coneBX)} ${f1(p.coneBY)}`);
      set(E.patient, 'd', `M57 277Q104 ${f1(257 - p.breath)} 150 268Q214 272 268 278l5 -9`);
      set(E.torso, 'd', `M${f1(p.headX)} ${f1(p.headY)}L${f1(p.neckX)} ${f1(p.neckY)}L316 268`);
      set(E.arm1, 'd', `M${f1(p.shX)} ${f1(p.shY)}L${f1(p.el1X)} ${f1(p.el1Y)}L${f1(p.hand1X)} ${f1(p.hand1Y)}`);
      set(E.arm2, 'd', `M${f1(p.shX + 4)} ${f1(p.shY + 2)}L${f1(p.el2X)} ${f1(p.el2Y)}L${f1(p.hand2X)} ${f1(p.hand2Y)}`);
      set(E.inst1, 'd', `M${f1(p.hand1X)} ${f1(p.hand1Y)}L${f1(p.tip1X)} ${f1(p.tip1Y)}`);
      set(E.inst2, 'd', `M${f1(p.hand2X)} ${f1(p.hand2Y)}L${f1(p.tip2X)} ${f1(p.tip2Y)}`);
      set(E.head, 'transform', `translate(${f1(p.headX)} ${f1(p.headY)}) rotate(${f1(p.gaze)})`);
      set(E.aHead, 'cx', f1(p.aHeadX));
      set(E.aHead, 'cy', f1(p.aHeadY));
      set(E.aBody, 'd', `M${f1(p.aHeadX + 2)} ${f1(p.aHeadY + 12)}L${f1(p.aShX)} ${f1(p.aShY)}L114 284`);
      set(E.aArm, 'd',
        `M${f1(p.aShX)} ${f1(p.aShY)}L${f1(p.aElX)} ${f1(p.aElY)}L${f1(p.aHandX)} ${f1(p.aHandY)}` +
        `L${f1(p.aTipX)} ${f1(p.aTipY)}l1 4`);
      set(E.field, 'transform', `translate(${f1(p.fieldX)} ${f1(p.fieldY)})`);
      set(E.vinst, 'd', `M150 110L${f1(p.instX)} ${f1(p.instY)}m0 0l-7 2m7 -2l-4 6`);
      const rx = -150 + 96 * p.retract, ry = 120 - 96 * p.retract;
      set(E.vret, 'd', `M-170 140L${f1(rx)} ${f1(ry)}l6 -8`);
      set(E.vret, 'opacity', f2(p.retract));
      set(E.glow, 'transform', `translate(${f1(p.fieldX)} ${f1(p.fieldY)})`);
      set(E.glow, 'opacity', f2(p.glow));
      set(E.box, 'x', f1(p.boxX - bx));
      set(E.box, 'y', f1(p.boxY - by));
      set(E.box, 'opacity', f2(p.boxAlpha));
      if (dashed !== p.boxDashed) {
        dashed = p.boxDashed;
        if (dashed) E.box.setAttribute('stroke-dasharray', '6 5');
        else E.box.removeAttribute('stroke-dasharray');
      }
      const P = p.pts;
      for (let i = 0; i < ptEls.length; i++) {
        const e = ptEls[i], o = 4 * i;
        set(e, 'cx', f1(P[o]));
        set(e, 'cy', f1(P[o + 1]));
        set(e, 'opacity', f2(P[o + 2]));
        set(e, 'r', f2(2.4 * P[o + 3]));
      }
      set(E.rec, 'opacity', p.rec);
      set(E.play, 'cx', f1(LAYOUT.strip.x0 + (LAYOUT.strip.x1 - LAYOUT.strip.x0) * p.play));
    };

    const applyTheme = (th: Theme) => {
      const pal = PALETTE[th];
      for (const e of strokeEls) e.setAttribute('stroke', pal[e.getAttribute('data-s') as Role]);
      for (const e of fillEls) e.setAttribute('fill', pal[e.getAttribute('data-f') as Role]);
      for (const e of stopEls) e.setAttribute('stop-color', pal[e.getAttribute('data-sc') as Role]);
      insetEl?.setAttribute('fill-opacity', String(pal.insetFill));
      for (const e of [E.acc, E.rec]) {
        if (pal.glow) e.setAttribute('filter', `url(#${uid}-glow)`);
        else e.removeAttribute('filter');
      }
    };

    const render = (t: number) => apply(poseAt(t, pose));

    const frame = (now: number) => {
      raf = 0;
      if (!running || disposed) return;
      if (last >= 0) clock = (clock + Math.min(0.25, Math.max(0, (now - last) / 1000))) % PERIOD;
      last = now;
      render(clock);
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (disposed || opts.reducedMotion || running) return;
      running = true;
      last = -1; // resume from where we paused: first frame only sets the clock reference
      raf = requestAnimationFrame(frame);
    };

    applyTheme(opts.theme);
    render(STILL);
    start();

    const handle: AnimHandle = {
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
    return handle;
  } catch (e) {
    running = false;
    disposed = true;
    cancel();
    svg?.remove();
    throw e;
  }
};
