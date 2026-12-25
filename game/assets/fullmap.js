(function () {
  'use strict';

  // Expandable full-floor tactical map overlay ([M] key or click on minimap .radar)
  let overlay = null;
  let canvas = null;
  let ctx = null;
  let hdrEl = null;
  let open = false;
  let drawTimer = 0;

  function isPt() {
    return (window.__HC_LANG?.get?.() || window.__HC_I18N?.lang || 'pt') === 'pt';
  }

  function ensureStyles() {
    if (document.getElementById('hc-fullmap-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-fullmap-css';
    st.textContent = `
      .hud .radar{pointer-events:auto;cursor:pointer}
      .hud .radar::after{content:"M";position:absolute;right:5px;bottom:4px;font-family:var(--mono,'Share Tech Mono',monospace);font-size:10px;font-weight:700;color:rgba(134,255,190,.85);background:rgba(3,12,11,.78);padding:0 4px;border:1px solid rgba(134,255,190,.35);pointer-events:none}
      #hc-fullmap{position:fixed;inset:0;z-index:28;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(2,8,9,.78);font-family:var(--mono,'Share Tech Mono',monospace)}
      #hc-fullmap.on{display:flex}
      .hc-fm-card{display:flex;flex-direction:column;gap:10px;width:min(760px,92vw);max-height:90vh;padding:16px 18px;background:rgba(4,15,16,.96);border:1.5px solid #86ffbe;box-shadow:0 10px 42px rgba(0,0,0,.78),0 0 24px rgba(134,255,190,.16);clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px))}
      .hc-fm-hdr{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .hc-fm-title{font-size:15px;font-weight:700;letter-spacing:.18em;color:#e8fff4;text-transform:uppercase}
      .hc-fm-title b{color:#86ffbe}
      .hc-fm-close{font-family:inherit;font-size:12px;font-weight:700;letter-spacing:.14em;padding:5px 11px;background:rgba(134,255,190,.12);border:1px solid #86ffbe;color:#86ffbe;cursor:pointer}
      .hc-fm-close:hover{background:#86ffbe;color:#031010}
      .hc-fm-wrap{position:relative;flex:1;min-height:280px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 50%,rgba(12,38,34,.5),rgba(2,8,9,.96));border:1px solid rgba(134,255,190,.28);overflow:hidden}
      #hc-fm-canvas{display:block;max-width:100%;max-height:66vh}
      .hc-fm-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;font-size:11px;letter-spacing:.08em;color:#b8ebd6}
      .hc-fm-legend span{display:inline-flex;align-items:center;gap:6px}
      .hc-fm-legend i{display:inline-block;width:9px;height:9px;border-radius:50%}
    `;
    document.head.appendChild(st);
  }

  function ensureDom() {
    ensureStyles();
    if (overlay && document.body.contains(overlay)) return;
    overlay = document.createElement('div');
    overlay.id = 'hc-fullmap';
    overlay.innerHTML = `
      <div class="hc-fm-card">
        <div class="hc-fm-hdr">
          <div class="hc-fm-title" id="hc-fm-title">MAPA TÁTICO</div>
          <button type="button" class="hc-fm-close" id="hc-fm-close">FECHAR [M]</button>
        </div>
        <div class="hc-fm-wrap"><canvas id="hc-fm-canvas" width="680" height="460"></canvas></div>
        <div class="hc-fm-legend" id="hc-fm-legend"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    canvas = overlay.querySelector('#hc-fm-canvas');
    ctx = canvas.getContext('2d');
    hdrEl = overlay.querySelector('#hc-fm-title');
    overlay.querySelector('#hc-fm-close').addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(false);
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) setOpen(false);
    });
  }

  function drawMap() {
    if (!open || !ctx || !canvas) return;
    const lv = window.__HC_GAME?.() || window.__hc?.game || null;
    if (!lv?.level || !lv?.player) return;

    const pt = isPt();
    const zName = window.__HC_T ? window.__HC_T(lv.theme?.name || '') : (lv.theme?.name || '');
    hdrEl.innerHTML = `<b>B${lv.depth}</b> · ${String(zName).toUpperCase()} · ${pt ? 'MAPA TÁTICO' : 'TACTICAL MAP'}`;
    overlay.querySelector('#hc-fm-close').textContent = pt ? 'FECHAR [M]' : 'CLOSE [M]';
    overlay.querySelector('#hc-fm-legend').innerHTML = `
      <span><i style="background:#86ffbe"></i>${pt ? 'VOCÊ / ELEVADOR' : 'YOU / LIFT'}</span>
      <span><i style="background:#53eeff"></i>${pt ? 'ARMAS / ALIADOS' : 'WEAPONS / ALLIES'}</span>
      <span><i style="background:#ffb54d"></i>${pt ? 'GERADORES / PORTAS' : 'GENERATORS / DOORS'}</span>
      <span><i style="background:#ff5468"></i>${pt ? 'INIMIGOS / TRANCADO' : 'ENEMIES / LOCKED'}</span>
      <span><i style="background:#f070ff"></i>${pt ? 'CARTÃO / CHEFE' : 'KEYCARD / BOSS'}</span>
    `;

    const lvGrid = lv.level;
    const w = lvGrid.w || 64;
    const h = lvGrid.h || 64;
    let minX = w, minZ = h, maxX = 0, maxZ = 0, anySeen = false;
    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        if (lvGrid.seen[lvGrid.idx(x, z)]) {
          anySeen = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
      }
    }
    if (!anySeen) {
      minX = Math.max(0, Math.floor(lv.player.x / 3) - 6);
      maxX = Math.min(w - 1, Math.floor(lv.player.x / 3) + 6);
      minZ = Math.max(0, Math.floor(lv.player.z / 3) - 6);
      maxZ = Math.min(h - 1, Math.floor(lv.player.z / 3) + 6);
    }

    const pad = 2;
    minX = Math.max(0, minX - pad);
    minZ = Math.max(0, minZ - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxZ = Math.min(h - 1, maxZ + pad);

    const spanX = Math.max(1, maxX - minX + 1);
    const spanZ = Math.max(1, maxZ - minZ + 1);
    const cw = canvas.width, ch = canvas.height;
    const cellPx = Math.min((cw - 40) / spanX, (ch - 40) / spanZ);
    const ox = (cw - spanX * cellPx) / 2;
    const oz = (ch - spanZ * cellPx) / 2;
    const toX = (wx) => ox + (wx / 3 - minX) * cellPx;
    const toZ = (wz) => oz + (wz / 3 - minZ) * cellPx;

    ctx.clearRect(0, 0, cw, ch);

    // Draw seen cells (bright & crisp)
    ctx.fillStyle = 'rgba(134,255,190,0.28)';
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        const i = lvGrid.idx(x, z);
        if (!lvGrid.seen[i]) continue;
        const cell = lvGrid.cell[i];
        if (cell === 1 || cell === 2) {
          ctx.fillRect(ox + (x - minX) * cellPx, oz + (z - minZ) * cellPx, cellPx + 0.6, cellPx + 0.6);
        } else if (cell === 3) {
          ctx.fillStyle = 'rgba(155,255,210,0.48)';
          ctx.fillRect(ox + (x - minX) * cellPx + cellPx * 0.12, oz + (z - minZ) * cellPx + cellPx * 0.12, cellPx * 0.76, cellPx * 0.76);
          ctx.fillStyle = 'rgba(134,255,190,0.28)';
        }
      }
    }

    // Wall outlines (crisp bright emerald)
    ctx.strokeStyle = '#9dffce';
    ctx.lineWidth = Math.max(2, cellPx * 0.12);
    ctx.beginPath();
    const isSolid = (x, z) => !lvGrid.inBounds(x, z) || lvGrid.cell[lvGrid.idx(x, z)] === 0;
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        const i = lvGrid.idx(x, z);
        if (!lvGrid.seen[i]) continue;
        const cell = lvGrid.cell[i];
        if (cell !== 1 && cell !== 2) continue;
        const px = ox + (x - minX) * cellPx;
        const pz = oz + (z - minZ) * cellPx;
        if (isSolid(x - 1, z)) { ctx.moveTo(px, pz); ctx.lineTo(px, pz + cellPx); }
        if (isSolid(x + 1, z)) { ctx.moveTo(px + cellPx, pz); ctx.lineTo(px + cellPx, pz + cellPx); }
        if (isSolid(x, z - 1)) { ctx.moveTo(px, pz); ctx.lineTo(px + cellPx, pz); }
        if (isSolid(x, z + 1)) { ctx.moveTo(px, pz + cellPx); ctx.lineTo(px + cellPx, pz + cellPx); }
      }
    }
    ctx.stroke();

    // Doors
    for (const d of (lv.plan?.doors || [])) {
      if (!lvGrid.seen[lvGrid.idx(d.cx, d.cz)]) continue;
      ctx.fillStyle = d.lift === 'exit' ? (d.locked ? '#ff5468' : '#86ffbe') : (d.locked ? '#ff5468' : '#ffb54d');
      const px = ox + (d.cx - minX) * cellPx;
      const pz = oz + (d.cz - minZ) * cellPx;
      if (d.axis === 'x') ctx.fillRect(px, pz + cellPx * 0.4, cellPx, Math.max(3, cellPx * 0.2));
      else ctx.fillRect(px + cellPx * 0.4, pz, Math.max(3, cellPx * 0.2), cellPx);
    }

    // Weapon pickups in seen areas
    for (const pk of (lv.pickups || [])) {
      if (pk.taken || !pk.kind?.startsWith('w')) continue;
      const cx = Math.floor(pk.x / 3), cz = Math.floor(pk.z / 3);
      if (!lvGrid.inBounds(cx, cz) || !lvGrid.seen[lvGrid.idx(cx, cz)]) continue;
      const x = toX(pk.x), z = toZ(pk.z);
      ctx.fillStyle = '#53eeff';
      ctx.beginPath();
      ctx.arc(x, z, Math.max(3.5, cellPx * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }

    // Objective markers (generators, keycard, cache, exit lift)
    if (typeof lv.markers === 'function') {
      for (const mk of lv.markers()) {
        const x = toX(mk.x), z = toZ(mk.z);
        ctx.fillStyle = mk.col || '#ffb54d';
        ctx.beginPath();
        ctx.arc(x, z, Math.max(5, cellPx * 0.22), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#031010';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Enemies
    for (const f of (lv.foes || [])) {
      if (!f.alive || f.state === 'spawn') continue;
      const cx = Math.floor(f.x / 3), cz = Math.floor(f.z / 3);
      if (!f.awake && (!lvGrid.inBounds(cx, cz) || !lvGrid.seen[lvGrid.idx(cx, cz)])) continue;
      const x = toX(f.x), z = toZ(f.z);
      const isBoss = f.kind === 'matriarch';
      ctx.fillStyle = isBoss ? '#f070ff' : '#ff5468';
      ctx.beginPath();
      ctx.arc(x, z, isBoss ? Math.max(6.5, cellPx * 0.28) : Math.max(3, cellPx * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }

    // Co-op peers
    const peers = window.__HC_COOP?.getPeerRadarDots?.(lv.depth) || [];
    for (const pr of peers) {
      const x = toX(pr.x), z = toZ(pr.z);
      ctx.fillStyle = pr.alive ? (pr.col || '#53eeff') : '#ff5468';
      ctx.beginPath();
      ctx.arc(x, z, Math.max(4.5, cellPx * 0.2), 0, Math.PI * 2);
      ctx.fill();
      if (pr.name) {
        ctx.font = 'bold 10px Share Tech Mono, monospace';
        ctx.fillStyle = '#e8fff4';
        ctx.textAlign = 'center';
        ctx.fillText(String(pr.name).slice(0, 12), x, z - 8);
      }
    }

    // Local player arrow
    const p = lv.player;
    const px = toX(p.x), pz = toZ(p.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-(p.yaw || 0));
    ctx.fillStyle = '#86ffbe';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#031010';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function setOpen(next) {
    ensureDom();
    if (!cachedHudEl) cachedHudEl = document.querySelector('.hud');
    const hudOn = !!cachedHudEl?.classList.contains('on');
    const lv = window.__HC_GAME?.() || window.__hc?.game || null;
    open = !!(next && hudOn && lv?.level);
    overlay.classList.toggle('on', open);
    if (drawTimer) { clearInterval(drawTimer); drawTimer = 0; }
    if (open) {
      drawMap();
      drawTimer = setInterval(() => {
        if (document.hidden) return;
        if (!cachedHudEl?.classList.contains('on')) { setOpen(false); return; }
        drawMap();
      }, 120);
    }
  }

  function toggle() {
    setOpen(!open);
  }

  function getMapKeyCode() {
    return window.__HC_KEYS?.get?.()?.map || 'KeyM';
  }

  let cachedHudEl = null;
  let touchMapBtnTimer = 0;
  function ensureTouchMapBtn() {
    if (document.getElementById('hc-touch-map-btn')) {
      if (touchMapBtnTimer) { clearInterval(touchMapBtnTimer); touchMapBtnTimer = 0; }
      return;
    }
    if (!cachedHudEl) cachedHudEl = document.querySelector('.hud');
    const hud = cachedHudEl;
    if (!hud) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'hc-touch-map-btn';
    b.textContent = 'M';
    b.title = isPt() ? 'Mapa Tático' : 'Tactical Map';
    b.style.cssText = 'position:absolute;top:calc(10px + var(--st));left:calc(50% + 34px);width:36px;height:30px;z-index:8;display:none;align-items:center;justify-content:center;font-family:var(--mono,monospace);font-size:13px;font-weight:700;color:#86ffbe;background:rgba(4,16,17,.88);border:1px solid rgba(134,255,190,.55);pointer-events:auto;cursor:pointer';
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      toggle();
    });
    hud.appendChild(b);
    const st = document.getElementById('hc-fullmap-css');
    if (st && !st.textContent.includes('#hc-touch-map-btn')) {
      st.textContent += '\nbody.touch .hud.on #hc-touch-map-btn{display:flex}\n';
    }
  }

  window.addEventListener('keydown', (e) => {
    const t = e.target;
    const tag = t?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
    const mapCode = getMapKeyCode();
    if ((e.code === mapCode || (mapCode === 'KeyM' && (e.key === 'm' || e.key === 'M'))) && !e.repeat) {
      if (document.querySelector('.hud.on')) {
        e.preventDefault();
        toggle();
      }
    } else if (e.code === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }, true);

  // Clicking the minimap opens the full tactical map
  document.addEventListener('click', (e) => {
    const radar = e.target?.closest?.('.hud .radar');
    if (radar && document.querySelector('.hud.on')) {
      e.stopPropagation();
      toggle();
    }
  });

  window.__HC_MAP = {
    get open() { return open; },
    openMap: () => setOpen(true),
    closeMap: () => setOpen(false),
    toggle,
    drawMap
  };

  window.addEventListener('DOMContentLoaded', () => { ensureStyles(); ensureTouchMapBtn(); });
  touchMapBtnTimer = setInterval(ensureTouchMapBtn, 1500);
})();
