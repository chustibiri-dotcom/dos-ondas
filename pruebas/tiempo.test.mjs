import test from 'node:test'; import assert from 'node:assert/strict';
import { buildPlan, levelAt, phaseAt, clock } from '../js/timing.js';
test('25 minutos', () => { const p = buildPlan({ timer: '25', fade: 6, bells: true }); assert.equal(p.total, 1500); assert.deepEqual(p.bells, [0, 1500]); assert.deepEqual(levelAt(p, 700), [1, 1]); assert.deepEqual(levelAt(p, 1497), [0.5, 0.5]); assert.deepEqual(levelAt(p, 1500), [0, 0]); });
test('bloques con descanso', () => { const p = buildPlan({ timer: '4x25/5', fade: 6, bells: true }); assert.equal(p.total, (4 * 25 + 3 * 5) * 60); assert.equal(p.bells.length, 8); assert.deepEqual(levelAt(p, 27 * 60), [0.45, 0]); assert.deepEqual(levelAt(p, 31 * 60), [1, 1]); const f = phaseAt(p, 31 * 60); assert.equal(f.kind, 'on'); assert.equal(f.n, 2); });
test('campana cada 5 minutos', () => assert.deepEqual(buildPlan({ timer: '15', fade: 10, bells: true, every: 5 }).bells, [0, 300, 600, 900]));
test('dormir se apaga poco a poco', () => { const p = buildPlan({ timer: '60', fade: 600, bells: false }); assert.deepEqual(p.bells, []); assert.deepEqual(levelAt(p, 3300), [0.5, 0.5]); });
test('sin límite', () => { const p = buildPlan({ timer: '0', fade: 6, bells: true }); assert.equal(p.total, Infinity); assert.deepEqual(levelAt(p, 1e6), [1, 1]); });
test('los puntos van en orden', () => { for (const timer of ['5', '25', '4x25/5', '2x50/10', '480']) { const p = buildPlan({ timer, fade: 600, bells: true }).points; for (let i = 1; i < p.length; i++) assert.ok(p[i][0] >= p[i - 1][0], timer); } });
test('reloj', () => { assert.equal(clock(65), '1:05'); assert.equal(clock(3661), '1:01:01'); });
