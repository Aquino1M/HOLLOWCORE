(function () {
  'use strict';

  // Animated 2.5D start-screen background (parallax, rain, rising mist, abyss embers & neon pulse)
  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let lastT = 0;
  let targetMx = 0;
  let targetMy = 0;
  let mx = 0;
  let my = 0;

  const drops = [];
  const embers = [];
  const mists = [];

  function initParticles(w, h) {
    drops.length = 0;
    embers.length = 0;
    mists.length = 0;
    for (let i = 0; i < 85; i++) {
      drops.push({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 14 + Math.random() * 28,
        spd: 520 + Math.random() * 440,
        a: 0.08 + Math.random() * 0.18
      });
    }
    for (let i = 0; i < 36; i++) {
      embers.push({
        x: w * (0.28 + Math.random() * 0.72),
        y: Math.random() * h,
        r: 1 + Math.random() * 2.2,
        vx: -12 + Math.random() * 24,
        vy: -(18 + Math.random() * 38),
        ph: Math.random() * Math.PI * 2,
        warm: Math.random() < 0.28
      });
    }
    for (let i = 0; i < 6; i++) {
      mists.push({
        x: w * (0.3 + Math.random() * 0.65),
        y: h * (0.45 + Math.random() * 0.5),
        rx: 180 + Math.random() * 240,
        ry: 70 + Math.random() * 90,
        vx: 8 + Math.random() * 14,
        a: 0.045 + Math.random() * 0.055,
        ph: Math.random() * Math.PI * 2
      });
    }
  }

  function ensureCanvas(titleEl) {
    if (canvas && titleEl.contains(canvas)) return canvas;
    canvas = document.createElement('canvas');
    canvas.id = 'hc-title-bg-fx';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
    const shade = titleEl.querySelector('.shade');
    if (shade) titleEl.insertBefore(canvas, shade);
    else titleEl.prepend(canvas);
    ctx = canvas.getContext('2d');
    resize();
    return canvas;
  }

  function resize() {
    if (!canvas) return;
    const w = Math.max(320, window.innerWidth || 1280);
    const h = Math.max(240, window.innerHeight || 720);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      initParticles(w, h);
    }
  }

  function frame(now) {
    const titleEl = document.querySelector('#title');
    if (!titleEl || !titleEl.classList.contains('on')) {
      rafId = 0;
      return;
    }
    ensureCanvas(titleEl);
    resize();
    const dt = Math.min(0.05, Math.max(0.001, (now - (lastT || now)) / 1000));
    lastT = now;

    mx += (targetMx - mx) * Math.min(1, dt * 4.5);
    my += (targetMy - my) * Math.min(1, dt * 4.5);

    const t = now * 0.001;
    const breathX = Math.sin(t * 0.35) * 6;
    const breathY = Math.cos(t * 0.27) * 4;
    const art = titleEl.querySelector('.art');
    if (art) {
      art.style.transform = `translate3d(${(mx * -14 + breathX).toFixed(2)}px, ${(my * -9 + breathY).toFixed(2)}px, 0) scale(1.055)`;
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle pulsing neon glow over the chasm & VibeJam poster zone
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
    const abyssGrad = ctx.createRadialGradient(w * 0.52, h * 0.72, 10, w * 0.52, h * 0.72, w * 0.36);
    abyssGrad.addColorStop(0, `rgba(134, 255, 190, ${(0.07 + pulse * 0.05).toFixed(3)})`);
    abyssGrad.addColorStop(1, 'rgba(134, 255, 190, 0)');
    ctx.fillStyle = abyssGrad;
    ctx.fillRect(0, 0, w, h);

    const vjGlow = ctx.createRadialGradient(w * 0.87, h * 0.28, 6, w * 0.87, h * 0.28, w * 0.18);
    vjGlow.addColorStop(0, `rgba(168, 92, 255, ${(0.08 + pulse * 0.06).toFixed(3)})`);
    vjGlow.addColorStop(1, 'rgba(168, 92, 255, 0)');
    ctx.fillStyle = vjGlow;
    ctx.fillRect(0, 0, w, h);

    // Drifting mist layers
    for (const m of mists) {
      m.x += m.vx * dt;
      if (m.x - m.rx > w) m.x = -m.rx;
      const alpha = m.a * (0.75 + 0.25 * Math.sin(t * 0.7 + m.ph));
      const g = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.rx);
      g.addColorStop(0, `rgba(120, 235, 195, ${alpha.toFixed(3)})`);
      g.addColorStop(1, 'rgba(120, 235, 195, 0)');
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(1, m.ry / m.rx);
      ctx.translate(-m.x, -m.y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Diagonal cyberpunk rain streaks
    ctx.lineWidth = 1;
    for (const d of drops) {
      d.x -= d.spd * 0.14 * dt;
      d.y += d.spd * dt;
      if (d.y - d.len > h || d.x < -20) {
        d.x = Math.random() * (w + 80);
        d.y = -d.len - Math.random() * 60;
      }
      ctx.strokeStyle = `rgba(175, 245, 220, ${d.a})`;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.14, d.y + d.len);
      ctx.stroke();
    }

    // Rising abyss embers / sparks
    for (const e of embers) {
      e.x += (e.vx + Math.sin(t * 1.8 + e.ph) * 10) * dt;
      e.y += e.vy * dt;
      if (e.y < -10) {
        e.x = w * (0.28 + Math.random() * 0.72);
        e.y = h + 10;
      }
      const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1 + e.ph));
      ctx.fillStyle = e.warm
        ? `rgba(255, 184, 92, ${a.toFixed(2)})`
        : `rgba(134, 255, 190, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = requestAnimationFrame(frame);
  }

  function checkLoop() {
    const titleEl = document.querySelector('#title');
    if (titleEl && titleEl.classList.contains('on')) {
      if (!rafId) {
        lastT = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  window.addEventListener('pointermove', (e) => {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    targetMx = (e.clientX / w - 0.5) * 2;
    targetMy = (e.clientY / h - 0.5) * 2;
  }, { passive: true });

  window.addEventListener('resize', resize, { passive: true });

  window.addEventListener('DOMContentLoaded', () => {
    const mo = new MutationObserver(checkLoop);
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    checkLoop();
  });
})();
