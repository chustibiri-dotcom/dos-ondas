// Sonidos de fondo, generados con matemáticas. Cada capa es un bucle estéreo sin costura.
// No usa nada del navegador: funciona igual en la página, en un worker y en Node.
export const SR = 32000;
const TAU = Math.PI * 2;

export function rng(seed) { // mulberry32: mismo número de partida, mismo sonido
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const len = s => Math.round(s * SR);
// Los movimientos lentos se calculan cada 128 muestras y se unen con rectas.
export const slow = (n, f) => { const m = Math.ceil(n / 128) + 1, k = new Float32Array(m); for (let i = 0; i < m; i++) k[i] = f(i * 128 / SR); return i => { const j = i >> 7, r = (i & 127) / 128; return k[j] + (k[j + 1] - k[j]) * r; }; };
export const stereo = s => [new Float32Array(len(s)), new Float32Array(len(s))];

// ---- piezas -------------------------------------------------------------
export function biquad(type, f, q = 0.707) {
  const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q); let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c / a0, a2 = (1 - al) / a0; b0 /= a0; b1 /= a0; b2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
export const color = {
  white: r => () => r() * 2 - 1,
  pink: r => { let a = 0, b = 0, c = 0; return () => { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; return (a + b + c + w * 0.1848) * 0.2; }; },
  brown: r => { let y = 0; return () => (y = y * 0.996 + (r() * 2 - 1) * 0.06) * 1.4; },
};
// Ruido filtrado que se cierra sobre sí mismo: la cola se funde con el principio.
function noise(seconds, seed, kind, filters, mod) {
  const n = len(seconds), f = len(2);
  return [0, 1].map(ch => {
    const src = color[kind](rng(seed + ch * 7919)), fs = filters.map(a => biquad(...a)), out = new Float32Array(n);
    const step = i => { let x = src(); for (const g of fs) x = g(x); return x; };
    for (let i = 0; i < 4000; i++) step();
    for (let i = 0; i < n; i++) out[i] = step();
    for (let i = 0; i < f; i++) { const p = i / f * Math.PI / 2; out[i] = out[i] * Math.sin(p) + step() * Math.cos(p); }
    if (mod) { const m = slow(n, t => mod(t, ch)); for (let i = 0; i < n; i++) out[i] *= m(i); }
    return out;
  });
}
function add(to, from, g = 1) { for (let c = 0; c < 2; c++) for (let i = 0; i < to[c].length; i++) to[c][i] += from[c][i % from[c].length] * g; return to; }

// Suma una nota que decae; lo que pasa del final sigue por el principio.
export function ring(out, at, dur, f, g, pan = 0, attack = 0.004, bend = 0) {
  const n = out[0].length, a = Math.round(at * SR), m = len(dur), l = Math.cos((pan + 1) * Math.PI / 4) * g, r = Math.sin((pan + 1) * Math.PI / 4) * g;
  let ph = 0; const k = 6.2 / m, at0 = attack * SR;
  if (!bend) { // seno por rotación, mucho más rápido que Math.sin
    const w = TAU * f / SR, d = Math.exp(-k), cw = Math.cos(w) * d, sw = Math.sin(w) * d; let x = 1, y = 0;
    for (let i = 0, j = a % n; i < m; i++) { const e = i < at0 ? i / at0 : m - i < 400 ? (m - i) / 400 : 1; out[0][j] += y * e * l; out[1][j] += y * e * r; const q = x * cw - y * sw; y = x * sw + y * cw; x = q; if (++j === n) j = 0; }
    return;
  }
  for (let i = 0; i < m; i++) {
    ph += TAU * (f + bend * i / m) / SR;
    const e = Math.exp(-k * i) * Math.min(1, i / at0) * Math.min(1, (m - i) / 400), v = Math.sin(ph) * e, j = (a + i) % n;
    out[0][j] += v * l; out[1][j] += v * r;
  }
}
// Eco de sala. Da dos vueltas al bucle para que la cola también encaje.
export function room(x, wet = 0.35, decay = 0.8) {
  return x.map((ch, c) => {
    const n = ch.length, combs = [1187, 1373, 1531, 1693].map(d => ({ b: new Float32Array(d + c * 23), i: 0, z: 0 })), alls = [241, 83].map(d => ({ b: new Float32Array(d + c * 11), i: 0 })), out = new Float32Array(n);
    for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) {
      let s = 0;
      for (const k of combs) { const y = k.b[k.i]; k.z = y * 0.65 + k.z * 0.35; k.b[k.i] = ch[i] + k.z * decay; k.i = (k.i + 1) % k.b.length; s += y; }
      for (const k of alls) { const y = k.b[k.i], v = s + y * 0.5; k.b[k.i] = v; k.i = (k.i + 1) % k.b.length; s = y - v * 0.5; }
      if (p) out[i] = ch[i] * (1 - wet) + s * wet * 0.35;
    }
    return out;
  });
}
// Acorde sostenido. Las frecuencias se ajustan para dar vueltas enteras en el bucle.
function pad(out, notes, g, env = () => 1, seed = 1) {
  const n = out[0].length, T = n / SR, r = rng(seed), q = f => Math.round(f * T) / T, e = slow(n, env);
  for (const f of notes) for (let h = 1; h <= 5; h++) for (let c = 0; c < 2; c++) {
    const w = TAU * q(f * h * (1 + (c ? 1 : -1) * 0.0006)) / SR, lfo = TAU * (1 + Math.floor(r() * 3)) / n, p0 = r() * TAU, p1 = r() * TAU, a = g / notes.length / h ** 1.7;
    const move = slow(n, t => a * (0.65 + 0.35 * Math.sin(lfo * t * SR + p1))), o = out[c], cw = Math.cos(w), sw = Math.sin(w); let x = Math.cos(p0), y = Math.sin(p0);
    for (let i = 0; i < n; i++) { o[i] += y * move(i) * e(i); const q = x * cw - y * sw; y = x * sw + y * cw; x = q; }
  }
  return out;
}
export function bowl(out, at, f, g, pan) {
  for (const [m, a, d] of [[1, 1, 15], [1.004, 0.6, 14], [2.71, 0.42, 9], [2.722, 0.25, 8], [5.15, 0.16, 4.5], [8.2, 0.05, 2]]) ring(out, at, d, f * m, a * g, pan, 0.012);
}
export const D = { D2: 73.42, A2: 110, D3: 146.83, E3: 164.81, Fs3: 185, G3: 196, A3: 220, B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33, E5: 659.26, A5: 880, B5: 987.77, D6: 1174.66 };

