export type Theme = 'light' | 'dark';

/** Light by default (whatever the OS prefers); a choice made with the toggle is remembered. */
export function getInitialTheme(stored: string | null): Theme {
  return stored === 'dark' ? 'dark' : 'light';
}

export function applyTheme(t: Theme): void {
  document.documentElement.dataset.theme = t;
  window.dispatchEvent(new CustomEvent('themechange', { detail: t }));
}
