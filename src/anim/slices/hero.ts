// Slices hero: one three.js Points cloud (single draw call) that morphs between
// procedural project shapes on the 47 s timeline. Loaded lazily by the anim
// runtime only on wide, WebGL-capable, motion-OK screens.

import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, Matrix3, NormalBlending, OneFactor,
  PerspectiveCamera, Points, Scene, ShaderMaterial, SrcAlphaFactor, Vector3,
  Vector4, WebGLRenderer,
} from 'three';
import type { AnimHandle, MountFn } from '../runtime';
import { buildShape, cheetahFrame, choreo, type BuiltShape, type SideState } from './shapes';
import { ORDER, SHAPE_TO_PROJECT, easeInOutCubic, holdOf, holdStart, phase, type ShapeId } from './timeline';

const FOV = 16;
const TAN = Math.tan(((FOV / 2) * Math.PI) / 180);
const MAX_TILT = (4 * Math.PI) / 180;
const JUMP_DUR = 2.4;

const PALETTE = {
  light: { p: '#2B3FA0', s: '#B8B0A0', a: '#E0674B', size: 2.0, alpha: 0.82 },
  dark: { p: '#7FE3D0', s: '#2A3550', a: '#F2B66D', size: 2.7, alpha: 0.62 },
} as const;
const hex = (h: string) => new Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

const VERT = /* glsl */ `
attribute vec3 aTo;
attribute vec4 aTone;   // fromTone, toTone, fromAccent (snapshot), fromAlpha (snapshot)
attribute float aIdx;
attribute vec3 aRnd;
uniform float uProgress, uTime, uSize, uPixel, uDist, uAlpha;
uniform vec4 uFR, uTR;              // group ranges: A.start, A.end, B.start, B.end
uniform vec3 uFOffA, uFOffB, uTOffA, uTOffB, uFPiv, uTPiv;
uniform mat3 uFRot, uTRot;
uniform vec3 uFMix, uTMix;          // accentA, accentB, alphaB
uniform vec4 uPulse;
uniform vec3 uColP, uColS, uColA;
varying vec3 vColor;
varying float vAlpha;

float inR(float i, vec2 r) { return step(r.x - 0.5, i) * step(i, r.y - 0.5); }
vec3 side(vec3 p, vec4 R, vec3 oa, vec3 ob, mat3 M, vec3 pv, out float ga, out float gb) {
  ga = inR(aIdx, R.xy); gb = inR(aIdx, R.zw);
  vec3 q = mix(p, M * (p - pv) + pv, 1.0 - ga - gb);
  return q + oa * ga + ob * gb;
}
void main() {
  float fa, fb, ta, tb;
  vec3 a = side(position, uFR, uFOffA, uFOffB, uFRot, uFPiv, fa, fb);
  vec3 b = side(aTo, uTR, uTOffA, uTOffB, uTRot, uTPiv, ta, tb);
  // Left-to-right sweep with a little per-point jitter: the morph reads as a scan.
  float delay = clamp(0.62 * (position.x * 0.5 + 0.5) + 0.38 * aRnd.x, 0.0, 1.0);
  float p = smoothstep(delay * 0.45, delay * 0.45 + 0.55, uProgress);
  vec3 pos = mix(a, b, p) + (aRnd - 0.5) * vec3(0.12, 0.1, 0.2) * sin(3.14159265 * p);
  pos.xy += 0.0035 * vec2(sin(uTime * 0.7 + aRnd.y * 40.0), cos(uTime * 0.6 + aRnd.z * 40.0));

  float acc = mix(max(fa * uFMix.x + fb * uFMix.y, aTone.z), ta * uTMix.x + tb * uTMix.y, p);
  float alphaG = mix(mix(1.0, uFMix.z, fb) * aTone.w, mix(1.0, uTMix.z, tb), p);
  float tone = mix(aTone.x, aTone.y, p);
  float pulse = uPulse.w * (1.0 - smoothstep(0.0, 0.17, distance(pos, uPulse.xyz)));
  acc = max(acc, pulse);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.75 + 0.5 * aRnd.y) * (1.0 + 0.8 * pulse) * mix(1.0, 0.85, tone);
  gl_PointSize = size * uPixel * (uDist / -mv.z);
  vColor = mix(mix(uColP, uColS, tone), uColA, acc);
  vAlpha = uAlpha * alphaG * mix(1.0, 0.8, tone) * (0.6 + 0.4 * aRnd.z) * (1.0 + 0.6 * acc);
}`;

