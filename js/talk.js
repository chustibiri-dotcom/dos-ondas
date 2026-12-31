// Meditaciones guiadas: cómo se pide el guion, cómo se lee, dónde cae cada frase y cómo se iguala la voz. Sin pantalla ni red.
import { sounds } from './catalog.js';
export const PACE = 10.3, SHORT = 3; // letras por segundo que lee Algieba, medido en una grabación de diez minutos, y silencio mínimo entre bloques
export const BEDS = ['cuencos', 'notas', 'suave', 'orbita', 'orilla', 'lluvialejana', 'arroyo', 'marron', 'nada'];
export const lengths = [5, 10, 15, 20];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), share = m => m <= 5 ? 0.4 : m <= 10 ? 0.33 : m <= 15 ? 0.29 : 0.26;
/** Cuánto texto cabe en una meditación, para que mande el silencio. */
export const sizeFor = m => ({ letters: Math.round(m * 60 * share(m) * PACE / 100) * 100, blocks: Math.round(4.5 + m * 0.65) });
const text = { type: 'string' };
export const talkSchema = { type: 'object', additionalProperties: false, required: ['aviso', 'titulo', 'minutos', 'fondo', 'bloques'], properties: { aviso: text, titulo: text, minutos: { type: 'integer' }, fondo: { type: 'string', enum: BEDS }, bloques: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['texto', 'silencio'], properties: { texto: text, silencio: { type: 'integer' } } } } } };
export const talkSystem = minutes => { const { letters, blocks } = sizeFor(minutes), each = Math.round(letters / blocks / 10) * 10; return `Escribes meditaciones guiadas en español de España. Una voz serena las leerá en voz alta y la app pondrá los silencios. Contesta solo con el objeto JSON pedido.

Campos:
- aviso: casi siempre vacío. Solo si lo que cuenta la persona indica que puede hacerse daño o que está en peligro, escribe aquí dos o tres frases cercanas: que lo que cuenta importa y que hable ahora con alguien, en España en el 024 si piensa en el suicidio o en el 112 si hay peligro. En ese caso deja bloques vacío. El cansancio, la tristeza, los nervios o un mal día no son motivo de aviso.
- titulo: de 2 a 5 palabras, sencillo y propio.
- minutos: ${minutes}, salvo que la persona diga otra duración.
- fondo: lo que suena debajo. ${BEDS.map(k => `${k} (${sounds[k][1].toLowerCase()})`).join(', ')}.
- bloques: unos ${blocks}, con unas ${letters} letras en total. Cada texto tiene unas ${each} letras, es decir, ${each > 240 ? 'cinco o seis' : 'cuatro o cinco'} frases: si te sale más corto, desarrolla la indicación con un detalle más. silencio: los segundos de silencio que siguen al texto, de 8 a 60. Breves tras una indicación sencilla, largos cuando se propone una práctica.
Si pide otra duración, cambia el número de bloques en proporción.

Cómo se construye:
- Elige una sola práctica concreta que tenga que ver con lo que pide, y que todo gire en torno a ella. Por ejemplo: repasar el día de atrás hacia delante y dejar cada escena donde ocurrió; escuchar primero el sonido más lejano y acercarse poco a poco; notar los pies cada vez que vuelve una preocupación; recorrer con la atención la mano con la que se escribe. Inventa la que mejor encaje. No encadenes técnicas ni recurras por costumbre a «lleva la atención a la respiración».
- Primero la postura y el cuerpo. Luego la práctica, explicada una vez con claridad. Después se deja trabajar, con indicaciones cada vez más breves y silencios más largos. Al final, volver a la habitación y una frase para llevarse.
- Usa lo que ha contado: su situación concreta aparece dentro de la práctica, sin repetírsela ni analizarla.
- Distraerse es normal. Dilo una vez, con sencillez.

Cómo se escribe:
- De tú, en presente, con frases cortas que se entienden a la primera, como habla una persona y no un folleto.
- Señala sensaciones que se pueden comprobar: el peso en la silla, el roce de la ropa, el aire al entrar en la nariz, un sonido de la calle.
- Invita, no des por hecho cómo se siente. «Mira si puedes aflojar la mandíbula», no «ahora te invade la paz».
- Si la persona habla de sí en femenino o en masculino, usa ese género. Si no, no sabes si te escucha un hombre o una mujer: evita toda palabra que lo decida, como «listo», «cómodo», «sentado», «tranquila» o «relajado». Di «cuando quieras», «como te resulte más fácil», «con calma».
- Nada de imágenes gastadas: nubes que pasan, olas, semillas, hojas en un río, montañas, luces doradas, energías, universos ni playas. Mejor las cosas que tiene delante. Nada de promesas de salud ni de aguantar la respiración.
- Solo lo que se dice en voz alta: sin acotaciones, corchetes ni emojis. Los números, en letras.

El tono, con un ejemplo de otra meditación, que no debes copiar: «Deja las llaves donde las dejas siempre. Ese gesto ya lo conoces. Ahora haz lo mismo con la espalda: que descanse donde caiga, sin colocarla. Si la mandíbula sigue trabajando, dile que ha terminado por hoy.»`; };

