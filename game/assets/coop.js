(function () {
  const NAME_KEY = 'hollowcore.coopName';
  const ROUTE_KEY = 'hollowcore.coopRoute';
  const SB_URL = 'https://dpykskkpgskccpydzotm.supabase.co';
  const SB_KEY = 'sb_publishable_iFKHvaNLMyMC0YdrbmqOGQ_iE_Lkbpl';
  const SB_WS_URL = `wss://dpykskkpgskccpydzotm.supabase.co/realtime/v1/websocket?apikey=${SB_KEY}&vsn=1.0.0`;
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const SEND_INTERVAL = 1 / 30;  // 30Hz player state sync
  const WORLD_INTERVAL = 1 / 20; // 20Hz host-authoritative world snapshot
  const MAX_PLAYERS = 4;

  // Fast packet types can travel on unordered/unreliable WebRTC DataChannel (zero head-of-line lag!)
  const FAST_TYPES = new Set(['state', 'world_snap', 'fire', 'foe_bullet', 'foe_bullets']);
  const queuedFoeBullets = [];
  let lastSentState = null;

  function loadNickname() {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      if (saved && saved.trim()) return saved.trim().slice(0, 16);
    } catch {}
    return 'OPERATIVO-' + Math.floor(100 + Math.random() * 900);
  }

  function loadRoutePref() {
    try {
      const r = localStorage.getItem(ROUTE_KEY);
      if (['auto', 'p2p', 'supabase'].includes(r)) return r;
    } catch {}
    return 'auto';
  }

  const myUid = 'OP_' + Math.random().toString(36).slice(2, 7).toUpperCase() + '_' + (Date.now() % 10000);
  let nickname = loadNickname();
  let routePref = loadRoutePref(); // 'auto' | 'p2p' | 'supabase' | 'lan'

  // Transport 1: Local LAN WebSocket (coop_server.js)
  let lanWs = null;
  let lanConnected = false;
  let lanId = null;
  let lanPingMs = null;
  let lanRooms = [];
  let serverLanUrl = '';
  let lanReconnectTimer = null;

  // Transport 2: Supabase Realtime Cloud (sa-east-1 São Paulo)
  let sbWs = null;
  let sbConnected = false;
  let sbPingMs = null;
  let sbRef = 0;
  let sbHbTimer = null;
  let sbReconnectTimer = null;
  let sbLobbyJoined = false;
  const sbLobbyRooms = new Map(); // code -> { code, hostId, hostName, count, max, started, floor, seed, ts }
  let sbRoomCode = null;
  let sbRoomTopic = null;
  const sbRoomMembers = new Map(); // uid -> { id, name, skin, order, started, seed, floor, ts }

  // Transport 3: WebRTC P2P Direct DataChannels (signaled via Supabase)
  const rtcPeers = new Map(); // peerId -> { pc, fastDc, relDc, pingMs, makingOffer, polite }

  // Active Room & Match State
  let myId = myUid;
  let activeTransport = 'supabase'; // 'lan' | 'supabase'
  let myJoinOrder = 0;
  let currentRoom = null; // { code, hostId, started, seed, floor, max, players: [...] }
  let inCoopMatch = false;
  let statusError = '';
  let sendAccum = 0;
  let worldAccum = 0;
  let lastSoundCb = null;
  let onStartMatchCb = null;
  let onImplantSyncCb = null;
  let onFloorSyncCb = null;
  let onWonSyncCb = null;
  const implantReadyByFloor = new Map();
  let waitingImplantFloor = 0;
  let waitingImplantCb = null;
  let pingTimer = null;

  // Authoritative sync state
  let FoeCtor = null;
  let GunsTable = null;
  let PickupLabels = null;
  let BoostDur = 12;
  let BulletSlowFn = null;
  let nextNetId = 1;
  let nextPid = 1;
  const SHARED_AMMO_KINDS = new Set(['ammoBullets', 'ammoShells', 'ammoCells']);
  const grantedPids = new Set();
  let guestLockInfo = null;
  let guestBlitzLeft = -1;
  let applyingRemoteDamage = false;
  let applyingRemoteBreak = false;
  let activeAttackerId = null;
  let lastLocalRolling = false;
  let respawnTimer = 0;
  let startedMatchKey = null;
  let joinedAsGuest = false;
  let joinedHostHint = null;
  let joinedAt = 0;
  let pendingSquadWarp = false;
  let autoSyncFloor = 0;

  // Remote peers keyed by id & authoritative per-player scoreboard (id -> { kills, score })
  const peers = new Map();
  const pendingEvents = [];
  const playerScoreboard = new Map();

  // Floating overhead nameplate overlay + Live Ping HUD + Tab Scoreboard
  let platesRoot = null;
  const plateEls = new Map();
  let netHudEl = null;
  let tabEl = null;
  let tabOpen = false;
  let tabStyleDone = false;
  let lastLvRef = null;

  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  function isPt() {
    return (window.__HC_I18N?.lang || 'pt') !== 'en';
  }

  function isHost() {
    return !!(inCoopMatch && currentRoom && myId !== null && currentRoom.hostId === myId);
  }

  function isGuest() {
    return !!(inCoopMatch && currentRoom && myId !== null && currentRoom.hostId !== myId);
  }

  function getMySkinId() {
    return window.__HC_SHOP?.getActiveSkin?.()?.id || 'rin_classic';
  }

  function saveNickname(val) {
    const clean = String(val || '').replace(/[^\w\sÀ-ÿ.-]/g, '').trim().slice(0, 16);
    if (!clean) return;
    nickname = clean;
    try { localStorage.setItem(NAME_KEY, nickname); } catch {}
    window.__HC_VJ?.syncCloudSave?.();
    if (lanConnected) lanSend({ type: 'profile', name: nickname, skin: getMySkinId() });
    if (sbRoomTopic) trackSbRoomPresence();
    if (currentRoom && activeTransport === 'supabase' && currentRoom.hostId === myId) trackSbLobbyRoom();
  }

  function setRoutePref(r) {
    if (!['auto', 'p2p', 'supabase', 'lan'].includes(r)) return;
    routePref = r;
    try { localStorage.setItem(ROUTE_KEY, r); } catch {}
    refreshUiIfOpen();
    updateNetHud();
  }

  // Computes best route & current effective latency
  function getBestRouteInfo() {
    if (currentRoom && activeTransport === 'lan') {
      return { route: 'lan', label: 'LAN', ping: lanPingMs ?? 1 };
    }
    if (routePref === 'lan') {
      return { route: 'lan', label: 'LAN', ping: lanPingMs };
    }

    // Measure average/max P2P ping across connected room peers
    let p2pReady = 0;
    let p2pMaxPing = null;
    const peerCount = peers.size;
    for (const rtc of rtcPeers.values()) {
      if (rtc.fastDc && rtc.fastDc.readyState === 'open' && rtc.relDc && rtc.relDc.readyState === 'open') {
        p2pReady++;
        if (rtc.pingMs !== null && (p2pMaxPing === null || rtc.pingMs > p2pMaxPing)) {
          p2pMaxPing = rtc.pingMs;
        }
      }
    }

    if (routePref === 'supabase') {
      return { route: 'supabase', label: 'SÃO PAULO', ping: sbPingMs };
    }

    if (p2pReady > 0 && p2pReady >= peerCount) {
      if (routePref === 'p2p' || sbPingMs === null || p2pMaxPing === null || p2pMaxPing <= sbPingMs + 6) {
        return { route: 'p2p', label: 'SÃO PAULO · P2P', ping: p2pMaxPing ?? 8 };
      }
    }

    if (sbConnected) {
      return { route: 'supabase', label: 'SÃO PAULO', ping: sbPingMs };
    }
    if (lanConnected) {
      return { route: 'lan', label: 'LAN', ping: lanPingMs ?? 1 };
    }
    return { route: 'offline', label: 'OFFLINE', ping: null };
  }

  function getMergedRooms() {
    const map = new Map();
    const now = performance.now();
    for (const [code, meta] of sbLobbyRooms) {
      if (now - meta.ts > 9000) {
        sbLobbyRooms.delete(code);
        continue;
      }
      map.set(code, {
        code: meta.code,
        hostName: meta.hostName || 'HOST',
        count: meta.count || 1,
        max: meta.max || MAX_PLAYERS,
        started: !!meta.started,
        floor: meta.floor || 1,
        via: 'cloud'
      });
    }
    for (const rm of lanRooms) {
      if (rm && rm.code && !map.has(rm.code)) {
        map.set(rm.code, { ...rm, via: 'lan' });
      }
    }
    return Array.from(map.values());
  }

  // =========================================================================
  // TRANSPORT 1: LOCAL LAN WEBSOCKET (coop_server.js)
  // =========================================================================
  function lanSend(obj) {
    if (!lanWs || lanWs.readyState !== 1) return false;
    try { lanWs.send(JSON.stringify(obj)); return true; } catch { return false; }
  }

  function connectLan() {
    if (lanWs && (lanWs.readyState === 0 || lanWs.readyState === 1)) return;
    if (lanReconnectTimer) { clearTimeout(lanReconnectTimer); lanReconnectTimer = null; }
    // Only attempt local LAN WS when running on localhost or a private LAN IP (avoids WS errors on Vercel/GitHub Pages)
    const h = location.hostname || '';
    const isLocalHost = h === '127.0.0.1' || h === 'localhost' || /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
    if (!location.host || !isLocalHost) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    try {
      lanWs = new WebSocket(`${proto}//${location.host}/ws`);
    } catch { return; }

    lanWs.addEventListener('open', () => {
      lanConnected = true;
      lanSend({ type: 'profile', name: nickname, skin: getMySkinId() });
      lanSend({ type: 'list_rooms' });
      lanSend({ type: 'lan_ping', t: performance.now() });
      refreshUiIfOpen();
    });

    lanWs.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === 'lan_pong') {
        lanPingMs = Math.max(1, Math.round(performance.now() - msg.t));
        updateNetHud();
        return;
      }
      if (msg.type === 'welcome') {
        lanId = msg.id;
        serverLanUrl = `http://${msg.ip}:${msg.port}`;
        lanRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        if (activeTransport === 'lan') myId = lanId;
        refreshUiIfOpen();
        return;
      }
      if (msg.type === 'rooms') {
        lanRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        refreshRoomListUi();
        return;
      }
      if (activeTransport === 'lan' || msg.type === 'room_joined') {
        if (msg.type === 'room_joined') {
          activeTransport = 'lan';
          myId = lanId;
        }
        handleGameTransportMsg(msg);
      }
    });

    lanWs.addEventListener('close', () => {
      lanConnected = false;
      lanWs = null;
      lanPingMs = null;
      refreshUiIfOpen();
      lanReconnectTimer = setTimeout(() => { lanReconnectTimer = null; connectLan(); }, 4000);
    });

    lanWs.addEventListener('error', () => { lanConnected = false; });
  }

  // =========================================================================
  // TRANSPORT 2: SUPABASE REALTIME CLOUD (sa-east-1 SÃO PAULO)
  // =========================================================================
  function sbSend(topic, event, payload) {
    if (!sbWs || sbWs.readyState !== 1) return false;
    try {
      sbWs.send(JSON.stringify({ topic, event, payload, ref: String(++sbRef) }));
      return true;
    } catch { return false; }
  }

  function sbJoinChannel(topic, selfEcho = false) {
    return sbSend(topic, 'phx_join', {
      config: {
        broadcast: { self: selfEcho, ack: false },
        presence: { key: myUid }
      }
    });
  }

  function sbLeaveChannel(topic) {
    if (!topic) return;
    sbSend(topic, 'phx_leave', {});
  }

  function trackSbLobbyRoom() {
    if (!sbConnected || !sbLobbyJoined) return;
    if (currentRoom && activeTransport === 'supabase' && currentRoom.hostId === myUid) {
      const ad = {
        type: 'lobby_ad',
        code: currentRoom.code,
        hostId: myUid,
        hostName: nickname,
        count: currentRoom.players.length,
        max: MAX_PLAYERS,
        started: !!currentRoom.started,
        floor: currentRoom.floor || 1,
        seed: currentRoom.seed
      };
      sbLobbyRooms.set(ad.code, { ...ad, ts: performance.now() });
      sbSend('realtime:hc_lobby_v1', 'broadcast', {
        type: 'broadcast',
        event: 'lobby',
        payload: ad
      });
    }
  }

  function closeSbLobbyRoom(code) {
    if (!code) return;
    sbLobbyRooms.delete(code);
    if (sbConnected && sbLobbyJoined) {
      sbSend('realtime:hc_lobby_v1', 'broadcast', {
        type: 'broadcast',
        event: 'lobby',
        payload: { type: 'lobby_close', code }
      });
    }
  }

  function buildMyRosterPayload(type = 'roster_pong') {
    return {
      type,
      from: myUid,
      id: myUid,
      name: nickname,
      skin: getMySkinId(),
      order: myJoinOrder,
      started: !!currentRoom?.started,
      seed: currentRoom?.seed || 0,
      floor: currentRoom?.floor || 1
    };
  }

  function trackSbRoomPresence(evType = 'roster_pong') {
    const me = buildMyRosterPayload(evType);
    sbRoomMembers.set(myUid, { ...me, ts: performance.now() });
    if (sbConnected && sbRoomTopic) {
      sbSend(sbRoomTopic, 'broadcast', {
        type: 'broadcast',
        event: 'hc',
        payload: me
      });
    }
  }

  function rebuildSbRoomFromPresences() {
    if (!sbRoomCode || activeTransport !== 'supabase') return;
    const now = performance.now();
    for (const [uid, m] of sbRoomMembers) {
      if (uid !== myUid && now - m.ts > 16000) sbRoomMembers.delete(uid);
    }
    const members = Array.from(sbRoomMembers.values()).sort((a, b) => {
      const oa = a.order || 9e15, ob = b.order || 9e15;
      if (oa !== ob) return oa - ob;
      return String(a.id).localeCompare(String(b.id));
    });
    if (!members.length) return;

    let host = members[0];
    if (joinedAsGuest && host.id === myUid && now - joinedAt < 9000) {
      const other = members.find((m) => m.id !== myUid);
      if (other) {
        host = other;
      } else {
        const hint = joinedHostHint || (currentRoom?.hostId && currentRoom.hostId !== myUid ? currentRoom.hostId : '__pending_host__');
        host = { id: hint };
      }
    }
    const prevHostId = currentRoom?.hostId;
    const anyStarted = currentRoom?.started || members.some((m) => m.started);
    const seed = currentRoom?.seed || (members.find((m) => m.seed)?.seed) || Math.floor(Math.random() * 1e9);
    const floor = Math.max(currentRoom?.floor || 1, ...members.map((m) => m.floor || 1));

    const prevPlayers = new Map((currentRoom?.players || []).map((p) => [p.id, p]));
    currentRoom = {
      code: sbRoomCode,
      hostId: host.id,
      started: anyStarted,
      seed,
      floor,
      max: MAX_PLAYERS,
      players: members.slice(0, MAX_PLAYERS).map((m) => ({
        id: m.id,
        name: m.name || m.id,
        skin: m.skin || 'rin_classic',
        state: prevPlayers.get(m.id)?.state || null
      }))
    };

    const activeIds = new Set(currentRoom.players.map((pl) => pl.id));
    for (const id of Array.from(peers.keys())) {
      if (!activeIds.has(id)) removePeer(id);
    }
    for (const id of Array.from(rtcPeers.keys())) {
      if (!activeIds.has(id)) closeRtcPeer(id);
    }

    if (host.id === myUid && prevHostId !== host.id) {
      trackSbLobbyRoom();
    }

    if (routePref !== 'supabase') {
      for (const pl of currentRoom.players) {
        if (pl.id !== myUid && !rtcPeers.has(pl.id)) {
          initRtcPeer(pl.id);
        }
      }
    }

    refreshUiIfOpen();
  }

  function connectSupabase() {
    if (sbWs && (sbWs.readyState === 0 || sbWs.readyState === 1)) return;
    if (sbReconnectTimer) { clearTimeout(sbReconnectTimer); sbReconnectTimer = null; }
    try {
      sbWs = new WebSocket(SB_WS_URL);
    } catch { return; }

    sbWs.addEventListener('open', () => {
      sbConnected = true;
      sbLobbyJoined = false;
      sbJoinChannel('realtime:hc_lobby_v1', true);
      if (sbHbTimer) clearInterval(sbHbTimer);
      sbHbTimer = setInterval(() => {
        sbSend('phoenix', 'heartbeat', {});
      }, 25000);
      if (sbRoomTopic) {
        sbJoinChannel(sbRoomTopic, false);
      }
      refreshUiIfOpen();
    });

    sbWs.addEventListener('message', (ev) => {
      let pkt;
      try { pkt = JSON.parse(ev.data); } catch { return; }
      const { topic, event, payload } = pkt;

      if (topic === 'realtime:hc_lobby_v1') {
        if (event === 'phx_reply' && payload?.status === 'ok') {
          sbLobbyJoined = true;
          sbSend('realtime:hc_lobby_v1', 'broadcast', {
            type: 'broadcast', event: 'sb_ping', payload: { from: myUid, t: performance.now() }
          });
          sbSend('realtime:hc_lobby_v1', 'broadcast', {
            type: 'broadcast', event: 'lobby', payload: { type: 'lobby_query', from: myUid }
          });
          trackSbLobbyRoom();
        } else if (event === 'broadcast' && payload?.event === 'sb_ping' && payload?.payload?.from === myUid) {
          sbPingMs = Math.max(1, Math.round(performance.now() - payload.payload.t));
          updateNetHud();
        } else if (event === 'broadcast' && payload?.event === 'lobby') {
          const lm = payload.payload;
          if (!lm) return;
          if (lm.type === 'lobby_query') {
            if (currentRoom && activeTransport === 'supabase' && currentRoom.hostId === myUid) {
              trackSbLobbyRoom();
            }
          } else if (lm.type === 'lobby_ad' && lm.code) {
            sbLobbyRooms.set(lm.code, { ...lm, ts: performance.now() });
            refreshRoomListUi();
          } else if (lm.type === 'lobby_close' && lm.code) {
            sbLobbyRooms.delete(lm.code);
            refreshRoomListUi();
          }
        }
        return;
      }

      if (sbRoomTopic && topic === sbRoomTopic) {
        if (event === 'phx_reply' && payload?.status === 'ok') {
          trackSbRoomPresence('roster_hello');
        } else if (event === 'broadcast' && payload?.event === 'hc') {
          const msg = payload.payload;
          if (!msg || (msg.to && msg.to !== myUid) || msg.from === myUid) return;

          if (msg.type === 'roster_hello' || msg.type === 'roster_pong') {
            // Host enforces 4-player room cap
            if (msg.type === 'roster_hello' && currentRoom?.hostId === myUid && sbRoomMembers.size >= MAX_PLAYERS && !sbRoomMembers.has(msg.id)) {
              sbSend(sbRoomTopic, 'broadcast', {
                type: 'broadcast',
                event: 'hc',
                payload: { type: 'roster_reject', from: myUid, to: msg.id, code: 'FULL', message: 'Sala cheia (4/4).' }
              });
              return;
            }
            sbRoomMembers.set(msg.id, { ...msg, ts: performance.now() });
            rebuildSbRoomFromPresences();
            if (msg.type === 'roster_hello') {
              // Reply directly with our own roster info + start state if match already active!
              sbSend(sbRoomTopic, 'broadcast', {
                type: 'broadcast',
                event: 'hc',
                payload: { ...buildMyRosterPayload('roster_pong'), to: msg.id }
              });
              if (currentRoom?.hostId === myUid) {
                trackSbLobbyRoom();
                if (currentRoom.started) {
                  sbSend(sbRoomTopic, 'broadcast', {
                    type: 'broadcast',
                    event: 'hc',
                    payload: { type: 'start', from: myUid, to: msg.id, seed: currentRoom.seed, floor: currentRoom.floor, room: currentRoom }
                  });
                }
              }
            }
          } else if (msg.type === 'roster_bye') {
            sbRoomMembers.delete(msg.id);
            removePeer(msg.id);
            rebuildSbRoomFromPresences();
            if (currentRoom?.hostId === myUid) trackSbLobbyRoom();
          } else if (msg.type === 'roster_reject') {
            leaveRoom(true);
            statusError = msg.message || (isPt() ? 'Sala cheia (4/4).' : 'Room full (4/4).');
            refreshUiIfOpen();
          } else if (msg.type === 'rtc_sig') {
            handleRtcSignal(msg.from, msg.sig);
          } else {
            handleGameTransportMsg(msg);
          }
        }
      }
    });

    sbWs.addEventListener('close', () => {
      sbConnected = false;
      sbLobbyJoined = false;
      sbWs = null;
      sbPingMs = null;
      if (sbHbTimer) { clearInterval(sbHbTimer); sbHbTimer = null; }
      refreshUiIfOpen();
      sbReconnectTimer = setTimeout(() => { sbReconnectTimer = null; connectSupabase(); }, 3000);
    });

    sbWs.addEventListener('error', () => { sbConnected = false; });
  }

  // =========================================================================
  // TRANSPORT 3: WEBRTC P2P DIRECT DATACHANNELS (ULTRA-LOW PING)
  // =========================================================================
  function initRtcPeer(peerId) {
    if (typeof RTCPeerConnection === 'undefined' || rtcPeers.has(peerId)) return;
    // Deterministic polite/initiator split by UID comparison (prevents WebRTC glare!)
    const initiator = String(myUid) < String(peerId);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const entry = { pc, fastDc: null, relDc: null, pingMs: null, polite: !initiator };
    rtcPeers.set(peerId, entry);

    const setupDc = (dc, isFast) => {
      dc.onopen = () => {
        if (isFast) dc.send(JSON.stringify({ type: 'p2p_ping', t: performance.now() }));
        updateNetHud();
        refreshUiIfOpen();
      };
      dc.onclose = () => updateNetHud();
      dc.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (msg.type === 'p2p_ping') {
          try { if (dc.readyState === 'open') dc.send(JSON.stringify({ type: 'p2p_pong', t: msg.t })); } catch {}
          return;
        }
        if (msg.type === 'p2p_pong') {
          entry.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
          updateNetHud();
          return;
        }
        handleGameTransportMsg(msg);
      };
    };

    if (initiator) {
      // Unordered + 0 retransmits for zero head-of-line delay on movement & bullets!
      entry.fastDc = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 });
      entry.relDc = pc.createDataChannel('rel', { ordered: true });
      setupDc(entry.fastDc, true);
      setupDc(entry.relDc, false);
    } else {
      pc.ondatachannel = (ev) => {
        if (ev.channel.label === 'fast') {
          entry.fastDc = ev.channel;
          setupDc(ev.channel, true);
        } else {
          entry.relDc = ev.channel;
          setupDc(ev.channel, false);
        }
      };
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && sbRoomTopic) {
        sbSend(sbRoomTopic, 'broadcast', {
          type: 'broadcast',
          event: 'hc',
          payload: { type: 'rtc_sig', from: myUid, to: peerId, sig: { candidate: ev.candidate } }
        });
      }
    };

    if (initiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          if (sbRoomTopic) {
            sbSend(sbRoomTopic, 'broadcast', {
              type: 'broadcast',
              event: 'hc',
              payload: { type: 'rtc_sig', from: myUid, to: peerId, sig: { sdp: pc.localDescription } }
            });
          }
        })
        .catch(() => {});
    }
  }

  function handleRtcSignal(fromId, sig) {
    if (!sig || routePref === 'supabase') return;
    if (!rtcPeers.has(fromId)) initRtcPeer(fromId);
    const entry = rtcPeers.get(fromId);
    if (!entry) return;
    const pc = entry.pc;

    if (sig.sdp) {
      const desc = new RTCSessionDescription(sig.sdp);
      pc.setRemoteDescription(desc)
        .then(async () => {
          if (desc.type === 'offer') {
            const ans = await pc.createAnswer();
            await pc.setLocalDescription(ans);
            if (sbRoomTopic) {
              sbSend(sbRoomTopic, 'broadcast', {
                type: 'broadcast',
                event: 'hc',
                payload: { type: 'rtc_sig', from: myUid, to: fromId, sig: { sdp: pc.localDescription } }
              });
            }
          }
        })
        .catch(() => {});
    } else if (sig.candidate) {
      pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => {});
    }
  }

  function closeRtcPeer(peerId) {
    const entry = rtcPeers.get(peerId);
    if (!entry) return;
    try { entry.fastDc?.close(); } catch {}
    try { entry.relDc?.close(); } catch {}
    try { entry.pc?.close(); } catch {}
    rtcPeers.delete(peerId);
  }

  function closeAllRtc() {
    for (const id of Array.from(rtcPeers.keys())) closeRtcPeer(id);
  }

  // =========================================================================
  // UNIFIED SMART-ROUTE SENDER (P2P DIRECT -> SUPABASE SA-EAST-1 -> LAN)
  // =========================================================================
  function sendGameMsg(msg) {
    if (activeTransport === 'lan') {
      return lanSend(msg);
    }

    if (!sbRoomTopic) return false;
    const out = { ...msg, from: myUid };
    const isFast = FAST_TYPES.has(msg.type);

    // Map legacy server message types to peer-facing types when sending directly!
    if (out.type === 'state') out.type = 'peer_state';
    else if (out.type === 'fire') out.type = 'peer_fire';
    else if (out.type === 'hit_foe') out.type = 'peer_hit_foe';
    else if (out.type === 'skill') out.type = 'peer_skill';
    else if (out.type === 'banner') out.type = 'peer_banner';
    else if (out.type === 'floor') out.type = 'peer_floor';
    else if (out.type === 'won') out.type = 'peer_won';

    if (out.type === 'peer_state') {
      out.id = myUid;
      out.name = nickname;
      out.s = {
        x: msg.x, z: msg.z, yaw: msg.yaw, vx: msg.vx, vz: msg.vz,
        hp: msg.hp, maxHp: msg.maxHp, gun: msg.gun, skin: msg.skin,
        roll: msg.roll, ry: msg.ry ?? null, alive: msg.alive, floor: msg.floor,
        paused: !!msg.paused,
        ping: getBestRouteInfo().ping
      };
    } else {
      out.id = myUid;
      if (out.type === 'claim_pickup' || out.type === 'swap_pickup') out.from = myUid;
    }

    // Targeted message (e.g., hit_foe / claim_pickup / swap_pickup to Host only)
    const targetPeer = (msg.type === 'hit_foe' || msg.type === 'claim_pickup' || msg.type === 'swap_pickup') ? currentRoom?.hostId : null;
    if (targetPeer && targetPeer !== myUid) {
      const rtc = rtcPeers.get(targetPeer);
      const dc = isFast ? rtc?.fastDc : rtc?.relDc;
      if (routePref !== 'supabase' && dc && dc.readyState === 'open') {
        try {
          dc.send(JSON.stringify(out));
          return true;
        } catch {}
      }
      out.to = targetPeer;
      return sbSend(sbRoomTopic, 'broadcast', { type: 'broadcast', event: 'hc', payload: out });
    }

    // Broadcast to room: send via WebRTC P2P to all open peers, and Supabase fallback ONLY if needed!
    const roomPlayers = currentRoom?.players || [];
    let needCloud = false;
    const json = JSON.stringify(out);
    for (const pl of roomPlayers) {
      if (pl.id === myUid) continue;
      const rtc = rtcPeers.get(pl.id);
      const dc = isFast ? rtc?.fastDc : rtc?.relDc;
      if (routePref !== 'supabase' && dc && dc.readyState === 'open') {
        try { dc.send(json); } catch { needCloud = true; }
      } else {
        needCloud = true;
      }
    }

    if (needCloud || roomPlayers.length <= 1) {
      return sbSend(sbRoomTopic, 'broadcast', { type: 'broadcast', event: 'hc', payload: out });
    }
    return true;
  }

  // =========================================================================
  // MESSAGE HANDLER (UNIFIED FOR ALL 3 ROUTES)
  // =========================================================================
  function upsertPeer(id, name, s) {
    if (id === myId) return;
    let p = peers.get(id);
    if (!p) {
      p = {
        id,
        name: name || `OPERATIVO-${String(id).slice(-4)}`,
        tx: s.x, tz: s.z, tyaw: s.yaw,
        x: s.x, z: s.z, yaw: s.yaw,
        vx: s.vx || 0, vz: s.vz || 0,
        hp: s.hp ?? 100, maxHp: s.maxHp ?? 100,
        gun: s.gun || 'hornet',
        skin: s.skin || 'rin_classic',
        roll: s.roll ?? -1,
        rollYaw: typeof s.ry === 'number' ? s.ry : null,
        _rollActive: (s.roll ?? -1) >= 0,
        _dustPending: (s.roll ?? -1) >= 0,
        alive: s.alive !== false,
        paused: !!s.paused,
        floor: s.floor || 1,
        ping: typeof s.ping === 'number' ? s.ping : null,
        runPh: 0,
        runK: 0,
        hipYaw: 0,
        mvx: 0,
        mvz: 1,
        backRun: false,
        kickK: 0,
        pktAge: 0,
        lastSeen: performance.now()
      };
      peers.set(id, p);
    } else {
      if (name) p.name = name;
      if (p.floor !== s.floor || Math.hypot(s.x - p.x, s.z - p.z) > 8) {
        p.x = s.x; p.z = s.z; p.yaw = s.yaw;
      }
      p.tx = s.x; p.tz = s.z; p.tyaw = s.yaw;
      p.vx = s.vx || 0; p.vz = s.vz || 0;
      p.hp = s.hp ?? p.hp;
      p.maxHp = s.maxHp ?? p.maxHp;
      p.gun = s.gun || p.gun;
      p.skin = s.skin || p.skin;
      const inRoll = typeof s.roll === 'number' ? s.roll : -1;
      if (inRoll >= 0) {
        if (p.roll < 0 || inRoll + 0.35 < p.roll) {
          p.roll = inRoll;
          p._dustPending = true;
        } else {
          p.roll = Math.max(p.roll, inRoll);
        }
        p._rollActive = true;
        if (typeof s.ry === 'number') p.rollYaw = s.ry;
        else if (Math.hypot(p.vx, p.vz) > 0.5) p.rollYaw = Math.atan2(-p.vx, -p.vz);
      } else {
        p._rollActive = false;
        if (p.roll < 0 || p.roll >= 0.85) p.roll = -1;
      }
      p.alive = (performance.now() - (p._revivedAt || 0) < 1200) ? true : (s.alive !== false);
      p.paused = !!s.paused;
      p.floor = s.floor || p.floor;
      if (typeof s.ping === 'number') p.ping = s.ping;
      p.pktAge = 0;
      p.lastSeen = performance.now();
    }
  }

  function handleGameTransportMsg(msg) {
    switch (msg.type) {
      case 'room_joined':
      case 'room_update':
        currentRoom = msg.room;
        statusError = '';
        if (currentRoom && Array.isArray(currentRoom.players)) {
          const activeIds = new Set(currentRoom.players.map((pl) => pl.id));
          for (const id of Array.from(peers.keys())) {
            if (!activeIds.has(id)) removePeer(id);
          }
          for (const pl of currentRoom.players) {
            if (pl.id !== myId && pl.state) upsertPeer(pl.id, pl.name, pl.state);
          }
        }
        refreshUiIfOpen();
        break;

      case 'left_room':
        currentRoom = null;
        inCoopMatch = false;
        clearPeers();
        refreshUiIfOpen();
        break;

      case 'peer_left':
        removePeer(msg.id);
        break;

      case 'error':
        statusError = msg.message || (isPt() ? 'Erro na sala.' : 'Room error.');
        lastSoundCb?.('ui_tap');
        refreshUiIfOpen();
        break;

      case 'start': {
        const roomCode = currentRoom?.code || msg.room?.code || sbRoomCode || '';
        const matchKey = `${roomCode}:${msg.seed}`;
        const alreadyStarted = !msg.restart && inCoopMatch && startedMatchKey === matchKey;
        const msgFloor = msg.floor || 1;
        if (msg.room && !alreadyStarted) currentRoom = msg.room;
        if (currentRoom) {
          currentRoom.started = true;
          currentRoom.seed = msg.seed;
          currentRoom.floor = msg.restart ? msgFloor : Math.max(currentRoom.floor || 1, msgFloor);
        }
        inCoopMatch = true;
        statusError = '';
        if (alreadyStarted) {
          if (currentRoom && Array.isArray(currentRoom.players)) {
            for (const pl of currentRoom.players) {
              if (pl.id !== myId && pl.state) upsertPeer(pl.id, pl.name, pl.state);
            }
          }
          if (msgFloor > (lastLvRef?.depth || 1)) onFloorSyncCb?.(msgFloor);
          break;
        }
        startedMatchKey = matchKey;
        autoSyncFloor = 0;
        if (currentRoom?.hostId && currentRoom.hostId !== myUid) pendingSquadWarp = true;
        respawnTimer = 0;
        pendingEvents.length = 0;
        grantedPids.clear();
        playerScoreboard.clear();
        activeAttackerId = null;
        setTabVisible(false);
        if (activeTransport === 'supabase' && currentRoom?.hostId === myUid) {
          trackSbRoomPresence();
          trackSbLobbyRoom();
        }
        if (currentRoom && Array.isArray(currentRoom.players)) {
          for (const pl of currentRoom.players) {
            if (pl.id !== myId && pl.state) upsertPeer(pl.id, pl.name, pl.state);
          }
        }
        onStartMatchCb?.(msg.seed, msgFloor);
        break;
      }

      case 'peer_state':
        if (msg.id) {
          const rm = sbRoomMembers.get(msg.id);
          if (rm) rm.ts = performance.now();
        }
        if (msg.s) upsertPeer(msg.id, msg.name, msg.s);
        break;

      case 'world_snap':
      case 'foe_bullet':
      case 'foe_bullets':
      case 'claim_pickup':
      case 'pickup_granted':
      case 'swap_pickup':
      case 'pickup_swapped':
      case 'prop_break':
      case 'peer_banner':
      case 'peer_fire':
      case 'peer_hit_foe':
      case 'peer_skill':
      case 'revive_peer':
        if (inCoopMatch) {
          if (msg.type === 'world_snap') {
            for (let i = pendingEvents.length - 1; i >= 0; i--) {
              if (pendingEvents[i].type === 'world_snap') pendingEvents.splice(i, 1);
            }
          }
          if (pendingEvents.length < 180) pendingEvents.push(msg);
        }
        break;

      case 'implant_start':
        if (inCoopMatch && msg.floor && isGuest() && (lastLvRef?.depth || 1) < msg.floor) {
          onImplantSyncCb?.(msg.floor);
        }
        break;

      case 'implant_ready':
        if (inCoopMatch && msg.floor && msg.id) {
          let set = implantReadyByFloor.get(msg.floor);
          if (!set) { set = new Set(); implantReadyByFloor.set(msg.floor, set); }
          set.add(msg.id);
          if (waitingImplantFloor === msg.floor) {
            updateImplantWaitUi(msg.floor);
            tryCompleteImplantBarrier(msg.floor);
          }
        }
        break;

      case 'peer_floor':
        if (inCoopMatch && msg.floor) {
          if (waitingImplantFloor > 0 && msg.floor >= waitingImplantFloor && waitingImplantCb) {
            const cb = waitingImplantCb;
            clearImplantBarrier();
            cb();
          } else {
            onFloorSyncCb?.(msg.floor);
          }
        }
        break;

      case 'peer_won':
        if (inCoopMatch && isGuest()) {
          onWonSyncCb?.(msg);
        }
        break;
    }
  }

  // =========================================================================
  // ROOM ACTIONS (CREATE / JOIN / LEAVE / START)
  // =========================================================================
  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function createRoom() {
    leaveRoom(true);
    statusError = '';
    if (routePref === 'lan' || (!sbConnected && lanConnected)) {
      if (!lanConnected) {
        statusError = isPt() ? 'Servidor LAN offline.' : 'LAN server offline.';
        refreshUiIfOpen();
        return;
      }
      activeTransport = 'lan';
      myId = lanId;
      lanSend({ type: 'create_room', name: nickname, skin: getMySkinId() });
      return;
    }

    if (!sbConnected) {
      statusError = isPt() ? 'Conectando à nuvem São Paulo... tente em 1s.' : 'Connecting to São Paulo cloud... retry in 1s.';
      connectSupabase();
      refreshUiIfOpen();
      return;
    }

    activeTransport = 'supabase';
    myId = myUid;
    myJoinOrder = 1; // Creator gets lowest order -> guaranteed Host
    startedMatchKey = null;
    joinedAsGuest = false;
    joinedHostHint = null;
    joinedAt = 0;
    pendingSquadWarp = false;
    sbRoomCode = genCode();
    sbRoomTopic = `realtime:hc_room_${sbRoomCode}`;
    sbRoomMembers.clear();
    sbRoomMembers.set(myUid, { ...buildMyRosterPayload('roster_pong'), ts: performance.now() });
    currentRoom = {
      code: sbRoomCode,
      hostId: myUid,
      started: false,
      seed: Math.floor(Math.random() * 1e9),
      floor: 1,
      max: MAX_PLAYERS,
      players: [{ id: myUid, name: nickname, skin: getMySkinId(), state: null }]
    };
    sbJoinChannel(sbRoomTopic, false);
    trackSbLobbyRoom();
    refreshUiIfOpen();
  }

  function joinRoom(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      statusError = isPt() ? 'Digite o código da sala.' : 'Enter the room code.';
      refreshUiIfOpen();
      return;
    }

    leaveRoom(true);
    statusError = '';

    const isLanOnly = routePref === 'lan' || (!sbConnected && lanConnected);
    const lanMatch = lanRooms.some((r) => r.code === code);
    if (isLanOnly || (lanMatch && !sbLobbyRooms.has(code))) {
      if (!lanConnected) {
        statusError = isPt() ? 'Servidor LAN offline.' : 'LAN server offline.';
        refreshUiIfOpen();
        return;
      }
      activeTransport = 'lan';
      myId = lanId;
      lanSend({ type: 'join_room', code, name: nickname, skin: getMySkinId() });
      return;
    }

    if (!sbConnected) {
      statusError = isPt() ? 'Sem conexão com Supabase.' : 'Not connected to Supabase.';
      refreshUiIfOpen();
      return;
    }

    const meta = sbLobbyRooms.get(code);
    if (meta && meta.count >= (meta.max || MAX_PLAYERS)) {
      statusError = isPt() ? 'Sala cheia (4/4).' : 'Room full (4/4).';
      refreshUiIfOpen();
      return;
    }

    activeTransport = 'supabase';
    myId = myUid;
    myJoinOrder = Date.now();
    sbRoomCode = code;
    sbRoomTopic = `realtime:hc_room_${code}`;
    sbRoomMembers.clear();
    joinedAsGuest = true;
    joinedHostHint = meta?.hostId || null;
    joinedAt = performance.now();
    startedMatchKey = null;
    pendingSquadWarp = false;
    sbRoomMembers.set(myUid, { ...buildMyRosterPayload('roster_pong'), ts: performance.now() });
    currentRoom = {
      code,
      hostId: meta?.hostId || '__pending_host__',
      started: !!meta?.started,
      seed: meta?.seed || 0,
      floor: meta?.floor || 1,
      max: MAX_PLAYERS,
      players: [{ id: myUid, name: nickname, skin: getMySkinId(), state: null }]
    };
    sbJoinChannel(sbRoomTopic, false);
    refreshUiIfOpen();

    if (meta?.started && meta?.seed) {
      startedMatchKey = `${code}:${meta.seed}`;
      inCoopMatch = true;
      pendingSquadWarp = true;
      onStartMatchCb?.(meta.seed, meta.floor || 1);
    }
  }

  function leaveRoom(silent = false) {
    closeAllRtc();
    const prevCode = sbRoomCode;
    const wasHost = currentRoom?.hostId === myUid;
    if (activeTransport === 'lan') {
      lanSend({ type: 'leave_room' });
    }
    if (sbRoomTopic) {
      sbSend(sbRoomTopic, 'broadcast', {
        type: 'broadcast', event: 'hc', payload: { type: 'roster_bye', from: myUid, id: myUid }
      });
      sbLeaveChannel(sbRoomTopic);
      sbRoomTopic = null;
      sbRoomCode = null;
      sbRoomMembers.clear();
    }
    currentRoom = null;
    inCoopMatch = false;
    clearPeers();
    if (wasHost && prevCode) closeSbLobbyRoom(prevCode);
    if (!silent) refreshUiIfOpen();
  }

  function startMission() {
    if (!currentRoom) return;
    if (activeTransport === 'lan') {
      lanSend({ type: 'start_game' });
      return;
    }
    if (currentRoom.hostId !== myUid) return;
    const seed = Math.floor(Math.random() * 1e9);
    const floor = 1;
    currentRoom.seed = seed;
    currentRoom.floor = floor;
    currentRoom.started = true;
    trackSbRoomPresence();
    trackSbLobbyRoom();
    const pkt = { type: 'start', seed, floor, room: currentRoom };
    sendGameMsg(pkt);
    handleGameTransportMsg(pkt);
  }

  // =========================================================================
  // GAMEPLAY HOOKS & AUTHORITATIVE SYNC
  // =========================================================================
  function removePeer(id) {
    peers.delete(id);
    closeRtcPeer(id);
    const el = plateEls.get(id);
    if (el) { el.remove(); plateEls.delete(id); }
    if (waitingImplantFloor > 0) {
      updateImplantWaitUi(waitingImplantFloor);
      tryCompleteImplantBarrier(waitingImplantFloor);
    }
  }

  function clearPeers() {
    peers.clear();
    pendingEvents.length = 0;
    playerScoreboard.clear();
    implantReadyByFloor.clear();
    clearImplantBarrier();
    activeAttackerId = null;
    guestLockInfo = null;
    guestBlitzLeft = -1;
    clearNameplates();
  }

  let squadPanelEl = null;
  let lastSquadSig = '';
  let reviveTagEl = null;
  let lastReviveSig = '';
  const edgeEls = new Map();
  const REVIVE_RANGE = 3.6;
  const AUTO_RESPAWN_SEC = 18;

  function getReviveKey() {
    const code = window.__HC_KEYS?.get?.()?.revive || 'KeyG';
    const label = window.__HC_KEYS?.label?.(code) || 'G';
    return { code, label };
  }

  function clearNameplates() {
    for (const el of plateEls.values()) el.remove();
    plateEls.clear();
    for (const el of edgeEls.values()) el.remove();
    edgeEls.clear();
    if (netHudEl) { netHudEl.remove(); netHudEl = null; }
    if (squadPanelEl) { squadPanelEl.remove(); squadPanelEl = null; lastSquadSig = ''; }
    if (reviveTagEl) { reviveTagEl.remove(); reviveTagEl = null; lastReviveSig = ''; }
    document.body?.classList?.remove('coop-on');
    setTabVisible(false);
    if (tabEl) { tabEl.remove(); tabEl = null; }
  }

  function ensurePlatesRoot() {
    if (platesRoot && document.body.contains(platesRoot)) return platesRoot;
    platesRoot = document.createElement('div');
    platesRoot.id = 'coop-plates';
    document.body.appendChild(platesRoot);
    return platesRoot;
  }

  function updateNetHud() {
    const badge = getBestRouteInfo();
    // Update Lobby ping badge & São Paulo route button if open
    const lobbyNet = document.querySelector('#coop.on .coop-ping-pill');
    if (lobbyNet) {
      const pTxt = badge.ping !== null ? `${badge.ping} ms` : '—';
      lobbyNet.textContent = `${badge.label} · ${pTxt}`;
      lobbyNet.className = 'coop-ping-pill ' + (badge.ping === null ? '' : badge.ping < 45 ? 'good' : badge.ping < 100 ? 'mid' : 'bad');
    }
    const routeBtn = document.querySelector('#coop.on .coop-r-btn[data-route]');
    if (routeBtn) {
      routeBtn.textContent = `● SÃO PAULO · ${sbPingMs !== null ? sbPingMs + ' ms' : '...'}`;
    }
    // Update in-game HUD ping pill during Co-op match
    if (!inCoopMatch) {
      document.body?.classList?.remove('coop-on');
      if (netHudEl) { netHudEl.remove(); netHudEl = null; }
      return;
    }
    document.body?.classList?.add('coop-on');
    const root = ensurePlatesRoot();
    if (!netHudEl) {
      netHudEl = document.createElement('div');
      netHudEl.id = 'coop-net-hud';
      root.appendChild(netHudEl);
    }
    const ms = badge.ping !== null ? `${badge.ping} ms` : '...';
    const cls = badge.ping === null ? '' : badge.ping < 45 ? 'good' : badge.ping < 100 ? 'mid' : 'bad';
    netHudEl.className = `coop-net-hud ${cls}`;
    netHudEl.innerHTML = `<i></i><span>${badge.label} · ${ms} · [TAB]</span>`;
    if (tabOpen) renderTabScoreboard();
  }

  function refreshUiIfOpen() {
    const el = document.querySelector('#coop.on');
    if (el) renderCoop(el, lastSoundCb);
  }

  function refreshRoomListUi() {
    const coopOn = document.querySelector('#coop.on');
    if (!coopOn || currentRoom) return;
    if (document.activeElement?.tagName === 'INPUT') {
      updateRoomsListOnly(coopOn);
    } else {
      renderCoop(coopOn, lastSoundCb);
    }
  }

  let WeaponPkToGun = { wKestrel: 'kestrel', wBreaker: 'breaker', wLance: 'lance', wViper: 'viper', wMagnum: 'magnum', wPulsar: 'pulsar', wHavoc: 'havoc' };
  let WeaponGunToPk = { kestrel: 'wKestrel', breaker: 'wBreaker', lance: 'wLance', viper: 'wViper', magnum: 'wMagnum', pulsar: 'wPulsar', havoc: 'wHavoc' };
  let MaxMainGuns = 2;

  function setEngineRefs({ Foe, guns, pickupLabels, boostDur, slowBullet, weaponPkToGun, weaponGunToPk, maxMainGuns }) {
    FoeCtor = Foe;
    GunsTable = guns;
    PickupLabels = pickupLabels;
    if (boostDur) BoostDur = boostDur;
    BulletSlowFn = slowBullet;
    if (weaponPkToGun) WeaponPkToGun = weaponPkToGun;
    if (weaponGunToPk) WeaponGunToPk = weaponGunToPk;
    if (maxMainGuns) MaxMainGuns = maxMainGuns;
  }

  function getAllPlayers(lv) {
    if (!lv?.player) return [];
    const arr = [];
    if (lv.player.alive) arr.push(lv.player);
    if (inCoopMatch) {
      const f = lv.depth || 1;
      for (const p of peers.values()) {
        if (p.alive && p.floor === f) arr.push(p);
      }
    }
    return arr.length ? arr : [lv.player];
  }

  function hasLivingTeammate(lv) {
    if (!inCoopMatch || !lv) return false;
    const f = lv.depth || 1;
    for (const p of peers.values()) {
      if (p.alive && p.floor === f) return true;
    }
    return false;
  }

  function onFloorSetup(lv) {
    lastLvRef = lv || null;
    guestLockInfo = null;
    guestBlitzLeft = -1;
    respawnTimer = 0;
    autoSyncFloor = 0;
    nextNetId = 1;
    nextPid = 1;
    grantedPids.clear();
    if (lv?.depth) {
      for (let i = pendingEvents.length - 1; i >= 0; i--) {
        if (pendingEvents[i].floor && pendingEvents[i].floor < lv.depth) pendingEvents.splice(i, 1);
      }
    }
    if (!inCoopMatch || !lv) return;

    if (!lv._coopKillHooked && typeof lv.onKill === 'function') {
      lv._coopKillHooked = true;
      const origOnKill = lv.onKill.bind(lv);
      lv.onKill = (foe, silent = false) => {
        const prevScore = lv.score || 0;
        const res = origOnKill(foe, silent);
        const pts = Math.max(0, Math.round((lv.score || 0) - prevScore));
        if (inCoopMatch && isHost()) {
          const killerId = activeAttackerId || myId;
          if (killerId) {
            const cur = playerScoreboard.get(killerId) || { kills: 0, score: 0 };
            cur.kills += 1;
            cur.score += pts;
            playerScoreboard.set(killerId, cur);
          }
        }
        return res;
      };
    }

    if (isHost()) {
      for (const f of lv.foes) f._netId = nextNetId++;
      for (const pk of lv.pickups) pk._pid = nextPid++;
      syncSquadWeaponPickups(lv);
      worldAccum = WORLD_INTERVAL;
      queuedFoeBullets.length = 0;
      if (currentRoom && activeTransport === 'supabase') {
        currentRoom.floor = lv.depth || 1;
        trackSbLobbyRoom();
      }
    } else if (isGuest()) {
      lv.foes.length = 0;
      lv.pickups.length = 0;
      lv.boss = null;
      lv.courier = null;
      pendingSquadWarp = true;
    }
  }

  const WEAPON_KINDS = new Set(['wKestrel', 'wBreaker', 'wLance', 'wViper', 'wMagnum', 'wPulsar', 'wHavoc']);

  function syncSquadWeaponPickups(lv) {
    if (!inCoopMatch || !isHost() || !lv?.pickups || !lv?.level) return;
    if (!lv._coopBaseWeapons) {
      lv._coopBaseWeapons = lv.pickups
        .filter((pk) => WEAPON_KINDS.has(pk.kind))
        .map((pk) => ({ kind: pk.kind, x: pk.x, z: pk.z, copies: 1 }));
    }
    const targetCount = Math.min(
      MAX_PLAYERS,
      Math.max(currentRoom?.players?.length || 1, peers.size + 1, 1)
    );
    const offsets = [
      [1.05, 0], [-1.05, 0], [0, 1.05], [0, -1.05],
      [1.05, 1.05], [-1.05, 1.05], [1.05, -1.05], [-1.05, -1.05],
      [1.9, 0], [-1.9, 0], [0, 1.9], [0, -1.9]
    ];
    let added = false;
    for (const base of lv._coopBaseWeapons) {
      while (base.copies < targetCount) {
        const useHostAnchor = lv.player && Math.hypot(lv.player.x - base.x, lv.player.z - base.z) > 12;
        const ax = useHostAnchor ? lv.player.x : base.x;
        const az = useHostAnchor ? lv.player.z : base.z;
        let sx = ax, sz = az;
        for (const [ox, oz] of offsets) {
          const cx = ax + ox, cz = az + oz;
          if (!lv.level.free(cx, cz, 0.25)) continue;
          if (lv.pickups.some((p) => !p.taken && Math.hypot(p.x - cx, p.z - cz) < 0.72)) continue;
          sx = cx; sz = cz;
          break;
        }
        lv.pickups.push({
          _pid: nextPid++,
          kind: base.kind,
          x: sx,
          z: sz,
          taken: false,
          t: Math.random() * 6
        });
        lv.fx?.glitch?.(sx, sz, 0.9, [0.5, 1.4, 1.1], 0.5);
        base.copies++;
        added = true;
      }
    }
    if (added) worldAccum = WORLD_INTERVAL;
  }

  function findSafeSpotNear(lv, tx, tz) {
    const level = lv?.level;
    if (!level || typeof level.free !== 'function') return { x: tx, z: tz };
    const doors = lv.plan?.doors || [];
    const nearDoor = (x, z) => doors.some((d) => Math.hypot(x - (d.cx + 0.5) * 3, z - (d.cz + 0.5) * 3) < 2.2);
    const tReg = typeof level.regionAt === 'function' ? level.regionAt(tx, tz) : -1;
    const isOk = (x, z, requireSameReg) => {
      if (!level.free(x, z, 0.45) || nearDoor(x, z)) return false;
      if (requireSameReg && tReg >= 0 && typeof level.regionAt === 'function') {
        return level.regionAt(x, z) === tReg;
      }
      return true;
    };
    const radii = [0.9, 1.5, 2.2, 0.45, 2.9];
    for (const reqReg of [true, false]) {
      if (isOk(tx, tz, reqReg)) return { x: tx, z: tz };
      for (const r of radii) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const cx = tx + Math.cos(a) * r;
          const cz = tz + Math.sin(a) * r;
          if (isOk(cx, cz, reqReg)) return { x: cx, z: cz };
        }
      }
    }
    if (tReg >= 0 && lv.plan?.rooms?.[tReg]?.cells?.length && lv.plan?.w) {
      const rm = lv.plan.rooms[tReg];
      for (const c of rm.cells) {
        const cx = (c % lv.plan.w + 0.5) * 3;
        const cz = (Math.floor(c / lv.plan.w) + 0.5) * 3;
        if (level.free(cx, cz, 0.45) && !nearDoor(cx, cz)) return { x: cx, z: cz };
      }
    }
    return { x: tx, z: tz };
  }

  function trySquadWarp(lv) {
    if (!isGuest() || !pendingSquadWarp || !lv?.player?.alive || lv.mode !== 'play') return;
    const f = lv.depth || 1;
    let target = (currentRoom?.hostId && peers.get(currentRoom.hostId)) || null;
    if (!target || !target.alive || target.floor !== f) {
      target = null;
      for (const p of peers.values()) {
        if (p.alive && p.floor === f) { target = p; break; }
      }
    }
    if (!target) return;
    const dist = Math.hypot(target.x - lv.player.x, target.z - lv.player.z);
    if (dist <= 5.5) {
      pendingSquadWarp = false;
      return;
    }
    const safe = findSafeSpotNear(lv, target.x, target.z);
    lv.player.x = safe.x;
    lv.player.z = safe.z;
    lv.player.vx = 0;
    lv.player.vz = 0;
    lv.player.ghostT = Math.max(lv.player.ghostT || 0, 2.5);
    lv.td?.snap?.();
    lv.fx?.glitch?.(safe.x, safe.z, 1.4, [0.4, 1.4, 1.1], 0.5);
    lv.events?.push?.({
      type: 'banner',
      title: isPt() ? 'ESQUADRÃO SINCRONIZADO' : 'SQUAD SYNCED',
      tone: 'ok',
      sub: isPt() ? 'TELEPORTADO PARA A EQUIPE' : 'WARPED TO TEAMMATES'
    });
    pendingSquadWarp = false;
  }

  function unstickPlayerFromDoors(lv) {
    const p = lv?.player;
    if (!p?.alive || lv.mode !== 'play' || !lv.level?.free || !Array.isArray(lv.plan?.doors)) return;
    for (const d of lv.plan.doors) {
      if (d.open > 0.84) continue;
      const cx = (d.cx + 0.5) * 3;
      const cz = (d.cz + 0.5) * 3;
      const along = d.axis === 'x' ? Math.abs(p.x - cx) : Math.abs(p.z - cz);
      const perp = d.axis === 'x' ? (p.z - cz) : (p.x - cx);
      if (along < 1.55 && Math.abs(perp) < 0.72 && !lv.level.free(p.x, p.z, 0.34)) {
        const signs = perp >= 0 ? [1, -1] : [-1, 1];
        for (const s of signs) {
          for (const dist of [0.88, 1.18]) {
            const nx = d.axis === 'x' ? p.x : cx + s * dist;
            const nz = d.axis === 'x' ? cz + s * dist : p.z;
            if (lv.level.free(nx, nz, 0.35)) {
              p.x = nx;
              p.z = nz;
              p.vx = 0;
              p.vz = 0;
              return;
            }
          }
        }
      }
    }
  }

  function onStartSolo() {
    startedMatchKey = null;
    joinedAsGuest = false;
    joinedHostHint = null;
    joinedAt = 0;
    pendingSquadWarp = false;
    leaveRoom(true);
  }

  function onQuitToTitle() {
    respawnTimer = 0;
    startedMatchKey = null;
    joinedAsGuest = false;
    joinedHostHint = null;
    joinedAt = 0;
    pendingSquadWarp = false;
    leaveRoom(true);
  }

  function clearImplantBarrier() {
    waitingImplantFloor = 0;
    waitingImplantCb = null;
    const w = document.getElementById('hc-implant-wait');
    if (w) w.remove();
    const cards = document.querySelector('#implant .cards');
    if (cards) {
      cards.style.pointerEvents = '';
      cards.style.opacity = '';
    }
  }

  function updateImplantWaitUi(floor) {
    const impEl = document.querySelector('#implant');
    if (!impEl) return;
    const cards = impEl.querySelector('.cards');
    if (cards) {
      cards.style.pointerEvents = 'none';
      cards.style.opacity = '0.45';
    }
    const set = implantReadyByFloor.get(floor) || new Set();
    const expected = [myId, ...peers.keys()];
    const readyCount = expected.filter((id) => set.has(id)).length;
    let waitEl = document.getElementById('hc-implant-wait');
    if (!waitEl) {
      waitEl = document.createElement('div');
      waitEl.id = 'hc-implant-wait';
      waitEl.style.cssText = 'margin-top:16px;padding:10px 18px;border:1px solid rgba(134,255,190,0.45);background:rgba(7,22,19,0.9);color:#86ffbe;font-size:13px;letter-spacing:.12em;text-transform:uppercase;text-align:center;';
      impEl.appendChild(waitEl);
    }
    const pt = isPt();
    waitEl.textContent = pt
      ? `IMPLANTE APLICADO · AGUARDANDO TODOS OS JOGADORES ESCOLHEREM (${readyCount}/${expected.length})...`
      : `IMPLANT APPLIED · WAITING FOR ALL PLAYERS TO CHOOSE (${readyCount}/${expected.length})...`;
  }

  function tryCompleteImplantBarrier(floor) {
    if (waitingImplantFloor !== floor || !waitingImplantCb) return false;
    const set = implantReadyByFloor.get(floor) || new Set();
    const expected = [myId, ...peers.keys()];
    if (!expected.every((id) => set.has(id))) return false;
    const cb = waitingImplantCb;
    clearImplantBarrier();
    if (isHost()) notifyFloor(floor);
    cb();
    return true;
  }

  function startImplantPhase(floor) {
    if (!inCoopMatch || !isHost()) return;
    sendGameMsg({ type: 'implant_start', floor });
  }

  function submitImplantChoice(floor, onAllReady) {
    if (!inCoopMatch) {
      onAllReady?.();
      return;
    }
    let set = implantReadyByFloor.get(floor);
    if (!set) { set = new Set(); implantReadyByFloor.set(floor, set); }
    set.add(myId);
    waitingImplantFloor = floor;
    waitingImplantCb = onAllReady;
    sendGameMsg({ type: 'implant_ready', floor, id: myId });
    if (!tryCompleteImplantBarrier(floor)) {
      updateImplantWaitUi(floor);
    }
  }

  function notifyFloor(floor) {
    if (!inCoopMatch || !currentRoom) return;
    currentRoom.floor = floor;
    if (activeTransport === 'lan') lanSend({ type: 'floor', floor });
    else {
      trackSbRoomPresence();
      if (currentRoom.hostId === myUid) trackSbLobbyRoom();
      sendGameMsg({ type: 'floor', floor });
    }
  }

  function notifyWon(lv) {
    if (!inCoopMatch || !isHost()) return;
    sendGameMsg({ type: 'won', score: Math.round(lv?.score || 0), floors: lv?.stats?.floors || 9 });
  }

  function restartMatch(seed, floor = 1) {
    if (!currentRoom || !isHost()) return;
    currentRoom.seed = seed;
    currentRoom.floor = floor;
    currentRoom.started = true;
    if (activeTransport === 'supabase') {
      trackSbRoomPresence();
      trackSbLobbyRoom();
    }
    const pkt = { type: 'start', seed, floor, restart: true, room: currentRoom };
    sendGameMsg(pkt);
    handleGameTransportMsg(pkt);
  }

  function sendFire(lv, fx, fy, fz, ex, ey, ez, gun, tracer, hitWall, nx, ny, nz) {
    if (!inCoopMatch) return;
    sendGameMsg({
      type: 'fire',
      fx: r2(fx), fy: r2(fy), fz: r2(fz),
      ex: r2(ex), ey: r2(ey), ez: r2(ez),
      gun, tracer, hitWall: !!hitWall,
      nx: r2(nx), ny: r2(ny), nz: r2(nz),
      floor: lv?.depth || 1
    });
  }

  function sendHitFoe(lv, foe, dmg, dx, dz) {
    if (!inCoopMatch || applyingRemoteDamage || !foe || !isGuest()) return;
    window.__HC_DMG?.spawn?.(foe.x, (foe.def?.half || .8) * 1.5, foe.z, dmg, dmg >= 45);
    sendGameMsg({
      type: 'hit_foe',
      nid: foe._netId || 0,
      fx: r2(foe.x), fz: r2(foe.z),
      dmg: Math.round(dmg * 10) / 10,
      dx: r2(dx), dz: r2(dz),
      floor: lv?.depth || 1
    });
  }

  function sendSkill(lv, slot, powerId) {
    if (!inCoopMatch || !lv?.player) return;
    const p = lv.player;
    sendGameMsg({
      type: 'skill',
      slot, powerId,
      x: r2(p.x), z: r2(p.z), yaw: Math.round(p.yaw * 1000) / 1000,
      floor: lv.depth || 1
    });
  }

  function sendFoeBullet(lv, x, y, z, dx, opt) {
    if (!isHost()) return;
    // Queue bullets spawned in the same frame into 1 batched packet so Boss/wave bursts never flood Supabase WS!
    queuedFoeBullets.push([r2(x), r2(y), r2(z), Math.round(dx * 1000) / 1000, opt, lv?.depth || 1]);
  }

  function flushFoeBullets() {
    if (!queuedFoeBullets.length || !isHost()) { queuedFoeBullets.length = 0; return; }
    const fl = queuedFoeBullets[0][5];
    const items = queuedFoeBullets.splice(0, queuedFoeBullets.length).map((b) => [b[0], b[1], b[2], b[3], b[4]]);
    sendGameMsg({ type: 'foe_bullets', floor: fl, items });
  }

  function sendPropBreak(lv, idx, x, y, z, f) {
    if (!inCoopMatch || applyingRemoteBreak) return;
    sendGameMsg({
      type: 'prop_break',
      idx, x: r2(x), y: r2(y), z: r2(z), f: r2(f),
      floor: lv?.depth || 1
    });
  }

  function sendBanner(lv, title, tone, sub) {
    if (!isHost()) return;
    sendGameMsg({ type: 'banner', title, tone, sub, floor: lv?.depth || 1 });
  }

  function canUsePickup(lv, kind) {
    const e = lv.player, h = GunsTable;
    if (!e || !e.alive) return false;
    switch (kind) {
      case 'health': case 'healthBig': return e.hp < e.maxHp;
      case 'armor': case 'armorBig': return e.armor < 100;
      case 'ammoBullets': return h && e.ammo.bullets < h.kestrel.maxAmmo;
      case 'ammoShells': return h && e.ammo.shells < h.breaker.maxAmmo;
      case 'ammoCells': return h && e.ammo.cells < h.lance.maxAmmo;
      case 'wKestrel': case 'wBreaker': case 'wLance':
      case 'wViper': case 'wMagnum': case 'wPulsar': case 'wHavoc': {
        const gid = WeaponPkToGun[kind];
        if (!gid) return false;
        if (e.guns.has(gid)) return !inCoopMatch;
        const mainCount = Array.from(e.guns).filter((x) => x !== 'hornet').length;
        return mainCount < MaxMainGuns;
      }
      default: return true;
    }
  }

  function applyPickupToLocal(lv, pk) {
    const e = lv?.player, h = GunsTable;
    if (!e || !e.alive) return false;
    const t = 1 + 0.5 * e.imp('scav');
    let r = false, snd = 'pick_ammo', txt = (PickupLabels && PickupLabels[pk.kind]) || pk.kind;
    const addAmmo = (k, amt, max) =>
      e.ammo[k] >= max ? false : ((e.ammo[k] = Math.min(max, e.ammo[k] + Math.round(amt * t))), true);

    switch (pk.kind) {
      case 'health': r = e.heal(15 * t) > 0; snd = 'pick_health'; txt = `+${Math.round(15 * t)} ` + txt; break;
      case 'healthBig': r = e.heal(40 * t) > 0; snd = 'pick_health'; txt = `+${Math.round(40 * t)} ` + txt; break;
      case 'armor': if (e.armor < 100) { e.armor = Math.min(100, e.armor + 20); r = true; } snd = 'pick_armor'; break;
      case 'armorBig': if (e.armor < 100) { e.armor = Math.min(100, e.armor + 60); r = true; } snd = 'pick_armor'; break;
      case 'ammoBullets': r = h && addAmmo('bullets', 40, h.kestrel.maxAmmo); break;
      case 'ammoShells': r = h && addAmmo('shells', 8, h.breaker.maxAmmo); break;
      case 'ammoCells': r = h && addAmmo('cells', 6, h.lance.maxAmmo); break;
      case 'pRapid': case 'pSpread': case 'pVolt': case 'pBlaze':
        lv.boost = pk.kind; lv.boostT = BoostDur; r = true; snd = 'pick_power';
        lv.events.push({ type: 'banner', title: txt, tone: 'ok', sub: `${BoostDur} S` });
        break;
      case 'keycard':
        lv.keycard = true; r = true; snd = 'pick_power';
        lv.events.push({ type: 'banner', title: 'LIFT KEYCARD', tone: 'ok' });
        if (isHost()) lv.tryLift();
        break;
      case 'cache': {
        const imp = lv.implantChoices(1)[0];
        if (!imp) break;
        lv.applyImplant(imp.id); r = true; snd = 'implant'; txt = imp.name;
        lv.whiteFlash = 0.1;
        lv.events.push({ type: 'banner', title: imp.name, tone: 'ok', sub: imp.text.toUpperCase() });
        break;
      }
      case 'wKestrel': case 'wBreaker': case 'wLance':
      case 'wViper': case 'wMagnum': case 'wPulsar': case 'wHavoc': {
        const gid = WeaponPkToGun[pk.kind];
        const g = h && gid && h[gid];
        if (!g) break;
        if (e.guns.has(gid)) {
          if (!inCoopMatch) r = addAmmo(g.ammo, g.mag * 2, g.maxAmmo);
        } else {
          const mainCount = Array.from(e.guns).filter((x) => x !== 'hornet').length;
          if (mainCount < MaxMainGuns) {
            e.guns.add(gid); e.mag[gid] = e.magSize(gid);
            e.ammo[g.ammo] = Math.min(g.maxAmmo, e.ammo[g.ammo] + g.mag * 2);
            e.selectGun(gid); r = true;
            lv.events.push({ type: 'banner', title: g.name, tone: 'ok', sub: 'WEAPON ACQUIRED' });
          }
        }
        snd = 'pick_weapon';
        break;
      }
    }
    if (r) {
      lv.sfx(snd);
      lv.pickFlash = 0.18;
      lv.events.push({ type: 'pickup', text: txt });
    }
    return r;
  }

  function notifyHostPickupTaken(lv, pk) {
    if (!isHost() || !pk) return;
    if (!pk._pid) pk._pid = nextPid++;
    grantedPids.add(pk._pid);
    sendGameMsg({ type: 'pickup_granted', pid: pk._pid, by: myId, kind: pk.kind, floor: lv.depth || 1 });
  }

  function notifyHostWeaponSwap(lv, oldPk, droppedPk) {
    if (!isHost() || !oldPk || !droppedPk) return;
    if (!oldPk._pid) oldPk._pid = nextPid++;
    if (!droppedPk._pid) droppedPk._pid = nextPid++;
    grantedPids.add(oldPk._pid);
    sendGameMsg({
      type: 'pickup_swapped',
      oldPid: oldPk._pid,
      newPid: droppedPk._pid,
      pickKind: oldPk.kind,
      dropKind: droppedPk.kind,
      x: r2(droppedPk.x),
      z: r2(droppedPk.z),
      by: myId,
      floor: lv.depth || 1
    });
  }

  function requestWeaponSwap(lv, pk, dropKind) {
    if (!isGuest() || !pk || !pk._pid || !dropKind) return false;
    const now = performance.now();
    if (pk._swapAt && now - pk._swapAt < 450) return false;
    pk._swapAt = now;
    sendGameMsg({
      type: 'swap_pickup',
      pid: pk._pid,
      dropKind,
      floor: lv?.depth || 1
    });
    return true;
  }

  function guestCheckPickups(lv) {
    if (!isGuest() || !lv?.player?.alive) return;
    const e = lv.player, now = performance.now();
    for (const pk of lv.pickups) {
      if (pk.taken || !pk._pid) continue;
      if (Math.abs(pk.x - e.x) > 1 || Math.abs(pk.z - e.z) > 1 || Math.hypot(pk.x - e.x, pk.z - e.z) > 0.95) continue;
      if (pk.kind === 'cache') {
        const reg = lv.level.regionAt(pk.x, pk.z);
        if (reg >= 0 && lv.plan.rooms[reg]?.role === 'vault' && lv.plan.rooms[reg].state !== 'clear') continue;
      }
      if (!canUsePickup(lv, pk.kind)) continue;
      if (pk._claimAt && now - pk._claimAt < 1200) continue;
      pk._claimAt = now;
      sendGameMsg({ type: 'claim_pickup', pid: pk._pid, floor: lv.depth || 1 });
    }
  }

  function sendWorldSnap(lv) {
    if (!lv?.plan?.doors) return;
    const foesArr = [];
    for (const f of lv.foes) {
      if (!f._netId) f._netId = nextNetId++;
      if (!f.alive) continue;
      foesArr.push([
        f._netId, f.kind, r2(f.x), r2(f.y), r2(f.z), r2(f.face),
        Math.ceil(f.hp), Math.ceil(f.maxHp), f.state,
        r2(f.scale || 1), f.elite ? 1 : 0, f.champion ? 1 : 0, f.awake ? 1 : 0, f.room,
        f.courier ? 1 : 0, r2(f.vx || 0), r2(f.vz || 0), f.pattern || '', f.phase || 0, r2(f.t || 0)
      ]);
    }
    const doorsArr = lv.plan.doors.map((d) => [r2(d.open), d.locked ? 1 : 0]);
    const pickupsArr = [];
    for (const pk of lv.pickups) {
      if (!pk._pid) pk._pid = nextPid++;
      if (pk.taken) continue;
      pickupsArr.push([pk._pid, pk.kind, r2(pk.x), r2(pk.z)]);
    }
    const roomsArr = lv.plan.rooms.map((rm) => [rm.state, lv.roomWave[rm.id] || 0]);

    let lock = lv.lockInfo();
    if (!lock) {
      for (const rm of lv.plan.rooms) {
        if (rm.state === 'locked') {
          const left = lv.roomAlive(rm.id);
          lock = { left, wave: (lv.roomWave[rm.id] || 0) + 1, waves: rm.waves.length };
          if (rm.hold) {
            const isGen = rm.role === 'generator';
            lock.hold = {
              label: isGen ? 'POWERING GENERATOR' : 'UPLINK CHARGING',
              k: Math.max(0, Math.min(1, (lv.holdT[rm.id] || 0) / (isGen ? 14 : 20))),
              inside: lv.inHold(rm)
            };
          }
          break;
        }
      }
    }

    const sbObj = {};
    if (myId) {
      const mine = playerScoreboard.get(myId) || { kills: 0, score: 0 };
      sbObj[myId] = [mine.kills, mine.score];
    }
    for (const pl of (currentRoom?.players || [])) {
      const st = playerScoreboard.get(pl.id) || { kills: 0, score: 0 };
      sbObj[pl.id] = [st.kills, st.score];
    }
    for (const [id, st] of playerScoreboard) {
      if (!sbObj[id]) sbObj[id] = [st.kills, st.score];
    }

    sendGameMsg({
      type: 'world_snap',
      floor: lv.depth || 1,
      foes: foesArr,
      doors: doorsArr,
      pickups: pickupsArr,
      rooms: roomsArr,
      lock: lock || null,
      blitz: r2(lv.blitzLeft()),
      score: Math.round(lv.score || 0),
      sb: sbObj,
      obj: lv.objective || '',
      lift: !!lv.liftOnline,
      gens: lv.gens || 0,
      keycard: !!lv.keycard
    });
  }

  function applyWorldSnap(lv, snap) {
    if (!isGuest() || !lv || (snap.floor && snap.floor !== lv.depth)) return;

    const seenNids = new Set();
    const byId = new Map();
    for (const f of lv.foes) if (f._netId) byId.set(f._netId, f);

    for (const row of (snap.foes || [])) {
      const [nid, kind, x, y, z, face, hp, maxHp, state, scale, elite, champion, awake, room, courier, vx, vz, pat, phase, stT] = row;
      seenNids.add(nid);
      let f = byId.get(nid);
      if (!f && FoeCtor && kind && typeof kind === 'string') {
        try {
          f = new FoeCtor(kind, x, z, room, !!elite, lv.depth);
          f._netId = nid; f.champion = !!champion; f.scale = scale;
          f.maxHp = maxHp; f.hp = hp; f.y = y; f.face = face;
          f.state = state; f.awake = !!awake; f.courier = !!courier;
          f.pattern = pat || ''; f.phase = phase || 0; f.t = stT || 0;
          f._tx = x; f._ty = y; f._tz = z; f._tface = face;
          f._tvx = vx || 0; f._tvz = vz || 0; f._snapAge = 0;
          lv.foes.push(f);
          if (courier) lv.courier = f;
          if (kind === 'matriarch') {
            lv.boss = f;
            if (lv.plan?.rooms?.[room]?.kind === 'exit') f._exitBoss = true;
          }
          if (state === 'spawn') lv.fx.glitch?.(x, z, 1.4);
        } catch {
          continue;
        }
      } else if (f) {
        if (hp < f.hp) { f.flash = 1; f.punch = Math.max(f.punch || 0, 0.85); f._hpShowT = Math.max(f._hpShowT || 0, 2.2); }
        const stChanged = f.state !== state || (pat && f.pattern !== pat);
        f.hp = hp; f.maxHp = maxHp; f.state = state; f.awake = !!awake; f.courier = !!courier;
        if (courier) lv.courier = f;
        if (pat !== undefined) f.pattern = pat || '';
        if (phase !== undefined) f.phase = phase || 0;
        if (stChanged && typeof stT === 'number') f.t = stT;
        if (lv.time - (f._predAt || 0) >= 0.25) f._predHp = hp;
        f.scale = scale; f.champion = !!champion; f.alive = true; f.hidden = false;
        if (Math.hypot(x - f.x, z - f.z) > 6) { f.x = x; f.y = y; f.z = z; f.face = face; }
        f._tx = x; f._ty = y; f._tz = z; f._tface = face;
        f._tvx = vx || 0; f._tvz = vz || 0; f._snapAge = 0;
      }
    }

    for (const f of lv.foes) {
      if (f.alive && f._netId && !seenNids.has(f._netId)) {
        f.hp = 0; f.alive = false; f.state = 'dead'; f.deadT = 0;
        if (lv.courier === f) lv.courier = null;
        lv.fx.sparks?.(f.x, f.cy || 1, f.z, 0, 1, 0, 8, 6);
        lv.sfx?.(f.def?.die || 'robot_die', f.x, f.z, 0.7);
      }
    }
    if (lv.courier && !lv.courier.alive) lv.courier = null;

    if (Array.isArray(snap.doors)) {
      let doorChanged = false;
      for (let i = 0; i < lv.plan.doors.length && i < snap.doors.length; i++) {
        const d = lv.plan.doors[i], [open, locked] = snap.doors[i];
        if (d.locked !== !!locked) doorChanged = true;
        d.locked = !!locked;
        d._targetOpen = open;
      }
      if (doorChanged) lv.doorStamp++;
    }

    if (Array.isArray(snap.pickups)) {
      const seenPids = new Set();
      const pkById = new Map();
      for (const pk of lv.pickups) if (pk._pid) pkById.set(pk._pid, pk);
      for (const [pid, kind, x, z] of snap.pickups) {
        seenPids.add(pid);
        let pk = pkById.get(pid);
        if (!pk) {
          pk = { _pid: pid, kind, x, z, taken: false, t: 0 };
          lv.pickups.push(pk);
        } else {
          pk.x = x; pk.z = z; pk.taken = false;
        }
      }
      for (const pk of lv.pickups) {
        if (!pk._pid || !seenPids.has(pk._pid)) pk.taken = true;
      }
    }

    if (Array.isArray(snap.rooms)) {
      for (let i = 0; i < lv.plan.rooms.length && i < snap.rooms.length; i++) {
        lv.plan.rooms[i].state = snap.rooms[i][0];
        lv.roomWave[i] = snap.rooms[i][1];
      }
    }
    lv.score = snap.score ?? lv.score;
    if (snap.sb && typeof snap.sb === 'object') {
      for (const [id, row] of Object.entries(snap.sb)) {
        if (Array.isArray(row)) {
          playerScoreboard.set(id, { kills: Number(row[0]) || 0, score: Number(row[1]) || 0 });
        }
      }
    }
    if (snap.obj) lv.objective = snap.obj;
    lv.liftOnline = !!snap.lift;
    lv.gens = snap.gens ?? lv.gens;
    lv.keycard = !!snap.keycard;
    guestLockInfo = snap.lock || null;
    guestBlitzLeft = snap.blitz ?? -1;
  }

  const FOE_STRIDE_LEN = { warden: 2.1, doll: 2.6, skitter: 2.4, ox: 2.35, bulwark: 1.9, mortar: 1.6, lancer: 2.8, tick: 0.9, auger: 1.4 };

  function applyGuestFrame(lv, dt) {
    if (!isGuest() || !lv) return;
    const kPos = 1 - Math.exp(-16 * dt);
    const kYaw = 1 - Math.exp(-18 * dt);
    for (const f of lv.foes) {
      if (!f.alive) { f.deadT = (f.deadT || 0) + dt; continue; }
      const prevX = f.x, prevZ = f.z;
      if (f._tx !== undefined) {
        f._snapAge = (f._snapAge || 0) + dt;
        if (f._snapAge < 0.16 && ((f._tvx || 0) !== 0 || (f._tvz || 0) !== 0)) {
          f._tx += (f._tvx || 0) * dt;
          f._tz += (f._tvz || 0) * dt;
        }
        f.x += (f._tx - f.x) * kPos;
        f.y += (f._ty - f.y) * kPos;
        f.z += (f._tz - f.z) * kPos;
        let df = f._tface - f.face;
        while (df > Math.PI) df -= Math.PI * 2;
        while (df < -Math.PI) df += Math.PI * 2;
        f.face += df * kYaw;
      }
      const stepD = Math.hypot(f.x - prevX, f.z - prevZ);
      const spd = Math.max(dt > 0 ? stepD / dt : 0, (f._snapAge || 0) < 0.25 ? Math.hypot(f._tvx || 0, f._tvz || 0) : 0);
      f.vx = f._tvx || 0;
      f.vz = f._tvz || 0;
      f.moveSp = (f.moveSp || 0) + (spd - (f.moveSp || 0)) * Math.min(1, dt * 10);
      f.walkPh = ((f.walkPh || 0) + dt * f.moveSp / (FOE_STRIDE_LEN[f.kind] || 2.2)) % 1;
      f.t = (f.t || 0) + dt;
      f.animT = (f.animT || 0) + dt;
      f.flash = Math.max(0, (f.flash || 0) - dt * 5);
      f.punch = Math.max(0, (f.punch || 0) - dt * 7);
    }
    const localP = lv.player;
    const f = lv.depth || 1;
    for (const d of lv.plan.doors) {
      let localNear = false;
      if (!d.locked && lv.mode !== 'lift' && localP) {
        const cx = (d.cx + 0.5) * 3, cz = (d.cz + 0.5) * 3;
        if (Math.hypot(localP.x - cx, localP.z - cz) < 3.0) {
          localNear = true;
        } else {
          for (const pr of peers.values()) {
            if (pr.alive && pr.floor === f && Math.hypot(pr.x - cx, pr.z - cz) < 3.0) {
              localNear = true;
              break;
            }
          }
        }
      }
      if (localNear) {
        d.open = Math.min(1, d.open + dt * 3.4);
      } else if (d._targetOpen !== undefined) {
        d.open += (d._targetOpen - d.open) * Math.min(1, dt * 16);
      }
    }
    guestCheckPickups(lv);
  }

  function isLocalPaused() {
    return !!document.querySelector('#pause.on, #settings.on, #howto.on');
  }

  function hasOpenP2p() {
    if (activeTransport === 'lan') return true;
    for (const rtc of rtcPeers.values()) {
      if (rtc.fastDc && rtc.fastDc.readyState === 'open') return true;
    }
    return false;
  }

  function getNearestDownedPeer(lv, maxDist = REVIVE_RANGE) {
    if (!inCoopMatch || !lv?.player?.alive) return null;
    const lp = lv.player, f = lv.depth || 1;
    let best = null, bestD = maxDist;
    for (const p of peers.values()) {
      if (p.alive || p.floor !== f) continue;
      const d = Math.hypot(p.x - lp.x, p.z - lp.z);
      if (d <= bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function applyLocalRevive(lv, saviorName) {
    if (!lv?.player) return false;
    const p = lv.player;
    const safe = findSafeSpotNear(lv, p.x, p.z);
    p.alive = true;
    p.hp = Math.max(Math.round(p.maxHp * 0.7), p.hp || 0);
    p.x = safe.x;
    p.z = safe.z;
    p.vx = 0;
    p.vz = 0;
    p.hurtT = 0;
    p.ghostT = 2.8;
    respawnTimer = 0;
    lv.td?.snap?.();
    lv.mode = 'play';
    lv.modeT = 0;
    lv.sfx?.('implant', p.x, p.z, 0.95);
    lv.fx.glitch?.(p.x, p.z, 1.8, [0.4, 1.5, 1.0], 0.55);
    lv.fx.sparks?.(p.x, 0.9, p.z, 0, 1, 0, 10, 6.5, 1.2, [0.4, 2.2, 1.3]);
    sendAccum = SEND_INTERVAL;
    lastSentState = null;
    const pt = isPt();
    lv.events?.push?.({
      type: 'banner',
      title: saviorName
        ? (pt ? `REVIVIDO POR ${String(saviorName).toUpperCase()}` : `REVIVED BY ${String(saviorName).toUpperCase()}`)
        : (pt ? 'RENASCIDO' : 'RESPAWNED'),
      tone: 'ok',
      sub: pt ? 'DE VOLTA AO COMBATE' : 'BACK IN ACTION'
    });
    return true;
  }

  function tryReviveNearest(lv = lastLvRef) {
    if (!inCoopMatch || !lv?.player?.alive || isLocalPaused()) return false;
    const target = getNearestDownedPeer(lv, REVIVE_RANGE);
    if (!target) return false;
    const lp = lv.player;
    target._revivedAt = performance.now();
    target.alive = true;
    target.hp = Math.round((target.maxHp || 100) * 0.7);
    lv.sfx?.('implant', target.x, target.z, 0.9);
    lv.fx.glitch?.(target.x, target.z, 1.6, [0.4, 1.5, 1.0], 0.5);
    lv.fx.sparks?.(target.x, 0.9, target.z, 0, 1, 0, 10, 6.5, 1.2, [0.4, 2.2, 1.3]);
    sendGameMsg({
      type: 'revive_peer',
      targetId: target.id,
      by: myId,
      byName: nickname,
      x: r2(lp.x), z: r2(lp.z),
      floor: lv.depth || 1
    });
    const pt = isPt();
    lv.events?.push?.({
      type: 'pickup',
      text: pt ? `REVIVEU ${target.name}!` : `REVIVED ${target.name}!`
    });
    updateReviveTag(lv);
    return true;
  }

  function ensureReviveTagStyles() {
    if (document.getElementById('hc-coop-revive-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-coop-revive-css';
    st.textContent = `
      @keyframes hcRevPulse{0%,100%{transform:translateX(-50%) scale(1);box-shadow:0 0 18px rgba(110,255,190,.35)}50%{transform:translateX(-50%) scale(1.03);box-shadow:0 0 26px rgba(110,255,190,.62)}}
      #coop-revive-tag{position:fixed;left:50%;bottom:138px;transform:translateX(-50%);z-index:26;display:none;align-items:center;gap:10px;padding:9px 16px;background:rgba(4,18,15,0.94);border:1.5px solid #6effbe;border-radius:4px;color:#e8fff4;font-family:var(--mono,'Share Tech Mono',monospace);font-size:13px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;pointer-events:auto;cursor:pointer;animation:hcRevPulse 1.15s ease-in-out infinite;white-space:nowrap}
      #coop-revive-tag.wait{border-color:#ffd24d;color:#ffe699;animation:none;pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,.6)}
      #coop-revive-tag kbd{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 6px;border-radius:3px;background:#6effbe;color:#03120e;font-weight:900;font-size:14px;box-shadow:0 0 10px rgba(110,255,190,.65)}
      #coop-revive-tag b{color:#6effbe}
      .coop-plate .cp-rev{display:none;margin-top:3px;padding:2px 7px;border-radius:3px;background:rgba(6,28,22,0.95);border:1px solid #6effbe;color:#6effbe;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;box-shadow:0 0 10px rgba(110,255,190,.4)}
      .coop-plate .cp-rev.on{display:inline-block}
      .coop-plate .cp-rev.far{border-color:#ff7b8e;color:#ff9aa8;background:rgba(28,8,12,0.9);box-shadow:none}
    `;
    document.head.appendChild(st);
  }

  function updateReviveTag(lv) {
    if (!inCoopMatch || !lv?.player) {
      if (reviveTagEl) { reviveTagEl.remove(); reviveTagEl = null; lastReviveSig = ''; }
      return;
    }
    ensureReviveTagStyles();
    const root = ensurePlatesRoot();
    if (!reviveTagEl || !root.contains(reviveTagEl)) {
      reviveTagEl = document.createElement('div');
      reviveTagEl.id = 'coop-revive-tag';
      reviveTagEl.addEventListener('click', (e) => {
        e.stopPropagation();
        tryReviveNearest(lastLvRef);
      });
      root.appendChild(reviveTagEl);
      lastReviveSig = '';
    }
    const pt = isPt();
    const lp = lv.player;
    const rk = getReviveKey();
    let sig = 'off';
    let html = '';
    let waitMode = false;

    if (!lp.alive && hasLivingTeammate(lv)) {
      const sec = Math.max(1, Math.ceil(AUTO_RESPAWN_SEC - respawnTimer));
      sig = `wait:${sec}:${pt}:${rk.label}`;
      waitMode = true;
      html = pt
        ? `ABATIDO · AGUARDE UM AMIGO APERTAR [${escHtml(rk.label)}] PARA REVIVER (${sec}s)`
        : `DOWN · WAIT FOR A TEAMMATE TO PRESS [${escHtml(rk.label)}] TO REVIVE (${sec}s)`;
    } else if (lp.alive && !isLocalPaused()) {
      const near = getNearestDownedPeer(lv, REVIVE_RANGE);
      if (near) {
        sig = `near:${near.id}:${near.name}:${pt}:${rk.label}`;
        html = pt
          ? `<kbd>${escHtml(rk.label)}</kbd><span>APERTE <b>${escHtml(rk.label)}</b> PARA REVIVER <strong>${escHtml(near.name)}</strong></span>`
          : `<kbd>${escHtml(rk.label)}</kbd><span>PRESS <b>${escHtml(rk.label)}</b> TO REVIVE <strong>${escHtml(near.name)}</strong></span>`;
      }
    }

    if (sig === lastReviveSig) return;
    lastReviveSig = sig;
    if (sig === 'off') {
      reviveTagEl.style.display = 'none';
      return;
    }
    reviveTagEl.className = waitMode ? 'wait' : '';
    reviveTagEl.innerHTML = html;
    reviveTagEl.style.display = 'flex';
  }

  function tick(lv, dt) {
    if (!inCoopMatch || !lv || !lv.player) return;
    lastLvRef = lv;

    if (!lv.player.alive && hasLivingTeammate(lv)) {
      respawnTimer += dt;
      if (respawnTimer >= AUTO_RESPAWN_SEC) {
        respawnTimer = 0;
        const alivePeer = Array.from(peers.values()).find((p) => p.alive && p.floor === (lv.depth || 1));
        if (alivePeer) {
          const safe = findSafeSpotNear(lv, alivePeer.x, alivePeer.z);
          lv.player.x = safe.x;
          lv.player.z = safe.z;
          applyLocalRevive(lv, null);
        }
      }
    } else {
      respawnTimer = 0;
    }

    const lpNow = lv.player;
    const isRollingNow = !!(lpNow.alive && lpNow.rollU >= 0);
    const localPaused = isLocalPaused();
    const fastRoute = hasOpenP2p();
    const stateInterval = fastRoute ? SEND_INTERVAL : (1 / 16);
    const worldInterval = fastRoute ? WORLD_INTERVAL : (1 / 12);
    if (isRollingNow && !lastLocalRolling) sendAccum = stateInterval;
    lastLocalRolling = isRollingNow;

    sendAccum += dt;
    if (sendAccum >= stateInterval) {
      const p = lv.player;
      const sx = Math.round(p.x * 1000) / 1000;
      const sz = Math.round(p.z * 1000) / 1000;
      const syaw = Math.round(p.shownYaw() * 1000) / 1000;
      const rollV = p.alive ? (p.rollU >= 0 ? r2(p.rollU) : -1) : -1;
      const nowT = performance.now();
      const unchanged = lastSentState && !fastRoute
        && Math.abs(lastSentState.x - sx) < 0.01 && Math.abs(lastSentState.z - sz) < 0.01
        && Math.abs(lastSentState.yaw - syaw) < 0.015
        && lastSentState.hp === Math.round(p.hp) && lastSentState.roll === rollV
        && lastSentState.gun === p.gun && lastSentState.paused === localPaused
        && lastSentState.alive === !!p.alive && (nowT - lastSentState.t) < 350;
      if (!unchanged) {
        sendAccum = 0;
        const ry = isRollingNow && (p.dashX || p.dashZ)
          ? Math.round(Math.atan2(-p.dashX, -p.dashZ) * 1000) / 1000
          : null;
        lastSentState = { x: sx, z: sz, yaw: syaw, hp: Math.round(p.hp), roll: rollV, gun: p.gun, paused: localPaused, alive: !!p.alive, t: nowT };
        sendGameMsg({
          type: 'state',
          x: sx, z: sz, yaw: syaw,
          vx: r2(p.vx), vz: r2(p.vz),
          hp: Math.round(p.hp), maxHp: Math.round(p.maxHp),
          gun: p.gun, skin: getMySkinId(),
          roll: rollV, ry,
          alive: !!p.alive,
          paused: localPaused,
          floor: lv.depth || 1
        });
      }
    }

    if (isHost()) {
      syncSquadWeaponPickups(lv);
      flushFoeBullets();
      worldAccum += dt;
      if (worldAccum >= worldInterval) {
        worldAccum = 0;
        sendWorldSnap(lv);
      }
    }

    const kPos = 1 - Math.exp(-16 * dt);
    const kYaw = 1 - Math.exp(-18 * dt);
    const now = performance.now();
    for (const [id, p] of peers) {
      if (now - p.lastSeen > 14000) { removePeer(id); continue; }
      p.pktAge = Math.min(1, (p.pktAge || 0) + dt);
      p.kickK = Math.max(0, (p.kickK || 0) - dt * 8);
      if (p.alive && p.pktAge < 0.25 && (Math.abs(p.vx) > 0.08 || Math.abs(p.vz) > 0.08)) {
        const nx = p.tx + p.vx * dt;
        const nz = p.tz + p.vz * dt;
        if (!lv.level?.free || lv.level.free(nx, nz, 0.24)) {
          p.tx = nx;
          p.tz = nz;
        }
      }
      const prevX = p.x, prevZ = p.z;
      p.x += (p.tx - p.x) * kPos;
      p.z += (p.tz - p.z) * kPos;
      let dy = p.tyaw - p.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      p.yaw += dy * kYaw;
      const stepDist = Math.hypot(p.x - prevX, p.z - prevZ);
      const velSpd = p.pktAge < 0.35 ? Math.hypot(p.vx, p.vz) : 0;
      const effSpd = Math.max(dt > 0 ? stepDist / dt : 0, velSpd * 0.85);
      p.runK += (Math.min(1, effSpd / 5.5) - p.runK) * Math.min(1, dt * 10);
      if (p.roll >= 0) {
        if (p._dustPending) {
          p._dustPending = false;
          lv.fx?.dust?.(p.x, p.z, 4, 0.22, 1.6, -p.vx * 0.2, -p.vz * 0.2);
          lv.sfx?.('roll', p.x, p.z, 0.55);
        }
        p.roll = Math.min(1, p.roll + dt / 0.36);
        if (p.roll >= 1 && !p._rollActive) p.roll = -1;
      } else {
        const strideLen = 0.56 + (0.26 - 0.56) * p.runK;
        p.runPh = (p.runPh + Math.max(stepDist, effSpd * dt * 0.5) / Math.max(0.25, strideLen)) % 1;
      }
    }

    trySquadWarp(lv);
    unstickPlayerFromDoors(lv);

    if (isGuest()) {
      const hostPeer = currentRoom?.hostId ? peers.get(currentRoom.hostId) : null;
      const targetFloor = hostPeer?.floor || 0;
      if (targetFloor > (lv.depth || 1) && autoSyncFloor < targetFloor) {
        autoSyncFloor = targetFloor;
        onFloorSyncCb?.(targetFloor);
        return;
      }
    }

    while (pendingEvents.length) {
      const ev = pendingEvents.shift();
      try {
      if (ev.floor && ev.floor !== lv.depth) continue;

      if (ev.type === 'world_snap') {
        applyWorldSnap(lv, ev);
      } else if (ev.type === 'foe_bullet' && isGuest()) {
        if (ev.opt) lv.bullets.spawn(ev.x, ev.y, ev.z, ev.dx, lv.td && BulletSlowFn ? BulletSlowFn(ev.opt) : ev.opt);
      } else if (ev.type === 'foe_bullets' && isGuest() && Array.isArray(ev.items)) {
        for (const row of ev.items) {
          const [bx, by, bz, bdx, bopt] = row;
          if (bopt) lv.bullets.spawn(bx, by, bz, bdx, lv.td && BulletSlowFn ? BulletSlowFn(bopt) : bopt);
        }
      } else if (ev.type === 'claim_pickup' && isHost()) {
        const pk = lv.pickups.find((x) => x._pid === ev.pid && !x.taken);
        if (pk && !grantedPids.has(pk._pid)) {
          pk.taken = true;
          grantedPids.add(pk._pid);
          if (pk.kind === 'keycard') { lv.keycard = true; lv.tryLift(); }
          if (pk.kind === 'cache') { lv.spawnCacheWeapon?.(pk.x, pk.z); }
          if (SHARED_AMMO_KINDS.has(pk.kind)) applyPickupToLocal(lv, pk);
          sendGameMsg({ type: 'pickup_granted', pid: pk._pid, by: ev.from, kind: pk.kind, floor: lv.depth || 1 });
        }
      } else if (ev.type === 'swap_pickup' && isHost()) {
        const pk = lv.pickups.find((x) => x._pid === ev.pid && !x.taken);
        if (pk && !grantedPids.has(pk._pid) && WEAPON_KINDS.has(pk.kind) && WEAPON_KINDS.has(ev.dropKind)) {
          pk.taken = true;
          grantedPids.add(pk._pid);
          const dropped = { _pid: nextPid++, kind: ev.dropKind, x: pk.x, z: pk.z, taken: false, t: 0, _dropAt: lv.time };
          lv.pickups.push(dropped);
          sendGameMsg({
            type: 'pickup_swapped',
            oldPid: pk._pid,
            newPid: dropped._pid,
            pickKind: pk.kind,
            dropKind: ev.dropKind,
            x: r2(pk.x),
            z: r2(pk.z),
            by: ev.from,
            floor: lv.depth || 1
          });
        }
      } else if (ev.type === 'pickup_swapped') {
        if (ev.oldPid) {
          grantedPids.add(ev.oldPid);
          const oldPk = lv.pickups.find((x) => x._pid === ev.oldPid);
          if (oldPk) oldPk.taken = true;
        }
        if (ev.newPid && WEAPON_KINDS.has(ev.dropKind) && !lv.pickups.some((x) => x._pid === ev.newPid)) {
          lv.pickups.push({ _pid: ev.newPid, kind: ev.dropKind, x: ev.x, z: ev.z, taken: false, t: 0, _dropAt: lv.time });
        }
        if (isGuest() && ev.by === myId) {
          const pickGun = WeaponPkToGun[ev.pickKind];
          const dropGun = WeaponPkToGun[ev.dropKind];
          if (pickGun && dropGun) lv.applyWeaponSwapLocal?.(pickGun, dropGun);
        }
      } else if (ev.type === 'pickup_granted') {
        if (ev.pid && grantedPids.has(ev.pid)) continue;
        if (ev.pid) grantedPids.add(ev.pid);
        const pk = lv.pickups.find((x) => x._pid === ev.pid);
        if (pk) pk.taken = true;
        if (ev.kind === 'keycard') lv.keycard = true;
        if (isGuest() && (ev.by === myId || SHARED_AMMO_KINDS.has(ev.kind))) {
          applyPickupToLocal(lv, pk || { kind: ev.kind });
        }
      } else if (ev.type === 'prop_break') {
        if (lv.breakage && !lv.breakage.broken[ev.idx]) {
          applyingRemoteBreak = true;
          try { lv.breakage.break(ev.idx, ev.x, ev.y, ev.z, ev.f || 4); }
          finally { applyingRemoteBreak = false; }
        }
      } else if (ev.type === 'peer_banner' && isGuest()) {
        lv.events.push({ type: 'banner', title: ev.title, tone: ev.tone || 'info', sub: ev.sub });
      } else if (ev.type === 'peer_fire') {
        const fp = peers.get(ev.from || ev.id);
        if (fp) fp.kickK = 1;
        const col = Array.isArray(ev.tracer) ? ev.tracer : [1, 0.8, 0.5];
        lv.fx.tracer?.(ev.fx, ev.fy, ev.fz, ev.ex, ev.ey, ev.ez, col, ev.gun === 'lance' ? 0.14 : 0.07);
        lv.fx.flash?.(ev.fx, ev.fy, ev.fz, 1.6, 1.0, 0.45, 5, 0.06);
        lv.fx.sparks?.(ev.ex, ev.ey, ev.ez, ev.nx || 0, ev.ny || 1, ev.nz || 0, 3, 5);
        if (ev.hitWall) {
          lv.fx.spawn?.('fx_spark', ev.ex, ev.ey, ev.ez, { scale: 0.45, rate: 1.1 });
          window.__HC_VFX?.addWallMark(ev.ex, ev.ey, ev.ez, ev.nx || 0, ev.ny || 0, ev.nz || 1, ev.gun === 'lance' ? 'scorch' : 'bullet');
        }
        if (ev.gun === 'havoc') {
          lv.fx.flash?.(ev.ex, Math.max(0.35, ev.ey), ev.ez, 1.6, 0.7, 0.25, 5.5, 0.18);
          lv.fx.glitch?.(ev.ex, ev.ez, 2.2, [1.5, 0.6, 0.2], 0.25);
          lv.sfx?.('explode_small', ev.ex, ev.ez, 0.75);
        }
        lv.sfx?.(GunsTable?.[ev.gun]?.sound || ev.gun || 'hornet', ev.fx, ev.fz, 0.72);
      } else if (ev.type === 'peer_hit_foe' && isHost()) {
        let target = ev.nid ? lv.foes.find((f) => f.alive && f._netId === ev.nid) : null;
        if (!target) {
          let bestD = 3.0;
          for (const f of lv.foes) {
            if (!f.alive || f.hidden) continue;
            const d = Math.hypot(f.x - ev.fx, f.z - ev.fz);
            if (d < bestD) { bestD = d; target = f; }
          }
        }
        if (target) {
          applyingRemoteDamage = true;
          activeAttackerId = ev.from || ev.id || null;
          try {
            if (target.damage(lv, ev.dmg, ev.dx, ev.dz)) lv.onKill(target);
            lv.fx.sparks?.(target.x, target.cy, target.z, -ev.dx, 0.4, -ev.dz, 3, 6);
          } finally {
            applyingRemoteDamage = false;
            activeAttackerId = null;
          }
        }
      } else if (ev.type === 'revive_peer') {
        if (ev.targetId === myId) {
          if (!lv.player.alive) applyLocalRevive(lv, ev.byName);
        } else if (ev.targetId) {
          const pr = peers.get(ev.targetId);
          if (pr) {
            pr._revivedAt = performance.now();
            pr.alive = true;
            pr.hp = Math.round((pr.maxHp || 100) * 0.7);
            lv.fx.glitch?.(pr.x, pr.z, 1.5, [0.4, 1.5, 1.0], 0.45);
            lv.sfx?.('implant', pr.x, pr.z, 0.65);
          }
        }
      } else if (ev.type === 'peer_skill') {
        if (!window.__HC_VFX?.playPeerSpell?.(lv, ev.powerId, ev.x, ev.z, ev.yaw || 0, ev.slot || 0)) {
          const colMap = {
            cryo_nova: [0.4, 1.25, 1.8], aegis_pulse: [0.4, 1.5, 1.0],
            emp_shock: [0.95, 0.5, 1.8], orbital_strike: [1.8, 0.45, 0.75],
            fury_boost: [1.8, 1.2, 0.35], overdrive: [0.5, 1.5, 1.3],
            arc: [0.5, 1.2, 1.6], flare: [1.8, 0.7, 0.25], plasma_barrage: [1.8, 0.7, 0.25]
          };
          const c = colMap[ev.powerId] || [0.5, 1.3, 1.6];
          lv.fx.flash?.(ev.x, 1.1, ev.z, c[0], c[1], c[2], 6.5, 0.3);
          lv.fx.glitch?.(ev.x, ev.z, 1.8, c, 0.45);
          lv.sfx?.(ev.powerId === 'flare' || ev.powerId === 'plasma_barrage' ? 'flare_throw' : 'arc', ev.x, ev.z, 0.75);
        }
      }
      } catch (err) { console.warn('[COOP] event err', err); }
    }
  }

  function drawPeers(renderer, lv, td, gunsList, three) {
    if (!inCoopMatch || !renderer?.cast?.has('rin') || !lv) return;
    const myFloor = lv.depth || 1;
    const shop = window.__HC_SHOP;

    for (const p of peers.values()) {
      if (p.floor !== myFloor) continue;
      const o = renderer.cast.take('rin');
      o.group.position.set(p.x, 0, p.z);
      const faceYaw = (p.alive && p.roll >= 0 && typeof p.rollYaw === 'number') ? p.rollYaw : p.yaw;
      o.group.rotation.set(0, faceYaw + Math.PI, 0);
      o.group.scale.setScalar(td?.modelScale || 1.25);
      o.paint.uniforms.uFlash.value = 0;

      const sk = shop?.getSkinById?.(p.skin);
      if (sk) {
        o.paint.uniforms.uSkinActive.value = sk.active ?? 0;
        o.paint.uniforms.uSkinHair.value.set(sk.hair[0], sk.hair[1], sk.hair[2]);
        o.paint.uniforms.uSkinSuit.value.set(sk.suit[0], sk.suit[1], sk.suit[2]);
        o.paint.uniforms.uSkinAccent.value.set(sk.accent[0], sk.accent[1], sk.accent[2]);
        o.paint.uniforms.uSkinRim.value.set(sk.rim[0], sk.rim[1], sk.rim[2]);
        shop.syncRinGear(o, three, sk.id);
      }

      const _bg = GunsTable?.[p.gun]?.base || p.gun || 'hornet';
      const _bs = GunsTable?.[p.gun]?.boneScale || 1;
      for (const gId of ['hornet', 'kestrel', 'breaker', 'lance']) o.bone[gId]?.scale.setScalar(gId === _bg ? _bs : 0);

      const b = o.bone;
      if (!p.alive) {
        if (td?.poseFallen) td.poseFallen(o, 1);
        else if (b.hips) { b.hips.position.y = 0.25; b.hips.rotation.x = -1.35; }
      } else if (p.roll >= 0) {
        if (td?.poseRoll) {
          const prevGun = td.gun;
          const prevMuzzle = td.muzzle ? td.muzzle.clone() : null;
          td.gun = p.gun || 'hornet';
          td.poseRoll(o, Math.min(1, Math.max(0, p.roll)));
          td.gun = prevGun;
          if (prevMuzzle && td.muzzle) td.muzzle.copy(prevMuzzle);
        } else if (b.hips) {
          b.hips.position.y = 0.72;
          b.hips.rotation.x = p.roll * Math.PI * 2;
        }
      } else if (td?.poseRin) {
        const prev = {
          runPh: td.runPh, runK: td.runK, hipYaw: td.hipYaw, mvx: td.mvx, mvz: td.mvz,
          backRun: td.backRun, gun: td.gun, low: td.low, kickK: td.kickK, dt: td.dt,
          muzzle: td.muzzle ? td.muzzle.clone() : null
        };
        td.runPh = p.runPh || 0;
        td.runK = p.runK || 0;
        td.hipYaw = p.hipYaw || 0;
        td.mvx = p.mvx ?? 0;
        td.mvz = p.mvz ?? 1;
        td.backRun = !!p.backRun;
        td.gun = p.gun || 'hornet';
        td.low = p.paused ? 0.5 : 0;
        td.kickK = p.kickK || 0;
        td.dt = Math.max(0.008, prev.dt || 0.016);
        td.poseRin(o, p.vx, p.vz);
        p.hipYaw = td.hipYaw;
        p.mvx = td.mvx;
        p.mvz = td.mvz;
        p.backRun = td.backRun;
        td.runPh = prev.runPh; td.runK = prev.runK; td.hipYaw = prev.hipYaw;
        td.mvx = prev.mvx; td.mvz = prev.mvz; td.backRun = prev.backRun;
        td.gun = prev.gun; td.low = prev.low; td.kickK = prev.kickK; td.dt = prev.dt;
        if (prev.muzzle && td.muzzle) td.muzzle.copy(prev.muzzle);
      } else {
        const swing = Math.sin(p.runPh * Math.PI * 2) * 0.55 * p.runK;
        if (b.thigh_L) b.thigh_L.rotation.x = swing;
        if (b.thigh_R) b.thigh_R.rotation.x = -swing;
        if (b.shin_L) b.shin_L.rotation.x = Math.max(0, -swing * 0.9);
        if (b.shin_R) b.shin_R.rotation.x = Math.max(0, swing * 0.9);
        if (b.chest) b.chest.rotation.set(0.08 * p.runK, 0, 0);
        if (b.upperarm_R) b.upperarm_R.rotation.set(-1.15, 0, 0);
        if (b.upperarm_L) b.upperarm_L.rotation.set(-1.05, 0.25, 0);
      }

      o.group.updateMatrixWorld(true);
      renderer.shadows.add(p.x, p.z, 0.8, 0.72);
    }
  }

  function ensureSquadPanelStyles() {
    if (document.getElementById('hc-squad-panel-css')) return;
    const st = document.createElement('style');
    st.id = 'hc-squad-panel-css';
    st.textContent = `
      #coop-squad-panel{position:fixed;left:18px;top:122px;z-index:14;display:flex;flex-direction:column;gap:6px;pointer-events:none;font-family:var(--mono,'Share Tech Mono',monospace)}
      .hc-sq-hdr{font-size:10px;font-weight:700;letter-spacing:.16em;color:#86ffbe;opacity:.88;padding:2px 4px;text-transform:uppercase;text-shadow:0 1px 4px rgba(0,0,0,.85)}
      .hc-sq-card{display:flex;align-items:center;gap:9px;min-width:206px;max-width:250px;padding:6px 10px 6px 7px;background:rgba(3,12,11,0.86);border:1px solid rgba(134,255,190,0.34);border-left:3px solid #86ffbe;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(4px);transition:opacity .2s}
      .hc-sq-card.empty{min-width:196px;padding:8px 11px;color:#7fb49e;font-size:11px;letter-spacing:.1em;border-left-color:rgba(134,255,190,0.4)}
      .hc-sq-card.dead{opacity:0.58;border-color:rgba(255,77,102,0.45);border-left-color:#ff4d66}
      .hc-sq-av{width:38px;height:38px;border-radius:3px;overflow:hidden;flex-shrink:0;background:rgba(10,28,24,0.95);border:1.5px solid rgba(134,255,190,0.5);display:flex;align-items:center;justify-content:center}
      .hc-sq-av img,.hc-sq-av svg{width:100%;height:100%;object-fit:cover;display:block}
      .hc-sq-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
      .hc-sq-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .hc-sq-name{font-size:12px;font-weight:700;letter-spacing:.08em;color:#e8fff4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:uppercase}
      .hc-sq-tag{font-size:10px;font-weight:700;letter-spacing:.06em;padding:1px 4px;border-radius:2px;background:rgba(134,255,190,0.14);color:#86ffbe;flex-shrink:0}
      .hc-sq-tag.dead{background:rgba(255,77,102,0.2);color:#ff6b81}
      .hc-sq-hp-row{display:flex;align-items:center;gap:6px}
      .hc-sq-bar{flex:1;height:5px;background:rgba(255,255,255,0.12);border-radius:2px;overflow:hidden}
      .hc-sq-bar i{display:block;height:100%;transition:width .15s linear}
      .hc-sq-hp-txt{font-size:11px;font-weight:700;color:#b8e8d4;min-width:42px;text-align:right;font-variant-numeric:tabular-nums}
    `;
    document.head.appendChild(st);
  }

  function updateSquadSidePanel(lv) {
    if (!inCoopMatch || !lv) {
      if (squadPanelEl) { squadPanelEl.remove(); squadPanelEl = null; lastSquadSig = ''; }
      return;
    }
    ensureSquadPanelStyles();
    const root = ensurePlatesRoot();
    if (!squadPanelEl || !root.contains(squadPanelEl)) {
      squadPanelEl = document.createElement('div');
      squadPanelEl.id = 'coop-squad-panel';
      root.appendChild(squadPanelEl);
      lastSquadSig = '';
    }
    const myFloor = lv.depth || 1;
    const pt = isPt();
    const shop = window.__HC_SHOP;
    const byId = new Map();
    for (const p of peers.values()) byId.set(p.id, p);
    if (currentRoom && Array.isArray(currentRoom.players)) {
      for (const pl of currentRoom.players) {
        if (!pl?.id || pl.id === myId || byId.has(pl.id)) continue;
        const st = pl.state || {};
        byId.set(pl.id, {
          id: pl.id,
          name: pl.name || st.name || 'ALLY',
          skin: st.skin || pl.skin || 'rin_classic',
          hp: st.hp ?? 100,
          maxHp: st.maxHp ?? 100,
          alive: st.alive !== false,
          floor: st.floor || myFloor
        });
      }
    }
    const list = Array.from(byId.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const sig = list.map((p) => `${p.id}|${p.name}|${p.skin}|${Math.round(p.hp ?? 100)}|${Math.round(p.maxHp ?? 100)}|${p.alive !== false}|${p.paused ? 1 : 0}|${p.floor || myFloor}`).join(';') + `|${myFloor}|${pt}`;
    if (sig === lastSquadSig) return;
    lastSquadSig = sig;

    const hdrHtml = `<div class="hc-sq-hdr">${pt ? 'ESQUADRÃO' : 'SQUAD'} · ${list.length + 1}/4</div>`;
    if (list.length === 0) {
      squadPanelEl.innerHTML = `${hdrHtml}<div class="hc-sq-card empty">${pt ? 'AGUARDANDO ALIADOS...' : 'WAITING FOR TEAMMATES...'}</div>`;
      return;
    }

    squadPanelEl.innerHTML = hdrHtml + list.map((p) => {
      const skinId = p.skin || 'rin_classic';
      const sk = shop?.getSkinById?.(skinId);
      const prev = shop?.getSkinPreview?.(skinId);
      const accent = sk?.portraitGlow || '#86ffbe';
      const hp = Math.max(0, Math.round(p.hp ?? 100));
      const maxHp = Math.max(1, Math.round(p.maxHp ?? 100));
      const alive = p.alive !== false;
      const pct = alive ? Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100))) : 0;
      const hpCol = pct > 50 ? '#6effbe' : pct > 25 ? '#ffd24d' : '#ff4d66';
      const avHtml = prev && prev.trim().startsWith('<svg')
        ? prev
        : `<img src="${escHtml(prev || './assets/skins/rin_classic.webp')}" alt="">`;
      const tagHtml = !alive
        ? `<span class="hc-sq-tag dead">${pt ? 'ABATIDO' : 'DOWN'}</span>`
        : p.paused
          ? `<span class="hc-sq-tag" style="background:rgba(255,193,77,0.22);color:#ffd24d;border:1px solid rgba(255,193,77,0.55)">${pt ? 'PAUSADO' : 'PAUSED'}</span>`
          : (p.floor && p.floor !== myFloor ? `<span class="hc-sq-tag">B${p.floor}</span>` : '');
      return `
        <div class="hc-sq-card${alive ? '' : ' dead'}" style="border-left-color:${alive ? accent : '#ff4d66'}">
          <div class="hc-sq-av" style="border-color:${accent}">${avHtml}</div>
          <div class="hc-sq-info">
            <div class="hc-sq-top">
              <span class="hc-sq-name">${escHtml(p.name || 'PLAYER')}</span>
              ${tagHtml}
            </div>
            <div class="hc-sq-hp-row">
              <span class="hc-sq-bar"><i style="width:${pct}%;background:${hpCol}"></i></span>
              <span class="hc-sq-hp-txt">${hp}/${maxHp}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateNameplates(lv, td) {
    if (!inCoopMatch || !lv || !td || !td.screenOf) {
      if (plateEls.size || squadPanelEl) clearNameplates();
      return;
    }
    const root = ensurePlatesRoot();
    updateNetHud();
    updateSquadSidePanel(lv);
    updateReviveTag(lv);
    const myFloor = lv.depth || 1;
    const shop = window.__HC_SHOP;
    const seen = new Set();

    const renderPlate = (key, name, hp, maxHp, alive, x, z, skinId, isSelf, isPaused = false, reviveState = '') => {
      seen.add(key);
      const pos = td.screenOf(x, 2.35, z);
      let el = plateEls.get(key);
      if (!el) {
        el = document.createElement('div');
        el.className = 'coop-plate' + (isSelf ? ' self' : '');
        el.innerHTML = `<div class="cp-nm"><i class="cp-dot"></i><span></span></div><div class="cp-bar"><b></b></div><div class="cp-rev"></div>`;
        root.appendChild(el);
        plateEls.set(key, el);
      }
      const sk = shop?.getSkinById?.(skinId);
      const col = sk?.portraitGlow || '#86ffbe';
      if (!isSelf) {
        const W = window.innerWidth || 1280, H = window.innerHeight || 720;
        const offScreen = !pos || pos.x < 12 || pos.y < 12 || pos.x > W - 12 || pos.y > H - 12;
        if (offScreen) {
          let ed = edgeEls.get(key);
          if (!ed) {
            ed = document.createElement('div');
            ed.className = 'hc-edge-arrow';
            root.appendChild(ed);
            edgeEls.set(key, ed);
          }
          const cx = W / 2, cy = H / 2;
          const dx = pos ? (pos.x - cx) : (x - lv.player.x);
          const dy = pos ? (pos.y - cy) : (z - lv.player.z);
          const ang = Math.atan2(dy, dx);
          const padX = W / 2 - 42, padY = H / 2 - 42;
          const sc = Math.min(padX / (Math.abs(Math.cos(ang)) || 1e-4), padY / (Math.abs(Math.sin(ang)) || 1e-4));
          const ex = Math.max(42, Math.min(W - 42, cx + Math.cos(ang) * sc));
          const ey = Math.max(42, Math.min(H - 42, cy + Math.sin(ang) * sc));
          const distM = Math.round(Math.hypot(x - lv.player.x, z - lv.player.z));
          ed.style.display = 'flex';
          ed.style.left = `${Math.round(ex)}px`;
          ed.style.top = `${Math.round(ey)}px`;
          ed.style.borderColor = !alive ? '#ff4d66' : col;
          ed.innerHTML = `<span style="display:inline-block;transform:rotate(${ang.toFixed(2)}rad);color:${!alive ? '#ff4d66' : col}">➤</span><span>${escHtml(name.slice(0, 8))} ${distM}m</span>`;
        } else {
          const ed = edgeEls.get(key);
          if (ed) ed.style.display = 'none';
        }
      }
      if (!pos || pos.x < -80 || pos.y < -60 || pos.x > window.innerWidth + 80 || pos.y > window.innerHeight + 60) {
        el.style.display = 'none';
        return;
      }
      const pct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
      el.style.display = 'flex';
      el.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px) translate(-50%, -100%)`;
      el.querySelector('.cp-dot').style.background = isPaused ? '#ffd24d' : col;
      const downTxt = isSelf && respawnTimer > 0
        ? `${name} (${Math.ceil(AUTO_RESPAWN_SEC - respawnTimer)}s)`
        : `${name} (${isPt() ? 'ABATIDO' : 'DOWN'})`;
      const aliveTxt = isPaused ? `${name} · ${isPt() ? 'PAUSADO' : 'PAUSED'}` : name;
      el.querySelector('.cp-nm span').textContent = alive ? aliveTxt : downTxt;
      const bar = el.querySelector('.cp-bar b');
      bar.style.width = `${pct}%`;
      bar.style.background = pct > 50 ? '#6effbe' : pct > 25 ? '#ffd24d' : '#ff4d66';
      const rk = getReviveKey();
      const revEl = el.querySelector('.cp-rev');
      if (revEl) {
        if (!alive && !isSelf && reviveState) {
          revEl.className = 'cp-rev on' + (reviveState === 'far' ? ' far' : '');
          revEl.textContent = reviveState === 'near'
            ? (isPt() ? `[${rk.label}] APERTE ${rk.label} PARA REVIVER` : `[${rk.label}] PRESS ${rk.label} TO REVIVE`)
            : (isPt() ? `CHEGUE PERTO · APERTE [${rk.label}]` : `GET CLOSE · PRESS [${rk.label}]`);
        } else {
          revEl.className = 'cp-rev';
          revEl.textContent = '';
        }
      }

    };

    const lp = lv.player;
    renderPlate('self', nickname, lp.hp, lp.maxHp, lp.alive, lp.x, lp.z, getMySkinId(), true, isLocalPaused(), '');

    for (const p of peers.values()) {
      if (p.floor !== myFloor) continue;
      let revSt = '';
      if (!p.alive && lp.alive) {
        revSt = Math.hypot(p.x - lp.x, p.z - lp.z) <= REVIVE_RANGE ? 'near' : 'far';
      }
      renderPlate(p.id, p.name, p.hp, p.maxHp, p.alive, p.x, p.z, p.skin, false, !!p.paused, revSt);
    }

    for (const [key, el] of plateEls) {
      if (!seen.has(key)) {
        el.remove(); plateEls.delete(key);
        const ed = edgeEls.get(key);
        if (ed) { ed.remove(); edgeEls.delete(key); }
      }
    }
  }

  // =========================================================================
  // CO-OP LOBBY UI WITH ROUTE SELECTOR & LIVE PING
  // =========================================================================
  function buildRoomsHtml(pt) {
    const rooms = getMergedRooms();
    return rooms.length
      ? rooms.map((rm) => `
          <div class="coop-room-row">
            <div class="coop-room-info">
              <span class="coop-code-tag">${rm.code}</span>
              <span class="coop-host">HOST: <b>${rm.hostName}</b></span>
              <span class="coop-state">${rm.via === 'lan' ? 'LAN' : 'SÃO PAULO'} · ${rm.started ? (pt ? `EM MISSÃO (B${rm.floor})` : `IN MISSION (B${rm.floor})`) : (pt ? 'AGUARDANDO' : 'WAITING')}</span>
            </div>
            <div class="coop-room-right">
              <span class="coop-cnt">${rm.count}/${rm.max}</span>
              <button type="button" class="shop-btn ${rm.count >= rm.max ? 'dis' : ''}" data-join-code="${rm.code}" ${rm.count >= rm.max ? 'disabled' : ''}>${rm.count >= rm.max ? (pt ? 'CHEIA' : 'FULL') : (pt ? 'ENTRAR' : 'JOIN')}</button>
            </div>
          </div>
        `).join('')
      : `<div class="inv-empty">${pt ? 'Nenhuma sala aberta no momento. Crie uma sala e chame até 3 amigos!' : 'No open rooms yet. Create a room and invite up to 3 friends!'}</div>`;
  }

  function bindJoinRoomButtons(root) {
    const nickIn = root.querySelector('#coop-nick-in');
    root.querySelectorAll('[data-join-code]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        saveNickname(nickIn?.value || nickname);
        joinRoom(btn.dataset.joinCode);
        lastSoundCb?.('ui_ok');
      });
    });
  }

  function updateRoomsListOnly(container) {
    const listEl = container?.querySelector('.coop-rooms');
    if (!listEl) return;
    listEl.innerHTML = buildRoomsHtml(isPt());
    bindJoinRoomButtons(container);
  }

  function renderCoop(rootEl, onSound, fetchRooms = false) {
    const container = rootEl || document.querySelector('#coop');
    if (!container) return;
    if (onSound) lastSoundCb = onSound;
    connect();
    if (fetchRooms && lanConnected && !currentRoom) lanSend({ type: 'list_rooms' });

    const pt = isPt();
    const body = container.querySelector('.coop-body');
    if (!body) return;

    const badge = getBestRouteInfo();
    const statusBadge = sbConnected
      ? `<span class="coop-status on">● ${pt ? 'SERVIDOR SÃO PAULO ONLINE' : 'SÃO PAULO SERVER ONLINE'}</span>`
      : lanConnected
        ? `<span class="coop-status on">● ${pt ? 'SERVIDOR SÃO PAULO / LAN ONLINE' : 'SÃO PAULO / LAN SERVER ONLINE'}</span>`
        : `<span class="coop-status off">○ ${pt ? 'CONECTANDO AO SERVIDOR SÃO PAULO...' : 'CONNECTING TO SÃO PAULO SERVER...'}</span>`;

    const pingClass = badge.ping === null ? '' : badge.ping < 45 ? 'good' : badge.ping < 100 ? 'mid' : 'bad';
    const pingPill = `<span class="coop-ping-pill ${pingClass}">${badge.label} · ${badge.ping !== null ? badge.ping + ' ms' : '—'}</span>`;

    const routesHtml = '';

    const errHtml = statusError ? `<div class="coop-err">${statusError}</div>` : '';

    if (!currentRoom) {
      body.innerHTML = `
        <div class="coop-top">${statusBadge}${pingPill}</div>
        ${routesHtml}
        ${errHtml}
        <div class="coop-actions-card">
          <div class="coop-nick-row">
            <label for="coop-nick-in">${pt ? 'SEU NICKNAME' : 'YOUR NICKNAME'}</label>
            <input type="text" class="coop-input" id="coop-nick-in" maxlength="16" value="${nickname}" placeholder="NICKNAME">
            <button type="button" class="shop-btn eq" id="coop-create-btn">${pt ? '+ CRIAR SALA (4 JOGADORES)' : '+ CREATE ROOM (4 PLAYERS)'}</button>
          </div>
          <div class="coop-join-row">
            <label for="coop-code-in">${pt ? 'CÓDIGO DA SALA' : 'ROOM CODE'}</label>
            <input type="text" class="coop-input code" id="coop-code-in" maxlength="4" placeholder="${pt ? 'EX: AQ42' : 'E.G. AQ42'}">
            <button type="button" class="shop-btn" id="coop-join-btn">${pt ? 'ENTRAR NA SALA' : 'JOIN ROOM'}</button>
            <button type="button" class="shop-btn" id="coop-refresh-btn">${pt ? 'ATUALIZAR' : 'REFRESH'}</button>
          </div>
        </div>
        <div class="inv-sec-title">${pt ? 'SALAS ONLINE · SÃO PAULO' : 'ONLINE ROOMS · SÃO PAULO'}</div>
        <div class="coop-rooms">${buildRoomsHtml(pt)}</div>
      `;

      const nickIn = body.querySelector('#coop-nick-in');
      nickIn?.addEventListener('input', () => {
        const clean = String(nickIn.value || '').replace(/[^\w\sÀ-ÿ.-]/g, '').slice(0, 16);
        if (clean.trim()) nickname = clean.trim();
      });
      nickIn?.addEventListener('change', () => saveNickname(nickIn.value));
      nickIn?.addEventListener('keydown', (e) => e.stopPropagation());

      const codeIn = body.querySelector('#coop-code-in');
      codeIn?.addEventListener('keydown', (e) => e.stopPropagation());

      body.querySelector('#coop-create-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        saveNickname(nickIn?.value || nickname);
        createRoom();
        lastSoundCb?.('ui_ok');
      });

      body.querySelector('#coop-join-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        saveNickname(nickIn?.value || nickname);
        joinRoom(codeIn?.value || '');
        lastSoundCb?.('ui_ok');
      });

      body.querySelector('#coop-refresh-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lanConnected) lanSend({ type: 'list_rooms' });
        if (sbConnected && sbLobbyJoined) {
          sbSend('realtime:hc_lobby_v1', 'broadcast', {
            type: 'broadcast', event: 'sb_ping', payload: { from: myUid, t: performance.now() }
          });
          sbSend('realtime:hc_lobby_v1', 'broadcast', {
            type: 'broadcast', event: 'lobby', payload: { type: 'lobby_query', from: myUid }
          });
        }
        renderCoop(container, onSound);
        lastSoundCb?.('ui_tap');
      });

      bindJoinRoomButtons(body);
    } else {
      const hostNow = currentRoom.hostId === myId;
      const players = currentRoom.players || [];
      const shop = window.__HC_SHOP;
      let slotsHtml = '';
      for (let i = 0; i < 4; i++) {
        const pl = players[i];
        if (pl) {
          const prev = shop?.getSkinPreview?.(pl.skin) || '';
          const imgHtml = prev.startsWith('<') ? prev : `<img class="skin3d-img" src="${prev}" alt="" draggable="false">`;
          const skObj = shop?.getSkinById?.(pl.skin);
          const skName = skObj ? (pt ? skObj.namePt : skObj.nameEn) : pl.skin;
          const rtc = rtcPeers.get(pl.id);
          const p2pOk = rtc?.fastDc?.readyState === 'open';
          const routeTag = pl.id === myId ? '' : (p2pOk ? ` · P2P ${rtc.pingMs ?? ''}ms` : ' · SP');
          slotsHtml += `
            <div class="coop-slot filled ${pl.id === myId ? 'me' : ''}">
              <div class="ico-wrap sm">${imgHtml}</div>
              <div class="coop-slot-info">
                <div class="shop-nm">${pl.name}</div>
                <div class="shop-tx">${skName}${routeTag}</div>
              </div>
              <span class="inv-badge">${pl.id === currentRoom.hostId ? 'HOST' : pl.id === myId ? (pt ? 'VOCÊ' : 'YOU') : `P${i + 1}`}</span>
            </div>
          `;
        } else {
          slotsHtml += `
            <div class="coop-slot empty">
              <div class="slot-empty">${pt ? `SLOT ${i + 1} · AGUARDANDO AMIGO...` : `SLOT ${i + 1} · WAITING FOR FRIEND...`}</div>
            </div>
          `;
        }
      }

      body.innerHTML = `
        <div class="coop-top">${statusBadge}${pingPill}</div>
        ${routesHtml}
        ${errHtml}
        <div class="coop-room-banner">
          <div>
            <span class="coop-lbl">${pt ? 'CÓDIGO DA SALA (PASSE PARA OS AMIGOS)' : 'ROOM CODE (SHARE WITH FRIENDS)'}</span>
            <strong class="coop-big-code">${currentRoom.code}</strong>
          </div>
          <div class="coop-room-actions">
            <button type="button" class="shop-btn" id="coop-copy-btn">${pt ? 'COPIAR CÓDIGO' : 'COPY CODE'}</button>
            <button type="button" class="shop-btn dis-red" id="coop-leave-btn">${pt ? 'SAIR DA SALA' : 'LEAVE ROOM'}</button>
          </div>
        </div>
        <div class="inv-sec-title">${pt ? `ESQUADRÃO (${players.length}/4 JOGADORES)` : `SQUAD (${players.length}/4 PLAYERS)`}</div>
        <div class="coop-squad">${slotsHtml}</div>
        <div class="coop-start-wrap">
          ${hostNow
            ? `<button type="button" class="shop-btn eq big" id="coop-start-btn">${pt ? '▶ INICIAR MISSÃO COOP' : '▶ START CO-OP MISSION'}</button>`
            : `<div class="coop-wait">${pt ? 'Aguardando o HOST iniciar a missão...' : 'Waiting for the HOST to start the mission...'}</div>`}
        </div>
      `;

      body.querySelector('#coop-copy-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
        e.target.textContent = pt ? 'COPIADO ✓' : 'COPIED ✓';
        lastSoundCb?.('ui_ok');
      });

      body.querySelector('#coop-leave-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        leaveRoom();
        lastSoundCb?.('ui_tap');
      });

      body.querySelector('#coop-start-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        startMission();
        lastSoundCb?.('implant');
      });
    }

    body.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setRoutePref(btn.dataset.route || 'auto');
        if (sbConnected && sbLobbyJoined) {
          sbSend('realtime:hc_lobby_v1', 'broadcast', {
            type: 'broadcast', event: 'sb_ping', payload: { from: myUid, t: performance.now() }
          });
        }
        lastSoundCb?.('ui_tap');
      });
    });
  }

  // =========================================================================
  // CO-OP TAB SCOREBOARD (PLAYERS, SCORE, KILLS, WEAPON, HP, LIVE PING)
  // =========================================================================
  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function ensureTabStyles() {
    if (tabStyleDone || !document?.head) return;
    tabStyleDone = true;
    const st = document.createElement('style');
    st.id = 'hc-coop-tab-style';
    st.textContent = `
      #hc-coop-tab{position:fixed;inset:0;z-index:9500;display:none;align-items:center;justify-content:center;background:rgba(3,9,9,.56);backdrop-filter:blur(5px);pointer-events:none;font-family:'Share Tech Mono',monospace;color:#dff7ee}
      #hc-coop-tab.on{display:flex}
      .hc-tab-card{width:min(740px,92vw);background:linear-gradient(180deg,rgba(7,20,18,.96),rgba(4,12,11,.97));border:1px solid rgba(134,255,190,.38);box-shadow:0 18px 60px rgba(0,0,0,.72),inset 0 0 28px rgba(83,238,255,.08);padding:18px 22px;border-radius:6px}
      .hc-tab-hdr{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(134,255,190,.2);padding-bottom:10px;margin-bottom:12px}
      .hc-tab-title{font-family:'Chakra Petch',sans-serif;font-weight:700;font-size:18px;letter-spacing:.12em;color:#86ffbe}
      .hc-tab-meta{font-size:12px;color:#9bc4b6;letter-spacing:.08em}
      .hc-tab-tbl{width:100%;border-collapse:collapse;font-size:13px}
      .hc-tab-tbl th{text-align:left;font-size:11px;letter-spacing:.12em;color:#7ca89a;padding:6px 8px;border-bottom:1px solid rgba(134,255,190,.16);font-weight:400}
      .hc-tab-tbl th.num,.hc-tab-tbl td.num{text-align:right}
      .hc-tab-tbl td{padding:9px 8px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:middle}
      .hc-tab-row.me{background:rgba(134,255,190,.09)}
      .hc-tab-row.dead{opacity:.62}
      .hc-tab-nm{display:flex;align-items:center;gap:8px;font-family:'Chakra Petch',sans-serif;font-weight:700;font-size:14px}
      .hc-tab-dot{width:9px;height:9px;border-radius:50%;flex:none;box-shadow:0 0 8px currentColor}
      .hc-tab-tag{font-family:'Share Tech Mono',monospace;font-size:10px;padding:1px 5px;border-radius:3px;border:1px solid rgba(134,255,190,.45);color:#86ffbe;letter-spacing:.08em}
      .hc-tab-tag.host{border-color:rgba(255,210,77,.65);color:#ffd24d}
      .hc-tab-hp{display:inline-flex;align-items:center;gap:7px}
      .hc-tab-bar{width:64px;height:5px;background:rgba(255,255,255,.12);border-radius:2px;overflow:hidden}
      .hc-tab-bar i{display:block;height:100%}
      .hc-tab-ping{display:inline-block;padding:2px 7px;border-radius:3px;font-size:12px;border:1px solid rgba(255,255,255,.15)}
      .hc-tab-ping.good{color:#6effbe;border-color:rgba(110,255,190,.4);background:rgba(110,255,190,.08)}
      .hc-tab-ping.mid{color:#ffd24d;border-color:rgba(255,210,77,.45);background:rgba(255,210,77,.08)}
      .hc-tab-ping.bad{color:#ff5c77;border-color:rgba(255,92,119,.45);background:rgba(255,92,119,.1)}
      .hc-tab-foot{margin-top:10px;display:flex;justify-content:space-between;font-size:11px;color:#7ca89a;letter-spacing:.08em}
    `;
    document.head.appendChild(st);
  }

  function getScoreboardRows() {
    const shop = window.__HC_SHOP;
    const badge = getBestRouteInfo();
    const lp = lastLvRef?.player;
    const myDepth = lastLvRef?.depth || currentRoom?.floor || 1;
    const rows = [];

    const selfSt = playerScoreboard.get(myId) || { kills: 0, score: 0 };
    rows.push({
      id: myId,
      name: nickname,
      isSelf: true,
      isHost: currentRoom?.hostId === myId,
      skin: getMySkinId(),
      gun: (lp?.gun || 'hornet').toUpperCase(),
      hp: Math.max(0, Math.round(lp?.hp ?? 100)),
      maxHp: Math.max(1, Math.round(lp?.maxHp ?? 100)),
      alive: lp ? !!lp.alive : true,
      paused: isLocalPaused(),
      floor: myDepth,
      kills: selfSt.kills,
      score: selfSt.score,
      ping: badge.ping
    });

    for (const p of peers.values()) {
      const st = playerScoreboard.get(p.id) || { kills: 0, score: 0 };
      const pPing = typeof p.ping === 'number'
        ? p.ping
        : (p.id && rtcPeers.get(p.id)?.pingMs != null ? rtcPeers.get(p.id).pingMs : badge.ping);
      rows.push({
        id: p.id,
        name: p.name,
        isSelf: false,
        isHost: currentRoom?.hostId === p.id,
        skin: p.skin || 'rin_classic',
        gun: (p.gun || 'hornet').toUpperCase(),
        hp: Math.max(0, Math.round(p.hp ?? 100)),
        maxHp: Math.max(1, Math.round(p.maxHp ?? 100)),
        alive: p.alive !== false,
        paused: !!p.paused,
        floor: p.floor || myDepth,
        kills: st.kills,
        score: st.score,
        ping: pPing
      });
    }

    rows.sort((a, b) => (b.score - a.score) || (b.kills - a.kills) || (a.isSelf ? -1 : 1));
    for (const r of rows) {
      r.color = shop?.getSkinById?.(r.skin)?.portraitGlow || '#86ffbe';
    }
    return rows;
  }

  function renderTabScoreboard() {
    if (!tabOpen || !inCoopMatch) return;
    ensureTabStyles();
    if (!tabEl || !document.body.contains(tabEl)) {
      tabEl = document.createElement('div');
      tabEl.id = 'hc-coop-tab';
      document.body.appendChild(tabEl);
    }
    tabEl.classList.add('on');
    const pt = isPt();
    const rows = getScoreboardRows();
    const teamScore = Math.round(lastLvRef?.score || rows.reduce((s, r) => s + r.score, 0));
    const roomCode = currentRoom?.code || '---';
    const floor = lastLvRef?.depth || currentRoom?.floor || 1;
    const badge = getBestRouteInfo();

    const rowsHtml = rows.map((r) => {
      const pct = Math.max(0, Math.min(100, Math.round((r.hp / r.maxHp) * 100)));
      const hpCol = pct > 50 ? '#6effbe' : pct > 25 ? '#ffd24d' : '#ff4d66';
      const pCls = r.ping == null ? '' : r.ping < 45 ? 'good' : r.ping < 100 ? 'mid' : 'bad';
      const pTxt = r.ping != null ? `${r.ping} ms` : '—';
      const tags = (r.isHost ? `<span class="hc-tab-tag host">HOST</span>` : '')
        + (r.isSelf ? `<span class="hc-tab-tag">${pt ? 'VOCÊ' : 'YOU'}</span>` : '');
      const statusTxt = !r.alive
        ? (pt ? 'ABATIDO' : 'DOWN')
        : r.paused
          ? (pt ? 'PAUSADO' : 'PAUSED')
          : `B${r.floor} · ${r.gun}`;
      return `
        <tr class="hc-tab-row${r.isSelf ? ' me' : ''}${r.alive ? '' : ' dead'}">
          <td><div class="hc-tab-nm"><span class="hc-tab-dot" style="color:${r.color};background:${r.color}"></span><span>${escHtml(r.name)}</span>${tags}</div></td>
          <td>${statusTxt}</td>
          <td><div class="hc-tab-hp"><span class="hc-tab-bar"><i style="width:${pct}%;background:${hpCol}"></i></span><span>${r.hp}/${r.maxHp}</span></div></td>
          <td class="num"><b>${r.kills}</b></td>
          <td class="num"><b>${String(r.score).padStart(6, '0')}</b></td>
          <td class="num"><span class="hc-tab-ping ${pCls}">${pTxt}</span></td>
        </tr>
      `;
    }).join('');

    tabEl.innerHTML = `
      <div class="hc-tab-card">
        <div class="hc-tab-hdr">
          <div class="hc-tab-title">${pt ? 'PLACAR DO ESQUADRÃO CO-OP' : 'CO-OP SQUAD SCOREBOARD'}</div>
          <div class="hc-tab-meta">${pt ? 'SALA' : 'ROOM'} ${escHtml(roomCode)} · B${floor} · ${rows.length}/4</div>
        </div>
        <table class="hc-tab-tbl">
          <thead>
            <tr>
              <th>${pt ? 'JOGADOR' : 'PLAYER'}</th>
              <th>${pt ? 'STATUS' : 'STATUS'}</th>
              <th>${pt ? 'VIDA' : 'HP'}</th>
              <th class="num">${pt ? 'ABATES' : 'KILLS'}</th>
              <th class="num">${pt ? 'PONTOS' : 'SCORE'}</th>
              <th class="num">PING</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div class="hc-tab-foot">
          <span>${pt ? 'PONTUAÇÃO TOTAL DA EQUIPE' : 'TEAM TOTAL SCORE'}: <b>${String(teamScore).padStart(6, '0')}</b></span>
          <span>${badge.label} · ${pt ? 'SOLTE [TAB] PARA FECHAR' : 'RELEASE [TAB] TO CLOSE'}</span>
        </div>
      </div>
    `;
  }

  function setTabVisible(open) {
    const next = !!(open && inCoopMatch);
    tabOpen = next;
    if (next) {
      renderTabScoreboard();
    } else if (tabEl) {
      tabEl.classList.remove('on');
    }
  }

  window.addEventListener?.('keydown', (e) => {
    if (!inCoopMatch) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const revCode = getReviveKey().code;
    if (e.code === revCode || (revCode === 'KeyG' && (e.key === 'g' || e.key === 'G'))) {
      if (!e.repeat && tryReviveNearest(lastLvRef)) {
        e._hcRevived = true;
        e.stopImmediatePropagation();
      }
      return;
    }
    if (e.code !== 'Tab') return;
    e.preventDefault();
    if (!tabOpen) setTabVisible(true);
  });
  window.addEventListener?.('keyup', (e) => {
    if (e.code === 'Tab' && tabOpen) setTabVisible(false);
  });
  window.addEventListener?.('blur', () => {
    if (tabOpen) setTabVisible(false);
  });

  function connect() {
    connectSupabase();
    connectLan();
    if (!pingTimer) {
      pingTimer = setInterval(() => {
        if (lanConnected) lanSend({ type: 'lan_ping', t: performance.now() });
        if (sbConnected && sbLobbyJoined) {
          sbSend('realtime:hc_lobby_v1', 'broadcast', {
            type: 'broadcast', event: 'sb_ping', payload: { from: myUid, t: performance.now() }
          });
          if (currentRoom && activeTransport === 'supabase' && currentRoom.hostId === myUid) {
            trackSbLobbyRoom();
          }
        }
        if (sbConnected && sbRoomTopic) {
          trackSbRoomPresence('roster_pong');
          rebuildSbRoomFromPresences();
        }
        for (const rtc of rtcPeers.values()) {
          if (rtc.fastDc && rtc.fastDc.readyState === 'open') {
            try { rtc.fastDc.send(JSON.stringify({ type: 'p2p_ping', t: performance.now() })); } catch {}
          }
        }
      }, 2500);
    }
  }

  setTimeout(connect, 250);

  window.__HC_COOP = {
    SB_URL,
    get active() { return inCoopMatch; },
    get connected() { return sbConnected || lanConnected; },
    get isHost() { return isHost(); },
    get isGuest() { return isGuest(); },
    get guestLockInfo() { return guestLockInfo; },
    get guestBlitzLeft() { return guestBlitzLeft; },
    get room() { return currentRoom; },
    get peers() { return peers; },
    get nickname() { return nickname; },
    get routeInfo() { return getBestRouteInfo(); },
    setEngineRefs,
    setCallbacks({ onStartMatch, onImplantSync, onFloorSync, onWonSync }) {
      onStartMatchCb = onStartMatch;
      onImplantSyncCb = onImplantSync || null;
      onFloorSyncCb = onFloorSync;
      onWonSyncCb = onWonSync || null;
    },
    connect,
    createRoom,
    joinRoom,
    leaveRoom,
    startMission,
    restartMatch,
    setRoutePref,
    saveNickname,
    getAllPlayers,
    hasLivingTeammate,
    onFloorSetup,
    onStartSolo,
    onQuitToTitle,
    startImplantPhase,
    submitImplantChoice,
    isWaitingImplant: (fl) => waitingImplantFloor === fl,
    clearImplantBarrier,
    notifyFloor,
    notifyWon,
    notifyHostPickupTaken,
    notifyHostWeaponSwap,
    requestWeaponSwap,
    hasNearbyDownedPeer: (lv = lastLvRef) => !!(inCoopMatch && lv?.player?.alive && getNearestDownedPeer(lv, REVIVE_RANGE)),
    sendFire,
    sendHitFoe,
    sendSkill,
    sendFoeBullet,
    sendPropBreak,
    sendBanner,
    applyGuestFrame,
    tick,
    drawPeers,
    updateNameplates,
    clearNameplates,
    reviveNearest: () => tryReviveNearest(lastLvRef),
    getPeerRadarDots(floor) {
      if (!inCoopMatch) return [];
      const shop = window.__HC_SHOP;
      const f = floor || lastLvRef?.depth || 1;
      const out = [];
      for (const p of peers.values()) {
        if (p.floor !== f) continue;
        const sk = shop?.getSkinById?.(p.skin || 'rin_classic');
        out.push({
          x: p.x, z: p.z, yaw: p.yaw || 0,
          alive: p.alive !== false,
          paused: !!p.paused,
          name: p.name,
          col: sk?.portraitGlow || '#53eeff'
        });
      }
      return out;
    },
    getScoreboard: getScoreboardRows,
    setTabVisible,
    renderCoop
  };
})();
