(function () {
  'use strict';

  // Ultra-lightweight menu/loading atmosphere (NO second WebGL context, NO document.body subtree observer).
  // Shuts down completely (0 RAF, 0 listeners, 1x1 canvas) the instant gameplay starts for 100% in-game FPS.
  let fxCanvas = null;
  let fxCtx = null;
  let rafId = 0;
  let lastT = 0;
  let lastDraw = 0;
  let pointerBound = false;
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
    for (let i = 0; i < 38; i++) {
      drops.push({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 14 + Math.random() * 22,
        spd: 520 + Math.random() * 380,
        a: 0.08 + Math.random() * 0.14
      });
    }
    for (let i = 0; i < 18; i++) {
      embers.push({
        x: w * (0.28 + Math.random() * 0.72),
        y: Math.random() * h,
        r: 1 + Math.random() * 1.8,
        vx: -10 + Math.random() * 20,
        vy: -(18 + Math.random() * 32),
        ph: Math.random() * Math.PI * 2,
        warm: Math.random() < 0.28
      });
    }
    for (let i = 0; i < 3; i++) {
      mists.push({
        x: w * (0.3 + Math.random() * 0.65),
        y: h * (0.5 + Math.random() * 0.45),
        rx: 180 + Math.random() * 180,
        ry: 65 + Math.random() * 75,
        vx: 9 + Math.random() * 12,
        a: 0.045 + Math.random() * 0.04,
        ph: Math.random() * Math.PI * 2
      });
    }
  }

  function onPointerMove(e) {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    targetMx = (e.clientX / w - 0.5) * 2;
    targetMy = (e.clientY / h - 0.5) * 2;
  }

  function setPointerActive(on) {
    if (on && !pointerBound) {
      pointerBound = true;
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    } else if (!on && pointerBound) {
      pointerBound = false;
      window.removeEventListener('pointermove', onPointerMove);
    }
  }

  function ensureFxCanvas(hostEl) {
    if (!fxCanvas) {
      fxCanvas = document.createElement('canvas');
      fxCanvas.id = 'hc-title-bg-fx';
      fxCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
      fxCtx = fxCanvas.getContext('2d', { alpha: true });
    }
    if (!hostEl.contains(fxCanvas)) {
      const shade = hostEl.querySelector('.shade');
      if (shade) hostEl.insertBefore(fxCanvas, shade);
      else hostEl.prepend(fxCanvas);
    }
    fxCanvas.style.display = 'block';
    const w = Math.max(320, Math.round((window.innerWidth || 1280) * 0.65));
    const h = Math.max(180, Math.round((window.innerHeight || 720) * 0.65));
    if (fxCanvas.width !== w || fxCanvas.height !== h) {
      fxCanvas.width = w;
      fxCanvas.height = h;
      initParticles(w, h);
    }
    return fxCanvas;
  }

  function stopCompletely() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    setPointerActive(false);
    if (fxCanvas) {
      fxCanvas.style.display = 'none';
      // Release backing buffer memory while in-game
      if (fxCanvas.width > 1) {
        fxCanvas.width = 1;
        fxCanvas.height = 1;
      }
    }
  }

  function getActiveMenuHost() {
    const loadEl = document.querySelector('#loading.on');
    if (loadEl) return { el: loadEl, id: 'loading' };
    const titleEl = document.querySelector('#title.on');
    if (titleEl) return { el: titleEl, id: 'title' };
    return null;
  }

  function frame(now) {
    const active = getActiveMenuHost();
    if (!active) {
      stopCompletely();
      return;
    }
    rafId = requestAnimationFrame(frame);

    // Cap menu FX to ~30fps so GPU/CPU stays super cool & light
    if (now - lastDraw < 32) return;
    const dt = Math.min(0.06, Math.max(0.001, (now - (lastT || now)) / 1000));
    lastT = now;
    lastDraw = now;

    mx += (targetMx - mx) * Math.min(1, dt * 4.5);
    my += (targetMy - my) * Math.min(1, dt * 4.5);

    const t = now * 0.001;
    const breathX = Math.sin(t * 0.38) * 5;
    const breathY = Math.cos(t * 0.29) * 3.5;

    if (active.id === 'title') {
      const art = active.el.querySelector('.art');
      if (art) {
        art.style.opacity = '1';
        art.style.transform = `translate3d(${(mx * -10 + breathX).toFixed(1)}px, ${(my * -7 + breathY).toFixed(1)}px, 0) scale(1.045)`;
      }
    }

    ensureFxCanvas(active.el);
    const w = fxCanvas.width;
    const h = fxCanvas.height;
    fxCtx.clearRect(0, 0, w, h);

    // Dying-battery neon flicker over the framed VibeJam wall poster
    const cyc = t % 4.2;
    let flicker = 1.0;
    if (cyc > 0.35 && cyc < 0.43) flicker = 0.14;
    else if (cyc > 0.48 && cyc < 0.54) flicker = 0.95;
    else if (cyc > 0.57 && cyc < 0.72) flicker = 0.08;
    else if (cyc > 1.85 && cyc < 1.92) flicker = 0.22;
    else if (cyc > 2.65 && cyc < 2.71) flicker = 0.12;
    else if (cyc > 2.75 && cyc < 2.83) flicker = 1.15;
    else if (cyc > 2.87 && cyc < 3.12) flicker = 0.10;
    else flicker = 0.65 + 0.16 * Math.sin(t * 19.0) * Math.sin(t * 7.3);

    const px = w * 0.80, py = h * 0.06, pw = w * 0.175, ph = h * 0.52;
    if (flicker < 0.5) {
      fxCtx.fillStyle = `rgba(3, 6, 10, ${((1 - flicker) * 0.62).toFixed(2)})`;
      fxCtx.fillRect(px, py, pw, ph);
    } else {
      const pg = fxCtx.createRadialGradient(w * 0.89, h * 0.30, 4, w * 0.89, h * 0.30, w * 0.16);
      pg.addColorStop(0, `rgba(175, 110, 255, ${(0.14 * flicker).toFixed(3)})`);
      pg.addColorStop(1, 'rgba(175, 110, 255, 0)');
      fxCtx.fillStyle = pg;
      fxCtx.fillRect(0, 0, w, h);
    }

    // Soft drifting mist
    for (const m of mists) {
      m.x += m.vx * dt;
      if (m.x - m.rx > w) m.x = -m.rx;
      const g = fxCtx.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.rx);
      g.addColorStop(0, `rgba(120, 235, 195, ${m.a.toFixed(3)})`);
      g.addColorStop(1, 'rgba(120, 235, 195, 0)');
      fxCtx.fillStyle = g;
      fxCtx.beginPath();
      fxCtx.arc(m.x, m.y, m.rx, 0, Math.PI * 2);
      fxCtx.fill();
    }

    // Diagonal rain
    fxCtx.lineWidth = 1;
    fxCtx.strokeStyle = 'rgba(175, 245, 220, 0.16)';
    fxCtx.beginPath();
    for (const d of drops) {
      d.x -= d.spd * 0.14 * dt;
      d.y += d.spd * dt;
      if (d.y - d.len > h || d.x < -16) {
        d.x = Math.random() * (w + 60);
        d.y = -d.len - Math.random() * 40;
      }
      fxCtx.moveTo(d.x, d.y);
      fxCtx.lineTo(d.x - d.len * 0.14, d.y + d.len);
    }
    fxCtx.stroke();

    // Rising embers
    for (const e of embers) {
      e.x += (e.vx + Math.sin(t * 1.8 + e.ph) * 8) * dt;
      e.y += e.vy * dt;
      if (e.y < -8) {
        e.x = w * (0.28 + Math.random() * 0.72);
        e.y = h + 8;
      }
      fxCtx.fillStyle = e.warm ? 'rgba(255, 184, 92, 0.55)' : 'rgba(134, 255, 190, 0.52)';
      fxCtx.beginPath();
      fxCtx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      fxCtx.fill();
    }
  }

  function checkLoop() {
    if (getActiveMenuHost()) {
      setPointerActive(true);
      if (!rafId) {
        lastT = performance.now();
        lastDraw = 0;
        rafId = requestAnimationFrame(frame);
      }
    } else {
      stopCompletely();
    }
  }

  function attachScreenObservers() {
    const targets = ['#title', '#loading'].map((s) => document.querySelector(s)).filter(Boolean);
    if (targets.length < 2) {
      setTimeout(attachScreenObservers, 250);
      return;
    }
    const mo = new MutationObserver(checkLoop);
    for (const el of targets) {
      mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    checkLoop();
  }

  window.addEventListener('DOMContentLoaded', attachScreenObservers);
})();
