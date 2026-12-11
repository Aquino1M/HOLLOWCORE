(function () {
  'use strict';

  // Lightweight Potemkin-style 3D WebGL depth-relief + dynamic normal lighting + 2.5D atmosphere
  // Runs ONLY when #title, #won, or #dead is visible; cancels immediately in-game for 0 FPS impact.
  let glCanvas = null;
  let gl = null;
  let glProgram = null;
  let glUniforms = null;
  let glReady = false;
  let glLoadReady = false;

  let fxCanvas = null;
  let fxCtx = null;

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
    for (let i = 0; i < 72; i++) {
      drops.push({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 14 + Math.random() * 26,
        spd: 520 + Math.random() * 420,
        a: 0.07 + Math.random() * 0.16
      });
    }
    for (let i = 0; i < 32; i++) {
      embers.push({
        x: w * (0.28 + Math.random() * 0.72),
        y: Math.random() * h,
        r: 1 + Math.random() * 2.1,
        vx: -12 + Math.random() * 24,
        vy: -(18 + Math.random() * 36),
        ph: Math.random() * Math.PI * 2,
        warm: Math.random() < 0.28
      });
    }
    for (let i = 0; i < 5; i++) {
      mists.push({
        x: w * (0.3 + Math.random() * 0.65),
        y: h * (0.45 + Math.random() * 0.5),
        rx: 180 + Math.random() * 220,
        ry: 70 + Math.random() * 85,
        vx: 8 + Math.random() * 14,
        a: 0.04 + Math.random() * 0.05,
        ph: Math.random() * Math.PI * 2
      });
    }
  }

  function compileShader(context, type, src) {
    const sh = context.createShader(type);
    context.shaderSource(sh, src);
    context.compileShader(sh);
    if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
      context.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function loadTexture(context, url, unit, onLoaded) {
    const tex = context.createTexture();
    context.activeTexture(context.TEXTURE0 + unit);
    context.bindTexture(context.TEXTURE_2D, tex);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
    context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, 1, 1, 0, context.RGBA, context.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    const img = new Image();
    img.onload = () => {
      context.activeTexture(context.TEXTURE0 + unit);
      context.bindTexture(context.TEXTURE_2D, tex);
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, img);
      onLoaded?.(img);
    };
    img.src = url;
    return tex;
  }

  function initWebGL() {
    if (glCanvas) return;
    glCanvas = document.createElement('canvas');
    glCanvas.id = 'hc-title-3d';
    glCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9;display:none;';
    document.body.appendChild(glCanvas);

    gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;

    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        vUv.y = 1.0 - vUv.y;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uColor;
      uniform sampler2D uDepth;
      uniform vec2 uOffset;
      uniform vec2 uRes;
      uniform vec2 uImgAspect;
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uLeftMin;

      vec2 coverUv(vec2 uv) {
        float screenAsp = uRes.x / max(1.0, uRes.y);
        float imgAsp = uImgAspect.x / max(1.0, uImgAspect.y);
        vec2 scale = screenAsp > imgAsp ? vec2(1.0, imgAsp / screenAsp) : vec2(screenAsp / imgAsp, 1.0);
        return (uv - 0.5) * scale * 0.94 + 0.5;
      }

      void main() {
        vec2 pan = uOffset * 0.45;
        vec2 baseUv = coverUv(vUv) - pan;

        // Soft 5-tap depth average prevents staircase tearing/ghosting on sharp silhouettes
        vec2 dStep = vec2(6.0 / 960.0, 6.0 / 540.0);
        float dSmooth = (
          texture2D(uDepth, baseUv).r * 2.0 +
          texture2D(uDepth, baseUv + vec2(dStep.x, 0.0)).r +
          texture2D(uDepth, baseUv - vec2(dStep.x, 0.0)).r +
          texture2D(uDepth, baseUv + vec2(0.0, dStep.y)).r +
          texture2D(uDepth, baseUv - vec2(0.0, dStep.y)).r
        ) / 6.0;

        // Subtle, tear-free single-step depth parallax
        vec2 uv = clamp(baseUv - uOffset * 0.32 * (dSmooth - 0.45), 0.002, 0.998);

        vec3 col = texture2D(uColor, uv).rgb;
        float dC = texture2D(uDepth, uv).r;
        vec2 texel = vec2(2.0 / 960.0, 2.0 / 540.0);
        float dR = texture2D(uDepth, uv + vec2(texel.x, 0.0)).r;
        float dL = texture2D(uDepth, uv - vec2(texel.x, 0.0)).r;
        float dU = texture2D(uDepth, uv - vec2(0.0, texel.y)).r;
        float dD = texture2D(uDepth, uv + vec2(0.0, texel.y)).r;

        // Reconstruct 3D surface normal from metric depth map
        vec3 nrm = normalize(vec3((dL - dR) * 2.0, (dU - dD) * 2.0, 0.14));

        // Dynamic cursor-following key light + pulsing VibeJam/abyss rim light
        vec3 lightPos = vec3(0.55 + uOffset.x * 16.0, 0.42 + uOffset.y * 16.0, 0.55);
        vec3 fragPos = vec3(uv, dC * 0.35);
        vec3 lDir = normalize(lightPos - fragPos);
        float diff = max(dot(nrm, lDir), 0.0);
        float dist = length(lightPos.xy - uv);
        float atten = smoothstep(0.95, 0.08, dist);

        // Rim highlight on foreground edges (Rin + railing + poster)
        float rim = pow(1.0 - max(nrm.z, 0.0), 1.6) * smoothstep(0.35, 0.95, dC);
        float pulse = 0.5 + 0.5 * sin(uTime * 1.45);
        vec3 dynLight = uTint * (diff * atten * 0.28 + rim * (0.14 + 0.08 * pulse));

        // Left-side subtle dark gradient for crisp menu readability (bright on #loading)
        float leftShade = smoothstep(0.0, 0.52, vUv.x);
        col = col * mix(uLeftMin, 0.96, leftShade) + dynLight;

        // Failing / dying-battery neon flicker on the framed VibeJam wall poster
        float pMaskX = smoothstep(0.79, 0.825, uv.x) * (1.0 - smoothstep(0.965, 0.99, uv.x));
        float pMaskY = smoothstep(0.03, 0.075, uv.y) * (1.0 - smoothstep(0.56, 0.62, uv.y));
        float pMask = pMaskX * pMaskY;

        float cyc = mod(uTime, 4.2);
        float flicker = 1.0;
        if (cyc > 0.35 && cyc < 0.43) flicker = 0.14;
        else if (cyc > 0.48 && cyc < 0.54) flicker = 0.95;
        else if (cyc > 0.57 && cyc < 0.72) flicker = 0.08;
        else if (cyc > 1.85 && cyc < 1.92) flicker = 0.22;
        else if (cyc > 2.65 && cyc < 2.71) flicker = 0.12;
        else if (cyc > 2.75 && cyc < 2.83) flicker = 1.18;
        else if (cyc > 2.87 && cyc < 3.12) flicker = 0.10;
        else flicker = 0.62 + 0.18 * sin(uTime * 19.0) * sin(uTime * 7.3);

        // Apply dimming/brightening inside the poster + soft neon spill around it
        float spill = smoothstep(0.32, 0.0, length((uv - vec2(0.89, 0.31)) * vec2(1.4, 0.9)));
        col = mix(col, col * (0.28 + 0.92 * flicker) + vec3(0.10, 0.06, 0.18) * flicker, pMask);
        col += vec3(0.05, 0.03, 0.11) * spill * flicker * (1.0 - pMask * 0.5);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return;
    glProgram = gl.createProgram();
    gl.attachShader(glProgram, vs);
    gl.attachShader(glProgram, fs);
    gl.linkProgram(glProgram);
    if (!gl.getProgramParameter(glProgram, gl.LINK_STATUS)) return;

    gl.useProgram(glProgram);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(glProgram, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    glUniforms = {
      uColor: gl.getUniformLocation(glProgram, 'uColor'),
      uDepth: gl.getUniformLocation(glProgram, 'uDepth'),
      uOffset: gl.getUniformLocation(glProgram, 'uOffset'),
      uRes: gl.getUniformLocation(glProgram, 'uRes'),
      uImgAspect: gl.getUniformLocation(glProgram, 'uImgAspect'),
      uTime: gl.getUniformLocation(glProgram, 'uTime'),
      uTint: gl.getUniformLocation(glProgram, 'uTint'),
      uLeftMin: gl.getUniformLocation(glProgram, 'uLeftMin')
    };
    gl.uniform1i(glUniforms.uColor, 0);
    gl.uniform1i(glUniforms.uDepth, 1);

    let loadedCount = 0;
    const onTex = () => {
      loadedCount++;
      if (loadedCount >= 2) glReady = true;
    };
    loadTexture(gl, './assets/ui/title_season1.webp', 0, onTex);
    loadTexture(gl, './assets/ui/title_season1_depth.webp', 1, onTex);
    loadTexture(gl, './assets/ui/loading_splash.webp', 2, () => { glLoadReady = true; });
  }

  function ensureFxCanvas(hostEl) {
    if (fxCanvas && hostEl.contains(fxCanvas)) return fxCanvas;
    fxCanvas = document.createElement('canvas');
    fxCanvas.id = 'hc-title-bg-fx';
    fxCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
    const shade = hostEl.querySelector('.shade');
    if (shade) hostEl.insertBefore(fxCanvas, shade);
    else hostEl.prepend(fxCanvas);
    fxCtx = fxCanvas.getContext('2d');
    resize();
    return fxCanvas;
  }

  function resize() {
    const w = Math.max(320, window.innerWidth || 1280);
    const h = Math.max(240, window.innerHeight || 720);
    if (glCanvas && (glCanvas.width !== w || glCanvas.height !== h)) {
      glCanvas.width = w;
      glCanvas.height = h;
      if (gl) gl.viewport(0, 0, w, h);
    }
    if (fxCanvas && (fxCanvas.width !== w || fxCanvas.height !== h)) {
      fxCanvas.width = w;
      fxCanvas.height = h;
      initParticles(w, h);
    }
  }

  function getActiveBackdropScreen() {
    const loadEl = document.querySelector('#loading.on');
    if (loadEl) return { el: loadEl, id: 'loading', tint: [0.55, 1.0, 0.78], leftMin: 0.88 };
    const titleEl = document.querySelector('#title.on');
    if (titleEl) return { el: titleEl, id: 'title', tint: [0.52, 1.0, 0.75], leftMin: 0.28 };
    const wonEl = document.querySelector('#won.on');
    if (wonEl) return { el: wonEl, id: 'won', tint: [0.45, 1.0, 0.72], leftMin: 0.32 };
    const deadEl = document.querySelector('#dead.on');
    if (deadEl) return { el: deadEl, id: 'dead', tint: [1.0, 0.32, 0.42], leftMin: 0.32 };
    return null;
  }

  function frame(now) {
    const active = getActiveBackdropScreen();
    if (!active) {
      if (glCanvas) glCanvas.style.display = 'none';
      rafId = 0;
      return;
    }

    initWebGL();
    resize();

    const dt = Math.min(0.05, Math.max(0.001, (now - (lastT || now)) / 1000));
    lastT = now;

    mx += (targetMx - mx) * Math.min(1, dt * 4.5);
    my += (targetMy - my) * Math.min(1, dt * 4.5);

    const t = now * 0.001;
    const breathX = Math.sin(t * 0.38) * 0.008;
    const breathY = Math.cos(t * 0.29) * 0.006;

    // Render 3D WebGL depth-relief backdrop when textures are ready
    const useLoadTex = active.id === 'loading' && glLoadReady;
    if (gl && glReady && glUniforms && (active.id !== 'loading' || glLoadReady)) {
      glCanvas.style.display = 'block';
      glCanvas.style.zIndex = '9';
      const bg = active.el;
      if (active.id === 'title') {
        bg.style.background = 'transparent';
        const art = bg.querySelector('.art');
        if (art) art.style.opacity = '0';
      } else if (active.id === 'loading') {
        bg.style.background = 'linear-gradient(180deg, rgba(2,8,9,0.06) 0%, rgba(2,8,9,0.14) 68%, rgba(2,8,9,0.78) 100%)';
      } else {
        bg.style.background = 'radial-gradient(at 50% 45%, rgba(6,22,22,0.55), rgba(2,8,9,0.9))';
      }
      gl.useProgram(glProgram);
      gl.uniform1i(glUniforms.uColor, useLoadTex ? 2 : 0);
      gl.uniform2f(glUniforms.uOffset, mx * 0.012 + breathX * 0.5, my * 0.008 + breathY * 0.5);
      gl.uniform2f(glUniforms.uRes, glCanvas.width, glCanvas.height);
      gl.uniform2f(glUniforms.uImgAspect, 16.0, 9.0);
      gl.uniform1f(glUniforms.uTime, t);
      gl.uniform3f(glUniforms.uTint, active.tint[0], active.tint[1], active.tint[2]);
      gl.uniform1f(glUniforms.uLeftMin, active.leftMin ?? 0.28);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (active.id === 'title') {
      const art = active.el.querySelector('.art');
      if (art) {
        art.style.opacity = '1';
        art.style.transform = `translate3d(${(mx * -14 + breathX * 600).toFixed(2)}px, ${(my * -9 + breathY * 500).toFixed(2)}px, 0) scale(1.055)`;
      }
    }

    // Lightweight atmospheric rain, mist & embers overlay on #title and #loading
    if (active.id === 'title' || active.id === 'loading') {
      ensureFxCanvas(active.el);
      const w = fxCanvas.width;
      const h = fxCanvas.height;
      fxCtx.clearRect(0, 0, w, h);

      for (const m of mists) {
        m.x += m.vx * dt;
        if (m.x - m.rx > w) m.x = -m.rx;
        const alpha = m.a * (0.75 + 0.25 * Math.sin(t * 0.7 + m.ph));
        const g = fxCtx.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.rx);
        g.addColorStop(0, `rgba(120, 235, 195, ${alpha.toFixed(3)})`);
        g.addColorStop(1, 'rgba(120, 235, 195, 0)');
        fxCtx.save();
        fxCtx.translate(m.x, m.y);
        fxCtx.scale(1, m.ry / m.rx);
        fxCtx.translate(-m.x, -m.y);
        fxCtx.fillStyle = g;
        fxCtx.beginPath();
        fxCtx.arc(m.x, m.y, m.rx, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();
      }

      fxCtx.lineWidth = 1;
      for (const d of drops) {
        d.x -= d.spd * 0.14 * dt;
        d.y += d.spd * dt;
        if (d.y - d.len > h || d.x < -20) {
          d.x = Math.random() * (w + 80);
          d.y = -d.len - Math.random() * 60;
        }
        fxCtx.strokeStyle = `rgba(175, 245, 220, ${d.a})`;
        fxCtx.beginPath();
        fxCtx.moveTo(d.x, d.y);
        fxCtx.lineTo(d.x - d.len * 0.14, d.y + d.len);
        fxCtx.stroke();
      }

      for (const e of embers) {
        e.x += (e.vx + Math.sin(t * 1.8 + e.ph) * 10) * dt;
        e.y += e.vy * dt;
        if (e.y < -10) {
          e.x = w * (0.28 + Math.random() * 0.72);
          e.y = h + 10;
        }
        const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1 + e.ph));
        fxCtx.fillStyle = e.warm
          ? `rgba(255, 184, 92, ${a.toFixed(2)})`
          : `rgba(134, 255, 190, ${a.toFixed(2)})`;
        fxCtx.beginPath();
        fxCtx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        fxCtx.fill();
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  function checkLoop() {
    if (getActiveBackdropScreen()) {
      if (!rafId) {
        lastT = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    } else {
      if (glCanvas) glCanvas.style.display = 'none';
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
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
