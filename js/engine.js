// Motor de sonido. Dos maneras de sonar:
//  - "directo": la mezcla se hace al vuelo y sale por un <audio>; los mandos responden al instante.
//  - "bloque": la mezcla se graba en un fragmento de tres minutos que se repite. Es la forma más
//    segura de que iOS siga sonando con la pantalla bloqueada; se activa sola si el directo se corta.
import { SR, make, bell as makeBell } from './synth.js';
import { levelAt, phaseAt } from './timing.js';
import { wav } from './wav.js';
import { PREFIX, pieceLayers } from './pieces.js';

const CLIP = 180, TONE = 0.14, cache = new Map(), curve = v => v * v;
let worker, waiting = new Map();
function layersOf(id) {
  if (id === 'nada' || !id) return Promise.resolve([]);
  if (id.startsWith(PREFIX)) return pieceLayers(id.slice(PREFIX.length));
  if (!cache.has(id)) {
    cache.set(id, new Promise((ok, no) => {
      const here = () => setTimeout(() => { try { ok(make(id)); } catch (e) { no(e); } }, 30);
      try {
        if (!worker) { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data: d }) => { const w = waiting.get(d.id); waiting.delete(d.id); d.error ? w?.here() : w?.ok(d.layers); }; worker.onerror = () => { worker = null; for (const w of waiting.values()) w.here(); waiting.clear(); }; }
        waiting.set(id, { ok, here }); worker.postMessage(id);
      } catch { here(); }
    }).catch(e => { cache.delete(id); throw e; }));
    if (cache.size > 5) cache.delete(cache.keys().next().value);
  }
  return cache.get(id);
}
function buffer(ctx, layer) { const b = ctx.createBuffer(2, layer[0].length, SR); layer.forEach((c, i) => b.copyToChannel(c, i)); return b; }
const gain = (ctx, v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };

function playLayers(ctx, layers, to) { return layers.map(l => { const s = ctx.createBufferSource(); s.buffer = buffer(ctx, l); s.loop = true; s.connect(to); s.start(); return s; }); }
function tones(ctx, base, hz, to) { // un seno por oído, separados hz
  const m = ctx.createChannelMerger(2); m.connect(to);
  return [-1, 1].map((k, i) => { const o = ctx.createOscillator(); o.frequency.value = base + k * hz / 2; o.connect(m, 0, i); o.start(); return o; });
}

