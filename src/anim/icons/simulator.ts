// WebGL icon 'simulator' (lazy chunk). The scene itself is pure: see ./simulator.scene.ts.
import { mountIcon } from './gl';
import { simulator } from './simulator.scene';

export const mount = mountIcon(simulator);
export const needsWebgl = true;
