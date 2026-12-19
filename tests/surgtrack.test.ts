// SurgTrack icon: pure SVG + JS (no three.js). The timeline/pose maths is pure
// (surgtrack.scene.ts); the mount (surgtrack.ts) builds one SVG and animates it.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PERIOD, STILL, N_PTS, createPose, poseAt, phaseAt } from '../src/anim/icons/surgtrack.scene';
import { mount, needsWebgl } from '../src/anim/icons/surgtrack';

const numbers = (p: ReturnType<typeof createPose>): number[] => {
  const out: number[] = [];
  for (const [k, v] of Object.entries(p)) {
    if (k === 'play') continue; // the timeline playhead wraps by design
    if (typeof v === 'number') out.push(v);
    else if (v instanceof Float64Array) out.push(...v);
    else if (typeof v !== 'string' && typeof v !== 'boolean') throw new Error(`unexpected field ${k}`);
  }
  return out;
};

describe('surgtrack scene (pure)', () => {
  it('has a 10–12 s loop and a still inside the tracking phase', () => {
    expect(PERIOD).toBeGreaterThanOrEqual(10);
    expect(PERIOD).toBeLessThanOrEqual(12);
    expect(phaseAt(STILL)).toBe('tracking');
    expect(N_PTS).toBe(49);
  });

  it('runs tracking → lost → relocalising → locked', () => {
    expect(phaseAt(0.5)).toBe('tracking');
    expect(phaseAt(2.5)).toBe('tracking');
    expect(phaseAt(5)).toBe('lost');
    expect(phaseAt(7.2)).toBe('relocalising');
    expect(phaseAt(9.5)).toBe('locked');
    expect(phaseAt(PERIOD + 0.5)).toBe('tracking'); // wraps
  });

  it('pose reflects the story beats', () => {
    const p = createPose();
    poseAt(1, p);
    expect(p.phase).toBe('tracking');
    expect(p.boxDashed).toBe(false);
    expect(p.glow).toBeLessThan(0.01);
    const trackedField = [p.fieldX, p.fieldY];
    let meanA = 0;
    for (let i = 0; i < N_PTS; i++) meanA += p.pts[4 * i + 2] / N_PTS;
    expect(meanA).toBeGreaterThan(0.9);

    poseAt(5.2, p); // looking away
    expect(p.phase).toBe('lost');
    expect(p.boxDashed).toBe(true);
    expect(Math.abs(p.gaze - p.baseGaze)).toBeGreaterThan(40);
    expect(Math.hypot(p.fieldX - trackedField[0], p.fieldY - trackedField[1])).toBeGreaterThan(150); // field slid out
    meanA = 0;
    for (let i = 0; i < N_PTS; i++) meanA += p.pts[4 * i + 2] / N_PTS;
    expect(meanA).toBeLessThan(0.5);

    poseAt(7.5, p); // relocaliser heatmap
    expect(p.phase).toBe('relocalising');
    expect(p.glow).toBeGreaterThan(0.5);

    poseAt(9.5, p);
    expect(p.phase).toBe('locked');
    expect(p.boxDashed).toBe(false);
    expect(Math.hypot(p.boxX - p.fieldX, p.boxY - p.fieldY)).toBeLessThan(1);
    for (let i = 0; i < N_PTS; i++) expect(p.pts[4 * i + 2]).toBeGreaterThan(0.95);
  });

  it('is deterministic and finite everywhere', () => {
    const a = createPose(), b = createPose();
    for (let t = 0; t < PERIOD; t += 0.137) {
      poseAt(t, a); poseAt(t, b);
      const na = numbers(a), nb = numbers(b);
      expect(na).toEqual(nb);
      for (const v of na) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('closes the loop (t=0 ≈ t=PERIOD)', () => {
    const a = createPose(), b = createPose();
    poseAt(0, a); poseAt(PERIOD - 1e-4, b);
    const na = numbers(a), nb = numbers(b);
    expect(na.length).toBe(nb.length);
    for (let i = 0; i < na.length; i++) expect(Math.abs(na[i] - nb[i]), `#${i}`).toBeLessThan(0.05);
    expect(a.boxDashed).toBe(b.boxDashed);
  });

  it('poseAt does not allocate new arrays (writes into the given pose)', () => {
    const p = createPose();
    const pts = p.pts;
    poseAt(3, p); poseAt(6, p);
    expect(p.pts).toBe(pts);
  });

  it('modules stay free of three.js', () => {
    for (const f of ['src/anim/icons/surgtrack.ts', 'src/anim/icons/surgtrack.scene.ts']) {
      const src = readFileSync(resolve(process.cwd(), f), 'utf8');
      expect(src, f).not.toMatch(/(from|import)\s*['"]three/);
      expect(src, f).not.toMatch(/from\s*['"]\.\/gl/);
    }
  });
});

describe('surgtrack mount (jsdom)', () => {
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
    document.body.innerHTML = '<div class="host" style="width:320px;height:200px"></div>';
    host = document.querySelector('.host') as HTMLElement;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('is a non-WebGL icon', () => {
    expect(needsWebgl).toBe(false);
  });

  it('mount creates exactly one scaled SVG and starts the loop', () => {
    const h = mount(host, { theme: 'light', reducedMotion: false });
    const svgs = host.querySelectorAll('svg');
    expect(svgs.length).toBe(1);
    expect(svgs[0].getAttribute('viewBox')).toBe('0 0 640 400');
    expect(svgs[0].getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(host.querySelectorAll('[data-pt]').length).toBe(49);
    expect(rafQueue.size).toBe(1);
    h.dispose();
  });

  it('animates attributes in place without creating elements per frame', () => {
    const h = mount(host, { theme: 'light', reducedMotion: false });
    const count = host.querySelectorAll('*').length;
    const head = host.querySelector('[data-r="head"]')!;
    const before = head.getAttribute('transform');
    flush(1000); flush(3500); // first frame sets the clock, second advances 2.5 s
    expect(host.querySelectorAll('*').length).toBe(count);
    expect(head.getAttribute('transform')).not.toBe(before);
    expect(rafQueue.size).toBe(1);
    h.dispose();
  });

  it('pause stops RAF, resume restarts without jumping, dispose removes the SVG and is safe twice', () => {
    const h = mount(host, { theme: 'light', reducedMotion: false });
    flush(1000);
    const head = host.querySelector('[data-r="head"]')!;
    h.pause();
    expect(rafQueue.size).toBe(0);
    expect(cancelAnimationFrame).toHaveBeenCalled();
    const paused = head.getAttribute('transform');
    h.resume();
    expect(rafQueue.size).toBe(1);
    flush(60_000); // long gap while paused must not jump the clock
    expect(head.getAttribute('transform')).toBe(paused);
    h.resume(); // resume while running does not double-schedule
    expect(rafQueue.size).toBe(1);
    h.dispose();
    expect(host.querySelector('svg')).toBeNull();
    expect(rafQueue.size).toBe(0);
    expect(() => h.dispose()).not.toThrow();
    h.resume(); // no-op after dispose
    expect(rafQueue.size).toBe(0);
  });

  it('reducedMotion renders one still frame without scheduling RAF', () => {
    const h = mount(host, { theme: 'dark', reducedMotion: true });
    expect(host.querySelectorAll('svg').length).toBe(1);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    const pts = host.querySelectorAll('[data-pt]');
    expect(Number(pts[0].getAttribute('opacity'))).toBeGreaterThan(0.9); // tracking state
    h.resume();
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    h.dispose();
  });

  it('setTheme swaps colours without recreating elements', () => {
    const h = mount(host, { theme: 'light', reducedMotion: true });
    const torso = host.querySelector('[data-r="torso"]')!;
    const pt = host.querySelector('[data-pt]')!;
    const svg = host.querySelector('svg')!;
    expect(torso.getAttribute('stroke')?.toLowerCase()).toBe('#2b3fa0');
    expect(pt.getAttribute('fill')?.toLowerCase()).toBe('#e0674b');
    h.setTheme('dark');
    expect(host.querySelector('svg')).toBe(svg);
    expect(host.querySelector('[data-r="torso"]')).toBe(torso);
    expect(torso.getAttribute('stroke')?.toLowerCase()).toBe('#7fe3d0');
    expect(pt.getAttribute('fill')?.toLowerCase()).toBe('#f2b66d');
    h.setTheme('light');
    expect(torso.getAttribute('stroke')?.toLowerCase()).toBe('#2b3fa0');
    h.dispose();
  });

  it('two mounts get distinct gradient/filter ids', () => {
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
