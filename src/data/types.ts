export type Status = 'published' | 'under-review' | 'in-preparation' | 'live-demo' | 'open-source' | 'open-tool' | 'coming-soon';
export type IconId = 'simulator' | 'docking' | 'surgtrack' | 'freehand' | 'prism' | 'odgclip' | 'discovery';
export interface Link { label: string; href: string }
/** A looping, muted clip under public/ (path without the base), with a description and an optional caption. */
export interface Clip { src: string; alt: string; cap?: string; link?: Link }
export interface Chapter { title: string; body: string; link?: Link; clips?: Clip[] }
/**
 * A featured project, written as a showcase (no figures): what it is (`summary`), why it
 * matters (`why`), what it makes possible (`enables`) and how it works (`how`).
 */
export interface Project {
  slug: string; title: string; hook: string; summary: string; why: string; enables: string[]; how: string[]; stack: string[];
  affiliation?: string; credits?: string; statuses: Status[]; links: Link[]; featured: boolean; order: number;
  icon?: IconId; chapters?: Chapter[];
}
export interface Paper { title: string; authors: string[]; venue: string; year?: number; status: Status; links: Link[]; bibtex?: string; note?: string; project?: string }
export interface Role { org: string; team: string; role: string; start: string; end: string; place: string; summary: string; bullets: string[] }
export type LabIcon = 'cheetah' | 'gradient' | 'arm' | 'maze' | 'bandit' | 'gpucb';
/**
 * A from-scratch experiment: a headline, a thumbnail (a frame from the repo when it shows a
 * scene, otherwise a drawn illustration), the drawn icon as a fallback, and the repo link.
 */
export type LabThumb = 'atari' | 'cheetah' | 'lunar' | 'pusht' | 'maze' | 'slot' | 'gpucb';
export interface LabItem { title: string; icon: LabIcon; thumb?: LabThumb; link: Link }
