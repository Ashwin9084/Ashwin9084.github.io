// @vitest-environment jsdom
// The rooftop cat: a vector drawing with a pure, continuous pose and a small rig.
import { describe, it, expect } from 'vitest';
import { CAT_PALETTE, catFaviconSvg, catMarkup, catPose, catPoseOf, catRig } from '../src/anim/rooftop/cat';
import { CAT, LEAF_T, PERIOD, createState, stateAt } from '../src/anim/rooftop/scene';

const mountCat = () => {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = catMarkup();
  return g;
};

describe('rooftop cat (vector)', () => {
  it('markup is deterministic and every colour role exists in both themes', () => {
    expect(catMarkup()).toBe(catMarkup());
    const g = mountCat();
    const roles = new Set<string>();
    g.querySelectorAll('[data-f],[data-s]').forEach((e) => roles.add(e.getAttribute('data-f') ?? e.getAttribute('data-s')!));
    g.querySelectorAll('[data-s]').forEach((e) => roles.add(e.getAttribute('data-s')!));
    for (const r of roles) for (const th of ['light', 'dark'] as const) expect(CAT_PALETTE[th][r], `${th} ${r}`).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('pose is deterministic, the tail sways and the ears and eyes blink and flick now and then', () => {
    const a = catPoseOf(), b = catPoseOf();
    expect(catPose(3.3, -0.4, false, a)).toEqual(catPose(3.3, -0.4, false, b));
    let tMin = 99, tMax = -99, blinks = 0, flicks = 0;
    for (let t = 0; t < 60; t += 0.05) {
      catPose(t, -2, false, a);
      tMin = Math.min(tMin, a.tail); tMax = Math.max(tMax, a.tail);
      if (a.eye < 0.5) blinks++;
      if (a.ear < -8) flicks++;
    }
    expect(tMax - tMin).toBeGreaterThan(12);
    expect(blinks).toBeGreaterThan(5);
    expect(blinks).toBeLessThan(80);
    expect(flicks).toBeGreaterThan(5);
    expect(flicks).toBeLessThan(80);
  });

  it('the head lifts toward the satellite and the eyes follow it', () => {
    const p = catPoseOf();
    const none = catPose(3, -2, false, p).head;
    const over = catPose(3, 0, false, p).head;
    expect(over).toBeGreaterThan(none + 10);
    expect(catPose(3, -1, false, p).pupilX).toBeLessThan(0);
    expect(catPose(3, 1, false, p).pupilX).toBeGreaterThan(0);
  });

  it('bats at the leaf: the paw lifts and the eyes stay open', () => {
    const p = catPoseOf();
    expect(catPose(4.1 * 0.98, -2, true, p).paw).toBeGreaterThan(45);
    expect(p.eye).toBe(1);
    expect(catPose(4.1 * 0.98, -2, false, p).paw).toBe(0);
  });

  it('the scene sets bat once per loop, when leaf 0 passes the paw', () => {
    const s = createState();
    let on = 0, runs = 0, prev = 0;
    for (let t = 0; t < PERIOD; t += 0.02) {
      stateAt(t, s);
      if (s.bat && !prev) runs++;
      if (s.bat) on++;
      prev = s.bat;
    }
    expect(runs).toBe(1);
    expect(on).toBeGreaterThan(5);
    expect(LEAF_T).toBeGreaterThan(0);
    expect(CAT.k).toBeGreaterThan(0.5);
  });

  it('rig: purr swaps to happy eyes and a curled tail, then back', () => {
    const g = mountCat();
    const rig = catRig(g);
    const p = catPose(2, -2, false, catPoseOf());
    rig.set(p, true);
    expect(g.querySelector('[data-r="catHappy"]')!.getAttribute('display')).toBe('inline');
    expect(g.querySelector('[data-r="catEyes"]')!.getAttribute('display')).toBe('none');
    expect(g.querySelector('[data-r="tailCurl"]')!.getAttribute('display')).toBe('inline');
    rig.set(p, false);
    expect(g.querySelector('[data-r="catHappy"]')!.getAttribute('display')).toBe('none');
    expect(g.querySelector('[data-r="tailIdle"]')!.getAttribute('display')).toBe('inline');
    rig.night(true);
    expect(g.querySelector('[data-r="catRim"]')!.getAttribute('display')).toBe('inline');
  });

  it('favicon is a small standalone svg', () => {
    const s = catFaviconSvg();
    expect(s).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 32 32">/);
    expect(s.length).toBeLessThan(2500);
  });
});
