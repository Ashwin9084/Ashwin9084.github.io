import { describe, it, expect } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { ICONS } from '../src/anim/registry';

const poster = (id: string, t: string) => resolve(process.cwd(), `public/posters/${id}-${t}.svg`);
const ids = Object.keys(ICONS) as (keyof typeof ICONS)[];

describe('icon registry', () => {
  it('registers the icons implemented so far', () => {
    for (const id of ['docking', 'freehand', 'prism', 'simulator', 'odgclip', 'discovery']) expect(ids).toContain(id);
  });

  for (const id of ids) {
    describe(id, () => {
      it('has a module with mount() and a boolean needsWebgl matching its registration', async () => {
        const mod = await ICONS[id].load();
        expect(typeof mod.mount).toBe('function');
        expect(typeof mod.needsWebgl).toBe('boolean');
        expect(mod.needsWebgl).toBe(ICONS[id].needsWebgl);
      });
      it('has light and dark posters under 40 KB', () => {
        for (const t of ['light', 'dark']) {
          const p = poster(id, t);
          expect(existsSync(p), `${id}-${t}.svg`).toBe(true);
          expect(statSync(p).size).toBeLessThanOrEqual(40 * 1024);
        }
      });
    });
  }
});
