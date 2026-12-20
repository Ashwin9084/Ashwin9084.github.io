// Pixel avatar sprite: pure data, deterministic, valid palette indices.
import { describe, it, expect } from 'vitest';
import {
  COLORS, N_FRAMES, ROLES, SEAT, SH, SW, buildFrame, frameIndex, framePaths, idlePose, poseOf, spriteSvg, type Pose,
} from '../src/anim/avatar/sprite';

describe('pixel avatar sprite', () => {
  it('every frame is a full SW x SH grid of valid palette indices', () => {
    for (let i = 0; i < N_FRAMES; i++) {
      const g = buildFrame(poseOf(i));
      expect(g.length).toBe(SW * SH);
      for (const v of g) expect(v).toBeLessThan(ROLES.length);
    }
    expect(SH).toBeGreaterThanOrEqual(32);
    expect(SH).toBeLessThanOrEqual(48);
    expect(SEAT).toBeLessThan(SH);
  });

  it('is deterministic', () => {
    for (const i of [0, 7, 23, 47]) expect(Array.from(buildFrame(poseOf(i)))).toEqual(Array.from(buildFrame(poseOf(i))));
    expect(spriteSvg()).toBe(spriteSvg());
  });

  it('has a 1-px dark outline around the silhouette', () => {
    const g = buildFrame(poseOf(0));
    const outline = ROLES.indexOf('outline');
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      if (!g[y * SW + x] || g[y * SW + x] === outline) continue;
      // a coloured pixel never touches transparency directly
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < SW && yy < SH) expect(g[yy * SW + xx], `${x},${y}`).not.toBe(0);
      }
    }
  });

  it('frame index round-trips and idle variants really differ (blink, look, legs, hair)', () => {
    for (let i = 0; i < N_FRAMES; i++) expect(frameIndex(poseOf(i))).toBe(i);
    const base = Array.from(buildFrame(poseOf(0)));
    for (const i of [1, 2, 4, 12]) expect(Array.from(buildFrame(poseOf(i)))).not.toEqual(base);
  });

  it('idle timeline blinks now and then, swings the legs, and looks up only when there is something to see', () => {
    const p: Pose = poseOf(0);
    let blinks = 0, legs = new Set<number>(), looks = 0, looksIdle = 0;
    for (let t = 0; t < 60; t += 0.05) {
      idlePose(t, 1, p); if (p.blink) blinks++; legs.add(p.legs); if (p.look) looks++;
      idlePose(t, 0, p); if (p.look) looksIdle++;
    }
    expect(blinks).toBeGreaterThan(5);
    expect(blinks).toBeLessThan(200);
    expect(legs.size).toBe(3);
    expect(looks).toBeGreaterThan(100);
    expect(looksIdle).toBe(0);
  });

  it('paths and colours cover every used index; the palette is small', () => {
    const paths = framePaths(buildFrame(poseOf(0, true)));
    expect(paths.length).toBe(ROLES.length);
    expect(paths[0]).toBe('');
    for (const r of ROLES.slice(1)) expect(COLORS[r]).toMatch(/^#[0-9a-f]{6}$/i);
    expect(ROLES.length).toBeLessThanOrEqual(20);
  });

  it('the ledge sprite holds a ukulele and strums it; the stool avatar has none', () => {
    const uke = ROLES.indexOf('uke');
    const has = (g: Uint8Array) => Array.from(g).includes(uke);
    expect(has(buildFrame(poseOf(0, false, true)))).toBe(true);
    expect(Array.from(buildFrame(poseOf(48, false, true)))).not.toEqual(Array.from(buildFrame(poseOf(0, false, true))));
    expect(has(buildFrame(poseOf(0, true)))).toBe(false);
    expect(spriteSvg()).not.toContain(COLORS.uke);
  });
});
