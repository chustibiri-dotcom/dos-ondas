// La guía de voz: un solo archivo con todas las frases, y dónde empieza y cuánto dura cada una, en segundos.
import { SR } from './synth.js';
export const phrases = { inicio: [0.2, 2.67], fin: [3.07, 3.46], 'i-suspiro': [6.73, 5.03], 'i-larga': [11.96, 3.81], 'i-pareja': [15.97, 3.31], 'i-cuadrada': [19.48, 4.61], 'i-r478': [24.29, 4.71], 'i-alterna': [29.2, 4.99], 'i-zumbido': [34.39, 4.41], 'i-activa': [39.0, 4.35], coge: [43.55, 0.85], mas: [44.6, 0.99], manten: [45.79, 0.84], suelta: [46.83, 0.82], espera: [47.85, 0.73], zumba: [48.78, 1.34], cogeizq: [50.32, 1.61], sueltader: [52.13, 1.48], cogeder: [53.81, 1.58], sueltaizq: [55.59, 1.52], seguido: [57.31, 1.84], vacia: [59.35, 1.42], n2: [60.97, 0.61], n3: [61.78, 0.69], n4: [62.67, 0.84], n5: [63.71, 0.91], n6: [64.82, 0.96], n7: [65.98, 0.75], n8: [66.93, 0.67] };
export const lasts = k => phrases[k][1];
let sprite;
const load = () => sprite ??= (async () => {
  const r = await fetch(new URL('../voz/luna.mp3', import.meta.url)); if (!r.ok) throw new Error('sin voz'); const c = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(1, SR, SR), bytes = await r.arrayBuffer();
  return (await new Promise((ok, no) => { const p = c.decodeAudioData(bytes, ok, no); p?.then?.(ok, no); })).getChannelData(0);
})().catch(e => { sprite = null; throw e; });
/** Coloca las frases de un ciclo en un bucle del mismo largo; lo que pase del final sigue por el principio. */
export function lay(says, cycle, cut) { const n = Math.round(cycle * SR), out = new Float32Array(n); for (const [t, k] of says) { const x = cut(k), a = Math.round(t * SR); for (let i = 0; i < x.length; i++) out[(a + i) % n] += x[i]; } return [out]; }
export async function voiceParts(b) { const x = await load(), cut = k => x.subarray(Math.round(phrases[k][0] * SR), Math.round((phrases[k][0] + phrases[k][1] + 0.04) * SR)); return { loop: lay(b.says, b.cycle, cut), cues: b.cues.map(([t, k]) => ({ t, data: [cut(k)] })) }; }
