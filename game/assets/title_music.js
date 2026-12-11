(function () {
  'use strict';

  // Menu theme music controller for HOLLOWCORE (auto-plays on menu screens, fades out in-game)
  const MENU_SCREENS = new Set(['title', 'shop', 'inventory', 'rankings', 'coop', 'settings', 'howto']);
  let audio = null;
  let started = false;
  let targetVol = 0;
  let fadeTimer = 0;

  function getTargetMusicVol() {
    let music = 0.8;
    try {
      const s = JSON.parse(localStorage.getItem('hollowcore.settings') || '{}');
      if (typeof s.music === 'number') music = Math.max(0, Math.min(1, s.music));
    } catch {}
    return music * 0.55;
  }

  function isMenuActive() {
    const active = document.querySelector('.screen.on');
    return !!(active && MENU_SCREENS.has(active.id));
  }

  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio('./assets/audio/music/title.mp3');
    audio.loop = true;
    audio.preload = 'auto';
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

  function syncMenuMusic() {
    const onMenu = isMenuActive();
    targetVol = onMenu ? getTargetMusicVol() : 0;
    const a = ensureAudio();
    if (onMenu && targetVol > 0.005) {
      if (a.paused) {
        const p = a.play();
        if (p && typeof p.then === 'function') {
          p.then(() => { started = true; }).catch(() => {});
        }
      }
    }
    if (!fadeTimer) {
      fadeTimer = setInterval(stepFade, 50);
    }
  }

  function unlockAndPlay() {
    if (started && audio && !audio.paused) return;
    syncMenuMusic();
  }

  window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
  window.addEventListener('keydown', unlockAndPlay, { passive: true });

  window.addEventListener('DOMContentLoaded', () => {
    const mo = new MutationObserver(syncMenuMusic);
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    // Periodically sync volume slider changes while in menu/settings
    setInterval(() => {
      if (isMenuActive() && audio && !audio.paused) {
        targetVol = getTargetMusicVol();
        if (!fadeTimer && Math.abs(audio.volume - targetVol) > 0.02) {
          fadeTimer = setInterval(stepFade, 50);
        }
      }
    }, 400);
    syncMenuMusic();
  });
})();
