// La guía de voz: un solo archivo con todas las frases, y dónde empieza y cuánto dura cada una, en segundos.
import { SR } from './synth.js';
export const phrases = { inicio: [0.2, 3.295], fin: [3.695, 3.43], 'i-suspiro': [7.325, 5.465], 'i-larga': [12.99, 4.72], 'i-pareja': [17.91, 3.895], 'i-cuadrada': [22.005, 5.865], 'i-r478': [28.07, 5.32], 'i-alterna': [33.59, 5.705], 'i-zumbido': [39.495, 5.005], 'i-activa': [44.7, 5.28], coge: [50.18, 1.105], mas: [51.485, 1.155], manten: [52.84, 0.965], suelta: [54.005, 1.0], espera: [55.205, 0.825], zumba: [56.23, 1.71], cogeizq: [58.14, 1.69], sueltader: [60.03, 1.565], cogeder: [61.795, 1.66], sueltaizq: [63.655, 1.595], seguido: [65.45, 2.21], vacia: [67.86, 1.95], n2: [70.01, 0.725], n3: [70.935, 0.67], n4: [71.805, 0.81], n5: [72.815, 0.9], n6: [73.915, 0.92], n7: [75.035, 0.84], n8: [76.075, 0.565] };
export const lasts = k => phrases[k][1];
let sprite;
const load = () => sprite ??= (async () => {
  const r = await fetch(new URL('../voz/guia.mp3', import.meta.url)); if (!r.ok) throw new Error('sin voz'); const c = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(1, SR, SR), bytes = await r.arrayBuffer();
  return (await new Promise((ok, no) => { const p = c.decodeAudioData(bytes, ok, no); p?.then?.(ok, no); })).getChannelData(0);
})().catch(e => { sprite = null; throw e; });
/** Coloca las frases de un ciclo en un bucle del mismo largo; lo que pase del final sigue por el principio. */
export function lay(says, cycle, cut) { const n = Math.round(cycle * SR), out = new Float32Array(n); for (const [t, k] of says) { const x = cut(k), a = Math.round(t * SR); for (let i = 0; i < x.length; i++) out[(a + i) % n] += x[i]; } return [out]; }
export async function voiceParts(b) { const x = await load(), cut = k => x.subarray(Math.round(phrases[k][0] * SR), Math.round((phrases[k][0] + phrases[k][1] + 0.04) * SR)); return { loop: lay(b.says, b.cycle, cut), cues: b.cues.map(([t, k]) => ({ t, data: [cut(k)] })) }; }
