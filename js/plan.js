// De «voy a leer» a un ambiente: qué se le pregunta al modelo de texto y cómo se comprueba lo que contesta.
import { goals, sounds } from './catalog.js';
const GOALS = Object.fromEntries(Object.entries(goals).filter(([, g]) => !g.breath)); // las respiraciones no necesitan que nadie las invente
export const UNDER = ['marron', 'rosa', 'verde', 'blanco', 'lluvia', 'lluvialejana', 'tren', 'arroyo', 'mar', 'viento']; // sin notas: pueden ir debajo de cualquier música
const LONGEST = 900;
export const schema = { type: 'object', additionalProperties: false, required: ['objetivo', 'minutos', 'pulso_hz', 'fondo', 'titulo', 'por_que', 'musica'], properties: { objetivo: { type: 'string', enum: Object.keys(GOALS) }, minutos: { type: 'integer' }, pulso_hz: { type: 'number' }, fondo: { type: 'string', enum: UNDER }, titulo: { type: 'string' }, por_que: { type: 'string' }, musica: { type: 'string' } } };
export const roomFor = m => Math.min(LONGEST, m.prompt_character_limit || 450);
export const system = limit => `Preparas ambientes sonoros para una persona que escucha con auriculares mientras hace otra cosa. Te dice qué va a hacer y tú decides el ambiente que mejor la acompaña sin distraerla. Contesta solo con el objeto JSON pedido.
- objetivo: ${Object.entries(GOALS).map(([k, g]) => `${k} (pulso de ${g.range[0]} a ${g.range[1]} Hz)`).join(', ')}. Leer, estudiar, escribir o trabajar es concentrar.
- minutos: la duración si la dice; si no, 0.
- pulso_hz: dentro del margen del objetivo. Más bajo si está cansada o es algo tranquilo, como leer; más alto si necesita energía.
- fondo: lo que suena debajo. ${UNDER.map(k => `${k} (${sounds[k][1].toLowerCase()})`).join(', ')}.
- titulo: de 2 a 4 palabras en español, propio y evocador.
- por_que: una sola frase en español de 25 palabras como mucho, hablándole de tú, que explique la elección. Sin promesas de salud.
- musica: descripción en inglés para un generador de música, de ${Math.round(limit * 0.6)} a ${Math.round(limit * 0.85)} caracteres. Di instrumentos, tempo, tonalidad, textura y espacio. Siempre instrumental, sin voces, con dinámica plana, sin melodía pegadiza ni cambios bruscos y con la misma textura de principio a fin, porque se repetirá en bucle. Describe solo instrumentos y notas: el pulso, los hercios, el ruido, la lluvia y los demás fondos los pone la app aparte, así que no los nombres.
Si nombra un libro, una película, un juego o un artista, toma solo su época, su lugar y su ambiente emocional. La música es original: no escribas en ningún campo el nombre de la obra, de personajes ni de músicos, ni pidas que se parezca a una banda sonora o a una canción que ya existe.`;
const tidy = (t, n) => { t = String(t ?? '').replace(/\s+/g, ' ').trim().replace(/^["«“]+|["»”]+$/g, ''); if (t.length <= n) return t; const cut = t.slice(0, n), dot = cut.lastIndexOf('. '); return dot > n * 0.5 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(' ')); };
/** La descripción que se envía: cabe en el modelo y siempre pide música sin voz. */
export function musicText(text, limit) { const end = ' Instrumental only, no vocals.'; return tidy(text, limit - end.length).replace(/[\s.,;]*$/, '.') + end; }
export function readPlan(raw, request) {
  const goal = GOALS[raw?.objetivo] ? raw.objetivo : 'concentrar', [lo, hi, step] = goals[goal].range, hz = Number(raw?.pulso_hz), min = Math.round(Number(raw?.minutos)), music = tidy(raw?.musica, LONGEST);
  if (music.length < 20) return null;
  return { request, goal, hz: Number.isFinite(hz) ? Math.round(Math.min(hi, Math.max(lo, hz)) / step) * step : goals[goal].hz, minutes: min > 0 ? Math.min(480, Math.max(3, min)) : 0, sound: UNDER.includes(raw.fondo) ? raw.fondo : 'marron', title: tidy(raw.titulo, 40) || 'Ambiente nuevo', why: tidy(raw.por_que, 220), music };
}
