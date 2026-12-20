// The owner's pixel avatar on a stool (beside "Hi, I'm Ashwin"): pure data, deterministic.
import { describe, it, expect } from 'vitest';
import { COLORS, ROLES, SEAT, SH, SW, avatarPaths, buildAvatar, spriteSvg } from '../src/anim/avatar/sprite';

describe('pixel avatar (stool)', () => {
  it('is a full SW x SH grid of valid palette indices', () => {
    const g = buildAvatar();
    expect(g.length).toBe(SW * SH);
    for (const v of g) expect(v).toBeLessThan(ROLES.length);
    expect(SEAT).toBeLessThan(SH);
  });

  it('is deterministic', () => {
    expect(Array.from(buildAvatar())).toEqual(Array.from(buildAvatar()));
    expect(spriteSvg()).toBe(spriteSvg());
  });

  it('has a 1-px dark outline around the silhouette', () => {
    const g = buildAvatar();
    const outline = ROLES.indexOf('outline');
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      if (!g[y * SW + x] || g[y * SW + x] === outline) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < SW && yy < SH) expect(g[yy * SW + xx], `${x},${y}`).not.toBe(0);
      }
    }
  });

  it('has a small palette and one path per used colour', () => {
    const paths = avatarPaths();
    expect(paths.length).toBe(ROLES.length);
    expect(paths[0]).toBe('');
    for (const r of ROLES.slice(1)) expect(COLORS[r]).toMatch(/^#[0-9a-f]{6}$/i);
    expect(ROLES.length).toBeLessThanOrEqual(20);
    expect(spriteSvg({ title: 'Ashwin' })).toMatch(/role="img" aria-label="Ashwin"/);
  });
});
