// «Dime qué vas a hacer»: de una frase a un ambiente. Lo primero que suena es un fondo de la app; la pieza creada entra cuando llega.
import { createVenice } from './venice.js';
import { textModels, musicModels, writers, pick, textLabel, writerLabel, musicLabel, musicBody, musicCost, money } from './models.js';
import { schema, system, readPlan, roomFor, musicText } from './plan.js';
import { PREFIX, listPieces, savePiece, readAudio, removePiece, pieceLayers, partner } from './pieces.js';
import { sounds } from './catalog.js';
const $ = id => document.getElementById(id), KEY = 'dosondas.venice', JOB = 'dosondas.encargo';
const short = t => t.length > 80 ? `${t.slice(0, 78).trimEnd()}…` : t;
const store = { get(k) { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* sin guardar */ } } };

export async function initStudio({ engine, options, keep, applyPlan, putPiece, waiting, forget, restore, regroup, say, button }) {
  let key = store.get(KEY), plan = null, pieces = await listPieces(), busy = false, making = false, shown = 0; const venice = createVenice({ getKey: () => key });
  const learn = p => { sounds[PREFIX + p.id] = [p.name, `Creada con ${p.model}: ${short(p.plan.request)}`]; }, kinOf = p => pieces.filter(x => x.id !== p.id && x.plan.group === p.plan.group); pieces.forEach(learn);
  const o = Object.assign(options, { text: '', writer: '', music: '', minutes: 3, now: false, ...options });
  const music = async () => pick(musicModels(await venice.models('music')), o.music), text = async () => pick(textModels(await venice.models('text')), o.text);
  const status = (t, ...more) => { $('ask-status').replaceChildren(t, ...more); $('ask-status').hidden = !t; };
  const quiet = (t, f) => { const b = button(t, null, f); b.className = 'quiet'; return b; };

  const writer = async () => pick(writers(textModels(await venice.models('text'))), o.writer);
  /** Si falta la clave, abre los ajustes y lo dice. */
  const ready = () => { if (key) return true; setup(); $('key-status').textContent = 'Para esto hace falta una clave de Venice.'; return false; };

  async function price() { // el precio va en el botón antes de poder pulsarlo
    const mine = ++shown, b = $('plan-make'); if (!plan) return null; b.disabled = true; b.textContent = 'Consultando el precio'; let m, cost = null; try { m = await music(); cost = await venice.quote(musicBody(m, o.minutes)); } catch { /* sin conexión */ }
    if (mine !== shown) return null; b.disabled = making || !cost; b.textContent = making ? 'Ya se está creando una pieza' : cost ? `${plan.piece ? 'Crear otra parecida' : 'Crear la música'}, ${money(cost)}` : 'No puedo saber el precio ahora'; return cost && { m, cost };
  }
  function show(p) { plan = p; $('plan').hidden = !p; if (!p) return; $('plan-title').textContent = p.title; $('plan-why').textContent = p.why; $('plan-music').value = p.music; return price(); }

  async function prepare(request) {
    if (busy || !ready()) return;
    busy = true; $('ask-go').disabled = true; status('Pensando el ambiente'); engine.prime();
    try {
      const [t, m] = await Promise.all([text(), music()]), p = readPlan(await venice.ask(t, system(roomFor(m)), schema, request), request); if (!p) throw Object.assign(new Error('El modelo no ha sabido preparar esto. Prueba a decirlo de otra manera.'));
      applyPlan(p); status(making ? 'Suena un fondo de la app. Hay otra pieza en marcha.' : 'Suena un fondo de la app. Si quieres, crea música para acompañarlo.'); const offer = await show(p); if (o.now && offer && !making) make(offer);
    } catch (e) { engine.release(); status(e.message); } finally { busy = false; $('ask-go').disabled = false; }
  }
  async function make(offer) {
    if (making || !plan) return; making = true; const p = { ...plan, music: $('plan-music').value.trim() || plan.music, group: plan.piece ? plan.group : '' }; delete p.piece; $('plan-make').disabled = true;
    try {
      const { m } = offer, body = { ...musicBody(m, o.minutes), prompt: musicText(p.music, m.prompt_character_limit || 450) }; status('Encargando la música'); $('plan-make').textContent = 'Ya se está creando una pieza';
      const job = { ...await venice.queue(body), name: m.name, plan: p, t0: Date.now() }; store.set(JOB, JSON.stringify(job)); await collect(job);
    } catch (e) { status(e.message); } finally { making = false; $('ask-bar').hidden = true; price(); }
  }
  async function collect(job) {
    const line = () => status(`${job.name} está creando «${job.plan.title}»: ${Math.round((Date.now() - job.t0) / 1000)} s`), bar = $('ask-bar'); bar.hidden = false; bar.value = 0.02; line(); const beat = setInterval(line, 1000);
    try {
      const got = await venice.collect(job, s => { const all = s.average_execution_time || 40000; bar.value = Math.min(0.95, Math.max(bar.value, (s.execution_duration ?? Date.now() - job.t0) / all)); });
      clearInterval(beat); status('Preparando la pieza'); const id = String(job.t0), group = job.plan.group || id, before = pieces.filter(x => x.plan.group === group && x.id !== id), piece = { id, created: job.t0, model: job.name, name: before.length ? `${job.plan.title} ${before.length + 1}` : job.plan.title, mime: got.mime, bytes: got.bytes, plan: { ...job.plan, group } };
      const kept = await savePiece(piece); if (kept) { store.set(JOB, ''); venice.finish(job); }
      const { bytes: _, ...light } = piece; pieces = [light, ...pieces.filter(x => x.id !== piece.id)]; learn(piece); list(); await pieceLayers(id); const extra = kept ? '' : ' No he podido guardarla en el dispositivo: se perderá al cerrar la app.';
      if (await waiting(job.plan, before)) { putPiece(light, 8); status(`Ya entra «${piece.name}»${before.length ? ` y se alternará con «${partner(piece, pieces).name}»` : ''}.${extra}`); show({ ...piece.plan, piece: id }); } else status(`«${piece.name}» está lista.${extra}`, quiet('Ponerla', () => use(light)));
    } catch (e) { if (['expired', 'content', 'server', 'forbidden', 'request'].includes(e.kind)) store.set(JOB, ''); throw e.kind ? e : new Error('La pieza ha llegado, pero no la he podido abrir. Está en «Tus piezas»: prueba a ponerla desde ahí.'); } finally { clearInterval(beat); }
  }
  function use(p) { putPiece(p, 3); show({ ...p.plan, piece: p.id }); status(''); }
  function list() {
    $('pieces').hidden = !pieces.length;
    $('piece-list').replaceChildren(...pieces.map(p => { const row = document.createElement('div'); row.className = 'mix-row'; const del = quiet('Borrar', () => erase(p)); del.setAttribute('aria-label', `Borrar ${p.name}`); const mate = partner(p, pieces); row.append(button(p.name, null, () => use(p), `${short(p.plan.request)} (${p.model})${mate ? `. Se alterna con «${mate.name}»` : ''}`), del); return row; }));
  }
  async function erase(p) {
    const bytes = await readAudio(p.id).catch(() => null), id = PREFIX + p.id, name = sounds[id], back = forget(id); await removePiece(p.id); pieces = pieces.filter(x => x !== p); delete sounds[id]; if (plan?.piece === p.id) show(null); list(); regroup(kinOf(p));
    say(`Has borrado «${p.name}». `); if (bytes) $('note').append(quiet('Deshacer', async () => { await savePiece({ ...p, bytes }); sounds[id] = name; pieces = [...pieces, p].sort((a, b) => b.created - a.created); restore(back); list(); regroup(kinOf(p)); say(''); }));
  }

  // ---- modelos y clave
  async function fill() {
    const group = (label, ms, f) => { const g = document.createElement('optgroup'); g.label = label; g.append(...ms.map(m => new Option(f(m), m.id))); return g; };
    try {
      const [t, m] = await Promise.all([venice.models('text').then(textModels), venice.models('music').then(musicModels)]), song = x => musicLabel(x, o.minutes), tm = pick(t, o.text), mm = pick(m, o.music), cost = musicCost(mm, o.minutes);
      $('m-text').replaceChildren(new Option(`Automático: ${t.auto.name}`, ''), group('Recomendados', t.good, textLabel), group('Todos los demás', t.rest, textLabel)); $('m-music').replaceChildren(new Option(`Automático: ${song(m.auto)}`, ''), group('Recomendados', m.good, song), group('Versiones anteriores y otros', m.rest, song));
      const w = writers(t), wm = pick(w, o.writer); $('m-writer').replaceChildren(new Option(`Automático: ${w.auto.name}`, ''), group('Recomendados', w.good, writerLabel), group('Todos los demás', w.rest, writerLabel)); $('m-writer').value = wm.id === o.writer ? o.writer : ''; $('n-writer').textContent = writerLabel(wm).slice(wm.name.length + 2);
      $('m-text').value = tm.id === o.text ? o.text : ''; $('m-music').value = mm.id === o.music ? o.music : ''; const extra = textLabel(tm).slice(tm.name.length + 2); $('n-text').textContent = `${tm.note ? `${tm.note}: ` : ''}${extra}`; $('n-music').textContent = mm.note ?? ''; $('len-row').hidden = !mm.max_duration; $('m-len').value = o.minutes; $('m-price').textContent = cost ? `(${money(cost)} cada vez)` : '';
    } catch (e) { $('n-text').textContent = e.message; }
  }
  function setup() { $('key').value = key; $('key-help').open = !key; $('m-now').checked = o.now; if (!$('setup').open) $('setup').showModal(); fill(); if (key) check(); }
  async function check() { $('key-status').textContent = 'Comprobando la clave'; try { const b = await venice.balance(); $('key-status').textContent = `${b.allowed ? 'Conectado' : 'Conectado, pero la clave no puede gastar ahora'}. Saldo: ${money(b.usd)}${b.diem ? ` y ${b.diem.toLocaleString('es-ES', { maximumFractionDigits: 2 })} DIEM` : ''}.`; return true; } catch (e) { $('key-status').textContent = e.message; return e.kind === 'network' ? null : false; } }
  $('key-form').onsubmit = async e => { e.preventDefault(); $('key').blur(); const old = key; key = $('key').value.trim(); if (!key) { store.set(KEY, ''); $('key-status').textContent = 'Clave quitada de este dispositivo.'; return; } const ok = await check(); if (ok === false) key = old; else { store.set(KEY, key); if (ok) { $('key-help').open = false; resume(); } } };
  const set = (k, v) => { o[k] = v; keep(); fill(); price(); }; $('m-text').onchange = e => set('text', e.target.value); $('m-writer').onchange = e => set('writer', e.target.value); $('m-music').onchange = e => set('music', e.target.value); $('m-len').onchange = e => set('minutes', +e.target.value); $('m-now').onchange = e => set('now', e.target.checked);
  $('ask-setup').onclick = setup; $('setup').onclick = e => { if (e.target === $('setup')) $('setup').close(); };
  $('ask-form').onsubmit = e => { e.preventDefault(); const t = $('ask-text').value.trim(); if (!t) { $('ask-text').focus(); return; } $('ask-text').blur(); prepare(t); };
  $('ask-text').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('ask-form').requestSubmit(); } };
  $('plan-make').onclick = async () => { const offer = await price(); if (offer) make(offer); };
  async function resume() { // una pieza pagada que quedó a medias al cerrar la app
    if (making || !key) return; let job; try { job = JSON.parse(store.get(JOB)); } catch { return; } if (!job?.queue_id) return; making = true; try { await collect(job); } catch (e) { status(e.message); } finally { making = false; $('ask-bar').hidden = true; price(); }
  }
  list(); document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  return { resume, venice, writer, ready, setup };
}
