// WebGL icon 'freehand' (lazy chunk). The scene itself is pure: see ./freehand.scene.ts.
import { mountIcon } from './gl';
import { freehand } from './freehand.scene';

export const mount = mountIcon(freehand);
export const needsWebgl = true;
