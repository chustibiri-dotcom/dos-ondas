// «Meditación guiada»: de lo que cuentas a un guion que puedes cambiar, y del guion a una voz grabada. El precio va siempre en el botón.
import { talkSystem, talkSchema, readTalk, fromText, toText, lettersOf, lengths, VOICES, voiceFrom, voiceCost, speakBody, clipKey } from './talk.js';
import { money } from './models.js';
import { listTalks, saveTalk, removeTalk, saveClip, clipKeys, dropClips, talkClips } from './pieces.js';
import { SR } from './synth.js';
const $ = id => document.getElementById(id), DRAFT = 'dosondas.guion', kept = { get() { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } }, set(d) { try { d ? localStorage.setItem(DRAFT, JSON.stringify(d)) : localStorage.removeItem(DRAFT); } catch { /* sin guardar */ } } };
const about = s => s < 60 ? 'menos de un minuto' : s < 90 ? 'un minuto' : `${Math.round(s / 60)} minutos`;

export async function initTalks({ talks, studio, options, keep, cur, use, forget, restore, say, button }) {
  const { venice } = studio, o = Object.assign(options, { mins: 10, voice: 'algieba', ...options }), bank = await clipKeys();
  let draft = kept.get(), busy = false, making = false, shown = 0, lock = null;
  const status = (t, ...more) => { $('talk-status').replaceChildren(t, ...more); $('talk-status').hidden = !t; }, quiet = (t, f) => { const b = button(t, null, f); b.className = 'quiet'; return b; };
  const voices = async () => { const all = await venice.models('tts'); return Object.keys(VOICES).map(id => voiceFrom(id, all)).filter(Boolean); };
  /** Las frases que faltan por grabar con esa voz, sin repetir. */
  const missing = (v, blocks) => [...new Set(blocks.map(b => b.say))].filter(t => !bank.has(clipKey(v, t))), count = l => l.reduce((n, t) => n + t.length, 0);
  async function sweep() { // frases que ya no usa ninguna meditación ni el guion abierto
    const said = draft ? fromText(draft.script).map(b => b.say) : [], used = new Set([...talks.values()].flatMap(t => t.keys)), old = [...bank].filter(k => !used.has(k) && !said.some(t => k.endsWith(`:${t}`))); old.forEach(k => bank.delete(k)); await dropClips(old);
  }

  // ---- el guion
  async function write(request) {
    if (busy || making || !studio.ready()) return; busy = true; $('talk-go').disabled = true; status('Escribiendo el guion. Tarda unos 15 segundos.');
    try {
      const raw = await venice.ask(await studio.writer(), talkSystem(o.mins), talkSchema, request, { room: 6000, time: 90000 }), t = readTalk(raw, request, o.mins);
      if (!t) throw new Error('El modelo no ha sabido escribir esto. Prueba a contarlo de otra manera.'); if (t.warn) { status(t.warn); return; }
      const old = draft; open(t); if (old) status('He cambiado el guion que tenías abierto por este.', quiet('Recuperar el anterior', () => { status(''); open(old); })); else status(''); $('draft').scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) { status(e.message); } finally { busy = false; $('talk-go').disabled = false; }
  }
  function open(d) { draft = d; kept.set(d); $('draft').hidden = !d; if (!d) return; $('draft-title').value = d.title; $('draft-text').value = d.script; price(); }
  async function price() { // cuánto dura y cuánto cuesta lo que falta por grabar
    if (!draft) return null; const mine = ++shown, blocks = fromText(draft.script), letters = lettersOf(blocks), talk = letters / (VOICES[o.voice] ?? VOICES.algieba).pace, total = Math.max(draft.minutes * 60, talk + 40), b = $('draft-make');
    $('draft-sum').textContent = blocks.length ? `Durará unos ${Math.round(total / 60)} minutos: ${about(talk)} de voz y el resto de silencio.` : 'El guion está vacío.'; b.disabled = true; let list; try { list = await voices(); } catch { /* sin conexión */ } if (mine !== shown) return null;
    if (!list?.length) { b.textContent = 'No puedo saber el precio ahora'; return null; }
    const cost = v => voiceCost(v, count(missing(v, blocks))), v = list.find(x => x.id === o.voice) ?? list[0]; $('draft-voice').replaceChildren(...list.map(x => new Option(`${x.name}${x.private ? ', privada' : ''}, ${money(cost(x))}`, x.id))); $('draft-voice').value = v.id;
    $('draft-note').textContent = v.private ? 'Venice no guarda el guion con esta voz.' : 'Con esta voz, el guion lo lee otra empresa, sin saber de quién es.'; const left = missing(v, blocks), same = [...talks.values()].some(t => t.name === draft.title && t.voice === v.id && toText(t.blocks) === toText(blocks));
    b.textContent = making ? 'Grabando la voz' : same ? 'Ya está grabada' : left.length === new Set(blocks.map(x => x.say)).size ? `Grabar la voz, ${money(cost(v))}` : left.length ? `Grabar lo que falta, ${money(cost(v))}` : 'Guardar, sin coste'; b.disabled = making || same || !blocks.length; return { v, blocks, left };
  }

  // ---- la voz
  async function record() {
    if (making || !studio.ready()) return; const offer = await price(); if (!offer || $('draft-make').disabled || making) return; const { v, blocks, left } = offer, d = { ...draft }, bar = $('talk-bar'); let done = 0, wrong = null, safe = true; making = true; $('draft-make').disabled = true; $('draft-make').textContent = 'Grabando la voz'; $('draft-text').readOnly = true;
    const line = () => { bar.value = Math.max(0.02, done / (left.length || 1)); status(`Grabando la voz: ${done} de ${left.length} partes. Deja la app abierta.`); }; if (left.length) { bar.hidden = false; line(); try { lock = await navigator.wakeLock.request('screen'); } catch { /* la pantalla puede apagarse */ } }
    try {
      const todo = [...left], hand = async () => { while (todo.length && !wrong) { const t = todo.shift(), k = clipKey(v, t); try { const bytes = await venice.speak(speakBody(v, t)); safe = await saveClip(k, bytes) && safe; bank.add(k); done++; line(); } catch (e) { wrong ??= e; } } }; await Promise.all([hand(), hand(), hand()]); if (wrong) throw wrong;
      status('Preparando la meditación'); const id = String(Date.now()), card = { id, kind: 'voz', created: +id, name: d.title.trim() || 'Meditación', request: d.request, minutes: d.minutes, sound: d.sound, voice: v.id, blocks, keys: blocks.map(b => clipKey(v, b.say)) }, n = [...talks.values()].filter(t => t.name.replace(/ \d+$/, '') === card.name).length; if (n) card.name += ` ${n + 1}`;
      try { card.lens = (await talkClips(card)).map(c => c.length / SR); } catch { throw new Error('La voz ha llegado, pero no la he podido abrir. Está guardada: toca «Guardar» para probar otra vez.'); }
      safe = await saveTalk(card) && safe; talks.set(id, card); open(null); list(); sweep(); status(`«${card.name}» está lista.${safe ? '' : ' No he podido guardarla en el dispositivo: se perderá al cerrar la app.'}`, quiet('Escucharla', () => { status(''); use(card); }));
    } catch (e) { status(done && e === wrong ? `${e.message} Lo grabado hasta ahora está guardado y no se vuelve a pagar.` : e.message); }
    finally { making = false; bar.hidden = true; $('draft-text').readOnly = false; lock?.release().catch(() => {}); lock = null; price(); list(); }
  }

  // ---- las guardadas
  function list() {
    const all = [...talks.values()].sort((a, b) => b.created - a.created), on = cur().talk; $('talks').hidden = !all.length; if (!all.length) return;
    const none = document.createElement('div'); none.className = 'mix-row'; none.append(button('Sin guía', !talks.has(on), () => use(null), 'Solo el sonido, con la duración que elijas'));
    $('talk-list').replaceChildren(none, ...all.map(t => { const row = document.createElement('div'); row.className = 'mix-row'; const see = quiet('Guion', () => { status(''); open({ request: t.request, title: t.name, minutes: t.minutes, sound: t.sound, script: toText(t.blocks) }); $('draft').scrollIntoView({ block: 'start', behavior: 'smooth' }); }), del = quiet('Borrar', () => erase(t)); see.setAttribute('aria-label', `Ver el guion de ${t.name}`); del.setAttribute('aria-label', `Borrar ${t.name}`); see.disabled = making; row.append(button(t.name, t.id === on, () => use(t), `${t.minutes} minutos, voz de ${VOICES[t.voice]?.name ?? t.voice}`), see, del); return row; }));
  }
  async function erase(t) {
    const back = forget(t.id); talks.delete(t.id); await removeTalk(t.id); list(); price(); const gone = setTimeout(sweep, 60000); // las frases se borran de verdad un rato después, para poder deshacer
    say(`Has borrado «${t.name}». `); $('note').append(quiet('Deshacer', async () => { clearTimeout(gone); await saveTalk(t); talks.set(t.id, t); restore(back); list(); price(); say(''); }));
  }

  const mins = () => $('talk-mins').replaceChildren(...lengths.map(m => button(`${m} min`, m === o.mins, () => { o.mins = m; keep(); mins(); }))); mins();
  $('talk-form').onsubmit = e => { e.preventDefault(); const t = $('talk-text').value.trim(); if (!t) { $('talk-text').focus(); return; } $('talk-text').blur(); write(t); };
  $('talk-text').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('talk-form').requestSubmit(); } };
  let wait; $('draft-title').oninput = $('draft-text').oninput = () => { draft.title = $('draft-title').value; draft.script = $('draft-text').value; kept.set(draft); clearTimeout(wait); wait = setTimeout(price, 400); };
  $('draft-voice').onchange = e => { o.voice = e.target.value; keep(); price(); }; $('draft-make').onclick = record; $('draft-drop').onclick = () => { if (making) return; const old = draft; open(null); status('Guion descartado.', quiet('Deshacer', () => { status(''); open(old); })); };
  if (draft?.script) open(draft); else draft = null; list(); sweep(); return { list };
}
