// El dibujo: dos focos, uno por oído, con anillos de separación algo distinta. Donde se cruzan aparece el pulso.
export function rings(canvas) {
  const c = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)'); let on = false, air = null, shift = 0, last = 0, hz = 6, w = 0, h = 0, raf = 0;
  function draw() {
    const s = getComputedStyle(canvas), step = Math.max(13, w / 34), wide = [step, step * (1 + 0.02 + hz * 0.0022)], y = h * 0.5, gap = Math.min(w * 0.24, 190);
    const a = air?.(); if (a) shift = a.air * 2.4; const shake = a?.hum ? Math.sin(performance.now() / 21) * step * 0.1 : 0;
    c.clearRect(0, 0, w, h); c.strokeStyle = s.color; c.lineWidth = step * 0.42;
    [w / 2 - gap, w / 2 + gap].forEach((x, i) => { c.globalAlpha = a?.side ? (a.side > 0) === !!i ? 1 : 0.18 : i ? 0.55 : 0.8; const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)); for (let r = shift % 1 * wide[i] + (i ? shake : -shake); r < far + step; r += wide[i]) { if (r < 1) continue; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } });
    c.globalAlpha = 1;
  }
  function frame(t) { raf = 0; if (!on || document.hidden || still.matches) return; if (t - last > 33) { if (!air) shift += Math.min(0.1, (t - last) / 1000) * 0.22; last = t; draw(); } raf = requestAnimationFrame(frame); }
  const go = () => { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const seen = new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); draw(); });
  seen.observe(canvas); document.addEventListener('visibilitychange', go);
  return { /** Al respirar, los anillos se abren y se cierran con el aire en vez de avanzar solos. */ breathe(f) { air = f; }, set(playing, pulse) { on = playing; hz = pulse; draw(); go(); } };
}
