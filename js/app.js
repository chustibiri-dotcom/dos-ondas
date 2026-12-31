import { goals, sounds, timerName } from './catalog.js';
import { buildPlan, phaseAt, clock } from './timing.js';
import { Engine } from './engine.js';
import { rings } from './rings.js';
import { initStudio } from './studio.js';
import { PREFIX, listPieces, listTalks } from './pieces.js';
import { talkPlan } from './talk.js';
import { initTalks } from './meditate.js';
import { breaths, buildBreath, versions } from './breath.js';
import { initBreath } from './respira.js';

const $ = id => document.getElementById(id), KEY = 'dosondas.v1', PLAY = 'M16 9v30l24-15z', PAUSE = 'M13 10h8v28h-8zM27 10h8v28h-8z';
const fresh = g => ({ bg: goals[g].sounds[0], bg2: '', vol: 70, vol2: 40, pulse: goals[g].pulse * 100, hz: goals[g].hz, timer: goals[g].timer, every: false, talk: '', vvol: 75, ...(goals[g].breath && { ex: Object.keys(breaths)[0], pace: 1, ...versions.completa[2] }) });
let db = { goal: 'concentrar', now: {}, saved: [], block: false, ai: {} };
for (const p of await listPieces()) sounds[PREFIX + p.id] = [p.name, p.plan.request]; // antes de leer lo guardado, que puede usarlas
const talks = new Map((await listTalks()).map(t => [t.id, t])); // las meditaciones grabadas, por su id
try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && goals[old.goal]) db = { ...db, ...old }; } catch { /* primera vez o almacenamiento cerrado */ }
for (const g in goals) { db.now[g] = { ...fresh(g), ...db.now[g] }; if (!sounds[db.now[g].bg]) db.now[g].bg = goals[g].sounds[0]; if (!sounds[db.now[g].bg2]) db.now[g].bg2 = ''; if (!talks.has(db.now[g].talk)) db.now[g].talk = ''; }
if (!breaths[db.now.respirar.ex]) db.now.respirar = fresh('respirar');
db.saved = db.saved.filter(s => goals[s.goal] && sounds[s.mix?.bg]);
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* sin guardar */ } };

const engine = new Engine(), art = rings($('rings')); engine.mode = db.block ? 'bloque' : 'directo';
let all = false, playing = null, seen = true, talk = null; // playing: objetivo que está sonando
const cur = () => db.now[db.goal], idle = () => engine.state === 'parado', airy = () => !!goals[db.goal].breath, guided = (g = db.goal) => g === 'meditar' ? talks.get(db.now[g].talk) : undefined, nameOf = g => guided(g) ? guided(g).name : goals[g].breath ? breaths[db.now[g].ex].name : sounds[db.now[g].bg][0];
const mixOf = g => { const s = db.now[g]; return { bg: s.bg, bg2: s.bg2, vol: s.vol / 100, vol2: s.vol2 / 100, pulse: s.pulse / 100, hz: s.hz, base: goals[g].base, gvol: (s.gvol ?? 0) / 100, vvol: (s.vvol ?? 0) / 100 }; };
const planOf = (g, lead) => { const s = db.now[g], q = goals[g], t = guided(g); if (t) return talkPlan(t, +s.timer || t.minutes); if (q.breath) return buildBreath({ id: s.ex, pace: s.pace, timer: s.timer, voice: s.voice, guide: s.guide, music: s.bg === 'acordes', lead, bell: s.guide !== 'no' || s.voice !== 'no' || s.bg !== 'nada' || !!s.bg2 || s.pulse > 0 }); return buildPlan({ timer: s.timer, fade: q.fade, bells: q.bells, every: g === 'meditar' && s.every ? 5 : 0 }); };
const button = (text, pressed, click, small) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (pressed != null) b.setAttribute('aria-pressed', pressed); if (small) { const e = document.createElement('small'); e.textContent = small; b.append(e); } b.onclick = click; return b; };
function say(text) { $('note').textContent = text; $('note').hidden = !text; }

function play(from = 0) { say(''); playing = db.goal; engine.label(nameOf(db.goal), goals[db.goal].name); engine.start(mixOf(db.goal), planOf(db.goal), from); }
function toggle() {
  if (engine.state === 'suena') engine.pause();
  else if (engine.state === 'pausa') engine.resume();
  else if (engine.state === 'parado') play(playing === db.goal ? engine.elapsed : 0);
}
function change(patch) { Object.assign(cur(), patch); keep(); if (!idle() && playing === db.goal) engine.update(mixOf(db.goal)); }