export class Engine extends EventTarget {
  mode = 'directo'; state = 'parado'; plan = null; mix = null;
  #el = new Audio(); #bellEl = new Audio(); #ctx; #out; #g; #t0 = 0; #run = 0; #at = 0; #from = 0; #urls = {}; #kind; #rung = 0; #timer; #away;
  constructor() {
    super();
    for (const e of [this.#el, this.#bellEl]) { e.setAttribute('playsinline', ''); e.preload = 'auto'; }
    this.#el.addEventListener('timeupdate', () => this.#tick());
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
    const [a, b] = await Promise.all([layersOf(this.mix.bg), layersOf(this.mix.bg2)]); if (run !== this.#run) return;
    const m = this.mix, g = this.#g = { src: [], slot: {} };
    g.bell = gain(ctx, 1, this.#out); g.bgPlan = gain(ctx, 0, this.#out); g.tonePlan = gain(ctx, 0, this.#out);
    g.one = gain(ctx, curve(m.vol), g.bgPlan); g.two = gain(ctx, curve(m.vol2), g.bgPlan); g.tone = gain(ctx, curve(m.pulse) * TONE, g.tonePlan);
    this.#fill('one', a, 0); this.#fill('two', b, 0); g.osc = tones(ctx, m.base, m.hz, g.tone); g.src.push(...g.osc);
    this.#schedule(from);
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
  #schedule(from) { // todo el plan queda escrito en el reloj del audio; no depende de que la página esté despierta
    const ctx = this.#ctx, g = this.#g, now = ctx.currentTime + 0.05, plan = this.plan; this.#t0 = now - from;
    [g.bgPlan, g.tonePlan].forEach((n, i) => {
      const p = n.gain; p.cancelScheduledValues(0); p.setValueAtTime(levelAt(plan, from)[i], now);
      if (from) { p.setValueAtTime(0, now); p.linearRampToValueAtTime(levelAt(plan, from + 1.5)[i], now + 1.5); }
      for (const [t, ...v] of plan.points) if (t > from + (from ? 1.5 : 0)) p.linearRampToValueAtTime(v[i], this.#t0 + t);
    });
    g.bells?.forEach(s => { try { s.stop(); } catch { /* ya sonó */ } }); g.bells = [];
    const at = [...plan.bells]; if (plan.every) for (let t = plan.every; t < 6 * 3600; t += plan.every) at.push(t);
    if (at.length) { const b = this.bellBuffer ??= buffer(ctx, makeBell()); for (const t of at) if (t > from || (!from && !t)) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g.bell); s.start(this.#t0 + t + (t ? 0 : 0.1)); g.bells.push(s); } }
  }
  async #clip(kind) {
    const m = this.mix, down = Math.min(60, Math.max(...this.plan.points.slice(-2).map((p, i, a) => a[1][0] - a[0][0])) || 6), [a, b] = await Promise.all([layersOf(m.bg), layersOf(m.bg2)]), song = m.bg?.startsWith(PREFIX) && a[0]?.[0].length / SR; // con una pieza, el fragmento dura lo que ella y así no se corta a medias
    const secs = kind === 'fin' ? down : song || CLIP, rate = song ? SR : 44100;
    const ctx = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(2, Math.round(secs * rate), rate), all = gain(ctx, 0, ctx.destination), p = all.gain;
    p.setValueAtTime(0, 0); p.linearRampToValueAtTime(1, kind === 'fin' ? 0.3 : 1.2); if (kind !== 'fin') p.setValueAtTime(1, secs - 1.2); p.linearRampToValueAtTime(0, secs);
    const bg = gain(ctx, kind === 'off' ? 0.45 : 1, all);
    playLayers(ctx, a, gain(ctx, curve(m.vol), bg)); playLayers(ctx, b, gain(ctx, curve(m.vol2), bg)); if (kind !== 'off') tones(ctx, m.base, m.hz, gain(ctx, curve(m.pulse) * TONE, all));
    return URL.createObjectURL(wav(await ctx.startRendering()));
  }
  #want(t) { const p = this.plan; if (p.total !== Infinity && t >= p.total - this.#down()) return 'fin'; return phaseAt(p, t).kind; }
  #down() { const p = this.plan.points; return Math.min(60, p.at(-1)[0] - p.at(-2)[0]); }
  async #block(run) {
    this.#el.srcObject = null; this.#el.src = this.#silent(); this.#el.loop = true; const go = [this.#el.play()];
    if (this.plan.bells.length) { this.#bellEl.src = this.#urls.bell ??= (() => { const [l, r] = makeBell(); return URL.createObjectURL(wav({ numberOfChannels: 2, sampleRate: SR, length: l.length, getChannelData: c => c ? r : l })); })(); this.#bellEl.muted = true; go.push(this.#bellEl.play().then(() => { this.#bellEl.pause(); this.#bellEl.currentTime = 0; this.#bellEl.muted = false; })); }
    await Promise.all(go); this.#kind = null;
    for (const k of new Set([...this.plan.phases.map(p => p.kind), ...(this.plan.total === Infinity ? [] : ['fin'])])) { const u = await this.#clip(k); if (run !== this.#run) { URL.revokeObjectURL(u); return; } this.#urls[k] = u; }
    await this.#swap(this.#want(this.#from));
  }
  async #swap(kind) { if (kind === this.#kind || !this.#urls[kind]) return; this.#kind = kind; this.#el.loop = kind !== 'fin'; this.#el.src = this.#urls[kind]; await this.#el.play(); }
  #tick() {
    if (this.state !== 'suena') return; const t = this.elapsed, p = this.plan;
    if (this.mode === 'bloque') {
      const at = p.every ? 1 + Math.floor(t / p.every) : p.bells.filter(b => b <= t).length;
      if (at > this.#rung) { this.#rung = at; if (p.bells.length) { this.#bellEl.currentTime = 0; this.#bellEl.play().catch(() => {}); } }
      if (t < p.total) this.#swap(this.#want(t)).catch(() => {});
    }
    if (t >= p.total + (p.bells.length ? 9 : 0.3)) { this.stop(); this.dispatchEvent(new Event('final')); return; }
    this.dispatchEvent(new Event('tic'));
  }
  replan(plan) { // cambia la duración sin cortar el sonido; el tiempo vuelve a cero
    if (this.state !== 'suena') return; this.plan = plan;
    if (this.mode === 'directo') { this.#schedule(0.001); this.#t0 = this.#ctx.currentTime; } else this.start(this.mix, plan);
    this.#tick();
  }
  update(mix, secs = 1.5) { // mandos: en directo al momento; en bloque hay que volver a grabar
    const old = this.mix; this.mix = { ...mix }; if (!this.#g || this.mode !== 'directo') { if (this.mode === 'bloque' && this.state === 'suena') { clearTimeout(this.redo); this.redo = setTimeout(() => this.state === 'suena' && this.start(this.mix, this.plan, this.elapsed), 600); } return; }
    if (old.bg !== mix.bg) this.#change('one', mix.bg, secs); if (old.bg2 !== mix.bg2) this.#change('two', mix.bg2, secs);
    const t = this.#ctx.currentTime, to = (p, v) => p.setTargetAtTime(v, t, 0.06), g = this.#g;
    to(g.one.gain, curve(mix.vol)); to(g.two.gain, curve(mix.vol2)); to(g.tone.gain, curve(mix.pulse) * TONE); g.osc.forEach((o, i) => to(o.frequency, mix.base + (i ? 1 : -1) * mix.hz / 2));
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
    if (this.#g) { for (const s of [...this.#g.src, ...(this.#g.gone ?? []), ...(this.#g.bells ?? [])]) { try { s.stop(); } catch { /* no empezó */ } s.disconnect(); } for (const k of ['bell', 'bgPlan', 'tonePlan']) this.#g[k].disconnect(); this.#g = null; }
    for (const k of ['on', 'off', 'fin']) if (this.#urls[k]) { URL.revokeObjectURL(this.#urls[k]); delete this.#urls[k]; }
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
