(function () {
  'use strict';

  // Menu music (title.mp3) + lightweight procedural Web Audio ambient soundtrack during gameplay
  const MENU_IDS = ['title', 'shop', 'inventory', 'rankings', 'coop', 'settings', 'howto'];
  let audio = null;
  let started = false;
  let lastOnMenu = null;
  let targetVol = 0;
  let fadeTimer = 0;
  let settingsVolTimer = 0;

  // Procedural dark sci-fi ambient synth for gameplay (0 extra downloads, runs on audio thread)
  let ambCtx = null;
  let ambMaster = null;
  let ambTimer = 0;
  let ambStep = 0;
  let ambActive = false;
  const BASS_NOTES = [55, 55, 65.41, 55, 49, 49, 55, 43.65]; // A1, C2, G1, F1 dark sci-fi progression
  const PAD_FREQS = [110, 130.81, 164.81]; // Am pad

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

  function isMenuActive() {
    for (const id of MENU_IDS) {
      const el = document.getElementById(id);
      if (el && el.classList.contains('on')) return true;
    }
    return false;
  }

  function isGamePlaying() {
    if (isMenuActive()) return false;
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
      const lp = ambCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;
      lp.Q.value = 0.8;
      ambMaster.connect(lp);
      lp.connect(ambCtx.destination);

      // Warm subtle drone pad
      for (let i = 0; i < PAD_FREQS.length; i++) {
        const osc = ambCtx.createOscillator();
        const g = ambCtx.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = PAD_FREQS[i];
        osc.detune.value = (i - 1) * 7;
        g.gain.value = i === 0 ? 0.045 : 0.032;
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
    if (!ambCtx || !ambMaster || !ambActive) return;
    const bossOn = !!document.querySelector('.bossbar.on');
    const now = ambCtx.currentTime;
    const freq = BASS_NOTES[ambStep % BASS_NOTES.length];
    ambStep++;

    // Deep tactical bass pulse
    const osc = ambCtx.createOscillator();
    const g = ambCtx.createGain();
    osc.type = bossOn ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const peak = bossOn ? 0.12 : 0.085;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (bossOn ? 0.34 : 0.55));
    osc.connect(g);
    g.connect(ambMaster);
    osc.start(now);
    osc.stop(now + 0.62);

    // Subtle high synth tick on boss or alternate beats
    if (bossOn || (ambStep % 2 === 0)) {
      const hi = ambCtx.createOscillator();
      const hg = ambCtx.createGain();
      hi.type = 'sine';
      hi.frequency.setValueAtTime(freq * (bossOn ? 6 : 4), now);
      hg.gain.setValueAtTime(0.0001, now);
      hg.gain.exponentialRampToValueAtTime(bossOn ? 0.028 : 0.015, now + 0.01);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      hi.connect(hg);
      hg.connect(ambMaster);
      hi.start(now);
      hi.stop(now + 0.2);
    }
  }

  function syncAmbient() {
    const play = isGamePlaying();
    const vol = getMusicSetting() * 0.42;
    const shouldRun = play && vol > 0.005;

    if (shouldRun && !ambActive) {
      if (!ensureAmbient()) return;
      if (ambCtx.state === 'suspended') {
        ambCtx.resume().catch(() => {});
      }
      ambActive = true;
      ambMaster.gain.setTargetAtTime(vol, ambCtx.currentTime, 0.45);
      if (!ambTimer) {
        schedulePulse();
        ambTimer = setInterval(schedulePulse, 480);
      }
    } else if (shouldRun && ambActive && ambCtx && ambMaster) {
      if (ambCtx.state === 'suspended') ambCtx.resume().catch(() => {});
      ambMaster.gain.setTargetAtTime(vol, ambCtx.currentTime, 0.25);
    } else if (!shouldRun && ambActive) {
      ambActive = false;
      if (ambCtx && ambMaster) {
        ambMaster.gain.setTargetAtTime(0, ambCtx.currentTime, 0.28);
      }
      if (ambTimer) {
        clearInterval(ambTimer);
        ambTimer = 0;
      }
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
    if (!audio) return;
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
    const onMenu = isMenuActive();
    const inSettings = !!document.querySelector('#settings.on');

    if (inSettings && !settingsVolTimer) {
      settingsVolTimer = setInterval(() => {
        if (!document.querySelector('#settings.on')) {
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

  function unlockAndPlay() {
    if (isMenuActive()) {
      if (!started || !audio || audio.paused) syncMenuMusic(true);
    } else if (isGamePlaying()) {
      syncAmbient();
    }
  }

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
    sync: () => { syncMenuMusic(true); syncAmbient(); }
  };

  window.addEventListener('DOMContentLoaded', attachScreenObservers);
})();
