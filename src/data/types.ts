export type Status = 'published' | 'under-review' | 'in-preparation' | 'live-demo' | 'open-source' | 'open-tool' | 'coming-soon';
export type IconId = 'simulator' | 'docking' | 'surgtrack' | 'freehand' | 'prism' | 'odgclip' | 'discovery';
export interface Result { value: string; label: string; source: string }
export interface Link { label: string; href: string }
export interface Chapter { title: string; body: string; results: Result[]; link?: Link }
export interface Project {
  slug: string; title: string; hook: string; summary: string; how: string[]; results: Result[]; stack: string[];
  affiliation?: string; credits?: string; statuses: Status[]; links: Link[]; featured: boolean; order: number;
  icon?: IconId; chapters?: Chapter[];
}
export interface Paper { title: string; authors: string[]; venue: string; year?: number; status: Status; links: Link[]; bibtex?: string; note?: string; project?: string }
export interface Role { org: string; team: string; role: string; start: string; end: string; place: string; summary: string; bullets: string[] }
export interface LabItem { title: string; hook: string; results: Result[]; link: Link; moreLinks?: Link[]; media?: string; credit?: string }
