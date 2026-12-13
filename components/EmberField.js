'use client';
import { useEffect, useRef } from 'react';

// Background: drifting embers and smoke that bend around the cursor.
export default function EmberField() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current; const g = c.getContext('2d');
    let w, h, dpr, raf;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    const N = window.innerWidth < 760 ? 70 : 150;
    const P = [];
    const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr; c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px'; };
    resize();
    for (let i = 0; i < N; i++) P.push({ x: Math.random() * w, y: Math.random() * h, v: 0.2 + Math.random() * 0.8, r: (0.6 + Math.random() * 1.8) * dpr, hue: Math.random() < 0.18 ? 'g' : Math.random() < 0.2 ? 'r' : 'a', ph: Math.random() * 6.28, vx: 0, vy: 0 });
    const move = (e) => { mouse.tx = e.clientX * dpr; mouse.ty = e.clientY * dpr; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('resize', resize);
    const col = { a: '242,184,75', g: '53,224,138', r: '255,77,94' };
    let t = 0;
    const frame = () => {
      t += 0.016;
      mouse.x += (mouse.tx - mouse.x) * 0.08; mouse.y += (mouse.ty - mouse.y) * 0.08;
      g.clearRect(0, 0, w, h);
      // cursor glow
      if (mouse.x > -999) {
        const rg = g.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 260 * dpr);
        rg.addColorStop(0, 'rgba(242,184,75,0.07)'); rg.addColorStop(1, 'rgba(242,184,75,0)');
        g.fillStyle = rg; g.fillRect(0, 0, w, h);
      }
      g.globalCompositeOperation = 'lighter';
      for (const p of P) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy, R = 170 * dpr;
        if (d2 < R * R) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 1.6; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
        p.vx *= 0.92; p.vy *= 0.92;
        p.x += p.vx + Math.sin(t * 0.8 + p.ph) * 0.25 * dpr; p.y += p.vy - p.v * dpr;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        const a = 0.35 + 0.45 * Math.abs(Math.sin(t * 2 + p.ph));
        g.beginPath(); g.fillStyle = `rgba(${col[p.hue]},${a})`; g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', vis);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return <canvas ref={ref} className="embers" aria-hidden="true" />;
}
