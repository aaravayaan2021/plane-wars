import type { AircraftClass } from './types';

export type MultiplayerLivery =
  | 'player'
  | 'ally1'
  | 'ally2'
  | 'crimson'
  | 'gold'
  | 'arctic'
  | 'obsidian';

export interface PlayerNetSnapshot {
  id: string;
  name: string;
  livery: MultiplayerLivery;
  aircraftClass: AircraftClass;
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
  respawnInSec: number;
  kills: number;
  deaths: number;
  score: number;
}

export interface MissileNetSnapshot {
  id: string;
  ownerId: string;
  targetId: string | null;
  decoyed: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface FlareSpawnPayload {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface MultiplayerRosterEntry {
  id: string;
  name: string;
  livery: MultiplayerLivery;
  aircraftClass: AircraftClass;
  hp: number;
  maxHp: number;
  alive: boolean;
  kills: number;
  deaths: number;
  score: number;
  isSelf: boolean;
}

export interface MultiplayerHudState {
  connected: boolean;
  reconnecting: boolean;
  roomId: string;
  selfId: string | null;
  callsign: string;
  playerCount: number;
  alive: boolean;
  respawnInSec: number;
  deaths: number;
  pingMs: number | null;
  roster: MultiplayerRosterEntry[];
}

export type ClientToServerMsg =
  | {
      type: 'join';
      roomId: string;
      callsign: string;
      aircraftClass?: AircraftClass;
    }
  | {
      type: 'state';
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
    }
  | {
      type: 'fire_bullet';
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
    }
  | {
      type: 'fire_missile';
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
      targetId: string | null;
    }
  | {
      type: 'deploy_flare';
      flares: FlareSpawnPayload[];
    }
  | {
      type: 'water_crash';
    }
  | {
      type: 'use_ability';
      ox?: number;
      oy?: number;
      oz?: number;
      dx?: number;
      dy?: number;
      dz?: number;
      targetId?: string | null;
    }
  | {
      type: 'ping';
      t: number;
    };

export type ServerToClientMsg =
  | {
      type: 'welcome';
      playerId: string;
      roomId: string;
      players: PlayerNetSnapshot[];
      missiles: MissileNetSnapshot[];
      bullets: number;
      maxBullets: number;
      missilesLeft: number;
      maxMissiles: number;
      flares: number;
      maxFlares: number;
    }
  | {
      type: 'snapshot';
      serverTime: number;
      players: PlayerNetSnapshot[];
      missiles: MissileNetSnapshot[];
      selfAmmo?: {
        hp?: number;
        bullets: number;
        missiles: number;
        missileCooldown: number;
        flares: number;
      };
    }
  | {
      type: 'player_joined';
      player: PlayerNetSnapshot;
    }
  | {
      type: 'player_left';
      playerId: string;
      name: string;
    }
  | {
      type: 'bullet_fired';
      ownerId: string;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
    }
  | {
      type: 'flare_burst';
      ownerId: string;
      flares: FlareSpawnPayload[];
    }
  | {
      type: 'explosion';
      x: number;
      y: number;
      z: number;
      scale: number;
    }
  | {
      type: 'hit_event';
      attackerId: string;
      victimId: string;
      damage: number;
    }
  | {
      type: 'kill_event';
      killerId: string;
      killerName: string;
      victimId: string;
      victimName: string;
      weapon: 'gun' | 'missile' | 'crash';
    }
  | {
      type: 'rearmed';
      playerId: string;
      bullets: number;
      missiles: number;
      flares: number;
      hp: number;
    }
  | {
      type: 'respawned';
      player: PlayerNetSnapshot;
    }
  | {
      type: 'error';
      message: string;
    }
  | {
      type: 'pong';
      t: number;
    };
