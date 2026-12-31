// Las piezas creadas, guardadas en el dispositivo (IndexedDB). El audio va aparte de la ficha, para no cargarlo entero al abrir la app,
// y se guarda tal como llega: el bucle se cierra al ponerla.
import { SR } from './synth.js';
import { closeLoop } from './loop.js';
import { tidyVoice } from './talk.js';
export const PREFIX = 'pieza:'; const memory = new Map(); let base, last;
const open = () => base ??= new Promise((ok, no) => { const r = indexedDB.open('dosondas', 1); r.onupgradeneeded = () => { r.result.createObjectStore('piezas', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('ocupada')); });
const run = async (mode, f) => { const t = (await open()).transaction(['piezas', 'audio'], mode), r = f(t.objectStore('piezas'), t.objectStore('audio')); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const card = ({ bytes: _, ...piece }) => piece;
/** Las fichas, de la más nueva a la más antigua. */
export async function listPieces() { let kept = []; try { kept = (await run('readonly', s => s.getAll())).filter(p => p.kind !== 'voz'); } catch { /* almacenamiento cerrado */ } return [...kept, ...[...memory.values()].map(card)].sort((a, b) => b.created - a.created); }
/** Devuelve true si ha quedado guardada; si no, dura hasta cerrar la app. */
export async function savePiece(piece) { last = null; memory.set(piece.id, piece); try { await run('readwrite', (s, audio) => { s.put(card(piece)); audio.put(piece.bytes, piece.id); }); navigator.storage?.persist?.().catch(() => {}); memory.delete(piece.id); return true; } catch { return false; } }
export const readAudio = async id => memory.get(id)?.bytes ?? await run('readonly', (_, audio) => audio.get(id));
export async function removePiece(id) { last = null; memory.delete(id); try { await run('readwrite', (s, audio) => { s.delete(id); audio.delete(id); }); } catch { /* solo estaba en memoria */ } }
/** Con cuál se alterna una pieza: la siguiente de las que nacieron de la misma petición. Solo una, por memoria. */
export function partner(piece, all) { const kin = all.filter(p => p.plan.group === piece.plan.group).sort((a, b) => a.created - b.created), at = kin.findIndex(p => p.id === piece.id); return kin.length > 1 ? kin[(at + 1) % kin.length] : null; }
async function decode(bytes) { const c = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(2, SR, SR), b = await new Promise((ok, no) => { const p = c.decodeAudioData(bytes.slice(0), ok, no); p?.then?.(ok, no); }); return Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)); }
/** Las capas de una pieza, listas para el motor. Solo se recuerda la última: ocupan mucha memoria. */
export async function pieceLayers(id) {
  if (last?.id === id) return last.layers; const all = await listPieces(), piece = all.find(p => p.id === id); if (!piece) throw new Error('la pieza ya no está');
  const mate = partner(piece, all), sound = [await decode(await readAudio(id))]; if (mate) try { sound.push(await decode(await readAudio(mate.id))); } catch { /* suena sola */ }
  last = { id, layers: [closeLoop(sound, SR)] }; return last.layers;
}

// ---- meditaciones: la ficha se guarda con las demás y cada frase grabada, por su texto. Así cambiar una frase solo cuesta esa frase.
const cards = new Map(), clips = new Map(); let lastTalk;
export async function listTalks() { let kept = []; try { kept = (await run('readonly', s => s.getAll())).filter(p => p.kind === 'voz'); } catch { /* almacenamiento cerrado */ } return [...kept, ...cards.values()].sort((a, b) => b.created - a.created); }
/** Las dos devuelven true si ha quedado guardado; si no, dura hasta cerrar la app. */
export async function saveTalk(card) { try { await run('readwrite', s => { s.put(card); }); navigator.storage?.persist?.().catch(() => {}); cards.delete(card.id); return true; } catch { cards.set(card.id, card); return false; } }
export async function saveClip(key, bytes) { try { await run('readwrite', (_, audio) => { audio.put(bytes, key); }); return true; } catch { clips.set(key, bytes); return false; } }
export const readClip = async key => clips.get(key) ?? await run('readonly', (_, audio) => audio.get(key));
export async function clipKeys() { let kept = []; try { kept = (await run('readonly', (_, audio) => audio.getAllKeys())).filter(k => String(k).startsWith('voz:')); } catch { /* almacenamiento cerrado */ } return new Set([...kept, ...clips.keys()]); }
export async function dropClips(keys) { if (!keys.length) return; for (const k of keys) clips.delete(k); try { await run('readwrite', (_, audio) => { for (const k of keys) audio.delete(k); }); } catch { /* solo estaban en memoria */ } }
export async function removeTalk(id) { cards.delete(id); if (lastTalk?.id === id) lastTalk = null; try { await run('readwrite', s => { s.delete(id); }); } catch { /* solo estaba en memoria */ } }
/** Las frases de una meditación, abiertas e igualadas. Solo se recuerda la última. */
export async function talkClips({ id, keys }) {
  const same = keys.join(); if (lastTalk?.id === id && lastTalk.same === same) return lastTalk.list; const list = []; lastTalk = null;
  for (const k of keys) { const bytes = await readClip(k); if (!bytes) throw new Error('falta una frase'); const c = await decode(bytes); list.push(tidyVoice(c[0], SR)); } lastTalk = { id, same, list }; return list;
}
