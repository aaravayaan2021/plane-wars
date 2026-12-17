import type { AircraftAbilityKind, AircraftId } from './aircraftCatalog';
import type { MultiplayerHudState } from './multiplayerTypes';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';

export type GameMode = 'normal' | 'f16' | 'multiplayer';

export type ControlMode = 'computer' | 'tablet';

export type AircraftClass = AircraftId;

export type EnemyKind = 'scout' | 'bomber' | 'stealth' | 'f16' | 'player' | 'tank' | 'aa_gun' | 'carrier';

export interface RadarBlip {
  id: number;
  remoteId?: string;
  kind: EnemyKind;
  /** Normalized [-1, 1] relative to player-centered or base-centered radar */
  rx: number;
  rz: number;
  distance: number;
  isLocked: boolean;
}

export interface TargetIndicator {
  id: number;
  remoteId?: string;
  kind: EnemyKind;
  label: string;
  hp: number;
  maxHp: number;
  distance: number;
  screenX: number;
  screenY: number;
  inFront: boolean;
  isLocked: boolean;
  relAngleDeg: number;
  directionLabel: string;
}

export interface AllyIndicator {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
  bullets: number;
  maxBullets: number;
  missiles: number;
  maxMissiles: number;
  state: 'combat' | 'recharging' | 'down';
  screenX: number;
  screenY: number;
  inFront: boolean;
  distance: number;
  rx: number;
  rz: number;
}

export interface HudState {
  phase: GamePhase;
  mode: GameMode;
  aircraftClass: AircraftClass;
  environment: 'day' | 'sunset' | 'night' | 'storm';
  score: number;
  highScore: number;
  wave: number;
  enemiesRemaining: number;
  waveBanner: string | null;
  baseHp: number;
  maxBaseHp: number;
  playerHp: number;
  maxPlayerHp: number;
  bullets: number;
  maxBullets: number;
  missiles: number;
  maxMissiles: number;
  missileCooldown: number;
  maxMissileCooldown: number;
  flares: number;
  maxFlares: number;
  abilityKind: AircraftAbilityKind;
  abilityName: string;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  abilityActiveTimer: number;
  speedKts: number;
  mach: number;
  supersonic: boolean;
  cockpitView: boolean;
  altitudeM: number;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  aimLocked: boolean;
  lockedTarget: TargetIndicator | null;
  incomingMissileWarning: boolean;
  hitFlash: boolean;
  killFeed: string | null;
  leaderRadio: string | null;
  rearmNotice: string | null;
  outOfBoundsWarning: boolean;
  radarBlips: RadarBlip[];
  playerRadar: { rx: number; rz: number; headingDeg: number };
  targetIndicators: TargetIndicator[];
  allies: AllyIndicator[];
  rearmBeacon: { x: number; y: number; inFront: boolean; distance: number } | null;
  playerDamagedFlash: boolean;
  defeatReason: 'base' | 'player' | 'water' | null;
  kills: number;
  accuracyPct: number;
  multiplayer: MultiplayerHudState | null;
}
