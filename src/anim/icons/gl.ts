// Shared WebGL renderer for the project icons: one canvas, one Points and one
// LineSegments draw call per icon, fed each frame from the icon's pure frame()
// (see kit.ts). Same conventions as the Slices hero: DPR <= 1.5, transparent
// canvas, cobalt on cream by day, phosphor additive glow by night.

import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, LineSegments, NormalBlending,
  OneFactor, PerspectiveCamera, Points, Scene, ShaderMaterial, SrcAlphaFactor, Vector3,
  WebGLRenderer,
} from 'three';
import type { AnimHandle, MountFn } from '../runtime';
import { Frame, MAX_INKS, camFor, projector, type IconDef, type IconInks } from './kit';

export const PALETTE = {
  light: { p: '#2B3FA0', s: '#B8B0A0', a: '#E0674B', size: 1, alpha: 0.9, line: 0.85 },
  dark: { p: '#7FE3D0', s: '#2A3550', a: '#F2B66D', size: 1.35, alpha: 0.75, line: 0.8 },
} as const;
const hex = (h: string, v: Vector3) =>
  v.set(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

const COMMON = /* glsl */ `
attribute vec3 aC;
uniform vec3 uP, uS, uA;
uniform vec3 uK[${MAX_INKS}];
uniform float uAlpha, uNight;
varying vec3 vC;
varying float vA;
vec3 tone(vec3 c) {
  vec3 base;
  if (c.x > 1.5) {
    // a named ink slot (s = 2 + i)
    int i = int(c.x - 1.5);
    base = uK[0];
    for (int k = 1; k < ${MAX_INKS}; k++) if (k == i) base = uK[k];
  } else {
    // By night the secondary ink is nearly the background, so lift it toward the primary a touch.
    vec3 s = mix(uS, mix(uS, uP, 0.35), uNight);
    base = mix(uP, s, c.x);
  }
  return mix(base, uA, c.y);
}`;

const PT_VERT = /* glsl */ `${COMMON}
attribute float aSize;
uniform float uPixel, uDist, uSize;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, aSize * uSize * uPixel * (uDist / -mv.z));
  vC = tone(aC);
  vA = aC.z * uAlpha;
}`;
const PT_FRAG = /* glsl */ `
uniform float uNight;
varying vec3 vC;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  float a = uNight > 0.5 ? exp(-r * r * 12.0) : 1.0 - smoothstep(0.32, 0.5, r);
  gl_FragColor = vec4(vC, a * vA);
}`;
const LN_VERT = /* glsl */ `${COMMON}
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vC = tone(aC);
  vA = aC.z * uAlpha;
}`;
const LN_FRAG = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() { gl_FragColor = vec4(vC, vA); }`;

/** Builds a MountFn that renders an IconDef. */
export function mountIcon(def: IconDef): MountFn {
  return (host, opts) => {
    const frame = new Frame(def.maxPts, def.maxSegs);

    const pGeo = new BufferGeometry();
    const pPos = new BufferAttribute(frame.pPos, 3), pCol = new BufferAttribute(frame.pCol, 3), pSize = new BufferAttribute(frame.pSize, 1);
    const sGeo = new BufferGeometry();
    const sPos = new BufferAttribute(frame.sPos, 3), sCol = new BufferAttribute(frame.sCol, 3);
    for (const a of [pPos, pCol, pSize, sPos, sCol]) a.setUsage(DynamicDrawUsage);
    pGeo.setAttribute('position', pPos); pGeo.setAttribute('aC', pCol); pGeo.setAttribute('aSize', pSize);
    sGeo.setAttribute('position', sPos); sGeo.setAttribute('aC', sCol);

    const pal = {
      uP: { value: new Vector3() }, uS: { value: new Vector3() }, uA: { value: new Vector3() }, uNight: { value: 0 },
      uK: { value: Array.from({ length: MAX_INKS }, () => new Vector3()) },
    };
    // Painted backdrop (static fills and gradients) under the canvas, rebuilt on resize / theme.
    let paintEl: SVGSVGElement | null = null;
    let theme: 'light' | 'dark' = opts.theme;
    let pw = 0, ph = 0;
    const repaint = () => {
      if (!def.style?.paint || !pw || !ph) return;
      if (!paintEl) {
        paintEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        paintEl.setAttribute('aria-hidden', 'true');
        paintEl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
        host.insertBefore(paintEl, host.firstChild);
      }
      paintEl.setAttribute('viewBox', `0 0 ${pw} ${ph}`);
      paintEl.innerHTML = def.style.paint(theme, projector(def.view, pw, ph), pw, ph, `ip-${def.id}`);
    };
    const pU = { ...pal, uAlpha: { value: 1 }, uPixel: { value: 1 }, uDist: { value: 1 }, uSize: { value: 1 } };
    const sU = { ...pal, uAlpha: { value: 1 } };
    const pMat = new ShaderMaterial({ uniforms: pU, vertexShader: PT_VERT, fragmentShader: PT_FRAG, transparent: true, depthTest: false, depthWrite: false });
    const sMat = new ShaderMaterial({ uniforms: sU, vertexShader: LN_VERT, fragmentShader: LN_FRAG, transparent: true, depthTest: false, depthWrite: false });
    const points = new Points(pGeo, pMat), lines = new LineSegments(sGeo, sMat);
    points.frustumCulled = false; lines.frustumCulled = false;
    lines.renderOrder = 0; points.renderOrder = 1;
    const scene = new Scene();
    scene.add(lines, points);
    const camera = new PerspectiveCamera(def.view.fov, 1.6, 0.05, 100);

    function setTheme(t: 'light' | 'dark') {
      const c = PALETTE[t];
      const ik: IconInks = def.style?.[t] ?? { p: c.p, s: c.s, a: c.a, inks: [] };
      hex(ik.p, pal.uP.value); hex(ik.s, pal.uS.value); hex(ik.a, pal.uA.value);
      for (let k = 0; k < MAX_INKS; k++) hex(ik.inks[k] ?? ik.p, pal.uK.value[k]);
      theme = t;
      repaint();
      pal.uNight.value = t === 'dark' ? 1 : 0;
      pU.uAlpha.value = c.alpha; pU.uSize.value = c.size; sU.uAlpha.value = c.line;
      for (const m of [pMat, sMat]) {
        if (t === 'dark') {
          // Additive glow that stays valid premultiplied output on a transparent canvas.
          m.blending = CustomBlending; m.blendEquation = AddEquation;
          m.blendSrc = SrcAlphaFactor; m.blendDst = OneFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneFactor;
        } else {
          m.blending = NormalBlending;
        }
        m.needsUpdate = true;
      }
    }
    setTheme(opts.theme);

    let t = def.still;
    function draw() {
      frame.reset();
      def.frame(t, frame);
      pGeo.setDrawRange(0, frame.np);
      sGeo.setDrawRange(0, frame.ns * 2);
      pPos.needsUpdate = true; pCol.needsUpdate = true; pSize.needsUpdate = true;
      sPos.needsUpdate = true; sCol.needsUpdate = true;
      renderer.render(scene, camera);
    }

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (e) {
      pGeo.dispose(); sGeo.dispose(); pMat.dispose(); sMat.dispose();
      throw e;
    }
    const canvas = renderer.domElement;
    let running = false, raf = 0, last = 0, disposed = false, broken = false;

    // Something went wrong (a scene threw, or the GPU dropped the context): stop for
    // good and let the poster show again.
    const fail = (why: unknown) => {
      if (broken) return;
      broken = true;
      pause();
      host.classList.remove('is-live');
      console.warn('[anim] icon stopped', def.id, why);
    };
    const onContextLost = (e: Event) => { e.preventDefault(); fail('webgl context lost'); };

    const onResize = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      if (w !== pw || h !== ph) { pw = w; ph = h; repaint(); }
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const cam = camFor(def.view, w / h);
      camera.aspect = w / h;
      camera.position.set(cam.eye[0], cam.eye[1], cam.eye[2]);
      camera.up.set(0, 1, 0);
      camera.lookAt(def.view.target[0], def.view.target[1], def.view.target[2]);
      camera.updateProjectionMatrix();
      pU.uDist.value = cam.dist;
      pU.uPixel.value = dpr * Math.min(1.8, Math.max(0.85, h / 200)); // sizes are tuned for a 200 px tall card
      if (!running && !broken) draw();
    };

    const loop = (now: number) => {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      t = (t + dt) % def.period;
      try {
        draw();
      } catch (e) {
        fail(e);
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    let ro: ResizeObserver | undefined;
    try {
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'relative';
      canvas.addEventListener('webglcontextlost', onContextLost);
      host.appendChild(canvas);
      ro = new ResizeObserver(onResize);
      ro.observe(host);
      onResize();
    } catch (e) {
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      pGeo.dispose(); sGeo.dispose(); pMat.dispose(); sMat.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      canvas.remove();
      throw e;
    }

    function resume() {
      if (running || disposed || broken || opts.reducedMotion) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    function pause() {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
    }
    // Start at `still`, the frame the poster shows, so the poster -> live crossfade
    // does not pop; reduced motion keeps that frame.
    resume();

    const handle: AnimHandle = {
      setTheme(next) { if (disposed || broken) return; setTheme(next); if (!running) draw(); },
      pause,
      resume,
      dispose() {
        if (disposed) return;
        disposed = true;
        pause();
        ro?.disconnect();
        canvas.removeEventListener('webglcontextlost', onContextLost);
        pGeo.dispose(); sGeo.dispose(); pMat.dispose(); sMat.dispose();
        renderer.dispose(); renderer.forceContextLoss();
        canvas.remove();
        paintEl?.remove();
      },
    };
    return handle;
  };
}
