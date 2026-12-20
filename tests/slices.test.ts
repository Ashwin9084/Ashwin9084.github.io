import { describe, it, expect } from 'vitest';
import { sampleShape, shapeLayout, choreo, type ShapeId } from '../src/anim/slices/shapes';
import { timeline, phase, holdStart, CYCLE, ORDER, SHAPE_TO_PROJECT, CAPTIONS } from '../src/anim/slices/timeline';

const IDS: ShapeId[] = ['cheetah', 'docking', 'probe', 'surgery', 'slices', 'tiles'];
const N = 1500;

describe('sampleShape', () => {
  for (const id of IDS) {
    describe(id, () => {
      const a = sampleShape(id, N, 1);
      it('has length 3n', () => {
        expect(a).toBeInstanceOf(Float32Array);
        expect(a.length).toBe(3 * N);
      });
      it('stays within [-1, 1] and is finite', () => {
        for (const v of a) {
          expect(Number.isFinite(v)).toBe(true);
          expect(Math.abs(v)).toBeLessThanOrEqual(1);
        }
      });
      it('is deterministic per seed', () => {
        expect(Array.from(sampleShape(id, N, 1))).toEqual(Array.from(a));
      });
      it('differs for a different seed', () => {
        const b = sampleShape(id, N, 2);
        let diff = 0;
        for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
        expect(diff).toBeGreaterThan(1);
      });
      it('is not degenerate (spreads out in x and y)', () => {
        let minX = 9, maxX = -9, minY = 9, maxY = -9;
        for (let i = 0; i < N; i++) {
          minX = Math.min(minX, a[3 * i]); maxX = Math.max(maxX, a[3 * i]);
          minY = Math.min(minY, a[3 * i + 1]); maxY = Math.max(maxY, a[3 * i + 1]);
        }
        expect(maxX - minX).toBeGreaterThan(0.6);
        expect(maxY - minY).toBeGreaterThan(0.3);
      });
    });
  }
});

describe('shapeLayout / choreo', () => {
  it('group ranges are inside [0, n] and ordered', () => {
    for (const id of IDS) {
      const { a, b } = shapeLayout(id, N);
      for (const [s, e] of [a, b]) {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(e).toBeLessThanOrEqual(N);
        expect(e).toBeGreaterThanOrEqual(s);
      }
    }
  });
  it('docking has a chaser group that ends docked (zero offset) and a contact pulse', () => {
    const { a } = shapeLayout('docking', N);
    expect(a[1] - a[0]).toBeGreaterThan(0);
    const start = choreo('docking', 0);
    const end = choreo('docking', 1);
    expect(Math.hypot(...start.offA)).toBeGreaterThan(0.3);
    expect(Math.hypot(...end.offA)).toBeLessThan(1e-6);
    const pulses = [0.5, 0.75, 0.8, 0.9].map((h) => choreo('docking', h).pulse[3]);
    expect(Math.max(...pulses)).toBeGreaterThan(0.5);
  });
  it('surgery tracked points are accent and stick to the drifting field', () => {
    const s = choreo('surgery', 0.5);
    expect(s.accB).toBeGreaterThan(0.5);
    expect(Math.hypot(s.offB[0] - s.offA[0], s.offB[1] - s.offA[1])).toBeLessThan(0.1);
  });
});

describe('timeline', () => {
  it('cycle is 32 s in the order cheetah -> ... -> slices', () => {
    expect(CYCLE).toBe(32);
    expect(ORDER).toEqual(['cheetah', 'docking', 'probe', 'slices']);
  });
  it('holds on cheetah at t=0', () => {
    const t = timeline(0);
    expect(t.holding).toBe(true);
    expect(t.from).toBe('cheetah');
  });
  it('is mid-morph cheetah -> docking at 4 + 1.75 s', () => {
    const t = timeline(4 + 1.75);
    expect(t.holding).toBe(false);
    expect(t.from).toBe('cheetah');
    expect(t.to).toBe('docking');
    expect(Math.abs(t.progress - 0.5)).toBeLessThanOrEqual(0.15);
  });
  it('progress is eased and stays in [0, 1]', () => {
    for (let s = 0; s < 32; s += 0.1) {
      const p = timeline(s).progress;
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
    expect(timeline(4 + 0.35).progress).toBeLessThan(0.1);
  });
  it('holds docking for 6 s', () => {
    for (const s of [4 + 3.5 + 1, 4 + 3.5 + 5.9]) {
      const t = timeline(s);
      expect(t.holding).toBe(true);
      expect(t.from).toBe('docking');
      expect(t.to).toBe('docking');
    }
    expect(timeline(4 + 3.5 + 6.1).holding).toBe(false);
  });
  it('returns to cheetah after one cycle', () => {
    const t = timeline(32);
    expect(t.holding).toBe(true);
    expect(t.from).toBe('cheetah');
    expect(timeline(32 * 3 + 1.2)).toEqual(timeline(1.2));
  });
  it('last morph goes slices -> cheetah', () => {
    const t = timeline(32 - 1);
    expect(t.from).toBe('slices');
    expect(t.to).toBe('cheetah');
  });
  it('holdStart lands on a hold of that shape, and phase.h runs 0..1 over the hold', () => {
    for (const id of ORDER) {
      const t = timeline(holdStart(id) + 0.01);
      expect(t.holding).toBe(true);
      expect(t.from).toBe(id);
    }
    const ph = phase(holdStart('docking') + 3);
    expect(ph.h).toBeCloseTo(0.5, 5);
  });
  it('every shape maps to a project href and a caption', () => {
    expect(SHAPE_TO_PROJECT).toEqual({
      slices: '/projects/freehand', docking: '/projects/docking', probe: '/projects/simulator',
      surgery: '/projects/surgtrack', tiles: '/projects/prism', cheetah: '/lab',
    });
    for (const id of IDS) expect(CAPTIONS[id].length).toBeGreaterThan(5);
  });
});