function goTo(g) {
  if (g === db.goal) return; const was = engine.state; if (was !== 'parado') engine.stop(); playing = null; db.goal = g; all = false; keep(); render();
  if (was === 'suena' || was === 'prepara') play();
}
function pickSound(id) { const same = cur().bg === id; change({ bg: id }); if (idle()) play(); else if (engine.state === 'pausa') same ? engine.resume() : play(engine.elapsed); else engine.label(nameOf(db.goal), goals[db.goal].name); render(); }
// Respirar: cambiar de ejercicio o de ritmo empieza de nuevo; lo demás cambia en marcha, sin perder el compás.
function restart() { const live = engine.state === 'suena' || engine.state === 'prepara'; if (!idle()) engine.stop(); playing = null; if (live) play(); render(); }
function soft() { if (!idle() && playing === db.goal) { engine.update(mixOf(db.goal)); const p = planOf(db.goal, engine.plan.breath.lead); if (engine.state !== 'suena' || engine.elapsed > p.breath.end - 1) return restart(); engine.rebreathe(p); } render(); }
function pickTime(patch) { Object.assign(cur(), patch); keep(); if (guided()) return restart(); if (airy()) return soft(); if (engine.state === 'suena') engine.replan(planOf(db.goal)); else if (engine.state !== 'parado') engine.stop(); render(); }

