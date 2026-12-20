// Lifecycle of the shared WebGL icon renderer (mountIcon) with a stubbed
// WebGLRenderer, run against every scene so new icons are covered automatically.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { BufferGeometry, ShaderMaterial } from 'three';
import { ICON_SCENES } from '../src/anim/icons/scenes';

const R = vi.hoisted(() => ({ throwOnCreate: false, instances: [] as any[] }));
vi.mock('three', async (importOriginal) => {
  const real = await importOriginal<typeof import('three')>();
  class FakeRenderer {
    domElement = document.createElement('canvas');
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
    dispose = vi.fn();
    forceContextLoss = vi.fn();
    constructor() {
      if (R.throwOnCreate) throw new Error('no webgl');
      R.instances.push(this);
    }
  }
  return { ...real, WebGLRenderer: FakeRenderer };
});

// Imported after the mock is registered (vi.mock is hoisted).
import { mountIcon } from '../src/anim/icons/gl';

let rafQueue: Map<number, FrameRequestCallback>;
let nextId: number;
const flushFrame = (now: number) => {
  const cbs = [...rafQueue.values()];
  rafQueue.clear();
  cbs.forEach((cb) => cb(now));
};

class FakeRO { observe = vi.fn(); disconnect = vi.fn(); constructor(_cb: ResizeObserverCallback) {} }

describe.each(ICON_SCENES.map((d) => [d.id, d] as const))('mountIcon(%s)', (_id, def) => {
  let host: HTMLElement;
  let geoDispose: ReturnType<typeof vi.spyOn>, matDispose: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    R.throwOnCreate = false; R.instances = [];
    rafQueue = new Map(); nextId = 1;
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { const id = nextId++; rafQueue.set(id, cb); return id; }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => { rafQueue.delete(id); }));
    vi.stubGlobal('ResizeObserver', FakeRO);
    document.body.innerHTML = '<div class="host" style="width:320px;height:200px"></div>';
    host = document.querySelector('.host') as HTMLElement;
    geoDispose = vi.spyOn(BufferGeometry.prototype, 'dispose');
    matDispose = vi.spyOn(ShaderMaterial.prototype, 'dispose');
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('mount → runs, pause stops RAF, resume restarts, dispose frees and is safe twice', () => {
    const h = mountIcon(def)(host, { theme: 'light', reducedMotion: false });
    const r = R.instances[0];
    expect(host.querySelector('canvas')).toBe(r.domElement);
    expect(rafQueue.size).toBe(1); // running right after mount
    const renders = r.render.mock.calls.length;
    flushFrame(16); flushFrame(32);
    expect(r.render.mock.calls.length).toBe(renders + 2);

    h.pause();
    expect(rafQueue.size).toBe(0);
    expect(cancelAnimationFrame).toHaveBeenCalled();

    h.resume();
    expect(rafQueue.size).toBe(1);
    h.resume(); // idempotent
    expect(rafQueue.size).toBe(1);

    h.dispose();
    expect(rafQueue.size).toBe(0);
    expect(host.querySelector('canvas')).toBeNull();
    expect(r.dispose).toHaveBeenCalledTimes(1);
    expect(r.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(geoDispose).toHaveBeenCalledTimes(2);
    expect(matDispose).toHaveBeenCalledTimes(2);

    expect(() => h.dispose()).not.toThrow();
    expect(r.dispose).toHaveBeenCalledTimes(1);
    expect(geoDispose).toHaveBeenCalledTimes(2);
    h.resume(); // no restart after dispose
    expect(rafQueue.size).toBe(0);
  });

  it('renderer constructor throwing frees geometry/materials and rethrows', () => {
    R.throwOnCreate = true;
    expect(() => mountIcon(def)(host, { theme: 'dark', reducedMotion: false })).toThrow('no webgl');
    expect(geoDispose).toHaveBeenCalledTimes(2);
    expect(matDispose).toHaveBeenCalledTimes(2);
    expect(host.querySelector('canvas')).toBeNull();
    expect(rafQueue.size).toBe(0);
  });

  it('theme change updates in place without rebuilding', () => {
    const h = mountIcon(def)(host, { theme: 'light', reducedMotion: false });
    const r = R.instances[0];
    h.pause();
    const before = r.render.mock.calls.length;
    h.setTheme('dark');
    expect(R.instances.length).toBe(1); // same renderer
    expect(geoDispose).not.toHaveBeenCalled();
    expect(matDispose).not.toHaveBeenCalled();
    expect(host.querySelectorAll('canvas').length).toBe(1);
    expect(r.render.mock.calls.length).toBe(before + 1); // paused: redrawn once in the new palette
    h.dispose();
  });

  it('reduced motion draws the still and never schedules frames', () => {
    const h = mountIcon(def)(host, { theme: 'light', reducedMotion: true });
    expect(rafQueue.size).toBe(0);
    expect(R.instances[0].render).toHaveBeenCalled();
    h.resume();
    expect(rafQueue.size).toBe(0);
    h.dispose();
  });
});

describe('mountIcon failure paths', () => {
  let host: HTMLElement;
  beforeEach(() => {
    R.throwOnCreate = false; R.instances = [];
    rafQueue = new Map(); nextId = 1;
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { const id = nextId++; rafQueue.set(id, cb); return id; }));
    vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => { rafQueue.delete(id); }));
    vi.stubGlobal('ResizeObserver', FakeRO);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.body.innerHTML = '<div class="host is-live" style="width:320px;height:200px"></div>';
    host = document.querySelector('.host') as HTMLElement;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('a scene that throws mid-loop stops the loop and hands back to the poster', () => {
    const base = ICON_SCENES[0];
    let boom = false;
    const def = { ...base, frame: (t: number, f: any) => { if (boom) throw new Error('scene bug'); base.frame(t, f); } };
    const h = mountIcon(def)(host, { theme: 'light', reducedMotion: false });
    boom = true;
    expect(() => flushFrame(16)).not.toThrow();
    expect(rafQueue.size).toBe(0);
    expect(host.classList.contains('is-live')).toBe(false);
    h.resume(); // stays stopped
    expect(rafQueue.size).toBe(0);
    h.dispose();
  });

  it('webglcontextlost is prevented, stops the loop and shows the poster', () => {
    const h = mountIcon(ICON_SCENES[0])(host, { theme: 'light', reducedMotion: false });
    const ev = new Event('webglcontextlost', { cancelable: true });
    host.querySelector('canvas')!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(rafQueue.size).toBe(0);
    expect(host.classList.contains('is-live')).toBe(false);
    h.dispose();
  });
});
