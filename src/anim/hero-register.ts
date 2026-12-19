// Registers the Slices hero with the anim runtime. The dynamic import keeps
// three.js out of the main bundle; the runtime only calls the loader on wide,
// WebGL-capable, motion-OK screens.
import { registerAnim } from './runtime';

registerAnim(
  'hero',
  () => import('./slices/hero').then((m) => ({ mount: m.mount, needsWebgl: true })),
  { needsWebgl: true },
);
