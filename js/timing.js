// Convierte la duración elegida en un plan: qué volumen toca en cada momento y cuándo suena la campana.
// Todo en segundos y sin relojes, para poder programarlo por adelantado en el motor de audio.
export function buildPlan({ timer, fade, bells, every = 0 }) {
  const up = 4, blocks = timer.match(/^(\d+)x(\d+)\/(\d+)$/);
  if (timer === '0') return { total: Infinity, phases: [{ kind: 'on', start: 0, end: Infinity }], points: [[0, 0, 0], [up, 1, 1]], bells: bells ? [0] : [], every: every * 60 };
  const phases = [];
  if (blocks) {
    const [, n, on, off] = blocks.map(Number); let t = 0;
    for (let i = 0; i < n; i++) { phases.push({ kind: 'on', start: t, end: t += on * 60, n: i + 1, of: n }); if (i < n - 1) phases.push({ kind: 'off', start: t, end: t += off * 60, n: i + 1, of: n }); }
  } else phases.push({ kind: 'on', start: 0, end: timer * 60 });
  const total = phases.at(-1).end, down = Math.min(fade, total / 4), points = [[0, 0, 0], [up, 1, 1]], ring = bells ? [0] : [];
  for (const p of phases.slice(1)) { const was = p.kind === 'off' ? [1, 1] : [0.45, 0], now = p.kind === 'off' ? [0.45, 0] : [1, 1]; points.push([p.start, ...was], [p.start + up, ...now]); ring.push(p.start); }
  points.push([total - down, 1, 1], [total, 0, 0]);
  if (bells && every && !blocks) for (let t = every * 60; t < total - 30; t += every * 60) ring.push(t);
  if (bells) ring.push(total);
  return { total, phases, points, bells: ring, every: 0 };
}
export function levelAt(plan, t) { // [fondo, pulso]
  const p = plan.points; if (t <= p[0][0]) return p[0].slice(1); if (t >= p.at(-1)[0]) return p.at(-1).slice(1);
  let i = 1; while (p[i][0] < t) i++;
  const k = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1); return [1, 2].map(j => p[i - 1][j] + (p[i][j] - p[i - 1][j]) * k);
}
export const phaseAt = (plan, t) => plan.phases.find(p => t < p.end) ?? plan.phases.at(-1);
export function clock(s) {
  s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
}
