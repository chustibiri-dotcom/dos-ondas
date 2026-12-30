import fs from 'node:fs';
const API = 'https://api.venice.ai/api/v1', H = { 'content-type': 'application/json', authorization: 'Bearer dummy' }, stop = Date.now() + 14 * 60e3;
await Promise.all(fs.readdirSync('gen').filter(f => f.endsWith('.job.json')).map(async f => {
  const j = JSON.parse(fs.readFileSync('gen/' + f)); if (!j.queue_id || j.file) return; let last = '';
  while (Date.now() < stop) {
    try {
      const r = await fetch(API + '/audio/retrieve', { method: 'POST', headers: H, body: JSON.stringify({ model: j.model, queue_id: j.queue_id }) }), mime = r.headers.get('content-type') ?? '';
      if (r.ok && !mime.includes('json')) { const b = Buffer.from(await r.arrayBuffer()), ext = mime.includes('mpeg') || mime.includes('mp3') ? 'mp3' : mime.includes('flac') ? 'flac' : 'wav'; j.file = `gen/${j.model}.${ext}`; j.seconds = Math.round((Date.now() - j.t0) / 1000); fs.writeFileSync(j.file, b); fs.writeFileSync('gen/' + f, JSON.stringify(j)); console.log('listo', j.model, j.seconds, 's', mime, b.length); return; }
      const s = JSON.stringify(await r.json()); if (r.status >= 400 || /fail|error/i.test(s)) { if (s !== last) console.log(j.model, r.status, s.slice(0, 300)); last = s; if (![429, 500, 502, 503, 504].includes(r.status)) return; }
    } catch (e) { console.log(j.model, 'red', e.message); }
    await new Promise(r => setTimeout(r, 4000));
  }
  console.log('sigue pendiente', j.model);
}));
