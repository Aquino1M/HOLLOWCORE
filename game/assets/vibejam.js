(function () {
  'use strict';

  const VJ_STORAGE_KEY = 'hollowcore.vjGameId';
  const VJ_OWNER_KEY = 'hollowcore.vjOwner';
  const DEFAULT_GAME_ID = 'vj_31c7fb264f5c';

  const SB_URL = 'https://dpykskkpgskccpydzotm.supabase.co';
  const SB_KEY = 'sb_publishable_iFKHvaNLMyMC0YdrbmqOGQ_iE_Lkbpl';

  let gameId = loadGameId();
  let initialized = false;
  let player = null;
  let playtime = null;
  let currentScreen = 'boot';
  let lastLang = getLang();
  let cloudStatus = ''; // '', 'loading', 'saving', 'synced', 'offline'
  let syncTimer = null;
  let cloudReadyForHandle = '';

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

  // =========================================================================
  // CLOUD SAVE PER VIBEJAM LOGIN (@handle) ON SUPABASE (sa-east-1)
  // =========================================================================
  async function fetchCloudSave(handle) {
    const url = `${SB_URL}/rest/v1/hc_saves?vj_handle=eq.${encodeURIComponent(handle)}&select=save_data,updated_at&limit=1`;
    const res = await fetch(url, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
      cache: 'no-store'
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const rows = await res.json();
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }

  async function pushAccountRecord(profile, sec) {
    const handle = profile?.handle;
    if (!handle) return false;
    try {
      const res = await fetch(`${SB_URL}/rest/v1/hc_accounts?on_conflict=vj_handle`, {
        method: 'POST',
        headers: {
          apikey: SB_KEY,
          Authorization: `Bearer ${SB_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          vj_handle: handle,
          display_name: profile.name || handle,
          level: Number(profile.level) || 0,
          title: profile.title || '',
          xp: Number(profile.xp) || 0,
          playtime_sec: Math.max(0, Math.floor(sec || 0)),
          last_login_at: new Date().toISOString()
        }),
        keepalive: true
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function pushCloudSave(handle, saveData) {
    if (!handle || !saveData) return false;
    const res = await fetch(`${SB_URL}/rest/v1/hc_saves?on_conflict=vj_handle`, {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        vj_handle: handle,
        save_data: saveData,
        credits: Number(saveData.credits) || 500,
        best_score: Number(saveData.bestScore) || 0,
        updated_at: new Date().toISOString()
      }),
      keepalive: true
    });
    return res.ok;
  }

  function hasGuestProgress(local) {
    if (!local) return false;
    return (
      (local.bestScore || 0) > 0 ||
      (local.credits || 500) !== 500 ||
      (local.owned?.length || 0) > 3 ||
      (local.ownedSkins?.length || 0) > 1 ||
      (local.activeSkin && local.activeSkin !== 'rin_classic')
    );
  }

  function mergeSaves(cloud, local) {
    const owned = [...new Set([...(cloud.owned || []), ...(local.owned || [])])];
    const ownedSkins = [...new Set([...(cloud.ownedSkins || []), ...(local.ownedSkins || [])])];
    return {
      ...cloud,
      credits: Math.max(cloud.credits ?? 500, local.credits ?? 500),
      bestScore: Math.max(cloud.bestScore ?? 0, local.bestScore ?? 0),
      owned,
      ownedSkins,
      slots: Array.isArray(cloud.slots) && cloud.slots.length === 3 ? cloud.slots : local.slots,
      activeSkin: cloud.activeSkin && cloud.activeSkin !== 'rin_classic' ? cloud.activeSkin : local.activeSkin,
      coopName: cloud.coopName || local.coopName,
      lang: cloud.lang || local.lang,
      updatedAt: Date.now()
    };
  }

  async function syncOnLogin(handle, profileObj) {
    if (!handle) return;
    pushAccountRecord(profileObj || player || { handle }, playtime?.seconds || 0);
    const shop = window.__HC_SHOP;
    if (!shop?.exportSave || !shop?.importSave) return;

    cloudStatus = 'loading';
    renderWidget();

    try {
      const prevOwner = (() => { try { return localStorage.getItem(VJ_OWNER_KEY) || ''; } catch { return ''; } })();
      const local = shop.exportSave();
      const row = await fetchCloudSave(handle);

      if (row && row.save_data) {
        const cloudTs = Date.parse(row.updated_at || '') || row.save_data.updatedAt || 0;
        if (prevOwner === handle && (local.updatedAt || 0) > cloudTs) {
          await pushCloudSave(handle, local);
        } else if (!prevOwner && hasGuestProgress(local)) {
          const merged = mergeSaves(row.save_data, local);
          shop.importSave(merged);
          await pushCloudSave(handle, shop.exportSave());
        } else {
          shop.importSave(row.save_data);
        }
      } else {
        await pushCloudSave(handle, local);
      }

      try {
        localStorage.setItem(VJ_OWNER_KEY, handle);
        const curName = localStorage.getItem('hollowcore.coopName') || '';
        if (!curName || /^OPERATIVO-\d+$/i.test(curName)) {
          localStorage.setItem('hollowcore.coopName', String(handle).toUpperCase().slice(0, 16));
        }
      } catch {}

      cloudReadyForHandle = handle;
      cloudStatus = 'synced';
    } catch (e) {
      console.warn('[VibeJam] Cloud save sync error:', e);
      cloudReadyForHandle = handle;
      cloudStatus = 'offline';
    }
    renderWidget();
  }

  function syncCloudSave() {
    const handle = player?.handle;
    if (!handle || cloudReadyForHandle !== handle) return;
    const shop = window.__HC_SHOP;
    if (!shop?.exportSave) return;

    if (syncTimer) clearTimeout(syncTimer);
    cloudStatus = 'saving';
    if (currentScreen === 'title') renderWidget();

    syncTimer = setTimeout(async () => {
      syncTimer = null;
      try {
        const ok = await pushCloudSave(handle, shop.exportSave());
        cloudStatus = ok ? 'synced' : 'offline';
      } catch {
        cloudStatus = 'offline';
      }
      if (currentScreen === 'title') renderWidget();
    }, 350);
  }

  function initSdkIfReady() {
    const vj = window.VibeJam;
    if (!vj || !gameId) return false;
    if (!initialized) {
      initialized = true;
      vj.init({
        game: gameId,
        position: 'bottom-right',
        badge: currentScreen !== null && currentScreen !== 'play' && currentScreen !== 'loading',
        lang: getLang()
      });
      vj.onAuth((p) => {
        const prevH = player?.handle || '';
        player = p || null;
        if (p && p.handle) {
          if (prevH !== p.handle) syncOnLogin(p.handle, p);
        } else {
          cloudReadyForHandle = '';
          cloudStatus = '';
          try { localStorage.removeItem(VJ_OWNER_KEY); } catch {}
        }
        renderWidget();
      });
      vj.on('playtime', (pt) => {
        playtime = pt || null;
        if (player?.handle) pushAccountRecord(player, pt?.seconds || 0);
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

    if (!player) {
      box.innerHTML = `
        <div class="vj-row">
          <span class="vj-mark">◆ VIBEJAM</span>
          <span class="vj-id-pill">${pt ? 'CAMPEONATO' : 'TOURNAMENT'}</span>
        </div>
        <div class="vj-actions">
          <button type="button" class="vj-btn primary" id="vj-login-btn">${pt ? 'ENTRAR COM VIBEJAM' : 'SIGN IN WITH VIBEJAM'}</button>
        </div>
      `;
      box.querySelector('#vj-login-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!initSdkIfReady()) return;
        window.VibeJam?.login();
      });
      return;
    }

    const sec = playtime ? Math.floor(playtime.seconds || 0) : 0;
    const req = playtime ? Math.max(60, playtime.required || 600) : 600;
    const pct = Math.min(100, Math.round((sec / req) * 100));
    const minDone = Math.floor(sec / 60);
    const minReq = Math.ceil(req / 60);
    const canRev = !!(playtime && playtime.unlocked && playtime.canReview);

    const saveTxt = cloudStatus === 'loading'
      ? (pt ? '☁ CARREGANDO SAVE...' : '☁ LOADING SAVE...')
      : cloudStatus === 'saving'
        ? (pt ? '☁ SALVANDO NA NUVEM...' : '☁ SAVING TO CLOUD...')
        : cloudStatus === 'synced'
          ? (pt ? '☁ SAVE NA NUVEM ATIVO' : '☁ CLOUD SAVE SYNCED')
          : '';

    box.innerHTML = `
      <div class="vj-row">
        <span class="vj-mark on">● @${player.handle}</span>
        <span class="vj-lvl">NV ${player.level || 0}</span>
      </div>
      <div class="vj-prog-bar"><i style="width:${pct}%"></i></div>
      <div class="vj-meta">${minDone}/${minReq} MIN · ${playtime?.reviewed ? (pt ? 'AVALIADO ✓' : 'REVIEWED ✓') : canRev ? (pt ? 'AVALIAÇÃO LIBERADA!' : 'REVIEW READY!') : (pt ? 'CONTANDO TEMPO' : 'TRACKING TIME')}</div>
      ${saveTxt ? `<div class="vj-save-pill">${saveTxt}</div>` : ''}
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
      cloudReadyForHandle = '';
      cloudStatus = '';
      try { localStorage.removeItem(VJ_OWNER_KEY); } catch {}
      renderWidget();
    });
  }

  function onScreen(screenName) {
    currentScreen = screenName;
    initSdkIfReady();
    if (window.VibeJam && initialized) {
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

  // =========================================================================
  // PERSONALIZED NARRATOR VOICE & RADIO SUBTITLES (REPLACES "RIN" WITH VIBEJAM NAME)
  // =========================================================================
  const VOICE_LINES_WITH_NAME = {
    intro: (head, name, tail) => [
      { url: head + 'intro_head.mp3', gap: 0.05 },
      { url: name, gap: 0.14 },
      { url: head + 'intro_tail.mp3', gap: 0 }
    ],
    zone_core: (head, name) => [
      { url: head + 'zone_core_head.mp3', gap: 0.05 },
      { url: name, gap: 0 }
    ],
    win: (head, name, tail) => [
      { url: head + 'win_head.mp3', gap: 0.05 },
      { url: name, gap: 0.14 },
      { url: head + 'win_tail.mp3', gap: 0 }
    ],
    dead: (head, name) => [
      { url: name, gap: 0.16 },
      { url: name, gap: 0.06 },
      { url: head + 'dead_tail.mp3', gap: 0 }
    ]
  };

  let manifestPromise = null;
  let manifestData = null;
  const clipCache = new Map();

  function loadNameManifest() {
    if (!manifestPromise) {
      manifestPromise = fetch('./assets/audio/voice_names/manifest.json')
        .then((r) => (r.ok ? r.json() : {}))
        .then((d) => { manifestData = d || {}; return manifestData; })
        .catch(() => { manifestData = {}; return manifestData; });
    }
    return manifestPromise;
  }

  function sanitizeDisplayCallName(raw) {
    const clean = String(raw || '')
      .replace(/[|@].*$/, '')
      .replace(/\s*[-–—].*$/, '')
      .trim();
    return (clean || 'Operativo').slice(0, 22);
  }

  function getPlayerCallName() {
    if (!player || !player.handle) return '';
    const h = String(player.handle).toLowerCase();
    if (manifestData && manifestData[h]) return manifestData[h];
    if (player.name) return sanitizeDisplayCallName(player.name);
    return sanitizeDisplayCallName(player.handle);
  }

  function getVoiceTag() {
    return player?.handle ? '@' + String(player.handle).toLowerCase() : '';
  }

  function formatRadioWho(translatedWho, rawWho) {
    if (!player?.handle) return translatedWho;
    if (rawWho === 'RIN' || String(translatedWho).toUpperCase() === 'RIN') {
      return getPlayerCallName().toUpperCase();
    }
    return translatedWho;
  }

  function formatRadioLine(line) {
    if (!player?.handle || typeof line !== 'string') return line;
    const callName = getPlayerCallName();
    return line.replace(/\bRin\b/g, callName);
  }

  function decodeAudioUrl(ctx, url) {
    const key = url;
    if (!clipCache.has(key)) {
      const p = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
        .then((ab) => ctx.decodeAudioData(ab))
        .catch(() => null);
      clipCache.set(key, p);
    }
    return clipCache.get(key);
  }

  function trimBounds(buf) {
    const ch = buf.getChannelData(0);
    const len = ch.length;
    const thr = 0.008;
    const pad = Math.floor(buf.sampleRate * 0.015);
    let s = 0;
    while (s < len && Math.abs(ch[s]) < thr) s++;
    let e = len - 1;
    while (e > s && Math.abs(ch[e]) < thr) e--;
    s = Math.max(0, s - pad);
    e = Math.min(len, e + pad + 1);
    return { start: s, end: Math.max(s + 1, e) };
  }

  function concatBuffers(ctx, segments) {
    const valid = segments.filter((s) => s.buf && s.buf.length > 0);
    if (!valid.length) return null;
    const sr = ctx.sampleRate || valid[0].buf.sampleRate || 24000;
    const ranges = valid.map((s) => ({ ...s, ...trimBounds(s.buf) }));
    let totalSamples = 0;
    for (const r of ranges) {
      totalSamples += (r.end - r.start) + Math.round((r.gap || 0) * sr);
    }
    if (totalSamples <= 0) return null;
    const out = ctx.createBuffer(1, totalSamples, sr);
    const dst = out.getChannelData(0);
    let offset = 0;
    for (const r of ranges) {
      const src = r.buf.getChannelData(0);
      const count = r.end - r.start;
      const fade = Math.min(Math.floor(sr * 0.006), Math.floor(count / 4));
      for (let i = 0; i < count && offset + i < totalSamples; i++) {
        let smp = src[r.start + i];
        if (fade > 0 && i < fade) smp *= i / fade;
        else if (fade > 0 && i >= count - fade) smp *= (count - 1 - i) / fade;
        dst[offset + i] = smp;
      }
      offset += count + Math.round((r.gap || 0) * sr);
    }
    return out;
  }

  async function buildPersonalizedVoice(lineKey, ctx, lang) {
    if (!player?.handle || !ctx || !VOICE_LINES_WITH_NAME[lineKey]) return null;
    const m = await loadNameManifest();
    const h = String(player.handle).toLowerCase();
    const nameUrl = (m && h in m)
      ? `./assets/audio/voice_names/${encodeURIComponent(h)}.mp3`
      : './assets/audio/voice_names/_default.mp3';
    const partsDir = lang === 'en' ? './assets/audio/voice/parts/' : './assets/audio/voice_pt/parts/';
    const plan = VOICE_LINES_WITH_NAME[lineKey](partsDir, nameUrl);
    const bufs = await Promise.all(plan.map((item) => decodeAudioUrl(ctx, item.url)));
    if (bufs.some((b) => !b)) return null;
    return concatBuffers(ctx, plan.map((item, idx) => ({ buf: bufs[idx], gap: item.gap })));
  }

  loadNameManifest();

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
    getVoiceTag,
    getPlayerCallName,
    formatRadioWho,
    formatRadioLine,
    buildPersonalizedVoice,
    syncCloudSave,
    _syncOnLogin: syncOnLogin,
    _mergeSaves: mergeSaves,
    _concatBuffers: concatBuffers,
    login: () => window.VibeJam?.login(),
    openReview: () => window.VibeJam?.openReview(),
    renderWidget
  };
})();
