// @vitest-environment jsdom
// Petting the cat: the purr sound is lazy (no AudioContext before a gesture), re-triggers
// cleanly, and the bubble / live-hero frame react to a click.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PURR_SECONDS, playPurr, resetPurrForTests } from '../src/anim/rooftop/purr';
import { BUBBLE_MS, PURR_EVENT, initCatPurr } from '../src/scripts/cat-purr';
import { PURR_EVENT as HERO_PURR_EVENT, mountWith } from '../src/anim/rooftop/hero';
import { N_CAT_FRAMES, catFrames } from '../src/anim/rooftop/cat';

function fakeAudio() {
  const made: string[] = [];
  const stops: number[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
  const node = (kind: string) => {
    made.push(kind);
    const n: Record<string, unknown> = {
      gain: param(), frequency: param(), Q: param(), type: '', buffer: null, onended: null,
      connect: (to: unknown) => to, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(() => stops.push(1)),
    };
    return n;
  };
  const ctxs: unknown[] = [];
  class FakeAC {
    state = 'running'; currentTime = 0; sampleRate = 8000; destination = {};
    constructor() { ctxs.push(this); }
    resume() { return Promise.resolve(); }
    createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return node('src'); }
    createBiquadFilter() { return node('filter'); }
    createOscillator() { return node('osc'); }
    createGain() { return node('gain'); }
  }
  return { win: { AudioContext: FakeAC }, made, ctxs, stops };
}

describe('purr sound', () => {
  beforeEach(() => resetPurrForTests());

  it('does nothing without Web Audio', () => {
    expect(playPurr({})).toBe(false);
    expect(playPurr(undefined)).toBe(false);
  });

  it('creates one AudioContext on the first purr only and reuses it', () => {
    const a = fakeAudio();
    expect(a.ctxs.length).toBe(0); // importing the module allocates nothing
    expect(playPurr(a.win)).toBe(true);
    expect(playPurr(a.win)).toBe(true);
    expect(a.ctxs.length).toBe(1);
    expect(a.made.filter((k) => k === 'src').length).toBe(2);
    expect(PURR_SECONDS).toBeGreaterThan(0.8);
    expect(PURR_SECONDS).toBeLessThan(1.6);
  });

  it('a new purr stops the previous one (no stacking)', () => {
    const a = fakeAudio();
    playPurr(a.win);
    const before = a.stops.length; // scheduled stops of the first purr's 3 sources
    playPurr(a.win);
    expect(a.stops.length - before).toBeGreaterThanOrEqual(3 + 3); // old ones stopped now + new ones scheduled
  });
});

describe('petting the cat', () => {
  let btn: HTMLButtonElement, bubble: HTMLElement, status: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<button class="cat-pet" aria-label="Pet the cat"></button><span class="purr-bubble">purrr~</span><span role="status"></span>';
    btn = document.querySelector('button')!;
    bubble = document.querySelector('.purr-bubble')!;
    status = document.querySelector('[role=status]')!;
  });
  afterEach(() => vi.useRealTimers());

  it('a click shows the bubble for ~1.5 s, plays once and tells the hero', () => {
    const play = vi.fn();
    const heard = vi.fn();
    document.addEventListener(PURR_EVENT, heard);
    const off = initCatPurr(btn, bubble, status, { play });
    expect(play).not.toHaveBeenCalled();
    btn.click();
    expect(play).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(bubble.classList.contains('is-on')).toBe(true);
    expect(status.textContent).toMatch(/purr/);
    vi.advanceTimersByTime(BUBBLE_MS - 100);
    btn.click(); // re-trigger restarts the timer instead of stacking
    expect(play).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(BUBBLE_MS - 100);
    expect(bubble.classList.contains('is-on')).toBe(true);
    vi.advanceTimersByTime(200);
    expect(bubble.classList.contains('is-on')).toBe(false);
    off();
    document.removeEventListener(PURR_EVENT, heard);
  });

  it('the live hero switches the cat to its purr frame and back', () => {
    expect(HERO_PURR_EVENT).toBe(PURR_EVENT);
    document.body.innerHTML = '<div id="h"></div>';
    const host = document.getElementById('h')!;
    const h = mountWith(host, { theme: 'light', reducedMotion: true, meadow: 'svg', detail: 'lite' });
    const paths = Array.from(host.querySelectorAll('[data-cp]'));
    const roles = paths.map((p) => Number(p.getAttribute('data-cp')));
    const purr = catFrames()[N_CAT_FRAMES];
    const idle = paths.map((p) => p.getAttribute('d'));
    document.dispatchEvent(new CustomEvent(PURR_EVENT, { detail: { ms: BUBBLE_MS } }));
    const during = paths.map((p) => p.getAttribute('d'));
    expect(during).not.toEqual(idle);
    const purrB = catFrames()[N_CAT_FRAMES + 1];
    expect(paths.every((p, i) => [purr[roles[i]], purrB[roles[i]]].includes(p.getAttribute('d')!))).toBe(true);
    vi.advanceTimersByTime(BUBBLE_MS + 50);
    expect(paths.map((p) => p.getAttribute('d'))).toEqual(idle);
    h.dispose();
    document.dispatchEvent(new CustomEvent(PURR_EVENT)); // no listener left behind
  });
});
