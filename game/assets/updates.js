(function () {
  'use strict';

  // Real day-by-day changelog for HOLLOWCORE (inspired by timeline badge layout)
  const UPDATES = [
    {
      datePt: '25 de dezembro de 2026',
      dateEn: 'December 25, 2026',
      latest: true,
      items: [
        {
          type: 'improved',
          titlePt: 'Pacote completo de polimento (20 melhorias).',
          descPt: 'Laser de mira com trava âmbar, seta de objetivo fora da tela, etiqueta flutuante nas armas do chão, arma nova logo no B1, knockback na Magnum/Breaker/Havoc, onda vermelha explosiva, música dinâmica por bioma, botão [M] no mobile, remapeamento do Mapa em Controles, desafio +45 CR no B2/B4/B6, resumo de dano/combo no fim da partida, ícone de dificuldade no painel do andar, aviso de loja, botão VibeJam no Pause e preload de áudio.',
          titleEn: 'Full 20-item polish & bugfix update.',
          descEn: 'Aim laser with amber lock, off-screen objective arrow, ground weapon labels, B1 starter weapon variety, Magnum/Breaker/Havoc knockback, Havoc shockwave ring, biome-dynamic music, mobile [M] button, remappable Map key, B2/B4/B6 +45 CR vault bonus, run summary stats, floor difficulty icon, shop hint, Pause VibeJam button, and core SFX preload.'
        },
        {
          type: 'new',
          titlePt: 'Tema Natalino 2026 no menu.',
          descPt: 'Nova arte principal natalina feita no Nano Banana com a Rin de Papai Noel, neve caindo, luzes piscando e cartaz VibeJam com guirlanda até 30/12.',
          titleEn: 'Christmas 2026 menu theme.',
          descEn: 'New Nano Banana Christmas key-art featuring Santa Rin, falling snow, twinkling fairy lights, and a garland-framed VibeJam poster until Dec 30.'
        },
        {
          type: 'new',
          titlePt: 'Skin Lendária Limitada: Rin Papai Noel (Natal 2026).',
          descPt: 'Disponível na Loja por tempo limitado até 30/12 com gorro 3D do Papai Noel, casaco vermelho com pele branca, cinto dourado e rastro de neve no dash. Quem comprar mantém para sempre no Inventário com as tags Lendária, Limitada e Natal 2026.',
          titleEn: 'Limited Legendary Skin: Santa Rin (Xmas 2026).',
          descEn: 'Available in the Shop until Dec 30 with a 3D Santa hat, red fur-trimmed coat, gold belt, and snowy dash trail. Buyers keep it forever in Inventory tagged Legendary, Limited, and Xmas 2026.'
        },
        {
          type: 'new',
          titlePt: 'Mapa tático completo [M].',
          descPt: 'Aperte M ou clique no minimapa para abrir o mapa inteiro do andar: áreas exploradas, paredes, portas, elevador, geradores, armas no chão, inimigos, chefe e aliados do Co-op.',
          titleEn: 'Expandable tactical map [M].',
          descEn: 'Press M or click the minimap to open the full-floor map: explored rooms, walls, doors, lift, generators, ground weapons, enemies, boss, and Co-op allies.'
        },
        {
          type: 'new',
          titlePt: 'Trilha ambiente durante a partida.',
          descPt: 'Adicionada música sci-fi procedural leve que toca durante o combate e fica mais intensa nos Bosses, respeitando o volume de Música nas Configurações.',
          titleEn: 'Gameplay ambient soundtrack.',
          descEn: 'Added a lightweight procedural sci-fi soundtrack that plays during combat and intensifies during Boss fights, respecting the Music volume slider.'
        },
        {
          type: 'improved',
          titlePt: 'Mira mais precisa e câmera suave.',
          descPt: 'A câmera agora acompanha o mouse com menos balanço e os inimigos terrestres ganharam soft-lock leve com linha de visão, deixando o tiro firme mesmo em movimento.',
          titleEn: 'Sharper aim and smoother camera.',
          descEn: 'Reduced excessive camera swing toward the cursor and added subtle LOS soft-lock for ground enemies, making shots crisp while strafing.'
        },
        {
          type: 'new',
          titlePt: 'Aba de Atualizações dia a dia.',
          descPt: 'Novo painel no menu principal mostrando tudo o que chegou, foi melhorado ou corrigido no jogo com filtro por categoria.',
          titleEn: 'Day-by-day Updates tab.',
          descEn: 'New main menu panel showcasing everything new, improved, or fixed with category filters.'
        }
      ]
    },
    {
      datePt: '14 de dezembro de 2026',
      dateEn: 'December 14, 2026',
      items: [
        {
          type: 'new',
          titlePt: '+4 armas novas e troca no chão [G].',
          descPt: 'Chegaram VIPER, MAGNUM, PULSAR e HAVOC (explosiva em área). Agora são 8 armas distintas espalhadas pelos andares e baús, com troca rápida via G sincronizada no Co-op.',
          titleEn: '+4 new weapons and [G] ground swap.',
          descEn: 'Added VIPER, MAGNUM, PULSAR, and HAVOC (AoE launcher). Now 8 distinct weapons spawn across floors and caches with Co-op-synced [G] swapping.'
        },
        {
          type: 'improved',
          titlePt: 'Sistema enxuto de 2 slots de armas.',
          descPt: 'Você começa apenas com a Pistola e carrega 1 arma principal no Slot 2, podendo trocar com qualquer arma encontrada no mapa.',
          titleEn: 'Streamlined 2-slot weapon loadout.',
          descEn: 'You start with only the Pistol and carry 1 main weapon in Slot 2, swapping freely with any weapon dropped on the floor.'
        },
        {
          type: 'improved',
          titlePt: 'HUD muito mais legível.',
          descPt: 'Aumentamos os painéis de andar/objetivo/pontos, arma/munição e legendas do rádio para leitura rápida durante o combate.',
          titleEn: 'Much clearer HUD readability.',
          descEn: 'Enlarged the floor/objective/score panel, weapon/ammo readout, and radio subtitles for quick scanning during combat.'
        },
        {
          type: 'fixed',
          titlePt: 'Queda brusca de FPS resolvida.',
          descPt: 'Removido o blur pesado sobre o WebGL no HUD, eliminado reflow do minimapa, otimizado o shadow pass e melhorado o auto-scaler para segurar FPS alto.',
          titleEn: 'Major FPS drop fixed.',
          descEn: 'Removed heavy HUD backdrop-filter blur over WebGL, eliminated minimap layout thrashing, optimized shadow passes, and improved the auto-scaler.'
        },
        {
          type: 'fixed',
          titlePt: 'Erro do CMD no JOGAR.bat corrigido.',
          descPt: 'Ajustado o comando de abertura do navegador para acabar com o aviso de caminho "\\" no Windows.',
          titleEn: 'Fixed CMD error in JOGAR.bat.',
          descEn: 'Fixed browser launch quoting so Windows no longer shows the "\\\\" path error.'
        },
        {
          type: 'improved',
          titlePt: 'Voz de login do VibeJam removida.',
          descPt: 'Entrada mais limpa e silenciosa ao conectar sua conta VibeJam.',
          titleEn: 'Removed VibeJam login voice.',
          descEn: 'Cleaner, silent sign-in flow when connecting your VibeJam account.'
        }
      ]
    },
    {
      datePt: '13 de dezembro de 2026',
      dateEn: 'December 13, 2026',
      items: [
        {
          type: 'improved',
          titlePt: 'Progressão e economia rebalanceadas.',
          descPt: 'A dificuldade agora sobe de forma marcante a cada andar (vida, dano, velocidade, cadência e ondas) e os créditos ganhos por partida ficaram equilibrados.',
          titleEn: 'Rebalanced difficulty and economy.',
          descEn: 'Difficulty scales steeper per floor (HP, damage, speed, cadence, and waves) and credit rewards per run are now balanced.'
        }
      ]
    },
    {
      datePt: '12 de dezembro de 2026',
      dateEn: 'December 12, 2026',
      items: [
        {
          type: 'new',
          titlePt: 'Conta HOLLOWCORE sem precisar do VibeJam.',
          descPt: 'Crie conta com usuário e senha para salvar progresso na nuvem; tudo o que já estava no cache do navegador é transferido automaticamente.',
          titleEn: 'Standalone HOLLOWCORE accounts.',
          descEn: 'Create a username/password cloud account; existing browser cache progress transfers automatically.'
        },
        {
          type: 'new',
          titlePt: 'Configurações em abas (Teclado + Controle + Mira).',
          descPt: 'Remapeie teclas e botões de gamepad ao vivo, escolha cor/estilo/tamanho da mira com prévia em tempo real e fixe o minimapa.',
          titleEn: 'Tabbed Settings (Keyboard + Gamepad + Reticle).',
          descEn: 'Rebind keyboard and gamepad inputs live, customize reticle color/style/size with live preview, and toggle fixed minimap.'
        },
        {
          type: 'new',
          titlePt: 'Números de dano, bônus de sala perfeita e Modo Ultra Rápido.',
          descPt: 'Dano flutuante nos inimigos, recompensa extra ao limpar sala sem levar dano, contador de FPS no HUD, filtros no Ranking e setas de aliados fora da tela.',
          titleEn: 'Damage popups, No-Hit bonus, and Potato Mode.',
          descEn: 'Floating damage numbers, no-hit room clear bonus, FPS HUD toggle, Rankings filters, and off-screen Co-op ally arrows.'
        }
      ]
    },
    {
      datePt: '11 de dezembro de 2026',
      dateEn: 'December 11, 2026',
      items: [
        {
          type: 'new',
          titlePt: 'Chefe do Elevador e Reviver Aliado [G].',
          descPt: 'Cada andar ganhou um boss de saída (Security Core) sincronizado no Co-op e a mecânica de reviver amigos caídos apertando G com tag de aviso no HUD.',
          titleEn: 'Elevator Boss and Co-op [G] revive.',
          descEn: 'Added the Elevator Room Boss (Security Core) synced in Co-op plus [G] ally revive with HUD prompt tag.'
        },
        {
          type: 'new',
          titlePt: 'Menu Temporada 1 em 3D e trilha tema.',
          descPt: 'Cena do menu com profundidade 3D, chuva, faíscas, faixa do Brasil na Rin, cartaz VibeJam com neon falhando e música tema do menu.',
          titleEn: '3D Season 1 menu and theme music.',
          descEn: 'Menu scene with 3D depth relief, rain, embers, Brazil armband on Rin, flickering VibeJam poster, and dark cyberpunk theme music.'
        },
        {
          type: 'fixed',
          titlePt: 'Sincronização Co-op, animações e ícones dos poderes.',
          descPt: 'Corrigidas animações IK dos amigos, pausa sem travar a sala, marcadores de aliados no minimapa, cores de recarga nos 6 poderes da loja e travamentos de GPU.',
          titleEn: 'Co-op sync, animations, and power icons.',
          descEn: 'Fixed peer IK animations, live non-freezing Co-op pause, minimap ally dots, cooldown colors on shop power icons, and GPU freezes.'
        }
      ]
    }
  ];

  let screenEl = null;
  let activeFilter = 'all';

  function isPt() {
    return (window.__HC_LANG?.get?.() || window.__HC_I18N?.lang || 'pt') === 'pt';
  }

  function badgeText(type, pt) {
    if (type === 'new') return pt ? 'NOVO' : 'NEW';
    if (type === 'improved') return pt ? 'MELHORADO' : 'IMPROVED';
    return pt ? 'CORRIGIDO' : 'FIXED';
  }

  function ensureStyles() {
    if (document.getElementById('hc-updates-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-updates-css';
    st.textContent = `
      #updates-scr{position:fixed;inset:0;z-index:20;display:none;flex-direction:column;align-items:center;padding:28px 20px 26px;background:radial-gradient(circle at 50% 18%,#092624 0%,#030d0e 65%,#020607 100%);overflow-y:auto;font-family:var(--sans,'Chakra Petch',system-ui,sans-serif)}
      #updates-scr.on{display:flex}
      .upd-wrap{width:min(860px,94vw);display:flex;flex-direction:column;gap:18px}
      .upd-hdr{text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}
      .upd-eyebrow{font-family:var(--mono,'Share Tech Mono',monospace);font-size:11px;letter-spacing:.28em;color:#86ffbe;text-transform:uppercase;opacity:.9}
      .upd-title{margin:0;font-size:clamp(26px,4.4vw,38px);font-weight:700;letter-spacing:.2em;color:#f3fff8;text-shadow:0 0 18px rgba(134,255,190,.28)}
      .upd-sub{margin:0;font-size:14px;color:#bfe5d3;max-width:560px;line-height:1.45}
      .upd-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 20px;margin-top:6px}
      .upd-leg-item{display:inline-flex;align-items:center;gap:8px;font-size:12px;color:#d6f5e6;cursor:pointer;padding:4px 8px;border-radius:999px;border:1px solid transparent;transition:all .15s;background:transparent}
      .upd-leg-item:hover{background:rgba(255,255,255,.05);border-color:rgba(134,255,190,.25)}
      .upd-leg-item.on{background:rgba(134,255,190,.1);border-color:rgba(134,255,190,.55)}
      .upd-pill{display:inline-flex;align-items:center;justify-content:center;padding:4px 12px;border-radius:999px;font-family:var(--mono,'Share Tech Mono',monospace);font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;flex-shrink:0;box-shadow:0 2px 8px rgba(0,0,0,.35)}
      .upd-pill.new{background:#2ee67a;color:#031a0d}
      .upd-pill.improved{background:#4da8ff;color:#041428}
      .upd-pill.fixed{background:#ffbe3b;color:#211402}
      .upd-pill.date{background:#fff0c7;color:#241905}
      .upd-pill.latest{background:#7d5cff;color:#f7f4ff}
      .upd-pill.all{background:#86ffbe;color:#031010}
      .upd-timeline{position:relative;display:flex;flex-direction:column;gap:20px;padding-left:28px;margin-top:4px}
      .upd-timeline::before{content:"";position:absolute;left:9px;top:14px;bottom:14px;width:3px;border-radius:2px;background:linear-gradient(180deg,#ffca4d 0%,rgba(134,255,190,.55) 60%,rgba(134,255,190,.18) 100%)}
      .upd-day{position:relative;padding:18px 20px;background:rgba(7,24,25,.92);border:1px solid rgba(134,255,190,.36);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.42)}
      .upd-day::before{content:"";position:absolute;left:-26px;top:24px;width:14px;height:14px;border-radius:50%;background:#ffca4d;border:2px solid #041010;box-shadow:0 0 12px rgba(255,202,77,.85)}
      .upd-day.old::before{background:#86ffbe;box-shadow:0 0 10px rgba(134,255,190,.65)}
      .upd-day-badges{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:8px}
      .upd-day-title{margin:0 0 14px;font-size:clamp(20px,3vw,26px);font-weight:700;color:#ffffff;letter-spacing:.02em}
      .upd-items{display:flex;flex-direction:column;gap:10px}
      .upd-item{display:flex;align-items:flex-start;gap:14px;padding:13px 15px;background:rgba(3,12,13,.66);border:1px solid rgba(134,255,190,.18);border-radius:8px}
      .upd-item-txt{font-size:14px;line-height:1.5;color:#d8f2e6}
      .upd-item-txt b{color:#ffffff;font-weight:700}
      .upd-foot{display:flex;justify-content:center;padding:8px 0 4px}
      .upd-top-back{position:fixed;top:18px;right:22px;z-index:22;font-family:var(--mono,'Share Tech Mono',monospace);font-size:12px;font-weight:700;letter-spacing:.16em;padding:9px 16px;background:rgba(6,22,22,.94);border:1px solid #86ffbe;color:#86ffbe;cursor:pointer;text-transform:uppercase;clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,8px 100%,0 calc(100% - 8px));box-shadow:0 4px 16px rgba(0,0,0,.55);transition:background .15s,color .15s}
      .upd-top-back:hover{background:#86ffbe;color:#031010}
      @media(max-width:600px){
        .upd-top-back{top:12px;right:12px;padding:7px 12px;font-size:11px}
        .upd-timeline{padding-left:20px}
        .upd-day::before{left:-18px;width:12px;height:12px}
        .upd-item{flex-direction:column;gap:7px}
      }
    `;
    document.head.appendChild(st);
  }

  function render() {
    ensureStyles();
    if (!screenEl) {
      screenEl = document.createElement('div');
      screenEl.id = 'updates-scr';
      document.body.appendChild(screenEl);
      screenEl.addEventListener('click', (e) => {
        const fbtn = e.target.closest('[data-upd-filter]');
        if (fbtn) {
          activeFilter = fbtn.dataset.updFilter;
          render();
          return;
        }
        if (e.target.closest('[data-upd-close]')) {
          close();
        }
      });
    }

    const pt = isPt();
    const filterItems = [
      { id: 'all', cls: 'all', label: pt ? 'TUDO' : 'ALL', desc: pt ? 'mostrar tudo' : 'show all' },
      { id: 'new', cls: 'new', label: badgeText('new', pt), desc: pt ? 'chegou agora' : 'just landed' },
      { id: 'improved', cls: 'improved', label: badgeText('improved', pt), desc: pt ? 'ficou melhor' : 'got better' },
      { id: 'fixed', cls: 'fixed', label: badgeText('fixed', pt), desc: pt ? 'parou de dar problema' : 'bug resolved' }
    ];

    const daysHtml = UPDATES.map((day) => {
      const shown = activeFilter === 'all' ? day.items : day.items.filter((x) => x.type === activeFilter);
      if (!shown.length) return '';
      const dStr = pt ? day.datePt : day.dateEn;
      return `
        <section class="upd-day${day.latest ? '' : ' old'}">
          <div class="upd-day-badges">
            <span class="upd-pill date">${dStr}</span>
            ${day.latest ? `<span class="upd-pill latest">${pt ? 'MAIS RECENTE' : 'LATEST'}</span>` : ''}
          </div>
          <h3 class="upd-day-title">${dStr}</h3>
          <div class="upd-items">
            ${shown.map((it) => `
              <div class="upd-item">
                <span class="upd-pill ${it.type}">${badgeText(it.type, pt)}</span>
                <div class="upd-item-txt"><b>${pt ? it.titlePt : it.titleEn}</b> ${pt ? it.descPt : it.descEn}</div>
              </div>
            `).join('')}
          </div>
        </section>
      `;
    }).join('');

    screenEl.innerHTML = `
      <button type="button" class="upd-top-back" data-upd-close>✕ ${pt ? 'VOLTAR' : 'BACK'}</button>
      <div class="upd-wrap">
        <div class="upd-hdr">
          <div class="upd-eyebrow">HOLLOWCORE · ${pt ? 'DIÁRIO DE BORDO' : 'CHANGELOG'}</div>
          <h2 class="upd-title">${pt ? 'ATUALIZAÇÕES' : 'UPDATES'}</h2>
          <p class="upd-sub">${pt ? 'Novidades chegando o tempo todo. Aqui está tudo o que mudou, dia a dia.' : 'New features arriving constantly. Here is everything that changed, day by day.'}</p>
          <div class="upd-legend">
            ${filterItems.map((f) => `
              <button type="button" class="upd-leg-item${activeFilter === f.id ? ' on' : ''}" data-upd-filter="${f.id}">
                <span class="upd-pill ${f.cls}">${f.label}</span>
                <span>${f.desc}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="upd-timeline">${daysHtml}</div>
        <div class="upd-foot">
          <button type="button" class="btn" data-upd-close><span>${pt ? 'VOLTAR' : 'BACK'}</span><i></i></button>
        </div>
      </div>
    `;
  }

  function open() {
    render();
    screenEl.classList.add('on');
    screenEl.scrollTop = 0;
  }

  function close() {
    if (screenEl) screenEl.classList.remove('on');
  }

  function injectMenuButton() {
    const menu = document.querySelector('#title .menu');
    if (!menu || menu.querySelector('[data-act="updates"]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.dataset.act = 'updates';
    const label = () => (isPt() ? 'ATUALIZAÇÕES' : 'UPDATES');
    btn.innerHTML = `<span>${label()}</span><i></i>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      open();
    });
    const howtoBtn = menu.querySelector('[data-act="howto"]');
    if (howtoBtn) menu.insertBefore(btn, howtoBtn);
    else menu.appendChild(btn);

    // Keep label synced when toggling PT/EN (event-driven, zero permanent polling)
    const syncLabel = () => {
      const sp = btn.querySelector('span');
      const want = label();
      if (sp && sp.textContent !== want) sp.textContent = want;
    };
    document.addEventListener('click', (e) => {
      if (e.target?.closest?.('#lang, [data-lang], .lang-btn')) setTimeout(syncLabel, 60);
    }, true);
    window.addEventListener('focus', syncLabel, { passive: true });
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && screenEl?.classList.contains('on')) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }, true);

  window.__HC_UPDATES = {
    open,
    close,
    get items() { return UPDATES; }
  };

  function boot() {
    ensureStyles();
    injectMenuButton();
    const t = setInterval(() => {
      injectMenuButton();
      if (document.querySelector('#title .menu [data-act="updates"]')) clearInterval(t);
    }, 250);
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
