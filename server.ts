import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AIRCRAFT_BY_ID,
  DEFAULT_AIRCRAFT_ID,
  isValidAircraftId,
} from './src/game/aircraftCatalog.ts';
import { groundHeightAt } from './src/game/terrain.ts';
import type {
  ClientToServerMsg,
  FlareSpawnPayload,
  MissileNetSnapshot,
  MultiplayerLivery,
  PlayerNetSnapshot,
  ServerToClientMsg,
} from './src/game/multiplayerTypes.ts';
import type { AircraftClass } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const LIVERIES: MultiplayerLivery[] = [
  'ally1',
  'ally2',
  'crimson',
  'gold',
  'arctic',
  'obsidian',
];

const RESPAWN_DELAY_MS = 3500;

interface ServerPlayer {
  id: string;
  ws: WebSocket;
  name: string;
  livery: MultiplayerLivery;
  aircraftClass: AircraftClass;
  slotIndex: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  roll: number;
  speed: number;
  mach: number;
  afterburner: boolean;
  barrelRollDir: -1 | 0 | 1;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnAt: number;
  bullets: number;
  maxBullets: number;
  missiles: number;
  maxMissiles: number;
  flares: number;
  maxFlares: number;
  lastBulletAt: number;
  lastMissileAt: number;
  lastFlareAt: number;
  lastRearmAt: number;
  lastAbilityAt: number;
  cloakUntil: number;
  rapidFireUntil: number;
  kills: number;
  deaths: number;
  score: number;
}

