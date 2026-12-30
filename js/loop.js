// Cierra en bucle una pieza, o varias que se alternan: quita principios y finales apagados, suaviza los altibajos
// y funde el final de cada una con el principio de la siguiente. Con una sola, la siguiente es ella misma.
import { PEAK } from './synth.js';
const LEVEL = 0.085;
function ready(channels, rate) {
  const src = channels.length > 1 ? channels.slice(0, 2) : [channels[0], channels[0]], total = Math.floor(src[0].length / rate), power = new Float64Array(total);
  if (total < 10) throw new Error('pieza demasiado corta');
  for (let s = 0; s < total; s++) { let e = 0; for (const c of src) for (let i = s * rate, end = i + rate; i < end; i++) e += c[i] * c[i]; power[s] = e / (2 * rate); }
  const near = (r, s) => { let e = 0, n = 0; for (let k = Math.max(0, s - r); k <= Math.min(total - 1, s + r); k++) { e += power[k]; n++; } return Math.sqrt(e / n) + 1e-9; };
  const level = Array.from(power, (_, s) => near(2, s)), mid = [...level].sort((a, b) => a - b)[total >> 1]; if (mid < 1e-5) throw new Error('pieza en silencio');
  let a = level.findIndex(v => v > mid * 0.5), b = total - 1; while (level[b] <= mid * 0.5) b--; b++; if (b - a < 10) { a = 0; b = total; }
  const gain = Array.from(power, (_, s) => Math.min(2, Math.max(0.4, (mid / near(4, s)) ** 0.65))); let sum = 0; for (let s = a; s < b; s++) sum += power[s] * gain[s] ** 2;
  const k = LEVEL / Math.sqrt(sum / (b - a)), from = a * rate;
  return { src, from, size: (b - a) * rate, at(i) { const p = (from + i) / rate - 0.5, s = Math.max(0, Math.min(total - 1, Math.floor(p))), n = Math.min(total - 1, s + 1), f = Math.max(0, Math.min(1, p - s)); return k * (gain[s] + (gain[n] - gain[s]) * f); } };
}
/** list: una lista de piezas, cada una con sus canales. Devuelve [izquierda, derecha]. */
export function closeLoop(list, rate) {
  const all = list.map(c => ready(c, rate)), fade = Math.round(Math.min(8 * rate, ...all.map(p => p.size / 5))), out = [0, 1].map(() => new Float32Array(all.reduce((n, p) => n + p.size - fade, 0))); let start = 0, peak = 0;
  all.forEach((p, j) => {
    const before = all.at(j - 1), end = before.size - fade, n = p.size - fade;
    for (let i = 0; i < n; i++) { const x = i < fade ? i / fade * Math.PI / 2 : Math.PI / 2, head = p.at(i) * Math.sin(x), tail = i < fade ? before.at(end + i) * Math.cos(x) : 0; for (let c = 0; c < 2; c++) { const v = p.src[c][p.from + i] * head + (tail && before.src[c][before.from + end + i] * tail); out[c][start + i] = v; const m = Math.abs(v); if (m > peak) peak = m; } }
    start += n;
  });
  if (peak > PEAK) for (const c of out) for (let i = 0; i < c.length; i++) c[i] *= PEAK / peak; return out;
}
