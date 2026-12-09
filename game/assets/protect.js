(() => {
  'use strict';

  const isEditable = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
  };

  const block = (e) => {
    if (e.cancelable !== false) e.preventDefault();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    else if (typeof e.stopPropagation === 'function') e.stopPropagation();
    return false;
  };

  window.addEventListener('keydown', (e) => {
    const mod = !!(e.ctrlKey || e.metaKey);
    const code = e.code || '';
    const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';

    // Never interfere with normal gameplay keys (e.g. WASD 'KeyS') when Ctrl/Cmd is not held.
    if (code === 'F12' || e.keyCode === 123) return block(e);
    if (!mod) return;

    if (code === 'KeyS' || key === 's') return block(e);
    if (code === 'KeyU' || key === 'u') return block(e);
    if (code === 'KeyP' || key === 'p') return block(e);

    if (e.shiftKey && (
      code === 'KeyI' || code === 'KeyJ' || code === 'KeyC' ||
      key === 'i' || key === 'j' || key === 'c'
    )) {
      return block(e);
    }

    if (!isEditable(e.target) && (code === 'KeyC' || code === 'KeyA' || key === 'c' || key === 'a')) {
      return block(e);
    }
  }, { capture: true });

  ['contextmenu', 'dragstart', 'selectstart', 'copy', 'cut'].forEach((evt) => {
    window.addEventListener(evt, (e) => {
      if (isEditable(e.target)) return;
      return block(e);
    }, { capture: true });
  });
})();