function render() {
  for (const e of document.querySelectorAll('[data-only]')) e.hidden = !{ breath: airy(), sound: !airy(), talk: db.goal === 'meditar' }[e.dataset.only];
  const g = goals[db.goal], s = cur(); document.documentElement.dataset.goal = db.goal;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  $('goals').replaceChildren(...Object.entries(goals).map(([k, v]) => button(v.name, k === db.goal, () => goTo(k))));
  const tk = guided(), fits = g.timers.filter(t => !tk || t !== '0'), times = fits.includes(s.timer) ? fits : [s.timer, ...fits];
  $('timers').replaceChildren(...times.map(t => { const b = button(timerName(t), t === s.timer, () => pickTime({ timer: t })), m = t.match(/^(\d+)x(\d+)\/(\d+)$/); if (m) b.setAttribute('aria-label', `${m[1]} bloques de ${m[2]} minutos con descansos de ${m[3]}`); return b; }));
  $('every-row').hidden = db.goal !== 'meditar' || !!tk; $('vvol-row').hidden = !tk; talk?.list(); $('every').checked = s.every;
  const list = all ? [...g.sounds, ...Object.keys(sounds).filter(k => !g.sounds.includes(k) && k !== 'acordes')] : g.sounds.includes(s.bg) ? g.sounds : [...g.sounds, s.bg];
  $('sounds').replaceChildren(...list.map(k => button(sounds[k][0], k === s.bg, () => pickSound(k), sounds[k][1]))); $('more').textContent = all ? 'Ver solo los recomendados' : 'Ver todos los fondos';
  $('bg2').replaceChildren(new Option('Ninguno', ''), ...Object.keys(sounds).filter(k => k !== 'nada' && k !== 'acordes' && (!k.startsWith(PREFIX) || k === s.bg2)).map(k => new Option(sounds[k][0], k))); $('bg2').value = s.bg2;
  [$('hz').min, $('hz').max, $('hz').step] = g.range; for (const k of ['vol', 'vol2', 'pulse', 'hz', 'gvol', 'vvol']) $(k).value = s[k] ?? 0;
  $('l-vol').textContent = airy() ? 'Volumen de la música' : 'Volumen del fondo'; $('l-bg2').textContent = airy() ? 'Sonido de fondo' : 'Segundo fondo'; $('l-vol2').textContent = airy() ? 'Volumen del sonido' : 'Volumen del segundo'; $('vol-row').hidden = false; if (airy()) air.render();
  $('mine').hidden = !db.saved.length;
  $('saved').replaceChildren(...db.saved.map((m, i) => { const row = document.createElement('div'); row.className = 'mix-row'; const del = button('Borrar', null, () => { const [old] = db.saved.splice(i, 1); keep(); render(); undo(old, i); }); del.className = 'quiet'; del.setAttribute('aria-label', `Borrar ${m.name}`); row.append(button(m.name, null, () => load(m), [goals[m.goal].name, talks.get(m.mix.talk)?.name, goals[m.goal].breath ? breaths[m.mix.ex]?.name : sounds[m.mix.bg][0], sounds[m.mix.bg2]?.[0], timerName(m.mix.timer)].filter(Boolean).join(', ')), del); return row; }));
  const rest = s.timer.match(/\/(\d+)$/); $('rest').hidden = !rest && !tk; if (tk) $('rest').textContent = 'Al cambiar la duración, la voz es la misma y cambian los silencios. No cuesta nada.'; if (rest) $('rest').textContent = `Entre bloque y bloque hay ${rest[1]} minutos de descanso: el pulso calla y el fondo baja.`;
  values(); paint();
}
function undo(m, i) { say(`Has borrado «${m.name}». `); const b = button('Deshacer', null, () => { db.saved.splice(i, 0, m); keep(); say(''); render(); }); b.className = 'quiet'; $('note').append(b); $('note').scrollIntoView({ block: 'nearest' }); }
function load(m) { if (!idle()) engine.stop(); playing = null; db.goal = m.goal; Object.assign(db.now[m.goal], { talk: '' }, m.mix); if (!talks.has(cur().talk)) cur().talk = ''; keep(); render(); play(); scrollTo({ top: 0, behavior: 'smooth' }); }
function values() {
  const s = cur(), pct = v => v ? `${v} %` : 'Apagado'; $('o-vol').textContent = pct(s.vol); $('o-vol2').textContent = pct(s.vol2); $('o-pulse').textContent = pct(s.pulse); $('o-hz').textContent = `${String(s.hz).replace('.', ',')} Hz`; $('vol2-row').hidden = !s.bg2;
  if (airy()) $('o-gvol').textContent = pct(s.gvol); $('o-vvol').textContent = pct(s.vvol);
  for (const k of ['vol', 'vol2', 'pulse', 'hz', 'gvol', 'vvol']) { const e = $(k); e.style.setProperty('--p', `${(e.value - e.min) / (e.max - e.min) * 100}%`); }
}
function status() {
  const st = engine.state, s = cur(), plan = st === 'parado' ? planOf(db.goal) : engine.plan, t = playing === db.goal ? engine.elapsed : 0, ph = phaseAt(plan, t), on = st === 'suena', end = t >= plan.total;
  $('title').textContent = nameOf(db.goal); $('time').textContent = plan.total === Infinity ? (t ? clock(Math.floor(t)) : '∞') : clock(plan.breath ? Math.max(0, plan.breath.end - Math.max(t, plan.breath.lead)) : Math.min(ph.end - t, ph.end - ph.start));
  $('phase').textContent = st === 'prepara' ? 'Preparando el sonido' : end ? 'Campana final' : ph.kind === 'off' ? 'Descanso' : ph.of ? `Bloque ${ph.n} de ${ph.of}` : st === 'pausa' ? 'En pausa' : '';
  for (const [b, i] of [['play', 'icon'], ['mini-play', 'mini-icon']]) { $(b).setAttribute('aria-label', on ? 'Pausar' : 'Reproducir'); $(i).setAttribute('d', on || st === 'prepara' ? PAUSE : PLAY); }
  $('player').classList.toggle('wait', st === 'prepara'); $('stop').hidden = st === 'parado' && !t;
  $('mini').hidden = seen || st === 'parado'; $('mini-title').textContent = $('title').textContent; $('mini-time').textContent = $('time').textContent;
}
const paint = () => { status(); air.sync(airy() && playing === db.goal); art.set(engine.state === 'suena', cur().hz); };

