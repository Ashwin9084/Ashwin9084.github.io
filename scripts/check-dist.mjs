// Post-build checks on dist/. Run by `npm run check` (astro build && node scripts/check-dist.mjs).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const slugs = ['simulator', 'docking', 'surgtrack', 'freehand', 'prism', 'odgclip', 'discovery'];
const required = ['index', 'projects/index', ...slugs.map((s) => `projects/${s}`), 'papers', 'lab', 'about'];
const privateRepos = ['SurgTrack', 'Ultrasound_Simulation', 'freehand', 'prism', 'Orbital-Inspection-and-Docking-RL', 'RL-Docking',
  'Ultrasound-Guidance', 'MedicalAnalysis', 'multitask-plant'];
// The owner's two public addresses (approved for the site); any other address fails.
const allowedEmails = ['ashwin9084yt@gmail.com', 'ashwinnair20@iisertvm.ac.in'];
const banned = ['Written to Generalize', 'AAAI', 'credit its authors', 'credit to its authors'];

const errors = [];
let contactHtml = '';
const fail = (file, msg) => errors.push(`${file}: ${msg}`);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.html')) out.push(p);
  }
  return out;
}

const rel = (p) => relative(dist, p).split(sep).join('/');
// A route like `papers` may be built as papers/index.html or papers.html; `projects/index` as projects/index.html.
const candidates = (route) => [join(dist, `${route}.html`), join(dist, route, 'index.html')];

// 1. required pages exist; the dev-only icons page must not ship
for (const r of required) {
  if (!candidates(r).some(existsSync)) fail(r, 'page missing');
}
if (existsSync(join(dist, 'dev'))) fail('dev', 'dist/dev/ exists (dev-only pages must not be built for production)');

const files = walk(dist);
if (files.length === 0) fail('dist', 'no HTML files (run astro build first)');

for (const file of files) {
  const name = rel(file);
  const html = readFileSync(file, 'utf8');
  const doc = new JSDOM(html).window.document;

  // 2. every [data-anim] has a sibling poster <img> with non-empty alt
  for (const el of doc.querySelectorAll('[data-anim]')) {
    const parent = el.parentElement;
    const posters = parent ? [...parent.children].filter((c) => c !== el && c.tagName === 'IMG') : [];
    if (posters.length === 0) fail(name, `[data-anim="${el.getAttribute('data-anim')}"] has no sibling poster <img>`);
    for (const img of posters) if (!(img.getAttribute('alt') ?? '').trim()) fail(name, `poster for "${el.getAttribute('data-anim')}" has empty alt`);
  }

  // 3. no email, phone or private repo URL anywhere in the HTML
  const emails = (html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [])
    .filter((m) => !/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(m))
    .filter((m) => !allowedEmails.includes(m));
  if (emails.length) fail(name, `email not on the allow-list: ${emails.slice(0, 3).join(', ')}`);
  if (/\+\d[\d\s-]{9,}\d/.test(html)) fail(name, 'phone-like text');
  if (html.includes('7304320308')) fail(name, 'phone number');
  for (const r of privateRepos) {
    if (new RegExp(`Ashwin9084/${r.replace(/[.]/g, '\\.')}(?![\\w.-])`, 'i').test(html)) fail(name, `private repo URL: ${r}`);
  }
  if (/tohnperfect\/(probe_action_recognizer|probe_pose_from_apriltags)/i.test(html)) fail(name, 'private tohnperfect repo URL');
  if (/realclimbingroutes\.com/i.test(html)) fail(name, 'private climbing site URL');

  // 3b. no placeholder hrefs (TODO_SCHOLAR etc. must render as non-links until real URLs exist)
  for (const a of doc.querySelectorAll('[href]')) {
    if (/^\s*TODO_/i.test(a.getAttribute('href') ?? '')) fail(name, `placeholder href "${a.getAttribute('href')}"`);
  }

  // 3c. the home page and projects index show all 7 animated project icons; besides them,
  // home has the rooftop hero and the projects index has the Slices header
  const headerFor = { 'index.html': 'hero', 'projects/index.html': 'slices' };
  if (name in headerFor) {
    const ids = [...doc.querySelectorAll('[data-anim]')].map((e) => e.getAttribute('data-anim'));
    const proj = ids.filter((id) => slugs.includes(id));
    if (proj.length !== 7 || new Set(proj).size !== 7) fail(name, `want 7 distinct project [data-anim] slots, got ${proj.length} (${proj.join(', ')})`);
    const header = headerFor[name];
    if (ids.filter((id) => id === header).length !== 1) fail(name, `want one "${header}" [data-anim] slot`);
    const extra = ids.filter((id) => !slugs.includes(id) && id !== header);
    if (extra.length) fail(name, `unexpected [data-anim] ids: ${extra.join(', ')}`);
  }
  if (name === 'index.html' || name === 'about/index.html') contactHtml += html;

  // 4. banned strings
  for (const b of banned) if (html.includes(b)) fail(name, `banned text "${b}"`);

  // 5. one <h1>, a meta description, lang="en", og:title
  const h1 = doc.querySelectorAll('h1').length;
  if (h1 !== 1) fail(name, `${h1} <h1> elements (want 1)`);
  const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
  if (!desc.trim()) fail(name, 'missing <meta name="description">');
  if (doc.documentElement.getAttribute('lang') !== 'en') fail(name, 'missing lang="en"');
  if (!doc.querySelector('meta[property="og:title"]')) fail(name, 'missing og:title');
}

// 6. both public emails are reachable from Home or About
for (const e of allowedEmails) if (!contactHtml.includes(`mailto:${e}`)) fail('index/about', `public email ${e} not linked`);

if (errors.length) {
  console.error(`check-dist: ${errors.length} problem(s)\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`check-dist: OK (${files.length} HTML files, ${required.length} required pages)`);
