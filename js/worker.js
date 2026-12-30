import { make } from './synth.js';
onmessage = ({ data: id }) => {
  try { const layers = make(id); postMessage({ id, layers }, layers.flat().map(c => c.buffer)); }
  catch (e) { postMessage({ id, error: String(e) }); }
};
