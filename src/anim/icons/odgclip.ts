// WebGL icon 'odgclip' (lazy chunk). The scene itself is pure: see ./odgclip.scene.ts.
import { mountIcon } from './gl';
import { odgclip } from './odgclip.scene';

export const mount = mountIcon(odgclip);
export const needsWebgl = true;
