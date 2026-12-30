import test from 'node:test'; import assert from 'node:assert/strict';
import { createVenice } from '../js/venice.js'; import { textModels, musicModels, musicBody, musicCost, secondsFor, pick, textLabel } from '../js/models.js';
import { readPlan, musicText, system, schema, roomFor } from '../js/plan.js'; import { closeLoop } from '../js/loop.js'; import { PEAK } from '../js/synth.js'; import { partner } from '../js/pieces.js';
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } }), sound = () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'audio/mpeg' } });
const client = answers => { const calls = [], v = createVenice({ getKey: () => 'k', wait: async () => {}, fetch: async (url, o) => { calls.push([url.split('/v1')[1], o.body && JSON.parse(o.body), o.headers]); const a = answers.shift(); if (a instanceof Error) throw a; return a; } }); return { v, calls }; };
test('una pieza pagada no se pierde ni se encarga dos veces', async () => {
  const { v, calls } = client([json({ queue_id: 'q' }), new TypeError('red'), json({}, 429), json({}, 500), json({ status: 'PROCESSING' }), sound()]);
  const job = await v.queue({ model: 'm', prompt: 'x' }), got = await v.collect(job); assert.equal(got.bytes.byteLength, 3); assert.equal(calls.filter(c => c[0] === '/audio/queue').length, 1); assert.equal(calls[0][2].Authorization, 'Bearer k');
});
test('un encargo que falla no se repite', async () => { const { v, calls } = client([new TypeError('red')]); await assert.rejects(v.queue({ model: 'm' }), { kind: 'network' }); assert.equal(calls.length, 1); });
test('sin clave no sale nada', async () => { const v = createVenice({ getKey: () => '', fetch: () => assert.fail('no debía llamar') }); await assert.rejects(v.queue({ model: 'm' }), { kind: 'key' }); });
test('cómo se pide que piense cada modelo', async () => {
  const body = async capabilities => { const { v, calls } = client([json({ choices: [{ message: { content: 'claro: {"a":1}' } }] })]); assert.deepEqual(await v.ask({ id: 'm', capabilities }, 's', {}, 't'), { a: 1 }); return calls[0][1]; };
  assert.equal((await body({ supportsReasoning: true, reasoningEffortOptions: ['none', 'low'] })).reasoning_effort, 'none'); assert.equal((await body({ supportsReasoning: true, reasoningEffortOptions: ['low', 'high'] })).reasoning_effort, 'low'); assert.equal((await body({ supportsReasoning: true })).reasoning_effort, undefined); assert.equal((await body({})).reasoning_effort, undefined);
});
const T = (id, x = {}) => ({ id, name: id, created: 1, privacy: 'private', pricing: { input: { usd: 0.1 }, output: { usd: 0.4 } }, capabilities: { supportsResponseSchema: true }, ...x });
test('modelos de texto', () => {
  const m = textModels([T('deepseek-v4-1-flash-1214', { created: 5 }), T('deepseek-v3-2-flash', { created: 2 }), T('deepseek-v4-1-flash-1214-unrestricted', { created: 9 }), T('claude-sonnet-5-6', { privacy: 'anonymized' }), T('e2ee-x'), T('viejo', { deprecation: { date: 'x' } }), T('otro')]);
  assert.equal(m.auto.id, 'deepseek-v4-1-flash-1214'); assert.deepEqual(m.good.map(x => x.id), ['deepseek-v4-1-flash-1214', 'claude-sonnet-5-6']); assert.deepEqual(m.rest.map(x => x.id), ['deepseek-v3-2-flash', 'otro']); assert.match(textLabel(m.auto), /menos de 0,1 cént\., privado/); assert.equal(pick(m, 'ya-no-existe').id, m.auto.id);
});
const LYRIA = { id: 'lyria-3-pro', name: 'Lyria 3 Pro', description: 'songs', created: 3, pricing: { generation: { usd: 0.1 } } }, ACE = { id: 'ace-step-15', name: 'ACE', description: 'song', created: 1, duration_options: [60, 90, 120, 150, 180, 210], max_duration: 210, pricing: { durations: { 180: { usd: 0.07, min_seconds: 151, max_seconds: 180 } } } };
const EL = v => ({ id: `elevenlabs-music${v}`, name: 'ElevenLabs Music', description: 'music', created: v ? 2 : 1, max_duration: 600, min_duration: 3, supports_force_instrumental: true, pricing: { durations: { 60: { usd: 0.69, min_seconds: 3, max_seconds: 60 }, 180: { usd: 2.08, min_seconds: 121, max_seconds: 180 } } } });
test('modelos de música', () => {
  const m = musicModels([EL(''), EL('-v2-5'), ACE, LYRIA, { id: 'x-sound-effects', name: 'Sound Effects', description: 'music', created: 1 }, { id: 'tts', name: 'TTS music', voices: ['a'], created: 1 }, { id: 'letra', name: 'Song', lyrics_required: true, created: 1 }]);
  assert.equal(m.auto.id, 'lyria-3-pro'); assert.deepEqual(m.good.map(x => x.id), ['lyria-3-pro', 'ace-step-15', 'elevenlabs-music-v2-5']); assert.deepEqual(m.rest.map(x => x.id), ['elevenlabs-music']);
  assert.equal(secondsFor(LYRIA, 3), null); assert.deepEqual(musicBody(LYRIA, 3), { model: 'lyria-3-pro' }); assert.deepEqual(musicBody(ACE, 3), { model: 'ace-step-15', duration_seconds: 180 }); assert.deepEqual(musicBody(EL(''), 1), { model: 'elevenlabs-music', duration_seconds: 60, force_instrumental: true });
  assert.equal(musicCost(LYRIA, 3), 0.1); assert.equal(musicCost(EL(''), 1), 0.69); assert.equal(musicCost(EL(''), 3), 2.08);
});
test('el plan se comprueba antes de usarlo', () => {
  const ok = { objetivo: 'meditar', minutos: 12, pulso_hz: 5.3, fondo: 'mar', titulo: '«Agua quieta»', por_que: 'x', musica: 'Slow warm pads and soft bells in D.' }, p = readPlan(ok, 'meditar 12 min'); assert.deepEqual([p.goal, p.minutes, p.hz, p.sound, p.title], ['meditar', 12, 5.5, 'mar', 'Agua quieta']);
  const q = readPlan({ ...ok, objetivo: 'volar', pulso_hz: 900, fondo: 'cuencos', minutos: -4 }, ''); assert.deepEqual([q.goal, q.hz, q.sound, q.minutes], ['concentrar', 40, 'marron', 0]); assert.equal(readPlan({ ...ok, musica: '' }, ''), null); assert.equal(readPlan(null, ''), null);
  assert.deepEqual(schema.required.length, Object.keys(schema.properties).length); assert.match(system(450), /La música es original/);
});
test('la descripción cabe y nunca pide voz', () => { for (const n of [300, 512, 900]) { const t = musicText('Soft piano over warm pads, slow and even. '.repeat(40), n); assert.ok(t.length <= n, `${t.length}`); assert.match(t, /Instrumental only, no vocals\.$/); } assert.equal(roomFor({ prompt_character_limit: 300 }), 300); assert.equal(roomFor({ prompt_character_limit: 5000 }), 900); });
test('bucle: sin apagones, sin saltos y sin sustos de volumen', () => {
  const R = 8000, n = R * 100, x = new Float32Array(n); let s = 7; for (let i = 0; i < n; i++) { const t = i / R, loud = t > 50 && t < 70 ? 1 : 0.2, edge = Math.min(1, t / 4, (100 - t) / 12); s = s * 16807 % 2147483647; x[i] = (Math.sin(i * 0.17) + (s / 1073741824 - 1) * 0.3) * 0.3 * loud * edge; }
  const [l, r] = closeLoop([[x]], R); assert.equal(l.length, r.length); assert.ok(l.length > R * 75 && l.length < R * 92, `${l.length / R}`); let step = 0, peak = 0; for (let i = 1; i < l.length; i++) { step = Math.max(step, Math.abs(l[i] - l[i - 1])); peak = Math.max(peak, Math.abs(l[i])); } assert.ok(Math.abs(l[0] - l.at(-1)) <= step); assert.ok(peak <= PEAK + 1e-6);
  const db = (a, b) => { let e = 0; for (let i = a * R; i < b * R; i++) e += l[i] ** 2; return 10 * Math.log10(e / ((b - a) * R)); }; assert.ok(db(52, 58) - db(20, 26) < 8, `salto de ${db(52, 58) - db(20, 26)} dB`); assert.throws(() => closeLoop([[new Float32Array(R * 60)]], R));
});
test('dos piezas se alternan, con el mismo volumen y sin salto en ninguna de las dos uniones', () => {
  const R = 8000, tone = (secs, f, v) => Float32Array.from({ length: secs * R }, (_, i) => Math.sin(i * f) * v), [l] = closeLoop([[tone(40, 0.1, 0.5)], [tone(30, 0.25, 0.05)]], R), fade = 6 * R; assert.equal(l.length, 70 * R - 2 * fade);
  const near = (a, f) => { let s = 0, c = 0; for (let i = 0; i < R; i++) { s += l[a + i] * Math.sin((a + i) * f); c += l[a + i] * Math.cos((a + i) * f); } return Math.hypot(s, c) / R * 2; }, rms = a => { let e = 0; for (let i = 0; i < R; i++) e += l[a + i] ** 2; return Math.sqrt(e / R); };
  const one = 20 * R, two = 40 * R + 4 * R; assert.ok(near(one, 0.1) > 0.08 && near(one, 0.25) < 0.01); assert.ok(near(two, 0.25) > 0.08 && near(two, 0.1) < 0.01); assert.ok(Math.abs(rms(one) / rms(two) - 1) < 0.1);
  let step = 0; for (let i = 1; i < l.length; i++) step = Math.max(step, Math.abs(l[i] - l[i - 1])); assert.ok(step < 0.05); assert.ok(Math.abs(l[0] - l.at(-1)) <= step);
});
test('con quién se alterna cada pieza', () => { const p = (id, group) => ({ id, created: +id, plan: { group } }), all = [p('4', 'b'), p('3', 'a'), p('2', 'a'), p('1', 'a')]; assert.deepEqual(all.map(x => partner(x, all)?.id), [undefined, '1', '3', '2']); });
