// The rooftop cat sprite: pure data, deterministic, valid palette indices, a lively but calm idle.
import { describe, it, expect } from 'vitest';
import {
  CAT_COLORS, CAT_ROLES, CH, CW, GROUND, N_CAT_FRAMES, N_PURR_FRAMES, buildCat, buildPurr, catFrameIndex, catFrames, catPose, catPoseOf, type CatPose,
} from '../src/anim/rooftop/cat';
import { CAT, LEAF_T, PERIOD, createState, stateAt } from '../src/anim/rooftop/scene';

describe('rooftop cat sprite', () => {
  it('every frame is a full CW x CH grid of valid palette indices, 24-30 px tall', () => {
    for (let i = 0; i < N_CAT_FRAMES; i++) {
      const g = buildCat(catPoseOf(i));
      expect(g.length).toBe(CW * CH);
      for (const v of g) expect(v).toBeLessThan(CAT_ROLES.length);
    }
    const g = buildCat(catPoseOf(0));
    let top = CH;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (g[y * CW + x]) top = Math.min(top, y);
    expect(GROUND + 1 - top).toBeGreaterThanOrEqual(24);
    expect(GROUND + 1 - top).toBeLessThanOrEqual(30);
  });

  it('is deterministic, and the frame table is built once', () => {
    for (const i of [0, 17, 64, 119]) expect(Array.from(buildCat(catPoseOf(i)))).toEqual(Array.from(buildCat(catPoseOf(i))));
    expect(catFrames()).toBe(catFrames());
    expect(catFrames().length).toBe(N_CAT_FRAMES + N_PURR_FRAMES);
  });

  it('frame index round-trips; tail, head, blink, ear and bat variants all change the picture', () => {
    for (let i = 0; i < N_CAT_FRAMES; i++) expect(catFrameIndex(catPoseOf(i))).toBe(i);
    const base = Array.from(buildCat(catPoseOf(0)));
    for (const i of [1, 4, 5, 10, 15, 30, 60]) expect(Array.from(buildCat(catPoseOf(i))), `#${i}`).not.toEqual(base);
  });

  it('has a 1-px dark outline and a small palette', () => {
    const g = buildCat(catPoseOf(0)), outline = CAT_ROLES.indexOf('outline');
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      if (!g[y * CW + x] || g[y * CW + x] === outline) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < CW && yy < CH) expect(g[yy * CW + xx]).not.toBe(0);
      }
    }
    expect(CAT_ROLES.length).toBeLessThanOrEqual(12);
    for (const r of CAT_ROLES.slice(1)) expect(CAT_COLORS[r]).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('idle: the tail swishes through all phases, it blinks now and then, the ears twitch', () => {
    const p: CatPose = catPoseOf(0);
    const tails = new Set<number>();
    let blinks = 0, ears = 0;
    for (let t = 0; t < 60; t += 0.05) { catPose(t, -2, false, p); tails.add(p.tail); if (p.blink) blinks++; if (p.ear) ears++; }
    expect(tails.size).toBe(5);
    expect(blinks).toBeGreaterThan(10);
    expect(blinks).toBeLessThan(120);
    expect(ears).toBeGreaterThan(10);
    expect(ears).toBeLessThan(120);
  });

  it('the head follows the satellite: ahead when there is none, up while it is ahead, back once it has passed', () => {
    const p: CatPose = catPoseOf(0);
    expect(catPose(3, -2, false, p).head).toBe(0);
    expect(catPose(3, -0.8, false, p).head).toBe(1);
    expect(catPose(3, 0.9, false, p).head).toBe(2);
    expect(catPose(3, 0.9, true, p).head).toBe(0); // eyes on the leaf while batting
  });

  it('bats at the leaf once per loop, briefly, when it passes the paw', () => {
    const s = createState();
    const spans: number[] = [];
    let last = false;
    for (let t = 0; t < 3 * PERIOD; t += 0.02) {
      stateAt(t, s);
      const on = s.bat === 1;
      if (on && !last) spans.push(t);
      last = on;
      if (on) expect(Math.abs(s.leaves[0] - CAT.pawX)).toBeLessThan(30);
    }
    expect(spans.length).toBe(3);
    for (const t0 of spans) expect(Math.abs((t0 % PERIOD) - LEAF_T)).toBeLessThan(1.5);
  });

  it('purr frames: squinting, tail curled forward, distinct from every idle frame', () => {
    const idle = new Set<string>();
    for (let i = 0; i < N_CAT_FRAMES; i++) idle.add(buildCat(catPoseOf(i)).join());
    for (let k = 0; k < N_PURR_FRAMES; k++) {
      const g = buildPurr(k);
      expect(g.length).toBe(CW * CH);
      for (const v of g) expect(v).toBeLessThan(CAT_ROLES.length);
      expect(idle.has(g.join())).toBe(false);
      expect(Array.from(g)).toEqual(Array.from(buildPurr(k)));
    }
    expect(buildPurr(0).join()).not.toBe(buildPurr(1).join());
  });
});
