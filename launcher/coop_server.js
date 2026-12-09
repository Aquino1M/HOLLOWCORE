#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.env.PORT || process.argv[2] || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const GAME_DIR = path.resolve(__dirname, '..', 'game');
const MAX_PLAYERS = 4;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.ico': 'image/x-icon'
};

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return '127.0.0.1';
}

// --- Minimal RFC 6455 WebSocket framing (zero dependencies) ---
function encodeWsFrame(str, opcode = 0x1) {
  const payload = Buffer.isBuffer(str) ? str : Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function attachWs(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);
  let closed = false;
  socket.setNoDelay(true);

  const client = {
    send(obj) {
      if (closed || socket.destroyed) return;
      try {
        const data = typeof obj === 'string' ? obj : JSON.stringify(obj);
        socket.write(encodeWsFrame(data, 0x1));
      } catch {}
    },
    close() {
      if (closed) return;
      closed = true;
      try { socket.write(encodeWsFrame(Buffer.alloc(0), 0x8)); } catch {}
      try { socket.end(); } catch {}
    }
  };

  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let off = 2;

      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        off = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        off = 10;
      }

      if (payloadLen > 256 * 1024) {
        client.close();
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (buf.length < off + maskLen + payloadLen) return;

      let payload = buf.subarray(off + maskLen, off + maskLen + payloadLen);
      if (masked) {
        const mask = buf.subarray(off, off + 4);
        const unmasked = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ mask[i & 3];
        }
        payload = unmasked;
      }
      buf = buf.subarray(off + maskLen + payloadLen);

      if (opcode === 0x8) {
        client.close();
        onClose();
        return;
      } else if (opcode === 0x9) {
        // Ping -> Pong
        try { socket.write(encodeWsFrame(payload, 0xA)); } catch {}
      } else if (opcode === 0x1) {
        try {
          const msg = JSON.parse(payload.toString('utf8'));
          onMessage(msg);
        } catch {}
      }
    }
  });

  const handleEnd = () => {
    if (closed) return;
    closed = true;
    onClose();
  };
  socket.on('close', handleEnd);
  socket.on('error', handleEnd);
  return client;
}

// --- Room & Multiplayer State (up to 4 players per room) ---
let nextClientId = 1;
const clients = new Map(); // id -> { id, ws, name, skin, roomCode, state }
const rooms = new Map();   // code -> { code, hostId, seed, floor, started, players: Map<id, client> }

function genRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sanitizeName(name, fallbackId) {
  const clean = String(name || '').replace(/[^\w\sÀ-ÿ.-]/g, '').trim().slice(0, 16);
  return clean || `OPERATIVO-${fallbackId}`;
}

function roomSummary(room) {
  const host = room.players.get(room.hostId);
  return {
    code: room.code,
    hostName: host ? host.name : 'HOST',
    count: room.players.size,
    max: MAX_PLAYERS,
    started: room.started,
    floor: room.floor
  };
}

function roomSnapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    started: room.started,
    seed: room.seed,
    floor: room.floor,
    max: MAX_PLAYERS,
    players: Array.from(room.players.values()).map((c) => ({
      id: c.id,
      name: c.name,
      skin: c.skin,
      state: c.state || null
    }))
  };
}

function broadcastRoomList() {
  const list = Array.from(rooms.values()).map(roomSummary);
  const payload = JSON.stringify({ type: 'rooms', rooms: list });
  for (const c of clients.values()) {
    if (!c.roomCode) c.ws.send(payload);
  }
}

function broadcastToRoom(room, obj, exceptId = null) {
  const payload = typeof obj === 'string' ? obj : JSON.stringify(obj);
  for (const c of room.players.values()) {
    if (c.id !== exceptId) c.ws.send(payload);
  }
}

function leaveCurrentRoom(c) {
  if (!c.roomCode) return;
  const room = rooms.get(c.roomCode);
  c.roomCode = null;
  c.state = null;
  if (!room) return;
  room.players.delete(c.id);
  if (room.players.size === 0) {
    rooms.delete(room.code);
  } else {
    if (room.hostId === c.id) {
      room.hostId = room.players.keys().next().value;
    }
    broadcastToRoom(room, { type: 'peer_left', id: c.id });
    broadcastToRoom(room, { type: 'room_update', room: roomSnapshot(room) });
  }
  broadcastRoomList();
}

