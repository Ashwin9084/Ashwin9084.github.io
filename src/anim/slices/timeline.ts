// Pure timing + metadata for the Slices hero. No three.js here: the Hero
// component imports this module into the main bundle for captions and dots.

export type ShapeId = 'slices' | 'docking' | 'probe' | 'surgery' | 'tiles' | 'cheetah';

export const ORDER: readonly ShapeId[] = ['slices', 'docking', 'probe', 'surgery', 'tiles', 'cheetah'];

export const SHAPE_TO_PROJECT: Record<ShapeId, string> = {
  slices: '/projects/freehand',
  docking: '/projects/docking',
  probe: '/projects/simulator',
  surgery: '/projects/surgtrack',
  tiles: '/projects/prism',
  cheetah: '/lab',
};

export const CAPTIONS: Record<ShapeId, string> = {
  slices: 'freehand · 3D ultrasound from a freehand sweep',
  docking: 'Spacecraft docking with RL',
  probe: 'Ultrasound scanning simulator',
  surgery: 'SurgTrack · tracking the surgical field',
  tiles: 'PRISM · pathology under resolution shift',
  cheetah: 'Lab · RL from scratch',
};

export const MORPH = 3.5;
export const holdOf = (id: ShapeId): number => (id === 'docking' ? 6 : 4);
export const CYCLE = ORDER.reduce((s, id) => s + holdOf(id) + MORPH, 0); // 47

export const easeInOutCubic = (x: number): number =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export interface Phase {
  index: number;      // index into ORDER of the shape being held / morphed from
  from: ShapeId;
  to: ShapeId;
  holding: boolean;
  progress: number;   // eased morph progress, 0 while holding
  h: number;          // 0..1 through the hold (1 during a morph)
  local: number;      // seconds into the current hold or morph
}

export function phase(tSeconds: number): Phase {
  let t = tSeconds % CYCLE;
  if (t < 0) t += CYCLE;
  for (let i = 0; i < ORDER.length; i++) {
    const id = ORDER[i];
    const next = ORDER[(i + 1) % ORDER.length];
    const hold = holdOf(id);
    if (t < hold) return { index: i, from: id, to: id, holding: true, progress: 0, h: t / hold, local: t };
    t -= hold;
    if (t < MORPH || i === ORDER.length - 1) {
      const raw = Math.min(1, Math.max(0, t / MORPH));
      return { index: i, from: id, to: next, holding: false, progress: easeInOutCubic(raw), h: 1, local: t };
    }
    t -= MORPH;
  }
  /* c8 ignore next */
  return { index: 0, from: 'slices', to: 'slices', holding: true, progress: 0, h: 0, local: 0 };
}

export function timeline(tSeconds: number): { from: ShapeId; to: ShapeId; progress: number; holding: boolean } {
  const p = phase(tSeconds);
  return { from: p.from, to: p.to, progress: p.progress, holding: p.holding };
}

/** Seconds into the cycle at which `id` starts holding. */
export function holdStart(id: ShapeId): number {
  let t = 0;
  for (const s of ORDER) {
    if (s === id) return t;
    t += holdOf(s) + MORPH;
  }
  return 0;
}
