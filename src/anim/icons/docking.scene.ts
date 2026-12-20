// Docking icon: a chaser spirals down a glide slope inside a faint approach cone
// toward a tumbling target, which steadies as the chaser closes; a soft accent
// flash marks contact, the pair holds, then the loop fades and repeats.

import { type IconDef, type Frame, clamp01, envelope, rng, smooth, ink, wash } from './kit.ts';

const PERIOD = 10;
const T_CONTACT = 6.8; // approach ends
const T_STEADY = 6.2; // target spin reaches zero
const D0 = 1.75; // start distance from the port along +x
const CONE = (18 * Math.PI) / 180;
const TAN = Math.tan(CONE);
const PORT = 0.27; // port x when aligned
const W0 = 1.35; // initial spin rate, rad/s
const PHI_F = (W0 * T_STEADY) / 2;
const AXIS = (() => { const n = Math.hypot(0.35, 1, 0.45); return [0.35 / n, 1 / n, 0.45 / n] as const; })();

const r = rng(11);
const STARS = Array.from({ length: 46 }, () => [(r() - 0.5) * 6, (r() - 0.5) * 3.4, -1.2 - r() * 2.2, r()] as const);

// Chaser centre at approach progress u in [0,1] (written into P, no allocation).
const P = [0, 0, 0];
function path(u: number) {
  const d = D0 * Math.pow(1 - u, 1.35); // slows on the glide slope
  const rho = 0.72 * d * TAN;
  const psi = 0.6 + 2.6 * Math.PI * u;
  P[0] = PORT + 0.11 + d; P[1] = rho * Math.cos(psi); P[2] = rho * Math.sin(psi);
}

/** Port ring etc.: circle in the YZ plane at x. */
function ringX(f: Frame, x: number, r0: number, n: number, s: number, a: number, al: number) {
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * 2 * Math.PI, a1 = ((k + 1) / n) * 2 * Math.PI;
    f.seg(x, r0 * Math.cos(a0), r0 * Math.sin(a0), x, r0 * Math.cos(a1), r0 * Math.sin(a1), s, a, al);
  }
}

function craft(f: Frame, hx: number, hy: number, panelIn: number, panelOut: number, panelW: number, g: number, acc: number, body: number, panel: number) {
  f.box(0, 0, 0, hx, hy, hy, body, acc, 0.9 * g);
  for (let sgn = -1; sgn <= 1; sgn += 2) {
    const zi = sgn * panelIn, zo = sgn * panelOut, zm = (zi + zo) / 2;
    f.seg(0, 0, sgn * hy, 0, 0, zi, body, acc, 0.6 * g);
    f.seg(-panelW, 0, zi, panelW, 0, zi, panel, acc, 0.75 * g);
    f.seg(panelW, 0, zi, panelW, 0, zo, panel, acc, 0.75 * g);
    f.seg(panelW, 0, zo, -panelW, 0, zo, panel, acc, 0.75 * g);
    f.seg(-panelW, 0, zo, -panelW, 0, zi, panel, acc, 0.75 * g);
    f.seg(0, 0, zi, 0, 0, zo, panel, acc, 0.45 * g);
    f.seg(-panelW, 0, zm, panelW, 0, zm, panel, acc, 0.45 * g);
  }
}

