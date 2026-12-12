(function () {
  'use strict';

  const VJ_STORAGE_KEY = 'hollowcore.vjGameId';
  const VJ_OWNER_KEY = 'hollowcore.vjOwner';
  const LOCAL_ACC_KEY = 'hollowcore.hcAccount';
  const DEFAULT_GAME_ID = 'vj_31c7fb264f5c';

  const SB_URL = 'https://dpykskkpgskccpydzotm.supabase.co';
  const SB_KEY = 'sb_publishable_iFKHvaNLMyMC0YdrbmqOGQ_iE_Lkbpl';

  let gameId = loadGameId();
  let initialized = false;
  let player = null;
  let localAccount = loadLocalAccount();
  let playtime = null;
  let currentScreen = 'boot';
  let lastLang = getLang();
  let cloudStatus = ''; // '', 'loading', 'saving', 'synced', 'offline'
  let syncTimer = null;
  let cloudReadyForHandle = '';
  let welcomedHandle = '';
  try { welcomedHandle = sessionStorage.getItem('hc_vj_welcomed') || ''; } catch {}

  function loadLocalAccount() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_ACC_KEY) || 'null');
      if (raw && typeof raw.handle === 'string' && raw.handle.startsWith('hc_') && raw.name && raw.hash) {
        return raw;
      }
    } catch {}
    return null;
  }

  function saveLocalAccount(acc) {
    localAccount = acc || null;
    try {
      if (acc) localStorage.setItem(LOCAL_ACC_KEY, JSON.stringify(acc));
      else localStorage.removeItem(LOCAL_ACC_KEY);
    } catch {}
  }

  function getActiveHandle() {
    return player?.handle || localAccount?.handle || '';
  }

  function escHtml(s) {
    return String(s || '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function hashPass(salt, pass) {
    const raw = `${salt}:${pass}`;
    try {
      if (crypto?.subtle?.digest) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {}
    // Fallback hash only if SubtleCrypto is unavailable on non-HTTPS LAN origin
    let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 0x01000193);
      h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }

  function randomSalt() {
    const arr = new Uint8Array(8);
    if (crypto?.getRandomValues) crypto.getRandomValues(arr);
    else for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function playVjWelcomeVoice() {
    const lang = getLang();
    const url = `./assets/audio/${lang === 'en' ? 'voice' : 'voice_pt'}/vj_welcome.mp3`;
    let vol = 1;
    try {
      const s = JSON.parse(localStorage.getItem('hollowcore.settings') || '{}');
      if (typeof s.voice === 'number') vol = Math.max(0, Math.min(1, s.voice));
    } catch {}
    if (vol <= 0.01) return;
    const speakFallback = () => {
      try {
        if (typeof speechSynthesis === 'undefined') return;
        const u = new SpeechSynthesisUtterance(lang === 'en' ? 'Logged into VibeJam. Welcome!' : 'Logado no VibeJam. Bem-vindo!');
        u.lang = lang === 'en' ? 'en-US' : 'pt-BR';
        u.volume = vol;
        speechSynthesis.speak(u);
      } catch {}
    };
    try {
      const a = new Audio(url);
      a.volume = vol;
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          const retry = () => {
            window.removeEventListener('pointerdown', retry);
            a.play().catch(speakFallback);
          };
          window.addEventListener('pointerdown', retry, { once: true });
        });
      }
    } catch {
      speakFallback();
    }
  }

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
    const payloadSave = { ...saveData };
    // Preserve _auth inside save_data on incremental saves for local HOLLOWCORE accounts
    if (String(handle).startsWith('hc_') && localAccount?.handle === handle && !payloadSave._auth) {
      payloadSave._auth = {
        v: 1,
        user: localAccount.name,
        salt: localAccount.salt,
        hash: localAccount.hash
      };
    }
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
        save_data: payloadSave,
        credits: Number(payloadSave.credits) || 500,
        best_score: Number(payloadSave.bestScore) || 0,
        updated_at: new Date().toISOString()
      }),
      keepalive: true
    });
    return res.ok;
  }

  function hasGuestProgress(local) {
    if (!local) return false;
    const hasUpgrade = Object.values(local.powerLevels || {}).some((lv) => Number(lv) > 1);
    return (
      (local.bestScore || 0) > 0 ||
      (local.bestFloor || 0) > 0 ||
      (local.credits || 500) !== 500 ||
      (local.owned?.length || 0) > 3 ||
      (local.ownedSkins?.length || 0) > 1 ||
      hasUpgrade ||
      (local.activeSkin && local.activeSkin !== 'rin_classic')
    );
  }

  function mergeSaves(cloud, local) {
    const owned = [...new Set([...(cloud.owned || []), ...(local.owned || [])])];
    const ownedSkins = [...new Set([...(cloud.ownedSkins || []), ...(local.ownedSkins || [])])];
    const powerLevels = { ...(cloud.powerLevels || {}) };
    for (const [k, v] of Object.entries(local.powerLevels || {})) {
      powerLevels[k] = Math.max(Number(powerLevels[k]) || 1, Number(v) || 1);
    }
    return {
      ...cloud,
      credits: Math.max(cloud.credits ?? 500, local.credits ?? 500),
      bestScore: Math.max(cloud.bestScore ?? 0, local.bestScore ?? 0),
      bestFloor: Math.max(cloud.bestFloor ?? 0, local.bestFloor ?? 0),
      owned,
      ownedSkins,
      powerLevels,
      slots: Array.isArray(cloud.slots) && cloud.slots.length === 3 ? cloud.slots : local.slots,
      activeSkin: cloud.activeSkin && cloud.activeSkin !== 'rin_classic' ? cloud.activeSkin : local.activeSkin,
      coopName: cloud.coopName || local.coopName,
      lang: cloud.lang || local.lang,
      updatedAt: Date.now()
    };
  }

  async function syncOnLogin(handle, profileObj) {
    if (!handle) return;
    pushAccountRecord(profileObj || player || localAccount || { handle }, playtime?.seconds || 0);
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
        const dispHandle = String(profileObj?.name || handle.replace(/^hc_/, '')).toUpperCase().slice(0, 16);
        if (!curName || /^OPERATIVO(-\d+)?$/i.test(curName)) {
          localStorage.setItem('hollowcore.coopName', dispHandle);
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
    const handle = getActiveHandle();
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
          if (prevH !== p.handle) {
            syncOnLogin(p.handle, p);
            if (welcomedHandle !== p.handle) {
              welcomedHandle = p.handle;
              try { sessionStorage.setItem('hc_vj_welcomed', p.handle); } catch {}
              playVjWelcomeVoice();
            }
          }
        } else {
          cloudReadyForHandle = '';
          cloudStatus = '';
          welcomedHandle = '';
          try { sessionStorage.removeItem('hc_vj_welcomed'); localStorage.removeItem(VJ_OWNER_KEY); } catch {}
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
    initSdkIfReady();
    const box = document.querySelector('#title #vj-title-card');
    if (box) box.style.display = 'none';
    window.__HC_SHOP?.refreshTitleMeta?.();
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

  // =========================================================================
  // LOCAL HOLLOWCORE ACCOUNT (REGISTER / LOGIN WITHOUT VIBEJAM + CACHE TRANSFER)
  // shortcut: client-side salted SHA-256 check on hc_saves; upgrade to Supabase Auth / SECURITY DEFINER RPC when DB access is open
  // =========================================================================
  function cleanAccountUser(raw) {
    return String(raw || '').trim().replace(/\s+/g, '');
  }

  async function fetchAccountMeta(handle) {
    try {
      const res = await fetch(`${SB_URL}/rest/v1/hc_accounts?vj_handle=eq.${encodeURIComponent(handle)}&select=vj_handle,display_name&limit=1`, {
        headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
        cache: 'no-store'
      });
      if (!res.ok) return null;
      const rows = await res.json();
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    } catch {
      return null;
    }
  }

  async function registerLocalAccount(username, password) {
    const pt = getLang() === 'pt';
    const user = cleanAccountUser(username);
    if (!/^[a-zA-Z0-9_.-]{3,18}$/.test(user)) {
      return { ok: false, error: pt ? 'Usuário deve ter 3-18 caracteres (letras, números, _ . -).' : 'Username must be 3-18 chars (letters, numbers, _ . -).' };
    }
    if (String(password || '').length < 4) {
      return { ok: false, error: pt ? 'Senha deve ter pelo menos 4 caracteres.' : 'Password must be at least 4 characters.' };
    }
    const hcHandle = 'hc_' + user.toLowerCase();
    try {
      const [existingSave, existingAcc] = await Promise.all([fetchCloudSave(hcHandle), fetchAccountMeta(hcHandle)]);
      if (existingSave || existingAcc) {
        return { ok: false, error: pt ? 'Esse usuário já existe. Use a aba Entrar.' : 'Username already taken. Please sign in.' };
      }
      const salt = randomSalt();
      const hash = await hashPass(salt, String(password));
      const shop = window.__HC_SHOP;
      const localSave = shop?.exportSave ? shop.exportSave() : {};
      const coopNick = user.toUpperCase().slice(0, 16);
      const savePayload = {
        ...localSave,
        coopName: localSave.coopName && !/^OPERATIVO(-\d+)?$/i.test(localSave.coopName) ? localSave.coopName : coopNick,
        _auth: { v: 1, user, salt, hash }
      };

      const accObj = { handle: hcHandle, name: user, salt, hash, title: 'CONTA HOLLOWCORE' };
      saveLocalAccount(accObj);
      try {
        localStorage.setItem(VJ_OWNER_KEY, hcHandle);
        const curName = localStorage.getItem('hollowcore.coopName') || '';
        if (!curName || /^OPERATIVO(-\d+)?$/i.test(curName)) {
          localStorage.setItem('hollowcore.coopName', coopNick);
        }
      } catch {}

      await pushAccountRecord(accObj, 0);
      const pushed = await pushCloudSave(hcHandle, savePayload);
      if (!pushed) {
        saveLocalAccount(null);
        return { ok: false, error: pt ? 'Erro ao salvar na nuvem. Tente novamente.' : 'Cloud save failed. Try again.' };
      }

      cloudReadyForHandle = hcHandle;
      cloudStatus = 'synced';
      if (shop?.importSave) shop.importSave(savePayload);
      renderWidget();
      return { ok: true, handle: hcHandle, name: user, transferred: hasGuestProgress(localSave) };
    } catch (e) {
      return { ok: false, error: pt ? 'Falha de conexão com o servidor.' : 'Server connection error.' };
    }
  }

  async function loginLocalAccount(username, password) {
    const pt = getLang() === 'pt';
    const user = cleanAccountUser(username);
    if (!user || !password) {
      return { ok: false, error: pt ? 'Preencha usuário e senha.' : 'Fill in username and password.' };
    }
    const hcHandle = 'hc_' + user.toLowerCase();
    try {
      const row = await fetchCloudSave(hcHandle);
      const auth = row?.save_data?._auth;
      if (!row || !auth || !auth.salt || !auth.hash) {
        return { ok: false, error: pt ? 'Conta não encontrada.' : 'Account not found.' };
      }
      const check = await hashPass(auth.salt, String(password));
      if (check !== auth.hash) {
        return { ok: false, error: pt ? 'Senha incorreta.' : 'Incorrect password.' };
      }
      const accObj = { handle: hcHandle, name: auth.user || user, salt: auth.salt, hash: auth.hash, title: 'CONTA HOLLOWCORE' };
      saveLocalAccount(accObj);
      await syncOnLogin(hcHandle, accObj);
      renderWidget();
      return { ok: true, handle: hcHandle, name: accObj.name };
    } catch {
      return { ok: false, error: pt ? 'Falha ao conectar ao servidor.' : 'Failed to connect to server.' };
    }
  }

  let authModalEl = null;
  function closeAuthModal() {
    if (authModalEl) authModalEl.classList.remove('on');
  }

  function openAuthModal(defaultTab = 'register') {
    const pt = getLang() === 'pt';
    if (!authModalEl) {
      authModalEl = document.createElement('div');
      authModalEl.id = 'hc-auth-modal';
      authModalEl.innerHTML = `
        <form class="hc-auth-card" novalidate>
          <div class="hc-auth-hdr">
            <span class="hc-auth-title"></span>
            <button type="button" class="hc-auth-close" aria-label="Fechar">✕</button>
          </div>
          <div class="hc-auth-tabs">
            <button type="button" class="hc-auth-tab" data-tab="register"></button>
            <button type="button" class="hc-auth-tab" data-tab="login"></button>
          </div>
          <div class="hc-auth-fld">
            <label for="hc-auth-user"></label>
            <input type="text" id="hc-auth-user" class="hc-auth-in" maxlength="18" autocomplete="username">
          </div>
          <div class="hc-auth-fld">
            <label for="hc-auth-pass"></label>
            <input type="password" id="hc-auth-pass" class="hc-auth-in" maxlength="40" autocomplete="current-password">
          </div>
          <div class="hc-auth-fld hc-auth-cfwrap">
            <label for="hc-auth-pass2"></label>
            <input type="password" id="hc-auth-pass2" class="hc-auth-in" maxlength="40" autocomplete="new-password">
          </div>
          <div class="hc-auth-note"></div>
          <div class="hc-auth-err"></div>
          <button type="submit" class="hc-auth-submit"></button>
        </form>`;
      document.body.appendChild(authModalEl);
      authModalEl.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.code === 'Escape') closeAuthModal();
      });
      authModalEl.addEventListener('click', (e) => {
        if (e.target === authModalEl) closeAuthModal();
      });
      authModalEl.querySelector('.hc-auth-close').addEventListener('click', closeAuthModal);
      authModalEl.querySelectorAll('.hc-auth-tab').forEach((b) => {
        b.addEventListener('click', () => setTab(b.dataset.tab));
      });
      authModalEl.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const mode = authModalEl.dataset.tab || 'register';
        const errEl = authModalEl.querySelector('.hc-auth-err');
        const subBtn = authModalEl.querySelector('.hc-auth-submit');
        const u = authModalEl.querySelector('#hc-auth-user').value;
        const p1 = authModalEl.querySelector('#hc-auth-pass').value;
        const p2 = authModalEl.querySelector('#hc-auth-pass2').value;
        const isPtNow = getLang() === 'pt';
        errEl.textContent = '';
        if (mode === 'register' && p1 !== p2) {
          errEl.textContent = isPtNow ? 'As senhas não coincidem.' : 'Passwords do not match.';
          return;
        }
        subBtn.disabled = true;
        const res = mode === 'register' ? await registerLocalAccount(u, p1) : await loginLocalAccount(u, p1);
        subBtn.disabled = false;
        if (!res.ok) {
          errEl.textContent = res.error || (isPtNow ? 'Erro.' : 'Error.');
          return;
        }
        closeAuthModal();
      });
    }

    const setTab = (tab) => {
      const mode = tab === 'login' ? 'login' : 'register';
      const isPtNow = getLang() === 'pt';
      authModalEl.dataset.tab = mode;
      authModalEl.querySelector('.hc-auth-title').textContent = isPtNow ? 'CONTA HOLLOWCORE · NUVEM' : 'HOLLOWCORE ACCOUNT · CLOUD';
      const tabs = authModalEl.querySelectorAll('.hc-auth-tab');
      tabs[0].textContent = isPtNow ? 'CRIAR CONTA' : 'CREATE ACCOUNT';
      tabs[1].textContent = isPtNow ? 'ENTRAR' : 'SIGN IN';
      tabs.forEach((b) => b.classList.toggle('on', b.dataset.tab === mode));

      const labs = authModalEl.querySelectorAll('.hc-auth-fld label');
      labs[0].textContent = isPtNow ? 'USUÁRIO (3-18 LETRAS/NÚMEROS)' : 'USERNAME (3-18 CHARS)';
      labs[1].textContent = isPtNow ? 'SENHA (MÍN. 4 CARACTERES)' : 'PASSWORD (MIN 4 CHARS)';
      labs[2].textContent = isPtNow ? 'CONFIRMAR SENHA' : 'CONFIRM PASSWORD';
      authModalEl.querySelector('#hc-auth-user').placeholder = isPtNow ? 'Ex: aquino_br' : 'e.g. aquino_br';
      authModalEl.querySelector('.hc-auth-cfwrap').style.display = mode === 'register' ? 'flex' : 'none';

      const shop = window.__HC_SHOP;
      const hasProg = shop?.exportSave ? hasGuestProgress(shop.exportSave()) : false;
      const noteEl = authModalEl.querySelector('.hc-auth-note');
      if (mode === 'register') {
        noteEl.textContent = isPtNow
          ? (hasProg ? 'Seu cache atual (créditos, skins, poderes e recorde) será transferido automaticamente para a nova conta.' : 'Seu progresso será salvo na nuvem automaticamente para jogar em qualquer navegador.')
          : (hasProg ? 'Your current browser cache (credits, skins, powers and high score) will transfer to this new account.' : 'Your progress will sync to the cloud across browsers.');
      } else {
        noteEl.textContent = isPtNow
          ? 'Entre com seu usuário e senha para carregar seu progresso salvo na nuvem.'
          : 'Sign in with your username and password to load your cloud save.';
      }
      authModalEl.querySelector('.hc-auth-err').textContent = '';
      authModalEl.querySelector('.hc-auth-submit').textContent = mode === 'register'
        ? (isPtNow ? 'CRIAR CONTA E SALVAR CACHE' : 'CREATE ACCOUNT & SYNC CACHE')
        : (isPtNow ? 'ENTRAR NA CONTA' : 'SIGN IN');
    };

    authModalEl.querySelector('#hc-auth-pass').value = '';
    authModalEl.querySelector('#hc-auth-pass2').value = '';
    setTab(defaultTab);
    authModalEl.classList.add('on');
    setTimeout(() => authModalEl.querySelector('#hc-auth-user')?.focus(), 40);
  }

  window.addEventListener('DOMContentLoaded', () => {
    initSdkIfReady();
    if (!player?.handle && localAccount?.handle) {
      syncOnLogin(localAccount.handle, localAccount);
    }
    renderWidget();
  });

  async function logout() {
    const h = getActiveHandle();
    const wasCloudAccount = !!h;
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
      const shop = window.__HC_SHOP;
      if (h && shop?.exportSave) {
        try { await pushCloudSave(h, shop.exportSave()); } catch {}
      }
    }
    window.VibeJam?.logout?.();
    saveLocalAccount(null);
    player = null;
    playtime = null;
    cloudReadyForHandle = '';
    cloudStatus = '';
    welcomedHandle = '';
    try { sessionStorage.removeItem('hc_vj_welcomed'); localStorage.removeItem(VJ_OWNER_KEY); } catch {}
    if (wasCloudAccount) window.__HC_SHOP?.resetToGuest?.();
    renderWidget();
  }

  window.__HC_VJ = {
    onScreen,
    setGameId: saveGameId,
    getGameId: () => gameId,
    get player() { return player; },
    get playtime() { return playtime; },
    getPlayer: () => player,
    getLocalAccount: () => localAccount,
    getAccountHandle: getActiveHandle,
    getCloudStatus: () => cloudStatus,
    getPlaytime: () => playtime,
    getVoiceTag,
    getPlayerCallName,
    formatRadioWho,
    formatRadioLine,
    buildPersonalizedVoice,
    playWelcomeVoice: playVjWelcomeVoice,
    syncCloudSave,
    registerLocalAccount,
    loginLocalAccount,
    openAuthModal,
    closeAuthModal,
    _syncOnLogin: syncOnLogin,
    _mergeSaves: mergeSaves,
    _concatBuffers: concatBuffers,
    login: () => { initSdkIfReady(); return window.VibeJam?.login(); },
    logout,
    openReview: () => window.VibeJam?.openReview(),
    renderWidget
  };
})();