function handleClientMsg(c, msg) {
  if (!msg || typeof msg.type !== 'string') return;

  switch (msg.type) {
    case 'lan_ping': {
      c.ws.send({ type: 'lan_pong', t: msg.t });
      break;
    }

    case 'profile': {
      c.name = sanitizeName(msg.name, c.id);
      if (typeof msg.skin === 'string') c.skin = msg.skin.slice(0, 24);
      if (c.roomCode) {
        const room = rooms.get(c.roomCode);
        if (room) broadcastToRoom(room, { type: 'room_update', room: roomSnapshot(room) });
      }
      break;
    }

    case 'list_rooms': {
      c.ws.send({ type: 'rooms', rooms: Array.from(rooms.values()).map(roomSummary) });
      break;
    }

    case 'create_room': {
      leaveCurrentRoom(c);
      c.name = sanitizeName(msg.name ?? c.name, c.id);
      if (typeof msg.skin === 'string') c.skin = msg.skin.slice(0, 24);
      const code = genRoomCode();
      const room = {
        code,
        hostId: c.id,
        seed: Math.floor(Math.random() * 1e9),
        floor: 1,
        started: false,
        players: new Map([[c.id, c]])
      };
      rooms.set(code, room);
      c.roomCode = code;
      c.ws.send({ type: 'room_joined', room: roomSnapshot(room) });
      broadcastRoomList();
      break;
    }

    case 'join_room': {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        c.ws.send({ type: 'error', code: 'NOT_FOUND', message: 'Sala não encontrada.' });
        return;
      }
      if (room.players.size >= MAX_PLAYERS && !room.players.has(c.id)) {
        c.ws.send({ type: 'error', code: 'FULL', message: 'Sala cheia (4/4).' });
        return;
      }
      leaveCurrentRoom(c);
      c.name = sanitizeName(msg.name ?? c.name, c.id);
      if (typeof msg.skin === 'string') c.skin = msg.skin.slice(0, 24);
      room.players.set(c.id, c);
      c.roomCode = code;
      c.ws.send({ type: 'room_joined', room: roomSnapshot(room) });
      broadcastToRoom(room, { type: 'room_update', room: roomSnapshot(room) }, c.id);
      if (room.started) {
        // Allow seamless join into active match on the shared seed & floor!
        c.ws.send({
          type: 'start',
          seed: room.seed,
          floor: room.floor,
          room: roomSnapshot(room)
        });
      }
      broadcastRoomList();
      break;
    }

    case 'leave_room': {
      leaveCurrentRoom(c);
      c.ws.send({ type: 'left_room' });
      break;
    }

    case 'start_game': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room || room.hostId !== c.id) return;
      room.seed = Number.isFinite(msg.seed) ? msg.seed : Math.floor(Math.random() * 1e9);
      room.floor = 1;
      room.started = true;
      for (const p of room.players.values()) p.state = null;
      broadcastToRoom(room, {
        type: 'start',
        seed: room.seed,
        floor: room.floor,
        room: roomSnapshot(room)
      });
      broadcastRoomList();
      break;
    }

    case 'state': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      c.state = {
        x: Number(msg.x) || 0,
        z: Number(msg.z) || 0,
        yaw: Number(msg.yaw) || 0,
        vx: Number(msg.vx) || 0,
        vz: Number(msg.vz) || 0,
        hp: Number(msg.hp) || 0,
        maxHp: Number(msg.maxHp) || 100,
        gun: String(msg.gun || 'hornet'),
        skin: String(msg.skin || c.skin || 'rin_classic'),
        roll: Number(msg.roll ?? -1),
        alive: !!msg.alive,
        floor: Number(msg.floor) || room.floor
      };
      c.skin = c.state.skin;
      broadcastToRoom(room, {
        type: 'peer_state',
        id: c.id,
        name: c.name,
        s: c.state
      }, c.id);
      break;
    }

    case 'fire': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      broadcastToRoom(room, {
        type: 'peer_fire',
        id: c.id,
        fx: msg.fx, fy: msg.fy, fz: msg.fz,
        ex: msg.ex, ey: msg.ey, ez: msg.ez,
        gun: msg.gun,
        tracer: msg.tracer,
        hitWall: !!msg.hitWall,
        nx: msg.nx || 0, ny: msg.ny || 1, nz: msg.nz || 0,
        floor: msg.floor || room.floor
      }, c.id);
      break;
    }

    case 'hit_foe': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      // Route Guest damage directly to the authoritative Host (with exact enemy netId!)
      const host = room.players.get(room.hostId);
      if (host && host.id !== c.id) {
        host.ws.send({
          type: 'peer_hit_foe',
          id: c.id,
          nid: msg.nid,
          fx: msg.fx,
          fz: msg.fz,
          dmg: msg.dmg,
          dx: msg.dx || 0,
          dz: msg.dz || 0,
          floor: msg.floor || room.floor
        });
      }
      break;
    }

    case 'world_snap': {
      // Host-authoritative 20Hz snapshot of foes, doors, pickups, lockdown, waves, blitz, objective & shared score
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room || room.hostId !== c.id) return;
      broadcastToRoom(room, {
        type: 'world_snap',
        floor: msg.floor || room.floor,
        foes: msg.foes,
        doors: msg.doors,
        pickups: msg.pickups,
        rooms: msg.rooms,
        lock: msg.lock,
        blitz: msg.blitz,
        score: msg.score,
        obj: msg.obj,
        lift: !!msg.lift,
        gens: msg.gens || 0,
        keycard: !!msg.keycard
      }, c.id);
      break;
    }

    case 'foe_bullet': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room || room.hostId !== c.id) return;
      broadcastToRoom(room, {
        type: 'foe_bullet',
        floor: msg.floor || room.floor,
        x: msg.x, y: msg.y, z: msg.z,
        dx: msg.dx, dz: msg.dz,
        opt: msg.opt
      }, c.id);
      break;
    }

    case 'claim_pickup': {
      // Guest asks Host to atomically claim pickup pid
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      const host = room.players.get(room.hostId);
      if (host && host.id !== c.id) {
        host.ws.send({
          type: 'claim_pickup',
          from: c.id,
          pid: msg.pid,
          floor: msg.floor || room.floor
        });
      }
      break;
    }

    case 'pickup_granted': {
      // Host confirms atomic winner of pickup pid -> vanishes immediately on ALL screens!
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room || room.hostId !== c.id) return;
      broadcastToRoom(room, {
        type: 'pickup_granted',
        pid: msg.pid,
        by: msg.by,
        kind: msg.kind,
        floor: msg.floor || room.floor
      });
      break;
    }

    case 'prop_break': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      broadcastToRoom(room, {
        type: 'prop_break',
        id: c.id,
        idx: msg.idx,
        x: msg.x, y: msg.y, z: msg.z,
        f: msg.f,
        floor: msg.floor || room.floor
      }, c.id);
      break;
    }

    case 'banner': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room || room.hostId !== c.id) return;
      broadcastToRoom(room, {
        type: 'peer_banner',
        title: msg.title,
        tone: msg.tone,
        sub: msg.sub,
        floor: msg.floor || room.floor
      }, c.id);
      break;
    }

    case 'skill': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      broadcastToRoom(room, {
        type: 'peer_skill',
        id: c.id,
        powerId: msg.powerId,
        slot: msg.slot,
        x: msg.x, z: msg.z, yaw: msg.yaw,
        floor: msg.floor || room.floor
      }, c.id);
      break;
    }

    case 'floor': {
      if (!c.roomCode) return;
      const room = rooms.get(c.roomCode);
      if (!room) return;
      const f = Number(msg.floor) || 1;
      if (f > room.floor) {
        room.floor = f;
        broadcastToRoom(room, { type: 'peer_floor', id: c.id, floor: f }, c.id);
      }
      break;
    }
  }
}

