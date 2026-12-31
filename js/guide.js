// Los sonidos que guían la respiración, hechos con sus mismos tiempos. Cada uno es un bucle que dura un ciclo exacto (los acordes, varios).
import { SR, PEAK, make, rng, color, biquad, ring, bowl, room, stereo, slow, D } from './synth.js';
import { walk, lengthOf, moment, ease } from './breath.js';
const TAU = Math.PI * 2, BLOCK = 64;
// Filtro que se puede mover sin chasquidos. Devuelve [graves, banda].
function sweep(q) { let a = 0, b = 0, g = 0, k = 1 / q, d = 1; return { set(f) { g = Math.tan(Math.PI * Math.min(f, SR * 0.45) / SR); d = 1 / (1 + g * (g + k)); }, run(x) { const v = d * (a + g * (x - b)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; return [w, v]; } }; }
const lean = (side, c) => side ? (c ? side > 0 : side < 0) ? 1.15 : 0.12 : 1;
function wind(steps, n, kind) {
  return [0, 1].map(c => {
    const src = color.pink(rng(kind === 'ola' ? 311 : 301 + c * 7919)), foam = color.white(rng(331 + c)), hp = biquad('hp', 1600), f = sweep(kind === 'ola' ? 0.6 : 1.1), out = new Float32Array(n); let amp = 0, to = 0, fz = 0, fzTo = 0;
    for (let i = 0; i < n; i++) {
      if (i % BLOCK === 0) {
        const { step: p, x, air } = moment(steps, i / SR), push = Math.sin(Math.PI * x);
        if (kind === 'ola') { f.set(220 + 2600 * air ** 1.5); to = (0.07 + 0.93 * air ** 1.15) * lean(p.side, c); fzTo = (p.k === 'out' || p.k === 'hum') ? 0.3 * Math.sqrt(push) * (1 - x) * lean(p.side, c) : 0.02 * air; }
        else { const up = p.k === 'in' || p.k === 'mas', out_ = p.k === 'out' || p.k === 'hum'; f.set(up ? 480 * (p.k === 'mas' ? 2.1 : 1) * 3 ** x : 1250 * 0.27 ** x); to = (up ? 0.75 * push ** 0.8 : out_ ? 1.9 * x ** 0.4 * (1 - x) ** 0.9 : 0) * (p.k === 'hum' ? 0.25 : 1) * lean(p.side, c); }
      }
      amp += (to - amp) * 0.004; fz += (fzTo - fz) * 0.004; const [low, band] = f.run(src()); out[i] = kind === 'ola' ? low * amp + hp(foam()) * fz : band * amp;
    }
    return out;
  });
}
function glide(steps, n) { // de Re a La al llenarse y vuelta. La vuelta entera se ajusta para que el bucle cierre
  const f = new Float32Array(n), amp = slow(n, t => 0.2 + 0.8 * moment(steps, Math.min(t, n / SR)).air), pan = [0, 0].map((_, c) => slow(n, t => lean(moment(steps, Math.min(t, n / SR - 1e-6)).step.side, c))), up = slow(n, t => 2 ** (7 / 12 * moment(steps, Math.min(t, n / SR)).air)); let sum = 0;
  for (let i = 0; i < n; i++) sum += f[i] = D.D4 * up(i) / SR; const fit = Math.round(sum) / sum, out = stereo(n / SR); let ph = 0;
  for (let i = 0; i < n; i++) { ph += f[i] * fit; const w = TAU * ph, a = amp(i), v = (Math.sin(w) + 0.22 * a * Math.sin(2 * w) + 0.08 * a * Math.sin(3 * w)) * a; out[0][i] = v * pan[0](i); out[1][i] = v * pan[1](i); }
  return out;
}
function strikes(steps, n) { const x = stereo(n / SR), note = { in: D.A3, mas: D.D4, full: D.D4, out: D.D3, hum: D.D3, empty: D.A2 }; for (const p of steps) p.fast ? ring(x, p.at, 0.9, p.k === 'in' ? D.A4 : D.D4, 0.05, 0, 0.01) : bowl(x, p.at, note[p.k], p.k === 'empty' || p.k === 'full' ? 0.1 : 0.18, p.side * 0.8); return room(x, 0.3, 0.8); }
function hum(out, steps) { for (const p of steps) if (p.k === 'hum') { const a = Math.round(p.at * SR), m = Math.round(p.s * SR); let ph = 0; for (let i = 0; i < m; i++) { const t = i / SR, e = Math.min(1, t / 0.7) * Math.min(1, (p.s - t) / 1.4), w = TAU * (ph += D.D3 * (1 + 0.003 * Math.sin(TAU * 4.6 * t)) / SR); let v = 0; for (let h = 1; h < 7; h++) v += Math.sin(h * w) / h ** 1.7; v *= 0.3 * ease(e); out[0][a + i] += v; out[1][a + i] += v; } } return out; }

// Acordes que respiran: uno se abre al coger aire y otro resuelve al soltarlo.
const CHORDS = [[D.D3, D.A3, D.E4, D.Fs4], [98, D.D3, D.B3, D.Fs4], [123.47, D.Fs3, D.A3, D.D4], [D.A2, D.E3, D.G3, D.D4], [92.5, D.A3, D.D4, D.E4], [98, D.B3, D.D4, D.A4], [D.A2, D.D3, D.A3, D.E4], [D.D2, D.A2, D.Fs3, D.D4]];
export function turns(steps) { const out = []; for (const p of steps) { const up = p.k === 'in' || p.k === 'mas' || p.k === 'full', last = out.at(-1); if (last && (last.fast && p.fast ? last.s < 9.9 : !last.fast && !p.fast && last.up === up)) last.s += p.s; else out.push({ at: p.at, s: p.s, up: p.fast || up, fast: p.fast }); } return out; }
function chords(steps, cycle) {
  const parts = turns(steps), rounds = Math.max(1, Math.min(Math.round(8 / parts.length), Math.floor(84 / cycle))), n = Math.round(cycle * rounds * SR), out = [new Float32Array(n), new Float32Array(n)]; let j = 0;
  for (let r = 0; r < rounds; r++) for (const p of parts) {
    const notes = CHORDS[j++ % 8], tail = 2.6, m = Math.round((p.s + tail) * SR), a = Math.round((r * cycle + p.at) * SR), rise = p.up ? Math.min(p.s, 4.5) : Math.min(1.4, p.s / 2);
    const env = slow(m, t => ease(t / rise) * (p.up ? 1 : 1 - 0.55 * ease((t - rise) / (p.s - rise || 1))) * (1 - ease((t - p.s) / tail)));
    for (const f of notes) for (let h = 1; h <= 4; h++) for (let c = 0; c < 2; c++) { const w = TAU * f * h * (1 + (c ? 1 : -1) * 0.0007) / SR, cw = Math.cos(w), sw = Math.sin(w), g = 0.1 / h ** 1.9, o = out[c]; let x = Math.cos(h + f + c), y = Math.sin(h + f + c); for (let i = 0, k = a % n; i < m; i++) { const e = env(i); o[k] += y * g * (h > 1 ? e * e : e); const q = x * cw - y * sw; y = x * sw + y * cw; x = q; if (++k === n) k = 0; } }
    if (p.up && !p.fast) ring(out, r * cycle + p.at, 4, notes[3] * 2, 0.022, r % 2 ? 0.35 : -0.35, 0.02);
  }
  return room(out, 0.35);
}
export function guide(kind, id, pace) {
  const steps = walk(id, pace), cycle = lengthOf(steps), n = Math.round(cycle * SR), out = kind === 'acordes' ? chords(steps, cycle) : kind === 'cuenco' ? strikes(steps, n) : hum(kind === 'nota' ? glide(steps, n) : wind(steps, n, kind), steps);
  let e = 0, m = 0, pk = 0; for (const c of out) for (const v of c) { const a = Math.abs(v); if (a > pk) pk = a; } for (const c of out) for (const v of c) if (Math.abs(v) > pk * 0.05) { e += v * v; m++; }
  const g = Math.min((kind === 'cuenco' ? 0.06 : 0.085) / Math.sqrt(e / m), PEAK / pk); for (const c of out) for (let i = 0; i < c.length; i++) c[i] *= g; return [out];
}
/** Cualquier sonido de la app: los fondos por su nombre y las guías como «guia:[tipo, respiración, ritmo]». */
export const build = id => id.startsWith('guia:') ? guide(...JSON.parse(id.slice(5))) : make(id);
