// The intro avatar looks toward the cursor (front / left / right / up) and blinks.
// One window pointermove listener, rAF-throttled; the handler only stores two
// numbers (no allocation per event). Touch-only devices and reduced motion keep
// the still front frame.
import { avatarFrames, frameIndex, poseFor, type Pose } from '../anim/avatar/sprite.ts';

export interface LookEnv {
  win?: Window;
  /** Overrides the media checks (tests). */
  finePointer?: boolean;
  reducedMotion?: boolean;
  random?: () => number;
}

export function initAvatarLook(el: HTMLElement, env: LookEnv = {}): (() => void) | null {
  const win = env.win ?? window;
  const mq = (q: string) => (typeof win.matchMedia === 'function' ? win.matchMedia(q).matches : false);
  const fine = env.finePointer ?? mq('(hover: hover) and (pointer: fine)');
  const reduced = env.reducedMotion ?? mq('(prefers-reduced-motion: reduce)');
  if (!fine || reduced) return null;
  const paths = Array.from(el.querySelectorAll<SVGPathElement>('path[data-ap]'));
  if (!paths.length) return null;
  const roles = paths.map((p) => Number(p.getAttribute('data-ap')));
  const frames = avatarFrames();
  const rand = env.random ?? Math.random;

  let pose: Pose = 'front', blink = false, shown = 0;
  let mx = 0, my = 0, raf = 0, timer: ReturnType<typeof setTimeout> | null = null, alive = true;

  const show = () => {
    const i = frameIndex(pose, blink);
    if (i === shown) return;
    shown = i;
    const f = frames[i];
    for (let k = 0; k < paths.length; k++) paths[k].setAttribute('d', f[roles[k]]);
  };
  const update = () => {
    raf = 0;
    const r = el.getBoundingClientRect();
    // eyes sit about a quarter of the way down the sprite
    pose = poseFor(mx - (r.left + r.width / 2), my - (r.top + r.height * 0.28));
    show();
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    mx = e.clientX; my = e.clientY;
    if (!raf) raf = win.requestAnimationFrame(update);
  };
  const scheduleBlink = () => {
    timer = setTimeout(() => {
      if (!alive) return;
      blink = true; show();
      timer = setTimeout(() => { blink = false; show(); scheduleBlink(); }, 140);
    }, 2600 + rand() * 3400);
  };
  win.addEventListener('pointermove', onMove, { passive: true });
  scheduleBlink();
  return () => {
    alive = false;
    win.removeEventListener('pointermove', onMove);
    if (raf) win.cancelAnimationFrame(raf);
    if (timer) clearTimeout(timer);
  };
}
