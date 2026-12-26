import { describe, it, expect } from 'vitest';
import { projects } from '../src/data/projects';
import { papers } from '../src/data/papers';
import { roles, education } from '../src/data/experience';
import { labItems } from '../src/data/lab';
import { site } from '../src/data/site';

const files: Record<string, unknown> = { projects, papers, roles, education, labItems, site };

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}
function hrefs(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => hrefs(x, out));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (k === 'href' && typeof x === 'string') out.push(x);
      else hrefs(x, out);
    }
  }
  return out;
}
const all = strings(files);
const allowedEmails = ['ashwin9084yt@gmail.com', 'ashwinnair20@iisertvm.ac.in'];

const order = ['docking', 'simulator', 'surgtrack', 'freehand', 'prism', 'odgclip', 'discovery'];
const bySlug = (s: string) => projects.find((p) => p.slug === s)!;

describe('projects', () => {
  it('has exactly 7 featured projects in order with icons', () => {
    expect(projects.length).toBe(7);
    const f = projects.filter((p) => p.featured).sort((a, b) => a.order - b.order);
    expect(f.map((p) => p.slug)).toEqual(order);
    expect(f.map((p) => p.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    f.forEach((p) => expect(p.icon).toBe(p.slug));
  });
  it('reads as a showcase: what, why, what it enables; no measured figures', () => {
    const figure = /\d\s*(%|mm|cm|fps|°|×|x\b)|\d+\s+of\s+\d+|\d[\d,.]*\s*(→|vs)\s*\d|±/;
    projects.forEach((p) => {
      expect(p.summary.length, p.slug).toBeGreaterThan(40);
      expect(p.why.length, p.slug).toBeGreaterThan(40);
      expect(p.enables.length, p.slug).toBeGreaterThan(0);
      const text = [p.hook, p.summary, p.why, ...p.enables, ...p.how, ...(p.chapters ?? []).map((c) => c.body)];
      for (const t of text) expect(figure.test(t), t).toBe(false);
    });
  });
  it('Trackerless 3D ultrasound and PRISM show no method internals while under review', () => {
    for (const s of ['freehand', 'prism']) expect(bySlug(s).how).toEqual([]);
  });
  it('Trackerless 3D ultrasound and PRISM have no github link and correct status', () => {
    for (const s of ['freehand', 'prism']) expect(bySlug(s).links.some((l) => l.href.includes('github.com'))).toBe(false);
    expect(bySlug('freehand').statuses).toContain('under-review');
    expect(bySlug('prism').statuses).toContain('in-preparation');
  });
  it('docking has four chapters, each with code and a clip', () => {
    const ch = bySlug('docking').chapters!;
    expect(ch.length).toBe(4);
    for (const c of ch) { expect(c.link?.href).toMatch(/^https:\/\/github\.com\/Ashwin9084\//); expect(c.clips?.length).toBeGreaterThan(0); for (const m of c.clips!) expect(m.src).toMatch(/^media\/docking\/ch\d[a-z]?\.mp4$/); }
    expect(ch[2].clips!.length).toBe(2);
    expect(ch[3].clips!.length).toBe(2);
    for (const c of ch) for (const m of c.clips!) expect(m.link?.href).toMatch(/^https:\/\/github\.com\/Ashwin9084\//);
  });
});

describe('safety', () => {
  const priv = ['SurgTrack','Ultrasound_Simulation','freehand','prism','RL-Docking','realclimbingroutes.com','Ultrasound-Guidance','MedicalAnalysis','multitask-plant'];
  it('no private repo hrefs', () => {
    const hs = hrefs(files);
    for (const h of hs) {
      for (const r of priv) expect(new RegExp(`Ashwin9084/${r.replace(/\./g, '\\.')}(?![\\w.-])`, 'i').test(h), h).toBe(false);
      expect(/tohnperfect\/(probe_action_recognizer|probe_pose_from_apriltags)/i.test(h), h).toBe(false);
    }
  });
  it('no email or phone', () => {
    for (const s of all) {
      for (const m of s.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []) expect(allowedEmails, s).toContain(m);
      expect(/\+\d[\d\s-]{9,}\d/.test(s), s).toBe(false);
      expect(s.includes('7304320308'), s).toBe(false);
    }
  });
  it('no banned strings', () => {
    for (const s of all) {
      expect(s.includes('Written to Generalize')).toBe(false);
      expect(s.includes('AAAI')).toBe(false);
    }
  });
  it('contact placeholders', () => {
    expect(site.emails).toEqual(['ashwin9084yt@gmail.com', 'ashwinnair20@iisertvm.ac.in']);
    expect(site.now).toBe('Tracking and reinforcement learning');
  });
});

describe('papers and lab', () => {
  it('has three published and two pending papers', () => {
    expect(papers.filter((p) => p.status === 'published').length).toBe(3);
    expect(papers.find((p) => p.title.startsWith('Trackerless 3D ultrasound'))!.status).toBe('under-review');
    expect(papers.find((p) => p.title.startsWith('PRISM'))!.status).toBe('in-preparation');
    papers.filter((p) => p.status !== 'published').forEach((p) => expect(p.links).toEqual([]));
  });
  it('lab items are headlines with an icon and a GitHub link', () => {
    expect(labItems.length).toBe(7);
    labItems.forEach((l) => {
      expect(l.link.href).toMatch(/^https:\/\/github\.com\/Ashwin9084\//);
      expect(/\d/.test(l.title.replace(/CS 285|GP-UCB|DQN/g, '')), l.title).toBe(false);
    });
    expect(new Set(labItems.map((l) => l.thumb)).size).toBe(labItems.length);
  });
});
