# HOLLOWCORE — GRUPO AQUINO

Jogo sci-fi de ação em masmorras em WebGL2/Three.js com suporte completo a **Português (PT-BR)** e **Inglês (EN)**, dublagem de rádio em PT-BR, **Multiplayer Co-op até 4 jogadores** (Nuvem Supabase São Paulo `sa-east-1` + WebRTC P2P Direto + LAN), **Loja com ícones 3D**, **Inventário com slots Q/E/F**, **6 Skins 3D**, e executável desktop nativo.

## Como Jogar

- **App Desktop (sem navegador):** dê duplo clique em `HOLLOWCORE_GRUPO_AQUINO.exe`.
- **Navegador Local / Servidor LAN:** dê duplo clique em `JOGAR.bat` (sobe servidor HTTP + WebSocket em porta livre automaticamente e abre no navegador).

## Multiplayer Co-op (até 4 jogadores) & Sistema de Rotas

- **AUTO (Menor Ping):** mede o ping em tempo real e seleciona automaticamente a melhor rota (**P2P Direto WebRTC** → **Supabase Nuvem São Paulo `sa-east-1`** → **LAN**).
- **Sincronização Autoritativa no Host:** mesmos inimigos (`_netId`), ondas, bloqueios, portas, projéteis, coleta atômica de itens no chão, barra de vida e Nickname flutuante acima de cada jogador e respawn automático em esquadrão.

## Estrutura do Projeto

- `HOLLOWCORE_GRUPO_AQUINO.exe` — Executável desktop nativo.
- `JOGAR.bat` — Iniciador local com servidor HTTP + WebSocket Co-op.
- `game/` — Arquivos completos do jogo (`index.html`, `i18n.js`, `shop.js`, `coop.js`, modelos `.glb`, atlas e áudios PT/EN).
- `launcher/` — Servidor Co-op (`coop_server.js`) e código-fonte do executável desktop (`desktop_app.py`, `Launcher.cs`).
