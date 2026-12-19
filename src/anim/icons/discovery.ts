// WebGL icon 'discovery' (lazy chunk). The scene itself is pure: see ./discovery.scene.ts.
import { mountIcon } from './gl';
import { discovery } from './discovery.scene';

export const mount = mountIcon(discovery);
export const needsWebgl = true;
