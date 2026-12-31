import test from 'node:test'; import assert from 'node:assert/strict';
import { fromText, toText, readTalk, timeline, talkPlan, tidyVoice, loudness, voiceFrom, voiceCost, speakBody, clipKey, sizeFor, lengths, talkSystem, talkSchema, BEDS, LEVEL, CEIL } from '../js/talk.js'; import { levelAt } from '../js/timing.js'; import { recipes } from '../js/synth.js'; import { createVenice } from '../js/venice.js'; import { writers, textModels } from '../js/models.js';
test('el guion va y vuelve sin perder nada, y entiende silencios escritos a mano', () => {
  const b = [{ say: 'Hola. Siéntate.', hush: 12 }, { say: 'Nota los pies.', hush: 40 }]; assert.deepEqual(fromText(toText(b)), b);
  assert.deepEqual(fromText('Uno.\nSigue.\n(Silencio de 2 minutos)\nDos.\nsilencio 5\n\n[silencio 30 segundos]\nTres.').map(x => [x.say, x.hush]), [['Uno. Sigue.', 120], ['Dos.', 35], ['Tres.', 12]]);
  assert.deepEqual(fromText(' \n[silencio 9 s]\n'), []); assert.equal(fromText('El silencio de la casa.')[0].say, 'El silencio de la casa.'); const long = fromText('Una frase cualquiera que ocupa. '.repeat(60)); assert.ok(long.length > 1 && long.every(x => x.say.length <= 900 && x.say.endsWith('.')));
});
test('lo que contesta el modelo se comprueba', () => {
  const ok = { aviso: '', titulo: '«Dejar el día».', minutos: 200, fondo: 'inventado', bloques: [1, 2, 3].map(i => ({ texto: `[suspiro] Frase *${i}*.`, silencio: 999 })) }, t = readTalk(ok, 'x', 10); assert.equal(t.title, 'Dejar el día'); assert.equal(t.minutes, 45); assert.equal(t.sound, 'notas'); assert.deepEqual(fromText(t.script)[0], { say: 'Frase 1 .', hush: 120 });
  assert.deepEqual(readTalk({ aviso: 'Llama al 024.', bloques: [] }, 'x', 10), { warn: 'Llama al 024.' }); assert.equal(readTalk({ aviso: '', bloques: [] }, 'x', 10), null); assert.equal(readTalk(null, 'x', 10), null); for (const k of BEDS) assert.ok(k === 'nada' || recipes[k], k); assert.equal(talkSchema.required.length, Object.keys(talkSchema.properties).length); for (const m of lengths) assert.ok(talkSystem(m).includes(String(sizeFor(m).letters)));
});
const blocks = Array.from({ length: 11 }, (_, i) => ({ say: 'x'.repeat(200 + i), hush: 10 + i * 4 })), lens = blocks.map((_, i) => 14 + i % 4);
test('los silencios se ajustan a la duración exacta', () => {
  for (const m of [5, 10, 15, 30]) { const { cues, total } = timeline(blocks, lens, m); assert.equal(total, m * 60, `${m}`); cues.forEach(([t, i]) => { const next = cues[i + 1]?.[0] ?? total; assert.ok(next - t - lens[i] >= 2.98, `${m} ${i}`); }); } const tight = timeline(blocks, lens, 2); assert.ok(tight.total > 170 && tight.total < 260); const a = timeline(blocks, lens, 10).cues, gap = i => a[i + 1][0] - a[i][0] - lens[i]; assert.ok(gap(9) > gap(0) * 3, 'guarda la proporción');
});
test('el plan: el fondo baja con la voz y los trozos se cortan en silencio', () => {
  for (const m of [5, 10, 20, 45, 2]) { const p = talkPlan({ id: 'a', keys: [], blocks, lens }, m); for (let i = 1; i < p.points.length; i++) assert.ok(p.points[i][0] >= p.points[i - 1][0], `${m}: ${p.points[i - 1]} y ${p.points[i]}`); p.talk.cues.forEach(([t, i]) => assert.ok(Math.abs(levelAt(p, t + lens[i] / 2)[0] - 0.62) < 0.01)); assert.equal(levelAt(p, p.total)[0], 0); assert.deepEqual(p.bells, [0, p.total]);
    const { parts, cues } = p.talk; assert.equal(parts[0][0], 0); assert.equal(parts.at(-1)[1], p.total); parts.forEach(([a, b], i) => { if (i) assert.equal(a, parts[i - 1][1]); assert.ok(b - a <= 200 && b - a >= 15, `${m}: ${a} a ${b}`); assert.ok(!cues.some(([t, j]) => b > t && b < t + lens[j]), `${m}: corta una frase en ${b}`); }); }
});
test('la voz queda igualada, sin silencios en los extremos y sin picos', () => {
  const R = 32000, make = (amp, spike) => { const x = new Float32Array(R * 6); for (let i = R; i < R * 5; i++) { const t = i / R; x[i] = amp * Math.sin(2 * Math.PI * 180 * t) * (0.6 + 0.4 * Math.sin(t * 9)) + amp * 0.4 * Math.sin(2 * Math.PI * 1900 * t); if (spike && i % 16000 < 60) x[i] *= 3; } return x; };
  const out = [make(0.02), make(0.3), make(0.2, true)].map(x => tidyVoice(x, R)); for (const y of out) { assert.ok(Math.abs(y.length / R - 4.34) < 0.08, y.length / R); assert.ok(loudness(y, R) > LEVEL * 0.8 && loudness(y, R) < LEVEL * 1.1); let top = 0; for (const v of y) top = Math.max(top, Math.abs(v)); assert.ok(top <= CEIL * 1.12, top); assert.equal(Math.abs(y[0]) < 1e-3, true); } assert.ok(tidyVoice(new Float32Array(R), R).every(Number.isFinite));
});
const tts = (id, created, usd, voices, x = {}) => ({ id, created, voices, privacy: 'private', supported_formats: ['wav'], pricing: { input: { usd } }, ...x });
test('voces y precios salen de la lista de Venice', () => {
  const all = [tts('tts-gemini-3-1-flash', 1, 187.5, ['Algieba']), tts('tts-gemini-3-8-flash', 5, 56.25, ['Algieba', 'Kore'], { privacy: 'anonymized' }), tts('tts-xai-v1', 2, 18.75, ['luna'], { supported_formats: ['mp3', 'wav'] }), tts('tts-gemini-9-flash', 9, 1, ['Algieba'], { offline: true })];
  const a = voiceFrom('algieba', all), l = voiceFrom('luna', all); assert.equal(a.model, 'tts-gemini-3-8-flash'); assert.equal(a.private, false); assert.equal(voiceCost(a, 2672), 0.16); assert.equal(voiceCost(l, 2672), 0.06); assert.equal(voiceCost(a, 0), 0); assert.equal(voiceFrom('algieba', []), undefined);
  assert.deepEqual([speakBody(l, 'Hola').response_format, speakBody(a, 'Hola').response_format, speakBody(a, 'Hola').language], ['mp3', 'wav', 'Spanish (Spain)']); assert.notEqual(clipKey(a, 'x'), clipKey(l, 'x'));
});
test('hablar: solo repite si Venice no lo ha atendido', async () => {
  let n = 0; const v = answers => createVenice({ getKey: () => 'k', wait: async () => {}, fetch: async () => { const a = answers[n++]; if (a === 'red') throw new TypeError('x'); return new Response(a === 200 ? 'audio' : '{}', { status: a }); } });
  assert.equal(new TextDecoder().decode(await v([429, 503, 200]).speak({})), 'audio'); assert.equal(n, 3); n = 0; await assert.rejects(v(['red', 200]).speak({}), { kind: 'network' }); assert.equal(n, 1); n = 0; await assert.rejects(v([402, 200]).speak({}), { kind: 'balance' }); assert.equal(n, 1); n = 0; await assert.rejects(v([500, 200]).speak({}), { kind: 'server' }); assert.equal(n, 1);
});
test('para guiones se propone un modelo mayor, si es privado', () => { const m = (id, privacy) => ({ id, name: id, created: 1, privacy, capabilities: { supportsResponseSchema: true }, pricing: { input: { usd: 1 }, output: { usd: 1 } } }), t = textModels([m('deepseek-v4-flash', 'private'), m('kimi-k3-1-pro', 'private')]); assert.equal(t.auto.id, 'deepseek-v4-flash'); assert.equal(writers(t).auto.id, 'kimi-k3-1-pro'); assert.equal(writers(textModels([m('deepseek-v4-flash', 'private'), m('kimi-k3-1-pro', 'anonymized')])).auto.id, 'deepseek-v4-flash'); });