const air = initBreath({ engine, art, cur, keep, button, restart, soft, idle });
$('play').onclick = $('mini-play').onclick = toggle;
$('stop').onclick = () => { engine.stop(); playing = null; paint(); };
$('more').onclick = () => { all = !all; render(); };
$('every').onchange = e => pickTime({ every: e.target.checked });
for (const k of ['vol', 'vol2', 'pulse', 'hz', 'gvol', 'vvol']) $(k).oninput = e => { change({ [k]: +e.target.value }); values(); if (airy() && k !== 'hz') air.mark(); if (k === 'hz') art.set(engine.state === 'suena', cur().hz); };
$('bg2').onchange = e => { change({ bg2: e.target.value }); values(); if (airy()) render(); };
$('save').onsubmit = e => { e.preventDefault(); const s = cur(), name = $('name').value.trim() || nameOf(db.goal); db.saved.unshift({ name, goal: db.goal, mix: { ...s } }); keep(); $('name').value = ''; $('name').blur(); render(); };
$('help').onclick = () => $('sheet').showModal(); $('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close(); };
$('left').onclick = () => engine.ear(0); $('right').onclick = () => engine.ear(1);
$('block').checked = db.block; $('block').onchange = e => { const live = engine.state === 'suena', at = engine.elapsed; if (!idle()) engine.stop(); db.block = e.target.checked; keep(); engine.mode = db.block ? 'bloque' : 'directo'; if (live) play(at); else playing = null; };
engine.addEventListener('estado', paint); engine.addEventListener('tic', status);
engine.addEventListener('final', () => { playing = null; paint(); });
engine.addEventListener('fallo', () => { paint(); say('No se ha podido iniciar el sonido. Toca otra vez el botón de reproducir.'); });
engine.addEventListener('cortado', () => { db.block = true; $('block').checked = true; keep(); paint(); say('iOS ha cortado el sonido con la app en segundo plano. He activado el modo para pantalla bloqueada: toca reproducir para seguir donde estabas.'); });

// ---- lo que hace «Dime qué vas a hacer» con el reproductor
function applyPlan(p) {
  const live = engine.state === 'suena' && playing === p.goal; if (!live && !idle()) engine.stop(); db.goal = p.goal; Object.assign(cur(), { bg: p.sound, bg2: '', hz: p.hz, talk: '' }, p.minutes ? { timer: String(p.minutes) } : {}); all = false; keep();
  if (live) { engine.update(mixOf(p.goal), 3); if (p.minutes) engine.replan(planOf(p.goal)); engine.label(sounds[p.sound][0], goals[p.goal].name); } else { playing = null; play(); } render();
}
function putPiece(p, secs) {
  const g = p.plan.goal, live = engine.state === 'suena' && playing === g; if (!live && !idle()) engine.stop(); db.goal = g; Object.assign(cur(), { bg: PREFIX + p.id, bg2: p.plan.sound, vol2: 35, hz: p.plan.hz }); all = false; keep();
  if (live) { engine.update(mixOf(g), secs); engine.label(p.name, goals[g].name); } else { playing = null; play(); } render();
}
const settled = () => new Promise(ok => { const f = () => { if (engine.state === 'prepara') return; engine.removeEventListener('estado', f); ok(); }; engine.addEventListener('estado', f); f(); }); // si el fondo aún se está preparando, se le espera
const waiting = async (p, kin) => (await settled(), engine.state) === 'suena' && playing === p.goal && [p.sound, ...kin.map(k => PREFIX + k.id)].includes(cur().bg); // sigue sonando el fondo que preparó, o una pieza hermana
function forget(id) { // al borrar una pieza se quita de donde se use; devuelve lo necesario para deshacer
  const back = { now: structuredClone(db.now), saved: [...db.saved] }; if (!idle() && [cur().bg, cur().bg2].includes(id)) { engine.stop(); playing = null; }
  for (const k in goals) { if (db.now[k].bg === id) db.now[k].bg = goals[k].sounds[0]; if (db.now[k].bg2 === id) db.now[k].bg2 = ''; } db.saved = db.saved.filter(m => m.mix.bg !== id && m.mix.bg2 !== id); keep(); render(); return back;
}
function useTalk(t) { // null: meditar sin guía
  const live = engine.state === 'suena' || engine.state === 'prepara', new_ = t && cur().talk !== t.id; if (!t && !cur().talk) return; if (!idle()) engine.stop(); playing = null; Object.assign(cur(), { talk: t?.id ?? '' }, new_ && { timer: String(t.minutes), bg: t.sound, bg2: '', every: false }); keep(); if (t || live) play(); render(); if (t) scrollTo({ top: 0, behavior: 'smooth' });
}
function forgetTalk(id) { const back = { now: structuredClone(db.now), saved: db.saved.map(m => ({ ...m, mix: { ...m.mix } })) }; if (cur().talk === id && !idle()) { engine.stop(); playing = null; } for (const m of [...Object.values(db.now), ...db.saved.map(m => m.mix)]) if (m.talk === id) m.talk = ''; keep(); render(); return back; }
function regroup(kin) { if (kin.some(k => PREFIX + k.id === cur().bg)) engine.refresh(); }
function restore(back) { db.saved = back.saved; if (idle()) db.now = back.now; keep(); render(); }
const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; status(); }, { threshold: 0.35 }); watch.observe($('player'));
render();
const studio = await initStudio({ engine, options: db.ai, keep, applyPlan, putPiece, waiting, forget, restore, regroup, say, button }); talk = await initTalks({ talks, studio, options: db.ai, keep, cur, use: useTalk, forget: forgetTalk, restore, say, button }); render(); studio.resume();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { /* sin copia local; la app funciona con red */ });
globalThis.dosOndas = engine;
