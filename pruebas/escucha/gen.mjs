import fs from 'node:fs';
const API = 'https://api.venice.ai/api/v1', H = { 'content-type': 'application/json', authorization: 'Bearer dummy' };
const prompt = 'Original ambient instrumental, no vocals. Sparse felt piano, single soft notes, over slow bowed double bass and a faint warm pad. 52 bpm, D minor, warm dusty 1930s rural southern night, quiet and humane, gentle room ambience. No percussion, no catchy melody, no build-up, no sudden changes, flat dynamics, same even texture from start to end, background for reading.';
const jobs = [{ model: 'ace-step-15', duration_seconds: 180 }, { model: 'lyria-3-pro' }, { model: 'stable-audio-25', duration_seconds: 180 }];
const post = (p, b) => fetch(API + p, { method: 'POST', headers: H, body: JSON.stringify(b) });
console.log('prompt', prompt.length);
await Promise.all(jobs.map(async j => {
  const file = `gen/${j.model}.job.json`; if (fs.existsSync(file)) { console.log('ya encargado', j.model); return; }
  const quote = (await (await post('/audio/quote', j)).json()).quote; if (!(quote <= 0.2)) { console.log('precio inesperado', j.model, quote); return; }
  const t0 = Date.now(), r = await post('/audio/queue', { ...j, prompt }), q = await r.json(); fs.writeFileSync(file, JSON.stringify({ ...j, prompt, quote, t0, ...q })); console.log(j.model, r.status, quote, JSON.stringify(q).slice(0, 300));
}));
