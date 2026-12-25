(function () {
  const STORAGE_KEY = 'hollowcore.shop';
  const MAX_SLOTS = 3;
  const SLOT_KEYS = ['Q', 'E', 'F'];
  const DEFAULT_SLOTS = ['arc', 'flare', 'overdrive'];

  // Nano Banana 3 3D ability icons for all 9 active Q/E/F powers
  const pwrImg = (id) => `<img src="./assets/ui/powers/${id}.webp" class="ico3d" style="width:100%;height:100%;object-fit:cover;border-radius:8px;display:block;" alt="" draggable="false">`;
  const POWER_ICONS = {
    arc: pwrImg('arc'),
    flare: pwrImg('flare'),
    overdrive: pwrImg('overdrive'),
    cryo_nova: pwrImg('cryo_nova'),
    aegis_pulse: pwrImg('aegis_pulse'),
    plasma_barrage: pwrImg('plasma_barrage'),
    emp_shock: pwrImg('emp_shock'),
    fury_boost: pwrImg('fury_boost'),
    orbital_strike: pwrImg('orbital_strike')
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
    const src = skin?.art || SKIN_3D_PREVIEWS[skin?.id];
    if (src) {
      const col = skin?.portraitGlow || '#86ffbe';
      return `<img class="skin3d-img" src="${src}" alt="" draggable="false" style="border:2px solid ${col}bb;box-shadow:0 0 14px ${col}44">`;
    }
    return SKIN_ICONS[skin.id] || SKIN_ICONS.rin_classic;
  }

  // Keep hook compatible on boot (Nano Banana 3 artworks in ./assets/skins/*.webp load instantly)
  function generateSkinPreviews() {}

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
      hudPt: 'LANÇAS GELO',
      hudEn: 'ICE LANCES',
      namePt: 'LANÇAS DE GELO',
      nameEn: 'ICE LANCES',
      dmgPt: 'DANO: 65 ÁREA',
      dmgEn: 'DMG: 65 AoE',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'CRISTAIS 3D · 3,2s',
      fxEn: '3D LANCES · 3.2s',
      descPt: 'Lanças de gelo 3D irrompem do chão congelando e perfurando inimigos.',
      descEn: '3D crystal ice lances erupt from the ground, piercing and freezing foes.'
    },
    {
      id: 'aegis_pulse',
      cost: 300,
      hudPt: 'LÂMINAS',
      hudEn: 'BLADES',
      namePt: 'LÂMINAS ESPIRITUAIS',
      nameEn: 'SPIRIT BLADES',
      dmgPt: '48×7 LÂMINAS',
      dmgEn: '48×7 BLADES',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'DEFESA + TELEGUIADA',
      fxEn: 'WARD + HOMING',
      descPt: 'Limpa tiros, dá +25 blindagem e invoca lâminas jade que perseguem alvos.',
      descEn: 'Clears shots, grants +25 armor and summons homing jade spirit blades.'
    },
    {
      id: 'plasma_barrage',
      cost: 350,
      hudPt: 'BOLA FOGO',
      hudEn: 'FIREBALL',
      namePt: 'BOLA DE FOGO & PILAR',
      nameEn: 'FIREBALL & PILLAR',
      dmgPt: '78×3 + PILAR FOGO',
      dmgEn: '78×3 + FLAME PILLAR',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'EXPLODE + QUEIMA',
      fxEn: 'BLAST + PILLARS',
      descPt: 'Lança bolas de fogo 3D que explodem em pilares flamejantes ao bater.',
      descEn: 'Launches 3D fireballs that erupt into molten flame pillars on impact.'
    },
    {
      id: 'emp_shock',
      cost: 400,
      hudPt: 'ROCHAS',
      hudEn: 'ROCK WAVE',
      namePt: 'ONDA DE ROCHAS',
      nameEn: 'ROCK SPIKE WAVE',
      dmgPt: 'DANO: 85 LINHA',
      dmgEn: 'DMG: 85 WAVE',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: '11 ESPINHOS · 2,4s',
      fxEn: '11 SPIKES · 2.4s',
      descPt: 'Onda de rochas vulcânicas 3D explode pelo chão esmagando e atordoando.',
      descEn: '3D basalt rock spikes erupt in a seismic wave, crushing and stunning foes.'
    },
    {
      id: 'fury_boost',
      cost: 450,
      hudPt: 'ARCANOS',
      hudEn: 'MISSILES',
      namePt: 'MÍSSEIS ARCANOS',
      nameEn: 'ARCANE MISSILES',
      dmgPt: '52×6 + TIRO RÁPIDO',
      dmgEn: '52×6 + RAPID FIRE',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'RECARGA + ORBS 3D',
      fxEn: 'RELOAD + 3D ORBS',
      descPt: 'Recarrega a arma, dá tiro rápido e lança mísseis arcanos teleguiados.',
      descEn: 'Reloads gun, grants rapid fire and fires homing arcane missiles.'
    },
    {
      id: 'orbital_strike',
      cost: 550,
      hudPt: 'METEORO',
      hudEn: 'METEOR',
      namePt: 'METEORO CELESTE',
      nameEn: 'SKY METEOR',
      dmgPt: '160×3 (×5 NO F)',
      dmgEn: '160×3 (×5 ON F)',
      cdPt: 'CD: 6s (Q) / 9s (E)',
      cdEn: 'CD: 6s (Q) / 9s (E)',
      fxPt: 'CRATERA + ONDA',
      fxEn: 'CRATER + BLAST',
      descPt: 'Invoca meteoros flamejantes 3D do céu criando crateras e explosões massivas.',
      descEn: 'Calls blazing 3D meteors from the sky causing massive craters and blasts.'
    }
  ];

  const SKINS = [
    {
      id: 'rin_classic',
      cost: 0,
      art: './assets/skins/rin_classic.webp',
      namePt: 'RIN CLÁSSICA',
      nameEn: 'CLASSIC RIN',
      descPt: 'Operativa original com cabelo prateado, faixa laranja e jaqueta tática da divisão.',
      descEn: 'Original operative with silver hair, orange armband and division tactical jacket.',
      active: 0,
      hair: [0.78, 0.78, 0.84],
      suit: [1, 1, 1],
      accent: [0.95, 0.48, 0.05],
      rim: [0, 0, 0],
      portraitGlow: '#86ffbe'
    },
    {
      id: 'rin_ninja',
      cost: 300,
      art: './assets/skins/rin_ninja.webp',
      namePt: 'NINJA SOMBRIA',
      nameEn: 'SHADOW NINJA',
      descPt: 'Traje shinobi carbono, máscara furtiva, faixa esmeralda e katanas cruzadas 3D.',
      descEn: 'Carbon shinobi armor, stealth half-mask, emerald scarf and 3D crossed katanas.',
      active: 1,
      hair: [0.08, 0.10, 0.12],
      suit: [0.09, 0.13, 0.12],
      accent: [0.22, 1.0, 0.65],
      rim: [0.16, 0.95, 0.56],
      portraitGlow: '#4dffb0'
    },
    {
      id: 'rin_crimson',
      cost: 350,
      art: './assets/skins/rin_crimson.webp',
      namePt: 'VALQUÍRIA CARMESIM',
      nameEn: 'CRIMSON VALKYRIE',
      descPt: 'Cabelo rubro, visor tático, armadura escarlate com núcleo e asas mecânicas 3D.',
      descEn: 'Crimson hair, tactical visor, scarlet chest-core armor and 3D mechanical wings.',
      active: 1,
      hair: [0.94, 0.18, 0.26],
      suit: [0.46, 0.09, 0.13],
      accent: [1.0, 0.35, 0.46],
      rim: [1.0, 0.22, 0.34],
      portraitGlow: '#ff4566'
    },
    {
      id: 'rin_cyber',
      cost: 400,
      art: './assets/skins/rin_cyber.webp',
      namePt: 'ESPECTRO CIBERNÉTICO',
      nameEn: 'CYBER PHANTOM',
      descPt: 'Cabelo violeta neon, visor magenta, traje índigo com reator dorsal e halo 3D.',
      descEn: 'Neon violet hair, magenta visor, indigo spine-reactor suit and 3D holographic halo.',
      active: 1,
      hair: [0.68, 0.34, 1.0],
      suit: [0.15, 0.11, 0.38],
      accent: [0.85, 0.55, 1.0],
      rim: [0.70, 0.30, 1.0],
      portraitGlow: '#c084ff'
    },
    {
      id: 'rin_frost',
      cost: 450,
      art: './assets/skins/rin_frost.webp',
      namePt: 'ZERO ABSOLUTO',
      nameEn: 'SUBZERO UNIT',
      descPt: 'Cabelo azul-gelo, casaco ártico branco-ciano com ombreiras e cristais de gelo 3D.',
      descEn: 'Ice-blue hair, arctic white-cyan coat with shoulder cores and 3D ice crystal spires.',
      active: 1,
      hair: [0.58, 0.90, 1.0],
      suit: [0.52, 0.72, 0.86],
      accent: [0.35, 0.96, 1.0],
      rim: [0.24, 0.90, 1.0],
      portraitGlow: '#66e3ff'
    },
    {
      id: 'rin_gold',
      cost: 500,
      art: './assets/skins/rin_gold.webp',
      namePt: 'SAMURAI DOURADO',
      nameEn: 'GOLD SAMURAI',
      descPt: 'Cabelo negro, armadura negra e ouro com ombreiras sode, crista Kabuto e katana solar.',
      descEn: 'Black hair, obsidian & gold sode armor, 3D Kabuto crest and blazing solar katana.',
      active: 1,
      hair: [0.09, 0.08, 0.08],
      suit: [0.62, 0.45, 0.12],
      accent: [1.0, 0.86, 0.28],
      rim: [1.0, 0.78, 0.16],
      portraitGlow: '#ffd24d'
    },
    {
      id: 'rin_santa_2026',
      cost: 600,
      art: './assets/skins/rin_santa_2026.jpg',
      namePt: 'RIN PAPAI NOEL',
      nameEn: 'SANTA RIN',
      descPt: 'Skin Lendária limitada (até 30/12)! Gorro 3D, faixa do Brasil, aura dourada e pegadas de neve. Bônus: +12% Ataque, +6% Velocidade, +10% Créditos.',
      descEn: 'Limited Legendary skin (until Dec 30)! 3D Santa hat, Brazil armband, golden aura & snow footsteps. Bonus: +12% ATK, +6% Speed, +10% Credits.',
      rarity: 'legendary',
      limited: true,
      tagPt: 'NATAL 2026',
      tagEn: 'XMAS 2026',
      bonusPt: '+12% ATK · +6% VEL · +10% CR',
      bonusEn: '+12% ATK · +6% SPD · +10% CR',
      dmgMult: 1.12,
      spdMult: 1.06,
      crMult: 1.10,
      availableUntil: '2026-12-30T23:59:59-03:00',
      active: 1,
      hair: [0.92, 0.94, 0.98],
      suit: [0.76, 0.08, 0.11],
      accent: [1.0, 0.88, 0.35],
      rim: [1.28, 0.92, 0.24],
      portraitGlow: '#ffd24d'
    }
  ];

  function normalizeState(raw) {
    const baseOwned = [...DEFAULT_SLOTS];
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
      const powerLevels = {};
      const rawLvls = raw.powerLevels && typeof raw.powerLevels === 'object' ? raw.powerLevels : {};
      for (const id of owned) {
        const n = Math.floor(Number(rawLvls[id]));
        powerLevels[id] = Number.isFinite(n) ? Math.max(1, Math.min(5, n)) : 1;
      }
      return {
        credits: Number.isFinite(raw.credits) ? Math.max(0, Math.floor(raw.credits)) : 500,
        bestScore: Number.isFinite(raw.bestScore) ? Math.max(0, Math.floor(raw.bestScore)) : 0,
        bestFloor: Number.isFinite(raw.bestFloor) ? Math.max(0, Math.floor(raw.bestFloor)) : 0,
        owned,
        slots,
        ownedSkins,
        activeSkin,
        powerLevels,
        updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0
      };
    }
    const powerLevels = {};
    for (const id of baseOwned) powerLevels[id] = 1;
    return {
      credits: 500,
      bestScore: 0,
      bestFloor: 0,
      owned: baseOwned,
      slots: [...DEFAULT_SLOTS],
      ownedSkins: ['rin_classic'],
      activeSkin: 'rin_classic',
      powerLevels,
      updatedAt: 0
    };
  }

  const MAX_POWER_LV = 5;
  const UPGRADE_COSTS = [0, 150, 250, 400, 600]; // Lv 1->2, 2->3, 3->4, 4->5
  const POWER_BASE_STATS = {
    arc: { baseDmg: 42, unitPt: '×4', unitEn: '×4', cdQ: 6, cdE: 9 },
    flare: { baseDmg: 28, unitPt: '/s', unitEn: '/s', cdQ: 6, cdE: 9 },
    overdrive: { baseDmg: 95, unitPt: '×8', unitEn: '×8', cdQ: 0, cdE: 0 },
    cryo_nova: { baseDmg: 65, unitPt: '', unitEn: '', cdQ: 6, cdE: 9 },
    aegis_pulse: { baseDmg: 48, unitPt: '×7', unitEn: '×7', cdQ: 6, cdE: 9 },
    plasma_barrage: { baseDmg: 78, unitPt: '×3', unitEn: '×3', cdQ: 6, cdE: 9 },
    emp_shock: { baseDmg: 85, unitPt: '', unitEn: '', cdQ: 6, cdE: 9 },
    fury_boost: { baseDmg: 52, unitPt: '×5', unitEn: '×5', cdQ: 6, cdE: 9 },
    orbital_strike: { baseDmg: 160, unitPt: '×3', unitEn: '×3', cdQ: 6, cdE: 9 }
  };

  function getPowerLevel(id) {
    const n = Math.floor(Number(state?.powerLevels?.[id]));
    return Number.isFinite(n) ? Math.max(1, Math.min(MAX_POWER_LV, n)) : 1;
  }

  function getPowerMult(lv) {
    const c = Math.max(1, Math.min(MAX_POWER_LV, Math.floor(Number(lv) || 1)));
    return 1 + 0.15 * (c - 1);
  }

  function getPowerMultById(id) {
    return getPowerMult(getPowerLevel(id));
  }

  function getPowerCdMult(lv) {
    const c = Math.max(1, Math.min(MAX_POWER_LV, Math.floor(Number(lv) || 1)));
    return 1 - 0.05 * (c - 1);
  }

  function getUpgradeCost(lv) {
    const c = Math.max(1, Math.min(MAX_POWER_LV, Math.floor(Number(lv) || 1)));
    return c >= MAX_POWER_LV ? 0 : (UPGRADE_COSTS[c] || 600);
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return normalizeState(raw);
    } catch {}
    return normalizeState(null);
  }

  let state = loadState();
  let lastRunResult = null;
  let shopTab = 'powers';
  let invTab = 'slots';
  let selectedSlot = 0; // 0=Q, 1=E, 2=F

  function saveState(skipCloud) {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    if (!skipCloud) window.__HC_VJ?.syncCloudSave?.();
  }

  function exportSave() {
    let coopName = '';
    try { coopName = localStorage.getItem('hollowcore.coopName') || ''; } catch {}
    return {
      ...normalizeState(state),
      coopName,
      lang: window.__HC_I18N?.lang || 'pt'
    };
  }

  function importSave(raw) {
    if (!raw || typeof raw !== 'object') return false;
    state = normalizeState(raw);
    saveState(true);
    if (raw.coopName && typeof raw.coopName === 'string') {
      try { localStorage.setItem('hollowcore.coopName', raw.coopName.slice(0, 16)); } catch {}
    }
    applyPortraitSkin();
    syncHudSkills();
    refreshTitleMeta();
    const shopEl = document.querySelector('#shop.on');
    if (shopEl) renderShop(shopEl);
    const invEl = document.querySelector('#inventory.on');
    if (invEl) renderInventory(invEl);
    return true;
  }

  function resetToGuest() {
    state = normalizeState(null);
    runBankedCredits = 0;
    runBankedFloor = 0;
    lastRunResult = null;
    try { localStorage.removeItem('hollowcore.coopName'); } catch {}
    saveState(true);
    applyPortraitSkin();
    syncHudSkills();
    refreshTitleMeta();
    const shopEl = document.querySelector('#shop.on');
    if (shopEl) renderShop(shopEl);
    const invEl = document.querySelector('#inventory.on');
    if (invEl) renderInventory(invEl);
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

  // Attach sculpted 3D accessories directly to Rin's skeleton bones (head, chest, arms)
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

    const { Group, Mesh, Box, Mat, Geo, Attr, Ico } = three;
    const head = o.bone.head;
    const chest = o.bone.chest;
    const armL = o.bone.upperarm_L;
    const armR = o.bone.upperarm_R;

    const addPart = (parent, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, glowRgb = null, opacity = 1) => {
      if (!parent) return;
      const mat = new Mat({
        color,
        transparent: opacity < 1 || !!glowRgb,
        opacity,
        blending: glowRgb ? 2 : 1,
        depthWrite: !glowRgb && opacity >= 0.99,
        side: 2
      });
      if (glowRgb) mat.color.setRGB(glowRgb[0], glowRgb[1], glowRgb[2]);
      const m = new Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.renderOrder = glowRgb ? 3 : 2;
      parent.add(m);
      return m;
    };

    const addBox = (parent, w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0, glowRgb = null, opacity = 1) =>
      addPart(parent, new Box(w, h, d), color, x, y, z, rx, ry, rz, glowRgb, opacity);

    // Sculpted 6-sided tapered crystal/spike pointing +Y
    const makeCrystal = (r, h) => {
      if (!Geo || !Attr) return new Box(r * 1.4, h, r * 1.4);
      const pos = [];
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
        pos.push(Math.cos(a0) * r, 0, Math.sin(a0) * r, Math.cos(a1) * r, 0, Math.sin(a1) * r, 0, h, 0);
      }
      const g = new Geo();
      g.setAttribute('position', new Attr(pos, 3));
      g.computeVertexNormals();
      return g;
    };

    // Sculpted tapered katana blade / wing feather along +Y
    const makeTaperedBlade = (bw, tw, h, d) => {
      if (!Geo || !Attr) return new Box(bw, h, d);
      const x0 = bw * 0.5, x1 = tw * 0.5, z0 = d * 0.5, y0 = -h * 0.5, y1 = h * 0.5;
      const pos = [
        -x0, y0, z0, x0, y0, z0, x1, y1, 0,
        -x0, y0, z0, x1, y1, 0, -x1, y1, 0,
        -x0, y0, -z0, x1, y1, 0, x0, y0, -z0,
        -x0, y0, -z0, -x1, y1, 0, x1, y1, 0
      ];
      const g = new Geo();
      g.setAttribute('position', new Attr(pos, 3));
      g.computeVertexNormals();
      return g;
    };

    const headG = new Group();
    const chestG = new Group();
    const armLG = new Group();
    const armRG = new Group();

    if (skId === 'rin_ninja') {
      // Sculpted carbon stealth half-mask + glowing mint headband & tapered back ribbons
      addBox(headG, 0.21, 0.085, 0.12, 0x0b1210, 0, 0.055, 0.115);
      addBox(headG, 0.14, 0.018, 0.02, 0x55ffb8, 0, 0.06, 0.178, 0, 0, 0, [0.4, 2.1, 1.3]);
      addBox(headG, 0.27, 0.042, 0.27, 0x164a38, 0, 0.24, 0.01);
      // Crossed sculpted katanas with dark scabbards, glowing emerald edge & diamond tsuba guards
      for (const sgn of [-1, 1]) {
        const ang = sgn * 0.55;
        addPart(chestG, makeTaperedBlade(0.036, 0.014, 1.06, 0.026), 0x0b1210, 0, 0.25, -0.155, 0, 0, ang);
        addPart(chestG, makeTaperedBlade(0.016, 0.006, 1.04, 0.016), 0x55ffb8, 0, 0.25, -0.172, 0, 0, ang, [0.35, 2.2, 1.3]);
        addBox(chestG, 0.10, 0.024, 0.055, 0x4dffb0, -sgn * 0.22, 0.59, -0.155, 0, 0, ang, [0.3, 1.8, 1.1]);
      }
      // Sculpted flowing emerald scarf collar + dual trailing ribbons
      addBox(chestG, 0.27, 0.065, 0.25, 0x114534, 0, 0.36, 0.0);
      addPart(chestG, makeTaperedBlade(0.075, 0.022, 0.44, 0.014), 0x1fd184, 0.06, 0.26, -0.25, -1.05, 0.2, 0);
      addPart(chestG, makeTaperedBlade(0.055, 0.016, 0.38, 0.012), 0x6effbe, -0.05, 0.22, -0.23, -1.12, -0.22, 0, [0.25, 1.5, 0.95]);
      // Glowing shinobi forearm bands
      addBox(armLG, 0.11, 0.03, 0.11, 0x4dffb0, 0, -0.18, 0, 0, 0, 0, [0.3, 1.9, 1.2]);
      addBox(armRG, 0.11, 0.03, 0.11, 0x4dffb0, 0, -0.18, 0, 0, 0, 0, [0.3, 1.9, 1.2]);
    } else if (skId === 'rin_crimson') {
      // Ruby tactical visor over right eye + glowing crimson chest reactor core
      addBox(headG, 0.13, 0.055, 0.03, 0xff3b5c, -0.05, 0.15, 0.16, 0, 0.15, -0.1, [2.2, 0.35, 0.55], 0.84);
      addPart(chestG, Ico ? new Ico(0.055, 1) : new Box(0.09, 0.09, 0.05), 0xff4566, 0, 0.25, 0.145, 0, 0, 0, [2.5, 0.45, 0.6]);
      // Swept-back sculpted multi-blade crimson mechanical wings
      for (const sgn of [-1, 1]) {
        addBox(chestG, 0.09, 0.24, 0.07, 0x1b090e, sgn * 0.11, 0.29, -0.15, 0, 0, -sgn * 0.2);
        addPart(chestG, makeTaperedBlade(0.11, 0.025, 0.66, 0.022), 0xff3b5c, sgn * 0.36, 0.42, -0.19, 0.25, sgn * 0.36, -sgn * 1.12, [2.2, 0.35, 0.55]);
        addPart(chestG, makeTaperedBlade(0.085, 0.02, 0.52, 0.018), 0xff6b85, sgn * 0.31, 0.27, -0.18, 0.2, sgn * 0.36, -sgn * 1.32, [2.4, 0.6, 0.75]);
        addPart(chestG, makeTaperedBlade(0.065, 0.016, 0.38, 0.015), 0xff9eb0, sgn * 0.24, 0.14, -0.17, 0.15, sgn * 0.36, -sgn * 1.48, [2.4, 0.9, 1.0]);
      }
    } else if (skId === 'rin_cyber') {
      // Smooth 16-segment neon violet holographic Halo + glowing magenta cyber-visor + spine reactor
      const r = 0.26, y = 0.46;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        addBox(headG, 0.105, 0.024, 0.024, 0xd8a8ff, Math.sin(ang) * r, y, Math.cos(ang) * r, 0, ang, 0, [1.5, 0.65, 2.5]);
      }
      addBox(headG, 0.24, 0.062, 0.032, 0xe89eff, 0, 0.155, 0.155, 0, 0, 0, [2.0, 0.75, 2.6], 0.85);
      addBox(chestG, 0.14, 0.28, 0.07, 0x16092b, 0, 0.22, -0.15);
      for (let i = 0; i < 4; i++) {
        addBox(chestG, 0.055, 0.04, 0.03, 0xd8a8ff, 0, 0.12 + i * 0.07, -0.195, 0, 0, 0, [1.6, 0.7, 2.6]);
      }
    } else if (skId === 'rin_frost') {
      // Sharp 6-sided faceted glowing Cryo Crystal Spires + icy shoulder cores
      addPart(chestG, makeCrystal(0.052, 0.56), 0x8ef2ff, -0.17, 0.27, -0.15, -0.28, 0, 0.48, [0.55, 1.85, 2.5]);
      addPart(chestG, makeCrystal(0.052, 0.56), 0x8ef2ff, 0.17, 0.27, -0.15, -0.28, 0, -0.48, [0.55, 1.85, 2.5]);
      addPart(chestG, makeCrystal(0.06, 0.68), 0xd8fbff, 0, 0.29, -0.17, -0.35, 0, 0, [0.95, 2.2, 2.6]);
      addPart(chestG, makeCrystal(0.038, 0.42), 0x5ce1ff, -0.26, 0.22, -0.13, -0.18, 0, 0.78, [0.45, 1.65, 2.4]);
      addPart(chestG, makeCrystal(0.038, 0.42), 0x5ce1ff, 0.26, 0.22, -0.13, -0.18, 0, -0.78, [0.45, 1.65, 2.4]);
      // Shoulder cryo armor cores
      addBox(armLG, 0.15, 0.12, 0.15, 0xdcf7ff, 0.02, 0.04, 0);
      addBox(armRG, 0.15, 0.12, 0.15, 0xdcf7ff, -0.02, 0.04, 0);
      addBox(armLG, 0.06, 0.06, 0.16, 0x5ce1ff, 0.02, 0.04, 0, 0, 0, 0, [0.5, 2.0, 2.6]);
      addBox(armRG, 0.06, 0.06, 0.16, 0x5ce1ff, -0.02, 0.04, 0, 0, 0, 0, [0.5, 2.0, 2.6]);
    } else if (skId === 'rin_gold') {
      // Sculpted Golden Kabuto Crescent Horns + Samurai sode shoulder plates + Solar Katana
      addPart(headG, makeTaperedBlade(0.042, 0.01, 0.34, 0.02), 0xffd24d, -0.10, 0.39, 0.14, -0.16, 0, 0.56, [2.4, 1.85, 0.45]);
      addPart(headG, makeTaperedBlade(0.042, 0.01, 0.34, 0.02), 0xffd24d, 0.10, 0.39, 0.14, -0.16, 0, -0.56, [2.4, 1.85, 0.45]);
      addBox(headG, 0.10, 0.052, 0.028, 0xfff0a6, 0, 0.28, 0.16, 0, 0, 0, [2.5, 2.1, 0.65]);
      // Layered Samurai sode shoulder pauldrons
      for (const sgn of [-1, 1]) {
        const grp = sgn < 0 ? armRG : armLG;
        addBox(grp, 0.16, 0.055, 0.16, 0x1e1810, -sgn * 0.02, 0.06, 0);
        addBox(grp, 0.17, 0.024, 0.17, 0xffd24d, -sgn * 0.02, 0.02, 0, 0, 0, 0, [2.0, 1.5, 0.35]);
        addBox(grp, 0.16, 0.045, 0.16, 0x1e1810, -sgn * 0.02, -0.03, 0);
      }
      // Long blazing Solar-Gold Katana across back
      addPart(chestG, makeTaperedBlade(0.042, 0.016, 1.15, 0.028), 0x2b1e06, 0, 0.25, -0.16, 0, 0, 0.52);
      addPart(chestG, makeTaperedBlade(0.022, 0.008, 1.12, 0.016), 0xffd24d, 0, 0.25, -0.18, 0, 0, 0.52, [2.5, 1.9, 0.4]);
      addBox(chestG, 0.11, 0.026, 0.06, 0xffe485, -0.22, 0.64, -0.16, 0, 0, 0.52, [2.4, 2.0, 0.55]);
    } else if (skId === 'rin_santa_2026') {
      // 3D Santa Hat (crisp non-blown-out white fur brim, tilted red cone tiers, white pom-pom)
      addBox(headG, 0.29, 0.06, 0.29, 0xf2f0eb, 0, 0.25, 0.01, -0.08, 0, 0.06, [0.14, 0.14, 0.16]);
      addBox(headG, 0.23, 0.09, 0.23, 0xc81626, 0.01, 0.33, -0.01, -0.14, 0, 0.12);
      addBox(headG, 0.16, 0.08, 0.16, 0xb8101f, 0.04, 0.40, -0.04, -0.22, 0, 0.24);
      addBox(headG, 0.095, 0.07, 0.095, 0xa30e1b, 0.10, 0.45, -0.07, -0.28, 0, 0.45);
      addBox(headG, 0.082, 0.082, 0.082, 0xf5f5f5, 0.16, 0.44, -0.09, 0, 0, 0, [0.22, 0.22, 0.24]);
      // Goku / Super Saiyan blazing 360° golden ki aura flames wrapping the entire character
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const r = 0.36 + (i % 2) * 0.09;
        const h = (i % 3 === 0) ? 1.18 : (i % 2 === 0 ? 0.96 : 0.78);
        const col = i % 3 === 0 ? 0xfff3a8 : (i % 2 === 0 ? 0xffd24d : 0xffae24);
        const glow = i % 3 === 0 ? [2.6, 2.35, 1.05] : [2.5, 1.85, 0.35];
        addPart(
          chestG,
          makeTaperedBlade(0.115, 0.012, h, 0.025),
          col,
          Math.cos(ang) * r,
          -0.22 + h * 0.42,
          Math.sin(ang) * r,
          Math.sin(ang) * 0.14,
          -ang + Math.PI / 2,
          Math.cos(ang) * -0.14,
          glow,
          i % 3 === 0 ? 0.58 : 0.42
        );
      }
      // Subtle lower golden energy ring around feet/legs
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        addBox(chestG, 0.22, 0.024, 0.032, 0xffd24d, Math.cos(ang) * 0.48, -0.58, Math.sin(ang) * 0.48, 0, -ang + Math.PI / 2, 0, [2.4, 1.8, 0.32], 0.55);
      }
      // Fluffy white fur coat collar & gold waist buckle
      addBox(chestG, 0.27, 0.055, 0.21, 0xf0eee9, 0, 0.30, 0.0, 0, 0, 0, [0.1, 0.1, 0.12]);
      addBox(chestG, 0.24, 0.045, 0.18, 0x3b2612, 0, -0.02, 0.02);
      addBox(chestG, 0.085, 0.06, 0.04, 0xffd24d, 0, -0.02, 0.12, 0, 0, 0, [1.85, 1.45, 0.32]);
      // White fur sleeve cuffs
      for (const sgn of [-1, 1]) {
        const grp = sgn < 0 ? armRG : armLG;
        addBox(grp, 0.115, 0.042, 0.115, 0xf0eee9, 0, -0.20, 0, 0, 0, 0, [0.1, 0.1, 0.12]);
      }
      // Brazil Flag Armband on left upper arm (green band + yellow diamond + blue globe)
      addBox(armLG, 0.132, 0.062, 0.132, 0x009c3b, 0, -0.06, 0, 0, 0, 0, [0.15, 0.95, 0.32]);
      addBox(armLG, 0.042, 0.042, 0.022, 0xffdf00, 0.068, -0.06, 0, 0, 0, Math.PI / 4, [1.6, 1.35, 0.18]);
      addBox(armLG, 0.022, 0.022, 0.024, 0x002776, 0.070, -0.06, 0, 0, 0, 0, [0.2, 0.4, 1.2]);
      addBox(armLG, 0.042, 0.042, 0.022, 0xffdf00, -0.068, -0.06, 0, 0, 0, Math.PI / 4, [1.6, 1.35, 0.18]);
      addBox(armLG, 0.022, 0.022, 0.024, 0x002776, -0.070, -0.06, 0, 0, 0, 0, [0.2, 0.4, 1.2]);
      // Side gold shoulder aura pips
      addBox(armRG, 0.14, 0.018, 0.14, 0xffd24d, 0, 0.03, 0, 0, 0, 0, [2.0, 1.5, 0.3], 0.72);
      addBox(armLG, 0.14, 0.018, 0.14, 0xffd24d, 0, 0.03, 0, 0, 0, 0, [2.0, 1.5, 0.3], 0.72);
    }

    if (head && headG.children.length) { head.add(headG); o._hcGear.push(headG); }
    if (chest && chestG.children.length) { chest.add(chestG); o._hcGear.push(chestG); }
    if (armL && armLG.children.length) { armL.add(armLG); o._hcGear.push(armLG); }
    if (armR && armRG.children.length) { armR.add(armRG); o._hcGear.push(armRG); }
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

  // Sync the 3 HUD skill boxes (.skill.arc, .skill.flare, .skill.od) AND Mobile Touch buttons (.tbtn)
  function syncHudSkills() {
    const selectors = ['.hud .skill.arc', '.hud .skill.flare', '.hud .skill.od'];
    const touchSelectors = ['.tbtn.tarc', '.tbtn.tflare', '.tbtn.tover'];
    const pt = isPt();
    const fillIconContainer = (el, item) => {
      if (!el) return;
      el.querySelectorAll('img, svg.hud-ico3d').forEach((n) => n.remove());
      if (item) {
        const iconSrc = item.nativeIcon || `./assets/ui/powers/${item.id}.webp`;
        const img1 = document.createElement('img');
        img1.src = iconSrc;
        img1.alt = '';
        img1.draggable = false;
        const img2 = document.createElement('img');
        img2.className = 'lit';
        img2.src = iconSrc;
        img2.alt = '';
        img2.draggable = false;
        el.prepend(img1, img2);
      }
    };
    selectors.forEach((sel, idx) => {
      const root = document.querySelector(sel);
      const id = state.slots[idx];
      const item = id ? ITEMS.find((x) => x.id === id) : null;
      if (root) {
        root.classList.toggle('empty-slot', !item);
        const nm = root.querySelector('.nm');
        if (nm) {
          nm.dataset.i18nEn = item ? item.hudEn : 'EMPTY';
          nm.textContent = item ? (pt ? item.hudPt : item.hudEn) : (pt ? 'VAZIO' : 'EMPTY');
        }
        fillIconContainer(root.querySelector('.ico'), item);
      }
      const tbtn = document.querySelector(touchSelectors[idx]);
      if (tbtn) {
        tbtn.style.opacity = item ? '' : '0.32';
        fillIconContainer(tbtn, item);
      }
    });
  }

  function emitSkinDashTrail(lv) {
    if (!lv?.player || !lv?.fx) return;
    const skId = state.activeSkin || 'rin_classic';
    const p = lv.player;
    const dx = -(p.dashX || 0) * 1.4, dz = -(p.dashZ || 0) * 1.4;
    if (skId === 'rin_ninja') lv.fx.sparks?.(p.x, 0.7, p.z, dx, 0.3, dz, 3, 4.2, 0.9, [0.35, 2.2, 1.3]);
    else if (skId === 'rin_crimson') lv.fx.sparks?.(p.x, 0.7, p.z, dx, 0.3, dz, 3, 4.2, 0.9, [2.4, 0.4, 0.55]);
    else if (skId === 'rin_cyber') lv.fx.sparks?.(p.x, 0.7, p.z, dx, 0.3, dz, 3, 4.2, 0.9, [1.5, 0.5, 2.5]);
    else if (skId === 'rin_frost') lv.fx.sparks?.(p.x, 0.7, p.z, dx, 0.3, dz, 3, 4.2, 0.9, [0.6, 2.1, 2.5]);
    else if (skId === 'rin_gold') lv.fx.sparks?.(p.x, 0.7, p.z, dx, 0.3, dz, 4, 4.6, 1.0, [2.5, 2.0, 0.5]);
    else if (skId === 'rin_santa_2026') {
      lv.fx.sparks?.(p.x, 0.75, p.z, dx, 0.35, dz, 4, 4.0, 1.0, [2.2, 2.3, 2.5]);
      lv.fx.sparks?.(p.x, 0.62, p.z, dx * 0.8, 0.25, dz * 0.8, 2, 3.8, 0.9, [2.4, 0.45, 0.45]);
    }
  }

  // Execute the active power equipped in slotIdx (0=Q, 1=E, 2=F)
  function castSlot(lv, slotIdx) {
    const id = state.slots[slotIdx];
    if (!id) return; // Empty slot — nothing equipped on this key!
    window.__HC_COOP?.sendSkill(lv, slotIdx, id);
    const p = lv.player;
    const mult = slotIdx === 2 ? 1.5 : 1; // Slot F (Overdrive) gives +50% ultimate bonus!
    const pwrLv = getPowerLevel(id);
    const pwrMult = getPowerMult(pwrLv);
    const cdMult = getPowerCdMult(pwrLv);
    const dmgScale = (1 + 0.18 * p.imp('target')) * mult * pwrMult;

    // Set the proper slot cooldown or consume Overdrive charge
    const setCd = () => {
      if (slotIdx === 0) lv.arcCd = 6 * (0.85 ** p.imp('cycler')) * cdMult;
      else if (slotIdx === 1) lv.flareCd = 9 * (0.85 ** p.imp('cycler')) * cdMult;
      else lv.od = 0;
    };

    const withPowerImp = (fn) => {
      if (pwrMult <= 1 || typeof p.imp !== 'function') return fn();
      const origImp = p.imp.bind(p);
      p.imp = (k) => (k === 'target' ? origImp(k) + (pwrMult - 1) / 0.18 : origImp(k));
      try { return fn(); } finally { p.imp = origImp; }
    };

    if (id === 'arc') {
      const prevArc = lv.arcCd, prevFlr = lv.flareCd, prevOd = lv.od;
      withPowerImp(() => lv.castArc());
      lv.arcCd = prevArc; lv.flareCd = prevFlr; lv.od = prevOd;
      setCd();
      return;
    }
    if (id === 'flare') {
      const prevArc = lv.arcCd, prevFlr = lv.flareCd, prevOd = lv.od;
      const beforeN = lv.flares?.length || 0;
      withPowerImp(() => lv.throwFlare());
      if (lv.flares && lv.flares.length > beforeN) {
        const fl = lv.flares[lv.flares.length - 1];
        if (fl) fl.dmgScale = pwrMult;
      }
      lv.arcCd = prevArc; lv.flareCd = prevFlr; lv.od = prevOd;
      setCd();
      return;
    }
    if (id === 'overdrive') {
      const prevArc = lv.arcCd, prevFlr = lv.flareCd, prevOd = lv.od;
      lv._odDmgMult = pwrMult;
      withPowerImp(() => lv.overdrive());
      lv.arcCd = prevArc; lv.flareCd = prevFlr; lv.od = prevOd;
      setCd();
      return;
    }

    setCd();
    if (window.__HC_VFX?.castSpell?.(lv, id, slotIdx, true)) {
      const titles = {
        cryo_nova: isPt() ? 'LANÇAS DE GELO' : 'ICE LANCES',
        aegis_pulse: isPt() ? 'LÂMINAS ESPIRITUAIS' : 'SPIRIT BLADES',
        plasma_barrage: isPt() ? 'BOLA DE FOGO' : 'FIREBALL',
        emp_shock: isPt() ? 'ONDA DE ROCHAS' : 'ROCK SPIKE WAVE',
        fury_boost: isPt() ? 'MÍSSEIS ARCANOS' : 'ARCANE MISSILES',
        orbital_strike: isPt() ? 'METEORO CELESTE' : 'SKY METEOR'
      };
      if (titles[id]) {
        lv.events.push({ type: 'banner', title: titles[id], tone: id === 'orbital_strike' ? 'alert' : id === 'aegis_pulse' || id === 'fury_boost' ? 'ok' : 'info' });
      }
      return;
    }
  }

  function buyPower(id) {
    const item = ITEMS.find((i) => i.id === id);
    if (!item) return { ok: false };
    if (state.owned.includes(id)) return { ok: true, action: 'owned' };
    if (state.credits < item.cost) return { ok: false, reason: 'funds' };
    state.credits -= item.cost;
    state.owned.push(id);
    if (!state.powerLevels) state.powerLevels = {};
    state.powerLevels[id] = state.powerLevels[id] || 1;
    saveState();
    refreshTitleMeta();
    return { ok: true, action: 'bought' };
  }

  function upgradePower(id) {
    const item = ITEMS.find((i) => i.id === id);
    if (!item || !state.owned.includes(id)) return { ok: false, reason: 'unowned' };
    const lv = getPowerLevel(id);
    if (lv >= MAX_POWER_LV) return { ok: false, reason: 'max', level: lv };
    const cost = getUpgradeCost(lv);
    if (state.credits < cost) return { ok: false, reason: 'funds', level: lv, cost };
    state.credits -= cost;
    if (!state.powerLevels) state.powerLevels = {};
    state.powerLevels[id] = lv + 1;
    saveState();
    refreshTitleMeta();
    return { ok: true, action: 'upgraded', level: lv + 1, cost };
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

  function isSkinAvailable(sk) {
    if (!sk?.availableUntil) return true;
    const until = Date.parse(sk.availableUntil);
    return Number.isNaN(until) ? true : Date.now() <= until;
  }

  function ensureXmasSkinStyles() {
    if (document.getElementById('hc-xmas-skin-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-xmas-skin-css';
    st.textContent = `
      .sk-tags{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 3px}
      .sk-tag{font-family:var(--mono,'Share Tech Mono',monospace);font-size:9.5px;font-weight:700;letter-spacing:.08em;padding:2px 6px;border-radius:3px;text-transform:uppercase;line-height:1.2}
      .sk-tag.leg{background:linear-gradient(90deg,#ffd24d,#ff9f2e);color:#1d1202;box-shadow:0 0 8px rgba(255,210,77,.4)}
      .sk-tag.lim{background:#e0283c;color:#fff6f7;box-shadow:0 0 8px rgba(224,40,60,.45)}
      .sk-tag.ev{background:#1cc76b;color:#031a0d}
      .sk-tag.dl{background:rgba(255,255,255,.12);color:#ffe7a3;border:1px solid rgba(255,210,77,.45)}
      .sk-tag.bon{background:rgba(255,210,77,.18);color:#ffe680;border:1px solid rgba(255,210,77,.65)}
      #shop .shop-card.legendary{border-color:#ffd24d;background:linear-gradient(145deg,rgba(46,12,16,.92),rgba(16,10,12,.94));box-shadow:0 0 18px rgba(255,210,77,.22),inset 0 0 22px rgba(224,40,60,.12)}
      #shop .shop-card.legendary .shop-nm{color:#ffe48a}
      .inv-skin.legendary{border-color:#ffd24d;background:linear-gradient(145deg,rgba(46,12,16,.88),rgba(12,10,12,.92));box-shadow:0 0 14px rgba(255,210,77,.2)}
      .inv-skin-meta{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0;text-align:left}
    `;
    document.head.appendChild(st);
  }

  function renderSkinTagsHtml(sk, pt, showDeadline) {
    if (!sk?.rarity && !sk?.limited && !sk?.tagPt) return '';
    const parts = [];
    if (sk.rarity === 'legendary') parts.push(`<span class="sk-tag leg">${pt ? 'LENDÁRIA' : 'LEGENDARY'}</span>`);
    if (sk.limited) parts.push(`<span class="sk-tag lim">${pt ? 'LIMITADA' : 'LIMITED'}</span>`);
    if (sk.tagPt || sk.tagEn) parts.push(`<span class="sk-tag ev">${pt ? sk.tagPt : sk.tagEn}</span>`);
    if (showDeadline && sk.availableUntil) parts.push(`<span class="sk-tag dl">${pt ? 'ATÉ 30/12' : 'UNTIL 12/30'}</span>`);
    if (sk.bonusPt || sk.bonusEn) parts.push(`<span class="sk-tag bon">${pt ? sk.bonusPt : sk.bonusEn}</span>`);
    return `<div class="sk-tags">${parts.join('')}</div>`;
  }

  function buyOrEquipSkin(skinId) {
    const sk = SKINS.find((s) => s.id === skinId);
    if (!sk) return { ok: false };
    if (!state.ownedSkins.includes(skinId)) {
      if (!isSkinAvailable(sk)) return { ok: false, reason: 'expired' };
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

  let runBankedCredits = 0;
  let runBankedFloor = 0;

  function resetRunBank() {
    runBankedCredits = 0;
    runBankedFloor = 0;
  }

  function addBonusCredits(amt) {
    const add = Math.max(0, Math.round(Number(amt) || 0));
    if (!add) return state.credits;
    state.credits = (state.credits || 0) + add;
    runBankedCredits += add;
    saveState();
    refreshTitleMeta();
    return state.credits;
  }

  function bankFloorClear(floor, score) {
    const fl = Math.max(1, Math.floor(Number(floor) || 1));
    const sc = Math.max(0, Math.round(score || 0));
    if (fl > (state.bestFloor || 0)) state.bestFloor = fl;
    if (sc > (state.bestScore || 0)) state.bestScore = sc;
    if (fl <= runBankedFloor) {
      saveState();
      refreshTitleMeta();
      return { added: 0, totalBanked: runBankedCredits, credits: state.credits };
    }
    const targetBank = fl * 20 + Math.round(fl * (fl - 1) * 2) + Math.floor(sc / 600);
    const delta = Math.max(10, Math.round((targetBank - runBankedCredits) * (getActiveSkin().crMult || 1)));
    runBankedFloor = fl;
    runBankedCredits += delta;
    state.credits += delta;
    saveState();
    refreshTitleMeta();
    return { added: delta, totalBanked: runBankedCredits, credits: state.credits };
  }

  function recordRun(score, won, floors) {
    const sc = Math.max(0, Math.round(score || 0));
    const fl = Math.max(0, Math.floor(floors || 0));
    const isNewRecord = sc > state.bestScore;
    if (isNewRecord) state.bestScore = sc;
    if (fl > (state.bestFloor || 0)) state.bestFloor = fl;
    const totalEarned = Math.max(12, Math.floor(sc / 600)) + (won ? 100 : (floors || 1) * 16);
    const remaining = Math.max(0, totalEarned - runBankedCredits);
    state.credits += remaining;
    const earned = Math.max(totalEarned, runBankedCredits);
    runBankedCredits = 0;
    runBankedFloor = 0;
    saveState();
    lastRunResult = { score: sc, bestScore: state.bestScore, bestFloor: state.bestFloor || 0, isNewRecord, earned, credits: state.credits };
    refreshTitleMeta();
    return lastRunResult;
  }

  function escTitle(s) {
    return String(s || '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function refreshTitleMeta() {
    const titleEl = document.querySelector('#title');
    const el = document.querySelector('#title .meta-bar');
    if (!el || !titleEl) return;
    const pt = isPt();
    const best = String(state.bestScore).padStart(6, '0');
    const sk = getActiveSkin();
    const vj = window.__HC_VJ;
    const vjPlayer = vj?.getPlayer?.() || vj?.player || null;
    const localAcc = !vjPlayer?.handle ? (vj?.getLocalAccount?.() || null) : null;
    const vjPt = vj?.getPlaytime?.() || vj?.playtime || null;
    const cStat = vj?.getCloudStatus?.() || '';
    let nick = vjPlayer?.handle
      ? `@${vjPlayer.handle}`
      : localAcc?.name
        ? `@${localAcc.name}`
        : (window.__HC_COOP?.nickname || '');
    if (!nick) {
      try { nick = localStorage.getItem('hollowcore.coop.nick') || 'OPERATIVO'; } catch { nick = 'OPERATIVO'; }
    }

    let prof = titleEl.querySelector('.hc-title-profile');
    if (!prof) {
      prof = document.createElement('div');
      prof.className = 'hc-title-profile';
      prof.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;position:relative;z-index:2;';
      const studioEl = titleEl.querySelector('.studio');
      if (studioEl && studioEl.parentNode === titleEl) titleEl.insertBefore(prof, studioEl);
      else if (studioEl && studioEl.parentNode?.parentNode === titleEl) titleEl.insertBefore(prof, studioEl.parentNode);
      else titleEl.prepend(prof);
    }
    const pillStyle = 'display:inline-flex;align-items:center;gap:6px;padding:5px 11px;background:rgba(7,18,16,0.82);border:1px solid rgba(134,255,190,0.34);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#cdebe0;';
    const btnStyle = 'padding:5px 10px;background:rgba(134,255,190,0.12);border:1px solid rgba(134,255,190,0.45);color:#86ffbe;font:inherit;font-size:10px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;';

    if (vjPlayer?.handle) {
      const sec = vjPt ? Math.floor(vjPt.seconds || 0) : 0;
      const req = vjPt ? Math.max(60, vjPt.required || 600) : 600;
      const canRev = !!(vjPt && vjPt.unlocked && vjPt.canReview);
      prof.innerHTML = `
        <span style="${pillStyle};border-color:rgba(167,139,250,0.6)"><span style="color:#a78bfa">● VIBEJAM</span> <b style="color:#fff">${escTitle(nick)}</b> <span style="color:#c4b5fd;border-left:1px solid rgba(167,139,250,0.35);padding-left:6px">NV ${Number(vjPlayer.level) || 0}</span></span>
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'CRÉDITOS' : 'CREDITS'}</span> <b style="color:#ffe082">${state.credits} CR</b></span>
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'RECORDE' : 'BEST'}</span> <b style="color:#e9f4ec">${best}</b></span>
        ${vjPt ? `<span style="${pillStyle};color:#a3c7ba">${Math.floor(sec / 60)}/${Math.ceil(req / 60)} MIN</span>` : ''}
        ${canRev ? `<button type="button" id="hc-prof-rev" style="${btnStyle}">${vjPt.reviewed ? (pt ? 'EDITAR AVALIAÇÃO' : 'EDIT REVIEW') : (pt ? '★ AVALIAR' : '★ REVIEW')}</button>` : ''}
        <button type="button" id="hc-prof-logout" style="${btnStyle};background:rgba(255,90,110,0.1);border-color:rgba(255,90,110,0.45);color:#ff9aa8">${pt ? 'SAIR' : 'LOGOUT'}</button>
      `;
      prof.querySelector('#hc-prof-rev')?.addEventListener('click', (e) => { e.stopPropagation(); vj?.openReview?.(); });
      prof.querySelector('#hc-prof-logout')?.addEventListener('click', (e) => { e.stopPropagation(); vj?.logout?.(); });
    } else if (localAcc?.handle) {
      const syncTxt = cStat === 'saving'
        ? (pt ? 'SALVANDO...' : 'SAVING...')
        : cStat === 'offline'
          ? 'OFFLINE'
          : (pt ? 'NUVEM OK' : 'CLOUD OK');
      prof.innerHTML = `
        <span style="${pillStyle};border-color:rgba(134,255,190,0.62)"><span style="color:#86ffbe">● CONTA</span> <b style="color:#fff">${escTitle(nick)}</b></span>
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'CRÉDITOS' : 'CREDITS'}</span> <b style="color:#ffe082">${state.credits} CR</b></span>
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'RECORDE' : 'BEST'}</span> <b style="color:#e9f4ec">${best}</b></span>
        <span style="${pillStyle};color:#86ffbe">${syncTxt}</span>
        <button type="button" id="hc-prof-logout" style="${btnStyle};background:rgba(255,90,110,0.1);border-color:rgba(255,90,110,0.45);color:#ff9aa8">${pt ? 'SAIR' : 'LOGOUT'}</button>
      `;
      prof.querySelector('#hc-prof-logout')?.addEventListener('click', (e) => { e.stopPropagation(); vj?.logout?.(); });
    } else {
      prof.innerHTML = `
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'JOGADOR' : 'PLAYER'}</span> <b style="color:#86ffbe">${escTitle(nick)}</b></span>
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'CRÉDITOS' : 'CREDITS'}</span> <b style="color:#ffe082">${state.credits} CR</b></span>
        <span style="${pillStyle}"><span style="color:#7da698">${pt ? 'RECORDE' : 'BEST'}</span> <b style="color:#e9f4ec">${best}</b></span>
        <button type="button" id="hc-prof-auth" style="${btnStyle};background:rgba(134,255,190,0.16);border-color:rgba(134,255,190,0.62);color:#e8fff4">${pt ? '◆ ENTRAR / CRIAR CONTA' : '◆ SIGN IN / REGISTER'}</button>
        ${vj?.getGameId?.() ? `<button type="button" id="hc-prof-login" style="${btnStyle};background:linear-gradient(90deg,rgba(167,139,250,0.22),rgba(190,242,100,0.18));border-color:rgba(190,242,100,0.55);color:#e9ffbe">${pt ? '◆ VIBEJAM' : '◆ VIBEJAM'}</button>` : ''}
      `;
      prof.querySelector('#hc-prof-auth')?.addEventListener('click', (e) => { e.stopPropagation(); vj?.openAuthModal?.('register'); });
      prof.querySelector('#hc-prof-login')?.addEventListener('click', (e) => { e.stopPropagation(); vj?.login?.(); });
    }

    const slotLabel = (i) => {
      const id = state.slots[i];
      if (!id) return '—';
      const it = ITEMS.find((x) => x.id === id);
      return it ? it[pt ? 'hudPt' : 'hudEn'] : '—';
    };
    const keyStr = (window.__HC_KEYS?.slotLabels?.() || SLOT_KEYS).join('/');
    el.innerHTML = pt
      ? `<span>${escTitle(keyStr)} <b>${slotLabel(0)} · ${slotLabel(1)} · ${slotLabel(2)}</b></span><span>SKIN <b>${sk.namePt}</b></span>`
      : `<span>${escTitle(keyStr)} <b>${slotLabel(0)} · ${slotLabel(1)} · ${slotLabel(2)}</b></span><span>SKIN <b>${sk.nameEn}</b></span>`;
  }

  function ensureShopUpgradeStyles() {
    if (document.getElementById('hc-shop-upg-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-shop-upg-css';
    st.textContent = `
      .pwr-lv-badge{display:inline-block;margin-left:6px;padding:1px 6px;font-size:10px;font-weight:700;letter-spacing:.08em;border-radius:3px;border:1px solid rgba(134,255,190,.42);background:rgba(134,255,190,.1);color:#86ffbe;vertical-align:middle}
      .pwr-lv-badge.max{border-color:rgba(255,210,77,.55);background:rgba(255,210,77,.14);color:#ffd24d}
      .pwr-upg-box{margin:7px 0 8px;padding:7px 9px;background:rgba(6,20,17,.78);border:1px solid rgba(134,255,190,.24);border-radius:4px;font-size:11px;line-height:1.4;color:#bce8d4}
      .pwr-upg-box.max{border-color:rgba(255,210,77,.38);background:rgba(24,20,8,.55)}
      .pwr-upg-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;font-weight:700;letter-spacing:.06em;color:#e4fff2}
      .pwr-upg-pips{display:inline-flex;gap:3px}
      .pwr-upg-pips i{display:block;width:10px;height:4px;border-radius:1px;background:rgba(255,255,255,.14)}
      .pwr-upg-pips i.on{background:#86ffbe;box-shadow:0 0 6px rgba(134,255,190,.55)}
      .pwr-upg-pips i.next{background:#ffd24d;opacity:.85}
      .pwr-upg-vals{display:flex;flex-direction:column;gap:2px;font-size:11px;color:#9fd8be}
      .pwr-upg-vals b{color:#86ffbe}
      .pwr-upg-vals em{font-style:normal;color:#ffd24d;font-weight:700}
    `;
    document.head.appendChild(st);
  }

  function statsHtml(item, pt, lv = 1) {
    const spec = POWER_BASE_STATS[item.id];
    const pMult = getPowerMult(lv);
    const cdMult = getPowerCdMult(lv);
    let dmgTxt = pt ? item.dmgPt : item.dmgEn;
    let cdTxt = pt ? item.cdPt : item.cdEn;
    if (spec && lv > 1) {
      const scaled = Math.round(spec.baseDmg * pMult);
      const unit = pt ? spec.unitPt : spec.unitEn;
      dmgTxt = `${pt ? 'DANO' : 'DMG'}: ${scaled}${unit} (+${Math.round((pMult - 1) * 100)}%)`;
      if (spec.cdQ > 0) {
        const q = (spec.cdQ * cdMult).toFixed(1).replace(/\.0$/, '');
        const e = (spec.cdE * cdMult).toFixed(1).replace(/\.0$/, '');
        cdTxt = `CD: ${q}s (Q) / ${e}s (E)`;
      }
    }
    return `<div class="pwr-stats"><span class="stat-pill dmg">${dmgTxt}</span><span class="stat-pill cd">${cdTxt}</span><span class="stat-pill fx">${pt ? item.fxPt : item.fxEn}</span></div>`;
  }

  function upgradePreviewHtml(item, pt, lv) {
    const spec = POWER_BASE_STATS[item.id];
    const curPct = Math.round((getPowerMult(lv) - 1) * 100);
    const curDmg = spec ? Math.round(spec.baseDmg * getPowerMult(lv)) : 0;
    const unit = spec ? (pt ? spec.unitPt : spec.unitEn) : '';
    const pips = Array.from({ length: MAX_POWER_LV }, (_, idx) => {
      const step = idx + 1;
      const cls = step <= lv ? 'on' : (step === lv + 1 ? 'next' : '');
      return `<i class="${cls}"></i>`;
    }).join('');

    if (lv >= MAX_POWER_LV) {
      return `
        <div class="pwr-upg-box max">
          <div class="pwr-upg-top">
            <span>${pt ? `NÍVEL ${lv}/${MAX_POWER_LV} · MÁXIMO` : `LEVEL ${lv}/${MAX_POWER_LV} · MAX`}</span>
            <span class="pwr-upg-pips">${pips}</span>
          </div>
          <div class="pwr-upg-vals">
            <span>${pt ? 'DANO' : 'DMG'}: <b>${curDmg}${unit}</b> (+${curPct}%) · ${spec?.cdQ ? `${pt ? 'RECARGA' : 'CD'}: <b>${(spec.cdQ * getPowerCdMult(lv)).toFixed(1)}s / ${(spec.cdE * getPowerCdMult(lv)).toFixed(1)}s</b> (-20%)` : `${pt ? 'ULTIMATE MÁXIMA' : 'MAX ULTIMATE'}`}</span>
          </div>
        </div>
      `;
    }

    const nextLv = lv + 1;
    const nextPct = Math.round((getPowerMult(nextLv) - 1) * 100);
    const nextDmg = spec ? Math.round(spec.baseDmg * getPowerMult(nextLv)) : 0;
    const curCdTxt = spec?.cdQ ? `${(spec.cdQ * getPowerCdMult(lv)).toFixed(1)}s/${(spec.cdE * getPowerCdMult(lv)).toFixed(1)}s` : '';
    const nextCdTxt = spec?.cdQ ? `${(spec.cdQ * getPowerCdMult(nextLv)).toFixed(1)}s/${(spec.cdE * getPowerCdMult(nextLv)).toFixed(1)}s` : '';

    return `
      <div class="pwr-upg-box">
        <div class="pwr-upg-top">
          <span>${pt ? `UPGRADE NV ${lv} → NV ${nextLv}` : `UPGRADE LV ${lv} → LV ${nextLv}`}</span>
          <span class="pwr-upg-pips">${pips}</span>
        </div>
        <div class="pwr-upg-vals">
          <span>${pt ? 'DANO' : 'DMG'}: <b>${curDmg}${unit}</b> (+${curPct}%) → <em>${nextDmg}${unit} (+${nextPct}%)</em></span>
          ${spec?.cdQ
            ? `<span>${pt ? 'RECARGA' : 'COOLDOWN'}: <b>${curCdTxt}</b> → <em>${nextCdTxt} (-5%)</em></span>`
            : `<span>${pt ? 'BÔNUS DE PODER' : 'POWER BONUS'}: <b>+${curPct}%</b> → <em>+${nextPct}%</em></span>`}
        </div>
      </div>
    `;
  }

  function renderShop(rootEl, onSound) {
    const container = rootEl || document.querySelector('#shop');
    if (!container) return;
    ensureShopUpgradeStyles();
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
        const lv = owned ? getPowerLevel(item.id) : 1;
        const isMax = owned && lv >= MAX_POWER_LV;
        const upgCost = owned && !isMax ? getUpgradeCost(lv) : 0;
        const canBuy = !owned && state.credits >= item.cost;
        const canUpg = owned && !isMax && state.credits >= upgCost;

        const card = document.createElement('div');
        card.className = 'shop-card' + (owned ? ' owned' : '');

        let btnText, btnCls, btnDis = false;
        if (!owned) {
          btnText = `${pt ? 'COMPRAR' : 'BUY'} · ${item.cost} CR`;
          btnCls = 'shop-btn' + (canBuy ? '' : ' dis');
        } else if (isMax) {
          btnText = pt ? `NÍVEL MÁXIMO (${MAX_POWER_LV}/${MAX_POWER_LV}) ✓` : `MAX LEVEL (${MAX_POWER_LV}/${MAX_POWER_LV}) ✓`;
          btnCls = 'shop-btn eq';
          btnDis = true;
        } else {
          btnText = `${pt ? `UPGRADE NV ${lv}→${lv + 1}` : `UPGRADE LV ${lv}→${lv + 1}`} · ${upgCost} CR`;
          btnCls = 'shop-btn' + (canUpg ? '' : ' dis');
        }

        const lvBadge = owned
          ? `<span class="pwr-lv-badge${isMax ? ' max' : ''}">NV ${lv}/${MAX_POWER_LV}</span>`
          : '';

        card.innerHTML = `
          <div class="shop-head">
            <div class="ico-wrap">${POWER_ICONS[item.id] || ''}</div>
            <div class="shop-info">
              <div class="shop-nm">${pt ? item.namePt : item.nameEn}${lvBadge}</div>
              <div class="shop-tx">${pt ? item.descPt : item.descEn}</div>
            </div>
          </div>
          ${statsHtml(item, pt, lv)}
          ${owned ? upgradePreviewHtml(item, pt, lv) : ''}
          <button type="button" class="${btnCls}" ${btnDis ? 'disabled' : ''}>${btnText}</button>
        `;

        if (!btnDis) {
          card.querySelector('button').addEventListener('click', (ev) => {
            ev.stopPropagation();
            const res = owned ? upgradePower(item.id) : buyPower(item.id);
            onSound?.(res.ok ? 'implant' : 'ui_tap');
            renderShop(container, onSound);
          });
        }

        grid.appendChild(card);
      }
    } else {
      ensureXmasSkinStyles();
      // Put limited/legendary seasonal skins at the top of the Shop
      const shopSkins = [...SKINS]
        .filter((sk) => state.ownedSkins.includes(sk.id) || isSkinAvailable(sk))
        .sort((a, b) => (b.limited ? 1 : 0) - (a.limited ? 1 : 0));
      for (const sk of shopSkins) {
        const owned = state.ownedSkins.includes(sk.id);
        const canBuy = !owned && state.credits >= sk.cost;

        const card = document.createElement('div');
        card.className = 'shop-card' + (owned ? ' owned' : '') + (sk.rarity === 'legendary' ? ' legendary' : '');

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
              ${renderSkinTagsHtml(sk, pt, !owned)}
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
    ensureShopUpgradeStyles();
    const pt = isPt();
    const invBody = container.querySelector('.inv-body');
    const slotsWrap = container.querySelector('.inv-slots');
    const powersWrap = container.querySelector('.inv-powers');
    const skinsWrap = container.querySelector('.inv-skins');
    const hintEl = container.querySelector('.inv-hint');
    if (!invBody || !slotsWrap || !powersWrap || !skinsWrap) return;

    let tabs = container.querySelector('.inv-tabs');
    if (!tabs) {
      tabs = document.createElement('div');
      tabs.className = 'shop-tabs inv-tabs';
      tabs.style.marginBottom = '14px';
      invBody.prepend(tabs);
    }
    const isLoadoutTab = invTab !== 'skins';
    tabs.innerHTML = `
      <button type="button" class="shop-tab ${isLoadoutTab ? 'on' : ''}" data-itab="slots">${pt ? 'SLOTS E PODERES' : 'SLOTS & POWERS'} (${state.owned.length})</button>
      <button type="button" class="shop-tab ${invTab === 'skins' ? 'on' : ''}" data-itab="skins">${pt ? 'SKINS' : 'SKINS'} (${state.ownedSkins.length})</button>
    `;
    tabs.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        invTab = btn.dataset.itab;
        onSound?.('ui_tap');
        renderInventory(container, onSound);
      });
    });

    const secTitles = Array.from(invBody.querySelectorAll('.inv-sec-title'));
    const setShow = (el, show) => { if (el) el.style.display = show ? '' : 'none'; };
    setShow(secTitles[0], isLoadoutTab);
    setShow(slotsWrap, isLoadoutTab);
    setShow(hintEl, isLoadoutTab);
    setShow(secTitles[1], isLoadoutTab);
    setShow(powersWrap, isLoadoutTab);
    setShow(secTitles[2], invTab === 'skins');
    setShow(skinsWrap, invTab === 'skins');

    const slotDescPt = ['Recarga 6s', 'Recarga 9s', 'Ultimate (+50% poder)'];
    const slotDescEn = ['6s Cooldown', '9s Cooldown', 'Ultimate (+50% power)'];

    if (hintEl && isLoadoutTab) {
      hintEl.innerHTML = pt
        ? `SLOT SELECIONADO: <b>TECLA ${SLOT_KEYS[selectedSlot]}</b> (${slotDescPt[selectedSlot]}) · Clique em um poder abaixo para equipar <button type="button" class="inv-reset-btn">RESTAURAR PADRÃO</button>`
        : `SELECTED SLOT: <b>KEY ${SLOT_KEYS[selectedSlot]}</b> (${slotDescEn[selectedSlot]}) · Click any power below to equip <button type="button" class="inv-reset-btn">RESET DEFAULTS</button>`;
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
            ? `<div class="ico-wrap sm">${POWER_ICONS[item.id] || ''}</div><div class="slot-meta"><div class="slot-nm">${pt ? item.namePt : item.nameEn} <span class="pwr-lv-badge${getPowerLevel(item.id) >= MAX_POWER_LV ? ' max' : ''}">NV ${getPowerLevel(item.id)}/${MAX_POWER_LV}</span></div><div class="slot-stat">${pt ? item.dmgPt : item.dmgEn}</div></div>`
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
      const lv = getPowerLevel(item.id);
      card.innerHTML = `
        <div class="ico-wrap sm">${POWER_ICONS[item.id] || ''}</div>
        <div class="inv-item-info">
          <div class="shop-nm">${pt ? item.namePt : item.nameEn}<span class="pwr-lv-badge${lv >= MAX_POWER_LV ? ' max' : ''}">NV ${lv}/${MAX_POWER_LV}</span></div>
          <div class="shop-tx">${pt ? item.descPt : item.descEn}</div>
          ${statsHtml(item, pt, lv)}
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
    ensureXmasSkinStyles();
    skinsWrap.innerHTML = '';
    for (const skinId of state.ownedSkins) {
      const sk = SKINS.find((s) => s.id === skinId);
      if (!sk) continue;
      const active = state.activeSkin === sk.id;
      const card = document.createElement('div');
      card.className = 'inv-skin' + (active ? ' eq' : '') + (sk.rarity === 'legendary' ? ' legendary' : '');
      card.innerHTML = `
        <div class="ico-wrap sm">${skinIconSvg(sk)}</div>
        <div class="inv-skin-meta">
          <div class="inv-skin-nm">${pt ? sk.namePt : sk.nameEn}</div>
          ${renderSkinTagsHtml(sk, pt, false)}
        </div>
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

  const RK_SB_URL = 'https://dpykskkpgskccpydzotm.supabase.co';
  const RK_SB_KEY = 'sb_publishable_iFKHvaNLMyMC0YdrbmqOGQ_iE_Lkbpl';

  function ensureRankingsStyles() {
    if (document.getElementById('hc-rankings-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-rankings-css';
    st.textContent = `
      #rankings .rk-body{width:min(880px,92vw);max-height:56vh;overflow-y:auto;padding-right:4px;margin:6px 0 14px}
      #rankings .rk-tbl{width:100%;border-collapse:collapse;font-family:var(--mono,monospace);font-size:12px}
      #rankings .rk-tbl th{padding:8px 10px;text-align:left;font-size:10px;letter-spacing:.14em;color:#7fb49e;border-bottom:1px solid rgba(134,255,190,.28);text-transform:uppercase;position:sticky;top:0;background:rgba(4,14,13,.96);z-index:2}
      #rankings .rk-tbl th.num,#rankings .rk-tbl td.num{text-align:right}
      #rankings .rk-row{border-bottom:1px solid rgba(134,255,190,.12);background:rgba(6,18,16,.72);transition:background .15s}
      #rankings .rk-row:hover{background:rgba(12,34,30,.88)}
      #rankings .rk-row.me{background:rgba(18,52,44,.75);border-left:2px solid #86ffbe}
      #rankings .rk-row td{padding:8px 10px;vertical-align:middle;color:#dff9ee}
      #rankings .rk-pos{font-weight:700;letter-spacing:.08em;color:#86ffbe;width:48px}
      #rankings .rk-pos.p1{color:#ffd24d}
      #rankings .rk-pos.p2{color:#d8e6f2}
      #rankings .rk-pos.p3{color:#e69b66}
      #rankings .rk-user{display:flex;align-items:center;gap:10px}
      #rankings .rk-av{width:34px;height:34px;border-radius:4px;overflow:hidden;border:1.5px solid rgba(134,255,190,.45);background:rgba(8,22,20,.95);flex-shrink:0}
      #rankings .rk-av img,#rankings .rk-av svg{width:100%;height:100%;object-fit:cover;display:block}
      #rankings .rk-nm{font-weight:700;letter-spacing:.06em;color:#f0fff8;text-transform:uppercase}
      #rankings .rk-sub{font-size:10px;color:#86c2ab;letter-spacing:.08em}
      #rankings .rk-you{margin-left:6px;padding:1px 5px;font-size:9px;border:1px solid rgba(134,255,190,.6);color:#86ffbe;border-radius:2px}
      #rankings .rk-floor{display:inline-block;padding:2px 8px;border:1px solid rgba(134,255,190,.32);background:rgba(134,255,190,.09);color:#86ffbe;font-weight:700;letter-spacing:.08em;border-radius:3px}
      #rankings .rk-score{font-weight:700;font-size:13px;letter-spacing:.08em;color:#ffffff;font-variant-numeric:tabular-nums}
      #rankings .rk-refresh{padding:4px 10px;background:rgba(134,255,190,.12);border:1px solid rgba(134,255,190,.42);color:#86ffbe;font-family:var(--mono,monospace);font-size:10px;font-weight:700;letter-spacing:.12em;cursor:pointer;text-transform:uppercase}
      #rankings .rk-refresh:hover{background:rgba(134,255,190,.24)}
      #rankings .rk-msg{padding:24px;text-align:center;color:#86c2ab;letter-spacing:.1em;font-size:12px}
    `;
    document.head.appendChild(st);
  }

  async function syncGuestRankingIfNeeded() {
    const vjHandle = window.__HC_VJ?.getAccountHandle?.() || window.__HC_VJ?.getPlayer?.()?.handle || '';
    if (vjHandle) {
      window.__HC_VJ?.syncCloudSave?.();
      return;
    }
    if ((state.bestScore || 0) <= 0 && (state.bestFloor || 0) <= 0) return;
    let nick = '';
    try { nick = localStorage.getItem('hollowcore.coop.nick') || localStorage.getItem('hollowcore.coopName') || ''; } catch {}
    nick = String(nick || 'OPERATIVO').trim().slice(0, 16) || 'OPERATIVO';
    const guestKey = 'guest_' + nick.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    try {
      await fetch(`${RK_SB_URL}/rest/v1/hc_saves?on_conflict=vj_handle`, {
        method: 'POST',
        headers: {
          apikey: RK_SB_KEY,
          Authorization: `Bearer ${RK_SB_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          vj_handle: guestKey,
          save_data: exportSave(),
          credits: Number(state.credits) || 500,
          best_score: Number(state.bestScore) || 0,
          updated_at: new Date().toISOString()
        })
      });
    } catch {}
  }

  async function renderRankings(rootEl, onSound) {
    const container = rootEl || document.querySelector('#rankings');
    if (!container) return;
    ensureRankingsStyles();
    const pt = isPt();
    const bar = container.querySelector('.rk-bar');
    const body = container.querySelector('.rk-body');
    const ey = container.querySelector('.eyebrow');
    const hd = container.querySelector('.head');
    if (ey) ey.textContent = pt ? 'PLACAR GLOBAL · SUPABASE' : 'GLOBAL LEADERBOARD · SUPABASE';
    if (hd) hd.textContent = 'RANKINGS';

    const myVj = window.__HC_VJ?.getPlayer?.() || null;
    const myLocalAcc = !myVj?.handle ? (window.__HC_VJ?.getLocalAccount?.() || null) : null;
    const myHandle = myVj?.handle || myLocalAcc?.handle || '';
    let myNick = myVj?.name || myVj?.handle || myLocalAcc?.name || '';
    if (!myNick) {
      try { myNick = localStorage.getItem('hollowcore.coop.nick') || 'OPERATIVO'; } catch { myNick = 'OPERATIVO'; }
    }
    const myGuestKey = 'guest_' + String(myNick).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    if (bar) {
      bar.innerHTML = `
        <span>${pt ? 'SEU RECORDE' : 'YOUR BEST'}: <b>${String(state.bestScore || 0).padStart(6, '0')}</b></span>
        <span>${pt ? 'SEU ANDAR MÁX' : 'MAX FLOOR'}: <b>B${state.bestFloor || 0}</b></span>
        <button type="button" class="rk-refresh">${pt ? 'ATUALIZAR' : 'REFRESH'}</button>
      `;
      bar.querySelector('.rk-refresh')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSound?.('ui_tap');
        renderRankings(container, onSound);
      });
    }
    if (body) {
      body.innerHTML = `<div class="rk-msg">${pt ? 'CARREGANDO RANKINGS...' : 'LOADING RANKINGS...'}</div>`;
    }

    await syncGuestRankingIfNeeded();

    let saves = [];
    let accounts = [];
    try {
      const [r1, r2] = await Promise.all([
        fetch(`${RK_SB_URL}/rest/v1/hc_saves?select=vj_handle,best_score,save_data,updated_at&order=best_score.desc&limit=100`, {
          headers: { apikey: RK_SB_KEY, Authorization: `Bearer ${RK_SB_KEY}` },
          cache: 'no-store'
        }),
        fetch(`${RK_SB_URL}/rest/v1/hc_accounts?select=vj_handle,display_name,level&limit=100`, {
          headers: { apikey: RK_SB_KEY, Authorization: `Bearer ${RK_SB_KEY}` },
          cache: 'no-store'
        })
      ]);
      if (r1.ok) saves = await r1.json();
      if (r2.ok) accounts = await r2.json();
    } catch {}

    const accByHandle = new Map();
    for (const a of (Array.isArray(accounts) ? accounts : [])) {
      if (a?.vj_handle) accByHandle.set(a.vj_handle, a);
    }

    const rowsByKey = new Map();
    for (const s of (Array.isArray(saves) ? saves : [])) {
      if (!s?.vj_handle) continue;
      const sd = s.save_data || {};
      const acc = accByHandle.get(s.vj_handle);
      const isGuestRow = s.vj_handle.startsWith('guest_');
      const isLocalAccRow = s.vj_handle.startsWith('hc_');
      const dispName = acc?.display_name || sd.coopName || (isGuestRow ? s.vj_handle.replace(/^guest_/, '') : isLocalAccRow ? s.vj_handle.replace(/^hc_/, '') : s.vj_handle);
      rowsByKey.set(s.vj_handle, {
        key: s.vj_handle,
        name: dispName,
        sub: isGuestRow ? 'OPERATIVO' : isLocalAccRow ? 'CONTA HOLLOWCORE' : `@${s.vj_handle}${acc?.level ? ` · NV ${acc.level}` : ''}`,
        score: Math.max(0, Math.round(Number(s.best_score ?? sd.bestScore ?? 0))),
        floor: Math.max(0, Math.floor(Number(sd.bestFloor ?? 0))),
        skin: sd.activeSkin || 'rin_classic',
        isMe: (myHandle && s.vj_handle === myHandle) || (!myHandle && s.vj_handle === myGuestKey)
      });
    }

    // Include accounts without save row yet
    for (const [h, acc] of accByHandle) {
      if (rowsByKey.has(h)) continue;
      const isLocalAccRow = h.startsWith('hc_');
      rowsByKey.set(h, {
        key: h,
        name: acc.display_name || (isLocalAccRow ? h.replace(/^hc_/, '') : h),
        sub: isLocalAccRow ? 'CONTA HOLLOWCORE' : `@${h}${acc.level ? ` · NV ${acc.level}` : ''}`,
        score: 0,
        floor: 0,
        skin: 'rin_classic',
        isMe: myHandle === h
      });
    }

    // Always ensure local player appears in list
    const selfKey = myHandle || myGuestKey;
    const prevSelf = rowsByKey.get(selfKey);
    rowsByKey.set(selfKey, {
      key: selfKey,
      name: prevSelf?.name || myNick,
      sub: myVj?.handle ? `@${myVj.handle}${myVj?.level ? ` · NV ${myVj.level}` : ''}` : myLocalAcc?.handle ? 'CONTA HOLLOWCORE' : 'OPERATIVO',
      score: Math.max(prevSelf?.score || 0, state.bestScore || 0),
      floor: Math.max(prevSelf?.floor || 0, state.bestFloor || 0),
      skin: state.activeSkin || prevSelf?.skin || 'rin_classic',
      isMe: true
    });

    let rkFilter = 'score'; // 'score' | 'floor' | 'vibejam'
    const drawFilteredRankings = (rawRows) => {
      if (!body) return;
      let filtered = rawRows;
      if (rkFilter === 'vibejam') {
        filtered = rawRows.filter((r) => !String(r.key).startsWith('guest_') && !String(r.key).startsWith('hc_'));
      }
      const sorted = [...filtered].sort((a, b) => {
        if (rkFilter === 'floor') return (b.floor - a.floor) || (b.score - a.score) || a.name.localeCompare(b.name);
        return (b.score - a.score) || (b.floor - a.floor) || a.name.localeCompare(b.name);
      });
      const myRankIdx = sorted.findIndex((r) => r.isMe);
      if (bar) {
        const rankPill = myRankIdx >= 0 ? `<span>${pt ? 'SUA POSIÇÃO' : 'YOUR RANK'}: <b>#${myRankIdx + 1}</b></span>` : '';
        bar.innerHTML = `
          ${rankPill}
          <span>${pt ? 'SEU RECORDE' : 'YOUR BEST'}: <b>${String(state.bestScore || 0).padStart(6, '0')}</b></span>
          <span>${pt ? 'ANDAR MÁX' : 'MAX FLOOR'}: <b>B${state.bestFloor || 0}</b></span>
          <div class="rk-filters">
            <button type="button" class="rk-fbtn ${rkFilter === 'score' ? 'on' : ''}" data-rk="score">${pt ? 'PONTOS' : 'SCORE'}</button>
            <button type="button" class="rk-fbtn ${rkFilter === 'floor' ? 'on' : ''}" data-rk="floor">${pt ? 'ANDAR MÁX' : 'FLOOR'}</button>
            <button type="button" class="rk-fbtn ${rkFilter === 'vibejam' ? 'on' : ''}" data-rk="vibejam">VIBEJAM</button>
          </div>
          <button type="button" class="rk-refresh">${pt ? 'ATUALIZAR' : 'REFRESH'}</button>
        `;
        bar.querySelectorAll('.rk-fbtn').forEach((btn) => {
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            rkFilter = btn.dataset.rk || 'score';
            onSound?.('ui_tap');
            drawFilteredRankings(rawRows);
          });
        });
        bar.querySelector('.rk-refresh')?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onSound?.('ui_tap');
          renderRankings(container, onSound);
        });
      }
      if (!sorted.length) {
        body.innerHTML = `<div class="rk-msg">${pt ? 'NENHUM REGISTRO ENCONTRADO AINDA.' : 'NO RECORDS YET.'}</div>`;
        return;
      }
      const htmlRows = sorted.map((r, idx) => {
        const pos = idx + 1;
        const posCls = pos === 1 ? 'p1' : pos === 2 ? 'p2' : pos === 3 ? 'p3' : '';
        const sk = SKINS.find((s) => s.id === r.skin) || SKINS[0];
        const prev = sk?.art || SKIN_3D_PREVIEWS[r.skin] || SKIN_ICONS[r.skin] || SKIN_ICONS.rin_classic;
        const avHtml = prev && prev.trim().startsWith('<svg')
          ? prev
          : `<img src="${escTitle(prev || './assets/skins/rin_classic.webp')}" alt="">`;
        const floorTxt = r.floor > 0 ? `B${r.floor}` : '—';
        return `
          <tr class="rk-row${r.isMe ? ' me' : ''}">
            <td class="rk-pos ${posCls}">#${pos}</td>
            <td>
              <div class="rk-user">
                <div class="rk-av" style="border-color:${sk?.portraitGlow || 'rgba(134,255,190,.45)'}">${avHtml}</div>
                <div>
                  <div class="rk-nm">${escTitle(r.name)}${r.isMe ? `<span class="rk-you">${pt ? 'VOCÊ' : 'YOU'}</span>` : ''}</div>
                  <div class="rk-sub">${escTitle(r.sub)}</div>
                </div>
              </div>
            </td>
            <td class="num"><span class="rk-floor">${floorTxt}</span></td>
            <td class="num"><span class="rk-score">${String(r.score).padStart(6, '0')}</span></td>
          </tr>
        `;
      }).join('');

      body.innerHTML = `
        <table class="rk-tbl">
          <thead>
            <tr>
              <th>#</th>
              <th>${pt ? 'JOGADOR' : 'PLAYER'}</th>
              <th class="num">${pt ? 'ANDAR MÁXIMO' : 'MAX FLOOR'}</th>
              <th class="num">${pt ? 'PONTOS' : 'SCORE'}</th>
            </tr>
          </thead>
          <tbody>${htmlRows}</tbody>
        </table>
      `;
    };

    const list = Array.from(rowsByKey.values());
    drawFilteredRankings(list);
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
    getSkinPreview: (id) => {
      const sk = SKINS.find((s) => s.id === id);
      return sk?.art || SKIN_3D_PREVIEWS[id] || SKIN_ICONS[id] || SKIN_ICONS.rin_classic;
    },
    applyPortraitSkin,
    syncRinGear,
    generateSkinPreviews,
    createVibeJamPoster,
    syncHudSkills,
    emitSkinDashTrail,
    castSlot,
    MAX_POWER_LV,
    getPowerLevel,
    getPowerMult,
    getPowerMultById,
    getPowerCdMult,
    getUpgradeCost,
    buyPower,
    upgradePower,
    equipPowerToSlot,
    clearSlot,
    buyOrEquipSkin,
    isSkinAvailable,
    applyLoadout,
    resetRunBank,
    addBonusCredits,
    bankFloorClear,
    recordRun,
    exportSave,
    importSave,
    resetToGuest,
    refreshTitleMeta,
    renderShop,
    renderInventory,
    renderRankings
  };

  // Start VibeJam floating badge collapsed as the compact pill ("bolinha") on startup
  (() => {
    const origAttach = Element.prototype.attachShadow;
    if (typeof origAttach !== 'function') return;
    let autoCollapsed = false;
    Element.prototype.attachShadow = function (init) {
      const sr = origAttach.call(this, init);
      if (this.tagName === 'VIBEJAM-BADGE') {
        window.__HC_VJ_BADGE_ROOT = sr;
        if (!autoCollapsed) {
          const mo = new MutationObserver(() => {
            if (autoCollapsed) return;
            const panel = sr.querySelector('.panel');
            const pill = sr.querySelector('.pill');
            if (panel && pill) {
              autoCollapsed = true;
              pill.click();
              mo.disconnect();
            }
          });
          mo.observe(sr, { childList: true, subtree: true });
        }
      }
      return sr;
    };
  })();
})();
