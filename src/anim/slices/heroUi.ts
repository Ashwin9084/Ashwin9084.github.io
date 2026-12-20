// Caption + jump dots under the hero window. No three.js here (main bundle).
// The dots only work while the live hero is mounted: `data-live` is set on the
// root by the first `hero:shape` event and cleared by `hero:offline`. Without
// the live hero the caption always matches the poster (the first shape, cheetah).
import { CAPTIONS, ORDER, SHAPE_TO_PROJECT, type ShapeId } from './timeline';

export const POSTER_SHAPE: ShapeId = ORDER[0];

export function bindHeroUi(root: HTMLElement, swapDelay = 220): () => void {
  const cap = root.querySelector<HTMLAnchorElement>('[data-hero-caption]');
  const text = cap?.querySelector<HTMLElement>('.hero-caption-text');
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-hero-dot]'));
  if (!cap || !text) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;

  const show = (id: ShapeId) => {
    if (cap.dataset.shape === id) return;
    cap.dataset.shape = id;
    cap.href = SHAPE_TO_PROJECT[id];
    dots.forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.heroDot === id)));
    clearTimeout(timer);
    if (swapDelay <= 0) { text.textContent = CAPTIONS[id]; return; }
    cap.classList.add('is-swapping');
    timer = setTimeout(() => {
      text.textContent = CAPTIONS[(cap.dataset.shape as ShapeId) ?? id];
      cap.classList.remove('is-swapping');
    }, swapDelay);
  };

  const onShape = (e: Event) => {
    root.dataset.live = '';
    show((e as CustomEvent<{ id: ShapeId }>).detail.id);
  };
  const onOffline = () => {
    delete root.dataset.live;
    show(POSTER_SHAPE);
  };
  const onDot = (e: Event) => {
    if (!('live' in root.dataset)) return;
    const id = (e.currentTarget as HTMLElement).dataset.heroDot as ShapeId;
    show(id);
    root.dispatchEvent(new CustomEvent('hero:jump', { detail: id }));
  };

  root.addEventListener('hero:shape', onShape);
  root.addEventListener('hero:offline', onOffline);
  dots.forEach((d) => d.addEventListener('click', onDot));
  return () => {
    clearTimeout(timer);
    root.removeEventListener('hero:shape', onShape);
    root.removeEventListener('hero:offline', onOffline);
    dots.forEach((d) => d.removeEventListener('click', onDot));
  };
}
