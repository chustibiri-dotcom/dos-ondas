// Motor de sonido. Dos maneras de sonar:
//  - "directo": la mezcla se hace al vuelo y sale por un <audio>; los mandos responden al instante.
//  - "bloque": la mezcla se graba en un fragmento de tres minutos que se repite. Es la forma más
//    segura de que iOS siga sonando con la pantalla bloqueada; se activa sola si el directo se corta.
import { SR, bell as makeBell } from './synth.js';
import { build } from './guide.js';
import { voiceParts } from './voice.js';
import { moment } from './breath.js';
import { levelAt, phaseAt } from './timing.js';
import { wav } from './wav.js';
import { PREFIX, pieceLayers, talkClips } from './pieces.js';

const CLIP = 180, TONE = 0.14, cache = new Map(), curve = v => v * v;
let worker, waiting = new Map();
function layersOf(id) {
  if (id === 'nada' || id === 'acordes' || !id) return Promise.resolve([]); // los acordes van con la respiración, no como un fondo
  if (id.startsWith(PREFIX)) return pieceLayers(id.slice(PREFIX.length));
  if (!cache.has(id)) {
    cache.set(id, new Promise((ok, no) => {
      const here = () => setTimeout(() => { try { ok(build(id)); } catch (e) { no(e); } }, 30);
      try {
        if (!worker) { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data: d }) => { const w = waiting.get(d.id); waiting.delete(d.id); d.error ? w?.here() : w?.ok(d.layers); }; worker.onerror = () => { worker = null; for (const w of waiting.values()) w.here(); waiting.clear(); }; }
        waiting.set(id, { ok, here }); worker.postMessage(id);
      } catch { here(); }
    }).catch(e => { cache.delete(id); throw e; }));
    if (cache.size > 5) cache.delete(cache.keys().next().value);
  }
  return cache.get(id);
}
function buffer(ctx, layer) { const b = ctx.createBuffer(layer.length, layer[0].length, SR); layer.forEach((c, i) => b.copyToChannel(c, i)); return b; }
const gain = (ctx, v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };

function playLayers(ctx, layers, to, from = 0) { return layers.map(l => { const s = ctx.createBufferSource(); s.buffer = buffer(ctx, l); s.loop = true; s.connect(to); s.start(0, from % (l[0].length / SR)); return s; }); }
function tones(ctx, base, hz, to) { // un seno por oído, separados hz
  const m = ctx.createChannelMerger(2); m.connect(to);
  return [-1, 1].map((k, i) => { const o = ctx.createOscillator(); o.frequency.value = base + k * hz / 2; o.connect(m, 0, i); o.start(); return o; });
}

