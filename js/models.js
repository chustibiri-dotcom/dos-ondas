// Qué modelos de Venice sirven, cuál se recomienda y cuánto cuestan. La lista viene de Venice en cada momento; aquí solo está el orden y una nota.
const OFF = m => m.offline || m.deprecation, UNFILTERED = /uncensored|unrestricted|heretic|abliterat|obliterat|role-?play/i;
const first = (list, re) => list.filter(m => re.test(m.id)).sort((a, b) => b.created - a.created)[0];
export const money = v => `${v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;

// ---- texto: quién piensa el ambiente
const TEXT = [[/^deepseek-v[\d-]+flash(-\d+)?$/, 'Rápido y muy barato'], [/^kimi-k[\d-]+pro$/, 'Más grande'], [/^claude-sonnet-[\d-]+$/, 'De Anthropic'], [/^gemini-[\d-]+flash$/, 'De Google']];
export function textModels(all) {
  const list = all.filter(m => !OFF(m) && !/^e2ee/.test(m.id) && !UNFILTERED.test(`${m.id} ${m.name}`) && m.capabilities?.supportsResponseSchema && m.pricing?.output);
  const good = TEXT.map(([re, note]) => { const m = first(list, re); return m && { ...m, note }; }).filter(Boolean), cheap = list.filter(m => m.privacy === 'private').sort((a, b) => textCost(a) - textCost(b))[0] ?? list[0];
  return { auto: good[0] ?? cheap, good, rest: list.filter(m => !good.some(g => g.id === m.id)).sort((a, b) => a.name.localeCompare(b.name, 'es')) };
}
/** Dólares aproximados por petición. */
export function textCost(m, input = 900, output = 300) { const o = m.capabilities?.reasoningEffortOptions, thinks = m.capabilities?.supportsReasoning && !o?.includes('none'); return (input * m.pricing.input.usd + (output + (thinks ? 1200 : 0)) * m.pricing.output.usd) / 1e6; }
/** Para escribir guiones merece la pena un modelo mayor: en la prueba, Kimi cumplió la extensión y escribió mejor. */
export const writers = t => ({ ...t, auto: t.good.find(m => /^kimi-/.test(m.id) && m.privacy === 'private') ?? t.auto });
export const writerLabel = m => textLabel(m, 1700, 1400);
export function textLabel(m, input, output) { const c = textCost(m, input, output) * 100; return `${m.name}, ${c < 0.1 ? 'menos de 0,1' : `unos ${c.toLocaleString('es-ES', { maximumFractionDigits: 1 })}`} cént.${m.privacy === 'private' ? ', privado' : ''}`; }

// ---- música
const MUSIC = [[/^lyria/, 'La que ganó en tu prueba. Decide ella la duración'], [/^stable-audio/, 'Ambientes y texturas. La más rápida en la prueba'], [/^ace-step/, 'La más barata. Tarda unos 3 minutos y medio'], [/^minimax-music/, 'Sin probar aquí. Decide ella la duración'], [/^sonilo.*music/, 'Sin probar aquí'], [/^elevenlabs-music/, 'Sin probar aquí. Cobra por minuto']];
const family = id => id.replace(/-v?\d+(-\d+)*(?=-|$)/, '');
export function musicModels(all) {
  const list = all.filter(m => !OFF(m) && !m.lyrics_required && !m.voices && !m.pricing?.per_thousand_characters && !/sound.?effects|voice/i.test(`${m.id} ${m.name}`) && /\bmusic|\bsong|ambient/i.test(`${m.name} ${m.description}`) && (!m.max_duration || m.max_duration >= 60));
  const rank = m => { const i = MUSIC.findIndex(([re]) => re.test(m.id)); return i < 0 ? 99 : i; }, version = m => m.id.match(/v?(\d+(?:-\d+)*)/)?.[1] ?? '';
  const sorted = list.sort((a, b) => rank(a) - rank(b) || b.created - a.created || version(b).localeCompare(version(a), 'en', { numeric: true })).map(m => ({ ...m, note: MUSIC[rank(m)]?.[1] ?? '' }));
  const good = sorted.filter((m, i) => m.note && sorted.findIndex(n => family(n.id) === family(m.id)) === i); return { auto: sorted[0], good, rest: sorted.filter(m => !good.includes(m)) };
}
export const pick = ({ auto, good, rest }, id) => [...good, ...rest].find(m => m.id === id) ?? auto;
/** Segundos que se piden, o null si el modelo decide solo. */
export function secondsFor(m, minutes) { const s = minutes * 60; if (m.duration_options?.length) return m.duration_options.map(Number).reduce((a, b) => Math.abs(b - s) < Math.abs(a - s) ? b : a); return m.max_duration ? Math.min(m.max_duration, Math.max(m.min_duration ?? 1, s)) : null; }
export function musicBody(m, minutes) { const s = secondsFor(m, minutes); return { model: m.id, ...(s && { duration_seconds: s }), ...(m.supports_force_instrumental && { force_instrumental: true }) }; }
export function musicCost(m, minutes) { const p = m.pricing ?? {}, s = secondsFor(m, minutes), t = Object.values(p.durations ?? {}).find(d => s >= d.min_seconds && s <= d.max_seconds), v = p.generation?.usd ?? t?.usd ?? (p.per_second && s ? p.per_second.usd * s : null); return v ? Math.ceil(v * 100 - 1e-6) / 100 : null; }
export const musicLabel = (m, minutes) => { const c = musicCost(m, minutes); return `${m.name}${c ? `, ${money(c)}` : ''}${m.privacy === 'private' ? ', privado' : ''}`; };
