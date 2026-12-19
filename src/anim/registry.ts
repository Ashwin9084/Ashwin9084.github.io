// Registers every project icon with the anim runtime. Each loader is a dynamic
// import, so an icon's code (and three.js) only downloads when its slot is on
// screen; WebGL icons are flagged so phones and no-WebGL browsers never fetch them.
import type { IconId } from '../data/types';
import { registerAnim, type MountFn } from './runtime';

type IconModule = { mount: MountFn; needsWebgl: boolean };
interface IconEntry { needsWebgl: boolean; load: () => Promise<IconModule> }

export const ICONS = {
  docking: { needsWebgl: true, load: () => import('./icons/docking') },
  freehand: { needsWebgl: true, load: () => import('./icons/freehand') },
  prism: { needsWebgl: true, load: () => import('./icons/prism') },
  simulator: { needsWebgl: true, load: () => import('./icons/simulator') },
  odgclip: { needsWebgl: true, load: () => import('./icons/odgclip') },
  discovery: { needsWebgl: true, load: () => import('./icons/discovery') },
} satisfies Partial<Record<IconId, IconEntry>>;

for (const [id, e] of Object.entries(ICONS) as [IconId, IconEntry][]) {
  registerAnim(id, e.load, { needsWebgl: e.needsWebgl });
}
