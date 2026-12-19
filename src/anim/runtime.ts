export interface AnimHandle {
  setTheme(t: 'light' | 'dark'): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}
export type MountFn = (
  host: HTMLElement,
  opts: { theme: 'light' | 'dark'; reducedMotion: boolean },
) => AnimHandle;

export interface GateEnv {
  webgl: boolean;
  needsWebgl: boolean;
  reducedMotion: boolean;
  visible: boolean;
  tabVisible: boolean;
  narrow: boolean;
}

export function shouldAnimate(env: GateEnv): boolean {
  if (env.reducedMotion) return false;
  if (!env.visible || !env.tabVisible) return false;
  if (env.needsWebgl && (!env.webgl || env.narrow)) return false;
  return true;
}

type Loader = () => Promise<{ mount: MountFn; needsWebgl: boolean }>;
interface AnimMeta { needsWebgl?: boolean }
const registry = new Map<string, { loader: Loader; meta?: AnimMeta }>();

export function registerAnim(id: string, loader: Loader, meta?: AnimMeta): void {
  registry.set(id, { loader, meta });
}

export interface InitOptions {
  IntersectionObserver?: typeof IntersectionObserver;
  matchMedia?: (q: string) => MediaQueryList;
  hasWebgl?: () => boolean;
  root?: ParentNode;
}
export interface AnimController {
  dispose(): void;
}

let webglCache: boolean | undefined;
function detectWebgl(): boolean {
  if (webglCache !== undefined) return webglCache;
  try {
    const c = document.createElement('canvas');
    webglCache = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webglCache = false;
  }
  return webglCache;
}

const currentTheme = (): 'light' | 'dark' =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

let active: AnimController | null = null;

export function initAnims(options: InitOptions = {}): AnimController {
  if (active) return active;
  if (typeof document === 'undefined') return { dispose() {} };

  const IO = options.IntersectionObserver ?? (typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : undefined);
  const mq = options.matchMedia ?? (typeof matchMedia !== 'undefined' ? matchMedia.bind(window) : undefined);
  const hasWebgl = options.hasWebgl ?? detectWebgl;
  const root = options.root ?? document;

  const reduced = () => !!mq?.('(prefers-reduced-motion: reduce)').matches;
  const narrow = () => !!mq?.('(max-width: 599px)').matches;

  interface Slot {
    host: HTMLElement;
    id: string;
    visible: boolean;
    loading: boolean;
    failed: boolean;
    needsWebgl: boolean;
    handle?: AnimHandle;
    mod?: { mount: MountFn; needsWebgl: boolean };
    running: boolean;
  }
  const slots: Slot[] = [];
  const warned = new Set<string>();
  let disposed = false;

  const gate = (s: Slot, needsWebgl: boolean) =>
    shouldAnimate({
      webgl: hasWebgl(), needsWebgl, reducedMotion: reduced(),
      visible: s.visible, tabVisible: !document.hidden, narrow: narrow(),
    });

  function apply(s: Slot) {
    if (disposed || s.failed) return;
    if (!s.handle) {
      // Pre-load gate: needsWebgl unknown yet, so only check the universal conditions.
      if (!s.loading && gate(s, false)) void load(s);
      return;
    }
    try {
      const go = gate(s, s.needsWebgl);
      if (go && !s.running) { s.handle.resume(); s.running = true; }
      else if (!go && s.running) { s.handle.pause(); s.running = false; }
    } catch (e) {
      console.warn('[anim] runtime error', s.id, e);
    }
  }

  async function load(s: Slot) {
    const entry = registry.get(s.id);
    if (!entry) {
      s.failed = true;
      if (!warned.has(s.id)) { warned.add(s.id); console.warn(`[anim] no animation registered for "${s.id}"`); }
      return;
    }
    if (!s.mod && entry.meta?.needsWebgl && (narrow() || !hasWebgl())) return; // poster stays, no download
    s.loading = true;
    try {
      const mod = s.mod ?? (await entry.loader());
      if (disposed) return;
      s.mod = mod;
      s.needsWebgl = mod.needsWebgl;
      // Re-check with the real needsWebgl; if not allowed now, stay on poster and retry later.
      if (!gate(s, mod.needsWebgl)) {
        return;
      }
      s.handle = mod.mount(s.host, { theme: currentTheme(), reducedMotion: reduced() });
      s.running = true;
      s.host.classList.add('is-live');
    } catch (e) {
      s.failed = true;
      s.host.classList.remove('is-live');
      s.host.replaceChildren();
      console.warn('[anim] mount failed for', s.id, e);
    } finally {
      s.loading = false;
    }
  }

  const hosts = Array.from(root.querySelectorAll<HTMLElement>('[data-anim]'));
  const io = IO
    ? new IO((entries) => {
        for (const e of entries) {
          const s = slots.find((x) => x.host === e.target);
          if (s) { s.visible = e.isIntersecting; apply(s); }
        }
      }, { rootMargin: '100px' })
    : null;

  for (const host of hosts) {
    const s: Slot = { host, id: host.dataset.anim ?? '', visible: !io, loading: false, failed: false, needsWebgl: false, running: false };
    slots.push(s);
    io?.observe(host);
  }
  if (!io) slots.forEach(apply);

  const onVis = () => slots.forEach(apply);
  const onTheme = (e: Event) => {
    const t = (e as CustomEvent).detail === 'dark' ? 'dark' : 'light';
    for (const s of slots) {
      try { s.handle?.setTheme(t); } catch (err) { console.warn('[anim] setTheme failed', s.id, err); }
    }
  };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('themechange', onTheme);
  window.addEventListener('resize', onVis);

  const controller: AnimController = {
    dispose() {
      disposed = true;
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('themechange', onTheme);
      window.removeEventListener('resize', onVis);
      for (const s of slots) {
        try { s.handle?.dispose(); } catch (e) { console.warn('[anim] dispose failed', s.id, e); }
        s.handle = undefined;
        s.host.classList.remove('is-live');
      }
      if (active === controller) active = null;
    },
  };
  active = controller;
  return controller;
}
