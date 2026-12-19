// WebGL icon 'prism' (lazy chunk). The scene itself is pure: see ./prism.scene.ts.
import { mountIcon } from './gl';
import { prism } from './prism.scene';

export const mount = mountIcon(prism);
export const needsWebgl = true;
