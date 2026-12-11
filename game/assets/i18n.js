(function () {
  const STORAGE_KEY = 'hollowcore.settings';

  function readSavedLang() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return s.lang === 'en' ? 'en' : 'pt';
    } catch {
      return 'pt';
    }
  }

  let currentLang = readSavedLang();

  // Exact English -> PT-BR dictionary
  const EXACT = {
    // Branding & Title
    'GRUPO AQUINO PRESENTS': 'GRUPO AQUINO APRESENTA',
    'NINE FLOORS DOWN · ONE CORE · NO WAY BACK UP': 'NOVE ANDARES ABAIXO · UM NÚCLEO · SEM VOLTA',
    'Clear the lockdowns, find the lift, go deeper. Every floor is new.': 'Limpe os bloqueios, encontre o elevador e desça mais fundo. Cada andar é novo.',

    // Main / Pause / End Buttons & Headers
    'DESCEND': 'DESCER',
    'DESCEND (SOLO)': 'DESCER (SOLO)',
    'CO-OP (4P)': 'COOP (4 JOGADORES)',
    'MULTIPLAYER · UP TO 4 PLAYERS': 'MULTIPLAYER · ATÉ 4 JOGADORES',
    'CO-OP ROOMS': 'SALAS COOP',
    'INVENTORY': 'INVENTÁRIO',
    'LOADOUT · SLOTS & SKINS': 'EQUIPAMENTO · SLOTS E SKINS',
    'MISSION SLOTS': 'SLOTS DA MISSÃO',
    'OWNED POWERS': 'PODERES ADQUIRIDOS',
    'CHARACTER SKINS': 'SKINS DO PERSONAGEM',
    'OPEN SHOP': 'ABRIR LOJA',
    'OPEN INVENTORY': 'ABRIR INVENTÁRIO',
    'SHOP': 'LOJA',
    'ARMORY · POWERS': 'ARSENAL · PODERES E SKINS',
    'FULLSCREEN': 'TELA CHEIA',
    'BEST SCORE': 'RECORDE',
    'CREDITS EARNED': 'CRÉDITOS GANHOS',
    'SETTINGS': 'CONFIGURAÇÕES',
    'HOW TO PLAY': 'COMO JOGAR',
    'RUN HELD': 'PARTIDA PAUSADA',
    'PAUSED': 'PAUSADO',
    'RESUME': 'CONTINUAR',
    'QUIT TO TITLE': 'VOLTAR AO TÍTULO',
    'BACK': 'VOLTAR',
    'CHOOSE AN IMPLANT': 'ESCOLHA UM IMPLANTE',
    'OPERATIVE DOWN': 'OPERATIVA ABATIDA',
    'SIGNAL LOST': 'SINAL PERDIDO',
    'RETRY THIS FLOOR': 'REPETIR ESTE ANDAR',
    'NEW DESCENT': 'NOVA DESCIDA',
    'TITLE': 'TÍTULO',
    'B9 · THE HOLLOW CORE': 'B9 · O NÚCLEO OCO',
    'CORE SILENCED': 'NÚCLEO SILENCIADO',

    // Loading
    'LOADING': 'CARREGANDO',
    'SURFACES': 'SUPERFÍCIES',
    'SPRITES': 'SPRITES',
    'SIGNS': 'PLACAS',
    'OPERATIVE': 'OPERATIVA',
    'SIDEARM': 'ARMA LATERAL',
    'PROPS': 'OBJETOS',
    'VIEW': 'VISÃO',
    'CAST': 'ELENCO',
    'DESCENDING': 'DESCENDO',

    // Settings
    'LANGUAGE': 'IDIOMA',
    'LOOK · MOUSE': 'MIRA · MOUSE',
    'LOOK · TOUCH': 'MIRA · TOQUE',
    'LOOK · GAMEPAD': 'MIRA · CONTROLE',
    'INVERT LOOK': 'INVERTER MIRA',
    'AIM HELP · TOUCH & PAD': 'AUXÍLIO DE MIRA · TOQUE E CONTROLE',
    'AUTO-FIRE ON TARGET · TOUCH': 'DISPARO AUTOMÁTICO NO ALVO · TOQUE',
    'PICTURE': 'GRÁFICOS',
    'AUTO': 'AUTO',
    'FAST': 'RÁPIDO',
    'SHARP': 'NÍTIDO',
    'MUSIC': 'MÚSICA',
    'EFFECTS': 'EFEITOS',
    'RADIO': 'RÁDIO',
    'ON': 'LIGADO',
    'OFF': 'DESLIGADO',

    // Stats
    'DEEPEST FLOOR': 'ANDAR MAIS FUNDO',
    'HOSTILES DOWN': 'HOSTIS ABATIDOS',
    'ACCURACY': 'PRECISÃO',
    'DAMAGE TAKEN': 'DANO SOFRIDO',
    'TIME': 'TEMPO',
    'NEW': 'NOVO',

    // How To Play
    'TOUCH': 'TOQUE',
    'Left thumb: move. Right thumb: drag to aim and fire.': 'Polegar esquerdo: mover. Polegar direito: arraste para mirar e atirar.',
    'Left thumb: move. Right side: drag to look. FIRE: hold to shoot.': 'Polegar esquerdo: mover. Lado direito: arraste para olhar. ATIRAR: segure para disparar.',
    'ROLL dodges · ARC, FLARE and OD cast · tap the gun panel to reload, its numbers to swap guns': 'ROLAR esquiva · ARCO, CLARÃO e OD ativam habilidades · toque no painel da arma para recarregar e nos números para trocar de arma',
    'KEYBOARD': 'TECLADO',
    'WASD move · aim with the mouse · click fire · Shift, Space or right click roll': 'WASD move · mire com o mouse · clique para atirar · Shift, Espaço ou botão direito rola',
    'WASD move · mouse look · click fire · Shift or Space roll': 'WASD move · olhe com o mouse · clique para atirar · Shift ou Espaço rola',
    'Q arc · E flare · F overdrive · R reload · 1–4 or wheel swap guns · Esc pause': 'Q arco · E clarão · F sobrecarga · R recarregar · 1–4 ou rodinha troca armas · Esc pausa',
    'GAMEPAD': 'CONTROLE',
    'Left stick move · right stick aim · RT fire · A or LT roll · X reload · Y swap guns': 'Analógico esquerdo move · analógico direito mira · RT atira · A ou LT rola · X recarrega · Y troca armas',
    'Sticks move and look · RT fire · A or LT roll · X reload · Y swap guns': 'Analógicos movem e miram · RT atira · A ou LT rola · X recarrega · Y troca armas',
    'LB arc · RB flare · B overdrive · Start pause': 'LB arco · RB clarão · B sobrecarga · Start pausa',
    'FIGHT': 'COMBATE',
    'Enemy rounds are slow and bright: move through the gaps in a pattern.': 'Os disparos inimigos são lentos e brilhantes: passe pelas brechas entre os padrões.',
    'Roll through what you cannot dodge. Nothing touches you mid-roll.': 'Role através do que não conseguir desviar. Nada acerta você durante a rolagem.',
    'Pillars stop rounds, yours and theirs. Crates and racks do too, until they break. Red drums go up.': 'Pilares bloqueiam tiros, seus e deles. Caixas e racks também, até quebrarem. Barris vermelhos explodem.',
    'SPELLS': 'HABILIDADES',
    'ARC chains lightning through a pack. FLARE sets the floor alight where it lands.': 'ARCO dispara raios em cadeia no grupo. CLARÃO incendeia o chão onde cai.',
    'Kills fill OVERDRIVE, quick chains of kills faster. Let it go to clear every round and chain lightning through up to eight foes.': 'Abates carregam SOBRECARGA, e sequências rápidas carregam ainda mais depressa. Ative para limpar todos os tiros e eletrocutar até oito inimigos.',
    'THE DESCENT': 'A DESCIDA',
    'Nine floors, new every descent. A sealed room opens when its waves are down.': 'Nove andares, novos a cada descida. Uma sala selada se abre quando suas ondas forem eliminadas.',
    "Clear the lift's room to bring it online. Some floors want more first: two generators power the lift, or a fleeing courier holds its keycard.": 'Limpe a sala do elevador para ativá-lo. Alguns andares exigem mais antes: dois geradores ligam o elevador, ou um mensageiro em fuga carrega o cartão.',
    "Stand in the ring to power a generator or charge an uplink. A vault's cache is an implant, guarded by an elite.": 'Fique no círculo para ligar um gerador ou carregar um uplink. O cofre guarda um implante, protegido por uma guarda de elite.',
    'Every zone bites: water carries your arc, trains still run the rails, racks surge, tanks heal, cryo freezes, core vents flare.': 'Cada zona tem perigos: a água conduz seu arco, trens ainda passam nos trilhos, racks dão choque, tanques curam, criogenia congela e dutos do núcleo incendeiam.',
    'Floors 3, 6 and 9 hold a core guardian.': 'Os andares 3, 6 e 9 guardam um guardião do núcleo.',
    'Between floors, choose one implant.': 'Entre os andares, escolha um implante.',

    // HUD
    'SCORE': 'PONTOS',
    'HP': 'VIDA',
    'AR': 'BLIND',
    'ARC': 'ARCO',
    'FLARE': 'CLARÃO',
    'OVERDRIVE': 'SOBRECARGA',
    'CHAIN': 'COMBO',
    'RELOADING': 'RECARREGANDO',
    'NO AMMO': 'SEM MUNIÇÃO',
    'ROLL': 'ROLAR',
    'FIRE': 'ATIRAR',

    // Zones
    'DROWNED MARKET': 'MERCADO SUBMERSO',
    'RIVERGATE STATION': 'ESTAÇÃO RIVERGATE',
    'SERVER CATACOMBS': 'CATACUMBAS DE SERVIDORES',
    'HYDROPONIC VAULT': 'COFRE HIDROPÔNICO',
    'RESEARCH WARD B': 'ALA DE PESQUISA B',
    'THE HOLLOW CORE': 'O NÚCLEO OCO',

    // Objectives (both original and uppercased)
    'Find the lift down': 'Encontre o elevador',
    'FIND THE LIFT DOWN': 'ENCONTRE O ELEVADOR',
    'Take the lift down': 'Desça pelo elevador',
    'TAKE THE LIFT DOWN': 'DESÇA PELO ELEVADOR',
    'Find the core chamber': 'Encontre a câmara do núcleo',
    'FIND THE CORE CHAMBER': 'ENCONTRE A CÂMARA DO NÚCLEO',
    'Hunt the courier for the keycard': 'Cace o mensageiro pelo cartão',
    'HUNT THE COURIER FOR THE KEYCARD': 'CACE O MENSAGEIRO PELO CARTÃO',
    'Pick up the keycard': 'Pegue o cartão de acesso',
    'PICK UP THE KEYCARD': 'PEGUE O CARTÃO DE ACESSO',
    'The core is silent': 'O núcleo silenciou',
    'THE CORE IS SILENT': 'O NÚCLEO SILENCIOU',

    // Banners, Room Roles & Events
    'LIFT OFFLINE': 'ELEVADOR DESLIGADO',
    'LIFT SEALED': 'ELEVADOR SELADO',
    'A COURIER HAS THE KEYCARD': 'UM MENSAGEIRO ESTÁ COM O CARTÃO',
    'COURIER DOWN': 'MENSAGEIRO ABATIDO',
    'TAKE THE KEYCARD': 'PEGUE O CARTÃO DE ACESSO',
    'LIFT LOCKED': 'ELEVADOR TRANCADO',
    'NEEDS THE KEYCARD': 'PRECISA DO CARTÃO DE ACESSO',
    'LIFT ONLINE': 'ELEVADOR ATIVADO',
    'DESCEND WHEN READY': 'DESÇA QUANDO ESTIVER PRONTO',
    'TIME UP': 'TEMPO ESGOTADO',
    'NO BONUS': 'SEM BÔNUS',
    'SAFE ROOM': 'SALA SEGURA',
    'RESUPPLY': 'REABASTECER',
    'CORE GUARDIAN': 'GUARDIÃO DO NÚCLEO',
    'THE MATRIARCH': 'A MATRIARCA',
    'MATRIARCH ECHO': 'ECO DA MATRIARCA',
    'LOCKDOWN': 'BLOQUEIO',
    'HOSTILES': 'HOSTIS',
    'HOLD THE UPLINK': 'MANTENHA O UPLINK',
    'STAY IN THE RING': 'FIQUE NO CÍRCULO',
    'GENERATOR': 'GERADOR',
    'STAY IN THE RING TO POWER IT': 'FIQUE NO CÍRCULO PARA LIGAR',
    'VAULT': 'COFRE',
    'ELITE GUARD  ·  IMPLANT CACHE': 'GUARDA DE ELITE  ·  CAIXA DE IMPLANTE',
    'GAUNTLET': 'CORREDOR DE FOGO',
    'SENTRY LINE': 'LINHA DE SENTINELAS',
    'COURIER': 'MENSAGEIRO',
    'IT RUNS  ·  IT HAS THE KEYCARD': 'ELE FOGE  ·  ESTÁ COM O CARTÃO',
    'STORM CELL': 'CÉLULA DE TEMPESTADE',
    'SWARM': 'ENXAME',
    'CHAMPION': 'CAMPEÃO',
    'BLITZ': 'BLITZ',
    'GENERATOR ONLINE': 'GERADOR LIGADO',
    'LIFT HAS POWER': 'ELEVADOR ENERGIZADO',
    'UPLINK SECURED': 'UPLINK CONCLUÍDO',
    'ROOM PURGED': 'SALA PURGADA',
    'VAULT OPEN': 'COFRE ABERTO',
    'TAKE THE CACHE': 'PEGUE A CAIXA',
    'BLITZ BONUS': 'BÔNUS BLITZ',
    'SECTOR CLEAR': 'SETOR LIMPO',
    'NOW FIND THE LIFT': 'AGORA ENCONTRE O ELEVADOR',
    'WEAPON ACQUIRED': 'ARMA ADQUIRIDA',
    'POWERING GENERATOR': 'LIGANDO GERADOR',
    'UPLINK CHARGING': 'CARREGANDO UPLINK',
    'GET BACK IN THE RING': 'VOLTE PARA O CÍRCULO',

    // Pickups & Boosts
    'MEDGEL': 'GEL MÉDICO',
    'FIELD KIT': 'KIT DE CAMPO',
    'ARMOR PLATE': 'PLACA DE BLINDAGEM',
    'ARMOR VEST': 'COLETE BALÍSTICO',
    'ROUNDS': 'MUNIÇÃO',
    'SHELLS': 'CARTUCHOS',
    'CELLS': 'CÉLULAS',
    'RAPID FIRE': 'TIRO RÁPIDO',
    'SPREAD SHOT': 'TIRO DISPERSO',
    'VOLT ROUNDS': 'MUNIÇÃO VOLT',
    'BLAZE ROUNDS': 'MUNIÇÃO INCENDIÁRIA',
    'LIFT KEYCARD': 'CARTÃO DO ELEVADOR',
    'IMPLANT CACHE': 'CAIXA DE IMPLANTE',
    'NUTRIENT GEL': 'GEL NUTRITIVO',

    // Implants (names & descriptions + uppercased variants for banner sub)
    'REFLEX BOOSTER': 'IMPULSO DE REFLEXO',
    'Roll recharges 35% faster.': 'Rolagem recarrega 35% mais rápido.',
    'ROLL RECHARGES 35% FASTER.': 'ROLAGEM RECARREGA 35% MAIS RÁPIDO.',
    'TITANIUM FRAME': 'ESTRUTURA DE TITÂNIO',
    '+25 maximum health, and heals 25.': '+25 de vida máxima e cura 25.',
    '+25 MAXIMUM HEALTH, AND HEALS 25.': '+25 DE VIDA MÁXIMA E CURA 25.',
    'WEAVE PLATING': 'BLINDAGEM TRANÇADA',
    'Armor soaks 80% of damage instead of 60%. +30 armor.': 'Blindagem absorve 80% do dano em vez de 60%. +30 de blindagem.',
    'ARMOR SOAKS 80% OF DAMAGE INSTEAD OF 60%. +30 ARMOR.': 'BLINDAGEM ABSORVE 80% DO DANO EM VEZ DE 60%. +30 DE BLINDAGEM.',
    'TARGETING SUITE': 'SISTEMA DE MIRA',
    'All guns deal 18% more damage.': 'Todas as armas causam 18% mais dano.',
    'ALL GUNS DEAL 18% MORE DAMAGE.': 'TODAS AS ARMAS CAUSAM 18% MAIS DANO.',
    'RAPID CYCLER': 'CICLADOR RÁPIDO',
    'Guns fire 15% faster and reload 20% faster. ARC and FLARE recharge 15% faster.': 'Armas disparam 15% mais rápido e recarregam 20% mais rápido. ARCO e CLARÃO recarregam 15% mais rápido.',
    'GUNS FIRE 15% FASTER AND RELOAD 20% FASTER. ARC AND FLARE RECHARGE 15% FASTER.': 'ARMAS DISPARAM 15% MAIS RÁPIDO E RECARREGAM 20% MAIS RÁPIDO. ARCO E CLARÃO RECARREGAM 15% MAIS RÁPIDO.',
    'EXTENDED MAGS': 'CARREGADORES ESTENDIDOS',
    'Magazines hold 40% more.': 'Carregadores comportam 40% mais munição.',
    'MAGAZINES HOLD 40% MORE.': 'CARREGADORES COMPORTAM 40% MAIS MUNIÇÃO.',
    'NANITE MESH': 'MALHA DE NANOBÔS',
    'Slowly repairs you back up to half health.': 'Repara lentamente sua vida até a metade.',
    'SLOWLY REPAIRS YOU BACK UP TO HALF HEALTH.': 'REPARA LENTAMENTE SUA VIDA ATÉ A METADE.',
    'LEECH ROUTINE': 'ROTINA SANGUESSUGA',
    'Every kill restores 4 health.': 'Cada abate restaura 4 de vida.',
    'EVERY KILL RESTORES 4 HEALTH.': 'CADA ABATE RESTAURA 4 DE VIDA.',
    'KINETIC SERVOS': 'SERVOS CINÉTICOS',
    'Move 12% faster. Rolls go farther.': 'Mova-se 12% mais rápido. Rolagens vão mais longe.',
    'MOVE 12% FASTER. ROLLS GO FARTHER.': 'MOVA-SE 12% MAIS RÁPIDO. ROLAGENS VÃO MAIS LONGE.',
    'SCAVENGER': 'SUCATEIRA',
    'Ammo and health pickups give 50% more.': 'Itens de munição e vida rendem 50% a mais.',
    'AMMO AND HEALTH PICKUPS GIVE 50% MORE.': 'ITENS DE MUNIÇÃO E VIDA RENDEM 50% A MAIS.',

    // Radio Speakers & All 44 Radio Subtitles
    'OPERATOR': 'OPERADOR',
    'RIN': 'RIN',
    "Signal's clean, Rin. You're on B1. Doors seal when they spot you. Clear each lockdown, then find the lift down.": 'Sinal limpo, Rin. Você está no B1. As portas travam quando te detectam. Limpe cada bloqueio e encontre o elevador.',
    'Copy. Going in.': 'Entendido. Entrando.',
    'Skitters. Fast and fragile, and they come in packs. Keep moving.': 'Skitters. Rápidos e frágeis, e atacam em bando. Continue se movendo.',
    'Wardens fire bolts in fans. Strafe through the gaps.': 'Wardens disparam rajadas em leque. Desvie pelas brechas.',
    "Kites. They fly, and they fire quick needles. Don't stand still.": 'Kites. Eles voam e disparam agulhas rápidas. Não fique parada.',
    "Dolls blink. When one disappears, it's about to be right next to you.": 'Dolls se teleportam. Quando uma sumir, vai aparecer bem ao seu lado.',
    'That\'s an Ox. Its shells burst into rings. Keep your distance and use cover.': 'Aquele é um Ox. Os disparos dele explodem em anéis. Mantenha distância e use cobertura.',
    'Spindle. It spins out spirals. Find the gap, or roll straight through.': 'Spindle. Ele dispara espirais. Ache a brecha ou role direto através.',
    "Big signature. That's a Matriarch. Everything down here answers to it.": 'Sinal enorme. É uma Matriarca. Tudo aqui embaixo responde a ela.',
    'This is the source. The real Matriarch. End it.': 'Esta é a origem. A verdadeira Matriarca. Acabe com ela.',
    'Sentry gun. It sweeps the room. Get behind something, or get around it.': 'Torreta sentinela. Ela varre a sala. Esconda-se atrás de algo ou flanqueie.',
    'Bulwark. Its shield blocks anything from the front. Go around it, or wait for it to open up.': 'Bulwark. O escudo dele bloqueia tudo pela frente. Contorne ou espere ele se abrir.',
    "Mortar. Watch the floor for its marks, and don't be standing there.": 'Morteiro. Fique de olho nas marcas no chão e saia de lá.',
    'Gnats. A swarm. Weak on their own, so thin them out fast.': 'Gnats. Um enxame. Fracos sozinhos, então acabe com eles rápido.',
    'Lancer. When you see the red line, move.': 'Lancer. Quando vir a linha vermelha, mova-se.',
    'Ticks. Walking bombs. Drop them at range, or next to their friends.': 'Ticks. Bombas ambulantes. Derrube-os de longe, ou perto dos aliados deles.',
    'Ram. When it revs, get out of its lane. Let it hit the wall.': 'Ram. Quando acelerar, saia da frente. Deixe ele bater na parede.',
    'Auger. It digs. Watch for the dust trail, and move when the floor lights up.': 'Auger. Ele escava. Observe o rastro de poeira e saia quando o chão brilhar.',
    'Brood carrier. It keeps hatching gnats. Go for the carrier first.': 'Portador de enxame. Ele continua soltando gnats. Foque no portador primeiro.',
    "If you can't dodge it, roll through it. You're untouchable mid-roll.": 'Se não puder desviar, role através. Você fica intocável durante a rolagem.',
    "Lift's online. Go down when you're ready.": 'Elevador ativado. Desça quando estiver pronta.',
    'Your vitals are dropping. Find a med kit.': 'Seus sinais vitais estão caindo. Encontre um kit médico.',
    'Drowned Market. Stalls everywhere. Use them for cover.': 'Mercado Submerso. Barracas por toda parte. Use-as como cobertura.',
    'Rivergate Station. Old commuter line, sealed since the flood.': 'Estação Rivergate. Antiga linha de trem, selada desde a inundação.',
    'Server catacombs. Cold and loud. The racks will stop rounds.': 'Catacumbas de servidores. Frio e barulhento. Os racks bloqueiam tiros.',
    'Hydroponic vault. Wet floors, short sightlines.': 'Cofre hidropônico. Pisos molhados, pouca visibilidade.',
    'Research Ward B. The quarantine seals are open. Careful.': 'Ala de Pesquisa B. Os selos de quarentena estão abertos. Cuidado.',
    "That's the core. Last stretch, Rin.": 'Esse é o núcleo. Reta final, Rin.',
    "Core's gone quiet. That's it, Rin. Come on home.": 'O núcleo silenciou. Acabou, Rin. Pode voltar para casa.',
    'On my way up.': 'Estou subindo.',
    'Rin? Rin, respond.': 'Rin? Rin, responda.',
    "Lift's dead on this floor. Two generators feed it. Stand by each one until it spins up.": 'O elevador está sem energia neste andar. Dois geradores o alimentam. Fique perto de cada um até ligar.',
    "Lift's sealed. A courier unit is carrying the keycard. It won't fight. It'll run. Chase it down.": 'O elevador está selado. Uma unidade mensageira está com o cartão. Ela não vai lutar, vai fugir. Persiga-a.',
    "Lift room's clear, but the lift is still locked. Finish the job first.": 'A sala do elevador está limpa, mas ele ainda está trancado. Termine o objetivo primeiro.',
    'One generator up. One to go.': 'Um gerador ligado. Falta um.',
    "Courier's down. Grab the keycard.": 'Mensageiro abatido. Pegue o cartão.',
    'That terminal can drop every unit in the room. Stay in the ring while it charges.': 'Aquele terminal pode derrubar todas as unidades da sala. Fique no círculo enquanto carrega.',
    'Vault. Elite guard, and an implant cache at the back. Your call.': 'Cofre. Guarda de elite e uma caixa de implante no fundo. Você decide.',
    'Sentry line. Use the cover and take them one at a time.': 'Linha de sentinelas. Use a cobertura e derrube uma por vez.',
    "The floor's flooded in places. Water carries your arc. Hit one in the water and they all feel it.": 'O piso está alagado em vários pontos. A água conduz seu arco. Acerte um na água e todos sentem.',
    'The line is still live. When the rails light up, get off the tracks. Anything left on them gets run down.': 'A linha ainda está ativa. Quando os trilhos acenderem, saia deles. Tudo que ficar nos trilhos é atropelado.',
    'Racks only stop rounds for so long. When one blows, the surge stuns whatever is standing next to it.': 'Os racks só seguram tiros por um tempo. Quando um explode, a descarga atordoa tudo que estiver perto.',
    'Nutrient tanks. Crack one and the gel patches you up, and it gums up anything nearby.': 'Tanques de nutrientes. Quebre um e o gel te cura, além de prender tudo por perto.',
    'Cryo pods. Break one next to them and they freeze solid.': 'Cápsulas criogênicas. Quebre uma perto deles e eles congelam na hora.',
    'Floor vents. They flare on a cycle. Watch for the glow, and let them walk over it.': 'Dutos de piso. Eles disparam chamas em ciclos. Observe o brilho e atraia os inimigos para cima.'
  };

  function tr(str) {
    if (str == null) return '';
    const s = String(str);
    if (currentLang === 'en' || !s) return s;
    if (EXACT[s] !== undefined) return EXACT[s];

    let m;
    // FLOOR B1  /  9
    if ((m = s.match(/^FLOOR B(\d+)(\s*\/\s*\d+)$/))) {
      return `ANDAR B${m[1]}${m[2]}`;
    }
    // BEFORE FLOOR B2
    if ((m = s.match(/^BEFORE FLOOR B(\d+)$/))) {
      return `ANTES DO ANDAR B${m[1]}`;
    }
    // POWER 2 GENERATORS
    if ((m = s.match(/^POWER (\d+) GENERATORS$/))) {
      return `LIGUE ${m[1]} GERADORES`;
    }
    // POWER THE GENERATORS  1/2 (upper or mixed)
    if ((m = s.match(/^POWER THE GENERATORS\s+(\d+\/\d+)$/i))) {
      return s === s.toUpperCase()
        ? `LIGUE OS GERADORES  ${m[1]}`
        : `Ligue os geradores  ${m[1]}`;
    }
    // 1 OF 2
    if ((m = s.match(/^(\d+) OF (\d+)$/))) {
      return `${m[1]} DE ${m[2]}`;
    }
    // WAVE 2
    if ((m = s.match(/^WAVE (\d+)$/))) {
      return `ONDA ${m[1]}`;
    }
    // 5 INBOUND
    if ((m = s.match(/^(\d+) INBOUND$/))) {
      return `${m[1]} CHEGANDO`;
    }
    // 3 WAVES
    if ((m = s.match(/^(\d+) WAVES$/))) {
      return `${m[1]} ONDAS`;
    }
    // 12 S TO SPARE
    if ((m = s.match(/^(\d+) S TO SPARE$/))) {
      return `${m[1]} S RESTANTES`;
    }
    // 1 HOSTILE / 4 HOSTILES
    if ((m = s.match(/^(\d+) HOSTILES?$/))) {
      return `${m[1]} ${m[1] === '1' ? 'HOSTIL' : 'HOSTIS'}`;
    }
    // CHAMPION  WARDEN
    if ((m = s.match(/^CHAMPION\s+(.+)$/))) {
      return `CAMPEÃO  ${m[1]}`;
    }
    // +15 MEDGEL / +10 NUTRIENT GEL
    if ((m = s.match(/^(\+\d+\s+)(.+)$/))) {
      return m[1] + tr(m[2]);
    }
    // Compound lockinfo / banner strings joined by "  ·  "
    if (s.includes('  ·  ')) {
      return s
        .split('  ·  ')
        .map((part) => {
          let pm;
          if ((pm = part.match(/^WAVE (\d+\/\d+)$/))) return `ONDA ${pm[1]}`;
          if ((pm = part.match(/^BLITZ (\d+) S$/))) return `BLITZ ${pm[1]} S`;
          return tr(part);
        })
        .join('  ·  ');
    }
    return s;
  }

  function translateElementText(el) {
    if (!el) return;
    if (el.dataset.i18nEn === undefined) {
      el.dataset.i18nEn = el.textContent;
    }
    el.textContent = tr(el.dataset.i18nEn);
  }

  function applyDom() {
    document.documentElement.lang = currentLang === 'pt' ? 'pt-BR' : 'en';
    document.title = 'HOLLOWCORE — GRUPO AQUINO';

    // Translate all static screens
    const selectors = [
      '#loading .what',
      '#title .studio',
      '#title .logo .line',
      '#title .hint',
      '#pause .eyebrow',
      '#pause .head',
      '#settings .head',
      '#settings .settings label',
      '#settings .settings option',
      '#howto .head',
      '#howto .howto span',
      '#implant .head',
      '#dead .eyebrow',
      '#dead .head',
      '#won .eyebrow',
      '#won .head',
      '#shop .eyebrow',
      '#shop .head',
      '#inventory .eyebrow',
      '#inventory .head',
      '#inventory .inv-sec-title',
      '#coop .eyebrow',
      '#coop .head',
      '.screen .btn span',
      '.hud .scoreline .tag',
      '.hud .bars .bar-row .tag',
      '.hud .chainbox .tag'
    ];
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach(translateElementText);
    }

    // Translate ON/OFF checkbox value labels in settings
    document.querySelectorAll('#settings .settings .val').forEach((valEl) => {
      const txt = valEl.textContent.trim();
      if (txt === 'ON' || txt === 'LIGADO') {
        valEl.textContent = tr('ON');
      } else if (txt === 'OFF' || txt === 'DESLIGADO') {
        valEl.textContent = tr('OFF');
      }
    });

    // Touch controls
    document.querySelectorAll('.tfire span').forEach(translateElementText);
    document.querySelectorAll('.tbtn[aria-label]').forEach((btn) => {
      if (btn.dataset.i18nAriaEn === undefined) {
        btn.dataset.i18nAriaEn = btn.getAttribute('aria-label') || '';
      }
      btn.setAttribute('aria-label', tr(btn.dataset.i18nAriaEn));
    });

    // Quick language toggle buttons & Shop / Title meta
    document.querySelectorAll('#title .lang-quick button').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === currentLang);
    });
    window.__HC_SHOP?.refreshTitleMeta();
    window.__HC_SHOP?.syncHudSkills();
    const sBadge = document.querySelector('#title .hc-season-badge');
    if (sBadge) sBadge.textContent = currentLang === 'en' ? 'SEASON 1' : 'TEMPORADA 1';
    const rWho = document.querySelector('.hud .radio .who');
    if (rWho && (rWho.textContent === 'OPERATOR' || rWho.textContent === 'OPERADOR')) {
      rWho.textContent = tr('OPERATOR');
    }
    if (document.querySelector('#shop.on')) {
      window.__HC_SHOP?.renderShop();
    }
    if (document.querySelector('#inventory.on')) {
      window.__HC_SHOP?.renderInventory();
    }
    if (document.querySelector('#rankings.on')) {
      window.__HC_SHOP?.renderRankings();
    }
    if (document.querySelector('#coop.on')) {
      window.__HC_COOP?.renderCoop();
    }
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'pt';
    applyDom();
  }

  window.__HC_I18N = {
    get lang() {
      return currentLang;
    },
    setLang,
    tr,
    applyDom
  };
  window.__HC_T = tr;
})();
