// Petting the rooftop cat: a click / tap (or Enter / Space on the focused button)
// shows a "purrr~" bubble for ~1.5 s, plays a soft purr and tells the live hero
// (if it is running) to switch the cat to its purring frames. Works over the static
// poster too, so reduced-motion visitors can still pet the cat.
import { playPurr } from '../anim/rooftop/purr.ts';

export const PURR_EVENT = 'hero:purr'; // same name as in anim/rooftop/hero.ts (kept apart so this stays a tiny eager chunk)
export const BUBBLE_MS = 1500;

export interface PurrDeps { play?: () => unknown }

export function initCatPurr(button: HTMLElement, bubble: HTMLElement, status: HTMLElement | null, deps: PurrDeps = {}): () => void {
  const play = deps.play ?? (() => playPurr());
  let timer: ReturnType<typeof setTimeout> | null = null;
  const pet = () => {
    play();
    // restart the bubble (and its CSS animation) rather than stacking another one
    bubble.classList.remove('is-on');
    void bubble.offsetWidth;
    bubble.classList.add('is-on');
    if (status) status.textContent = 'The cat purrs.';
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { bubble.classList.remove('is-on'); if (status) status.textContent = ''; timer = null; }, BUBBLE_MS);
    document.dispatchEvent(new CustomEvent(PURR_EVENT, { detail: { ms: BUBBLE_MS } }));
  };
  button.addEventListener('click', pet); // a <button>: Enter / Space arrive as clicks
  return () => { button.removeEventListener('click', pet); if (timer) clearTimeout(timer); };
}
