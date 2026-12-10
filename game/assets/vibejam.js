(function () {
  'use strict';

  const VJ_STORAGE_KEY = 'hollowcore.vjGameId';
  // Replace with your VibeJam game ID from vibejam.dev -> Meus jogos (e.g. 'vj_abc123...')
  const DEFAULT_GAME_ID = 'vj_31c7fb264f5c';

  let gameId = loadGameId();
  let initialized = false;
  let player = null;
  let playtime = null;
  let currentScreen = 'boot';
  let modalOpen = false;
  let lastLang = getLang();

  function getLang() {
    return (window.__HC_I18N?.lang || 'pt') === 'en' ? 'en' : 'pt';
  }

  function loadGameId() {
    try {
      const q = new URLSearchParams(location.search).get('vj_game');
      if (q && /^vj_[A-Za-z0-9_-]+$/.test(q.trim())) {
        localStorage.setItem(VJ_STORAGE_KEY, q.trim());
        return q.trim();
      }
    } catch {}
    const tag = document.querySelector('script[src*="/sdk/v1/vibejam.js"]');
    const attr = tag?.getAttribute('data-game')?.trim() || '';
    if (attr && /^vj_[A-Za-z0-9_-]+$/.test(attr)) return attr;
    if (DEFAULT_GAME_ID && /^vj_[A-Za-z0-9_-]+$/.test(DEFAULT_GAME_ID)) return DEFAULT_GAME_ID;
    try {
      const saved = localStorage.getItem(VJ_STORAGE_KEY)?.trim() || '';
      if (/^vj_[A-Za-z0-9_-]+$/.test(saved)) return saved;
    } catch {}
    return '';
  }

  function saveGameId(val) {
    const clean = String(val || '').trim();
    if (!/^vj_[A-Za-z0-9_-]+$/.test(clean)) return false;
    gameId = clean;
    try { localStorage.setItem(VJ_STORAGE_KEY, clean); } catch {}
    const tag = document.querySelector('script[src*="/sdk/v1/vibejam.js"]');
    if (tag) tag.setAttribute('data-game', clean);
    return true;
  }

  function initSdkIfReady() {
    const vj = window.VibeJam;
    if (!vj || !gameId) return false;
    if (!initialized) {
      initialized = true;
      vj.init({
        game: gameId,
        position: 'bottom-right',
        badge: currentScreen !== null && currentScreen !== 'play',
        lang: getLang()
      });
      vj.onAuth((p) => {
        player = p || null;
        if (p && p.handle) {
          // Sync VibeJam handle into Co-op default nickname if user hasn't customized one
          try {
            const cur = localStorage.getItem('hollowcore.coopName');
            if (!cur || /^OPERATIVO-\d+$/i.test(cur)) {
              localStorage.setItem('hollowcore.coopName', String(p.handle).toUpperCase().slice(0, 16));
            }
          } catch {}
        }
        renderWidget();
      });
      vj.on('playtime', (pt) => {
        playtime = pt || null;
        renderWidget();
      });
      vj.on('unlock', () => {
        renderWidget();
        const lv = window.__hc?.level;
        if (lv?.events) {
          lv.events.push({
            type: 'banner',
            title: getLang() === 'en' ? 'VIBEJAM REVIEW UNLOCKED!' : 'AVALIAÇÃO VIBEJAM LIBERADA!',
            tone: 'ok'
          });
        }
      });
    }
    return true;
  }

  function ensureTitleBox() {
    const titleEl = document.querySelector('#title');
    if (!titleEl) return null;
    let box = titleEl.querySelector('#vj-title-card');
    if (!box) {
      box = document.createElement('div');
      box.id = 'vj-title-card';
      titleEl.appendChild(box);
    }
    return box;
  }

  function openIdModal() {
    modalOpen = true;
    const pt = getLang() === 'pt';
    let ov = document.getElementById('vj-modal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'vj-modal';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `
      <div class="vj-dialog">
        <div class="vj-dlg-head">
          <span>VIBEJAM SDK · ${pt ? 'CONECTAR CAMPEONATO' : 'CHAMPIONSHIP CONNECT'}</span>
          <button type="button" class="vj-close" id="vj-m-close">×</button>
        </div>
        <p class="vj-dlg-desc">${pt
          ? 'Cole o <b>ID do jogo (vj_...)</b> obtido em <b>vibejam.dev → Meus jogos</b> para ativar o login e a contagem de tempo oficial.'
          : 'Paste the <b>Game ID (vj_...)</b> from <b>vibejam.dev → My games</b> to enable VibeJam login and official playtime tracking.'}</p>
        <input type="text" class="coop-input" id="vj-id-in" value="${gameId}" placeholder="vj_xxxxxxxxxxxx" maxlength="64">
        <div class="vj-dlg-err" id="vj-id-err"></div>
        <div class="vj-dlg-actions">
          <button type="button" class="shop-btn eq" id="vj-id-save">${pt ? 'SALVAR E CONECTAR' : 'SAVE & CONNECT'}</button>
          <button type="button" class="shop-btn" id="vj-id-cancel">${pt ? 'CANCELAR' : 'CANCEL'}</button>
        </div>
      </div>
    `;
    ov.classList.add('on');
    const inp = ov.querySelector('#vj-id-in');
    const err = ov.querySelector('#vj-id-err');
    inp?.focus();
    inp?.addEventListener('keydown', (e) => e.stopPropagation());
    ov.querySelector('#vj-m-close')?.addEventListener('click', (e) => { e.stopPropagation(); closeIdModal(); });
    ov.querySelector('#vj-id-cancel')?.addEventListener('click', (e) => { e.stopPropagation(); closeIdModal(); });
    ov.querySelector('#vj-id-save')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = inp?.value || '';
      if (!saveGameId(val)) {
        if (err) err.textContent = pt ? 'ID inválido. Deve começar com vj_ (ex: vj_abc123).' : 'Invalid ID. Must start with vj_ (e.g. vj_abc123).';
        return;
      }
      closeIdModal();
      initialized = false;
      initSdkIfReady();
      renderWidget();
    });
  }

  function closeIdModal() {
    modalOpen = false;
    const ov = document.getElementById('vj-modal');
    if (ov) ov.classList.remove('on');
  }

  function syncEndScreenReviewButton(screenName) {
    if (screenName !== 'won' && screenName !== 'dead') return;
    const scr = document.querySelector('#' + screenName);
    const menu = scr?.querySelector('.menu');
    if (!menu) return;
    const existing = menu.querySelector('.vj-review-btn');
    if (existing) existing.remove();

    const canRev = !!(player && playtime && playtime.unlocked && playtime.canReview);
    const pt = getLang() === 'pt';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn vj-review-btn';
    if (canRev) {
      btn.innerHTML = `<span>${playtime.reviewed ? (pt ? 'EDITAR AVALIAÇÃO VIBEJAM' : 'EDIT VIBEJAM REVIEW') : (pt ? '★ AVALIAR NA VIBEJAM' : '★ REVIEW ON VIBEJAM')}</span><i></i>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.VibeJam?.openReview();
      });
    } else if (!player && gameId) {
      btn.innerHTML = `<span>${pt ? 'ENTRAR COM VIBEJAM' : 'SIGN IN WITH VIBEJAM'}</span><i></i>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.VibeJam?.login();
      });
    } else {
      return;
    }
    menu.prepend(btn);
  }

  function renderWidget() {
    const pt = getLang() === 'pt';
    const box = ensureTitleBox();
    if (!box) return;

    initSdkIfReady();

    if (!gameId) {
      box.innerHTML = `
        <div class="vj-row">
          <span class="vj-mark">◆ VIBEJAM</span>
          <span class="vj-tag-wait">${pt ? 'SDK PRONTO · FALTA ID' : 'SDK READY · SET ID'}</span>
        </div>
        <div class="vj-actions">
          <button type="button" class="vj-btn" id="vj-cfg-btn">${pt ? 'CONFIGURAR ID (vj_...)' : 'SET GAME ID (vj_...)'}</button>
        </div>
      `;
      box.querySelector('#vj-cfg-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openIdModal();
      });
      return;
    }

    if (!player) {
      box.innerHTML = `
        <div class="vj-row">
          <span class="vj-mark">◆ VIBEJAM</span>
          <span class="vj-id-pill">${gameId}</span>
        </div>
        <div class="vj-actions">
          <button type="button" class="vj-btn primary" id="vj-login-btn">${pt ? 'ENTRAR COM VIBEJAM' : 'SIGN IN WITH VIBEJAM'}</button>
          <button type="button" class="vj-btn icon" id="vj-cfg-btn" title="${pt ? 'Alterar ID VibeJam' : 'Change VibeJam ID'}">⚙</button>
        </div>
      `;
      box.querySelector('#vj-login-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!initSdkIfReady()) return;
        window.VibeJam?.login();
      });
      box.querySelector('#vj-cfg-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openIdModal();
      });
      return;
    }

    const sec = playtime ? Math.floor(playtime.seconds || 0) : 0;
    const req = playtime ? Math.max(60, playtime.required || 600) : 600;
    const pct = Math.min(100, Math.round((sec / req) * 100));
    const minDone = Math.floor(sec / 60);
    const minReq = Math.ceil(req / 60);
    const canRev = !!(playtime && playtime.unlocked && playtime.canReview);

    box.innerHTML = `
      <div class="vj-row">
        <span class="vj-mark on">● @${player.handle}</span>
        <span class="vj-lvl">NV ${player.level || 0}</span>
      </div>
      <div class="vj-prog-bar"><i style="width:${pct}%"></i></div>
      <div class="vj-meta">${minDone}/${minReq} MIN · ${playtime?.reviewed ? (pt ? 'AVALIADO ✓' : 'REVIEWED ✓') : canRev ? (pt ? 'AVALIAÇÃO LIBERADA!' : 'REVIEW READY!') : (pt ? 'CONTANDO TEMPO' : 'TRACKING TIME')}</div>
      <div class="vj-actions">
        ${canRev ? `<button type="button" class="vj-btn primary" id="vj-rev-btn">${playtime.reviewed ? (pt ? 'EDITAR AVALIAÇÃO' : 'EDIT REVIEW') : (pt ? '★ AVALIAR' : '★ REVIEW')}</button>` : ''}
        <button type="button" class="vj-btn" id="vj-logout-btn">${pt ? 'SAIR' : 'LOGOUT'}</button>
      </div>
    `;
    box.querySelector('#vj-rev-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      window.VibeJam?.openReview();
    });
    box.querySelector('#vj-logout-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      window.VibeJam?.logout();
      player = null;
      playtime = null;
      renderWidget();
    });
  }

  function onScreen(screenName) {
    currentScreen = screenName;
    initSdkIfReady();
    if (window.VibeJam && initialized) {
      // Keep bottom-right HUD unobstructed during active combat while heartbeats keep ticking in background
      const showCorner = screenName !== null && screenName !== 'play' && screenName !== 'loading';
      window.VibeJam.showBadge(showCorner);
    }
    if (screenName === 'title') renderWidget();
    if (screenName === 'won' || screenName === 'dead') syncEndScreenReviewButton(screenName);
  }

  // Re-render when PT/EN language toggles
  setInterval(() => {
    const nowLang = getLang();
    if (nowLang !== lastLang) {
      lastLang = nowLang;
      if (currentScreen === 'title') renderWidget();
    }
  }, 500);

  window.addEventListener('DOMContentLoaded', () => {
    initSdkIfReady();
    renderWidget();
  });

  window.__HC_VJ = {
    onScreen,
    setGameId: saveGameId,
    getGameId: () => gameId,
    getPlayer: () => player,
    getPlaytime: () => playtime,
    openConfig: openIdModal,
    login: () => window.VibeJam?.login(),
    openReview: () => window.VibeJam?.openReview(),
    renderWidget
  };
})();