// ---- el guion como texto que se puede cambiar: párrafos y, entre ellos, [silencio 20 s]
const HUSH = /^[\s[(]*silencio\s*(?:de\s*)?(\d+)\s*(m\w*)?[^\d]*$/i;
const clean = t => String(t ?? '').replace(/\[[^\]]*\]|[*_#]/g, ' ').replace(/\s+/g, ' ').trim();
function halves(say) { // una frase muy larga se graba en dos veces
  if (say.length <= 900) return [say]; const mid = say.length / 2, dots = [...say.matchAll(/[.?!…]\s/g)].map(m => m.index + 1); if (!dots.length) return [say]; const at = dots.reduce((a, b) => Math.abs(b - mid) < Math.abs(a - mid) ? b : a); return [...halves(say.slice(0, at).trim()), ...halves(say.slice(at).trim())];
}
export const toText = blocks => blocks.map(b => `${b.say}\n\n[silencio ${b.hush} s]`).join('\n\n');
export function fromText(script) {
  const out = []; let say = [];
  const close = hush => { const all = clean(say.join(' ')); say = []; if (!all) { if (out.length) out.at(-1).hush = Math.min(300, out.at(-1).hush + hush); return; } const parts = halves(all); parts.forEach((p, i) => out.push({ say: p, hush: i < parts.length - 1 ? SHORT : hush })); };
  for (const line of String(script).split('\n')) { const m = line.match(HUSH); if (m) close(clamp(m[1] * (m[2] ? 60 : 1), SHORT, 300)); else say.push(line); } if (clean(say.join(' '))) close(12); return out;
}
/** Lo que contesta el modelo: un guion, un aviso, o null si no sirve. */
export function readTalk(raw, request, minutes) {
  const list = Array.isArray(raw?.bloques) ? raw.bloques : [], blocks = fromText(list.map(b => `${clean(b?.texto)}\n[silencio ${Math.round(clamp(Number(b?.silencio) || 12, 5, 120))} s]`).join('\n')), warn = clean(raw?.aviso);
  if (warn && blocks.length < 3) return { warn }; if (blocks.length < 3) return null; const min = Math.round(Number(raw.minutos));
  return { request, title: clean(raw.titulo).replace(/^["«“]+|["»”.]+$/g, '').slice(0, 60) || 'Meditación', minutes: min > 0 ? clamp(min, 3, 45) : minutes, sound: BEDS.includes(raw.fondo) ? raw.fondo : 'notas', script: toText(blocks) };
}
export const lettersOf = blocks => blocks.reduce((n, b) => n + b.say.length, 0);

// ---- las voces: las dos que distinguen bien la z de la s en la prueba
const HOW = 'Castilian Spanish speaker, born and raised in Madrid: calm meditation guide, warm, close, very unhurried, natural, soft low volume, a short pause after every sentence. Same tone and level from beginning to end. Never whispering, never theatrical, no sighs and no breathing sounds.';
export const VOICES = {
  algieba: { name: 'Algieba', voice: 'Algieba', pace: PACE, model: /^tts-gemini-[\d-]+-flash$/, extra: { language: 'Spanish (Spain)', prompt: HOW } },
  luna: { name: 'Luna', voice: 'luna', pace: 14.8, model: /^tts-xai-v[\d-]+$/, extra: { language: 'es-ES' } },
};
/** Una voz con el modelo que la ofrece hoy, o undefined. `all` es la lista de Venice. */
export function voiceFrom(id, all) { const v = VOICES[id], m = v && all.filter(m => !m.offline && v.model.test(m.id) && m.voices?.includes(v.voice) && m.pricing?.input?.usd).sort((a, b) => b.created - a.created)[0]; return m && { ...v, id, model: m.id, usd: m.pricing.input.usd, private: m.privacy === 'private', format: m.supported_formats?.includes('mp3') ? 'mp3' : 'wav' }; }
export const speakBody = (v, say) => ({ model: v.model, voice: v.voice, input: say, response_format: v.format, ...v.extra });
/** Con qué nombre se guarda una frase grabada: por voz y texto, para no pagarla dos veces. */
export const clipKey = (v, say) => `voz:${v.model}/${v.voice}:${say}`;
export const voiceCost = (v, letters) => Math.max(0, Math.ceil(letters * v.usd / 1e4 - 1e-6)) / 100;

// ---- dónde cae cada frase
const LEAD = 9, TAIL = 14, DUCK = 0.62, PART = 180, r2 = v => Math.round(v * 100) / 100, sum = l => l.reduce((a, b) => a + b, 0);
/** Reparte los silencios para que todo dure lo pedido. Si la voz no cabe, dura lo que haga falta. */
export function timeline(blocks, lens, minutes) {
  const n = blocks.length, gaps = k => blocks.map((b, i) => i < n - 1 ? Math.max(SHORT, b.hush * k) : clamp(b.hush * k, TAIL, 40)), want = minutes * 60 - LEAD - sum(lens); let lo = 0, hi = 400, t = LEAD;
  if (sum(gaps(0)) >= want) hi = 0; for (let i = 0; i < 50 && hi; i++) { const k = (lo + hi) / 2; sum(gaps(k)) < want ? lo = k : hi = k; }
  const g = gaps(hi), cues = lens.map((s, i) => { const at = r2(t); t += s + g[i]; return [at, i]; }); return { cues, total: Math.round(t) };
}
/** El plan de una meditación para el motor: como buildPlan, y además qué frase suena cuándo. El fondo baja un poco mientras hay voz. */
export function talkPlan(card, minutes) {
  const { cues, total } = timeline(card.blocks, card.lens, minutes), points = [[0, 0, 0], [4, 1, 1]], ends = cues.map(([t, i]) => t + card.lens[i]);
  cues.forEach(([t], i) => { if (!i || t - ends[i - 1] > 5) points.push([r2(t - 1.6), 1, 1], [t, DUCK, 1]); if (i === cues.length - 1 || cues[i + 1][0] - ends[i] > 5) points.push([r2(ends[i]), DUCK, 1], [r2(ends[i] + 2.6), 1, 1]); });
  points.push([total - 10, 1, 1], [total, 0, 0]);
  const parts = [], talks = t => cues.some(([a], i) => t > a - 1 && t < ends[i] + 1); // para la pantalla bloqueada: trozos que se cortan siempre en un silencio
  for (let a = 0; a < total;) { let b = Math.min(a + PART, total); while (b < total && talks(b) && b > a + 30) b--; if (b < total && talks(b)) b = Math.ceil(ends[cues.findIndex(([t], i) => b > t - 1 && b < ends[i] + 1)] + 1); if (total - b < 20) b = total; parts.push([a, b]); a = b; }
  return { total, phases: [{ kind: 'on', start: 0, end: total }], points, bells: [0, total], every: 0, talk: { id: card.id, keys: card.keys, cues, parts } };
}

// ---- igualar la voz: cada frase llega de una petición distinta
export const LEVEL = 0.054, CEIL = 0.42;
/** Volumen percibido, quitando peso a los graves como hace el oído. */
export function loudness(x, rate) { const k = Math.exp(-2 * Math.PI * 500 / rate); let top = 0, a = 0, b = 0, e = 0, n = 0; for (const v of x) if (Math.abs(v) > top) top = Math.abs(v); for (const v of x) { b = k * (b + v - a); a = v; if (Math.abs(v) > top * 0.05) { e += b * b; n++; } } return Math.sqrt(e / (n || 1)); }
/** Quita los silencios de los extremos, iguala el volumen y frena los picos sin distorsionar. */
export function tidyVoice(x, rate) {
  const hop = Math.round(rate / 100), n = Math.floor(x.length / hop), e = new Float32Array(n), k = Math.exp(-2 * Math.PI * 70 / rate), y = new Float32Array(x.length); let a = 0, b = 0;
  for (let i = 0; i < x.length; i++) { b = k * (b + x[i] - a); a = x[i]; y[i] = b; } for (let i = 0; i < n; i++) { let s = 0; for (let j = i * hop; j < (i + 1) * hop; j++) s += y[j] * y[j]; e[i] = Math.sqrt(s / hop); }
  const th = [...e].sort((p, q) => p - q)[Math.floor(n * 0.95)] * 10 ** (-34 / 20), on = i => e[i] > th && e[i + 1] > th && e[i + 2] > th; let from = 0, to = n - 1; while (from < n - 3 && !on(from)) from++; while (to > from + 3 && !on(to - 2)) to--;
  const out = y.slice(Math.max(0, from * hop - Math.round(rate * 0.09)), Math.min(y.length, (to + 1) * hop + Math.round(rate * 0.25))), m = Math.ceil(out.length / hop), w = 2;
  for (let pass = 0; pass < 3; pass++) { // la ganancia baja un poco antes de cada pico y vuelve despacio
    const up = LEVEL / (loudness(out, rate) || 1), top = new Float32Array(m), g = new Float32Array(m), s = new Float32Array(m + 1); for (let i = 0; i < out.length; i++) { const v = Math.abs(out[i] * up); if (v > top[i / hop | 0]) top[i / hop | 0] = v; }
    for (let i = 0; i < m; i++) { let t = 0; for (let j = Math.max(0, i - 2 * w - 1); j <= Math.min(m - 1, i + 2 * w + 1); j++) if (top[j] > t) t = top[j]; g[i] = Math.min(1, CEIL / (t || 1)); }
    for (let i = 0; i <= m; i++) { let t = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(m - 1, i + w); j++) { t += g[j]; c++; } s[i] = t / c; }
    for (let i = 0; i < out.length; i++) { const p = i / hop, q = p | 0; out[i] *= up * (s[q] + (s[q + 1] - s[q]) * (p - q)); }
  }
  const f = Math.round(rate * 0.03); for (let i = 0; i < f && i < out.length; i++) { out[i] *= i / f; out[out.length - 1 - i] *= i / f; } return out;
}
