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
  docking: 'A small chaser spacecraft tours a gold satellite face by face, pausing at each face while its camera cone scans the dots there from grey to green, then lines up in front of the red docking port, closes in and docks with a soft pulse',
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

