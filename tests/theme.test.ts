import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getInitialTheme, applyTheme } from '../src/scripts/theme';

describe('getInitialTheme', () => {
  it('is light on a first visit, whatever the system prefers', () => {
    expect(getInitialTheme(null)).toBe('light');
  });
  it('stored value wins', () => {
    expect(getInitialTheme('light')).toBe('light');
    expect(getInitialTheme('dark')).toBe('dark');
  });
  it('ignores invalid stored value', () => {
    expect(getInitialTheme('bogus')).toBe('light');
  });
  it('the pre-paint script in Base.astro does not follow the OS scheme', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/layouts/Base.astro'), 'utf8');
    expect(src).not.toMatch(/prefers-color-scheme/);
    expect(src).toMatch(/localStorage\.getItem\('theme'\)/);
  });
});

describe('applyTheme', () => {
  it('sets dataset and fires themechange', () => {
    let detail: unknown;
    window.addEventListener('themechange', (e) => (detail = (e as CustomEvent).detail), { once: true });
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(detail).toBe('dark');
  });
});
