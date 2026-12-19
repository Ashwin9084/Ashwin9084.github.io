// The icon registry registers every icon with the runtime, flagged for WebGL
// where needed, and neither the registry nor the runtime pulls three.js in statically.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const calls = vi.hoisted(() => [] as [string, unknown, unknown][]);
vi.mock('../src/anim/runtime', () => ({
  registerAnim: (id: string, loader: unknown, meta: unknown) => { calls.push([id, loader, meta]); },
}));

import { ICONS } from '../src/anim/registry';
import type { IconId } from '../src/data/types';

describe('icon registry', () => {
  it('calls registerAnim once per icon with its needsWebgl meta', () => {
    const ids = Object.keys(ICONS) as (keyof typeof ICONS)[];
    expect(calls.map((c) => c[0]).sort()).toEqual([...ids].sort());
    for (const [id, loader, meta] of calls) {
      const e = ICONS[id as keyof typeof ICONS];
      expect(typeof loader).toBe('function');
      expect(meta).toEqual({ needsWebgl: e.needsWebgl });
    }
  });

  it('flags the three.js icons for WebGL', () => {
    for (const id of ['docking', 'freehand', 'prism', 'simulator', 'odgclip', 'discovery']) {
      expect(calls.find((c) => c[0] === id)?.[2]).toEqual({ needsWebgl: true });
    }
  });

  it('registers surgtrack as a non-WebGL (SVG) icon', () => {
    expect(calls.find((c) => c[0] === 'surgtrack')?.[2]).toEqual({ needsWebgl: false });
  });

  it('registers exactly the 7 IconIds', () => {
    const all: IconId[] = ['simulator', 'docking', 'surgtrack', 'freehand', 'prism', 'odgclip', 'discovery'];
    expect(calls.map((c) => c[0]).sort()).toEqual([...all].sort());
    expect(Object.keys(ICONS).sort()).toEqual([...all].sort());
  });

  it('registry and runtime have no static three.js or icon imports', () => {
    for (const f of ['src/anim/registry.ts', 'src/anim/runtime.ts']) {
      const src = readFileSync(resolve(process.cwd(), f), 'utf8');
      expect(src, f).not.toMatch(/(from|import)\s*['"]three(\/[^'"]*)?['"]/);
      expect(src, f).not.toMatch(/from\s*['"]\.\/icons\//); // icons only via dynamic import()
    }
  });
});