// ---- respiración: guía, acordes y voz son bucles que arrancan juntos en el mismo punto del ciclo, así que no se pueden desajustar
const ROOM = 0.62; // con tantas capas a la vez, cada una deja sitio a las demás
async function breathParts(b) {
  const [guide, music, voice] = await Promise.all([layersOf(b.guide), layersOf(b.music), b.voice === 'no' ? null : voiceParts(b).catch(() => null)]); return { guide: guide[0], music: music[0], voice }; // sin voz, si no se puede cargar
}
/** Las ganancias de la mezcla, desde la salida hacia dentro. `air` es lo que hace que la música y el fondo suban y bajen contigo. */
function wire(ctx, m, { breath, talk }, out) {
  const g = { src: [], slot: {} }, k = breath || talk ? ROOM : 1; g.bell = gain(ctx, 1, out); g.bgPlan = gain(ctx, 0, out); g.tonePlan = gain(ctx, 0, out); g.air = gain(ctx, breath ? 0.8 : 1, g.bgPlan);
  g.one = gain(ctx, curve(m.vol) * k, g.air); g.two = gain(ctx, curve(m.vol2) * k, g.air); g.tone = gain(ctx, curve(m.pulse) * TONE * (breath ? 0.8 : 1), g.tonePlan);
  if (breath) g.guide = gain(ctx, curve(m.gvol) * ROOM, out); if (breath || talk) g.voice = gain(ctx, curve(m.vvol), out); return g;
}
/** Las frases de una meditación que caen entre `from` y `until`. Si una ya había empezado, sigue por donde iba. */
function speak(ctx, g, talk, clips, at, from, until = Infinity) {
  const src = []; for (const [t, i] of talk.cues) { const x = clips[i], skip = Math.max(0, from - t); if (t >= until || skip >= x.length / SR) continue; const s = ctx.createBufferSource(); s.buffer = buffer(ctx, [x]); s.connect(g.voice); s.start(at + Math.max(0, t - from), skip); src.push(s); } return { src };
}
/** Programa lo que suena entre los segundos `from` y `until` de la sesión, empezando en el instante `at` del reloj del audio. */
function breathe(ctx, g, b, parts, total, at, from, until = Infinity, soft = 0) {
  const src = [], into = to => { const n = gain(ctx, soft ? 0 : 1, to); if (soft) { n.gain.setValueAtTime(0, at); n.gain.linearRampToValueAtTime(1, at + soft); } return n; }, outs = { guide: into(g.guide), music: into(g.one), voice: into(g.voice) };
  const loop = (data, end, to) => { const a = Math.max(from, b.lead), z = Math.min(until, end); if (!data || z - a < 0.01) return; const s = ctx.createBufferSource(); s.buffer = buffer(ctx, data); s.loop = true; s.connect(to); s.start(at + a - from, (a - b.lead) % (data[0].length / SR)); if (z < until || until === Infinity) s.stop(at + z - from); src.push(s); };
  loop(parts.guide, b.end, outs.guide); loop(parts.music, total, outs.music); loop(parts.voice?.loop, b.voiceEnd, outs.voice);
  const n = Math.round(b.cycle * SR), swell = new Float32Array(n); for (let i = 0; i < n; i += 64) { const v = 0.2 * moment(b.steps, i / SR).air; swell.fill(v, i, i + 64); } loop([swell], b.end, g.air.gain);
  for (const c of parts.voice?.cues ?? []) if (c.t >= from - 0.02 && c.t < until) { const s = ctx.createBufferSource(); s.buffer = buffer(ctx, c.data); s.connect(outs.voice); s.start(at + Math.max(0, c.t - from)); src.push(s); }
  return { src, outs };
}