// --- HTTP Static + Info API + WebSocket Upgrade ---
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/api/info') {
    const info = {
      ip: getLanIp(),
      port: server.address()?.port || PORT,
      maxPlayers: MAX_PLAYERS,
      rooms: Array.from(rooms.values()).map(roomSummary)
    };
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*'
    });
    return res.end(JSON.stringify(info));
  }

  let filePath = path.resolve(GAME_DIR, urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
  if (!filePath.startsWith(GAME_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=3600'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  const id = nextClientId++;
  const clientObj = {
    id,
    ws: null,
    name: `OPERATIVO-${id}`,
    skin: 'rin_classic',
    roomCode: null,
    state: null
  };

  clientObj.ws = attachWs(
    socket,
    (msg) => handleClientMsg(clientObj, msg),
    () => {
      leaveCurrentRoom(clientObj);
      clients.delete(id);
    }
  );
  clients.set(id, clientObj);

  clientObj.ws.send({
    type: 'welcome',
    id,
    ip: getLanIp(),
    port: server.address()?.port || PORT,
    maxPlayers: MAX_PLAYERS,
    rooms: Array.from(rooms.values()).map(roomSummary)
  });
});

// Keepalive ping every 20s to detect dead sockets cleanly
const pingTimer = setInterval(() => {
  const frame = encodeWsFrame(Buffer.alloc(0), 0x9);
  for (const c of clients.values()) {
    // Clients respond with pong automatically via browser WS stack
    try { c.ws && c.ws.send({ type: 'ping' }); } catch {}
  }
}, 20000);
pingTimer.unref();

server.listen(PORT, HOST, () => {
  const actualPort = server.address().port;
  const ip = getLanIp();
  console.log(`[COOP] HOLLOWCORE GRUPO AQUINO Server ativo!`);
  console.log(`[COOP] Local: http://127.0.0.1:${actualPort}`);
  console.log(`[COOP] Rede/LAN (para amigos): http://${ip}:${actualPort}`);
});
