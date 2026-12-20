// Registers the home hero ("night shift on the roof") with the anim runtime.
// Pure SVG, no three.js: it animates on phones too (with less detail there).
import { registerAnim } from './runtime';

registerAnim(
  'hero',
  () => import('./rooftop/hero').then((m) => ({ mount: m.mount, needsWebgl: false })),
  { needsWebgl: false },
);