export class Engine extends EventTarget {
  mode = 'directo'; state = 'parado'; plan = null; mix = null;
  #el = new Audio(); #bellEl = new Audio(); #ctx; #out; #g; #t0 = 0; #run = 0; #at = 0; #from = 0; #urls = {}; #kind; #rung = 0; #timer; #away;
  constructor() {
    super();
    for (const e of [this.#el, this.#bellEl]) { e.setAttribute('playsinline', ''); e.preload = 'auto'; }
    this.#el.addEventListener('timeupdate', () => this.#tick()); this.#el.addEventListener('ended', () => { if (this.state !== 'suena') return; if (this.#kind === 'voz') this.#swap('on').catch(() => {}); else if (/^p\d/.test(this.#kind)) this.#swap(`p${+this.#kind.slice(1) + 1}`).catch(() => {}); });
    document.addEventListener('visibilitychange', () => document.hidden ? this.#leave() : this.#back());
    try { navigator.audioSession.type = 'playback'; } catch { /* Safari antiguo */ }
    const ms = navigator.mediaSession;
    if (ms) for (const [k, f] of [['play', () => this.resume()], ['pause', () => this.pause()], ['stop', () => this.stop()]]) try { ms.setActionHandler(k, f); } catch { /* acción no admitida */ }
  }
  #set(state) { this.state = state; if (navigator.mediaSession) navigator.mediaSession.playbackState = state === 'suena' ? 'playing' : state === 'pausa' ? 'paused' : 'none'; this.dispatchEvent(new Event('estado')); }
  get elapsed() {
    if (this.state === 'parado' || this.state === 'prepara') return this.#from;
    if (this.mode === 'directo') return Math.max(0, this.#ctx.currentTime - this.#t0);
    return this.#from + (this.state === 'suena' ? (Date.now() - this.#at) / 1000 : 0);
  }
  /** El segundo de la sesión que se está oyendo, para mover el dibujo. En bloque manda el fragmento que suena, no el reloj. */
  get beat() {
    if (this.mode === 'directo') return Math.max(0, this.elapsed - (this.#ctx?.outputLatency || 0));
    return this.#kind === 'voz' ? this.#el.currentTime : this.#kind === 'on' ? this.plan.phases[1].start + this.#el.currentTime : this.elapsed;
  }
  label(title, artist) { try { navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'Dos Ondas', artwork: [{ src: new URL('../iconos/app-512.png', import.meta.url).href, sizes: '512x512', type: 'image/png' }] }); } catch { /* sin pantalla de bloqueo */ } }

  // iOS solo deja sonar tras un toque. Se llama en el toque cuando el sonido va a llegar unos segundos después.
  prime() {
    if (this.state === 'pausa') this.stop(); if (this.state !== 'parado') return;
    if (this.mode === 'directo') { this.#context(); this.#ctx.resume(); if (this.#out.stream) { this.#el.srcObject = this.#out.stream; this.#el.play().catch(() => {}); } }
    else { this.#el.srcObject = null; this.#el.src = this.#silent(); this.#el.loop = true; this.#el.play().catch(() => {}); }
  }
  release() { if (this.state === 'parado') this.#el.pause(); }
  #silent() { return this.#urls.silent ??= URL.createObjectURL(wav({ numberOfChannels: 2, sampleRate: 8000, length: 4000, getChannelData: () => new Float32Array(4000) })); }
  #context() {
    if (this.#ctx) return; this.#ctx = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)({ latencyHint: 'playback' });
    // Sin conexión con el altavoz del contexto: WebKit solo mantiene vivo en segundo plano el audio que sale por un <audio>.
    if (this.#ctx.createMediaStreamDestination) { this.#out = this.#ctx.createMediaStreamDestination(); this.#out.channelCount = 2; } else this.#out = this.#ctx.destination;
  }
  // Debe llamarse desde un toque, o después de prime().
  async start(mix, plan, from = 0) {
    const run = ++this.#run; this.#drop(); this.mix = { ...mix }; this.plan = plan; this.#from = from; this.#rung = from ? plan.bells.filter(t => t <= from).length : 0; this.#set('prepara');
    try {
      if (this.mode === 'directo') await this.#live(run, from); else await this.#block(run);
      if (run !== this.#run) return;
      this.#at = Date.now(); this.#set('suena'); clearInterval(this.#timer); this.#timer = setInterval(() => this.#tick(), 500); this.#tick();
    } catch (e) { if (run === this.#run) { this.#drop(); this.#set('parado'); this.dispatchEvent(new CustomEvent('fallo', { detail: e })); } }
  }
  async #live(run, from) {
    this.#context(); const ctx = this.#ctx, ready = ctx.resume();
    if (this.#out.stream) { this.#el.loop = false; this.#el.srcObject = this.#out.stream; await this.#el.play(); }
    await ready;
    const { breath: br, talk } = this.plan, [a, b, parts, clips] = await Promise.all([layersOf(this.mix.bg), layersOf(this.mix.bg2), br && breathParts(br), talk && talkClips(talk)]); if (run !== this.#run) return;
    const m = this.mix, g = this.#g = wire(ctx, m, this.plan, this.#out);
    this.#fill('one', a, 0); this.#fill('two', b, 0); g.osc = tones(ctx, m.base, m.hz, g.tone); g.src.push(...g.osc);
    this.#schedule(from); if (br) g.live = breathe(ctx, g, br, parts, this.plan.total, this.#t0 + from, from); if (talk) g.live = speak(ctx, g, talk, clips, this.#t0 + from, from);
  }
  // Pone un fondo en su sitio y retira el que hubiera, fundiéndolos. Cada uno lleva su fundido de entrada y el de salida por separado.
  #fill(name, layers, secs) {
    const ctx = this.#ctx, g = this.#g, t = ctx.currentTime + 0.02, old = g.slot[name], out = gain(ctx, 1, g[name]), into = gain(ctx, secs ? 0 : 1, out), wave = f => Float32Array.from({ length: 65 }, (_, i) => f(i / 64 * Math.PI / 2));
    const src = playLayers(ctx, layers, into); g.src.push(...src); g.slot[name] = { out, src }; if (!secs) return; into.gain.setValueCurveAtTime(wave(Math.sin), t, secs);
    if (old) { old.out.gain.setValueCurveAtTime(wave(Math.cos), t, secs); for (const s of old.src) s.stop(t + secs + 0.1); if (old.src[0]) old.src[0].onended = () => old.out.disconnect(); g.src = g.src.filter(s => !old.src.includes(s)); (g.gone ??= []).push(...old.src); }
  }
  async #change(name, id, secs) {
    const run = this.#run, key = name === 'one' ? 'bg' : 'bg2';
    try { const layers = await layersOf(id); if (run === this.#run && this.#g && this.mix[key] === id) this.#fill(name, layers, secs); } catch (e) { if (run === this.#run) this.dispatchEvent(new CustomEvent('fallo', { detail: e })); }
  }
  #schedule(from, soft) { // todo el plan queda escrito en el reloj del audio; no depende de que la página esté despierta
    const ctx = this.#ctx, g = this.#g, now = ctx.currentTime + 0.05, plan = this.plan; this.#t0 = now - from;
    [g.bgPlan, g.tonePlan].forEach((n, i) => {
      const p = n.gain; p.cancelScheduledValues(0); p.setValueAtTime(levelAt(plan, from)[i], now);
      if (from && !soft) { p.setValueAtTime(0, now); p.linearRampToValueAtTime(levelAt(plan, from + 1.5)[i], now + 1.5); }
      for (const [t, ...v] of plan.points) if (t > from + (from && !soft ? 1.5 : 0)) p.linearRampToValueAtTime(v[i], this.#t0 + t);
    });
    g.bells?.forEach(s => { try { s.stop(); } catch { /* ya sonó */ } }); g.bells = [];
    const at = [...plan.bells]; if (plan.every) for (let t = plan.every; t < 6 * 3600; t += plan.every) at.push(t);
    if (at.length) { const b = this.bellBuffer ??= buffer(ctx, makeBell()); for (const t of at) if (t > from || (!from && !t)) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g.bell); s.start(this.#t0 + t + (t ? 0 : 0.1)); g.bells.push(s); } }
  }
  async #talkClip(kind) { const p = this.plan, [start, end] = p.talk.parts[+kind.slice(1)], clips = await talkClips(p.talk); return this.#render(start, end, 0.4, (ctx, g) => speak(ctx, g, p.talk, clips, 0, start, end), start); }
  async #breathClip(kind) { // un trozo de la sesión: la entrada con voz, ciclos enteros que se repiten, o la salida
    const p = this.plan, b = p.breath, parts = await breathParts(b), round = b.cycle * Math.max(1, parts.music ? Math.round(parts.music[0].length / SR / b.cycle) : 1);
    const start = kind === 'voz' ? 0 : kind === 'fin' ? b.end : p.phases[1].start, end = kind === 'voz' ? Math.min(p.phases[0].end, b.end) : kind === 'fin' ? p.total : start + round * Math.max(1, Math.floor(CLIP / round));
    return this.#render(start, end, kind === 'on' ? 0.25 : 0.05, (ctx, g) => breathe(ctx, g, b, parts, p.total, 0, start, end));
  }
  async #render(start, end, edge, add, phase = 0) { // graba un trozo de la sesión con todas sus capas
    const p = this.plan, m = this.mix, [a, two] = await Promise.all([layersOf(m.bg), layersOf(m.bg2)]), secs = end - start;
    const ctx = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(2, Math.round(secs * SR), SR), all = gain(ctx, 0, ctx.destination), g = wire(ctx, m, p, all);
    all.gain.setValueAtTime(0, 0); all.gain.linearRampToValueAtTime(1, edge); all.gain.setValueAtTime(1, secs - edge); all.gain.linearRampToValueAtTime(0, secs);
    [g.bgPlan, g.tonePlan].forEach((n, i) => { n.gain.setValueAtTime(levelAt(p, start)[i], 0); for (const [t, ...v] of p.points) if (t > start && t <= end) n.gain.linearRampToValueAtTime(v[i], t - start); n.gain.linearRampToValueAtTime(levelAt(p, end)[i], secs); });
    playLayers(ctx, a, g.one, phase); playLayers(ctx, two, g.two, phase); tones(ctx, m.base, m.hz, g.tone); add(ctx, g); return URL.createObjectURL(wav(await ctx.startRendering()));
  }
  async #clip(kind) {
    if (this.plan.breath) return this.#breathClip(kind); const m = this.mix, down = Math.min(60, Math.max(...this.plan.points.slice(-2).map((p, i, a) => a[1][0] - a[0][0])) || 6), [a, b] = await Promise.all([layersOf(m.bg), layersOf(m.bg2)]), song = m.bg?.startsWith(PREFIX) && a[0]?.[0].length / SR; // con una pieza, el fragmento dura lo que ella y así no se corta a medias
    const secs = kind === 'fin' ? down : song || CLIP, rate = song ? SR : 44100;
    const ctx = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(2, Math.round(secs * rate), rate), all = gain(ctx, 0, ctx.destination), p = all.gain;
    p.setValueAtTime(0, 0); p.linearRampToValueAtTime(1, kind === 'fin' ? 0.3 : 1.2); if (kind !== 'fin') p.setValueAtTime(1, secs - 1.2); p.linearRampToValueAtTime(0, secs);
    const bg = gain(ctx, kind === 'off' ? 0.45 : 1, all);
    playLayers(ctx, a, gain(ctx, curve(m.vol), bg)); playLayers(ctx, b, gain(ctx, curve(m.vol2), bg)); if (kind !== 'off') tones(ctx, m.base, m.hz, gain(ctx, curve(m.pulse) * TONE, all));
    return URL.createObjectURL(wav(await ctx.startRendering()));
  }
  #want(t) { const p = this.plan; if (p.talk) return `p${Math.max(0, p.talk.parts.findLastIndex(([a]) => a <= t))}`; if (p.total !== Infinity && t >= p.total - this.#down()) return 'fin'; return phaseAt(p, t).kind; }
  #down() { const p = this.plan.points; return Math.min(60, p.at(-1)[0] - p.at(-2)[0]); }
  async #block(run) {
    this.#el.srcObject = null; this.#el.src = this.#silent(); this.#el.loop = true; const go = [this.#el.play()];
    if (this.plan.bells.length) { this.#bellEl.src = this.#urls.bell ??= (() => { const [l, r] = makeBell(); return URL.createObjectURL(wav({ numberOfChannels: 2, sampleRate: SR, length: l.length, getChannelData: c => c ? r : l })); })(); this.#bellEl.muted = true; go.push(this.#bellEl.play().then(() => { this.#bellEl.pause(); this.#bellEl.currentTime = 0; this.#bellEl.muted = false; })); }
    await Promise.all(go); this.#kind = null; if (this.plan.talk) { const k = this.#want(this.#from), i = +k.slice(1); await this.#ahead(i); await this.#ahead(i + 1); if (run !== this.#run) return; await this.#swap(k); this.#el.currentTime = this.#from - this.plan.talk.parts[i][0]; return; }
    for (const k of new Set([...this.plan.phases.map(p => p.kind), ...(this.plan.total === Infinity ? [] : ['fin'])])) { const u = await this.#clip(k); if (run !== this.#run) { URL.revokeObjectURL(u); return; } this.#urls[k] = u; }
    await this.#swap(this.#want(this.#from)); if (this.plan.breath && this.#kind !== 'fin') this.#el.currentTime = this.#kind === 'voz' ? this.#from : (this.#from - this.plan.phases[1].start) % this.#el.duration; // retoma la respiración en el mismo punto
  }
  #ahead(i) { // en una meditación los trozos no se repiten: se tiene listo el siguiente y se suelta el que ya pasó
    const run = this.#run, k = `p${i}`, id = `${run}:${i}`, old = `p${i - 3}`; if (this.#urls[old]) { URL.revokeObjectURL(this.#urls[old]); delete this.#urls[old]; }
    if (this.#making?.id === id) return this.#making.done; if (!this.plan.talk.parts[i] || this.#urls[k]) return Promise.resolve();
    const done = this.#talkClip(k).then(u => { if (run === this.#run) this.#urls[k] = u; else URL.revokeObjectURL(u); }).finally(() => { if (this.#making?.id === id) this.#making = null; }); this.#making = { id, done }; return done;
  }
  #making;
  async #swap(kind) {
    if (kind === this.#kind || !this.#urls[kind]) return; const n = /^p\d/.test(kind) ? +kind.slice(1) : -1, late = this.#kind && n >= 0 ? this.elapsed - this.plan.talk.parts[n][0] : 0; if (n >= 0 && this.#kind && n < +this.#kind.slice(1)) return;
    this.#kind = kind; this.#el.loop = n < 0 && kind !== 'fin' && kind !== 'voz'; this.#el.src = this.#urls[kind]; await this.#el.play(); if (late > 1.5) this.#el.currentTime = late; if (n >= 0) this.#ahead(n + 1).catch(() => {});
  }
  #tick() {
    if (this.state !== 'suena') return; const t = this.elapsed, p = this.plan;
    if (this.mode === 'bloque') {
      const at = p.every ? 1 + Math.floor(t / p.every) : p.bells.filter(b => b <= t).length;
      if (at > this.#rung) { this.#rung = at; if (p.bells.length) { this.#bellEl.currentTime = 0; this.#bellEl.play().catch(() => {}); } }
      if (t < p.total) this.#swap(this.#want(t)).catch(() => {});
    }
    if (t >= p.total + (p.bells.at(-1) >= p.total ? 9 : 0.3)) { this.stop(); this.dispatchEvent(new Event('final')); return; }
    this.dispatchEvent(new Event('tic'));
  }
  replan(plan) { // cambia la duración sin cortar el sonido; el tiempo vuelve a cero
    if (this.state !== 'suena') return; this.plan = plan;
    if (this.mode === 'directo') { this.#schedule(0.001); this.#t0 = this.#ctx.currentTime; } else this.start(this.mix, plan);
    this.#tick();
  }
  async rebreathe(plan) { // cambia la guía, la voz o la duración en marcha, sin perder el punto del ciclo
    if (this.state !== 'suena') return; if (this.mode !== 'directo') return this.start(this.mix, plan, this.elapsed); this.plan = plan; const run = this.#run, parts = await breathParts(plan.breath); if (run !== this.#run || plan !== this.plan || !this.#g) return;
    const ctx = this.#ctx, g = this.#g, old = g.live, from = this.elapsed + 0.05, t = ctx.currentTime; for (const n of Object.values(old.outs)) { n.gain.cancelScheduledValues(0); n.gain.setValueAtTime(1, t); n.gain.linearRampToValueAtTime(0, t + 0.3); } g.air.gain.value = 0.8;
    for (const s of old.src) { try { s.stop(t + 0.35); } catch { /* ya acabó */ } } (g.gone ??= []).push(...old.src); this.#schedule(from, true); g.live = breathe(ctx, g, plan.breath, parts, plan.total, this.#t0 + from, from, Infinity, 0.3); this.#tick();
  }
  update(mix, secs = 1.5) { // mandos: en directo al momento; en bloque hay que volver a grabar
    const old = this.mix; this.mix = { ...mix }; if (!this.#g || this.mode !== 'directo') { if (this.mode === 'bloque' && this.state === 'suena') { clearTimeout(this.redo); this.redo = setTimeout(() => this.state === 'suena' && this.start(this.mix, this.plan, this.elapsed), 600); } return; }
    if (old.bg !== mix.bg) this.#change('one', mix.bg, secs); if (old.bg2 !== mix.bg2) this.#change('two', mix.bg2, secs);
    const t = this.#ctx.currentTime, to = (p, v) => p.setTargetAtTime(v, t, 0.06), g = this.#g;
    const br = this.plan.breath, k = br || this.plan.talk ? ROOM : 1; if (br) to(g.guide.gain, curve(mix.gvol) * ROOM); if (g.voice) to(g.voice.gain, curve(mix.vvol));
    to(g.one.gain, curve(mix.vol) * k); to(g.two.gain, curve(mix.vol2) * k); to(g.tone.gain, curve(mix.pulse) * TONE * (br ? 0.8 : 1)); g.osc.forEach((o, i) => to(o.frequency, mix.base + (i ? 1 : -1) * mix.hz / 2));
  }
  refresh(secs = 3) { // la pieza que suena ha cambiado por dentro (se ha borrado la que se alternaba con ella)
    if (this.state !== 'suena') return; if (this.mode === 'directo') this.#change('one', this.mix.bg, secs); else this.start(this.mix, this.plan, this.elapsed);
  }
  async pause() { if (this.state !== 'suena') return; this.#from = this.elapsed; this.#set('pausa'); this.#el.pause(); this.#bellEl.pause(); if (this.mode === 'directo') await this.#ctx.suspend(); }
  async resume() {
    if (this.state !== 'pausa') return;
    try { const p = this.mode === 'directo' ? this.#ctx.resume() : null; await this.#el.play(); await p; this.#at = Date.now(); this.#set('suena'); } catch (e) { this.dispatchEvent(new CustomEvent('fallo', { detail: e })); }
  }
  stop() { this.#run++; this.#from = 0; this.#drop(); this.#set('parado'); }
  #drop() {
    clearInterval(this.#timer); clearTimeout(this.redo); this.#el.pause(); this.#bellEl.pause();
    if (this.#g) { for (const s of [...this.#g.src, ...(this.#g.live?.src ?? []), ...(this.#g.gone ?? []), ...(this.#g.bells ?? [])]) { try { s.stop(); } catch { /* no empezó */ } s.disconnect(); } for (const k of ['bell', 'bgPlan', 'tonePlan', 'guide', 'voice']) this.#g[k]?.disconnect(); this.#g = null; }
    for (const k in this.#urls) if (k !== 'silent' && k !== 'bell') { URL.revokeObjectURL(this.#urls[k]); delete this.#urls[k]; }
  }
  // Prueba de auriculares: un tono en un solo oído.
  async ear(side) {
    this.#ear ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(); const c = this.#ear; await c.resume();
    const o = c.createOscillator(), g = c.createGain(), m = c.createChannelMerger(2), t = c.currentTime; o.frequency.value = side ? 392 : 294;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05); g.gain.setValueAtTime(0.12, t + 0.8); g.gain.linearRampToValueAtTime(0, t + 1.1); o.connect(g).connect(m, 0, side); m.connect(c.destination); o.start(t); o.stop(t + 1.2); o.onended = () => c.suspend();
  }
  #ear;
  // Al volver a la app se compara el reloj del audio con el de verdad: si no coinciden, iOS lo cortó.
  #leave() { this.#away = this.state === 'suena' && this.mode === 'directo' ? { wall: Date.now(), t: this.#ctx.currentTime } : null; }
  #back() {
    const a = this.#away; this.#away = null; if (!a || this.state !== 'suena' || this.mode !== 'directo') { this.#tick(); return; }
    const gone = (Date.now() - a.wall) / 1000, heard = this.#ctx.currentTime - a.t;
    if (gone > 6 && (heard < gone * 0.85 || this.#el.paused)) { const at = this.elapsed; this.mode = 'bloque'; this.stop(); this.#from = at; this.dispatchEvent(new CustomEvent('cortado', { detail: at })); }
    else { if (this.#ctx.state !== 'running') this.#ctx.resume(); this.#tick(); }
  }
}
