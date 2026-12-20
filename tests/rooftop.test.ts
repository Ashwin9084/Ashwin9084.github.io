// Home hero "night shift on the roof": pure SVG + JS. The maths is pure
// (rooftop/scene.ts); the mount (rooftop/hero.ts) builds one SVG and animates it.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CRAFT_KEYS, MAX_LEAVES, MAX_STARS, N_TREES, PASS, PERIOD, STILL, T, arcX, arcY, createState,
  insideCloud, phaseAt, stateAt, type RoofState,
} from '../src/anim/rooftop/scene';
import { PALETTE, mount, mountWith, needsWebgl } from '../src/anim/rooftop/hero';

const numbers = (s: RoofState): number[] => {
  const out: number[] = [];
  for (const [k, v] of Object.entries(s)) {
    if (typeof v === 'number') out.push(v);
    else if (v instanceof Float64Array) out.push(...v);
    else if (typeof v !== 'string' && typeof v !== 'boolean') throw new Error(`unexpected field ${k}`);
  }
  return out;
};

describe('rooftop scene (pure)', () => {
  it('has a 30–40 s craft loop and a poster still while tracking', () => {
    expect(PERIOD).toBeGreaterThanOrEqual(30);
    expect(PERIOD).toBeLessThanOrEqual(40);
    expect(PASS).toBeLessThan(PERIOD);
    expect(phaseAt(STILL)).toBe('tracking');
  });

  it('runs idle → acquiring → tracking → lost → reacquired → tracking → idle', () => {
    expect(phaseAt(0.5)).toBe('idle');
    expect(phaseAt(1.8)).toBe('acquiring');
    expect(phaseAt(5)).toBe('tracking');
    expect(phaseAt((T.lost + T.reacq) / 2)).toBe('lost');
    expect(phaseAt(T.reacq + 0.5)).toBe('reacquired');
    expect(phaseAt(T.reacq + T.pulse + 1)).toBe('tracking');
    expect(phaseAt(PASS + 3)).toBe('idle');
    expect(phaseAt(PERIOD + 5)).toBe('tracking'); // wraps
  });

  it('is lost exactly while the craft is behind the cloud, then re-acquires with a pulse', () => {
    const s = createState();
    // fully hidden for every sampled moment of the lost phase that precedes the craft re-emerging
    for (let t = T.lost + 0.01; t < T.hideEnd; t += 0.05) {
      stateAt(t, s);
      expect(s.phase).toBe('lost');
      expect(insideCloud(s.craftX, s.craftY, t)).toBe(true);
      expect(s.brDashed).toBe(true);
    }
    // before: tracking, solid brackets on the craft
    stateAt(T.lost - 1, s);
    expect(s.phase).toBe('tracking');
    expect(s.brDashed).toBe(false);
    expect(Math.hypot(s.brX - s.craftX, s.brY - s.craftY)).toBeLessThan(0.5);
    expect(insideCloud(s.craftX, s.craftY, T.lost - 1)).toBe(false);
    // while lost the brackets stay where the craft was lost; the craft moves on
    stateAt(T.hideEnd, s);
    expect(Math.hypot(s.brX - s.craftX, s.brY - s.craftY)).toBeGreaterThan(30);
    // re-acquired: out of the cloud, pulse visible, brackets back on the craft shortly after
    stateAt(T.reacq + 0.3, s);
    expect(s.phase).toBe('reacquired');
    expect(insideCloud(s.craftX, s.craftY, T.reacq + 0.3, -10)).toBe(false);
    expect(s.pulseA).toBeGreaterThan(0.2);
    expect(s.pulseR).toBeGreaterThan(9);
    stateAt(T.reacq + 0.8, s);
    expect(s.brDashed).toBe(false);
    expect(Math.hypot(s.brX - s.craftX, s.brY - s.craftY)).toBeLessThan(0.5);
  });

  it('dish points at the brackets while tracking and waits at the start while idle', () => {
    const s = createState();
    stateAt(STILL, s);
    const want = (Math.atan2(s.brY - 170, s.brX - 608) * 180) / Math.PI;
    expect(Math.abs(s.dish - want)).toBeLessThan(1e-6);
    const a = createState(), b = createState();
    stateAt(0.2, a); stateAt(PERIOD - 0.2, b);
    expect(Math.abs(a.dish - b.dish)).toBeLessThan(0.01);
  });

  it('craft follows the arc in the sky', () => {
    const s = createState();
    for (let t = 0; t < PASS; t += 0.5) {
      stateAt(t, s);
      expect(s.craftY).toBeLessThan(170);
      expect(s.craftX).toBeCloseTo(arcX(t / PASS), 6);
      expect(s.craftY).toBeCloseTo(arcY(t / PASS), 6);
    }
  });

  it('is deterministic and finite everywhere', () => {
    const a = createState(), b = createState();
    for (let t = 0; t < 3 * PERIOD; t += 0.173) {
      stateAt(t, a); stateAt(t, b);
      const na = numbers(a), nb = numbers(b);
      expect(na).toEqual(nb);
      for (const v of na) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('closes the craft loop (t ≈ t + PERIOD for the craft, brackets, dish and gaze)', () => {
    const a = createState(), b = createState();
    for (const t0 of [0, 1e-4, 5, STILL, 20, PERIOD - 1e-4]) {
      stateAt(t0, a); stateAt(t0 + PERIOD, b);
      for (const k of CRAFT_KEYS) expect(Math.abs(a[k] - b[k]), `${k}@${t0}`).toBeLessThan(1e-6);
      expect(a.phase).toBe(b.phase);
    }
    // and the end of one period runs into the start of the next without a visible jump
    // (the craft itself is parked, invisible, between passes)
    stateAt(0, a); stateAt(PERIOD - 1e-4, b);
    expect(a.craftA).toBe(0);
    expect(b.craftA).toBe(0);
    for (const k of ['dish', 'gaze', 'brA', 'beamA', 'trailA', 'pulseA'] as const) expect(Math.abs(a[k] - b[k]), k).toBeLessThan(0.05);
  });

  it('ambient motion is continuous (no snaps between nearby frames)', () => {
    const a = createState(), b = createState();
    for (let t = 0; t < 120; t += 0.7) {
      stateAt(t, a); stateAt(t + 1 / 60, b);
      for (let i = 0; i < N_TREES; i++) expect(Math.abs(a.skew[i] - b.skew[i])).toBeLessThan(0.2);
      expect(Math.abs(a.legA - b.legA)).toBeLessThan(0.2);
      expect(Math.abs(a.curtain - b.curtain)).toBeLessThan(0.2);
    }
  });

  it('stateAt writes into the given state (no new arrays)', () => {
    const s = createState();
    const refs = [s.skew, s.leaves, s.birds, s.stars, s.drift];
    stateAt(3, s); stateAt(13, s);
    expect([s.skew, s.leaves, s.birds, s.stars, s.drift]).toEqual(refs);
    refs.forEach((r, i) => expect([s.skew, s.leaves, s.birds, s.stars, s.drift][i]).toBe(r));
  });

  it('modules stay free of three.js and the DOM-free scene has no document access', () => {
    for (const f of ['src/anim/rooftop/hero.ts', 'src/anim/rooftop/scene.ts']) {
      const src = readFileSync(resolve(process.cwd(), f), 'utf8');
      expect(src, f).not.toMatch(/(from|import)\s*['"]three/);
    }
    expect(readFileSync(resolve(process.cwd(), 'src/anim/rooftop/scene.ts'), 'utf8')).not.toMatch(/document\.|window\./);
  });

  it('posters exist and are at most 80 KB', () => {
    for (const t of ['light', 'dark']) {
      const p = resolve(process.cwd(), `public/posters/rooftop-${t}.svg`);
      expect(statSync(p).size).toBeLessThanOrEqual(80 * 1024);
      expect(readFileSync(p, 'utf8')).toMatch(/^<svg xmlns/);
    }
  });
});

describe('rooftop mount (jsdom)', () => {
  let rafQueue: Map<number, FrameRequestCallback>;
  let nextId: number;
  let host: HTMLElement;
  const flush = (now: number) => {
    const cbs = [...rafQueue.values()];
    rafQueue.clear();
    cbs.forEach((cb) => cb(now));
  };

  beforeEach(() => {
    rafQueue = new Map(); nextId = 1;
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { const id = nextId++; rafQueue.set(id, cb); return id; }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => { rafQueue.delete(id); }));
    document.body.innerHTML = '<div class="host"></div>';
    host = document.querySelector('.host') as HTMLElement;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('is a non-WebGL animation', () => {
    expect(needsWebgl).toBe(false);
  });

  it('mount creates exactly one SVG of modest size and starts the loop', () => {
    const h = mount(host, { theme: 'light', reducedMotion: false });
    const svgs = host.querySelectorAll('svg');
    expect(svgs.length).toBe(1);
    expect(svgs[0].getAttribute('viewBox')).toBe('0 -86 1020 486');
    expect(host.querySelectorAll('*').length).toBeLessThanOrEqual(400);
    expect(host.querySelectorAll('[data-star]').length).toBe(MAX_STARS);
    expect(host.querySelectorAll('[data-leaf]').length).toBe(MAX_LEAVES);
    expect(rafQueue.size).toBe(1);
    h.dispose();
  });

  it('lite detail (narrow screens) draws fewer stars and leaves', () => {
    const h = mountWith(host, { theme: 'dark', reducedMotion: false, detail: 'lite' });
    expect(host.querySelectorAll('[data-star]').length).toBeLessThan(MAX_STARS);
    expect(host.querySelectorAll('[data-leaf]').length).toBeLessThan(MAX_LEAVES);
    h.dispose();
  });

  it('animates attributes in place without creating elements per frame', () => {
    const h = mount(host, { theme: 'light', reducedMotion: false });
    const count = host.querySelectorAll('*').length;
    const craft = host.querySelector('[data-r="craft"]')!;
    const tree = host.querySelector('[data-tree]')!;
    const before = [craft.getAttribute('transform'), tree.getAttribute('transform')];
    flush(1000); flush(3500);
    expect(host.querySelectorAll('*').length).toBe(count);
    expect(craft.getAttribute('transform')).not.toBe(before[0]);
    expect(tree.getAttribute('transform')).not.toBe(before[1]);
    expect(rafQueue.size).toBe(1);
    h.dispose();
  });

  it('pause stops RAF, resume restarts without jumping, dispose removes the SVG and is safe twice', () => {
    const h = mount(host, { theme: 'light', reducedMotion: false });
    flush(1000);
    const craft = host.querySelector('[data-r="craft"]')!;
    h.pause();
    expect(rafQueue.size).toBe(0);
    expect(cancelAnimationFrame).toHaveBeenCalled();
    const paused = craft.getAttribute('transform');
    h.resume();
    expect(rafQueue.size).toBe(1);
    flush(60_000); // a long gap while paused must not jump the clock
    expect(craft.getAttribute('transform')).toBe(paused);
    h.resume(); // resume while running does not double-schedule
    expect(rafQueue.size).toBe(1);
    h.dispose();
    expect(host.querySelector('svg')).toBeNull();
    expect(host.children.length).toBe(0);
    expect(rafQueue.size).toBe(0);
    expect(() => h.dispose()).not.toThrow();
    h.resume();
    expect(rafQueue.size).toBe(0);
  });

  it('reducedMotion renders one still frame without scheduling RAF', () => {
    const h = mount(host, { theme: 'dark', reducedMotion: true });
    expect(host.querySelectorAll('svg').length).toBe(1);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(Number(host.querySelector('[data-r="brackets"]')!.getAttribute('opacity'))).toBeGreaterThan(0.9);
    h.resume();
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    h.dispose();
  });

  it('setTheme recolours and swaps day/night parts without recreating elements', () => {
    const h = mount(host, { theme: 'light', reducedMotion: true });
    const svg = host.querySelector('svg')!;
    const count = host.querySelectorAll('*').length;
    const hair = host.querySelector('[data-r="dish"] path')!;
    const br = host.querySelector('[data-r="brPath"]')!;
    const night = host.querySelector('[data-only="night"]')!;
    const day = host.querySelector('[data-only="day"]')!;
    expect(hair.getAttribute('stroke')?.toLowerCase()).toBe('#2b3fa0');
    expect(br.getAttribute('stroke')?.toLowerCase()).toBe('#e0674b');
    expect(night.getAttribute('display')).toBe('none');
    h.setTheme('dark');
    expect(host.querySelector('svg')).toBe(svg);
    expect(host.querySelectorAll('*').length).toBe(count);
    expect(hair.getAttribute('stroke')?.toLowerCase()).toBe('#7fe3d0');
    expect(br.getAttribute('stroke')?.toLowerCase()).toBe('#f2b66d');
    expect(night.getAttribute('display')).toBe('inline');
    expect(day.getAttribute('display')).toBe('none');
    h.setTheme('light');
    expect(hair.getAttribute('stroke')?.toLowerCase()).toBe('#2b3fa0');
    h.dispose();
  });

  it('every colour role used in the SVG exists in both palettes', () => {
    const h = mount(host, { theme: 'light', reducedMotion: true });
    const roles = new Set<string>();
    for (const a of ['data-s', 'data-f', 'data-sc']) host.querySelectorAll(`[${a}]`).forEach((e) => roles.add(e.getAttribute(a)!));
    for (const r of roles) { expect(PALETTE.light[r], r).toMatch(/^#[0-9a-f]{6}$/i); expect(PALETTE.dark[r], r).toMatch(/^#[0-9a-f]{6}$/i); }
    h.dispose();
  });

  it('two mounts get distinct ids', () => {
    document.body.innerHTML = '<div class="a"></div><div class="b"></div>';
    const a = mount(document.querySelector('.a') as HTMLElement, { theme: 'light', reducedMotion: true });
    const b = mount(document.querySelector('.b') as HTMLElement, { theme: 'light', reducedMotion: true });
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    a.dispose(); b.dispose();
  });

  it('removes what it added if mount throws partway', () => {
    const spy = vi.spyOn(Element.prototype, 'querySelectorAll').mockImplementation(() => { throw new Error('boom'); });
    expect(() => mount(host, { theme: 'light', reducedMotion: false })).toThrow('boom');
    spy.mockRestore();
    expect(host.children.length).toBe(0);
    expect(rafQueue.size).toBe(0);
  });
});

describe('rooftop meadow strip (pure)', () => {
  it('is full: thousands of stems on desktop, far fewer on narrow screens, deterministic', async () => {
    const { buildMeadow } = await import('../src/anim/rooftop/meadow');
    const full = buildMeadow('full'), lite = buildMeadow('lite'), again = buildMeadow('full');
    expect(full.n).toBeGreaterThan(1200);
    expect(full.n).toBeLessThan(3000);
    expect(lite.n).toBeLessThan(full.n * 0.55);
    expect(Array.from(again.x)).toEqual(Array.from(full.x));
  });

  it('reads with depth: back rows small and dense, front rows tall and sparse', async () => {
    const { buildMeadow } = await import('../src/anim/rooftop/meadow');
    const m = buildMeadow('full');
    const back: number[] = [], front: number[] = [];
    for (let i = 0; i < m.n; i++) (m.d[i] < 0.2 ? back : m.d[i] > 0.8 ? front : []).push(m.h[i]);
    const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(mean(front)).toBeGreaterThan(4 * mean(back));
    expect(back.length).toBeGreaterThan(front.length);
  });

  it('front rows sway more than back rows (parallax) and the wind is continuous', async () => {
    const { buildMeadow, tipX } = await import('../src/anim/rooftop/meadow');
    const m = buildMeadow('full');
    let back = 0, front = 0, nb = 0, nf = 0;
    for (let i = 0; i < m.n; i++) {
      let lo = Infinity, hi = -Infinity;
      for (let t = 0; t < 12; t += 0.5) { const x = tipX(m, i, t); lo = Math.min(lo, x); hi = Math.max(hi, x); }
      if (m.d[i] < 0.2) { back += hi - lo; nb++; } else if (m.d[i] > 0.8) { front += hi - lo; nf++; }
      expect(Math.abs(tipX(m, i, 3) - tipX(m, i, 3 + 1 / 60))).toBeLessThan(1);
    }
    expect(front / nf).toBeGreaterThan(5 * (back / nb));
  });

  it('draws through a pen without allocating per stem: one stroke per band, sorted by band', async () => {
    const { buildMeadow, drawMeadow, BANDS } = await import('../src/anim/rooftop/meadow');
    const { MEADOW_STYLE } = await import('../src/anim/rooftop/hero');
    const m = buildMeadow('lite');
    let strokes = 0, moves = 0, dots = 0;
    const pen = { begin() {}, move() { moves++; }, quad() {}, dot() { dots++; }, stroke() { strokes++; }, fill() {} };
    drawMeadow(m, pen, MEADOW_STYLE.light, 5);
    expect(strokes).toBe(BANDS);
    expect(moves).toBeGreaterThanOrEqual(m.n);
    expect(dots).toBeGreaterThan(m.n * 0.3);
    for (let k = 1; k < m.n; k++) expect(m.band[m.order[k]]).toBeGreaterThanOrEqual(m.band[m.order[k - 1]]);
  });
});

describe('rooftop meadow canvas layer (jsdom with a stub 2D context)', () => {
  it('stacks a canvas over the SVG, draws at ~30 fps, follows the theme, and is removed on dispose', () => {
    const calls = { stroke: 0, arc: 0, clear: 0 };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, k) => {
        if (k === 'stroke') return () => { calls.stroke++; };
        if (k === 'arc') return () => { calls.arc++; };
        if (k === 'clearRect') return () => { calls.clear++; };
        return () => {};
      },
      set: () => true,
    });
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
    const raf = new Map<number, FrameRequestCallback>(); let id = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { raf.set(id, cb); return id++; });
    vi.stubGlobal('cancelAnimationFrame', (i: number) => { raf.delete(i); });
    document.body.innerHTML = '<div class="host"></div>';
    const host = document.querySelector('.host') as HTMLElement;
    Object.defineProperty(host, 'clientWidth', { value: 680 });
    Object.defineProperty(host, 'clientHeight', { value: 324 });
    const flush = (now: number) => { const cbs = [...raf.values()]; raf.clear(); cbs.forEach((cb) => cb(now)); };

    const h = mountWith(host, { theme: 'light', reducedMotion: false, meadow: 'canvas' });
    const canvas = host.querySelector('canvas')!;
    expect(canvas).not.toBeNull();
    expect(host.lastElementChild).toBe(canvas); // on top of the SVG
    expect(canvas.width).toBe(680);
    expect(host.querySelector('[data-r="meadowSvg"]')!.children.length).toBe(0);
    const first = calls.clear;
    expect(first).toBe(1); // drawn once on mount
    flush(1000); flush(1010); // second frame only 10 ms later: throttled
    expect(calls.clear).toBe(first + 1);
    flush(1050);
    expect(calls.clear).toBe(first + 2);
    expect(calls.stroke).toBeGreaterThan(0);
    expect(calls.arc).toBeGreaterThan(300);
    h.setTheme('dark');
    expect(calls.clear).toBe(first + 3); // redrawn in the new colours
    h.dispose();
    expect(host.querySelector('canvas')).toBeNull();
    expect(host.children.length).toBe(0);
    spy.mockRestore();
    vi.unstubAllGlobals();
  });
});