// Oleaje: una envolvente por ola, periódica en el bucle.
const swell = (T, waves, sharp) => t => {
  let v = 0; for (const [at, up, down, g] of waves) { let d = t - at; if (d < -T / 2) d += T; if (d > T / 2) d -= T; v += g * Math.exp(-((d / (d < 0 ? up : down)) ** 2) * sharp); } return v;
};
function sea(T, waves, seed) {
  const body = swell(T, waves, 1), foam = swell(T, waves.map(([a, u, d, g]) => [(a + 0.9) % T, u * 0.6, d * 0.9, g]), 1.4);
  const out = noise(T, seed, 'brown', [['lp', 420]], t => 0.35 + body(t));
  add(out, noise(T, seed + 1, 'pink', [['hp', 300], ['lp', 2400]], t => 0.1 + 0.8 * body(t)), 0.8);
  return add(out, noise(T, seed + 2, 'white', [['hp', 1800], ['lp', 7500]], t => 0.02 + 0.5 * foam(t)), 0.28);
}
function drops(out, count, seed, lo, hi, g, dur) {
  const r = rng(seed), T = out[0].length / SR;
  for (let i = 0; i < count; i++) ring(out, r() * T, dur * (0.5 + r()), lo + (hi - lo) * r() ** 2, g * (0.15 + r() ** 4), r() * 1.8 - 0.9, 0.001);
  return out;
}

