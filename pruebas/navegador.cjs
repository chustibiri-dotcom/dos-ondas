// node pruebas/navegador.cjs http://127.0.0.1:8123/ carpeta-de-capturas
const { chromium, devices } = require('playwright'), [, , URL_, OUT] = process.argv, assert = require('node:assert/strict');
const job = async (b, name, f, opt = {}) => {
  const c = await b.newContext({ ...devices['iPhone 14'], locale: 'es-ES', ...opt }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => { const A = Audio; window.els = []; window.Audio = function () { const e = new A(); els.push(e); return e; }; });
  try { await p.goto(URL_); await p.waitForFunction(() => window.dosOndas); await f(p, c); assert.deepEqual(errs, []); console.log('ok  ', name); } catch (e) { console.log('FALLO', name, e.message.slice(0, 500), errs); process.exitCode = 1; } await c.close();
};
const st = (p, s, t = 25000) => p.waitForFunction(s => dosOndas.state === s, s, { timeout: t });
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const ringColor = p => p.evaluate(() => { const c = document.getElementById('rings'), d = c.getContext('2d').getImageData(0, 0, c.width, 40).data, n = {}; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 190) { const k = [d[i], d[i + 1], d[i + 2]].map(v => Math.round(v / 12)).join(); n[k] = (n[k] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; });
// Frecuencia dominante por oído y pico del fragmento grabado, leído del propio <audio>.
const listen = p => p.evaluate(async () => {
  const d = new Int16Array(await (await fetch(els[0].src)).arrayBuffer(), 44), sr = 44100, N = sr * 4, at = sr * 10, r = {}; let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
  for (const ch of [0, 1]) { let best = [0, 0]; for (let f = 60; f <= 300; f += 0.25) { let a = 0, b = 0; const w = 2 * Math.PI * f / sr; for (let i = 0; i < N; i += 16) { const v = d[(at + i) * 2 + ch]; a += v * Math.cos(w * i); b += v * Math.sin(w * i); } const m = Math.hypot(a, b); if (m > best[0]) best = [m, f]; } r[ch ? 'der' : 'izq'] = best[1]; }
  return { ...r, pico: pk / 32767, segundos: d.length / 2 / sr };
});
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  await Promise.all([
    job(b, 'directo: suena, avanza, pausa y sigue', async p => {
      await p.screenshot({ path: `${OUT}/1-concentrar.png` }); assert.ok(await wide(p) <= 0);
      await p.tap('#play'); await st(p, 'suena'); await p.waitForTimeout(1500);
      const s = await p.evaluate(() => ({ t: dosOndas.elapsed, live: !!els[0].srcObject, ch: els[0].srcObject.getAudioTracks()[0].getSettings().channelCount, off: els[0].paused })); assert.ok(s.t > 1 && s.live && !s.off, JSON.stringify(s));
      const lv = await p.evaluate(async () => { const c = new AudioContext(), a = c.createAnalyser(); a.fftSize = 32768; c.createMediaStreamSource(els[0].srcObject).connect(a); await new Promise(r => setTimeout(r, 1500)); const x = new Float32Array(a.fftSize); a.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); }); assert.ok(lv > 0.005, `nivel ${lv}`);
      await p.tap('#play'); await st(p, 'pausa'); const t1 = await p.evaluate(() => dosOndas.elapsed); await p.waitForTimeout(700); assert.ok(Math.abs(await p.evaluate(() => dosOndas.elapsed) - t1) < 0.1);
      await p.tap('#play'); await st(p, 'suena'); await p.screenshot({ path: `${OUT}/2-sonando.png` });
      await p.locator('#mix').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/3-mezcla.png` }); assert.ok(await p.isVisible('#mini'));
      await p.fill('#name', 'Estudio'); await p.tap('#save button'); assert.equal(await p.locator('.mix-row').count(), 1);
      await p.evaluate(() => { for (const [k, v] of [['vol', 20], ['hz', 18]]) { const e = document.getElementById(k); e.value = v; e.dispatchEvent(new Event('input')); } }); assert.equal(await p.textContent('#o-hz'), '18 Hz');
      await p.selectOption('#bg2', 'arroyo'); await st(p, 'suena'); await p.reload(); assert.equal(await p.textContent('#o-hz'), '18 Hz'); assert.equal(await p.locator('.mix-row').count(), 1);
      await p.locator('.mix-row .quiet').tap(); assert.equal(await p.locator('.mix-row').count(), 0); await p.getByText('Deshacer').tap(); assert.equal(await p.locator('.mix-row').count(), 1);
    }),
    job(b, 'los otros tres objetivos', async p => { for (const [i, g] of ['Meditar', 'Relajar', 'Dormir'].entries()) { await p.getByRole('button', { name: g, exact: true }).tap(); await p.waitForTimeout(700); assert.ok(await wide(p) <= 0); (globalThis.seenColors ??= new Set()).add(await ringColor(p)); assert.equal(seenColors.size, i + 1, 'anillos del color anterior'); await p.screenshot({ path: `${OUT}/${4 + i}-${g.toLowerCase()}.png` }); } await p.tap('#help'); await p.waitForTimeout(200); await p.tap('#left'); await p.screenshot({ path: `${OUT}/7-ayuda.png` }); }),
    job(b, 'cada oído recibe su tono (200 y 240 Hz)', async p => { await p.evaluate(() => { dosOndas.mode = 'bloque'; }); await p.tap('#more'); await p.evaluate(() => { const e = document.getElementById('pulse'); e.value = 100; e.dispatchEvent(new Event('input')); }); await p.getByRole('button', { name: /Solo el pulso/ }).tap(); await st(p, 'suena'); const r = await listen(p); console.log('     ', JSON.stringify(r)); assert.ok(Math.abs(r.izq - 200) < 0.5 && Math.abs(r.der - 240) < 0.5); assert.equal(r.segundos, 180); }),
    job(b, 'todo al máximo no satura', async p => { await p.evaluate(() => { dosOndas.mode = 'bloque'; const s = document.getElementById('bg2'); s.value = 'tren'; s.dispatchEvent(new Event('change')); for (const k of ['vol', 'vol2', 'pulse']) { const e = document.getElementById(k); e.value = 100; e.dispatchEvent(new Event('input')); } }); await p.getByRole('button', { name: /Lluvia constante/ }).tap(); await st(p, 'suena'); const r = await listen(p); console.log('     ', JSON.stringify(r)); assert.ok(r.pico < 0.999 && r.pico > 0.2); }),
    ...['directo', 'bloque'].map(mode => job(b, `bloques, campana y final (${mode})`, async p => {
      await p.evaluate(mode => { dosOndas.mode = mode; window.log = []; dosOndas.addEventListener('tic', () => { const k = document.getElementById('phase').textContent; if (log.at(-1) !== k) log.push(k); }); dosOndas.addEventListener('final', () => log.push('final'));
        document.getElementById('play').onclick = () => { }; }, mode);
      await p.getByRole('button', { name: /^4 bloques/ }).tap(); await p.evaluate(() => { const real = dosOndas.start.bind(dosOndas); dosOndas.start = (m, plan, f) => { const k = 1 / 600; plan = { ...plan, total: plan.total * k, phases: plan.phases.map(x => ({ ...x, start: x.start * k, end: x.end * k })), points: plan.points.map(([t, ...v]) => [t * k, ...v]), bells: plan.bells.map(t => t * k) }; return real(m, plan, f); }; });
      await p.getByRole('button', { name: /Ruido marrón/ }).tap(); await st(p, 'suena'); await p.waitForFunction(() => log.includes('final'), null, { timeout: 40000 }); const log = await p.evaluate(() => log); assert.deepEqual(log, ['Bloque 1 de 4', 'Descanso', 'Bloque 2 de 4', 'Descanso', 'Bloque 3 de 4', 'Descanso', 'Bloque 4 de 4', 'Campana final', 'final']);
    })),
    job(b, 'si iOS corta el sonido, cambia de modo y sigue donde estaba', async p => {
      await p.tap('#play'); await st(p, 'suena'); await p.waitForTimeout(1200);
      const vis = h => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
      await vis(true); await p.evaluate(() => els[0].pause()); await p.waitForTimeout(6600); await vis(false); assert.equal(await p.evaluate(() => dosOndas.mode + dosOndas.state), 'bloqueparado'); assert.match(await p.textContent('#note'), /iOS ha cortado/); await p.screenshot({ path: `${OUT}/8-aviso.png` });
      await p.tap('#play'); await st(p, 'suena'); assert.ok(await p.evaluate(() => dosOndas.elapsed) > 5); assert.ok(await p.evaluate(() => els[0].src.startsWith('blob:') && !els[0].paused));
    }),
    job(b, 'sin conexión', async (p, c) => { await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await (await caches.open((await caches.keys())[0])).keys()).length >= 23); await c.setOffline(true); await p.reload(); await p.tap('#play'); await st(p, 'suena'); }),
    job(b, 'ordenador', async p => { await p.waitForTimeout(300); assert.ok(await wide(p) <= 0); await p.screenshot({ path: `${OUT}/9-ancho.png` }); }, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false }),
  ]); await b.close();
})();
