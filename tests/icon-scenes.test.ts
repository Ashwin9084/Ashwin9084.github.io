// Pure-scene checks for every icon in src/anim/icons/scenes.ts (new scenes are
// covered automatically): capacity never clips, positions stay finite, and the
// loop closes without a pop at the wrap.
import { describe, it, expect } from 'vitest';
import { Frame } from '../src/anim/icons/kit';
import { ICON_SCENES } from '../src/anim/icons/scenes';
import { ICONS } from '../src/anim/registry';
import { DOCKING_DOTS, DOCKING_TOUR } from '../src/anim/icons/docking.scene';

const STEPS = 200;

/** Visible "ink" of a frame: total point + segment alpha. */
function ink(f: Frame) {
  let s = 0;
  for (let i = 0; i < f.np; i++) s += f.pCol[3 * i + 2];
  for (let i = 0; i < f.ns; i++) s += (f.sCol[6 * i + 2] + f.sCol[6 * i + 5]) / 2;
  return s;
}

describe('ICON_SCENES', () => {
  it('lists the WebGL scenes implemented so far (5a + 5b)', () => {
    expect(ICON_SCENES.length).toBeGreaterThanOrEqual(6);
    const ids = ICON_SCENES.map((d) => d.id);
    for (const id of ['docking', 'freehand', 'prism', 'simulator', 'odgclip', 'discovery']) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('docking story', () => {
  const def = ICON_SCENES.find((d) => d.id === 'docking')!;
  it('tours the faces slowly: each station holds at least 1.5 s and scans only its own face', () => {
    const T = DOCKING_TOUR;
    expect(T.stations).toBeGreaterThanOrEqual(5);
    expect(T.HOLD).toBeGreaterThanOrEqual(1.5);
    expect(T.MOVE).toBeGreaterThanOrEqual(1.5);
    const all = new Set<unknown>();
    for (let i = 0; i < T.stations; i++) {
      const list = T.faceDots[i], n = T.faceOf[i];
      expect(list.length).toBe(8);
      let prev = -Infinity;
      for (const d of list) {
        all.add(d);
        expect(d.n).toEqual([...n]);
        // lit one by one inside this station's hold
        expect(d.seen).toBeGreaterThan(T.holdStart(i));
        expect(d.seen).toBeLessThan(T.holdStart(i) + T.HOLD);
        expect(d.seen).toBeGreaterThan(prev);
        prev = d.seen;
      }
    }
    expect(all.size).toBe(DOCKING_DOTS.length);
    const seen = DOCKING_DOTS.map((d) => d.seen);
    expect(def.still).toBeGreaterThan(Math.min(...seen));
    expect(def.still).toBeLessThan(Math.max(...seen));
  });
});

describe.each(ICON_SCENES.map((d) => [d.id, d] as const))('scene %s', (id, def) => {
  it('is registered as an icon', () => expect(Object.keys(ICONS)).toContain(id));

  it('has a sane loop definition', () => {
    expect(def.period).toBeGreaterThanOrEqual(6);
    // docking tells a whole approach, inspection and docking story, so it runs longer
    expect(def.period).toBeLessThanOrEqual(id === 'docking' ? 40 : 12);
    expect(def.still).toBeGreaterThanOrEqual(0);
    expect(def.still).toBeLessThan(def.period);
  });

  it(`stays within capacity and finite over ${STEPS} samples of the loop`, () => {
    const f = new Frame(def.maxPts, def.maxSegs);
    let maxNp = 0, maxNs = 0;
    for (let k = 0; k <= STEPS; k++) {
      const t = (def.period * k) / STEPS - (k === STEPS ? 1e-6 : 0);
      f.reset();
      def.frame(t, f);
      expect(f.dropped, `dropped at t=${t.toFixed(2)}`).toBe(0);
      expect(f.np).toBeLessThanOrEqual(def.maxPts);
      expect(f.ns).toBeLessThanOrEqual(def.maxSegs);
      let bad = -1;
      for (let i = 0; i < 3 * f.np && bad < 0; i++) if (!Number.isFinite(f.pPos[i]) || !Number.isFinite(f.pCol[i])) bad = i;
      for (let i = 0; i < 6 * f.ns && bad < 0; i++) if (!Number.isFinite(f.sPos[i]) || !Number.isFinite(f.sCol[i])) bad = i;
      for (let i = 0; i < f.np && bad < 0; i++) if (!(Number.isFinite(f.pSize[i]) && f.pSize[i] > 0)) bad = i;
      expect(bad, `non-finite value at t=${t.toFixed(2)}`).toBe(-1);
      maxNp = Math.max(maxNp, f.np); maxNs = Math.max(maxNs, f.ns);
    }
    expect(maxNp).toBeGreaterThan(0);
    expect(maxNs).toBeGreaterThan(0);
  });

  it('closes the loop: frame(0) matches frame(period) with no pop', () => {
    const a = new Frame(def.maxPts, def.maxSegs), b = new Frame(def.maxPts, def.maxSegs), mid = new Frame(def.maxPts, def.maxSegs);
    def.frame(0, a);
    def.frame(def.period - 1e-4, b);
    def.frame(def.still, mid);
    const peak = ink(mid);
    expect(peak).toBeGreaterThan(1);
    // Both ends of the loop are faded to (near) nothing, so the wrap cannot pop.
    expect(ink(a) / peak).toBeLessThan(0.01);
    expect(ink(b) / peak).toBeLessThan(0.01);
    expect(Math.abs(ink(a) - ink(b)) / peak).toBeLessThan(0.01);
  });

  it('is deterministic (posters match the live icon)', () => {
    const a = new Frame(def.maxPts, def.maxSegs), b = new Frame(def.maxPts, def.maxSegs);
    def.frame(def.still, a);
    def.frame(def.still, b);
    expect(a.np).toBe(b.np);
    expect(a.ns).toBe(b.ns);
    expect(Array.from(a.pPos.subarray(0, 3 * a.np))).toEqual(Array.from(b.pPos.subarray(0, 3 * b.np)));
  });
});