interface ServerBullet {
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

interface ServerFlare {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface ServerMissile {
  id: string;
  ownerId: string;
  targetId: string | null;
  decoyFlareId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  life: number;
  damage: number;
}

interface RoomState {
  id: string;
  players: Map<string, ServerPlayer>;
  bullets: ServerBullet[];
  flares: ServerFlare[];
  missiles: ServerMissile[];
  nextSlot: number;
  lastSnapshotAt: number;
}

const rooms = new Map<string, RoomState>();
let nextEntityCounter = 1;

function sanitizeRoomId(raw: string | undefined): string {
  const cleaned = (raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
  return cleaned || 'ALPHA-1';
}

function sanitizeCallsign(raw: string | undefined, fallbackNum: number): string {
  const cleaned = (raw ?? '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned || `Pilot-${fallbackNum}`;
}

function sanitizeAircraftClass(raw: string | undefined): AircraftClass {
  if (isValidAircraftId(raw)) return raw;
  return DEFAULT_AIRCRAFT_ID;
}

function pickSpawn(slotIndex: number): {
  x: number;
  y: number;
  z: number;
  heading: number;
} {
  const angle = (slotIndex * 2.399963) % (Math.PI * 2); // golden-angle spacing
  const radius = 175 + (slotIndex % 3) * 32;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const y = Math.max(groundHeightAt(x, z) + 22, 34);
  const heading = Math.atan2(x, z); // facing inward toward (0,0) since forward = (-sin(h), 0, -cos(h))
  return { x, y, z, heading };
}

function distToSegmentSq(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq <= 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    const dz = pz - az;
    return dx * dx + dy * dy + dz * dz;
  }
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

function toPlayerSnapshot(p: ServerPlayer, now: number): PlayerNetSnapshot {
  return {
    id: p.id,
    name: p.name,
    livery: p.livery,
    aircraftClass: p.aircraftClass,
    x: Number(p.x.toFixed(2)),
    y: Number(p.y.toFixed(2)),
    z: Number(p.z.toFixed(2)),
    heading: Number(p.heading.toFixed(4)),
    pitch: Number(p.pitch.toFixed(4)),
    roll: Number(p.roll.toFixed(4)),
    speed: Number(p.speed.toFixed(2)),
    mach: Number(p.mach.toFixed(2)),
    afterburner: p.afterburner,
    barrelRollDir: p.barrelRollDir,
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    alive: p.alive,
    respawnInSec: p.alive ? 0 : Math.max(0, Number(((p.respawnAt - now) / 1000).toFixed(1))),
    kills: p.kills,
    deaths: p.deaths,
    score: p.score,
  };
}

function toMissileSnapshot(m: ServerMissile): MissileNetSnapshot {
  return {
    id: m.id,
    ownerId: m.ownerId,
    targetId: m.targetId,
    decoyed: m.decoyFlareId !== null,
    x: Number(m.x.toFixed(2)),
    y: Number(m.y.toFixed(2)),
    z: Number(m.z.toFixed(2)),
    vx: Number(m.vx.toFixed(2)),
    vy: Number(m.vy.toFixed(2)),
    vz: Number(m.vz.toFixed(2)),
  };
}

function sendMsg(ws: WebSocket, msg: ServerToClientMsg): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(
  room: RoomState,
  msg: ServerToClientMsg,
  excludePlayerId?: string,
): void {
  const raw = JSON.stringify(msg);
  for (const player of room.players.values()) {
    if (excludePlayerId && player.id === excludePlayerId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(raw);
    }
  }
}

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      id: roomId,
      players: new Map(),
      bullets: [],
      flares: [],
      missiles: [],
      nextSlot: 0,
      lastSnapshotAt: 0,
    };
    rooms.set(roomId, room);
  }
  return room;
}

function applyDamage(
  room: RoomState,
  attackerId: string,
  victim: ServerPlayer,
  damage: number,
  weapon: 'gun' | 'missile',
  now: number,
): void {
  if (!victim.alive) return;
  const effectiveDamage =
    now < victim.cloakUntil ? Math.max(1, Math.round(damage * 0.5)) : damage;
  victim.hp = Math.max(0, victim.hp - effectiveDamage);

  broadcastRoom(room, {
    type: 'hit_event',
    attackerId,
    victimId: victim.id,
    damage: effectiveDamage,
  });

  if (victim.hp <= 0) {
    victim.alive = false;
    victim.deaths += 1;
    victim.respawnAt = now + RESPAWN_DELAY_MS;

    const attacker = room.players.get(attackerId);
    if (attacker && attacker.id !== victim.id) {
      attacker.kills += 1;
      attacker.score += weapon === 'missile' ? 400 : 300;
    }

    broadcastRoom(room, {
      type: 'explosion',
      x: victim.x,
      y: victim.y,
      z: victim.z,
      scale: 1.85,
    });

    broadcastRoom(room, {
      type: 'kill_event',
      killerId: attacker ? attacker.id : attackerId,
      killerName: attacker ? attacker.name : 'Unknown',
      victimId: victim.id,
      victimName: victim.name,
      weapon,
    });
  }
}

function stepRooms(dt: number, now: number): void {
  for (const room of rooms.values()) {
    if (room.players.size === 0) continue;

    // 1. Respawns & Island Rings Server-Authoritative Resupply
    for (const p of room.players.values()) {
      if (!p.alive && now >= p.respawnAt) {
        const spawn = pickSpawn(p.slotIndex + p.deaths);
        p.x = spawn.x;
        p.y = spawn.y;
        p.z = spawn.z;
        p.heading = spawn.heading;
        p.pitch = 0;
        p.roll = 0;
        p.speed = 28;
        p.mach = 0.35;
        p.afterburner = false;
        p.barrelRollDir = 0;
        p.hp = p.maxHp;
        p.bullets = p.maxBullets;
        p.missiles = p.maxMissiles;
        p.flares = p.maxFlares;
        p.lastMissileAt = 0;
        p.cloakUntil = 0;
        p.rapidFireUntil = 0;
        p.alive = true;
        broadcastRoom(room, {
          type: 'respawned',
          player: toPlayerSnapshot(p, now),
        });
      }

      if (p.alive) {
        const distToRing = Math.hypot(p.x + 14, p.z);
        const needsResupply =
          p.hp < p.maxHp ||
          p.bullets < p.maxBullets ||
          p.missiles < p.maxMissiles ||
          p.flares < p.maxFlares;
        if (
          distToRing < 32 &&
          p.y >= 10 &&
          p.y <= 42 &&
          now - p.lastRearmAt >= 4000 &&
          needsResupply
        ) {
          p.hp = p.maxHp;
          p.bullets = p.maxBullets;
          p.missiles = p.maxMissiles;
          p.flares = p.maxFlares;
          p.lastMissileAt = 0;
          p.lastRearmAt = now;
          sendMsg(p.ws, {
            type: 'rearmed',
            playerId: p.id,
            bullets: p.bullets,
            missiles: p.missiles,
            flares: p.flares,
            hp: p.hp,
          });
        }
      }
    }

    // 2. Step Flares
    for (let i = room.flares.length - 1; i >= 0; i--) {
      const f = room.flares[i];
      f.life -= dt;
      const drag = Math.max(0.2, 1 - 1.35 * dt);
      f.vx *= drag;
      f.vy = f.vy * drag - 15 * dt;
      f.vz *= drag;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;

      const groundY = Math.max(0.25, groundHeightAt(f.x, f.z));
      if (f.life <= 0 || f.y <= groundY) {
        room.flares.splice(i, 1);
      }
    }

    // 3. Step Authoritative Bullets
    for (let i = room.bullets.length - 1; i >= 0; i--) {
      const b = room.bullets[i];
      b.life -= dt;
      const px = b.x;
      const py = b.y;
      const pz = b.z;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      let remove = b.life <= 0 || b.y < groundHeightAt(b.x, b.z);
      if (!remove) {
        for (const p of room.players.values()) {
          if (!p.alive || p.id === b.ownerId) continue;
          const dSq = distToSegmentSq(p.x, p.y, p.z, px, py, pz, b.x, b.y, b.z);
          if (dSq <= 4.3 * 4.3) {
            applyDamage(room, b.ownerId, p, b.damage, 'gun', now);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        room.bullets.splice(i, 1);
      }
    }

    // 4. Step Authoritative Homing Missiles
    for (let i = room.missiles.length - 1; i >= 0; i--) {
      const m = room.missiles[i];
      m.life -= dt;

      let tx: number | null = null;
      let ty: number | null = null;
      let tz: number | null = null;
      let targetAlivePlayer: ServerPlayer | null = null;
      let decoyFlare: ServerFlare | null = null;

      if (m.targetId) {
        const target = room.players.get(m.targetId);
        if (target && target.alive) {
          targetAlivePlayer = target;

          // Check if target's flares decoy this incoming missile
          if (!m.decoyFlareId && room.flares.length > 0) {
            let bestFlare: ServerFlare | null = null;
            let bestDist = Infinity;
            const distMissileToTarget = Math.hypot(
              m.x - target.x,
              m.y - target.y,
              m.z - target.z,
            );
            for (const f of room.flares) {
              if (f.life <= 0.25 || f.ownerId === m.ownerId) continue;
              const distMissile = Math.hypot(m.x - f.x, m.y - f.y, m.z - f.z);
              const distTarget = Math.hypot(target.x - f.x, target.y - f.y, target.z - f.z);
              if (
                (distMissile < 135 || (distTarget < 95 && distMissileToTarget < 190)) &&
                distMissile < bestDist
              ) {
                bestDist = distMissile;
                bestFlare = f;
              }
            }
            if (bestFlare) {
              m.decoyFlareId = bestFlare.id;
            }
          }

          if (m.decoyFlareId) {
            const activeDecoy = room.flares.find((f) => f.id === m.decoyFlareId);
            if (activeDecoy) {
              decoyFlare = activeDecoy;
              tx = activeDecoy.x;
              ty = activeDecoy.y;
              tz = activeDecoy.z;
            } else {
              m.decoyFlareId = null;
            }
          }

          if (!decoyFlare) {
            tx = target.x;
            ty = target.y;
            tz = target.z;
          }
        }
      }

      if (tx !== null && ty !== null && tz !== null) {
        const dx = tx - m.x;
        const dy = ty - m.y;
        const dz = tz - m.z;
        const dLen = Math.hypot(dx, dy, dz) || 1;
        const desiredX = dx / dLen;
        const desiredY = dy / dLen;
        const desiredZ = dz / dLen;

        const curLen = Math.hypot(m.vx, m.vy, m.vz) || 1;
        const curX = m.vx / curLen;
        const curY = m.vy / curLen;
        const curZ = m.vz / curLen;

        const turnAlpha = Math.min(1, (decoyFlare ? 4.4 : 4.2) * dt);
        const nx = curX + (desiredX - curX) * turnAlpha;
        const ny = curY + (desiredY - curY) * turnAlpha;
        const nz = curZ + (desiredZ - curZ) * turnAlpha;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        m.vx = (nx / nLen) * m.speed;
        m.vy = (ny / nLen) * m.speed;
        m.vz = (nz / nLen) * m.speed;
      }

      const prevX = m.x;
      const prevY = m.y;
      const prevZ = m.z;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;

      let crashed = false;
      if (decoyFlare) {
        const dSq = distToSegmentSq(
          decoyFlare.x,
          decoyFlare.y,
          decoyFlare.z,
          prevX,
          prevY,
          prevZ,
          m.x,
          m.y,
          m.z,
        );
        if (dSq <= 4.8 * 4.8) {
          broadcastRoom(room, {
            type: 'explosion',
            x: m.x,
            y: m.y,
            z: m.z,
            scale: 1.05,
          });
          crashed = true;
        }
      } else {
        for (const p of room.players.values()) {
          if (!p.alive || p.id === m.ownerId) continue;
          const dSq = distToSegmentSq(p.x, p.y, p.z, prevX, prevY, prevZ, m.x, m.y, m.z);
          if (dSq <= 4.8 * 4.8) {
            applyDamage(room, m.ownerId, p, m.damage, 'missile', now);
            broadcastRoom(room, {
              type: 'explosion',
              x: m.x,
              y: m.y,
              z: m.z,
              scale: 1.35,
            });
            crashed = true;
            break;
          }
        }
      }

      const groundY = Math.max(0.25, groundHeightAt(m.x, m.z));
      if (!crashed && m.y <= groundY) {
        broadcastRoom(room, {
          type: 'explosion',
          x: m.x,
          y: m.y,
          z: m.z,
          scale: 1.0,
        });
        crashed = true;
      }

      const hasLiveTarget = targetAlivePlayer !== null || decoyFlare !== null;
      const outOfWorld =
        (!m.targetId && m.life <= 0) ||
        (!hasLiveTarget && m.life < -10) ||
        Math.hypot(m.x, m.z) > 2200 ||
        m.y > 700;

      if (crashed || outOfWorld) {
        room.missiles.splice(i, 1);
      }
    }

    // 5. Broadcast 20Hz Snapshot with Tailored Authoritative Self Ammo
    if (now - room.lastSnapshotAt >= 50) {
      room.lastSnapshotAt = now;
      const playersSnap = Array.from(room.players.values()).map((p) =>
        toPlayerSnapshot(p, now),
      );
      const missilesSnap = room.missiles.map(toMissileSnapshot);

      for (const recipient of room.players.values()) {
        const spec = AIRCRAFT_BY_ID[recipient.aircraftClass];
        const missileCdMs = spec.missileCooldown * 1000;
        const missileCdRem = Math.max(
          0,
          (missileCdMs - (now - recipient.lastMissileAt)) / 1000,
        );
        sendMsg(recipient.ws, {
          type: 'snapshot',
          serverTime: now,
          players: playersSnap,
          missiles: missilesSnap,
          selfAmmo: {
            hp: Math.round(recipient.hp),
            bullets: recipient.bullets,
            missiles: recipient.missiles,
            missileCooldown: Number(missileCdRem.toFixed(2)),
            flares: recipient.flares,
          },
        });
      }
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/plane-wars', express.static(distDir));
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/') || req.path.includes('.')) {
        return res.status(404).send('Not Found');
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.on('upgrade', (request, socket, head) => {
    const urlPath = request.url ?? '';
    if (urlPath === '/ws' || urlPath.startsWith('/ws?')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let activeRoom: RoomState | null = null;
    let activePlayer: ServerPlayer | null = null;

    ws.on('message', (rawData) => {
      let msg: ClientToServerMsg;
      try {
        msg = JSON.parse(rawData.toString()) as ClientToServerMsg;
      } catch {
        return;
      }

      const now = Date.now();

      if (msg.type === 'ping') {
        sendMsg(ws, { type: 'pong', t: msg.t });
        return;
      }

      if (msg.type === 'join') {
        // Leave previous room cleanly if already joined (idempotent)
        if (activeRoom && activePlayer) {
          activeRoom.players.delete(activePlayer.id);
          broadcastRoom(activeRoom, {
            type: 'player_left',
            playerId: activePlayer.id,
            name: activePlayer.name,
          });
          if (activeRoom.players.size === 0) {
            rooms.delete(activeRoom.id);
          }
        }

        const roomId = sanitizeRoomId(msg.roomId);
        const room = getOrCreateRoom(roomId);
        const slotIndex = room.nextSlot++;
        const playerId = `p_${nextEntityCounter++}`;
        const callsign = sanitizeCallsign(msg.callsign, slotIndex + 1);
        const aircraftClass = sanitizeAircraftClass(msg.aircraftClass);
        const stats = AIRCRAFT_BY_ID[aircraftClass];
        const spawn = pickSpawn(slotIndex);

        const player: ServerPlayer = {
          id: playerId,
          ws,
          name: callsign,
          livery: LIVERIES[slotIndex % LIVERIES.length],
          aircraftClass,
          slotIndex,
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          heading: spawn.heading,
          pitch: 0,
          roll: 0,
          speed: 28,
          mach: 0.35,
          afterburner: false,
          barrelRollDir: 0,
          hp: stats.maxHp,
          maxHp: stats.maxHp,
          alive: true,
          respawnAt: 0,
          bullets: stats.maxBullets,
          maxBullets: stats.maxBullets,
          missiles: stats.maxMissiles,
          maxMissiles: stats.maxMissiles,
          flares: stats.maxFlares,
          maxFlares: stats.maxFlares,
          lastBulletAt: 0,
          lastMissileAt: 0,
          lastFlareAt: 0,
          lastRearmAt: 0,
          lastAbilityAt: 0,
          cloakUntil: 0,
          rapidFireUntil: 0,
          kills: 0,
          deaths: 0,
          score: 0,
        };

        room.players.set(playerId, player);
        activeRoom = room;
        activePlayer = player;

        const playerSnap = toPlayerSnapshot(player, now);
        sendMsg(ws, {
          type: 'welcome',
          playerId,
          roomId,
          players: Array.from(room.players.values()).map((p) =>
            toPlayerSnapshot(p, now),
          ),
          missiles: room.missiles.map(toMissileSnapshot),
          bullets: player.bullets,
          maxBullets: player.maxBullets,
          missilesLeft: player.missiles,
          maxMissiles: player.maxMissiles,
          flares: player.flares,
          maxFlares: player.maxFlares,
        });

        broadcastRoom(
          room,
          {
            type: 'player_joined',
            player: playerSnap,
          },
          playerId,
        );
        return;
      }

      if (!activeRoom || !activePlayer) return;

      if (msg.type === 'state') {
        if (!activePlayer.alive) return;
        const clamp = (v: number, min: number, max: number) =>
          Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : 0;
        activePlayer.x = clamp(msg.x, -1200, 1200);
        activePlayer.y = clamp(msg.y, 0, 250);
        activePlayer.z = clamp(msg.z, -1200, 1200);
        activePlayer.heading = Number.isFinite(msg.heading) ? msg.heading : 0;
        activePlayer.pitch = clamp(msg.pitch, -1.4, 1.4);
        activePlayer.roll = Number.isFinite(msg.roll) ? msg.roll : 0;
        activePlayer.speed = clamp(msg.speed, -60, 160);
        activePlayer.mach = clamp(msg.mach, 0, 2.5);
        activePlayer.afterburner = Boolean(msg.afterburner);
        activePlayer.barrelRollDir =
          msg.barrelRollDir === 1 || msg.barrelRollDir === -1 ? msg.barrelRollDir : 0;
        return;
      }

      if (msg.type === 'water_crash') {
        if (!activePlayer.alive) return;
        activePlayer.alive = false;
        activePlayer.hp = 0;
        activePlayer.deaths += 1;
        activePlayer.respawnAt = now + RESPAWN_DELAY_MS;
        broadcastRoom(activeRoom, {
          type: 'explosion',
          x: activePlayer.x,
          y: 0.6,
          z: activePlayer.z,
          scale: 2.1,
        });
        broadcastRoom(activeRoom, {
          type: 'kill_event',
          killerId: 'ocean',
          killerName: 'Ocean',
          victimId: activePlayer.id,
          victimName: activePlayer.name,
          weapon: 'crash',
        });
        return;
      }

      if (msg.type === 'fire_bullet') {
        const rapidActive = now < activePlayer.rapidFireUntil;
        if (!activePlayer.alive || (!rapidActive && activePlayer.bullets <= 0)) return;
        if (
          !Number.isFinite(msg.ox) ||
          !Number.isFinite(msg.oy) ||
          !Number.isFinite(msg.oz) ||
          !Number.isFinite(msg.dx) ||
          !Number.isFinite(msg.dy) ||
          !Number.isFinite(msg.dz)
        ) {
          return;
        }
        if (now - activePlayer.lastBulletAt < (rapidActive ? 18 : 32)) return;
        activePlayer.lastBulletAt = now;
        if (!rapidActive) {
          activePlayer.bullets -= 1;
        }

        const spec = AIRCRAFT_BY_ID[activePlayer.aircraftClass];
        const damage = rapidActive
          ? Math.round(spec.gunDamage * 1.35)
          : spec.gunDamage;

        const dLen = Math.hypot(msg.dx, msg.dy, msg.dz) || 1;
        const dx = msg.dx / dLen;
        const dy = msg.dy / dLen;
        const dz = msg.dz / dLen;

        activeRoom.bullets.push({
          ownerId: activePlayer.id,
          x: msg.ox,
          y: msg.oy,
          z: msg.oz,
          vx: dx * 460,
          vy: dy * 460,
          vz: dz * 460,
          life: 0.95,
          damage,
        });

        broadcastRoom(
          activeRoom,
          {
            type: 'bullet_fired',
            ownerId: activePlayer.id,
            ox: msg.ox,
            oy: msg.oy,
            oz: msg.oz,
            dx,
            dy,
            dz,
          },
          activePlayer.id,
        );
        return;
      }

      if (msg.type === 'fire_missile') {
        if (!activePlayer.alive || activePlayer.missiles <= 0) return;
        if (
          !Number.isFinite(msg.ox) ||
          !Number.isFinite(msg.oy) ||
          !Number.isFinite(msg.oz) ||
          !Number.isFinite(msg.dx) ||
          !Number.isFinite(msg.dy) ||
          !Number.isFinite(msg.dz)
        ) {
          return;
        }
        const spec = AIRCRAFT_BY_ID[activePlayer.aircraftClass];
        if (now - activePlayer.lastMissileAt < spec.missileCooldown * 920) return;
        activePlayer.lastMissileAt = now;
        activePlayer.missiles -= 1;

        const dLen = Math.hypot(msg.dx, msg.dy, msg.dz) || 1;
        const dx = msg.dx / dLen;
        const dy = msg.dy / dLen;
        const dz = msg.dz / dLen;

        const validTarget =
          msg.targetId &&
          msg.targetId !== activePlayer.id &&
          activeRoom.players.get(msg.targetId)?.alive
            ? msg.targetId
            : null;

        activeRoom.missiles.push({
          id: `msl_${nextEntityCounter++}`,
          ownerId: activePlayer.id,
          targetId: validTarget,
          decoyFlareId: null,
          x: msg.ox,
          y: msg.oy,
          z: msg.oz,
          vx: dx * 165,
          vy: dy * 165,
          vz: dz * 165,
          speed: 175,
          life: 5.5,
          damage: 130,
        });
        return;
      }

      if (msg.type === 'deploy_flare') {
        if (!activePlayer.alive || activePlayer.flares <= 0) return;
        if (now - activePlayer.lastFlareAt < 80) return;
        const incoming = Array.isArray(msg.flares) ? msg.flares.slice(0, 2) : [];
        const count = Math.min(incoming.length, activePlayer.flares);
        if (count <= 0) return;

        activePlayer.lastFlareAt = now;
        activePlayer.flares -= count;

        const spawned: FlareSpawnPayload[] = [];
        for (let i = 0; i < count; i++) {
          const fl = incoming[i];
          if (
            !Number.isFinite(fl.x) ||
            !Number.isFinite(fl.y) ||
            !Number.isFinite(fl.z)
          ) {
            continue;
          }
          activeRoom.flares.push({
            id: `flr_${nextEntityCounter++}`,
            ownerId: activePlayer.id,
            x: fl.x,
            y: fl.y,
            z: fl.z,
            vx: fl.vx,
            vy: fl.vy,
            vz: fl.vz,
            life: 3.1,
          });
          spawned.push(fl);
        }

        if (spawned.length > 0) {
          broadcastRoom(
            activeRoom,
            {
              type: 'flare_burst',
              ownerId: activePlayer.id,
              flares: spawned,
            },
            activePlayer.id,
          );
        }
        return;
      }

      if (msg.type === 'use_ability') {
        if (!activePlayer.alive) return;
        const spec = AIRCRAFT_BY_ID[activePlayer.aircraftClass];
        if (now - activePlayer.lastAbilityAt < (spec.abilityCooldownSec - 0.5) * 1000) {
          return;
        }
        activePlayer.lastAbilityAt = now;

        if (spec.abilityKind === 'stealth_cloak') {
          activePlayer.cloakUntil = now + spec.abilityDurationSec * 1000;
          for (const m of activeRoom.missiles) {
            if (m.targetId === activePlayer.id) {
              m.targetId = null;
            }
          }
        } else if (spec.abilityKind === 'rapid_cannon') {
          activePlayer.rapidFireUntil = now + spec.abilityDurationSec * 1000;
        } else if (spec.abilityKind === 'flare_storm') {
          activePlayer.flares = Math.min(activePlayer.maxFlares, activePlayer.flares + 30);
          const fanFlares: FlareSpawnPayload[] = [];
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const fl: FlareSpawnPayload = {
              x: activePlayer.x + Math.cos(ang) * 1.8,
              y: activePlayer.y - 0.3,
              z: activePlayer.z + Math.sin(ang) * 1.8,
              vx: Math.cos(ang) * 20,
              vy: -3 - (i % 3) * 2,
              vz: Math.sin(ang) * 20,
            };
            activeRoom.flares.push({
              id: `flr_${nextEntityCounter++}`,
              ownerId: activePlayer.id,
              x: fl.x,
              y: fl.y,
              z: fl.z,
              vx: fl.vx,
              vy: fl.vy,
              vz: fl.vz,
              life: 3.1,
            });
            fanFlares.push(fl);
          }
          broadcastRoom(
            activeRoom,
            {
              type: 'flare_burst',
              ownerId: activePlayer.id,
              flares: fanFlares,
            },
            activePlayer.id,
          );
        } else if (spec.abilityKind === 'airframe_repair') {
          activePlayer.hp = Math.min(
            activePlayer.maxHp,
            activePlayer.hp + Math.round(activePlayer.maxHp * 0.28),
          );
          activePlayer.bullets = Math.min(
            activePlayer.maxBullets,
            activePlayer.bullets + 30,
          );
          activePlayer.missiles = Math.min(
            activePlayer.maxMissiles,
            activePlayer.missiles + 1,
          );
        } else if (
          spec.abilityKind === 'missile_salvo' &&
          Number.isFinite(msg.ox) &&
          Number.isFinite(msg.oy) &&
          Number.isFinite(msg.oz) &&
          Number.isFinite(msg.dx) &&
          Number.isFinite(msg.dy) &&
          Number.isFinite(msg.dz)
        ) {
          const dLen = Math.hypot(msg.dx!, msg.dy!, msg.dz!) || 1;
          const baseDx = msg.dx! / dLen;
          const baseDy = msg.dy! / dLen;
          const baseDz = msg.dz! / dLen;
          const validTarget =
            msg.targetId &&
            msg.targetId !== activePlayer.id &&
            activeRoom.players.get(msg.targetId)?.alive
              ? msg.targetId
              : null;
          for (const spreadAngle of [-0.14, 0, 0.14]) {
            const cos = Math.cos(spreadAngle);
            const sin = Math.sin(spreadAngle);
            const dx = baseDx * cos - baseDz * sin;
            const dz = baseDx * sin + baseDz * cos;
            activeRoom.missiles.push({
              id: `msl_${nextEntityCounter++}`,
              ownerId: activePlayer.id,
              targetId: validTarget,
              decoyFlareId: null,
              x: msg.ox!,
              y: msg.oy!,
              z: msg.oz!,
              vx: dx * 165,
              vy: baseDy * 165,
              vz: dz * 165,
              speed: 175,
              life: 5.5,
              damage: 115,
            });
          }
        }
      }
    });

    ws.on('close', () => {
      if (activeRoom && activePlayer) {
        activeRoom.players.delete(activePlayer.id);
        broadcastRoom(activeRoom, {
          type: 'player_left',
          playerId: activePlayer.id,
          name: activePlayer.name,
        });
        if (activeRoom.players.size === 0) {
          rooms.delete(activeRoom.id);
        }
        activeRoom = null;
        activePlayer = null;
      }
    });
  });

  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.08, Math.max(0.005, (now - lastTick) / 1000));
    lastTick = now;
    stepRooms(dt, now);
  }, 40);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Plane Wars server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Plane Wars server:', err);
  process.exit(1);
});