export const docking: IconDef = {
  id: 'docking',
  title: 'A chaser spacecraft spirals down a glide slope inside an approach cone toward a slowly tumbling target',
  period: PERIOD,
  still: 3.7,
  maxPts: 220,
  maxSegs: 320,
  style: {
    // deep space; a gold-and-blue chaser, an amber target, white stars
    light: { p: '#e6ebff', s: '#8f9be0', a: '#ffd27a', inks: ['#f4c34f', '#62a8ff', '#f59a3a', '#ffd08a', '#ffffff'] },
    dark: { p: '#dfe6ff', s: '#6874c4', a: '#ffd27a', inks: ['#ffd062', '#74b4ff', '#ffa94d', '#ffd896', '#ffffff'] },
    paint(th, _P, W, H, uid) {
      const n = th === 'dark';
      const cx = Math.round(W * 0.08), cy = Math.round(H * 1.62), r = Math.round(H * 0.92);
      return wash(uid, W, H, n ? '#060a20' : '#1c2a66', n ? '#17123f' : '#4a3d8e', [
        [0.18, 0.15, 0.75, '#ff7eb6', n ? 0.16 : 0.26], [0.88, 0.85, 0.8, '#36d1c4', n ? 0.12 : 0.2], [0.6, 0.35, 0.5, '#8f7dff', 0.18],
      ]) + `<defs><radialGradient id="${uid}-pl" cx=".35" cy=".2" r=".9"><stop offset="0" stop-color="${n ? '#2f5fa8' : '#5f9ee6'}"/><stop offset=".7" stop-color="${n ? '#173a73' : '#2e5fae'}"/><stop offset="1" stop-color="${n ? '#0c1f45' : '#1f3f86'}"/></radialGradient></defs>` +
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${uid}-pl)"/><circle cx="${cx}" cy="${cy}" r="${r + 1}" stroke="#9fd8ff" stroke-opacity=".45" stroke-width="3" fill="none"/>`;
    },
  },
  view: { eye: [0.55, 0.4, 1], target: [0.76, -0.02, 0], fov: 30, halfW: 1.6, halfH: 0.92 },
  frame(t, f) {
    const g = envelope(t, 0, 0.7, 8.9, 9.9); // global fade
    const u = clamp01(t / T_CONTACT);
    const sinceContact = t - T_CONTACT;
    const flash = sinceContact > 0 ? Math.exp(-sinceContact * 2.6) * (1 - Math.exp(-sinceContact * 30)) : 0;

    // Stars, very faint, slow twinkle (periodic in the loop).
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const tw = 0.55 + 0.45 * Math.sin((2 * Math.PI * t) / PERIOD * 2 + s[3] * 20);
      f.pt(s[0] + 0.8, s[1], s[2], ink(4), 0, 0.6 * tw * g, 1.1 + s[3]);
    }

    // Approach cone: rays and rings from the port, keep-out cone around the approach axis.
    const L = 1.7;
    const coneA = 0.32 * g * (1 - 0.5 * smooth(T_CONTACT, T_CONTACT + 1, t));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI;
      f.seg(PORT, 0, 0, PORT + L, L * TAN * Math.cos(a), L * TAN * Math.sin(a), 1, 0, coneA * 0.9, 0);
    }
    for (let i = 1; i <= 3; i++) { const x = 0.5 * i; ringX(f, PORT + x, x * TAN, 28, 1, 0, coneA * (1 - x / 2.4)); }
    f.seg(PORT, 0, 0, PORT + L + 0.2, 0, 0, 1, 0, coneA * 0.8, 0); // approach axis

    // Target: tumbles about a tilted axis, spin decays to zero with the port facing the chaser.
    const tau = Math.min(t, T_STEADY);
    const phi = W0 * (tau - (tau * tau) / (2 * T_STEADY)) - PHI_F;
    f.axisPose(0, 0, 0, AXIS[0], AXIS[1], AXIS[2], phi);
    craft(f, 0.22, 0.16, 0.22, 0.78, 0.13, g, flash * 0.5, ink(2), ink(3));
    ringX(f, 0.22, 0.085, 16, ink(2), flash, 0.95 * g);
    f.seg(0.22, 0, 0, PORT, 0, 0, 0, flash, 0.9 * g);
    f.pt(PORT, 0, 0, 0, Math.max(0.6 * smooth(0, 1, u), flash), (0.5 + 0.5 * flash) * g, 2.4 + 6 * flash);
    for (let c = 0; c < 8; c++) f.pt(c & 1 ? 0.22 : -0.22, c & 2 ? 0.16 : -0.16, c & 4 ? 0.16 : -0.16, ink(2), 0, 0.8 * g, 1.6);
    f.identity();

    // Trail behind the chaser and the planned path ahead (dotted).
    const K = 70;
    for (let k = 0; k < K; k++) {
      const u0 = (u * k) / K, u1 = (u * (k + 1)) / K;
      path(u0); const x0 = P[0], y0 = P[1], z0 = P[2];
      path(u1);
      const fadeTrail = 1 - smooth(T_CONTACT + 0.3, T_CONTACT + 1.8, t);
      f.seg(x0, y0, z0, P[0], P[1], P[2], 0, 0, 0.6 * (k / K) * g * fadeTrail, 0.6 * ((k + 1) / K) * g * fadeTrail);
    }
    for (let k = 1; k <= 26; k++) {
      const uk = u + ((1 - u) * k) / 26;
      if (uk >= 1) break;
      path(uk);
      f.pt(P[0], P[1], P[2], 0.6, 0, 0.55 * g * (1 - u * 0.5), 1.3);
    }

    // Thruster pulses: small puffs left behind on the way in.
    for (let j = 0; j < 9; j++) {
      const tp = 0.35 + j * 0.72, age = t - tp;
      if (age < 0 || age > 0.7 || tp > T_CONTACT - 0.4) continue;
      path(tp / T_CONTACT);
      const k = age / 0.7;
      f.pt(P[0] + 0.1 + 0.25 * k, P[1] * (1 + 0.4 * k), P[2] * (1 + 0.4 * k), 0.2, 0.7, (1 - k) * 0.7 * g, 2.2 + 2 * k);
    }

    // Chaser.
    path(u);
    f.pose(P[0], P[1], P[2], 0, 0, 0);
    craft(f, 0.07, 0.055, 0.07, 0.27, 0.05, g, flash * 0.6, ink(0), ink(1));
    f.seg(-0.07, 0, 0, -0.11, 0, 0, 0, flash, 0.9 * g);
    f.pt(-0.11, 0, 0, 0, flash, 0.9 * g, 2.2);
    f.identity();

    // Contact flash: soft ring expanding from the port.
    if (sinceContact > 0 && sinceContact < 1.4) {
      const k = sinceContact / 1.4;
      ringX(f, PORT + 0.02, 0.1 + 0.42 * Math.sqrt(k), 36, 0, 1, (1 - k) * 0.9 * g);
      ringX(f, PORT + 0.02, 0.06 + 0.22 * Math.sqrt(k), 28, 0, 1, (1 - k) * 0.5 * g);
    }
  },
};
