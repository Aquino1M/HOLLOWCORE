(function () {
  'use strict';

  // Lightweight menu music controller (observes ONLY .screen elements, zero callbacks during gameplay)
  const MENU_IDS = ['title', 'shop', 'inventory', 'rankings', 'coop', 'settings', 'howto'];
  let audio = null;
  let started = false;
  let lastOnMenu = null;
  let targetVol = 0;
  let fadeTimer = 0;
  let settingsVolTimer = 0;

  function getTargetMusicVol() {
    let music = 0.8;
    try {
      const s = JSON.parse(localStorage.getItem('hollowcore.settings') || '{}');
      if (typeof s.music === 'number') music = Math.max(0, Math.min(1, s.music));
    } catch {}
    return music * 0.55;
  }

  function isMenuActive() {
    for (const id of MENU_IDS) {
      const el = document.getElementById(id);
      if (el && el.classList.contains('on')) return true;
    }
    return false;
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
      }, 400);
    } else if (!inSettings && settingsVolTimer) {
      clearInterval(settingsVolTimer);
      settingsVolTimer = 0;
    }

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
    if (!isMenuActive()) return;
    if (started && audio && !audio.paused) return;
    syncMenuMusic(true);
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
    syncMenuMusic(true);
  }

  window.addEventListener('DOMContentLoaded', attachScreenObservers);
})();