const FRAG = /* glsl */ `
uniform float uNight;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  float a;
  if (uNight > 0.5) {
    a = exp(-r * r * 13.0);                                  // phosphor glow
  } else {
    a = 1.0 - smoothstep(0.3, 0.5, r);
    a *= mix(0.5, 1.0, step(1.0, mod(gl_FragCoord.y, 3.0))); // engraved scan-line dither
  }
  gl_FragColor = vec4(vColor, a * vAlpha);
}`;

const EMPTY: SideState = choreo('tiles', 0); // no groups, identity rotation

export const mount: MountFn = (host, opts) => {
  const root = host.closest<HTMLElement>('[data-hero]') ?? host;
  const N = Math.round(Math.min(8000, Math.max(5000, host.clientWidth * 11)));

  const shapes = {} as Record<ShapeId, BuiltShape>;
  for (const id of ORDER) shapes[id] = buildShape(id, N, 1);

  // ---- geometry ----
  const geo = new BufferGeometry();
  const posA = new BufferAttribute(new Float32Array(3 * N), 3);
  const toA = new BufferAttribute(new Float32Array(3 * N), 3);
  const toneA = new BufferAttribute(new Float32Array(4 * N), 4);
  const idx = new Float32Array(N), rnd = new Float32Array(3 * N);
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < N; i++) { idx[i] = i; rnd[3 * i] = rand(); rnd[3 * i + 1] = rand(); rnd[3 * i + 2] = rand(); }
  for (const a of [posA, toA, toneA]) a.setUsage(DynamicDrawUsage);
  geo.setAttribute('position', posA);
  geo.setAttribute('aTo', toA);
  geo.setAttribute('aTone', toneA);
  geo.setAttribute('aIdx', new BufferAttribute(idx, 1));
  geo.setAttribute('aRnd', new BufferAttribute(rnd, 3));

  const u = {
    uProgress: { value: 0 }, uTime: { value: 0 }, uSize: { value: 2 }, uPixel: { value: 1 }, uDist: { value: 3.5 }, uAlpha: { value: 0.8 },
    uFR: { value: new Vector4() }, uTR: { value: new Vector4() },
    uFOffA: { value: new Vector3() }, uFOffB: { value: new Vector3() }, uTOffA: { value: new Vector3() }, uTOffB: { value: new Vector3() },
    uFPiv: { value: new Vector3() }, uTPiv: { value: new Vector3() },
    uFRot: { value: new Matrix3() }, uTRot: { value: new Matrix3() },
    uFMix: { value: new Vector3() }, uTMix: { value: new Vector3() },
    uPulse: { value: new Vector4() },
    uColP: { value: new Vector3() }, uColS: { value: new Vector3() }, uColA: { value: new Vector3() },
    uNight: { value: 0 },
  };
  const mat = new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  const scene = new Scene();
  scene.add(points);
  const camera = new PerspectiveCamera(FOV, 2.55, 0.1, 20);

  // ---- buffers ----
  let loadedFrom: ShapeId | 'snapshot' | null = null;
  let loadedTo: ShapeId | null = null;
  const fromRanges = new Vector4(), toRanges = new Vector4();
  const rangesOf = (id: ShapeId, v: Vector4) => { const l = shapes[id].layout; v.set(l.a[0], l.a[1], l.b[0], l.b[1]); };
  function loadFrom(id: ShapeId) {
    if (loadedFrom === id) return;
    const s = shapes[id], t = toneA.array as Float32Array;
    (posA.array as Float32Array).set(s.pos);
    for (let i = 0; i < N; i++) { t[4 * i] = s.tone[i]; t[4 * i + 2] = 0; t[4 * i + 3] = 1; }
    rangesOf(id, fromRanges);
    posA.needsUpdate = true; toneA.needsUpdate = true; loadedFrom = id;
  }
  function loadTo(id: ShapeId) {
    if (loadedTo === id) return;
    const s = shapes[id], t = toneA.array as Float32Array;
    (toA.array as Float32Array).set(s.pos);
    for (let i = 0; i < N; i++) t[4 * i + 1] = s.tone[i];
    rangesOf(id, toRanges);
    toA.needsUpdate = true; toneA.needsUpdate = true; loadedTo = id;
  }
  const v3 = (v: Vector3, a: readonly number[]) => v.set(a[0], a[1], a[2]);
  const sideU = {
    F: { offA: u.uFOffA.value, offB: u.uFOffB.value, piv: u.uFPiv.value, rot: u.uFRot.value, mix: u.uFMix.value },
    T: { offA: u.uTOffA.value, offB: u.uTOffB.value, piv: u.uTPiv.value, rot: u.uTRot.value, mix: u.uTMix.value },
  };
  function applySide(st: SideState, pre: 'F' | 'T') {
    const s = sideU[pre], r = st.rot;
    v3(s.offA, st.offA); v3(s.offB, st.offB); v3(s.piv, st.pivot);
    s.rot.set(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]);
    s.mix.set(st.accA, st.accB, st.alphaB);
  }

  // CPU mirror of the vertex shader's position/colour blend (minus shimmer), used to
  // freeze the current frame when a visitor jumps to a shape, so nothing pops.
  const fromState = { st: EMPTY }, toState = { st: EMPTY };
  function snapshot() {
    const P = posA.array as Float32Array, T = toA.array as Float32Array, K = toneA.array as Float32Array;
    const out = new Float32Array(3 * N), tone = new Float32Array(N), acc = new Float32Array(N), alpha = new Float32Array(N);
    const prog = u.uProgress.value;
    const sideP = (p: Float32Array, i: number, R: Vector4, st: SideState, o: number[]) => {
      const ga = i >= R.x && i < R.y ? 1 : 0, gb = i >= R.z && i < R.w ? 1 : 0;
      let x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2];
      if (!ga && !gb) {
        const r = st.rot, c = st.pivot, dx = x - c[0], dy = y - c[1], dz = z - c[2];
        x = r[0] * dx + r[1] * dy + r[2] * dz + c[0]; y = r[3] * dx + r[4] * dy + r[5] * dz + c[1]; z = r[6] * dx + r[7] * dy + r[8] * dz + c[2];
      }
      const off = ga ? st.offA : gb ? st.offB : null;
      if (off) { x += off[0]; y += off[1]; z += off[2]; }
      o[0] = x; o[1] = y; o[2] = z; o[3] = ga; o[4] = gb;
    };
    const a = [0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0];
    const fs = fromState.st, ts = toState.st;
    for (let i = 0; i < N; i++) {
      sideP(P, i, fromRanges, fs, a); sideP(T, i, toRanges, ts, b);
      const delay = Math.min(1, Math.max(0, 0.62 * (P[3 * i] * 0.5 + 0.5) + 0.38 * rnd[3 * i]));
      const e0 = delay * 0.45, x = Math.min(1, Math.max(0, (prog - e0) / 0.55)), p = x * x * (3 - 2 * x);
      const lift = Math.sin(Math.PI * p);
      out[3 * i] = a[0] + (b[0] - a[0]) * p + (rnd[3 * i] - 0.5) * 0.12 * lift;
      out[3 * i + 1] = a[1] + (b[1] - a[1]) * p + (rnd[3 * i + 1] - 0.5) * 0.1 * lift;
      out[3 * i + 2] = a[2] + (b[2] - a[2]) * p + (rnd[3 * i + 2] - 0.5) * 0.2 * lift;
      tone[i] = K[4 * i] + (K[4 * i + 1] - K[4 * i]) * p;
      const accF = Math.max(a[3] * fs.accA + a[4] * fs.accB, K[4 * i + 2]), accT = b[3] * ts.accA + b[4] * ts.accB;
      acc[i] = accF + (accT - accF) * p;
      const alF = (a[4] ? fs.alphaB : 1) * K[4 * i + 3], alT = b[4] ? ts.alphaB : 1;
      alpha[i] = alF + (alT - alF) * p;
    }
    P.set(out);
    for (let i = 0; i < N; i++) { K[4 * i] = tone[i]; K[4 * i + 2] = acc[i]; K[4 * i + 3] = alpha[i]; }
    fromRanges.set(N, N, N, N);
    posA.needsUpdate = true; toneA.needsUpdate = true; loadedFrom = 'snapshot';
  }

  // ---- theme ----
  let theme = opts.theme;
  function setTheme(t: 'light' | 'dark') {
    theme = t;
    const c = PALETTE[t];
    u.uColP.value.copy(hex(c.p)); u.uColS.value.copy(hex(c.s)); u.uColA.value.copy(hex(c.a));
    u.uSize.value = c.size; u.uAlpha.value = c.alpha; u.uNight.value = t === 'dark' ? 1 : 0;
    if (t === 'dark') {
      // Additive glow that stays valid premultiplied output on a transparent canvas.
      mat.blending = CustomBlending; mat.blendEquation = AddEquation;
      mat.blendSrc = SrcAlphaFactor; mat.blendDst = OneFactor; mat.blendSrcAlpha = OneFactor; mat.blendDstAlpha = OneFactor;
    } else {
      mat.blending = NormalBlending;
    }
    mat.needsUpdate = true;
  }
  setTheme(theme);

  // ---- state ----
  let t = 0, elapsed = 0, last = 0, raf = 0, running = false;
  let jump: { to: ShapeId; start: number } | null = null;
  let shown: ShapeId | null = null, shownHolding = false, holding = true, current: ShapeId = ORDER[0];
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };

  function announce(id: ShapeId, hold: boolean) {
    if (id === shown && hold === shownHolding) return;
    shown = id; shownHolding = hold;
    root.dispatchEvent(new CustomEvent('hero:shape', { detail: { id, holding: hold } }));
  }

  function step(dt: number) {
    t += dt; elapsed += dt;
    u.uTime.value = elapsed;
    if (jump) {
      const k = Math.min(1, (elapsed - jump.start) / JUMP_DUR);
      fromState.st = EMPTY; toState.st = choreo(jump.to, 0);
      applySide(EMPTY, 'F'); applySide(toState.st, 'T');
      u.uFR.value.set(N, N, N, N); u.uTR.value.copy(toRanges);
      u.uProgress.value = easeInOutCubic(k);
      u.uPulse.value.set(0, 0, 0, 0);
      holding = false; current = jump.to;
      announce(jump.to, false);
      if (k >= 1) { t = holdStart(jump.to); jump = null; }
      else return;
    }
    const ph = phase(t);
    loadFrom(ph.from); loadTo(ph.to);
    u.uFR.value.copy(fromRanges); u.uTR.value.copy(toRanges);
    if (ph.holding) {
      const st = choreo(ph.from, ph.h);
      fromState.st = st; toState.st = st;
      applySide(st, 'F'); applySide(st, 'T');
      u.uProgress.value = 0;
      u.uPulse.value.set(st.pulse[0], st.pulse[1], st.pulse[2], st.pulse[3]);
      if (ph.from === 'cheetah') { // gallop: re-pose the cloud on the CPU each frame
        cheetahFrame(N, ph.h, holdOf('cheetah'), 1, posA.array as Float32Array);
        posA.needsUpdate = true;
      }
    } else {
      fromState.st = choreo(ph.from, 1); toState.st = choreo(ph.to, 0);
      applySide(fromState.st, 'F'); applySide(toState.st, 'T');
      u.uProgress.value = ph.progress;
      const pw = fromState.st.pulse;
      u.uPulse.value.set(pw[0], pw[1], pw[2], pw[3] * (1 - ph.progress));
    }
    holding = ph.holding;
    current = ph.holding || ph.progress < 0.5 ? ph.from : ph.to;
    announce(current, holding);
  }

  // ---- renderer (created last; anything after it is guarded) ----
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    geo.dispose(); mat.dispose();
    throw e;
  }
  const canvas = renderer.domElement;
  const onResize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const halfH = Math.max(0.5, 1.02 / aspect);
    const dist = halfH / TAN;
    camera.aspect = aspect; camera.position.set(0, 0, dist); camera.updateProjectionMatrix();
    u.uDist.value = dist; u.uPixel.value = dpr * (h / 270); // sizes are tuned for a ~270px tall window
    if (!running && !broken) render();
  };
  const render = () => renderer.render(scene, camera);

  const onPointer = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    if (!r.width) return;
    tilt.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    tilt.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  };
  const onLeave = () => { tilt.tx = 0; tilt.ty = 0; };
  const onClick = () => { if (!broken && holding && !jump) window.location.assign(SHAPE_TO_PROJECT[current]); };
  const onJump = (e: Event) => {
    const id = (e as CustomEvent).detail as ShapeId;
    if (broken || !ORDER.includes(id)) return;
    if (!jump && holding && current === id) return;
    snapshot();
    loadTo(id);
    jump = { to: id, start: elapsed };
    announce(id, false);
    if (!running) { step(0); render(); }
  };

  let cursor = '';
  const setCursor = (c: string) => { if (c !== cursor) { cursor = c; host.style.cursor = c; } };

  // A frame threw or the GPU dropped the context: stop for good and let the poster show again.
  let broken = false;
  const fail = (why: unknown) => {
    if (broken) return;
    broken = true;
    pause();
    host.classList.remove('is-live');
    root.dispatchEvent(new CustomEvent('hero:offline'));
    console.warn('[anim] hero stopped', why);
  };
  const onContextLost = (e: Event) => { e.preventDefault(); fail('webgl context lost'); };

  const loop = (now: number) => {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    step(dt);
    const k = 1 - Math.exp(-dt * 2.2);
    tilt.x += (tilt.ty * MAX_TILT * 0.7 - tilt.x) * k;
    tilt.y += (tilt.tx * MAX_TILT - tilt.y) * k;
    points.rotation.set(tilt.x, tilt.y + 0.045 * Math.sin(elapsed * 0.09), 0);
    points.scale.setScalar(1 + 0.006 * Math.sin(elapsed * 0.8));
    setCursor(holding && !jump ? 'pointer' : '');
    render();
  };
  const tick = (now: number) => {
    try {
      loop(now);
    } catch (e) {
      fail(e);
      return;
    }
    if (running) raf = requestAnimationFrame(tick);
  };

  let ro: ResizeObserver | undefined;
  try {
    canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('webglcontextlost', onContextLost);
    host.appendChild(canvas);
    ro = new ResizeObserver(onResize);
    ro.observe(host);
    onResize();
    step(0);
    render();
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    host.addEventListener('click', onClick);
    root.addEventListener('hero:jump', onJump);
  } catch (e) {
    ro?.disconnect();
    canvas.removeEventListener('webglcontextlost', onContextLost);
    geo.dispose(); mat.dispose(); renderer.dispose(); renderer.forceContextLoss();
    canvas.remove();
    root.dispatchEvent(new CustomEvent('hero:offline'));
    throw e;
  }

  function resume() {
    if (running || broken || opts.reducedMotion) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
    setCursor('');
  }
  resume();

  const handle: AnimHandle = {
    setTheme(next) { setTheme(next); if (!running && !broken) render(); },
    pause,
    resume,
    dispose() {
      pause();
      ro?.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('click', onClick);
      root.removeEventListener('hero:jump', onJump);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      geo.dispose(); mat.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      canvas.remove();
      root.dispatchEvent(new CustomEvent('hero:offline'));
    },
  };
  return handle;
};

export const needsWebgl = true;
