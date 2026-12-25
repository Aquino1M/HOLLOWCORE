(function () {
  'use strict';

  const isStandalone = () =>
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  const isMobileLike = () =>
    matchMedia('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
    document.body.classList.contains('touch');

  const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  const isPt = () => (window.__HC_LANG?.get?.() || window.__HC_I18N?.lang || 'pt') === 'pt';

  let deferredPrompt = null;
  let installBtn = null;
  let toastEl = null;
  let toastTimer = 0;
  let autoFsDone = false;

  // Register lightweight SW so Chrome/Edge/Android/PC expose "Install App"
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  function showToast(msg, ms) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'hc-pwa-toast';
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;padding:8px 14px;background:rgba(4,16,17,.96);border:1px solid #86ffbe;color:#e8fff4;font-family:var(--mono,monospace);font-size:11px;letter-spacing:.08em;text-align:center;max-width:90vw;box-shadow:0 6px 24px rgba(0,0,0,.65);pointer-events:none;border-radius:3px';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.style.display = 'none'; }, ms || 4200);
  }

  async function enterMobileFullscreenLandscape() {
    if (!isMobileLike()) return;
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      }
      if (screen.orientation?.lock) {
        await screen.orientation.lock('landscape').catch(() => {});
      }
    } catch {}
  }

  // On mobile, enter fullscreen + lock landscape on the very first user gesture
  function onFirstMobileGesture() {
    if (autoFsDone || !isMobileLike()) return;
    autoFsDone = true;
    enterMobileFullscreenLandscape();
  }
  window.addEventListener('pointerdown', onFirstMobileGesture, { passive: true, once: true });
  window.addEventListener('touchend', onFirstMobileGesture, { passive: true, once: true });

  // Inject "GIRE O CELULAR" overlay for portrait mobile
  function ensureRotateOverlay() {
    if (document.getElementById('hc-rotate-lock')) return;
    const ov = document.createElement('div');
    ov.id = 'hc-rotate-lock';
    ov.innerHTML = `<div class="hc-rot-box"><b>↻</b><span>${isPt() ? 'GIRE O CELULAR PARA A HORIZONTAL' : 'ROTATE DEVICE TO LANDSCAPE'}</span><small>${isPt() ? 'Para tela cheia e melhor visualização' : 'For fullscreen and best view'}</small></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', () => enterMobileFullscreenLandscape());
  }

  // Capture browser install prompt (Android Chrome, Edge, Windows/Mac Desktop Chrome)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    syncInstallBtn();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) installBtn.style.display = 'none';
    showToast(isPt() ? '✓ App HOLLOWCORE instalado!' : '✓ HOLLOWCORE App installed!');
  });

  async function triggerInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const res = await deferredPrompt.userChoice;
        if (res?.outcome === 'accepted') deferredPrompt = null;
      } catch {}
      syncInstallBtn();
      return;
    }
    if (isIos()) {
      showToast(isPt() ? 'No iPhone/iPad: toque em Compartilhar (↑) → Adicionar à Tela de Início' : 'On iPhone/iPad: tap Share (↑) → Add to Home Screen', 5500);
      return;
    }
    showToast(isPt() ? 'No menu do navegador (⋮), clique em "Instalar app" ou "Adicionar à tela inicial"' : 'In the browser menu (⋮), click "Install app" or "Add to Home Screen"', 5200);
  }

  function syncInstallBtn() {
    const langBar = document.querySelector('#title .lang-quick');
    if (!langBar) return;
    if (isStandalone()) {
      if (installBtn) installBtn.style.display = 'none';
      return;
    }
    if (!installBtn) {
      installBtn = document.createElement('button');
      installBtn.type = 'button';
      installBtn.className = 'hc-install-top';
      installBtn.dataset.act = 'install';
      installBtn.title = isPt() ? 'Instalar app (sem barra de URL)' : 'Install app (fullscreen)';
      installBtn.textContent = isPt() ? '⬇ INSTALAR' : '⬇ INSTALL';
      installBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerInstall();
      });
      langBar.insertBefore(installBtn, langBar.firstChild);
    }
    installBtn.textContent = isPt() ? '⬇ INSTALAR' : '⬇ INSTALL';
    installBtn.style.display = '';
  }

  function boot() {
    ensureRotateOverlay();
    syncInstallBtn();
    // Try once in case #title .menu mounts slightly later
    let tries = 0;
    const t = setInterval(() => {
      syncInstallBtn();
      if (installBtn || ++tries > 20) clearInterval(t);
    }, 300);
  }

  window.__HC_PWA = {
    install: triggerInstall,
    enterFullscreenLandscape: enterMobileFullscreenLandscape,
    isStandalone
  };

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
