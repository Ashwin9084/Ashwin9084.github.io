import { describe, it, expect } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { ICONS } from '../src/anim/registry';
import type { IconId } from '../src/data/types';

const poster = (id: string, t: string) => resolve(process.cwd(), `public/posters/${id}-${t}.svg`);
const ids = Object.keys(ICONS) as (keyof typeof ICONS)[];

describe('icon registry', () => {
  it('registers exactly the 7 IconIds', () => {
    // Mirrors IconId in src/data/types.ts; the satisfies-Record in registry.ts keeps the keys valid.
    const all: IconId[] = ['simulator', 'docking', 'surgtrack', 'freehand', 'prism', 'odgclip', 'discovery'];
    expect([...ids].sort()).toEqual([...all].sort());
  });

  it('flags WebGL per icon (surgtrack is pure SVG)', () => {
    const expected: Record<IconId, boolean> = {
      docking: true, freehand: true, prism: true, simulator: true, odgclip: true, discovery: true, surgtrack: false,
    };
    for (const id of ids) expect(ICONS[id].needsWebgl, id).toBe(expected[id]);
  });

  for (const id of ids) {
    describe(id, () => {
      it('has a module with mount() and a boolean needsWebgl matching its registration', async () => {
        const mod = await ICONS[id].load();
        expect(typeof mod.mount).toBe('function');
        expect(typeof mod.needsWebgl).toBe('boolean');
        expect(mod.needsWebgl).toBe(ICONS[id].needsWebgl);
      });
      it('has light and dark posters under 60 KB', () => {
        for (const t of ['light', 'dark']) {
          const p = poster(id, t);
          expect(existsSync(p), `${id}-${t}.svg`).toBe(true);
          expect(statSync(p).size).toBeLessThanOrEqual(60 * 1024);
        }
      });
    });
  }
});
