// A soft synthesised purr (Web Audio, no files). The AudioContext is created on the
// first call only, which only ever happens inside a click / key handler, so nothing
// is played or even allocated before someone pets the cat. A new purr stops the old one.

type AC = typeof AudioContext;

/** Total length of one purr, seconds. */
export const PURR_SECONDS = 1.2;
/** The rumble: amplitude modulation rate (a real cat purrs at roughly 25 Hz). */
export const PURR_RATE = 25;
const VOLUME = 0.22;

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let stopCurrent: (() => void) | null = null;

function ctor(win: unknown): AC | null {
  const w = win as { AudioContext?: AC; webkitAudioContext?: AC } | undefined;
  return w?.AudioContext ?? w?.webkitAudioContext ?? null;
}

/** Plays one purr. Returns false when Web Audio is unavailable (nothing happens then). */
export function playPurr(win: unknown = typeof window !== 'undefined' ? window : undefined): boolean {
  const C = ctor(win);
  if (!C) return false;
  try {
    if (!ctx) ctx = new C();
    if (ctx.state === 'suspended') void ctx.resume();
    stopCurrent?.();
    const ac = ctx, t0 = ac.currentTime, T = PURR_SECONDS;
    if (!noise) {
      noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * T), ac.sampleRate);
      const d = noise.getChannelData(0);
      let b = 0;
      for (let i = 0; i < d.length; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6; } // brownish noise
    }
    const src = ac.createBufferSource();
    src.buffer = noise;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8;
    // a quiet low tone gives the rumble body on small speakers
    const tone = ac.createOscillator();
    tone.type = 'triangle'; tone.frequency.value = 110;
    const toneG = ac.createGain(); toneG.gain.value = 0.18;
    // AM: rumble gain = 0.5 + 0.5 * sin(2 pi 25 t)
    const am = ac.createGain(); am.gain.value = 0.5;
    const lfo = ac.createOscillator(); lfo.frequency.value = PURR_RATE;
    const depth = ac.createGain(); depth.gain.value = 0.5;
    lfo.connect(depth).connect(am.gain);
    // envelope: two soft breaths in one purr
    const env = ac.createGain();
    const g = env.gain;
    g.setValueAtTime(0.0001, t0);
    g.linearRampToValueAtTime(VOLUME, t0 + 0.12);
    g.linearRampToValueAtTime(VOLUME * 0.55, t0 + T * 0.5);
    g.linearRampToValueAtTime(VOLUME * 0.9, t0 + T * 0.62);
    g.linearRampToValueAtTime(0.0001, t0 + T);
    src.connect(lp).connect(am);
    tone.connect(toneG).connect(am);
    am.connect(env).connect(ac.destination);
    const nodes = [src, tone, lfo];
    for (const n of nodes) { n.start(t0); n.stop(t0 + T + 0.05); }
    let done = false;
    const stop = () => {
      if (done) return;
      done = true;
      try { g.cancelScheduledValues(ac.currentTime); g.setValueAtTime(0.0001, ac.currentTime); } catch { /* ignore */ }
      for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } }
      try { env.disconnect(); } catch { /* ignore */ }
      if (stopCurrent === stop) stopCurrent = null;
    };
    src.onended = () => { if (stopCurrent === stop) stopCurrent = null; };
    stopCurrent = stop;
    return true;
  } catch {
    return false;
  }
}

/** Test hook: forget the context and any playing purr. */
export function resetPurrForTests(): void {
  stopCurrent = null; ctx = null; noise = null;
}
