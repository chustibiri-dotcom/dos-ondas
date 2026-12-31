// La pantalla de las respiraciones: elegir, mezclar y el disco que se llena y se vacía.
import { breaths, walk, lengthOf, moment, paces, guides, voices, versions, versionOf, beds, floors, sketch, beatText } from './breath.js';
import { sounds } from './catalog.js';
import { PREFIX } from './pieces.js';
import { clock } from './timing.js';
const $ = id => document.getElementById(id);
export function initBreath({ engine, art, cur, keep, button, restart, soft, idle }) {
  let raf = 0, lock = null, steps = [], cycle = 1, shown = ''; const on = () => $('player').classList.contains('breathing');
  const add = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const now = () => { const b = engine.plan?.breath, t = engine.beat - (b?.lead ?? 0); return !b || t < 0 ? { lead: -t } : engine.elapsed >= b.end ? { done: true } : moment(steps, t % cycle); };
  function info(id) {
    const b = breaths[id], box = add('div', { id: 'br-info' }, add('ol', {}, ...b.how.map(t => add('li', { textContent: t })))); if (b.care) box.append(add('p', { className: 'care', textContent: b.care }));
    box.append(add('p', {}, `${b.known} `), add('p', {}, ...b.links.map(([t, href]) => add('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: t })))); return box;
  }
  function choose(id) { const s = cur(), b = breaths[id]; if (s.ex === id) return; Object.assign(s, { ex: id, hz: b.hz, timer: b.timer }); keep(); restart(); }
  function patch(p) { Object.assign(cur(), p); keep(); soft(); }
  const options = (el, list, value) => { el.replaceChildren(...list.map(([v, t]) => new Option(t, v))); el.value = value; };
  function mark() { const s = cur(), v = versionOf(s); $('versions').replaceChildren(...Object.entries(versions).map(([k, [t, , mix]]) => button(t, k === v, () => patch({ ...mix })))); $('version-note').textContent = v ? versions[v][1] : 'Tu propia mezcla. Puedes guardarla más abajo.'; }
  function render() {
    const s = cur(); steps = walk(s.ex, s.pace); cycle = lengthOf(steps);
    $('br-list').replaceChildren(...Object.entries(breaths).flatMap(([id, b]) => { const e = button('', id === s.ex, () => choose(id)); e.dataset.id = id; e.innerHTML = `<span></span><svg viewBox="0 0 72 26" aria-hidden="true"><path d="${sketch(id)}"/></svg>`; e.firstChild.append(b.name, add('small', { textContent: `${b.use}. ${beatText(id)}` })); return id === s.ex ? [e, info(id)] : [e]; }));
    $('pace').replaceChildren(...paces.map(([v, t]) => button(t, v === s.pace, () => { if (s.pace === v) return; s.pace = v; keep(); restart(); })));
    mark();
    options($('guide'), Object.entries(guides), s.guide); options($('voice'), Object.entries(voices), s.voice);
    const mine = Object.keys(sounds).filter(k => k.startsWith(PREFIX)); options($('bg1'), [...beds, ...mine].map(k => [k, k === 'nada' ? 'Sin música' : sounds[k][0]]), s.bg); options($('bg2'), [['', 'Ninguno'], ...floors.map(k => [k, sounds[k][0]])], s.bg2);
    $('show').checked = s.show; $('gvol-row').hidden = s.guide === 'no'; $('vvol-row').hidden = s.voice === 'no'; $('vol-row').hidden = s.bg === 'nada';
  }
  function draw() {
    const m = now(), s = cur(), air = m.air ?? 0, word = m.done ? 'Ya está' : m.step ? m.step.word : 'Prepárate', num = m.step ? m.step.fast ? '' : m.count : m.done ? '' : m.lead < 3.9 ? Math.ceil(m.lead) : '';
    const player = $('player'); $('disc').style.setProperty('--l', (0.6 + 0.4 * air).toFixed(4)); $('disc').style.setProperty('--a', air.toFixed(3));
    const side = m.step?.side ? m.step.side < 0 ? ' por la izquierda' : ' por la derecha' : '', key = `${word}${side}|${num}`; if (key !== shown) { shown = key; $('air-word').textContent = word; if (side) $('air-word').append(add('br'), side.trim()); $('air-num').textContent = num; }
    const left = engine.plan?.breath ? engine.plan.breath.end - Math.max(engine.elapsed, engine.plan.breath.lead) : 0; $('air-time').textContent = clock(left); player.classList.toggle('dark', !s.show);
  }
  function frame() { raf = 0; if (!on() || document.hidden) return; draw(); raf = requestAnimationFrame(frame); }
  async function awake(want) { try { if (want && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (!on()) awake(false); } else if (!want && lock) { const l = lock; lock = null; await l.release(); } } catch { /* sin permiso: la pantalla se apaga como siempre */ } }
  /** Se llama cada vez que cambia el estado: entra o sale de la pantalla de respirar. */
  function sync(active) {
    const run = active && engine.state === 'suena' && !!engine.plan?.breath; $('player').classList.toggle('breathing', run); art.breathe(run && cur().show ? () => { const m = now(); return { air: m.air ?? 0, side: m.step?.side ?? 0, hum: m.step?.k === 'hum' }; } : active ? () => ({ air: 0, side: 0 }) : null);
    if (run) { draw(); raf ||= requestAnimationFrame(frame); } awake(run && cur().show && !document.hidden);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) { raf ||= requestAnimationFrame(frame); awake(cur().show); } });
  $('guide').onchange = e => patch({ guide: e.target.value }); $('voice').onchange = e => patch({ voice: e.target.value }); $('bg1').onchange = e => patch({ bg: e.target.value }); $('show').onchange = e => patch({ show: e.target.checked });
  $('air-pause').onclick = () => engine.pause(); $('air-stop').onclick = () => $('stop').click();
  globalThis.respira = () => ({ ...now(), beat: engine.beat, disc: +$('disc').style.getPropertyValue('--l') });
  return { render, sync, mark };
}
