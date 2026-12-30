export function wav(b) { // AudioBuffer → WAV estéreo de 16 bits
  const n = b.length, v = new DataView(new ArrayBuffer(44 + n * 4)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
  const out = new Int16Array(v.buffer, 44), l = b.getChannelData(0), r = b.getChannelData(1), k = x => Math.max(-1, Math.min(1, x)) * 32767;
  for (let i = 0; i < n; i++) { out[i * 2] = k(l[i]); out[i * 2 + 1] = k(r[i]); }
  return new Blob([v.buffer], { type: 'audio/wav' });
}
