import type { IconId, Status } from './types';

export const statusLabel: Record<Status, string> = {
  'live-demo': 'Live demo',
  'under-review': 'Under review',
  'in-preparation': 'In preparation',
  'open-source': 'Open source',
  'open-tool': 'Open tool',
  published: 'Published',
  'coming-soon': 'Coming soon',
};

/** Alt text for each project icon poster (describes what the loop shows). */
export const iconAlt: Record<IconId, string> = {
  simulator: 'A stick-figure learner holds a mock ultrasound probe with a tag cube on a CPR torso, watched by two webcams on tripods; on the monitor a B-mode fan fills in and locks onto the target view',
  docking: 'A chaser spacecraft spirals down a glide slope inside an approach cone and docks softly with a tumbling target',
  surgtrack: 'A stick-figure surgeon with a head camera; an inset view shows tracking points and a box following the surgical field, losing it and finding it again',
  freehand: 'Fan-shaped 2D ultrasound frames stack into a 3D volume while a drifting path is pulled straight',
  prism: 'A tissue slide zooms between two resolutions; tiles regroup and one unfamiliar tile glows as uncertain',
  odgclip: 'Noise denoises into a ghostly unknown-class image that settles apart from three known-class clusters',
  discovery: 'Unlabelled points settle into known clusters while a leftover group splits into new classes',
};

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
/** Prefix a site-relative path with the configured base. */
export const url = (path: string) => {
  const p = path.replace(/^\//, '');
  return base + (p === '' || p.endsWith('/') || /\.[a-z0-9]+$/i.test(p) ? p : p + '/');
};

export const poster = (id: string, theme: 'light' | 'dark') => url(`posters/${id}-${theme}.svg`);

export const isTodo = (s: string) => s.includes('[[TODO') || s.startsWith('TODO_');

/** "Summer 2023" - "Summer 2023" collapses to one; TODO placeholders collapse to one marker. */
export function dateRange(start: string, end: string) {
  if (isTodo(start) || isTodo(end)) return '[[TODO: dates]]';
  return start === end ? start : `${start} – ${end}`;
}

/** Owner's name variants as they appear in author lists. */
export const isOwner = (author: string) => /^(Ashwin( R\.)? Nair|A\. Nair)\*?$/.test(author);

/**
 * Each project's accent (light page, dark page): a soft tint behind its icon, its section
 * markers and chips. Chosen to sit with the site palette and the hero's colours.
 */
export const accent: Record<IconId, { light: string; dark: string; name: string }> = {
  simulator: { light: '#1f8f8a', dark: '#5fd3c8', name: 'ultrasound teal' },
  docking: { light: '#4f55c9', dark: '#9aa2ff', name: 'space indigo' },
  surgtrack: { light: '#d3573c', dark: '#ff9c80', name: 'surgical coral' },
  freehand: { light: '#2a7cc0', dark: '#7cc2f5', name: 'sweep blue' },
  prism: { light: '#b8457f', dark: '#f39ac6', name: 'pathology rose' },
  odgclip: { light: '#c47f12', dark: '#f5c264', name: 'vision amber' },
  discovery: { light: '#7a4fc4', dark: '#c3a3ff', name: 'discovery violet' },
};
/** Inline CSS custom properties for a project's accent (`--acc` / `--acc-dark`). */
export const accentStyle = (id?: IconId) => (id ? `--acc:${accent[id].light};--acc-dark:${accent[id].dark}` : '');
