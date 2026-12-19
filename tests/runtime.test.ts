import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { shouldAnimate, registerAnim, initAnims, type AnimHandle } from '../src/anim/runtime';

const base = { webgl: true, needsWebgl: true, reducedMotion: false, visible: true, tabVisible: true, narrow: false };

describe('shouldAnimate', () => {
  it('true when everything is fine', () => expect(shouldAnimate(base)).toBe(true));
  it('false on reduced motion', () => expect(shouldAnimate({ ...base, reducedMotion: true })).toBe(false));
  it('false when webgl needed but missing', () => expect(shouldAnimate({ ...base, webgl: false })).toBe(false));
  it('true without webgl when not needed', () => expect(shouldAnimate({ ...base, webgl: false, needsWebgl: false })).toBe(true));
  it('false when off-screen', () => expect(shouldAnimate({ ...base, visible: false })).toBe(false));
  it('false when tab hidden', () => expect(shouldAnimate({ ...base, tabVisible: false })).toBe(false));
  it('narrow disables only webgl animations', () => {
    expect(shouldAnimate({ ...base, narrow: true })).toBe(false);
    expect(shouldAnimate({ ...base, narrow: true, needsWebgl: false })).toBe(true);
  });
});

class FakeIO {
  static last: FakeIO;
  cb: IntersectionObserverCallback;
  constructor(cb: IntersectionObserverCallback) { this.cb = cb; FakeIO.last = this; }
  observe() {} unobserve() {} disconnect() {}
  fire(el: Element, isIntersecting: boolean) {
    this.cb([{ target: el, isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}
const mm = (reduced = false, narrow = false) => (q: string) =>
  ({ matches: q.includes('reduce') ? reduced : narrow, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;
const tick = () => new Promise((r) => setTimeout(r, 0));

function makeHandle() {
  const h = { setTheme: vi.fn(), pause: vi.fn(), resume: vi.fn(), dispose: vi.fn() };
  return h as typeof h & AnimHandle;
}
function setTabHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('initAnims', () => {
  let host: HTMLElement;
  let ctl: { dispose(): void };
  const opts = (o: Record<string, unknown> = {}) =>
    ({ IntersectionObserver: FakeIO as unknown as typeof IntersectionObserver, matchMedia: mm(), hasWebgl: () => true, ...o });

  beforeEach(() => {
    document.documentElement.dataset.theme = 'dark';
    document.body.innerHTML = '<div class="anim-slot"><img class="anim-poster"><div data-anim="t1"></div></div>';
    host = document.querySelector('[data-anim]') as HTMLElement;
    setTabHidden(false);
  });
  afterEach(() => { ctl?.dispose(); vi.restoreAllMocks(); });

  it('mount error keeps poster (no is-live) and only warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerAnim('t1', async () => ({ needsWebgl: false, mount: () => { throw new Error('boom'); } }));
    ctl = initAnims(opts());
    FakeIO.last.fire(host, true);
    await tick();
    expect(host.classList.contains('is-live')).toBe(false);
    expect(warn).toHaveBeenCalled();
  });

  it('loader rejection keeps poster', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerAnim('t1', () => Promise.reject(new Error('x')));
    ctl = initAnims(opts());
    FakeIO.last.fire(host, true);
    await tick();
    expect(host.classList.contains('is-live')).toBe(false);
  });

  it('unregistered id warns and does not throw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    host.dataset.anim = 'nope';
    ctl = initAnims(opts());
    FakeIO.last.fire(host, true);
    await tick();
    expect(warn).toHaveBeenCalled();
    expect(host.classList.contains('is-live')).toBe(false);
  });

  it('mounts with theme, adds is-live; tab hidden pauses, shown resumes; themechange forwarded', async () => {
    const h = makeHandle();
    const mount = vi.fn(() => h);
    registerAnim('t1', async () => ({ needsWebgl: false, mount }));
    ctl = initAnims(opts());
    FakeIO.last.fire(host, true);
    await tick();
    expect(mount).toHaveBeenCalledWith(host, { theme: 'dark', reducedMotion: false });
    expect(host.classList.contains('is-live')).toBe(true);
    setTabHidden(true);
    expect(h.pause).toHaveBeenCalled();
    setTabHidden(false);
    expect(h.resume).toHaveBeenCalled();
    window.dispatchEvent(new CustomEvent('themechange', { detail: 'light' }));
    expect(h.setTheme).toHaveBeenCalledWith('light');
    FakeIO.last.fire(host, false);
    expect(h.pause.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('does not double-mount when initAnims is called twice', async () => {
    const mount = vi.fn(makeHandle);
    registerAnim('t1', async () => ({ needsWebgl: false, mount }));
    ctl = initAnims(opts());
    initAnims(opts());
    FakeIO.last.fire(host, true);
    FakeIO.last.fire(host, true);
    await tick();
    expect(mount).toHaveBeenCalledTimes(1);
  });

  it('reduced motion never loads or mounts', async () => {
    const loader = vi.fn(async () => ({ needsWebgl: false, mount: () => makeHandle() }));
    registerAnim('t1', loader);
    ctl = initAnims(opts({ matchMedia: mm(true) }));
    FakeIO.last.fire(host, true);
    await tick();
    expect(loader).not.toHaveBeenCalled();
  });

  it('webgl animation is skipped without webgl and on narrow screens', async () => {
    const mount = vi.fn(makeHandle);
    registerAnim('t1', async () => ({ needsWebgl: true, mount }));
    ctl = initAnims(opts({ hasWebgl: () => false }));
    FakeIO.last.fire(host, true);
    await tick();
    ctl.dispose();
    ctl = initAnims(opts({ matchMedia: mm(false, true) }));
    FakeIO.last.fire(host, true);
    await tick();
    expect(mount).not.toHaveBeenCalled();
  });

  it('dispose disposes handle and removes is-live', async () => {
    const h = makeHandle();
    registerAnim('t1', async () => ({ needsWebgl: false, mount: () => h }));
    ctl = initAnims(opts());
    FakeIO.last.fire(host, true);
    await tick();
    ctl.dispose();
    expect(h.dispose).toHaveBeenCalled();
    expect(host.classList.contains('is-live')).toBe(false);
  });
});

describe('initAnims fixes', () => {
  let host: HTMLElement;
  let ctl: { dispose(): void };
  const opts = (o: Record<string, unknown> = {}) =>
    ({ IntersectionObserver: FakeIO as unknown as typeof IntersectionObserver, matchMedia: mm(), hasWebgl: () => true, ...o });
  beforeEach(() => {
    document.body.innerHTML = '<div data-anim="t2"></div>';
    host = document.querySelector('[data-anim]') as HTMLElement;
    setTabHidden(false);
  });
  afterEach(() => { ctl?.dispose(); vi.restoreAllMocks(); });

  it('narrow + meta.needsWebgl never calls loader', async () => {
    const loader = vi.fn(async () => ({ needsWebgl: true, mount: () => makeHandle() }));
    registerAnim('t2', loader, { needsWebgl: true });
    ctl = initAnims(opts({ matchMedia: mm(false, true) }));
    FakeIO.last.fire(host, true);
    await tick();
    expect(loader).not.toHaveBeenCalled();
  });
  it('no webgl + meta.needsWebgl never calls loader', async () => {
    const loader = vi.fn(async () => ({ needsWebgl: true, mount: () => makeHandle() }));
    registerAnim('t2', loader, { needsWebgl: true });
    ctl = initAnims(opts({ hasWebgl: () => false }));
    FakeIO.last.fire(host, true);
    await tick();
    expect(loader).not.toHaveBeenCalled();
  });
  it('loader resolves once per slot across repeated applies', async () => {
    const loader = vi.fn(async () => ({ needsWebgl: false, mount: () => makeHandle() }));
    registerAnim('t2', loader);
    ctl = initAnims(opts());
    for (let i = 0; i < 3; i++) { FakeIO.last.fire(host, false); FakeIO.last.fire(host, true); await tick(); }
    window.dispatchEvent(new Event('resize'));
    expect(loader).toHaveBeenCalledTimes(1);
  });
  it('mount that appends then throws leaves host clean', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerAnim('t2', async () => ({ needsWebgl: false, mount: (h) => { h.appendChild(document.createElement('canvas')); throw new Error('x'); } }));
    ctl = initAnims(opts());
    FakeIO.last.fire(host, true);
    await tick();
    expect(host.childNodes.length).toBe(0);
    expect(host.classList.contains('is-live')).toBe(false);
  });
});
