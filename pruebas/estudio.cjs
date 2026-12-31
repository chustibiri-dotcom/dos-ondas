// node pruebas/estudio.cjs http://127.0.0.1:8123/ capturas          con un Venice simulado, gratis
const { chromium, devices } = require('playwright'), [, , URL_, OUT] = process.argv, assert = require('node:assert/strict');
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, R = 16000, N = R * 60, wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(R, 24); wav.writeUInt32LE(R * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const v = Math.round(Math.sin(i * 0.17) * 6000 * Math.min(1, i / R / 3, (N - i) / R / 6)); wav.writeInt16LE(v, 44 + i * 4); wav.writeInt16LE(v, 46 + i * 4); }
const cap = { supportsResponseSchema: true, supportsReasoning: true, reasoningEffortOptions: ['none', 'low'] }, text = (id, name, privacy = 'private') => ({ id, created: 1, model_spec: { name, privacy, capabilities: cap, pricing: { input: { usd: 0.15 }, output: { usd: 0.6 } } } });
const song = (id, name, usd, x) => ({ id, created: 1, model_spec: { name, description: 'music', prompt_character_limit: 500, pricing: { generation: { usd } }, ...x } });
const LISTS = { text: [text('deepseek-v4-flash', 'DeepSeek V4 Flash'), text('claude-sonnet-5-6', 'Claude Sonnet 5.6', 'anonymized'), text('otro', 'Otro')], music: [song('stable-audio-25', 'Stable Audio 2.5', 0.19, { max_duration: 190, min_duration: 5 }), song('lyria-3-pro', 'Lyria 3 Pro', 0.1)] };
const PLAN = { objetivo: 'concentrar', minutos: 35, pulso_hz: 15, fondo: 'lluvialejana', titulo: 'Tarde de lectura', por_que: 'Un fondo quieto para que mande la página.', musica: 'Soft felt piano over bowed bass and warm pads, slow and even, in D minor.' };
function venice(ctx, state) { // state: { polls, cut, sent }
  const back = (route, body, status = 200) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
  return ctx.route('https://api.venice.ai/**', async route => {
    const q = route.request(), p = new URL(q.url()).pathname.replace('/api/v1', ''), b = q.postDataJSON?.() ?? null; if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS }); state.sent.push([p, b, q.headers().authorization]);
    if (p === '/models') return back(route, { data: LISTS[new URL(q.url()).searchParams.get('type')] }); if (p === '/audio/quote') return back(route, { quote: b.model.startsWith('lyria') ? 0.1 : 0.19 });
    if (!/^Bearer buena$/.test(q.headers().authorization ?? '')) return back(route, { error: 'x' }, 401);
    if (p === '/api_keys/rate_limits') return back(route, { data: { accessPermitted: true, balances: { USD: 1.5, BUNDLED_CREDITS: 2 } } }); if (p === '/chat/completions') return back(route, { choices: [{ message: { content: JSON.stringify(PLAN) } }] });
    if (p === '/audio/queue') return back(route, { queue_id: 'q1' }); if (p === '/audio/complete') return back(route, {});
    if (state.cut) return route.abort(); if (state.polls-- > 0) return back(route, { status: 'PROCESSING', average_execution_time: 9000, execution_duration: 3000 }); return route.fulfill({ status: 200, headers: CORS, contentType: 'audio/wav', body: wav });
  });
}
const st = (p, s) => p.waitForFunction(s => dosOndas.state === s, s, { timeout: 25000 }), has = (p, id, re) => p.waitForFunction(([id, re]) => new RegExp(re).test(document.getElementById(id).textContent), [id, re], { timeout: 25000 });
const count = (s, path) => s.sent.filter(x => x[0] === path).length;
const job = async (b, name, f) => {
  const c = await b.newContext({ ...devices['iPhone 14'], locale: 'es-ES' }), p = await c.newPage(), errs = [], s = { polls: 1, cut: false, sent: [] }; p.on('pageerror', e => errs.push(e.message)); await venice(c, s);
  try { await f(p, s, c, async key => { if (key) await p.addInitScript(k => localStorage.setItem('dosondas.venice', k), key); await p.goto(URL_); await p.waitForFunction(() => window.dosOndas && document.getElementById('ask-setup').onclick); }); assert.deepEqual(errs, []); console.log('ok  ', name); } catch (e) { console.log('FALLO', name, e.message.slice(0, 700), errs); await p.screenshot({ path: `${OUT}/fallo.png` }).catch(() => {}); process.exitCode = 1; } await c.close();
};
const ask = async (p, t = 'voy a leer un rato') => { await p.fill('#ask-text', t); await p.tap('#ask-go'); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  await Promise.all([
    job(b, 'sin clave: la pide, rechaza la mala y acepta la buena', async (p, s, c, go) => {
      await go(); await p.screenshot({ path: `${OUT}/20-inicio.png`, fullPage: true }); await ask(p); assert.ok(await p.isVisible('#setup')); assert.equal(count(s, '/chat/completions'), 0);
      await p.fill('#key', 'mala'); await p.tap('#key-form button'); await has(p, 'key-status', 'no acepta la clave'); assert.equal(await p.evaluate(() => localStorage.getItem('dosondas.venice')), null);
      await p.fill('#key', 'buena'); await p.tap('#key-form button'); await has(p, 'key-status', 'Conectado\\. Saldo: 3,50'); await p.selectOption('#m-music', 'stable-audio-25'); await has(p, 'n-music', 'Ambientes y texturas'); assert.match(await p.textContent('#m-music option:checked'), /Stable Audio 2.5, 0,19/); assert.ok(await p.isVisible('#len-row')); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/21-modelos.png` });
      assert.equal(await p.locator('#m-text optgroup').count(), 2); await p.reload(); await p.waitForFunction(() => document.getElementById('ask-setup').onclick); await p.tap('#ask-setup'); await has(p, 'n-music', 'Ambientes'); assert.equal(await p.inputValue('#key'), 'buena');
    }),
    job(b, 'de la frase a la pieza, y luego sin conexión', async (p, s, c, go) => {
      await go('buena'); await ask(p); await st(p, 'suena'); await has(p, 'plan-make', 'Crear la música, 0,10'); assert.equal(count(s, '/audio/queue'), 0, 'no se paga sin pulsar');
      assert.deepEqual(await p.evaluate(() => [document.getElementById('title').textContent, document.getElementById('o-hz').textContent, dosOndas.plan.total]), ['Lluvia lejana', '15 Hz', 2100]); await p.locator('#ask').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/22-plan.png`, fullPage: true });
      const t0 = await p.evaluate(() => dosOndas.elapsed); await p.tap('#plan-make'); await has(p, 'ask-status', 'está creando «Tarde de lectura»'); await p.screenshot({ path: `${OUT}/23-creando.png` }); await has(p, 'ask-status', 'Ya entra'); assert.equal(count(s, '/audio/queue'), 1);
      const q = s.sent.find(x => x[0] === '/audio/queue')[1]; assert.equal(q.model, 'lyria-3-pro'); assert.match(q.prompt, /no vocals\.$/); assert.equal(await p.textContent('#title'), 'Tarde de lectura'); assert.equal(await p.inputValue('#bg2'), 'lluvialejana'); await p.waitForTimeout(1500);
      assert.ok(await p.evaluate(() => dosOndas.elapsed) > t0, 'el tiempo no vuelve a empezar'); assert.equal(await p.evaluate(() => dosOndas.state), 'suena'); assert.equal(await p.evaluate(() => localStorage.getItem('dosondas.encargo')), null); await has(p, 'plan-make', 'Crear otra parecida, 0,10'); const long = () => p.evaluate(async () => { const m = await import(new URL('js/pieces.js', document.baseURI)); return (await m.pieceLayers(dosOndas.mix.bg.slice(6)))[0][0].length / 32000; }), solo = await long();
      s.polls = 1; await p.tap('#plan-make'); await has(p, 'ask-status', 'se alternará con «Tarde de lectura»'); assert.equal(count(s, '/audio/queue'), 2); assert.equal(await p.textContent('#title'), 'Tarde de lectura 2'); assert.ok(Math.abs(await long() - 2 * solo) < 1); await p.screenshot({ path: `${OUT}/24-pieza.png`, fullPage: true });
      await p.getByRole('button', { name: 'Borrar Tarde de lectura', exact: true }).tap(); await p.waitForFunction(() => document.querySelectorAll('#piece-list .mix-row').length === 1); assert.equal(await p.evaluate(() => dosOndas.state), 'suena'); await p.waitForTimeout(400); assert.ok(Math.abs(await long() - solo) < 1);
      await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await (await caches.open((await caches.keys())[0])).keys()).length >= 23); await c.setOffline(true); s.cut = true; await p.reload(); await p.waitForFunction(() => document.getElementById('ask-setup').onclick); assert.equal(await p.textContent('#title'), 'Tarde de lectura 2'); await p.locator('#piece-list button').first().tap(); await st(p, 'suena');
      await p.getByRole('button', { name: 'Borrar Tarde de lectura 2' }).tap(); await st(p, 'parado'); await p.waitForSelector('#pieces', { state: 'hidden', timeout: 5000 }); await p.getByText('Deshacer').tap(); await p.waitForSelector('#piece-list button'); assert.equal(await p.textContent('#title'), 'Tarde de lectura 2'); await p.locator('#piece-list button').first().tap(); await st(p, 'suena');
    }),
    job(b, 'se corta la red y se cierra la app: la pieza pagada se recupera', async (p, s, c, go) => {
      await go('buena'); await ask(p); await has(p, 'plan-make', 'Crear la música'); s.cut = true; await p.tap('#plan-make'); await has(p, 'ask-status', 'está creando'); await p.waitForTimeout(3000); assert.ok(await p.evaluate(() => localStorage.getItem('dosondas.encargo')));
      await p.reload(); s.cut = false; await has(p, 'ask-status', 'está lista'); assert.equal(count(s, '/audio/queue'), 1); await p.getByRole('button', { name: 'Ponerla' }).tap(); await st(p, 'suena'); assert.equal(await p.textContent('#title'), 'Tarde de lectura');
    }),
    job(b, 'crear sin preguntar, con la app en modo de pantalla bloqueada', async (p, s, c, go) => {
      await p.addInitScript(() => { const f = URL.createObjectURL; URL.createObjectURL = b => { const u = f.call(URL, b); if (b.size > 5e6) window.lastClip ??= null, window.lastClip = u; return u; }; }); await go('buena'); await p.evaluate(() => { dosOndas.mode = 'bloque'; }); await p.tap('#ask-setup'); await has(p, 'm-price', '0,10'); await p.check('#m-now'); await p.locator('#setup form[method=dialog] button').tap(); await ask(p); await has(p, 'ask-status', 'Ya entra'); assert.equal(count(s, '/audio/queue'), 1); await p.waitForTimeout(900); await st(p, 'suena'); assert.equal(await p.evaluate(() => dosOndas.mix.bg.startsWith('pieza:')), true); const clip = await p.evaluate(async () => { const a = new Audio(window.lastClip); await new Promise(r => { a.onloadedmetadata = r; }); return a.duration; }); assert.ok(clip > 40 && clip < 60, `fragmento de ${clip} s`);
    }),
    job(b, 'la pieza llega antes de que suene el fondo: le espera y entra', async (p, s, c, go) => {
      await go('buena'); await p.evaluate(() => { dosOndas.mode = 'bloque'; const r = OfflineAudioContext.prototype.startRendering; let n = 0; OfflineAudioContext.prototype.startRendering = async function () { if (this.length > 1e6 && !n++) await new Promise(f => setTimeout(f, 6000)); return r.call(this); }; }); await p.tap('#ask-setup'); await has(p, 'm-price', '0,10'); await p.check('#m-now'); await p.locator('#setup form[method=dialog] button').tap(); await ask(p);
      await has(p, 'ask-status', 'Preparando la pieza'); assert.equal(await p.evaluate(() => dosOndas.state), 'prepara'); await has(p, 'ask-status', 'Ya entra'); assert.equal(await p.evaluate(() => dosOndas.mix.bg.startsWith('pieza:')), true); assert.equal(count(s, '/audio/queue'), 1);
    }),
    job(b, 'si falla el modelo de texto, lo dice y no se queda a medias', async (p, s, c, go) => { await go('buena'); await c.route('**/chat/completions', r => r.fulfill({ status: 402, headers: CORS, contentType: 'application/json', body: '{}' })); await ask(p); await has(p, 'ask-status', 'No queda saldo'); assert.equal(await p.evaluate(() => dosOndas.state), 'parado'); assert.ok(await p.isEnabled('#ask-go')); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }),
  ]); await b.close();
})();
