import test from 'node:test'; import assert from 'node:assert/strict';
import { recipes, make, bell, PEAK, SR } from '../js/synth.js'; import { sounds, goals } from '../js/catalog.js';
const db = x => 20 * Math.log10(x);
for (const id of Object.keys(recipes)) test(`fondo ${id}`, t => {
  const t0 = performance.now(), layers = make(id), ms = performance.now() - t0; let peak = 0, e = 0;
  for (const l of layers) {
    let p = 0, s = 0;
    for (const c of l) {
      let step = 0, big = 0; for (let i = 0; i < c.length; i++) { const v = c[i]; if (!(Math.abs(v) <= 1)) assert.fail('fuera de rango'); p = Math.max(p, Math.abs(v)); s += v * v; if (i) step = Math.max(step, Math.abs(v - c[i - 1])); }
      big = Math.abs(c[0] - c.at(-1)); assert.ok(big <= step * 1.01, `costura ${big} > ${step}`);
    }
    peak += p; e += s / l.flat().reduce((a, c) => a + c.length, 0);
  }
  assert.ok(peak <= PEAK + 1e-3); const r = db(Math.sqrt(e)); assert.ok(r > -36 && r < -20, `nivel ${r}`);
  t.diagnostic(`${ms.toFixed(0)} ms, ${r.toFixed(1)} dB, pico ${peak.toFixed(2)}`);
});
test('catálogo completo', () => {
  for (const id of Object.keys(recipes)) assert.ok(sounds[id], id);
  for (const g of Object.values(goals)) { for (const s of g.sounds) assert.ok(s === 'nada' || s === 'acordes' || recipes[s], s); assert.ok(g.timers.includes(g.timer)); assert.ok(g.hz >= g.range[0] && g.hz <= g.range[1]); }
  assert.equal(bell()[0].length, 9 * SR);
});
