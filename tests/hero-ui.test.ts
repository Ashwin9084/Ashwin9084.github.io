import { describe, it, expect, beforeEach } from 'vitest';
import { bindHeroUi } from '../src/anim/slices/heroUi';
import { ORDER, CAPTIONS } from '../src/anim/slices/timeline';

function setup() {
  document.body.innerHTML = `
    <section class="hero" data-hero>
      <a data-hero-caption data-shape="slices" href="/projects/freehand"><span class="hero-caption-text">${CAPTIONS.slices}</span></a>
      ${ORDER.map((id, i) => `<button data-hero-dot="${id}" aria-pressed="${i === 0}"></button>`).join('')}
    </section>`;
  const root = document.querySelector<HTMLElement>('[data-hero]')!;
  const cap = root.querySelector<HTMLAnchorElement>('[data-hero-caption]')!;
  const jumps: string[] = [];
  root.addEventListener('hero:jump', (e) => jumps.push((e as CustomEvent).detail));
  bindHeroUi(root, 0);
  const dot = (id: string) => root.querySelector<HTMLButtonElement>(`[data-hero-dot="${id}"]`)!;
  return { root, cap, jumps, dot };
}

describe('hero caption + dots', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('is not live and ignores dots until the hero mounts (caption stays on the poster shape)', () => {
    const { root, cap, jumps, dot } = setup();
    expect('live' in root.dataset).toBe(false);
    dot('docking').click();
    expect(jumps).toEqual([]);
    expect(cap.getAttribute('href')).toBe('/projects/freehand');
    expect(cap.textContent).toContain(CAPTIONS.slices);
    expect(dot('docking').getAttribute('aria-pressed')).toBe('false');
  });

  it('goes live on the first hero:shape and then dots jump and update the caption', () => {
    const { root, cap, jumps, dot } = setup();
    root.dispatchEvent(new CustomEvent('hero:shape', { detail: { id: 'slices', holding: true } }));
    expect('live' in root.dataset).toBe(true);
    dot('surgery').click();
    expect(jumps).toEqual(['surgery']);
    expect(cap.getAttribute('href')).toBe('/projects/surgtrack');
    expect(cap.textContent).toContain(CAPTIONS.surgery);
    expect(dot('surgery').getAttribute('aria-pressed')).toBe('true');
  });

  it('hero:offline clears live and restores the poster caption', () => {
    const { root, cap, jumps, dot } = setup();
    root.dispatchEvent(new CustomEvent('hero:shape', { detail: { id: 'tiles', holding: true } }));
    expect(cap.getAttribute('href')).toBe('/projects/prism');
    root.dispatchEvent(new CustomEvent('hero:offline'));
    expect('live' in root.dataset).toBe(false);
    expect(cap.getAttribute('href')).toBe('/projects/freehand');
    expect(cap.textContent).toContain(CAPTIONS.slices);
    dot('cheetah').click();
    expect(jumps).toEqual([]);
  });
});
