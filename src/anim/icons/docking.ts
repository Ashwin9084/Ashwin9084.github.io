// WebGL icon 'docking' (lazy chunk). The scene itself is pure: see ./docking.scene.ts.
import { mountIcon } from './gl';
import { docking } from './docking.scene';

export const mount = mountIcon(docking);
export const needsWebgl = true;
