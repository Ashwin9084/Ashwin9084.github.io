// @vitest-environment jsdom
// The owner's chibi pixel avatar (beside "Hi, I'm Ashwin"): pure data, deterministic,
// a pose per cursor direction, and a page script that follows the cursor cheaply.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  COLORS, N_FRAMES, POSES, ROLES, SEAT, SH, SW, avatarFrames, avatarPaths, buildAvatar, frameIndex, poseFor, spriteSvg,
} from '../src/anim/avatar/sprite';
import { initAvatarLook } from '../src/scripts/avatar-look';

const hex = (c: string) => parseInt(c.slice(1), 16);
const lum = (c: string) => { const n = hex(c); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };

describe('pixel avatar (chibi, stool)', () => {
  it('every frame is a full SW x SH grid of valid palette indices', () => {
    for (const pose of POSES) for (const b of [false, true]) {
      const g = buildAvatar(pose, b);
      expect(g.length).toBe(SW * SH);
      for (const v of g) expect(v).toBeLessThan(ROLES.length);
    }
    expect(SEAT).toBeLessThan(SH);
  });

  it('is deterministic; the frame table is built once', () => {
    expect(Array.from(buildAvatar('left'))).toEqual(Array.from(buildAvatar('left')));
    expect(spriteSvg()).toBe(spriteSvg());
    expect(avatarFrames()).toBe(avatarFrames());
    expect(avatarFrames().length).toBe(N_FRAMES);
    expect(avatarPaths()).toBe(avatarFrames()[0]);
  });

  it('chibi proportions: the head is roughly 40-50 % of the height', () => {
    const g = buildAvatar();
    const hoodie = ROLES.indexOf('hoodie');
    let top = SH, body = SH;
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      const v = g[y * SW + x];
      if (v) top = Math.min(top, y);
      if (v === hoodie) body = Math.min(body, y);
    }
    const share = (body - top) / SH;
    expect(share).toBeGreaterThanOrEqual(0.4);
    expect(share).toBeLessThanOrEqual(0.55);
  });

  it('every pose and blink is a distinct picture; eyes move with the pose', () => {
    const seen = new Set<string>();
    for (const pose of POSES) for (const b of [false, true]) seen.add(buildAvatar(pose, b).join());
    expect(seen.size).toBe(N_FRAMES);
    for (const pose of POSES) for (const b of [false, true]) expect(frameIndex(pose, b)).toBeLessThan(N_FRAMES);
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

  it('palette: valid hexes, light-medium warm skin, every colour path present for frame swaps', () => {
    for (const r of ROLES.slice(1)) expect(COLORS[r]).toMatch(/^#[0-9a-f]{6}$/i);
    expect(ROLES.length).toBeLessThanOrEqual(22);
    expect(lum(COLORS.skin)).toBeGreaterThan(165); // lighter than before (#b27a54 ~ 135)
    const n = hex(COLORS.skin);
    expect(n >> 16).toBeGreaterThan(n & 255); // warm: more red than blue
    // black hoodie, with a lighter shade for folds so it isn't a flat silhouette
    expect(lum(COLORS.hoodie)).toBeLessThan(40);
    expect(lum(COLORS.hoodieSh) - lum(COLORS.hoodie)).toBeGreaterThan(20);
    expect(lum(COLORS.string)).toBeGreaterThan(lum(COLORS.hoodieSh));
    const svg = spriteSvg({ title: 'Ashwin' });
    expect(svg).toMatch(/role="img" aria-label="Ashwin"/);
    expect((svg.match(/data-ap="/g) ?? []).length).toBe(ROLES.length - 1);
  });
});

describe('poseFor (cursor direction)', () => {
  it('close by or straight below: front', () => {
    expect(poseFor(0, 0)).toBe('front');
    expect(poseFor(10, -10)).toBe('front');
    expect(poseFor(20, 400)).toBe('front');
  });
  it('above: up; to the sides: left / right', () => {
    expect(poseFor(0, -200)).toBe('up');
    expect(poseFor(-60, -200)).toBe('up');
    expect(poseFor(-300, 0)).toBe('left');
    expect(poseFor(300, 20)).toBe('right');
    expect(poseFor(-300, -100)).toBe('left');
    expect(poseFor(250, 300)).toBe('right');
  });
});

describe('avatar look script', () => {
  let el: HTMLElement;
  let rafs: FrameRequestCallback[];
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `<span data-avatar>${spriteSvg()}</span>`;
    el = document.querySelector('[data-avatar]')!;
    el.getBoundingClientRect = () => ({ left: 100, top: 100, width: 45, height: 60, right: 145, bottom: 160, x: 100, y: 100, toJSON() {} }) as DOMRect;
    rafs = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { rafs.push(cb); return rafs.length; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  const move = (x: number, y: number, pointerType = 'mouse') => {
    const e = new Event('pointermove') as PointerEvent;
    Object.assign(e, { clientX: x, clientY: y, pointerType });
    window.dispatchEvent(e);
  };
  const ds = () => Array.from(el.querySelectorAll('path[data-ap]')).map((p) => p.getAttribute('d'));
  const frameDs = (i: number) => Array.from(el.querySelectorAll('path[data-ap]')).map((p) => avatarFrames()[i][Number(p.getAttribute('data-ap'))]);

  it('touch-only or reduced motion: stays on the front frame, no listener', () => {
    const add = vi.spyOn(window, 'addEventListener');
    expect(initAvatarLook(el, { finePointer: false, reducedMotion: false })).toBeNull();
    expect(initAvatarLook(el, { finePointer: true, reducedMotion: true })).toBeNull();
    expect(add).not.toHaveBeenCalledWith('pointermove', expect.anything(), expect.anything());
  });

  it('follows the cursor, one rAF per burst of moves, ignores touch', () => {
    const off = initAvatarLook(el, { finePointer: true, reducedMotion: false, random: () => 0.5 })!;
    const front = ds();
    move(0, 120); move(-10, 121); move(-20, 122);
    expect(rafs.length).toBe(1);
    rafs.shift()!(0);
    expect(ds()).toEqual(frameDs(frameIndex('left', false)));
    move(600, 120); rafs.shift()!(0);
    expect(ds()).toEqual(frameDs(frameIndex('right', false)));
    move(122, -300); rafs.shift()!(0);
    expect(ds()).toEqual(frameDs(frameIndex('up', false)));
    move(122, 118); rafs.shift()!(0);
    expect(ds()).toEqual(front);
    move(0, 120, 'touch');
    expect(rafs.length).toBe(0);
    off();
  });

  it('blinks now and then, then opens its eyes again', () => {
    const off = initAvatarLook(el, { finePointer: true, reducedMotion: false, random: () => 0 })!;
    vi.advanceTimersByTime(2600);
    expect(ds()).toEqual(frameDs(frameIndex('front', true)));
    vi.advanceTimersByTime(140);
    expect(ds()).toEqual(frameDs(frameIndex('front', false)));
    off();
  });
});
