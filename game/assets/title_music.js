(function () {
  'use strict';

  // Menu music (title.mp3) + procedural Web Audio ambient soundtrack per biome/floor
  // Pauses cleanly when tab is hidden (document.hidden) to save CPU/battery.
  const MENU_IDS = ['title', 'shop', 'inventory', 'rankings', 'coop', 'settings', 'howto'];
  let audio = null;
  let started = false;
  let lastOnMenu = null;
  let targetVol = 0;
  let fadeTimer = 0;
  let settingsVolTimer = 0;

  let ambCtx = null;
  let ambMaster = null;
  let ambFilter = null;
  let ambTimer = 0;
  let ambStep = 0;
  let ambActive = false;
  let lastBiome = -1;

  // Per-biome dark sci-fi progressions: Submerso (B1-B3), Servidores (B4-B6), Núcleo (B7-B9)
  const BIOMES = [
    { bass: [55, 55, 65.41, 55, 49, 49, 55, 43.65], pad: [110, 130.81, 164.81], tempo: 500, cutoff: 580 }, // A minor
    { bass: [65.41, 65.41, 77.78, 65.41, 58.27, 58.27, 65.41, 51.91], pad: [130.81, 155.56, 196], tempo: 440, cutoff: 700 }, // C minor
    { bass: [43.65, 43.65, 51.91, 43.65, 49, 49, 43.65, 38.89], pad: [87.31, 103.83, 130.81], tempo: 380, cutoff: 820 } // F minor (urgent)
  ];

  function getMusicSetting() {
    let music = 0.8;
    try {
      const s = JSON.parse(localStorage.getItem('hollowcore.settings') || '{}');
      if (typeof s.music === 'number') music = Math.max(0, Math.min(1, s.music));
    } catch {}
    return music;
  }

  function getTargetMusicVol() {
    return getMusicSetting() * 0.55;
  }

  function getBiomeIdx() {
    const d = window.__HC_GAME?.()?.depth || 1;
    if (d <= 3) return 0;
    if (d <= 6) return 1;
    return 2;
  }

  function isMenuActive() {
    for (const id of MENU_IDS) {
      const el = document.getElementById(id);
      if (el && el.classList.contains('on')) return true;
    }
    return false;
  }

  function isGamePlaying() {
    if (document.hidden || isMenuActive()) return false;
    const hud = document.querySelector('.hud');
    return !!(hud && hud.classList.contains('on'));
  }

  function ensureAmbient() {
    if (ambCtx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ambCtx = new AC();
      ambMaster = ambCtx.createGain();
      ambMaster.gain.value = 0;
      ambFilter = ambCtx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 580;
      ambFilter.Q.value = 0.8;
      ambMaster.connect(ambFilter);
      ambFilter.connect(ambCtx.destination);

      const p0 = BIOMES[0].pad;
      for (let i = 0; i < p0.length; i++) {
        const osc = ambCtx.createOscillator();
        const g = ambCtx.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = p0[i];
        osc.detune.value = (i - 1) * 7;
        g.gain.value = i === 0 ? 0.042 : 0.03;
        osc.connect(g);
        g.connect(ambMaster);
        osc.start();
      }
      return true;
    } catch {
      return false;
    }
  }

  function schedulePulse() {
    if (!ambCtx || !ambMaster || !ambActive || document.hidden) return;
    const bIdx = getBiomeIdx();
    const biome = BIOMES[bIdx];
    if (bIdx !== lastBiome) {
      lastBiome = bIdx;
      if (ambFilter) ambFilter.frequency.setTargetAtTime(biome.cutoff, ambCtx.currentTime, 0.4);
      // Restart interval at new biome tempo
      if (ambTimer) {
        clearInterval(ambTimer);
        ambTimer = setInterval(schedulePulse, biome.tempo);
      }
    }
    const bossOn = !!document.querySelector('.bossbar.on');
    const now = ambCtx.currentTime;
    const freq = biome.bass[ambStep % biome.bass.length];
    ambStep++;

    const osc = ambCtx.createOscillator();
    const g = ambCtx.createGain();
    osc.type = bossOn ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const peak = bossOn ? 0.12 : 0.085;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (bossOn ? 0.30 : 0.50));
    osc.connect(g);
    g.connect(ambMaster);
    osc.start(now);
    osc.stop(now + 0.58);

    if (bossOn || (ambStep % 2 === 0)) {
      const hi = ambCtx.createOscillator();
      const hg = ambCtx.createGain();
      hi.type = 'sine';
      hi.frequency.setValueAtTime(freq * (bossOn ? 6 : 4), now);
      hg.gain.setValueAtTime(0.0001, now);
      hg.gain.exponentialRampToValueAtTime(bossOn ? 0.03 : 0.015, now + 0.01);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      hi.connect(hg);
      hg.connect(ambMaster);
      hi.start(now);
      hi.stop(now + 0.18);
    }
  }

  function stopAmbientTimers() {
    if (ambTimer) {
      clearInterval(ambTimer);
      ambTimer = 0;
    }
    if (ambCtx && ambMaster) {
      ambMaster.gain.setTargetAtTime(0, ambCtx.currentTime, 0.22);
    }
  }

  function syncAmbient() {
    const play = isGamePlaying();
    const vol = getMusicSetting() * 0.42;
    const shouldRun = play && vol > 0.005;

    if (shouldRun && !ambActive) {
      if (!ensureAmbient()) return;
      if (ambCtx.state === 'suspended') ambCtx.resume().catch(() => {});
      ambActive = true;
      lastBiome = getBiomeIdx();
      ambMaster.gain.setTargetAtTime(vol, ambCtx.currentTime, 0.4);
      if (!ambTimer) {
        schedulePulse();
        ambTimer = setInterval(schedulePulse, BIOMES[lastBiome].tempo);
      }
    } else if (shouldRun && ambActive && ambCtx && ambMaster) {
      if (ambCtx.state === 'suspended') ambCtx.resume().catch(() => {});
      ambMaster.gain.setTargetAtTime(vol, ambCtx.currentTime, 0.25);
    } else if (!shouldRun && ambActive) {
      ambActive = false;
      stopAmbientTimers();
    }
  }

  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio('./assets/audio/music/title.mp3');
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0;
    return audio;
  }

  function stepFade() {
    if (!audio || document.hidden) {
      if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = 0; }
      return;
    }
    const diff = targetVol - audio.volume;
    if (Math.abs(diff) < 0.015) {
      audio.volume = targetVol;
      if (targetVol === 0 && !audio.paused) audio.pause();
      clearInterval(fadeTimer);
      fadeTimer = 0;
      return;
    }
    audio.volume = Math.max(0, Math.min(1, audio.volume + diff * 0.22));
  }

  function syncMenuMusic(force) {
    const onMenu = !document.hidden && isMenuActive();
    const inSettings = !document.hidden && !!document.querySelector('#settings.on');

    if (inSettings && !settingsVolTimer) {
      settingsVolTimer = setInterval(() => {
        if (document.hidden || !document.querySelector('#settings.on')) {
          clearInterval(settingsVolTimer);
          settingsVolTimer = 0;
          return;
        }
        if (audio && !audio.paused) {
          targetVol = getTargetMusicVol();
          if (!fadeTimer && Math.abs(audio.volume - targetVol) > 0.02) {
            fadeTimer = setInterval(stepFade, 60);
          }
        }
        syncAmbient();
      }, 400);
    } else if (!inSettings && settingsVolTimer) {
      clearInterval(settingsVolTimer);
      settingsVolTimer = 0;
    }

    syncAmbient();

    if (!force && onMenu === lastOnMenu && (started || !onMenu)) return;
    lastOnMenu = onMenu;
    targetVol = onMenu ? getTargetMusicVol() : 0;

    if (!onMenu && !audio) return;
    const a = ensureAudio();
    if (onMenu && targetVol > 0.005 && a.paused) {
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { started = true; }).catch(() => {});
      }
    }
    if (!fadeTimer) {
      fadeTimer = setInterval(stepFade, 60);
    }
  }

  // Smart preload of most-used SFX after first user gesture (zero first-shot lag)
  let sfxWarmed = false;
  function warmCoreSfx() {
    if (sfxWarmed) return;
    sfxWarmed = true;
    const core = ['hornet_1.mp3', 'kestrel_1.mp3', 'breaker_1.mp3', 'hit_robot_1.mp3', 'boom_1.mp3'];
    for (const fn of core) {
      try { fetch(`./assets/audio/sfx/${fn}`, { priority: 'low' }).catch(() => {}); } catch {}
    }
  }

  function unlockAndPlay() {
    warmCoreSfx();
    if (isMenuActive()) {
      if (!started || !audio || audio.paused) syncMenuMusic(true);
    } else if (isGamePlaying()) {
      syncAmbient();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopAmbientTimers();
      ambActive = false;
      if (audio && !audio.paused) audio.pause();
      if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = 0; }
      if (settingsVolTimer) { clearInterval(settingsVolTimer); settingsVolTimer = 0; }
    } else {
      syncMenuMusic(true);
    }
  });

  window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
  window.addEventListener('keydown', unlockAndPlay, { passive: true });

  function attachScreenObservers() {
    const els = MENU_IDS.map((id) => document.getElementById(id)).filter(Boolean);
    if (els.length < 4) {
      setTimeout(attachScreenObservers, 250);
      return;
    }
    const mo = new MutationObserver(() => syncMenuMusic(false));
    for (const el of els) {
      mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    const hudCheck = setInterval(() => {
      const hud = document.querySelector('.hud');
      if (hud) {
        mo.observe(hud, { attributes: true, attributeFilter: ['class'] });
        clearInterval(hudCheck);
        syncAmbient();
      }
    }, 300);
    syncMenuMusic(true);
  }

  window.__HC_MUSIC = {
    get ambientActive() { return ambActive; },
    get biome() { return getBiomeIdx(); },
    sync: () => { syncMenuMusic(true); syncAmbient(); },
    setVolume: () => { syncMenuMusic(true); syncAmbient(); }
  };

  window.addEventListener('DOMContentLoaded', attachScreenObservers);
})();