// ---- fondos -------------------------------------------------------------
// Cada fondo es una lista de capas de distinta duración, para que la mezcla tarde en repetirse.
export const recipes = {
  marron: () => [noise(41, 11, 'brown', [['hp', 28], ['lp', 900]])],
  rosa: () => [noise(41, 21, 'pink', [['hp', 40], ['lp', 9000]])],
  verde: () => { const x = noise(41, 31, 'white', [['bp', 520, 0.55]]); return [add(x, noise(41, 32, 'pink', [['lp', 1500]]), 0.35)]; },
  blanco: () => [noise(41, 41, 'white', [['hp', 60], ['lp', 8500]])],
  lluvia: () => [
    add(noise(43, 51, 'pink', [['hp', 500], ['lp', 6500]]), noise(43, 52, 'brown', [['lp', 260]]), 0.35),
    drops(stereo(29), 2600, 53, 900, 5200, 0.10, 0.03),
  ],
  lluvialejana: () => [
    add(noise(43, 61, 'pink', [['hp', 120], ['lp', 1500]], t => 0.85 + 0.15 * Math.sin(TAU * t / 43)), noise(43, 62, 'brown', [['lp', 160]]), 0.7),
    drops(stereo(31), 240, 63, 500, 1500, 0.05, 0.05),
  ],
  mar: () => [sea(53, [[5, 2.6, 4.4, 0.8], [15.5, 2.2, 4, 0.55], [25, 3, 5, 1], [36, 2.4, 3.8, 0.6], [45.5, 2.8, 4.6, 0.85]], 71)],
  orilla: () => [sea(44, [0, 1, 2, 3].map(i => [4.6 + i * 11, 3.1, 3.7, 1]), 81)], // una ola cada 11 s, para respirar con ella
  viento: () => {
    const g = (T, k, p) => t => 0.5 + 0.28 * Math.sin(TAU * t * k / T + p) + 0.2 * Math.sin(TAU * t * (k * 2 + 1) / T + p * 2);
    const a = noise(47, 91, 'pink', [['bp', 340, 1.1]], g(47, 3, 0.4)); add(a, noise(47, 92, 'pink', [['bp', 760, 1.6]], g(47, 4, 2.2)), 0.9);
    return [add(a, noise(47, 93, 'brown', [['lp', 220]]), 0.5), noise(37, 94, 'white', [['bp', 2600, 0.8]], g(37, 3, 1.3)).map(c => c.map(v => v * 0.12))];
  },
  arroyo: () => {
    const x = stereo(31), r = rng(101);
    for (let i = 0; i < 1500; i++) { const f = 380 + 1300 * r() ** 2; ring(x, r() * 31, 0.04 + 0.09 * r(), f, 0.05 * (0.3 + r()), r() * 1.6 - 0.8, 0.004, f * 0.5 * r()); }
    return [x, noise(41, 102, 'pink', [['hp', 350], ['lp', 3800]], t => 0.85 + 0.15 * Math.sin(TAU * t * 5 / 41)).map(c => c.map(v => v * 0.45))];
  },
  tren: () => {
    const T = 38.4, x = noise(T, 111, 'brown', [['hp', 35], ['lp', 420]], t => 0.86 + 0.14 * Math.sin(TAU * t * 8 / T)), r = rng(112);
    for (let t = 0.6; t < T; t += 2.4) for (const d of [0, 0.23]) { const g = 0.16 + 0.05 * r(); ring(x, t + d, 0.22, 68, g, -0.15); ring(x, t + d, 0.07, 210, g * 0.4, 0.2); }
    return [x, noise(29, 113, 'pink', [['bp', 900, 0.6]]).map(c => c.map(v => v * 0.18))];
  },
  cuencos: () => {
    const x = stereo(71);
    [[1, D.D3, 1, -0.3], [11.5, D.A3, 0.6, 0.4], [21, D.D4, 0.42, -0.1], [32, D.D3, 0.9, 0.2], [43.5, D.Fs3, 0.6, -0.4], [54, D.A2, 0.95, 0.1], [63, D.B3, 0.4, 0.35]].forEach(([t, f, g, p]) => bowl(x, t, f, g * 0.2, p));
    return [room(x, 0.4, 0.84), pad(stereo(40), [D.D2, D.A2], 0.07, undefined, 122)];
  },
  notas: () => [room(pad(stereo(40), [D.D2, D.A2, D.D3, D.A3], 0.4, undefined, 131), 0.3), pad(stereo(53), [D.Fs3, D.E4, D.D4], 0.16, t => 0.5 - 0.5 * Math.cos(TAU * t / 53), 132)],
  campanillas: () => {
    const x = stereo(67), r = rng(141), n = [D.D5, D.E5, D.A5, D.B5, D.D6, D.B4];
    for (let t = 2; t < 64; t += 3 + 6 * r()) for (let k = 0, m = 1 + Math.floor(r() * 3), u = t; k < m; k++, u += 0.18 + 0.4 * r()) { const f = n[Math.floor(r() * 6)], p = r() * 1.4 - 0.7, g = 0.05 + 0.07 * r(); ring(x, u, 5, f, g, p); ring(x, u, 2, f * 2.76, g * 0.3, p); }
    return [room(x, 0.45, 0.82), noise(47, 143, 'pink', [['bp', 380, 0.9]], t => 0.6 + 0.35 * Math.sin(TAU * t * 3 / 47)).map(c => c.map(v => v * 0.35))];
  },
  orbita: () => { // arpegio sin principio ni final: nada que reclame la atención
    const b = 0.375, T = b * 128, x = stereo(T), r = rng(151), n = [D.D3, D.A3, D.B3, D.D4, D.E4, D.Fs4, D.A4, D.E4];
    for (let i = 0; i < 128; i++) { if (r() < 0.22) continue; const f = n[(i * 3 + Math.floor(i / 16)) % 8], p = Math.sin(i * 0.7) * 0.6, g = i % 8 ? 0.08 + 0.04 * r() : 0.13; ring(x, i * b, 1.5, f, g, p, 0.012); ring(x, i * b, 0.6, f * 2, g * 0.22, p, 0.008); ring(x, i * b + b * 1.5, 1.2, f, g * 0.3, -p, 0.012); }
    return [room(x, 0.35), pad(stereo(48), [D.D2, D.A2, D.E3], 0.16, undefined, 152)];
  },
  suave: () => {
    const T = 64, x = stereo(T), chords = [[D.D2, D.A2, D.Fs3, D.E4], [61.74, D.D3, D.Fs3, D.A3], [98, D.D3, D.B3, D.Fs4], [D.A2, D.E3, D.B3, D.D4]];
    chords.forEach((c, k) => pad(x, c, 0.42, t => { let d = Math.abs(t - (k * 16 + 8)); d = Math.min(d, T - d); return d < 5 ? 1 : d > 11 ? 0 : 0.5 + 0.5 * Math.cos((d - 5) / 6 * Math.PI); }, 160 + k));
    return [room(x, 0.35)];
  },
};

// Iguala el volumen percibido y limita el pico del conjunto, para que la suma nunca sature.
export const PEAK = 0.42;
export function make(id) {
  const layers = recipes[id](); let e = 0, pk = 0;
  for (const l of layers) { let s = 0, p = 0; for (const ch of l) for (const v of ch) { s += v * v; const a = Math.abs(v); if (a > p) p = a; } e += s / (2 * l[0].length); pk += p; }
  const g = Math.min(0.085 / Math.sqrt(e), PEAK / pk);
  for (const l of layers) for (const ch of l) for (let i = 0; i < ch.length; i++) ch[i] *= g;
  return layers;
}
export function bell() { // campana de inicio, cambio y final
  const x = stereo(9); for (const [m, a, d] of [[1, 1, 8], [1.003, 0.5, 7.5], [2.76, 0.4, 4], [5.4, 0.15, 2]]) ring(x, 0.02, d, 440 * m, a * 0.11, 0, 0.006); return x;
}
