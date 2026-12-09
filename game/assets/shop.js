(function () {
  const STORAGE_KEY = 'hollowcore.shop';
  const MAX_SLOTS = 3;
  const SLOT_KEYS = ['Q', 'E', 'F'];
  const DEFAULT_SLOTS = ['arc', 'flare', 'overdrive'];

  // 3D volumetric SVG icons for all 9 active Q/E/F powers
  const POWER_ICONS = {
    arc: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gArc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e3ffff"/><stop offset="50%" stop-color="#38e8ff"/><stop offset="100%" stop-color="#0a5275"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="10" fill="#061a24" stroke="#53eeff" stroke-width="1.5"/><path d="M12,48 L26,28 L34,34 L52,14" fill="none" stroke="url(#gArc)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12,48 L26,28 L34,34 L52,14" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="48" r="3.5" fill="#c7ffff"/><circle cx="52" cy="14" r="4" fill="#ffffff"/></svg>`,

    flare: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gFlr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff0a6"/><stop offset="50%" stop-color="#ff6e24"/><stop offset="100%" stop-color="#6b1505"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="10" fill="#1f0d06" stroke="#ff8240" stroke-width="1.5"/><ellipse cx="38" cy="46" rx="16" ry="7" fill="url(#gFlr)" opacity=".9"/><path d="M24,14 L34,19 L26,35 L16,30 Z" fill="#5e6873" stroke="#d4dce3" stroke-width="1.2"/><path d="M20,22 L30,27" stroke="#ff7a29" stroke-width="3.5"/><path d="M36,44 C32,34 40,26 42,20 C46,28 52,34 46,44 Z" fill="#ffd466"/></svg>`,

    overdrive: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gOd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e3fff6"/><stop offset="50%" stop-color="#68ffc9"/><stop offset="100%" stop-color="#0b5446"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="10" fill="#061c18" stroke="#86ffbe" stroke-width="1.5"/><circle cx="32" cy="32" r="10" fill="url(#gOd)"/><path d="M32,10 L32,20 M32,44 L32,54 M10,32 L20,32 M44,32 L54,32 M16,16 L24,24 M40,40 L48,48 M48,16 L40,24 M24,40 L16,48" stroke="#c7fff0" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="32" r="5" fill="#ffffff"/></svg>`,

    cryo_nova: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gCryo" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e8fbff"/><stop offset="50%" stop-color="#4dd8ff"/><stop offset="100%" stop-color="#0b4b78"/></linearGradient></defs><polygon points="32,5 55,18 55,46 32,59 9,46 9,18" fill="#071a2b" stroke="#6ee7ff" stroke-width="1.5"/><polygon points="32,10 49,32 32,54 15,32" fill="url(#gCryo)" opacity=".85"/><path d="M32,12 L32,52 M14,32 L50,32 M19,19 L45,45 M45,19 L19,45" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="32" r="5" fill="#ffffff"/></svg>`,

    aegis_pulse: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gAe1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#b8ffec"/><stop offset="50%" stop-color="#22d4a6"/><stop offset="100%" stop-color="#0b4f4a"/></linearGradient></defs><polygon points="32,6 54,16 50,42 32,58 14,42 10,16" fill="#062223" stroke="#53f2c9" stroke-width="1.5"/><polygon points="32,9 51,18 47,40 32,54" fill="url(#gAe1)"/><polygon points="32,9 13,18 17,40 32,54" fill="#147c6d"/><path d="M28,22 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" fill="#eafff5"/></svg>`,

    plasma_barrage: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gPl1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe88a"/><stop offset="50%" stop-color="#ff5a26"/><stop offset="100%" stop-color="#5c1008"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="10" fill="#210a06" stroke="#ff6f42" stroke-width="1.5"/><circle cx="19" cy="42" r="8" fill="url(#gPl1)" stroke="#ffd6a6" stroke-width="1.2"/><circle cx="32" cy="24" r="9" fill="url(#gPl1)" stroke="#fff0bd" stroke-width="1.3"/><circle cx="45" cy="42" r="8" fill="url(#gPl1)" stroke="#ffd6a6" stroke-width="1.2"/><circle cx="32" cy="24" r="3.5" fill="#ffffff"/></svg>`,

    emp_shock: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gEmp" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e8ccff"/><stop offset="50%" stop-color="#9e4dff"/><stop offset="100%" stop-color="#2e0d66"/></linearGradient></defs><circle cx="32" cy="32" r="26" fill="#140826" stroke="#c084ff" stroke-width="1.5"/><circle cx="32" cy="32" r="18" fill="none" stroke="url(#gEmp)" stroke-width="4" stroke-dasharray="8 4"/><circle cx="32" cy="32" r="10" fill="url(#gEmp)"/><polygon points="34,19 25,33 32,33 29,45 39,31 32,31" fill="#ffffff"/></svg>`,

    fury_boost: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gFur" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4a8"/><stop offset="50%" stop-color="#ffb82e"/><stop offset="100%" stop-color="#8f3605"/></linearGradient></defs><polygon points="32,4 56,32 32,60 8,32" fill="#241305" stroke="#ffd25a" stroke-width="1.5"/><polygon points="32,9 51,32 32,55" fill="url(#gFur)" opacity=".9"/><polygon points="32,9 13,32 32,55" fill="#7a3408" opacity=".85"/><polygon points="22,22 36,32 22,42 26,32" fill="#fffbe0"/><polygon points="32,22 46,32 32,42 36,32" fill="#ffd25a"/></svg>`,

    orbital_strike: `<svg viewBox="0 0 64 64" class="ico3d"><defs><linearGradient id="gOrb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#ff4d79"/><stop offset="100%" stop-color="#4d0924"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="10" fill="#1c0610" stroke="#ff5c8a" stroke-width="1.5"/><rect x="26" y="8" width="12" height="36" rx="4" fill="url(#gOrb)"/><ellipse cx="32" cy="46" rx="18" ry="6" fill="none" stroke="#ff7aa2" stroke-width="2.5"/><ellipse cx="32" cy="46" rx="10" ry="3" fill="#ffd6e5"/></svg>`
  };

  // 6 completely distinct character illustrations for each Skin
  const SKIN_ICONS = {
    rin_classic: `<svg viewBox="0 0 64 64" class="ico3d skin-ico"><rect x="4" y="4" width="56" height="56" rx="10" fill="#12181f" stroke="#ff8c3a" stroke-width="1.5"/><path d="M16,56 C16,42 22,38 32,38 C42,38 48,42 48,56 Z" fill="#2c333b" stroke="#64707d" stroke-width="1.2"/><rect x="19" y="44" width="6" height="3" fill="#ff8c3a"/><circle cx="32" cy="26" r="10" fill="#e6cbb8"/><path d="M19,25 L23,12 L30,15 L36,10 L41,16 L46,14 L44,25 L40,21 L32,19 L24,22 Z" fill="#cfd6de" stroke="#ffffff" stroke-width="1"/><path d="M27,26 h3 M35,26 h3" stroke="#222" stroke-width="2" stroke-linecap="round"/><rect x="40" y="25" width="4" height="5" rx="1" fill="#86ffbe"/></svg>`,

    rin_ninja: `<svg viewBox="0 0 64 64" class="ico3d skin-ico"><rect x="4" y="4" width="56" height="56" rx="10" fill="#061410" stroke="#4dffb0" stroke-width="1.5"/><line x1="12" y1="10" x2="52" y2="54" stroke="#2ad48c" stroke-width="3.5" stroke-linecap="round"/><line x1="52" y1="10" x2="12" y2="54" stroke="#2ad48c" stroke-width="3.5" stroke-linecap="round"/><path d="M16,56 C16,42 22,37 32,37 C42,37 48,42 48,56 Z" fill="#0d1f19" stroke="#4dffb0" stroke-width="1.3"/><path d="M20,27 C20,16 25,12 32,12 C39,12 44,16 44,27 L42,36 L22,36 Z" fill="#0b1713" stroke="#4dffb0" stroke-width="1.4"/><rect x="23" y="21" width="18" height="6" rx="2" fill="#182e26"/><path d="M25,24 L30,25 M39,24 L34,25" stroke="#6effbe" stroke-width="2.3" stroke-linecap="round"/><path d="M43,22 L54,18 L52,24 L43,25 Z" fill="#32e89a"/></svg>`,

    rin_crimson: `<svg viewBox="0 0 64 64" class="ico3d skin-ico"><rect x="4" y="4" width="56" height="56" rx="10" fill="#1c060b" stroke="#ff4566" stroke-width="1.5"/><path d="M8,36 L22,26 L20,44 Z M56,36 L42,26 L44,44 Z" fill="#b81d38" stroke="#ff6b85" stroke-width="1.2"/><path d="M17,56 C17,42 23,37 32,37 C41,37 47,42 47,56 Z" fill="#4f0d1b" stroke="#ff4566" stroke-width="1.3"/><path d="M22,26 C22,15 26,12 32,12 C38,12 42,15 42,26 L38,36 L26,36 Z" fill="#7a1428" stroke="#ff6b85" stroke-width="1.3"/><path d="M21,17 L13,8 L25,14 Z M43,17 L51,8 L39,14 Z" fill="#ff4566"/><polygon points="24,23 40,23 37,28 27,28" fill="#ff9eb0"/></svg>`,

    rin_cyber: `<svg viewBox="0 0 64 64" class="ico3d skin-ico"><rect x="4" y="4" width="56" height="56" rx="10" fill="#110721" stroke="#b978ff" stroke-width="1.5"/><ellipse cx="32" cy="11" rx="14" ry="3.2" fill="none" stroke="#d4a6ff" stroke-width="2"/><path d="M16,56 C16,42 22,38 32,38 C42,38 48,42 48,56 Z" fill="#2a134d" stroke="#b978ff" stroke-width="1.3"/><rect x="21" y="15" width="22" height="22" rx="9" fill="#3a1c6b" stroke="#d4a6ff" stroke-width="1.4"/><rect x="22" y="22" width="20" height="6" rx="2" fill="#e0b8ff"/><line x1="25" y1="25" x2="39" y2="25" stroke="#6214b8" stroke-width="1.5"/><line x1="18" y1="20" x2="14" y2="12" stroke="#c084ff" stroke-width="2"/><line x1="46" y1="20" x2="50" y2="12" stroke="#c084ff" stroke-width="2"/></svg>`,

    rin_frost: `<svg viewBox="0 0 64 64" class="ico3d skin-ico"><rect x="4" y="4" width="56" height="56" rx="10" fill="#061621" stroke="#66e3ff" stroke-width="1.5"/><polygon points="10,44 17,28 23,44" fill="#3bbde8" stroke="#c7f6ff" stroke-width="1.1"/><polygon points="54,44 47,28 41,44" fill="#3bbde8" stroke="#c7f6ff" stroke-width="1.1"/><path d="M17,56 C17,42 23,37 32,37 C41,37 47,42 47,56 Z" fill="#123a52" stroke="#66e3ff" stroke-width="1.3"/><polygon points="32,11 43,19 41,34 32,38 23,34 21,19" fill="#1c5678" stroke="#a6f0ff" stroke-width="1.4"/><polygon points="24,23 40,23 32,29" fill="#9ef0ff"/><rect x="28" y="31" width="8" height="4" rx="1" fill="#66e3ff"/></svg>`,

    rin_gold: `<svg viewBox="0 0 64 64" class="ico3d skin-ico"><rect x="4" y="4" width="56" height="56" rx="10" fill="#1c1404" stroke="#ffd24d" stroke-width="1.5"/><path d="M14,56 C14,42 21,37 32,37 C43,37 50,42 50,56 Z" fill="#593f0b" stroke="#ffd24d" stroke-width="1.4"/><path d="M20,28 C20,17 25,13 32,13 C39,13 44,17 44,28 L41,36 L23,36 Z" fill="#8f6614" stroke="#ffe485" stroke-width="1.4"/><path d="M32,16 L16,7 L23,20 L32,19 L41,20 L48,7 Z" fill="#ffd24d" stroke="#fff4c2" stroke-width="1.1"/><rect x="25" y="24" width="14" height="3.5" rx="1" fill="#fff2b3"/><path d="M24,31 L32,34 L40,31" fill="none" stroke="#ffd24d" stroke-width="2"/></svg>`
  };

  const SKIN_3D_PREVIEWS = {};

  function skinIconSvg(skin) {
    if (SKIN_3D_PREVIEWS[skin.id]) {
      return `<img class="skin3d-img" src="${SKIN_3D_PREVIEWS[skin.id]}" alt="" draggable="false">`;
    }
    return SKIN_ICONS[skin.id] || SKIN_ICONS.rin_classic;
  }

  // Render real 3D portraits of all 6 skins using the game's loaded rin.glb + anime shader!
  function generateSkinPreviews(cast, gl, U, three) {
    if (!cast || !cast.has || !cast.has('rin') || !gl || !three) return;
    try {
      const S = 200;
      const rt = new three.RT(S, S);
      const scene = new three.Scene();
      const cam = new three.Camera(36, 1, 0.1, 20);
      cam.position.set(0, 1.18, 2.72);
      cam.lookAt(0, 1.02, 0);

      cast.begin();
      const o = cast.take('rin');
      const prevParent = o.group.parent;
      scene.add(o.group);

      // Provide a valid 1x1 bright studio lightmap texture so km shader never samples null uLight at boot!
      const lmCvs = document.createElement('canvas');
      lmCvs.width = 2;
      lmCvs.height = 2;
      const lmCtx = lmCvs.getContext('2d');
      lmCtx.fillStyle = '#d8e4e8';
      lmCtx.fillRect(0, 0, 2, 2);
      const whiteTex = new three.Texture(lmCvs);
      whiteTex.needsUpdate = true;

      // Save U uniforms & clear color
      const prevLight = U.uLight.value;
      const prevShadowOn = U.uShadowOn.value;
      const prevAmb = U.uAmbient.value.clone();
      const prevFog = U.uFogDensity.value;
      const prevMinL = o.paint.uniforms.uMinLight.value;
      const prevGain = o.paint.uniforms.uGain.value;
      const prevTarget = gl.getRenderTarget();
      const prevClearAlpha = gl.getClearAlpha();

      U.uLight.value = whiteTex;
      U.uShadowOn.value = 0;
      U.uAmbient.value.set(0.65, 0.70, 0.76);
      U.uFogDensity.value = 0;
      o.paint.uniforms.uMinLight.value = 0.62;
      o.paint.uniforms.uGain.value = 1.15;
      if (o.xray) o.xray.visible = false;

      // Show default sidearm, hide other weapons
      for (const gun of ['hornet', 'kestrel', 'breaker', 'lance']) {
        if (o.bone[gun]) o.bone[gun].scale.setScalar(gun === 'hornet' ? 1 : 0);
      }

      const pixels = new Uint8Array(S * S * 4);
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = S;
      rawCanvas.height = S;
      const rawCtx = rawCanvas.getContext('2d');
      const imgData = rawCtx.createImageData(S, S);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = S;
      outCanvas.height = S;
      const outCtx = outCanvas.getContext('2d');

      const savedActive = state.activeSkin;

      for (const sk of SKINS) {
        // Position & 3/4 hero angle so anime face, hair, suit & back gear are all clearly visible!
        o.reset();
        o.group.position.set(0, 0, 0);
        o.group.scale.setScalar(1);
        o.group.rotation.set(0, sk.id === 'rin_classic' ? 0.32 : 0.46, 0);
        o.paint.uniforms.uFlash.value = 0;
        o.paint.uniforms.uDead.value = 0;
        o.paint.uniforms.uSkinActive.value = sk.active ?? 0;
        o.paint.uniforms.uSkinHair.value.set(sk.hair[0], sk.hair[1], sk.hair[2]);
        o.paint.uniforms.uSkinSuit.value.set(sk.suit[0], sk.suit[1], sk.suit[2]);
        o.paint.uniforms.uSkinAccent.value.set(sk.accent[0], sk.accent[1], sk.accent[2]);
        o.paint.uniforms.uSkinRim.value.set(sk.rim[0], sk.rim[1], sk.rim[2]);

        // Attach that skin's real 3D gear!
        state.activeSkin = sk.id;
        syncRinGear(o, three);
        o.group.updateMatrixWorld(true);

        gl.setRenderTarget(rt);
        gl.setClearColor(0x000000, 0);
        gl.clear();
        gl.render(scene, cam);
        gl.readRenderTargetPixels(rt, 0, 0, S, S, pixels);

        // Flip Y from WebGL bottom-up to Canvas top-down
        const dst = imgData.data;
        for (let y = 0; y < S; y++) {
          const srcRow = (S - 1 - y) * S * 4;
          const dstRow = y * S * 4;
          dst.set(pixels.subarray(srcRow, srcRow + S * 4), dstRow);
        }
        rawCtx.putImageData(imgData, 0, 0);

        // Composite onto sleek cyberpunk studio backdrop matching the skin's accent glow
        const glow = sk.portraitGlow || '#ff8c3a';
        outCtx.clearRect(0, 0, S, S);
        const bg = outCtx.createRadialGradient(S * 0.5, S * 0.45, 10, S * 0.5, S * 0.5, S * 0.68);
        bg.addColorStop(0, glow + '38');
        bg.addColorStop(0.65, '#071114');
        bg.addColorStop(1, '#03080a');
        outCtx.fillStyle = bg;
        outCtx.fillRect(0, 0, S, S);

        // Subtle studio floor ring
        outCtx.strokeStyle = glow + '66';
        outCtx.lineWidth = 2;
        outCtx.beginPath();
        outCtx.ellipse(S * 0.5, S * 0.87, S * 0.34, S * 0.07, 0, 0, Math.PI * 2);
        outCtx.stroke();

        outCtx.drawImage(rawCanvas, 0, 0);

        // Crisp neon border
        outCtx.strokeStyle = glow + 'aa';
        outCtx.lineWidth = 3;
        outCtx.strokeRect(1.5, 1.5, S - 3, S - 3);

        SKIN_3D_PREVIEWS[sk.id] = outCanvas.toDataURL('image/png');
      }

      // Restore active skin & Rin rig state cleanly
      state.activeSkin = savedActive;
      syncRinGear(o, three);
      o.paint.uniforms.uMinLight.value = prevMinL;
      o.paint.uniforms.uGain.value = prevGain;
      U.uLight.value = prevLight;
      U.uShadowOn.value = prevShadowOn;
      U.uAmbient.value.copy(prevAmb);
      U.uFogDensity.value = prevFog;
      if (prevParent) prevParent.add(o.group);
      cast.end();
      gl.setRenderTarget(prevTarget);
      gl.setClearAlpha(prevClearAlpha);
      whiteTex.dispose();
      rt.dispose();

      // Refresh Shop or Inventory if currently open
      if (document.querySelector('#shop.on')) renderShop();
      if (document.querySelector('#inventory.on')) renderInventory();
    } catch (err) {
      console.error('[shop] 3D skin preview error:', err);
    }
  }

  // Active combat powers equippable into Q, E, and F slots (with damage, cooldown & effect stats)
  const ITEMS = [
    {
      id: 'arc',
      cost: 0,
      nativeIcon: './assets/ui/icons/arc.webp',
      hudPt: 'ARCO',
      hudEn: 'ARC',
      namePt: 'ARCO ELÉTRICO',
      nameEn: 'LIGHTNING ARC',
      dmgPt: 'DANO: 42×4',
      dmgEn: 'DMG: 42×4',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'ATORDOA 0,8s',
      fxEn: 'STUN 0.8s',
      descPt: 'Dispara raios em cadeia em até 4 inimigos e atordoa.',
      descEn: 'Chains lightning through up to 4 foes and stuns.'
    },
    {
      id: 'flare',
      cost: 0,
      nativeIcon: './assets/ui/icons/flare.webp',
      hudPt: 'CLARÃO',
      hudEn: 'FLARE',
      namePt: 'GRANADA CLARÃO',
      nameEn: 'INCENDIARY FLARE',
      dmgPt: 'DANO: FOGO/s',
      dmgEn: 'DMG: BURN/s',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'ÁREA DE FOGO',
      fxEn: 'FIRE ZONE',
      descPt: 'Lança granada incendiária que queima o chão.',
      descEn: 'Throws an incendiary flare that burns the floor.'
    },
    {
      id: 'overdrive',
      cost: 0,
      nativeIcon: './assets/ui/icons/od.webp',
      hudPt: 'SOBRECARGA',
      hudEn: 'OVERDRIVE',
      namePt: 'SOBRECARGA',
      nameEn: 'OVERDRIVE',
      dmgPt: 'DANO: 95×8',
      dmgEn: 'DMG: 95×8',
      cdPt: 'ULT (F) / CD Q-E',
      cdEn: 'ULT (F) / CD Q-E',
      fxPt: 'LIMPA TIROS',
      fxEn: 'CLEARS SHOTS',
      descPt: 'Limpa todos os tiros inimigos e eletrocuta até 8 alvos.',
      descEn: 'Clears all enemy rounds and chains lightning to 8 foes.'
    },
    {
      id: 'cryo_nova',
      cost: 250,
      hudPt: 'NOVA CRIO',
      hudEn: 'CRYO NOVA',
      namePt: 'NOVA CRIOGÊNICA',
      nameEn: 'CRYO NOVA',
      dmgPt: 'DANO: 55 ÁREA',
      dmgEn: 'DMG: 55 AoE',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'CONGELA 3s · 9,5m',
      fxEn: 'STUN 3s · 9.5m',
      descPt: 'Explosão de gelo ao redor da Rin que paralisa inimigos próximos.',
      descEn: 'Frost blast around Rin that freezes/stuns nearby foes.'
    },
    {
      id: 'aegis_pulse',
      cost: 300,
      hudPt: 'ÉGIDE',
      hudEn: 'AEGIS',
      namePt: 'ESCUDO ÉGIDE',
      nameEn: 'AEGIS SHIELD',
      dmgPt: '+25 BLIND / +15 VIDA',
      dmgEn: '+25 AR / +15 HP',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'INVULN 2,2s',
      fxEn: 'INVULN 2.2s',
      descPt: 'Limpa projéteis inimigos, dá invulnerabilidade e restaura defesas.',
      descEn: 'Clears enemy bullets, grants invulnerability and restores defenses.'
    },
    {
      id: 'plasma_barrage',
      cost: 350,
      hudPt: 'BARRAGEM',
      hudEn: 'BARRAGE',
      namePt: 'CHUVA DE CLARÕES',
      nameEn: 'FLARE BARRAGE',
      dmgPt: '3× FOGO (5× NO F)',
      dmgEn: '3× FIRE (5× ON F)',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'LEQUE AMPLO',
      fxEn: 'WIDE FAN',
      descPt: 'Dispara 3 granadas incendiárias em leque de uma vez.',
      descEn: 'Launches 3 incendiary flares in a wide fan at once.'
    },
    {
      id: 'emp_shock',
      cost: 400,
      hudPt: 'PULSO EMP',
      hudEn: 'EMP PULSE',
      namePt: 'PULSO EMP',
      nameEn: 'EMP SHOCKWAVE',
      dmgPt: 'DANO: 70 ÁREA',
      dmgEn: 'DMG: 70 AoE',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'ATORDOA 2,5s · 12m',
      fxEn: 'STUN 2.5s · 12m',
      descPt: 'Onda eletromagnética de 12m que detona barris e atordoa robôs.',
      descEn: '12m electromagnetic wave that blows drums and stuns robots.'
    },
    {
      id: 'fury_boost',
      cost: 450,
      hudPt: 'FÚRIA',
      hudEn: 'FURY',
      namePt: 'FÚRIA TÁTICA',
      nameEn: 'TACTICAL FURY',
      dmgPt: 'TIRO RÁPIDO',
      dmgEn: 'RAPID FIRE',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'RECARGA + 8s',
      fxEn: 'RELOAD + 8s',
      descPt: 'Recarrega a arma na hora e ativa alta cadência de tiro.',
      descEn: 'Instantly reloads your gun and activates rapid fire.'
    },
    {
      id: 'orbital_strike',
      cost: 550,
      hudPt: 'ORBITAL',
      hudEn: 'ORBITAL',
      namePt: 'TEMPESTADE ORBITAL',
      nameEn: 'ORBITAL STORM',
      dmgPt: 'DANO: 110×6 (×9 F)',
      dmgEn: 'DMG: 110×6 (×9 F)',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'RAIOS 26m',
      fxEn: 'STRIKES 26m',
      descPt: 'Invoca raios orbitais em sequência sobre os inimigos próximos.',
      descEn: 'Calls down sequential orbital lightning strikes onto nearby foes.'
    }
  ];

  const SKINS = [
    {
      id: 'rin_classic',
      cost: 0,
      namePt: 'RIN CLÁSSICA',
      nameEn: 'CLASSIC RIN',
      descPt: 'Operativa original com cabelo prateado e jaqueta tática da divisão.',
      descEn: 'Original operative with silver hair and division tactical jacket.',
      active: 0,
      hair: [0.78, 0.78, 0.84],
      suit: [1, 1, 1],
      accent: [0.95, 0.48, 0.05],
      rim: [0, 0, 0],
      portraitGlow: ''
    },
    {
      id: 'rin_ninja',
      cost: 300,
      namePt: 'NINJA SOMBRIA',
      nameEn: 'SHADOW NINJA',
      descPt: 'Cabelo preto, traje shinobi furtivo, faixa esmeralda e katanas cruzadas 3D.',
      descEn: 'Jet-black hair, stealth shinobi suit, emerald scarf and 3D crossed katanas.',
      active: 1,
      hair: [0.09, 0.11, 0.13],
      suit: [0.11, 0.15, 0.14],
      accent: [0.22, 1.0, 0.65],
      rim: [0.14, 0.96, 0.54],
      portraitGlow: '#4dffb0'
    },
    {
      id: 'rin_crimson',
      cost: 350,
      namePt: 'VALQUÍRIA CARMESIM',
      nameEn: 'CRIMSON VALKYRIE',
      descPt: 'Cabelo rubro, armadura carmesim escura e asas energéticas rubi 3D.',
      descEn: 'Crimson hair, dark scarlet armor and 3D ruby energy wings.',
      active: 1,
      hair: [0.92, 0.18, 0.25],
      suit: [0.48, 0.10, 0.14],
      accent: [1.0, 0.35, 0.46],
      rim: [1.0, 0.22, 0.34],
      portraitGlow: '#ff4566'
    },
    {
      id: 'rin_cyber',
      cost: 400,
      namePt: 'ESPECTRO CIBERNÉTICO',
      nameEn: 'CYBER PHANTOM',
      descPt: 'Cabelo violeta neon, traje índigo cibernético e halo holográfico 3D.',
      descEn: 'Neon violet hair, cyber indigo suit and floating 3D holographic halo.',
      active: 1,
      hair: [0.68, 0.34, 1.0],
      suit: [0.18, 0.12, 0.42],
      accent: [0.82, 0.55, 1.0],
      rim: [0.68, 0.28, 1.0],
      portraitGlow: '#c084ff'
    },
    {
      id: 'rin_frost',
      cost: 450,
      namePt: 'ZERO ABSOLUTO',
      nameEn: 'SUBZERO UNIT',
      descPt: 'Cabelo azul-gelo, uniforme criogênico e cristais árticos 3D nas costas.',
      descEn: 'Ice-blue hair, cryogenic uniform and 3D arctic crystal fins on back.',
      active: 1,
      hair: [0.58, 0.90, 1.0],
      suit: [0.16, 0.36, 0.56],
      accent: [0.42, 0.95, 1.0],
      rim: [0.24, 0.90, 1.0],
      portraitGlow: '#66e3ff'
    },
    {
      id: 'rin_gold',
      cost: 500,
      namePt: 'SAMURAI DOURADO',
      nameEn: 'GOLD SAMURAI',
      descPt: 'Cabelo negro, armadura imperial dourada, crista Kabuto e katana solar 3D.',
      descEn: 'Obsidian hair, imperial gold armor, 3D Kabuto crescent crest and solar katana.',
      active: 1,
      hair: [0.10, 0.09, 0.08],
      suit: [0.65, 0.46, 0.12],
      accent: [1.0, 0.86, 0.28],
      rim: [1.0, 0.78, 0.16],
      portraitGlow: '#ffd24d'
    }
  ];

  function loadState() {
    const baseOwned = [...DEFAULT_SLOTS];
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        const owned = Array.isArray(raw.owned)
          ? raw.owned.filter((id) => ITEMS.some((i) => i.id === id))
          : [];
        for (const defId of baseOwned) {
          if (!owned.includes(defId)) owned.push(defId);
        }
        let slots = [...DEFAULT_SLOTS];
        if (Array.isArray(raw.slots) && raw.slots.length === MAX_SLOTS) {
          slots = [null, null, null];
          for (let i = 0; i < MAX_SLOTS; i++) {
            const id = raw.slots[i];
            if (id && owned.includes(id)) slots[i] = id;
          }
        }
        const rawSkins = Array.isArray(raw.ownedSkins)
          ? raw.ownedSkins.map((id) => (id === 'rin_aquino' ? 'rin_ninja' : id))
          : [];
        const ownedSkins = [...new Set(rawSkins.filter((id) => SKINS.some((s) => s.id === id)))];
        if (!ownedSkins.includes('rin_classic')) ownedSkins.unshift('rin_classic');
        const migratedActive = raw.activeSkin === 'rin_aquino' ? 'rin_ninja' : raw.activeSkin;
        const activeSkin = ownedSkins.includes(migratedActive) ? migratedActive : 'rin_classic';
        return {
          credits: Number.isFinite(raw.credits) ? Math.max(0, Math.floor(raw.credits)) : 500,
          bestScore: Number.isFinite(raw.bestScore) ? Math.max(0, Math.floor(raw.bestScore)) : 0,
          owned,
          slots,
          ownedSkins,
          activeSkin
        };
      }
    } catch {}
    return {
      credits: 500,
      bestScore: 0,
      owned: baseOwned,
      slots: [...DEFAULT_SLOTS],
      ownedSkins: ['rin_classic'],
      activeSkin: 'rin_classic'
    };
  }

  let state = loadState();
  let lastRunResult = null;
  let shopTab = 'powers';
  let selectedSlot = 0; // 0=Q, 1=E, 2=F

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function isPt() {
    return (window.__HC_I18N?.lang || 'pt') !== 'en';
  }

  function getActiveSkin() {
    return SKINS.find((s) => s.id === state.activeSkin) || SKINS[0];
  }

  function applyPortraitSkin() {
    const sk = getActiveSkin();
    const box = document.querySelector('.hud .portrait');
    const cvs = document.querySelector('.hud .portrait canvas');
    if (cvs) cvs.style.filter = 'none';
    if (box) {
      box.style.borderColor = sk.portraitGlow || '';
      box.style.boxShadow = sk.portraitGlow ? `inset 0 0 14px ${sk.portraitGlow}55, 0 0 10px ${sk.portraitGlow}44` : '';
    }
  }

  // Attach distinct 3D accessories directly to Rin's skeleton bones (head & chest)
  function syncRinGear(o, three, overrideSkinId) {
    if (!o || !o.bone || !three) return;
    const skId = overrideSkinId || state.activeSkin || 'rin_classic';
    if (o._hcSkinId === skId) return;
    o._hcSkinId = skId;

    // Remove and properly dispose previous skin gear groups (prevents GPU memory leak)
    if (o._hcGear) {
      for (const g of o._hcGear) {
        g.traverse?.((child) => {
          child.geometry?.dispose?.();
          child.material?.dispose?.();
        });
        g.parent?.remove(g);
      }
    }
    o._hcGear = [];
    if (skId === 'rin_classic') return;

    const { Group, Mesh, Box, Mat } = three;
    const head = o.bone.head;
    const chest = o.bone.chest;
    const addBox = (parent, w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
      if (!parent) return;
      const m = new Mesh(new Box(w, h, d), new Mat({ color }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.renderOrder = 2;
      parent.add(m);
    };

    const headG = new Group();
    const chestG = new Group();

    if (skId === 'rin_ninja') {
      // Sleek crossed ninja katanas cleanly behind back + flowing emerald scarf ribbons (ZERO head clipping!)
      addBox(chestG, 0.032, 0.98, 0.024, 0x0b1210, 0, 0.24, -0.15, 0, 0, 0.56);
      addBox(chestG, 0.014, 0.96, 0.014, 0x55ffb8, 0, 0.24, -0.168, 0, 0, 0.56);
      addBox(chestG, 0.09, 0.022, 0.055, 0x4dffb0, -0.21, 0.58, -0.15, 0, 0, 0.56); // guard L
      addBox(chestG, 0.032, 0.98, 0.024, 0x0b1210, 0, 0.24, -0.15, 0, 0, -0.56);
      addBox(chestG, 0.014, 0.96, 0.014, 0x55ffb8, 0, 0.24, -0.168, 0, 0, -0.56);
      addBox(chestG, 0.09, 0.022, 0.055, 0x4dffb0, 0.21, 0.58, -0.15, 0, 0, -0.56); // guard R
      // Two slim trailing emerald scarf tails behind collar
      addBox(chestG, 0.045, 0.016, 0.36, 0x1fd184, 0.05, 0.34, -0.24, -0.45, 0.18, 0);
      addBox(chestG, 0.035, 0.014, 0.30, 0x6effbe, -0.04, 0.32, -0.22, -0.55, -0.18, 0);
    } else if (skId === 'rin_crimson') {
      // Sleek swept-back twin crimson energy wings behind torso (ZERO head clipping!)
      addBox(chestG, 0.54, 0.09, 0.02, 0xc9183a, -0.34, 0.34, -0.17, 0, 0.38, 0.36);
      addBox(chestG, 0.42, 0.06, 0.018, 0xff5c7a, -0.29, 0.20, -0.17, 0, 0.38, 0.20);
      addBox(chestG, 0.28, 0.045, 0.016, 0xff94a8, -0.22, 0.09, -0.17, 0, 0.38, 0.06);
      addBox(chestG, 0.54, 0.09, 0.02, 0xc9183a, 0.34, 0.34, -0.17, 0, -0.38, -0.36);
      addBox(chestG, 0.42, 0.06, 0.018, 0xff5c7a, 0.29, 0.20, -0.17, 0, -0.38, -0.20);
      addBox(chestG, 0.28, 0.045, 0.016, 0xff94a8, 0.22, 0.09, -0.17, 0, -0.38, -0.06);
    } else if (skId === 'rin_cyber') {
      // Sleek 8-segment glowing neon violet halo floating cleanly ABOVE head + slim back core
      const r = 0.24, y = 0.44;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        addBox(headG, 0.18, 0.032, 0.032, 0xd8a8ff, Math.sin(ang) * r, y, Math.cos(ang) * r, 0, ang, 0);
      }
      addBox(chestG, 0.16, 0.24, 0.07, 0x260f47, 0, 0.22, -0.15);
      addBox(chestG, 0.08, 0.16, 0.02, 0xe2b8ff, 0, 0.22, -0.19);
    } else if (skId === 'rin_frost') {
      // Sleek crystalline cryo shards fanning behind back
      addBox(chestG, 0.055, 0.42, 0.055, 0x5ce1ff, -0.16, 0.34, -0.17, -0.25, 0, 0.42);
      addBox(chestG, 0.055, 0.42, 0.055, 0x5ce1ff, 0.16, 0.34, -0.17, -0.25, 0, -0.42);
      addBox(chestG, 0.06, 0.50, 0.06, 0xc7f7ff, 0, 0.38, -0.19, -0.32, 0, 0);
    } else if (skId === 'rin_gold') {
      // Sleek golden Samurai Kabuto crescent horns cleanly above brow + single solar katana on back
      addBox(headG, 0.032, 0.32, 0.022, 0xffd24d, -0.10, 0.38, 0.15, -0.18, 0, 0.58);
      addBox(headG, 0.032, 0.32, 0.022, 0xffd24d, 0.10, 0.38, 0.15, -0.18, 0, -0.58);
      addBox(headG, 0.08, 0.055, 0.026, 0xfff0a6, 0, 0.29, 0.165);
      addBox(chestG, 0.036, 1.05, 0.028, 0x3b2a08, 0, 0.24, -0.16, 0, 0, 0.52);
      addBox(chestG, 0.016, 1.02, 0.016, 0xffd24d, 0, 0.24, -0.178, 0, 0, 0.52);
      addBox(chestG, 0.10, 0.026, 0.06, 0xffe485, -0.21, 0.62, -0.16, 0, 0, 0.52);
    }

    if (head && headG.children.length) {
      head.add(headG);
      o._hcGear.push(headG);
    }
    if (chest && chestG.children.length) {
      chest.add(chestG);
      o._hcGear.push(chestG);
    }
  }

  // Thematic weathered VIBEJAM banner placed on the north wall of the starting room (Floor B1)
  let _vjTex = null;
  let _vjMat = null;
  function getVibeJamTexture(TextureCtor) {
    if (_vjTex) return _vjTex;
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 480;
    const g = c.getContext('2d');

    g.clearRect(0, 0, 640, 480);
    const px = 22, py = 22, pw = 596, ph = 436;

    // Wall drop shadow
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillRect(px + 6, py + 8, pw, ph);

    g.save();
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();

    // VibeJam dark violet-black background + magenta/purple glow
    const bg = g.createLinearGradient(px, py, px + pw, py + ph);
    bg.addColorStop(0, '#0f081a');
    bg.addColorStop(0.55, '#1d0b30');
    bg.addColorStop(1, '#0c0615');
    g.fillStyle = bg;
    g.fillRect(px, py, pw, ph);

    const rad1 = g.createRadialGradient(px + 440, py + 310, 15, px + 440, py + 310, 260);
    rad1.addColorStop(0, 'rgba(225, 42, 145, 0.44)');
    rad1.addColorStop(1, 'rgba(225, 42, 145, 0)');
    g.fillStyle = rad1;
    g.fillRect(px, py, pw, ph);

    const rad2 = g.createRadialGradient(px + 140, py + 120, 10, px + 140, py + 120, 220);
    rad2.addColorStop(0, 'rgba(110, 62, 235, 0.34)');
    rad2.addColorStop(1, 'rgba(110, 62, 235, 0)');
    g.fillStyle = rad2;
    g.fillRect(px, py, pw, ph);

    // Subtle grid
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 1;
    for (let x = px; x <= px + pw; x += 32) {
      g.beginPath(); g.moveTo(x, py); g.lineTo(x, py + ph); g.stroke();
    }
    for (let y = py; y <= py + ph; y += 32) {
      g.beginPath(); g.moveTo(px, y); g.lineTo(px + pw, y); g.stroke();
    }

    // Header: V chevron + VIBEJAM + gold badge
    const lx = px + 28, ly = py + 28;
    g.beginPath();
    g.moveTo(lx, ly); g.lineTo(lx + 14, ly); g.lineTo(lx + 23, ly + 22); g.lineTo(lx + 16, ly + 36);
    g.closePath();
    g.fillStyle = '#c842ff';
    g.fill();
    g.beginPath();
    g.moveTo(lx + 33, ly); g.lineTo(lx + 45, ly); g.lineTo(lx + 25, ly + 38); g.lineTo(lx + 18, ly + 26);
    g.closePath();
    g.fillStyle = '#5ee8ff';
    g.fill();

    g.font = '900 34px "Chakra Petch", sans-serif';
    g.fillStyle = '#f5f4fa';
    g.fillText('VIBE', lx + 54, ly + 30);
    const jamGrad = g.createLinearGradient(lx + 138, ly, lx + 230, ly + 32);
    jamGrad.addColorStop(0, '#ff3ca6');
    jamGrad.addColorStop(1, '#7c6eff');
    g.fillStyle = jamGrad;
    g.fillText('JAM', lx + 138, ly + 30);

    // Gold pill on top right
    g.fillStyle = '#f0bf4c';
    g.fillRect(px + 292, py + 32, 276, 32);
    g.fillStyle = '#140c02';
    g.font = '700 15px "Share Tech Mono", monospace';
    g.fillText('★ GAME JAM DA COMUNIDADE', px + 304, py + 53);

    // Left column: Big bold CRIE. JOGUE. VOTE.
    g.save();
    g.transform(1, 0, -0.1, 1, 0, 0);
    g.font = '900 76px "Chakra Petch", sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText('CRIE.', px + 44, py + 170);
    g.fillText('JOGUE.', px + 52, py + 244);
    const voteGrad = g.createLinearGradient(px + 50, py + 260, px + 300, py + 325);
    voteGrad.addColorStop(0, '#ff2e93');
    voteGrad.addColorStop(0.55, '#b84dff');
    voteGrad.addColorStop(1, '#5c7cff');
    g.fillStyle = voteGrad;
    g.fillText('VOTE.', px + 60, py + 318);
    g.restore();

    // Right column: Event info card
    const rx = px + 318, ry = py + 102, rw = 250, rh = 228;
    g.fillStyle = 'rgba(16, 10, 26, 0.92)';
    g.strokeStyle = 'rgba(200, 255, 46, 0.55)';
    g.lineWidth = 2;
    g.fillRect(rx, ry, rw, rh);
    g.strokeRect(rx, ry, rw, rh);

    g.fillStyle = '#c8ff2e';
    g.font = '700 15px "Share Tech Mono", monospace';
    g.fillText('● AO VIVO: INSCRIÇÕES', rx + 16, ry + 34);
    g.fillStyle = '#ffffff';
    g.font = '900 26px "Chakra Petch", sans-serif';
    g.fillText('VIBE JAM', rx + 16, ry + 78);
    g.fillText('DEZEMBRO 2026', rx + 16, ry + 108);

    g.fillStyle = '#c8bed8';
    g.font = '400 15px "Share Tech Mono", monospace';
    g.fillText('ABRE:   01 DE DEZ', rx + 16, ry + 150);
    g.fillText('FECHA:  21 DE DEZ', rx + 16, ry + 176);
    g.fillText('VOTOS:  31 DE DEZ', rx + 16, ry + 202);

    // Bottom lime-yellow CTA strip
    g.fillStyle = '#c8ff2e';
    g.fillRect(px + 28, py + 362, pw - 56, 44);
    g.fillStyle = '#0c1204';
    g.font = '900 22px "Share Tech Mono", monospace';
    g.fillText('▸  INSCREVA SEU JOGO · SUBA NO PÓDIO', px + 56, py + 392);

    // Underground HOLLOWCORE weathering: damp grime, water stains, scratches
    const grime = g.createLinearGradient(px, py, px, py + ph);
    grime.addColorStop(0, 'rgba(12, 22, 18, 0.44)');
    grime.addColorStop(0.18, 'rgba(12, 22, 18, 0.06)');
    grime.addColorStop(0.78, 'rgba(10, 16, 15, 0.14)');
    grime.addColorStop(1, 'rgba(8, 14, 13, 0.50)');
    g.fillStyle = grime;
    g.fillRect(px, py, pw, ph);

    g.fillStyle = 'rgba(10, 18, 16, 0.30)';
    for (const [dx, dw, dh] of [[80, 7, 130], [240, 5, 95], [410, 8, 155], [530, 6, 115]]) {
      g.fillRect(px + dx, py, dw, dh);
    }

    g.strokeStyle = 'rgba(180, 205, 195, 0.25)';
    g.lineWidth = 3;
    g.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
    g.restore();

    // Industrial duct tape on 4 corners
    const drawTape = (cx, cy, ang) => {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      g.fillStyle = 'rgba(165, 174, 164, 0.68)';
      g.fillRect(-38, -11, 76, 22);
      g.strokeStyle = 'rgba(35, 44, 40, 0.35)';
      g.lineWidth = 1;
      g.strokeRect(-38, -11, 76, 22);
      g.restore();
    };
    drawTape(px + 18, py + 16, -0.62);
    drawTape(px + pw - 18, py + 16, 0.62);
    drawTape(px + 18, py + ph - 16, 0.58);
    drawTape(px + pw - 18, py + ph - 16, -0.58);

    _vjTex = new TextureCtor(c);
    _vjTex.needsUpdate = true;
    return _vjTex;
  }

  function createVibeJamPoster(plan, wallH, three) {
    if (!plan || plan.depth !== 1 || !plan.rooms || !plan.rooms.length || !three) return null;
    const w = plan.w;

    // Identify the ACTUAL starting room from plan.start (x, z) via plan.region!
    let startRoom = null;
    if (plan.start && plan.region) {
      const sgx = Math.floor(plan.start.x / 3);
      const sgz = Math.floor(plan.start.z / 3);
      const regId = plan.region[sgz * w + sgx];
      if (regId >= 0) startRoom = plan.rooms.find((r) => r.id === regId) || plan.rooms[regId];
    }
    if (!startRoom) startRoom = plan.rooms.find((r) => r.kind === 'start') || plan.rooms[0];
    if (!startRoom || !startRoom.cells || !startRoom.cells.length) return null;

    const doorSet = new Set((plan.doors || []).map((d) => `${d.cx},${d.cz}`));
    const decalSet = new Set((plan.decals || []).map((d) => `${Math.floor(d.x / 3)},${Math.floor(d.z / 3)}`));

    // Find every cell in the starting room whose north neighbor is a SOLID wall (plan.cell[...] === 0)
    const candidates = [];
    for (const c of startRoom.cells) {
      const gx = c % w;
      const gz = Math.floor(c / w);
      const northIdx = (gz - 1) * w + gx;
      const isSolidNorth = gz === 0 || (plan.cell ? plan.cell[northIdx] === 0 : !startRoom.cells.includes(northIdx));
      if (isSolidNorth && !doorSet.has(`${gx},${gz - 1}`) && !doorSet.has(`${gx},${gz}`)) {
        candidates.push({ gx, gz, hasDecal: decalSet.has(`${gx},${gz}`) });
      }
    }
    if (!candidates.length) return null;

    // Pick the solid north wall directly in front of the player's spawn camera (closest to plan.start.x, preferring empty wall!)
    const targetX = plan.start ? plan.start.x : (startRoom.cx ?? 0);
    const targetZ = plan.start ? plan.start.z : (startRoom.cz ?? 0);
    candidates.sort((a, b) => {
      // Strongly prefer walls on the northernmost row visible above spawn, and without an existing sign
      const scoreA = Math.abs((a.gx + 0.5) * 3 - targetX) + Math.abs(a.gz * 3 - targetZ) * 0.35 + (a.hasDecal ? 4 : 0);
      const scoreB = Math.abs((b.gx + 0.5) * 3 - targetX) + Math.abs(b.gz * 3 - targetZ) * 0.35 + (b.hasDecal ? 4 : 0);
      return scoreA - scoreB;
    });
    const pick = candidates[0];

    const tex = getVibeJamTexture(three.Texture);
    if (!_vjMat) _vjMat = new three.Mat({ map: tex, transparent: true, depthWrite: false, side: 2 });
    const posterH = wallH ? Math.min(2.05, wallH - 0.55) : 2.1;
    const posterW = posterH * (640 / 480);
    const mesh = new three.Mesh(new three.Plane(posterW, posterH), _vjMat);
    mesh.position.set((pick.gx + 0.5) * 3, wallH ? wallH * 0.52 : 1.72, pick.gz * 3 + 0.08);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  // Sync the 3 HUD skill boxes (.skill.arc = Q, .skill.flare = E, .skill.od = F)
  function syncHudSkills() {
    const selectors = ['.hud .skill.arc', '.hud .skill.flare', '.hud .skill.od'];
    const pt = isPt();
    selectors.forEach((sel, idx) => {
      const root = document.querySelector(sel);
      if (!root) return;
      const id = state.slots[idx];
      const item = id ? ITEMS.find((x) => x.id === id) : null;
      root.classList.toggle('empty-slot', !item);
      const nm = root.querySelector('.nm');
      if (nm) {
        nm.dataset.i18nEn = item ? item.hudEn : 'EMPTY';
        nm.textContent = item ? (pt ? item.hudPt : item.hudEn) : (pt ? 'VAZIO' : 'EMPTY');
      }
      const ico = root.querySelector('.ico');
      if (ico) {
        ico.querySelectorAll('img, svg.hud-ico3d').forEach((n) => n.remove());
        if (item) {
          if (item.nativeIcon) {
            const img1 = document.createElement('img');
            img1.src = item.nativeIcon;
            img1.alt = '';
            img1.draggable = false;
            const img2 = document.createElement('img');
            img2.className = 'lit';
            img2.src = item.nativeIcon;
            img2.alt = '';
            img2.draggable = false;
            ico.prepend(img1, img2);
          } else {
            const wrap = document.createElement('div');
            wrap.innerHTML = (POWER_ICONS[item.id] || '').replace('class="ico3d"', 'class="ico3d hud-ico3d"');
            const svg = wrap.firstElementChild;
            if (svg) ico.prepend(svg);
          }
        }
      }
    });
  }

  // Execute the active power equipped in slotIdx (0=Q, 1=E, 2=F)
  function castSlot(lv, slotIdx) {
    const id = state.slots[slotIdx];
    if (!id) return; // Empty slot — nothing equipped on this key!
    window.__HC_COOP?.sendSkill(lv, slotIdx, id);
    const p = lv.player;
    const mult = slotIdx === 2 ? 1.5 : 1; // Slot F (Overdrive) gives +50% ultimate bonus!
    const dmgScale = (1 + 0.18 * p.imp('target')) * mult;

    // Set the proper slot cooldown or consume Overdrive charge
    const setCd = () => {
      if (slotIdx === 0) lv.arcCd = 6 * 0.85 ** p.imp('cycler');
      else if (slotIdx === 1) lv.flareCd = 9 * 0.85 ** p.imp('cycler');
      else lv.od = 0;
    };

    if (id === 'arc') {
      const prevArc = lv.arcCd, prevFlr = lv.flareCd, prevOd = lv.od;
      lv.castArc();
      lv.arcCd = prevArc; lv.flareCd = prevFlr; lv.od = prevOd;
      setCd();
      return;
    }
    if (id === 'flare') {
      const prevArc = lv.arcCd, prevFlr = lv.flareCd, prevOd = lv.od;
      lv.throwFlare();
      lv.arcCd = prevArc; lv.flareCd = prevFlr; lv.od = prevOd;
      setCd();
      return;
    }
    if (id === 'overdrive') {
      const prevArc = lv.arcCd, prevFlr = lv.flareCd, prevOd = lv.od;
      lv.overdrive();
      lv.arcCd = prevArc; lv.flareCd = prevFlr; lv.od = prevOd;
      setCd();
      return;
    }

    setCd();
    const m = lv.muzzlePoint();

    const applySpellHit = (target, dmg, dx, dz, stunSec) => {
      if (window.__HC_COOP?.isGuest) {
        window.__HC_COOP.sendHitFoe(lv, target, dmg, dx, dz);
        target.flash = 0.8;
      } else {
        if (target.damage(lv, dmg, dx, dz)) lv.onKill(target, true);
        else if (stunSec) target.stun(stunSec);
      }
    };

    if (id === 'cryo_nova') {
      const rad = 9.5 * (slotIdx === 2 ? 1.3 : 1);
      const dmg = 55 * dmgScale;
      lv.sfx('arc', p.x, p.z, 1);
      lv.fx.flash(p.x, 1.1, p.z, 0.35, 1.1, 1.8, 7, 0.35);
      lv.fx.glitch(p.x, p.z, 2.2, [0.4, 1.25, 1.8], 0.55);
      for (const f of lv.foes) {
        if (!f.alive || f.hidden) continue;
        const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz);
        if (d <= rad) {
          lv.fx.sparks(f.x, f.cy, f.z, 0, 1, 0, 8, 5);
          applySpellHit(f, dmg, dx / (d || 1), dz / (d || 1), 3.0 * mult);
          if (f.alive) lv.fx.crawl(f.x, Math.max(0, f.cy - f.def.half), f.z, f.radius * 1.1, f.def.half * 2, 1.6, f);
        }
      }
      lv.events.push({ type: 'banner', title: isPt() ? 'NOVA CRIO' : 'CRYO NOVA', tone: 'info' });
      return;
    }

    if (id === 'aegis_pulse') {
      p.ghostT = Math.max(p.ghostT, 2.2 * mult);
      p.armor = Math.min(100, (p.armor || 0) + Math.round(25 * mult));
      p.heal(Math.round(15 * mult));
      for (const b of lv.bullets.list) lv.fx.sparks(b.x, b.y, b.z, 0, 1, 0, 2, 3);
      lv.bullets.clear();
      lv.sfx('implant', p.x, p.z, 0.9);
      lv.fx.flash(p.x, 1.1, p.z, 0.3, 1.5, 1.0, 6, 0.35);
      lv.fx.glitch(p.x, p.z, 1.8, [0.4, 1.5, 1.0], 0.5);
      lv.events.push({ type: 'banner', title: isPt() ? 'ESCUDO ÉGIDE' : 'AEGIS SHIELD', tone: 'ok' });
      return;
    }

    if (id === 'plasma_barrage') {
      const baseYaw = p.yaw;
      const angles = slotIdx === 2 ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.28, 0, 0.28];
      for (const off of angles) {
        const yaw = baseYaw + off;
        const nx = -Math.sin(yaw), nz = -Math.cos(yaw);
        const dist = 7.5;
        const s = 0.36 + dist * 0.025;
        lv.flares.push({
          x: m.x, y: m.y, z: m.z,
          vx: (p.x + nx * dist - m.x) / s,
          vy: (0.15 - m.y + 8 * s * s) / s,
          vz: (p.z + nz * dist - m.z) / s,
          t: 0
        });
      }
      lv.sfx('flare_throw', p.x, p.z, 1);
      lv.fx.flash(m.x, m.y, m.z, 1.6, 0.7, 0.25, 5, 0.22);
      return;
    }

    if (id === 'emp_shock') {
      const rad = 12 * (slotIdx === 2 ? 1.25 : 1);
      const dmg = 70 * dmgScale;
      lv.whiteFlash = 0.08;
      lv.sfx('overdrive', p.x, p.z, 0.85);
      lv.fx.flash(p.x, 1.2, p.z, 0.9, 0.45, 1.8, 8, 0.35);
      lv.fx.glitch(p.x, p.z, 2.5, [0.95, 0.5, 1.8], 0.6);
      const drums = lv.breakage.drumsNear(p.x, p.z, rad);
      for (const di of drums) lv.breakage.break(di, p.x, 1, p.z, 6);
      for (const f of lv.foes) {
        if (!f.alive || f.hidden) continue;
        const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz);
        if (d <= rad) {
          lv.fx.arc(p.x, 1.1, p.z, f.x, f.cy, f.z, 0.24);
          applySpellHit(f, dmg, dx / (d || 1), dz / (d || 1), 2.5 * mult);
          if (f.alive) lv.fx.crawl(f.x, Math.max(0, f.cy - f.def.half), f.z, f.radius * 1.1, f.def.half * 2, 1.4, f);
        }
      }
      lv.events.push({ type: 'banner', title: isPt() ? 'PULSO EMP' : 'EMP SHOCKWAVE', tone: 'info' });
      return;
    }

    if (id === 'fury_boost') {
      p.mag[p.gun] = p.magSize(p.gun);
      p.gunState = 'ready';
      lv.boost = 'pRapid';
      lv.boostT = Math.round(8 * mult);
      lv.sfx('pick_power', p.x, p.z, 1);
      lv.fx.flash(p.x, 1.1, p.z, 1.8, 1.2, 0.35, 6, 0.3);
      lv.events.push({ type: 'banner', title: isPt() ? 'FÚRIA TÁTICA' : 'TACTICAL FURY', tone: 'ok', sub: `${lv.boostT} S` });
      return;
    }

    if (id === 'orbital_strike') {
      const strikes = slotIdx === 2 ? 9 : 6;
      const dmg = 110 * dmgScale;
      lv.whiteFlash = 0.1;
      lv.sfx('overdrive', p.x, p.z, 0.9);
      lv.events.push({ type: 'banner', title: isPt() ? 'TEMPESTADE ORBITAL' : 'ORBITAL STORM', tone: 'alert' });
      const candidates = lv.foes
        .filter((f) => f.alive && !f.hidden && Math.hypot(f.x - p.x, f.z - p.z) < 26)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      for (let i = 0; i < strikes && candidates.length; i++) {
        const target = candidates[i % candidates.length];
        lv.later(i * 0.09, () => {
          if (!target.alive) return;
          lv.fx.chain(target.x, target.cy + 7, target.z, target.x, target.cy, target.z);
          lv.fx.flash(target.x, target.cy, target.z, 1.8, 0.45, 0.75, 5, 0.2);
          lv.fx.sparks(target.x, target.cy, target.z, 0, 1, 0, 10, 6);
          lv.sfxGap('arc', target.x, target.z, 0.55, 0.08);
          applySpellHit(target, dmg, 0, 0, 0.8);
        });
      }
    }
  }

  function buyPower(id) {
    const item = ITEMS.find((i) => i.id === id);
    if (!item) return { ok: false };
    if (state.owned.includes(id)) return { ok: true, action: 'owned' };
    if (state.credits < item.cost) return { ok: false, reason: 'funds' };
    state.credits -= item.cost;
    state.owned.push(id);
    saveState();
    refreshTitleMeta();
    return { ok: true, action: 'bought' };
  }

  function equipPowerToSlot(id, slotIdx) {
    if (!state.owned.includes(id)) return { ok: false };
    const idx = Number.isInteger(slotIdx) && slotIdx >= 0 && slotIdx < MAX_SLOTS ? slotIdx : selectedSlot;
    const prevIdx = state.slots.indexOf(id);
    if (prevIdx === idx) {
      // Clicking the same power in the same slot unequips it!
      state.slots[idx] = null;
      saveState();
      syncHudSkills();
      refreshTitleMeta();
      return { ok: true, action: 'unequipped' };
    }
    if (prevIdx >= 0) {
      state.slots[prevIdx] = state.slots[idx];
    }
    state.slots[idx] = id;
    saveState();
    syncHudSkills();
    refreshTitleMeta();
    return { ok: true, action: 'equipped' };
  }

  function clearSlot(slotIdx) {
    if (slotIdx < 0 || slotIdx >= MAX_SLOTS) return;
    state.slots[slotIdx] = null;
    saveState();
    syncHudSkills();
    refreshTitleMeta();
  }

  function buyOrEquipSkin(skinId) {
    const sk = SKINS.find((s) => s.id === skinId);
    if (!sk) return { ok: false };
    if (!state.ownedSkins.includes(skinId)) {
      if (state.credits < sk.cost) return { ok: false, reason: 'funds' };
      state.credits -= sk.cost;
      state.ownedSkins.push(skinId);
      state.activeSkin = skinId;
      saveState();
      applyPortraitSkin();
      refreshTitleMeta();
      return { ok: true, action: 'bought' };
    }
    state.activeSkin = skinId;
    saveState();
    applyPortraitSkin();
    refreshTitleMeta();
    return { ok: true, action: 'equipped' };
  }

  function applyLoadout() {
    applyPortraitSkin();
    syncHudSkills();
  }

  function recordRun(score, won, floors) {
    const sc = Math.max(0, Math.round(score || 0));
    const isNewRecord = sc > state.bestScore;
    if (isNewRecord) state.bestScore = sc;
    const earned = Math.max(50, Math.round(sc / 10)) + (won ? 500 : (floors || 1) * 30);
    state.credits += earned;
    saveState();
    lastRunResult = { score: sc, bestScore: state.bestScore, isNewRecord, earned, credits: state.credits };
    refreshTitleMeta();
    return lastRunResult;
  }

  function refreshTitleMeta() {
    const el = document.querySelector('#title .meta-bar');
    if (!el) return;
    const pt = isPt();
    const best = String(state.bestScore).padStart(6, '0');
    const sk = getActiveSkin();
    const slotLabel = (i) => {
      const id = state.slots[i];
      if (!id) return '—';
      const it = ITEMS.find((x) => x.id === id);
      return it ? it[pt ? 'hudPt' : 'hudEn'] : '—';
    };
    el.innerHTML = pt
      ? `<span>RECORDE <b>${best}</b></span><span>CRÉDITOS <b>${state.credits} CR</b></span><span>Q/E/F <b>${slotLabel(0)} · ${slotLabel(1)} · ${slotLabel(2)}</b></span><span>SKIN <b>${sk.namePt}</b></span>`
      : `<span>BEST SCORE <b>${best}</b></span><span>CREDITS <b>${state.credits} CR</b></span><span>Q/E/F <b>${slotLabel(0)} · ${slotLabel(1)} · ${slotLabel(2)}</b></span><span>SKIN <b>${sk.nameEn}</b></span>`;
  }

  function statsHtml(item, pt) {
    return `<div class="pwr-stats"><span class="stat-pill dmg">${pt ? item.dmgPt : item.dmgEn}</span><span class="stat-pill cd">${pt ? item.cdPt : item.cdEn}</span><span class="stat-pill fx">${pt ? item.fxPt : item.fxEn}</span></div>`;
  }

  function renderShop(rootEl, onSound) {
    const container = rootEl || document.querySelector('#shop');
    if (!container) return;
    const pt = isPt();
    const bar = container.querySelector('.shop-bar');
    const tabs = container.querySelector('.shop-tabs');
    const grid = container.querySelector('.shop-grid');
    if (!bar || !grid) return;

    bar.innerHTML = pt
      ? `<span>CRÉDITOS: <b>${state.credits} CR</b></span><span>PODERES Q/E/F: <b>${state.owned.length}/${ITEMS.length}</b></span><span>SKINS: <b>${state.ownedSkins.length}/${SKINS.length}</b></span>`
      : `<span>CREDITS: <b>${state.credits} CR</b></span><span>Q/E/F POWERS: <b>${state.owned.length}/${ITEMS.length}</b></span><span>SKINS: <b>${state.ownedSkins.length}/${SKINS.length}</b></span>`;

    if (tabs) {
      tabs.innerHTML = `
        <button type="button" class="shop-tab ${shopTab === 'powers' ? 'on' : ''}" data-tab="powers">${pt ? 'PODERES 3D (Q / E / F)' : '3D POWERS (Q / E / F)'}</button>
        <button type="button" class="shop-tab ${shopTab === 'skins' ? 'on' : ''}" data-tab="skins">${pt ? 'SKINS DA RIN' : 'RIN SKINS'}</button>
      `;
      tabs.querySelectorAll('.shop-tab').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          shopTab = btn.dataset.tab;
          onSound?.('ui_tap');
          renderShop(container, onSound);
        });
      });
    }

    grid.innerHTML = '';

    if (shopTab === 'powers') {
      for (const item of ITEMS) {
        const owned = state.owned.includes(item.id);
        const canBuy = !owned && state.credits >= item.cost;

        const card = document.createElement('div');
        card.className = 'shop-card' + (owned ? ' owned' : '');

        let btnText, btnCls;
        if (owned) {
          btnText = pt ? 'COMPRADO ✓' : 'OWNED ✓';
          btnCls = 'shop-btn eq';
        } else {
          btnText = `${pt ? 'COMPRAR' : 'BUY'} · ${item.cost} CR`;
          btnCls = 'shop-btn' + (canBuy ? '' : ' dis');
        }

        card.innerHTML = `
          <div class="shop-head">
            <div class="ico-wrap">${POWER_ICONS[item.id] || ''}</div>
            <div class="shop-info">
              <div class="shop-nm">${pt ? item.namePt : item.nameEn}</div>
              <div class="shop-tx">${pt ? item.descPt : item.descEn}</div>
            </div>
          </div>
          ${statsHtml(item, pt)}
          <button type="button" class="${btnCls}" ${owned ? 'disabled' : ''}>${btnText}</button>
        `;

        if (!owned) {
          card.querySelector('button').addEventListener('click', (ev) => {
            ev.stopPropagation();
            const res = buyPower(item.id);
            onSound?.(res.ok ? 'implant' : 'ui_tap');
            renderShop(container, onSound);
          });
        }

        grid.appendChild(card);
      }
    } else {
      for (const sk of SKINS) {
        const owned = state.ownedSkins.includes(sk.id);
        const canBuy = !owned && state.credits >= sk.cost;

        const card = document.createElement('div');
        card.className = 'shop-card' + (owned ? ' owned' : '');

        let btnText, btnCls;
        if (owned) {
          btnText = pt ? 'COMPRADO ✓' : 'OWNED ✓';
          btnCls = 'shop-btn eq';
        } else {
          btnText = `${pt ? 'COMPRAR' : 'BUY'} · ${sk.cost} CR`;
          btnCls = 'shop-btn' + (canBuy ? '' : ' dis');
        }

        card.innerHTML = `
          <div class="shop-head">
            <div class="ico-wrap skin-wrap">${skinIconSvg(sk)}</div>
            <div class="shop-info">
              <div class="shop-nm">${pt ? sk.namePt : sk.nameEn}</div>
              <div class="shop-tx">${pt ? sk.descPt : sk.descEn}</div>
            </div>
          </div>
          <button type="button" class="${btnCls}" ${owned ? 'disabled' : ''}>${btnText}</button>
        `;

        if (!owned) {
          card.querySelector('button').addEventListener('click', (ev) => {
            ev.stopPropagation();
            const res = buyOrEquipSkin(sk.id);
            onSound?.(res.ok ? 'implant' : 'ui_tap');
            renderShop(container, onSound);
          });
        }

        grid.appendChild(card);
      }
    }
  }

  function renderInventory(rootEl, onSound) {
    const container = rootEl || document.querySelector('#inventory');
    if (!container) return;
    const pt = isPt();
    const slotsWrap = container.querySelector('.inv-slots');
    const powersWrap = container.querySelector('.inv-powers');
    const skinsWrap = container.querySelector('.inv-skins');
    const hintEl = container.querySelector('.inv-hint');
    if (!slotsWrap || !powersWrap || !skinsWrap) return;

    const slotDescPt = ['Recarga 6s', 'Recarga 9s', 'Ultimate (+50% poder)'];
    const slotDescEn = ['6s Cooldown', '9s Cooldown', 'Ultimate (+50% power)'];

    if (hintEl) {
      hintEl.innerHTML = pt
        ? `SLOT SELECIONADO: <b>TECLA ${SLOT_KEYS[selectedSlot]}</b> (${slotDescPt[selectedSlot]}) · Clique em um poder abaixo para equipar <button type="button" class="inv-reset-btn">RESTAURAR PADRÃO</button>`
        : `SELECTED SLOT: <b>KEY ${SLOT_KEYS[selectedSlot]}</b> (${slotDescEn[selectedSlot]}) · Click a power below to bind <button type="button" class="inv-reset-btn">RESET DEFAULTS</button>`;
      const rst = hintEl.querySelector('.inv-reset-btn');
      if (rst) {
        rst.addEventListener('click', (ev) => {
          ev.stopPropagation();
          state.slots = [...DEFAULT_SLOTS];
          saveState();
          syncHudSkills();
          refreshTitleMeta();
          onSound?.('ui_ok');
          renderInventory(container, onSound);
        });
      }
    }

    // 1. Render Q, E, F Active Skill Slots (with Remove × button & stats!)
    slotsWrap.innerHTML = '';
    for (let i = 0; i < MAX_SLOTS; i++) {
      const id = state.slots[i];
      const item = id ? ITEMS.find((x) => x.id === id) : null;
      const slot = document.createElement('div');
      slot.className = 'inv-slot' + (selectedSlot === i ? ' sel' : '') + (item ? ' filled' : '');
      slot.innerHTML = `
        <div class="slot-top">
          <span class="slot-tag">${pt ? 'TECLA' : 'KEY'} [${SLOT_KEYS[i]}] · ${pt ? slotDescPt[i] : slotDescEn[i]}</span>
          ${item ? `<button type="button" class="slot-rm" title="${pt ? 'Remover poder deste slot' : 'Remove power from this slot'}">×</button>` : ''}
        </div>
        <div class="slot-body">
          ${item
            ? `<div class="ico-wrap sm">${POWER_ICONS[item.id] || ''}</div><div class="slot-meta"><div class="slot-nm">${pt ? item.namePt : item.nameEn}</div><div class="slot-stat">${pt ? item.dmgPt : item.dmgEn}</div></div>`
            : `<div class="slot-empty">${pt ? 'VAZIO' : 'EMPTY'}</div>`}
        </div>
      `;
      slot.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectedSlot = i;
        onSound?.('ui_tap');
        renderInventory(container, onSound);
      });
      const rm = slot.querySelector('.slot-rm');
      if (rm) {
        rm.addEventListener('click', (ev) => {
          ev.stopPropagation();
          clearSlot(i);
          onSound?.('ui_tap');
          renderInventory(container, onSound);
        });
      }
      slotsWrap.appendChild(slot);
    }

    // 2. Render Owned Active Powers (with Damage, Cooldown & Effect stats!)
    powersWrap.innerHTML = '';
    for (const id of state.owned) {
      const item = ITEMS.find((x) => x.id === id);
      if (!item) continue;
      const eqIdx = state.slots.indexOf(id);
      const card = document.createElement('div');
      card.className = 'inv-item' + (eqIdx >= 0 ? ' eq' : '');
      card.innerHTML = `
        <div class="ico-wrap sm">${POWER_ICONS[item.id] || ''}</div>
        <div class="inv-item-info">
          <div class="shop-nm">${pt ? item.namePt : item.nameEn}</div>
          <div class="shop-tx">${pt ? item.descPt : item.descEn}</div>
          ${statsHtml(item, pt)}
        </div>
        <span class="inv-badge">${eqIdx >= 0 ? `${pt ? 'TECLA' : 'KEY'} ${SLOT_KEYS[eqIdx]}` : `→ ${pt ? 'TECLA' : 'KEY'} ${SLOT_KEYS[selectedSlot]}`}</span>
      `;
      card.addEventListener('click', (ev) => {
        ev.stopPropagation();
        equipPowerToSlot(id, selectedSlot);
        onSound?.('ui_ok');
        renderInventory(container, onSound);
      });
      powersWrap.appendChild(card);
    }

    // 3. Render Unlocked Skins
    skinsWrap.innerHTML = '';
    for (const skinId of state.ownedSkins) {
      const sk = SKINS.find((s) => s.id === skinId);
      if (!sk) continue;
      const active = state.activeSkin === sk.id;
      const card = document.createElement('div');
      card.className = 'inv-skin' + (active ? ' eq' : '');
      card.innerHTML = `
        <div class="ico-wrap sm">${skinIconSvg(sk)}</div>
        <div class="inv-skin-nm">${pt ? sk.namePt : sk.nameEn}</div>
        <span class="inv-badge">${active ? (pt ? 'EM USO ✓' : 'ACTIVE ✓') : (pt ? 'USAR' : 'USE')}</span>
      `;
      card.addEventListener('click', (ev) => {
        ev.stopPropagation();
        buyOrEquipSkin(sk.id);
        onSound?.('ui_ok');
        renderInventory(container, onSound);
      });
      skinsWrap.appendChild(card);
    }
  }

  window.__HC_SHOP = {
    ITEMS,
    SKINS,
    MAX_SLOTS,
    SLOT_KEYS,
    DEFAULT_SLOTS,
    get state() {
      return state;
    },
    get lastRun() {
      return lastRunResult;
    },
    getActiveSkin,
    getSkinById: (id) => SKINS.find((s) => s.id === id) || SKINS[0],
    getSkinPreview: (id) => SKIN_3D_PREVIEWS[id] || SKIN_ICONS[id] || SKIN_ICONS.rin_classic,
    applyPortraitSkin,
    syncRinGear,
    generateSkinPreviews,
    createVibeJamPoster,
    syncHudSkills,
    castSlot,
    buyPower,
    equipPowerToSlot,
    clearSlot,
    buyOrEquipSkin,
    applyLoadout,
    recordRun,
    refreshTitleMeta,
    renderShop,
    renderInventory
  };
})();
