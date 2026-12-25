(function () {
  'use strict';

  // Ultra-lightweight menu/loading atmosphere (NO second WebGL context, NO document.body subtree observer).
  // Shuts down completely (0 RAF, 0 listeners, 1x1 canvas) the instant gameplay starts for 100% in-game FPS.
  const XMAS_MODE = Date.now() <= Date.parse('2026-12-30T23:59:59-03:00');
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
  let cachedArt = null;
  let cachedTitleEl = null;
  let cachedLoadEl = null;
  let glowSpriteWarm = null;
  let glowSpriteCool = null;
  let dimSprite = null;
  let mistSprite = null;
  const lightSprites = new Map();

  function makeRadSprite(size, stops) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const gr = g.createRadialGradient(r, r, r * 0.04, r, r, r);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function ensureSprites() {
    if (glowSpriteWarm) return;
    glowSpriteWarm = makeRadSprite(128, [
      [0, 'rgba(255,195,110,1)'],
      [0.45, 'rgba(255,85,95,0.45)'],
      [1, 'rgba(255,85,95,0)']
    ]);
    glowSpriteCool = makeRadSprite(128, [
      [0, 'rgba(170,125,255,1)'],
      [0.45, 'rgba(115,235,210,0.45)'],
      [1, 'rgba(115,235,210,0)']
    ]);
    dimSprite = makeRadSprite(128, [
      [0, 'rgba(2,5,9,1)'],
      [0.65, 'rgba(2,5,9,0.55)'],
      [1, 'rgba(2,5,9,0)']
    ]);
    mistSprite = makeRadSprite(128, [
      [0, XMAS_MODE ? 'rgba(185,230,255,1)' : 'rgba(120,235,195,1)'],
      [1, 'rgba(120,235,195,0)']
    ]);
  }

  function getLightSprite(col) {
    let s = lightSprites.get(col);
    if (!s) {
      s = makeRadSprite(32, [[0, col], [1, 'rgba(0,0,0,0)']]);
      lightSprites.set(col, s);
    }
    return s;
  }

  const drops = [];
  const embers = [];
  const mists = [];
  const xmasLights = [];

  function initParticles(w, h) {
    drops.length = 0;
    embers.length = 0;
    mists.length = 0;
    xmasLights.length = 0;
    if (XMAS_MODE) {
      // Gentle swaying snowflakes
      for (let i = 0; i < 42; i++) {
        drops.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.1 + Math.random() * 2.2,
          spd: 22 + Math.random() * 38,
          ph: Math.random() * Math.PI * 2,
          a: 0.35 + Math.random() * 0.55
        });
      }
      // Subtle twinkling Christmas string lights along top edge
      const cols = ['#ff4d5e', '#3df28a', '#ffd24d', '#ff7b4a', '#7fe6ff'];
      const count = 14;
      for (let i = 0; i < count; i++) {
        xmasLights.push({
          x: (i + 0.5) * (w / count),
          y: 6 + Math.sin(i * 0.9) * 5,
          col: cols[i % cols.length],
          ph: i * 0.7
        });
      }
    } else {
      for (let i = 0; i < 22; i++) {
        drops.push({
          x: Math.random() * w,
          y: Math.random() * h,
          len: 12 + Math.random() * 18,
          spd: 420 + Math.random() * 280,
          a: 0.07 + Math.random() * 0.12
        });
      }
    }
    for (let i = 0; i < 10; i++) {
      embers.push({
        x: w * (0.28 + Math.random() * 0.72),
        y: Math.random() * h,
        r: 1 + Math.random() * 1.5,
        vx: -8 + Math.random() * 16,
        vy: -(16 + Math.random() * 26),
        ph: Math.random() * Math.PI * 2,
        warm: XMAS_MODE ? Math.random() < 0.65 : Math.random() < 0.28
      });
    }
    for (let i = 0; i < 2; i++) {
      mists.push({
        x: w * (0.3 + Math.random() * 0.65),
        y: h * (0.55 + Math.random() * 0.4),
        rx: 140 + Math.random() * 140,
        ry: 55 + Math.random() * 60,
        vx: 8 + Math.random() * 10,
        a: 0.04 + Math.random() * 0.035,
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
    const w = Math.max(320, Math.round((window.innerWidth || 1280) * 0.45));
    const h = Math.max(180, Math.round((window.innerHeight || 720) * 0.45));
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
      if (fxCanvas.width > 1) {
        fxCanvas.width = 1;
        fxCanvas.height = 1;
      }
    }
  }

  function getActiveMenuHost() {
    if (document.hidden) return null;
    if (!cachedLoadEl) cachedLoadEl = document.getElementById('loading');
    if (cachedLoadEl?.classList.contains('on')) return { el: cachedLoadEl, id: 'loading' };
    if (!cachedTitleEl) cachedTitleEl = document.getElementById('title');
    if (cachedTitleEl?.classList.contains('on')) return { el: cachedTitleEl, id: 'title' };
    return null;
  }

  function frame(now) {
    const active = getActiveMenuHost();
    if (!active) {
      stopCompletely();
      return;
    }
    rafId = requestAnimationFrame(frame);

    // Cap menu FX to ~20fps so weak PCs stay cool & smooth
    if (now - lastDraw < 48) return;
    const dt = Math.min(0.08, Math.max(0.001, (now - (lastT || now)) / 1000));
    lastT = now;
    lastDraw = now;

    mx += (targetMx - mx) * Math.min(1, dt * 4.5);
    my += (targetMy - my) * Math.min(1, dt * 4.5);

    const t = now * 0.001;
    const breathX = Math.sin(t * 0.38) * 4;
    const breathY = Math.cos(t * 0.29) * 2.8;

    if (active.id === 'title') {
      if (!cachedArt || !active.el.contains(cachedArt)) {
        cachedArt = active.el.querySelector('.art');
        if (cachedArt) {
          cachedArt.style.opacity = '1';
          cachedArt.style.animation = 'none';
        }
      }
      if (cachedArt) {
        cachedArt.style.transform = `translate3d(${(mx * -8 + breathX).toFixed(1)}px, ${(my * -5 + breathY).toFixed(1)}px, 0) scale(1.04)`;
      }
    }

    ensureFxCanvas(active.el);
    ensureSprites();
    const w = fxCanvas.width;
    const h = fxCanvas.height;
    fxCtx.clearRect(0, 0, w, h);

    // Smooth failing-battery neon lamp flicker over the VibeJam wall poster
    const cyc = t % 4.6;
    let flicker = 1.0;
    if (cyc > 0.35 && cyc < 0.43) flicker = 0.08;
    else if (cyc > 0.48 && cyc < 0.55) flicker = 0.96;
    else if (cyc > 0.58 && cyc < 0.74) flicker = 0.04;
    else if (cyc > 1.85 && cyc < 1.92) flicker = 0.16;
    else if (cyc > 2.65 && cyc < 2.71) flicker = 0.08;
    else if (cyc > 2.75 && cyc < 2.85) flicker = 1.12;
    else if (cyc > 2.88 && cyc < 3.16) flicker = 0.05;
    else flicker = 0.72 + 0.14 * Math.sin(t * 17.0) * Math.sin(t * 6.7);

    const cx = w * 0.885;
    const cy = h * 0.29;
    const rad = Math.max(w * 0.16, h * 0.28);
    if (flicker < 0.45) {
      fxCtx.globalAlpha = Math.min(1, (0.45 - flicker) * 0.75);
      fxCtx.drawImage(dimSprite, cx - rad, cy - rad, rad * 2, rad * 2);
    } else {
      const r2 = rad * 1.1;
      fxCtx.globalAlpha = Math.min(1, 0.18 * flicker);
      fxCtx.drawImage(XMAS_MODE ? glowSpriteWarm : glowSpriteCool, cx - r2, cy - r2, r2 * 2, r2 * 2);
    }

    // Soft drifting mist (pre-rendered sprite)
    for (const m of mists) {
      m.x += m.vx * dt;
      if (m.x - m.rx > w) m.x = -m.rx;
      fxCtx.globalAlpha = m.a;
      fxCtx.drawImage(mistSprite, m.x - m.rx, m.y - m.rx, m.rx * 2, m.rx * 2);
    }
    fxCtx.globalAlpha = 1;

    if (XMAS_MODE) {
      // Twinkling top Christmas garland lights (pre-rendered sprites)
      for (const l of xmasLights) {
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + l.ph));
        fxCtx.globalAlpha = pulse * 0.65;
        fxCtx.drawImage(getLightSprite(l.col), l.x - 14, l.y - 14, 28, 28);
      }
      fxCtx.globalAlpha = 0.9;
      fxCtx.fillStyle = '#fffdf7';
      fxCtx.beginPath();
      for (const l of xmasLights) {
        fxCtx.moveTo(l.x + 1.5, l.y);
        fxCtx.arc(l.x, l.y, 1.5, 0, Math.PI * 2);
      }
      fxCtx.fill();
      fxCtx.globalAlpha = 1;

      // Falling swaying snowflakes
      fxCtx.fillStyle = '#f2f9ff';
      for (const s of drops) {
        s.x += (Math.sin(t * 0.9 + s.ph) * 14 - 4) * dt;
        s.y += s.spd * dt;
        if (s.y > h + 6) {
          s.y = -6;
          s.x = Math.random() * w;
        }
        if (s.x < -6) s.x = w + 4;
        else if (s.x > w + 6) s.x = -4;
        fxCtx.globalAlpha = s.a;
        fxCtx.beginPath();
        fxCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        fxCtx.fill();
      }
      fxCtx.globalAlpha = 1;
    } else {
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
    }

    // Rising embers / festive golden sparkles
    for (const e of embers) {
      e.x += (e.vx + Math.sin(t * 1.8 + e.ph) * 8) * dt;
      e.y += e.vy * dt;
      if (e.y < -8) {
        e.x = w * (0.28 + Math.random() * 0.72);
        e.y = h + 8;
      }
      fxCtx.fillStyle = e.warm ? 'rgba(255, 210, 92, 0.65)' : (XMAS_MODE ? 'rgba(255, 92, 106, 0.55)' : 'rgba(134, 255, 190, 0.52)');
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
    if (XMAS_MODE) {
      const ld = document.getElementById('loading');
      if (ld) {
        ld.style.background = "linear-gradient(180deg,rgba(2,8,9,.08) 0%,rgba(2,8,9,.16) 66%,rgba(2,8,9,.82) 100%),url('./assets/ui/loading_christmas_2026.jpg') center/cover no-repeat";
      }
    }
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

  document.addEventListener('visibilitychange', checkLoop);
  window.addEventListener('DOMContentLoaded', attachScreenObservers);
})();
