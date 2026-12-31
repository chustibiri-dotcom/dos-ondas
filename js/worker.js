import { build } from './guide.js';
onmessage = ({ data: id }) => {
  try { const layers = build(id); postMessage({ id, layers }, layers.flat().map(c => c.buffer)); }
  catch (e) { postMessage({ id, error: String(e) }); }
};
