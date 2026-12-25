(function () {
  'use strict';

  // Lightweight gameplay polish overlays (#4 laser sight, #6 ground weapon label,
  // #10 shop affordance hint, #15 end-screen run summary, #16 Pause VibeJam button, #18 objective edge arrow).
  const WPN_META = {
    wKestrel: { name: 'KESTREL', col: '#ffca7a' },
    wBreaker: { name: 'BREAKER', col: '#ff9d5c' },
    wLance: { name: 'LANCE', col: '#78fff8' },
    wViper: { name: 'VIPER', col: '#5eff8e' },
    wMagnum: { name: 'MAGNUM', col: '#ffd24d' },
    wPulsar: { name: 'PULSAR', col: '#7fb2ff' },
    wHavoc: { name: 'HAVOC', col: '#ff6442' }
  };

  let laserEl = null;
  let objArrowEl = null;
  let wpnNearEl = null;
  let shopHintEl = null;
  let shopHintShownAt = 0;
  let lastShopThreshold = 0;
  let uiTimer = 0;
  let snowStepT = 0;
  let cachedHudEl = null;
  let cachedMoveLbl = null;
  let cachedAimLbl = null;
  let lastLaserCss = '';
  let lastWpnText = '';
  let lastObjText = '';
  let fsBtnTimer = 0;

  function isPt() {
    return (window.__HC_LANG?.get?.() || window.__HC_I18N?.lang || 'pt') === 'pt';
  }

  function ensureStyles() {
    if (document.getElementById('hc-polish-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-polish-css';
    st.textContent = `
      #hc-laser{position:fixed;left:0;top:0;height:1.5px;transform-origin:0 50%;pointer-events:none;z-index:4;display:none;background:linear-gradient(90deg,rgba(134,255,190,.06),rgba(134,255,190,.42));box-shadow:0 0 6px rgba(134,255,190,.28);contain:layout style}
      #hc-laser.lock{height:2px;background:linear-gradient(90deg,rgba(255,190,77,.1),rgba(255,190,77,.78));box-shadow:0 0 8px rgba(255,190,77,.48)}
      #hc-obj-arrow{position:fixed;z-index:6;pointer-events:none;display:none;transform:translate(-50%,-50%);font-family:var(--mono,'Share Tech Mono',monospace);font-size:11px;font-weight:700;letter-spacing:.08em;padding:3px 8px;border-radius:999px;background:rgba(4,14,15,.88);border:1.5px solid #86ffbe;color:#e8fff4;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.55)}
      #hc-wpn-near{position:fixed;z-index:6;pointer-events:none;display:none;transform:translate(-50%,-100%);font-family:var(--mono,'Share Tech Mono',monospace);font-size:11px;font-weight:700;letter-spacing:.1em;padding:3px 9px;border-radius:3px;background:rgba(4,14,15,.92);border:1.5px solid #53eeff;color:#ffffff;white-space:nowrap;box-shadow:0 3px 12px rgba(0,0,0,.6)}
      #hc-shop-hint{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:16;pointer-events:none;display:none;padding:6px 14px;border-radius:999px;font-family:var(--mono,'Share Tech Mono',monospace);font-size:11px;font-weight:700;letter-spacing:.14em;background:rgba(16,28,12,.92);border:1px solid #ffd24d;color:#ffe699;box-shadow:0 4px 16px rgba(0,0,0,.5)}
      .hc-run-sum{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px;margin-top:12px;padding:10px 16px;background:rgba(6,20,21,.82);border:1px solid rgba(134,255,190,.35);font-family:var(--mono,'Share Tech Mono',monospace);font-size:12px;color:#d6f5e6}
      .hc-run-sum b{color:#86ffbe}
    `;
    document.head.appendChild(st);
  }

  function ensureEls() {
    ensureStyles();
    if (!laserEl) {
      laserEl = document.createElement('div');
      laserEl.id = 'hc-laser';
      document.body.appendChild(laserEl);
    }
    if (!objArrowEl) {
      objArrowEl = document.createElement('div');
      objArrowEl.id = 'hc-obj-arrow';
      document.body.appendChild(objArrowEl);
    }
    if (!wpnNearEl) {
      wpnNearEl = document.createElement('div');
      wpnNearEl.id = 'hc-wpn-near';
      document.body.appendChild(wpnNearEl);
    }
    if (!shopHintEl) {
      shopHintEl = document.createElement('div');
      shopHintEl.id = 'hc-shop-hint';
      document.body.appendChild(shopHintEl);
    }
  }

  function updateHudPolish() {
    if (document.hidden) return;
    if (!cachedHudEl) cachedHudEl = document.querySelector('.hud');
    const hudOn = !!cachedHudEl?.classList.contains('on');
    syncDeckVis(hudOn);
    if (!hudOn) {
      if (laserEl && laserEl.style.display !== 'none') laserEl.style.display = 'none';
      if (objArrowEl && objArrowEl.style.display !== 'none') objArrowEl.style.display = 'none';
      if (wpnNearEl && wpnNearEl.style.display !== 'none') wpnNearEl.style.display = 'none';
      return;
    }
    ensureEls();
    const lv = window.__HC_GAME?.() || null;

    if (!hudOn || !lv?.player?.alive || lv.mode !== 'play' || !lv.td) {
      laserEl.style.display = 'none';
      objArrowEl.style.display = 'none';
      wpnNearEl.style.display = 'none';
      if (shopHintEl.style.display !== 'none' && Date.now() > shopHintShownAt + 4200) {
        shopHintEl.style.display = 'none';
      }
      return;
    }

    const p = lv.player;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;

    // Santa Rin 2026: snow footsteps while walking
    const skId = window.__HC_SHOP?.state?.activeSkin || '';
    if (skId === 'rin_santa_2026' && lv.fx) {
      const spd = Math.hypot(p.vx || 0, p.vz || 0);
      snowStepT += 0.09;
      if (spd > 0.55 && snowStepT >= 0.18) {
        snowStepT = 0;
        const side = (Math.floor(Date.now() / 160) & 1) ? 0.14 : -0.14;
        const perpX = -(p.vz || 0) / (spd || 1) * side;
        const perpZ = (p.vx || 0) / (spd || 1) * side;
        lv.fx.dust?.(p.x + perpX, p.z + perpZ, 2, 0.22, 0.45, 0, 0);
        lv.fx.sparks?.(p.x + perpX, 0.06, p.z + perpZ, 0, 0.35, 0, 2, 1.3, 0.65, [2.1, 2.25, 2.5]);
      }
    }

    // #4: Thin laser sight from player torso to aim target
    const pScr = lv.td.screenOf?.(p.x, 1.15, p.z);
    const aScr = lv.td.screenOf?.(lv.td.aimX, 1.15, lv.td.aimZ);
    if (pScr && aScr) {
      const dx = aScr.x - pScr.x;
      const dy = aScr.y - pScr.y;
      const len = Math.min(Math.hypot(dx, dy), 420);
      if (len > 22) {
        const ang = Math.atan2(dy, dx);
        laserEl.style.display = 'block';
        const lCss = `${pScr.x.toFixed(0)},${pScr.y.toFixed(0)},${len.toFixed(0)},${ang.toFixed(3)}`;
        if (lCss !== lastLaserCss) {
          lastLaserCss = lCss;
          laserEl.style.left = `${pScr.x.toFixed(1)}px`;
          laserEl.style.top = `${pScr.y.toFixed(1)}px`;
          laserEl.style.width = `${len.toFixed(1)}px`;
          laserEl.style.transform = `rotate(${ang.toFixed(4)}rad)`;
        }
        laserEl.classList.toggle('lock', !!lv.target?.alive);
      } else {
        laserEl.style.display = 'none';
      }
    }

    // #6: Floating ground weapon name label near player
    let nearPk = null, bestD = 3.2;
    for (const pk of (lv.pickups || [])) {
      if (pk.taken || !WPN_META[pk.kind]) continue;
      const d = Math.hypot(pk.x - p.x, pk.z - p.z);
      if (d < bestD) { bestD = d; nearPk = pk; }
    }
    if (nearPk) {
      const wScr = lv.td.screenOf?.(nearPk.x, 1.25, nearPk.z);
      if (wScr && wScr.x > 0 && wScr.x < vw && wScr.y > 0 && wScr.y < vh) {
        const m = WPN_META[nearPk.kind];
        if (lastWpnText !== m.name) {
          lastWpnText = m.name;
          wpnNearEl.textContent = m.name;
          wpnNearEl.style.borderColor = m.col;
          wpnNearEl.style.color = m.col;
        }
        wpnNearEl.style.left = `${wScr.x.toFixed(1)}px`;
        wpnNearEl.style.top = `${(wScr.y - 16).toFixed(1)}px`;
        wpnNearEl.style.display = 'block';
      } else {
        wpnNearEl.style.display = 'none';
      }
    } else {
      wpnNearEl.style.display = 'none';
    }

    // #18: Off-screen objective edge arrow (Exit Lift / Generator / Keycard)
    const markers = typeof lv.markers === 'function' ? lv.markers() : [];
    let bestMk = null, bestMd = 1e9;
    for (const mk of markers) {
      const d = Math.hypot(mk.x - p.x, mk.z - p.z);
      if (d < bestMd) { bestMd = d; bestMk = mk; }
    }
    if (bestMk && bestMd > 7) {
      const mScr = lv.td.screenOf?.(bestMk.x, 1.0, bestMk.z);
      const off = !mScr || mScr.x < 40 || mScr.x > vw - 40 || mScr.y < 40 || mScr.y > vh - 40;
      if (off) {
        const cx = vw / 2, cy = vh / 2;
        const tx = mScr ? mScr.x : cx + (bestMk.x - p.x) * 40;
        const ty = mScr ? mScr.y : cy + (bestMk.z - p.z) * 40;
        const ang = Math.atan2(ty - cy, tx - cx);
        const rx = Math.max(80, vw / 2 - 48);
        const ry = Math.max(80, vh / 2 - 58);
        const ax = cx + Math.cos(ang) * Math.min(rx, Math.abs(ry / Math.max(0.01, Math.tan(ang))));
        const ay = cy + Math.sin(ang) * Math.min(ry, Math.abs(rx * Math.tan(ang)));
        const ex = Math.max(46, Math.min(vw - 46, ax));
        const ey = Math.max(66, Math.min(vh - 66, ay));
        objArrowEl.style.left = `${ex.toFixed(0)}px`;
        objArrowEl.style.top = `${ey.toFixed(0)}px`;
        const oTxt = `➤ ${Math.round(bestMd)}m`;
        if (lastObjText !== oTxt) {
          lastObjText = oTxt;
          objArrowEl.style.borderColor = bestMk.col || '#86ffbe';
          objArrowEl.style.color = bestMk.col || '#86ffbe';
          objArrowEl.textContent = oTxt;
        }
        objArrowEl.style.display = 'block';
      } else {
        objArrowEl.style.display = 'none';
      }
    } else {
      objArrowEl.style.display = 'none';
    }

    // #10: Subtle Shop affordance toast when credits hit 150 / 300 / 600
    const cr = window.__HC_SHOP?.state?.credits || 0;
    const th = cr >= 600 ? 600 : cr >= 300 ? 300 : cr >= 150 ? 150 : 0;
    if (th > lastShopThreshold) {
      lastShopThreshold = th;
      shopHintShownAt = Date.now();
      shopHintEl.textContent = isPt()
        ? `★ ${cr} CR · NOVO PODER / SKIN DISPONÍVEL NA LOJA`
        : `★ ${cr} CR · NEW POWER / SKIN AVAILABLE IN SHOP`;
      shopHintEl.style.display = 'block';
    } else if (shopHintEl.style.display === 'block' && Date.now() > shopHintShownAt + 4200) {
      shopHintEl.style.display = 'none';
    }
  }

  // #15: Run Summary on #won / #dead screens
  function injectRunSummary(scrId) {
    const scr = document.getElementById(scrId);
    if (!scr || !scr.classList.contains('on')) return;
    const rs = window.__HC_RUN_STATS;
    if (!rs) return;
    let box = scr.querySelector('.hc-run-sum');
    if (!box) {
      box = document.createElement('div');
      box.className = 'hc-run-sum';
      const menu = scr.querySelector('.menu');
      if (menu) scr.insertBefore(box, menu);
      else scr.appendChild(box);
    }
    const pt = isPt();
    const gunsList = Array.from(rs.guns || []).map((g) => g.toUpperCase()).join(' · ') || 'HORNET';
    box.innerHTML = `
      <span>${pt ? 'DANO TOTAL' : 'TOTAL DMG'}: <b>${Math.round(rs.dmg || 0)}</b></span>
      <span>${pt ? 'MAIOR COMBO' : 'MAX COMBO'}: <b>×${Math.max(1, rs.maxChain || 0)}</b></span>
      <span>${pt ? 'ARMAS' : 'WEAPONS'}: <b>${gunsList}</b></span>
    `;
  }

  // #16: Discrete VibeJam Feedback button inside Pause menu
  function injectPauseFeedbackBtn() {
    const menu = document.querySelector('#pause .menu');
    if (!menu || menu.querySelector('[data-act="vj-fb"]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.dataset.act = 'vj-fb';
    btn.innerHTML = `<span>${isPt() ? '★ FEEDBACK / VIBEJAM' : '★ FEEDBACK / VIBEJAM'}</span><i></i>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.__HC_VJ?.openReview?.();
    });
    menu.appendChild(btn);
  }

  // Mobile/Tablet: auto-enter fullscreen on first game launch gesture + 1-tap fullscreen button beside [M]
  function requestFsSafe() {
    try {
      const el = document.documentElement;
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch {}
  }

  function isMobileLike() {
    // Strictly real touch/mobile devices — PC players toggle fullscreen in Settings
    return matchMedia('(pointer: coarse)').matches || document.body.classList.contains('touch');
  }

  function wireMobileFullscreen() {
    document.addEventListener('click', (e) => {
      if (e.target?.closest?.('#title [data-act="start"], #coop-start-btn')) {
        if (isMobileLike()) requestFsSafe();
      }
    }, true);

    const ensureFsBtn = () => {
      if (document.getElementById('hc-touch-fs-btn')) {
        if (fsBtnTimer) { clearInterval(fsBtnTimer); fsBtnTimer = 0; }
        return;
      }
      if (!cachedHudEl) cachedHudEl = document.querySelector('.hud');
      const hud = cachedHudEl;
      if (!hud) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'hc-touch-fs-btn';
      b.textContent = '⛶';
      b.title = isPt() ? 'Tela Cheia' : 'Fullscreen';
      b.style.cssText = 'position:absolute;top:calc(10px + var(--st));left:calc(50% - 70px);width:36px;height:30px;z-index:8;display:none;align-items:center;justify-content:center;font-size:15px;color:#86ffbe;background:rgba(4,16,17,.88);border:1px solid rgba(134,255,190,.55);pointer-events:auto;cursor:pointer';
      b.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
        } else {
          requestFsSafe();
        }
      });
      hud.appendChild(b);
      const st = document.getElementById('hc-polish-css');
      if (st && !st.textContent.includes('#hc-touch-fs-btn')) {
        st.textContent += '\nbody.touch .hud.on #hc-touch-fs-btn{display:flex}\n';
      }
    };
    ensureFsBtn();
    if (!document.getElementById('hc-touch-fs-btn')) fsBtnTimer = setInterval(ensureFsBtn, 1500);
  }

  // Localize MOVE/AIM/FIRE touch labels to PT-BR
  let cachedFireLbl = null;
  function syncStickLabels() {
    const pt = isPt();
    if (!cachedMoveLbl) cachedMoveLbl = document.querySelector('.deck .wmove span');
    if (!cachedAimLbl) cachedAimLbl = document.querySelector('.deck .waim span');
    if (!cachedFireLbl) cachedFireLbl = document.querySelector('.touch-layer .tfire span');
    const mvTxt = pt ? 'MOVER' : 'MOVE';
    const amTxt = pt ? 'MIRAR' : 'AIM';
    const frTxt = pt ? 'ATIRAR' : 'FIRE';
    if (cachedMoveLbl && cachedMoveLbl.textContent !== mvTxt) cachedMoveLbl.textContent = mvTxt;
    if (cachedAimLbl && cachedAimLbl.textContent !== amTxt) cachedAimLbl.textContent = amTxt;
    if (cachedFireLbl && cachedFireLbl.textContent !== frTxt) cachedFireLbl.textContent = frTxt;
  }

  // Keep .deck & .tfire visible only during active gameplay on touch devices
  let lastPlaying = null;
  function syncDeckVis(hudOnOpt) {
    if (!cachedHudEl) cachedHudEl = document.querySelector('.hud');
    const hudOn = hudOnOpt !== undefined ? hudOnOpt : !!cachedHudEl?.classList.contains('on');
    const playing = document.body.classList.contains('touch') && hudOn;
    if (playing !== lastPlaying) {
      lastPlaying = playing;
      document.body.classList.toggle('hc-playing', playing);
    }
    if (playing) syncStickLabels();
  }

  function startObservers() {
    ensureEls();
    wireMobileFullscreen();
    syncDeckVis();
    const attach = () => {
      injectPauseFeedbackBtn();
      syncDeckVis();
      const pause = document.getElementById('pause');
      const won = document.getElementById('won');
      const dead = document.getElementById('dead');
      const hud = document.querySelector('.hud');
      if (pause && !pause._hcPolishObs) {
        pause._hcPolishObs = true;
        const mo = new MutationObserver(() => {
          injectPauseFeedbackBtn();
          injectRunSummary('won');
          injectRunSummary('dead');
          syncDeckVis();
        });
        for (const el of [pause, won, dead, hud]) if (el) mo.observe(el, { attributes: true, attributeFilter: ['class'] });
      }
      if (pause && document.querySelector('#pause .menu [data-act="vj-fb"]')) return true;
      return false;
    };
    if (!attach()) {
      const retry = setInterval(() => {
        if (attach()) clearInterval(retry);
      }, 300);
    }
    if (!uiTimer) uiTimer = setInterval(updateHudPolish, 90); // ~11 Hz crisp & zero-freeze
  }

  window.__HC_POLISH = { update: updateHudPolish };

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', startObservers);
  else startObservers();
})();
