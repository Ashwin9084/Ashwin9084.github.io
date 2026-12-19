import { describe, it, expect } from 'vitest';
import { getInitialTheme, applyTheme } from '../src/scripts/theme';

describe('getInitialTheme', () => {
  it('uses system preference when nothing stored', () => {
    expect(getInitialTheme(null, true)).toBe('dark');
    expect(getInitialTheme(null, false)).toBe('light');
  });
  it('stored value wins', () => {
    expect(getInitialTheme('light', true)).toBe('light');
    expect(getInitialTheme('dark', false)).toBe('dark');
  });
  it('ignores invalid stored value', () => {
    expect(getInitialTheme('bogus', true)).toBe('dark');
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
