import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudLightning,
  Copy,
  Crosshair,
  Flame,
  Monitor,
  Moon,
  Pause,
  Plane,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Tablet,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  AircraftRegion,
  DEFAULT_AIRCRAFT_ID,
  WORLD_AIRCRAFT,
  getAircraftSpec,
} from '../game/aircraftCatalog';
import { AircraftClass, ControlMode, GameMode, HudState } from '../game/types';

interface TacticalHudProps {
  hud: HudState;
  muted: boolean;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  onToggleMute: () => void;
  onStartGame: (mode: GameMode, aircraftClass: AircraftClass, environment: 'day' | 'sunset' | 'night' | 'storm') => void;
  onStartMultiplayer: (
    roomId: string,
    callsign: string,
    aircraftClass: AircraftClass,
    environment: 'day' | 'sunset' | 'night' | 'storm',
  ) => void;
  onContinueEndless: () => void;
  onReturnMenu: () => void;
  onTogglePause: () => void;
  onToggleCockpit: () => void;
  onTriggerMissile: () => void;
  onTriggerAbility: () => void;
  onPreviewAircraft: (aircraftClass: AircraftClass) => void;
  onVirtualKey: (code: string, pressed: boolean) => void;
  onJoystick: (nx: number, ny: number) => void;
}

const HUD_THEMES = [
  { label: 'NVG', stroke: 'rgba(74, 222, 128, 0.72)', text: '#4ade80' },
  { label: 'CYAN', stroke: 'rgba(56, 189, 248, 0.75)', text: '#38bdf8' },
  { label: 'AMBER', stroke: 'rgba(251, 191, 36, 0.75)', text: '#fbbf24' },
] as const;

const CALLSIGN_KEY = 'plane_wars_callsign_v1';

interface TabletHoldButtonProps {
  keyCode: string;
  onVirtualKey: (code: string, pressed: boolean) => void;
  disabled?: boolean;
  className: string;
  ariaLabel: string;
  children: React.ReactNode;
}

const TabletHoldButton: React.FC<TabletHoldButtonProps> = ({
  keyCode,
  onVirtualKey,
  disabled = false,
  className,
  ariaLabel,
  children,
}) => {
  const activePointerId = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const onVirtualKeyRef = useRef(onVirtualKey);
  onVirtualKeyRef.current = onVirtualKey;

  useEffect(() => {
    if (disabled && activePointerId.current !== null) {
      activePointerId.current = null;
      setPressed(false);
      onVirtualKeyRef.current(keyCode, false);
    }
  }, [disabled, keyCode]);

  useEffect(() => {
    return () => {
      if (activePointerId.current !== null) {
        activePointerId.current = null;
        onVirtualKeyRef.current(keyCode, false);
      }
    };
  }, [keyCode]);

  const release = (pointerId?: number) => {
    if (pointerId !== undefined && activePointerId.current !== pointerId) return;
    if (activePointerId.current !== null) {
      activePointerId.current = null;
      setPressed(false);
      onVirtualKeyRef.current(keyCode, false);
    }
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        if (activePointerId.current !== null) return;
        activePointerId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture failure
        }
        setPressed(true);
        onVirtualKeyRef.current(keyCode, true);
      }}
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      className={`${className} touch-none select-none ${
        pressed ? 'scale-95 brightness-125' : ''
      }`}
    >
      {children}
    </button>
  );
};

interface TabletFlightControlsProps {
  hud: HudState;
  missileReady: boolean;
  onJoystick: (nx: number, ny: number) => void;
  onVirtualKey: (code: string, pressed: boolean) => void;
  onTriggerMissile: () => void;
  onTriggerAbility: () => void;
}

const TabletFlightControls: React.FC<TabletFlightControlsProps> = ({
  hud,
  missileReady,
  onJoystick,
  onVirtualKey,
  onTriggerMissile,
  onTriggerAbility,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const onJoystickRef = useRef(onJoystick);
  onJoystickRef.current = onJoystick;

  useEffect(() => {
    return () => {
      joyPointerId.current = null;
      onJoystickRef.current(0, 0);
    };
  }, []);

  const updateStickFromClient = useCallback((clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius && dist > 0) {
      const scale = maxRadius / dist;
      dx *= scale;
      dy *= scale;
    }
    setKnobOffset({ x: dx, y: dy });
    onJoystickRef.current(dx / maxRadius, dy / maxRadius);
  }, []);

  const releaseJoystick = useCallback((pointerId?: number) => {
    if (pointerId !== undefined && joyPointerId.current !== pointerId) return;
    if (joyPointerId.current !== null) {
      joyPointerId.current = null;
      setKnobOffset({ x: 0, y: 0 });
      onJoystickRef.current(0, 0);
    }
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-5">
      {/* Left Cluster: Analog Flight Joystick + Climb / Dive */}
      <div className="pointer-events-auto flex items-end gap-3">
        <div
          ref={padRef}
          role="slider"
          aria-label="Flight Joystick"
          aria-valuetext={`${Math.round(knobOffset.x)}, ${Math.round(knobOffset.y)}`}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            if (joyPointerId.current !== null) return;
            joyPointerId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore pointer capture errors
            }
            updateStickFromClient(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerId.current !== e.pointerId) return;
            e.preventDefault();
            updateStickFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => releaseJoystick(e.pointerId)}
          onPointerCancel={(e) => releaseJoystick(e.pointerId)}
          onLostPointerCapture={(e) => releaseJoystick(e.pointerId)}
          className="relative flex h-36 w-36 touch-none select-none items-center justify-center rounded-full border-2 border-sky-400/50 bg-slate-950/85 shadow-2xl sm:h-40 sm:w-40"
        >
          {/* Crosshair & outer guide ring */}
          <div className="pointer-events-none absolute inset-4 rounded-full border border-sky-400/20" />
          <div className="pointer-events-none absolute inset-x-5 top-1/2 h-px bg-sky-400/20" />
          <div className="pointer-events-none absolute inset-y-5 left-1/2 w-px bg-sky-400/20" />
          <span className="pointer-events-none absolute top-1.5 text-[9px] font-bold tracking-wider text-sky-300/80">
            BOOST
          </span>
          <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-bold tracking-wider text-slate-400/80">
            BRAKE
          </span>

          {/* Movable thumb stick puck */}
          <div
            className="pointer-events-none flex h-14 w-14 items-center justify-center rounded-full border-2 border-sky-300 bg-sky-500/35 shadow-lg"
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
          >
            <div className="h-4 w-4 rounded-full bg-sky-200/90" />
          </div>
        </div>

        {/* Climb & Dive Altitude Controls */}
        <div className="flex flex-col gap-2">
          <TabletHoldButton
            keyCode="KeyP"
            onVirtualKey={onVirtualKey}
            ariaLabel="Climb altitude"
            className="flex min-h-[52px] min-w-[60px] flex-col items-center justify-center rounded-xl border border-sky-400/45 bg-slate-950/85 px-2.5 py-2 text-sky-200 shadow-lg transition-transform hover:bg-slate-900"
          >
            <ArrowUp className="h-4 w-4" />
            <span className="mt-0.5 text-[10px] font-bold tracking-wide">CLIMB</span>
          </TabletHoldButton>

          <TabletHoldButton
            keyCode="KeyL"
            onVirtualKey={onVirtualKey}
            ariaLabel="Dive altitude"
            className="flex min-h-[52px] min-w-[60px] flex-col items-center justify-center rounded-xl border border-white/20 bg-slate-950/85 px-2.5 py-2 text-slate-200 shadow-lg transition-transform hover:bg-slate-900"
          >
            <ArrowDown className="h-4 w-4" />
            <span className="mt-0.5 text-[10px] font-bold tracking-wide">DIVE</span>
          </TabletHoldButton>
        </div>
      </div>

      {/* Right Cluster: 2 Barrel Roll Buttons + Ability + Flare + Missile + Gun */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        {/* Top Row: Roll Left, Roll Right, Ability, Flare */}
        <div className="flex items-center gap-2">
          <TabletHoldButton
            keyCode="KeyA"
            onVirtualKey={onVirtualKey}
            ariaLabel="Barrel Roll Left"
            className="flex min-h-[54px] min-w-[64px] flex-col items-center justify-center rounded-xl border border-sky-400/60 bg-slate-950/88 px-2.5 py-1.5 text-sky-200 shadow-lg transition-transform"
          >
            <RotateCcw className="h-4 w-4 text-sky-300" />
            <span className="mt-0.5 text-[10px] font-bold tracking-wide">ROLL L</span>
          </TabletHoldButton>

          <TabletHoldButton
            keyCode="KeyD"
            onVirtualKey={onVirtualKey}
            ariaLabel="Barrel Roll Right"
            className="flex min-h-[54px] min-w-[64px] flex-col items-center justify-center rounded-xl border border-sky-400/60 bg-slate-950/88 px-2.5 py-1.5 text-sky-200 shadow-lg transition-transform"
          >
            <RotateCw className="h-4 w-4 text-sky-300" />
            <span className="mt-0.5 text-[10px] font-bold tracking-wide">ROLL R</span>
          </TabletHoldButton>

          <button
            type="button"
            aria-label="Special Ability"
            disabled={hud.abilityCooldown > 0}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              if (hud.abilityCooldown <= 0) onTriggerAbility();
            }}
            className={`flex min-h-[54px] min-w-[74px] touch-none select-none flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 shadow-lg transition-transform active:scale-95 ${
              hud.abilityActiveTimer > 0
                ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200'
                : hud.abilityCooldown <= 0
                  ? 'border-cyan-400/80 bg-cyan-950/88 text-cyan-100'
                  : 'border-white/10 bg-slate-950/75 text-slate-400'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span className="mt-0.5 font-mono-tabular text-[10px] font-bold">
              {hud.abilityActiveTimer > 0
                ? `${hud.abilityActiveTimer.toFixed(1)}s`
                : hud.abilityCooldown <= 0
                  ? 'ABILITY'
                  : `${hud.abilityCooldown.toFixed(0)}s`}
            </span>
          </button>

          <TabletHoldButton
            keyCode="KeyO"
            onVirtualKey={onVirtualKey}
            disabled={hud.flares === 0}
            ariaLabel="Deploy Flares"
            className={`flex min-h-[54px] min-w-[68px] flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 shadow-lg transition-transform ${
              hud.flares > 0
                ? 'border-orange-400/75 bg-orange-950/85 text-orange-200'
                : 'border-white/10 bg-slate-950/70 text-slate-500'
            }`}
          >
            <Flame className="h-4 w-4" />
            <span className="mt-0.5 font-mono-tabular text-[10px] font-bold">
              FLARE {hud.flares}
            </span>
          </TabletHoldButton>
        </div>

        {/* Bottom Row: Missile + Gun */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Fire Missile"
            disabled={hud.missiles === 0 || !missileReady}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              if (hud.missiles > 0 && missileReady) {
                onTriggerMissile();
              }
            }}
            className={`flex min-h-[68px] min-w-[92px] touch-none select-none flex-col items-center justify-center rounded-2xl border-2 px-3.5 py-2 shadow-xl transition-transform active:scale-95 ${
              hud.missiles > 0 && missileReady
                ? 'border-red-400 bg-red-950/90 text-red-100'
                : 'border-white/15 bg-slate-950/75 text-slate-500'
            }`}
          >
            <Crosshair className="h-5 w-5 text-red-400" />
            <span className="mt-0.5 text-xs font-extrabold tracking-wide">
              MISSILE
            </span>
            <span className="font-mono-tabular text-[10px] text-red-200/90">
              {hud.missiles === 0
                ? 'EMPTY'
                : missileReady
                  ? `${hud.missiles}/${hud.maxMissiles} RDY`
                  : `${hud.missileCooldown.toFixed(1)}s`}
            </span>
          </button>

          <TabletHoldButton
            keyCode="Space"
            onVirtualKey={onVirtualKey}
            disabled={hud.bullets === 0}
            ariaLabel="Fire Minigun"
            className={`flex min-h-[68px] min-w-[98px] flex-col items-center justify-center rounded-2xl border-2 px-4 py-2 shadow-xl transition-transform ${
              hud.bullets > 0
                ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                : 'border-white/15 bg-slate-950/75 text-slate-500'
            }`}
          >
            <Zap className="h-5 w-5 text-amber-300" />
            <span className="mt-0.5 text-xs font-extrabold tracking-wide">GUN</span>
            <span className="font-mono-tabular text-[10px] text-amber-200/90">
              {hud.bullets}/{hud.maxBullets}
            </span>
          </TabletHoldButton>
        </div>
      </div>
    </div>
  );
};

export const TacticalHud: React.FC<TacticalHudProps> = React.memo(({
  hud,
  muted,
  controlMode,
  onChangeControlMode,
  onToggleMute,
  onStartGame,
  onStartMultiplayer,
  onContinueEndless,
  onReturnMenu,
  onTogglePause,
  onToggleCockpit,
  onTriggerMissile,
  onTriggerAbility,
  onPreviewAircraft,
  onVirtualKey,
  onJoystick,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageRegion, setGarageRegion] = useState<'All' | AircraftRegion>('All');
  const [enemyBoxCollapsed, setEnemyBoxCollapsed] = useState(false);
  const [hudThemeIdx, setHudThemeIdx] = useState(0);
  const [selectedAircraft, setSelectedAircraft] = useState<AircraftClass>(DEFAULT_AIRCRAFT_ID);
  const [selectedEnvironment, setSelectedEnvironment] = useState<'day' | 'sunset' | 'night' | 'storm'>('day');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [callsign, setCallsign] = useState(() => {
    if (typeof window === 'undefined') return 'Viper-1';
    try {
      const saved = window.localStorage.getItem(CALLSIGN_KEY);
      if (saved && saved.trim()) return saved.trim().slice(0, 16);
    } catch {
      // Ignore storage errors
    }
    return `Pilot-${Math.floor(10 + Math.random() * 89)}`;
  });
  const [roomId, setRoomId] = useState(() => {
    if (typeof window === 'undefined') return 'ALPHA-1';
    try {
      const param = new URLSearchParams(window.location.search).get('room');
      const cleaned = (param ?? '')
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 16);
      if (cleaned) return cleaned;
    } catch {
      // Ignore URL parse errors
    }
    return 'ALPHA-1';
  });
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleCallsignChange = (val: string) => {
    const next = val.slice(0, 16);
    setCallsign(next);
    try {
      window.localStorage.setItem(CALLSIGN_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleCopyInvite = async () => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', hud.multiplayer?.roomId || roomId || 'ALPHA-1');
      await navigator.clipboard.writeText(url.toString());
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const hudTheme = HUD_THEMES[hudThemeIdx];

  const basePct = Math.max(0, Math.round((hud.baseHp / hud.maxBaseHp) * 100));
  const playerPct = Math.max(
    0,
    Math.min(100, Math.round((hud.playerHp / hud.maxPlayerHp) * 100)),
  );
  const bulletPct = Math.max(0, Math.round((hud.bullets / hud.maxBullets) * 100));
  const flarePct = Math.max(0, Math.round((hud.flares / hud.maxFlares) * 100));
  const missileReady = hud.missileCooldown <= 0;
  const missileCooldownPct = Math.max(
    0,
    Math.min(100, Math.round(((hud.maxMissileCooldown - hud.missileCooldown) / hud.maxMissileCooldown) * 100)),
  );

  const selectedSpec = getAircraftSpec(selectedAircraft);
  const activeSpec = getAircraftSpec(hud.aircraftClass);
  const garageFilteredAircraft =
    garageRegion === 'All'
      ? WORLD_AIRCRAFT
      : WORLD_AIRCRAFT.filter((ac) => ac.region === garageRegion);

  const { vw, vh } = viewport;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between overflow-hidden">
      {/* Subtle red border flash when enemy fire hits your jet */}
      {hud.phase === 'playing' && hud.playerDamagedFlash && (
        <div
          className="pointer-events-none absolute inset-0 border-4 border-red-500/75"
          style={{ boxShadow: 'inset 0 0 48px rgba(239, 68, 68, 0.35)' }}
        />
      )}

      {/* 3D Projected Box Around Each Enemy Plane + Off-Screen Directional Edge Markers */}
      {hud.phase === 'playing' &&
        hud.targetIndicators.map((t) => {
          const hpPct = Math.max(0, Math.round((t.hp / t.maxHp) * 100));
          const onScreen =
            t.inFront &&
            t.screenX >= 24 &&
            t.screenX <= vw - 24 &&
            t.screenY >= 24 &&
            t.screenY <= vh - 24;

          if (onScreen) {
            const boxSize = Math.max(38, Math.min(92, Math.round(7200 / Math.max(60, t.distance))));
            const shortName =
              t.kind === 'player'
                ? t.label
                : t.kind === 'f16'
                  ? 'F-16'
                  : t.kind === 'bomber'
                    ? 'Bomber'
                    : t.kind === 'stealth'
                      ? 'Stealth'
                      : 'Scout';
            const borderColor = t.isLocked
              ? 'border-red-500'
              : t.kind === 'player'
                ? 'border-cyan-400'
                : t.kind === 'f16'
                  ? 'border-orange-400'
                  : t.kind === 'bomber'
                    ? 'border-amber-400'
                    : 'border-sky-300';

            return (
              <div
                key={t.remoteId ?? t.id}
                className="absolute top-0 left-0 will-change-transform"
                style={{
                  transform: `translate3d(${t.screenX}px, ${t.screenY}px, 0) translate(-50%, -50%)`,
                }}
              >
                {/* Label & direction above the box around the enemy plane */}
                <div className="mb-1 flex items-center justify-center gap-1 whitespace-nowrap bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-100">
                  <span
                    className={
                      t.isLocked
                        ? 'text-red-400'
                        : t.kind === 'player'
                          ? 'text-cyan-300'
                          : 'text-amber-300'
                    }
                  >
                    {shortName}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300">{t.directionLabel}</span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono-tabular text-slate-200">
                    {t.distance}m
                  </span>
                </div>

                {/* Box framing the enemy plane */}
                <div
                  className={`relative mx-auto border-2 ${borderColor} ${
                    t.isLocked ? 'bg-red-500/10' : ''
                  }`}
                  style={{ width: `${boxSize}px`, height: `${boxSize}px` }}
                />

                {/* Health bar directly under the box */}
                <div className="mx-auto mt-1 h-1 w-12 overflow-hidden bg-slate-950/90">
                  <div
                    className={`h-full ${
                      t.isLocked ? 'bg-red-500' : t.kind === 'player' ? 'bg-cyan-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            );
          }

          // Off-screen / Behind-you edge enemy box pointing toward where the enemy is
          const rad = (t.relAngleDeg * Math.PI) / 180;
          const edgeX = vw * 0.5 + Math.sin(rad) * (vw * 0.43);
          const edgeY = vh * 0.5 - Math.cos(rad) * (vh * 0.36);
          const clampedX = Math.max(70, Math.min(vw - 70, edgeX));
          const clampedY = Math.max(90, Math.min(vh - 115, edgeY));

          return (
            <div
              key={t.remoteId ?? t.id}
              className="absolute top-0 left-0 will-change-transform"
              style={{
                transform: `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -50%)`,
              }}
            >
              <div className="flex items-center gap-1.5 rounded border border-red-400/75 bg-slate-950/88 px-2 py-1 text-[10px] text-slate-100">
                <ArrowUp
                  className="h-3 w-3 shrink-0 text-red-400"
                  style={{ transform: `rotate(${t.relAngleDeg}deg)` }}
                />
                <span className="font-semibold text-red-300 whitespace-nowrap">
                  {t.kind === 'player'
                    ? t.label
                    : t.kind === 'f16'
                      ? 'F-16'
                      : t.kind === 'bomber'
                        ? 'Bomber'
                        : t.kind === 'stealth'
                          ? 'Stealth'
                          : 'Scout'}
                </span>
                <span className="font-mono-tabular text-slate-300">
                  {t.distance}m
                </span>
              </div>
            </div>
          );
        })}

      {/* 3D Projected Friendly Tag for Allied Wingman Bots */}
      {hud.phase === 'playing' &&
        hud.allies.map((ally) => {
          if (
            !ally.inFront ||
            ally.screenX < 28 ||
            ally.screenX > vw - 28 ||
            ally.screenY < 28 ||
            ally.screenY > vh - 28
          ) {
            return null;
          }
          const isRecharging = ally.state === 'recharging';
          return (
            <div
              key={`ally-tag-${ally.id}`}
              className="absolute top-0 left-0 will-change-transform"
              style={{
                transform: `translate3d(${ally.screenX}px, ${ally.screenY}px, 0) translate(-50%, -50%)`,
              }}
            >
              <div
                className={`mb-1 flex items-center justify-center gap-1 whitespace-nowrap px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                  isRecharging
                    ? 'bg-emerald-950/85 text-emerald-300 border border-emerald-400/70'
                    : 'bg-slate-950/80 text-sky-300 border border-sky-400/60'
                }`}
              >
                <span>{ally.name}</span>
                <span className="text-slate-500">·</span>
                <span>{isRecharging ? 'Recharging' : `${ally.distance}m`}</span>
              </div>
              <div
                className={`mx-auto h-7 w-7 border border-dashed ${
                  isRecharging ? 'border-emerald-400/80' : 'border-sky-400/75'
                }`}
              />
            </div>
          );
        })}

      {/* Rearm Zone Waypoint Marker when ammo is low */}
      {hud.phase === 'playing' && hud.rearmBeacon && hud.rearmBeacon.inFront && (
        <div
          className="absolute top-0 left-0 will-change-transform"
          style={{
            transform: `translate3d(${Math.max(72, Math.min(vw - 72, hud.rearmBeacon.x))}px, ${Math.max(72, Math.min(vh - 120, hud.rearmBeacon.y))}px, 0) translate(-50%, -50%)`,
          }}
        >
          <div className="flex flex-col items-center border border-emerald-400/80 bg-slate-950/85 px-2 py-1 text-emerald-300">
            <span className="text-[11px] font-semibold whitespace-nowrap">
              {hud.mode === 'f16'
                ? 'Island Rings (Rearm)'
                : 'Island Rings (Repair & Rearm)'}
            </span>
            <span className="font-mono-tabular text-[10px]">
              {hud.rearmBeacon.distance}m
            </span>
          </div>
        </div>
      )}

      {/* Center Screen Aim Circle (Turns RED when aimed at an enemy aircraft) */}
      {hud.phase === 'playing' &&
        (hud.mode !== 'multiplayer' || hud.multiplayer?.alive !== false) && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            {hud.cockpitView && (
              <svg
                viewBox="0 0 380 250"
                className="pointer-events-none absolute h-[clamp(190px,30vh,280px)] w-[clamp(290px,45vh,420px)]"
                aria-hidden="true"
              >
                <defs>
                  <clipPath id="cockpit-ladder-clip">
                    <rect x="82" y="34" width="216" height="182" />
                  </clipPath>
                </defs>

                {/* Dynamic Roll & Pitch Ladder inside HUD Combiner */}
                <g clipPath="url(#cockpit-ladder-clip)">
                  <g
                    stroke={hudTheme.stroke}
                    strokeWidth="1.45"
                    fill="none"
                    transform={`translate(190 125) rotate(${-hud.rollDeg}) translate(0 ${Math.max(-28, Math.min(28, hud.pitchDeg * 1.4))})`}
                  >
                    {/* Horizon Waterline Brackets */}
                    <line x1="-98" y1="0" x2="-66" y2="0" />
                    <line x1="-66" y1="0" x2="-66" y2="6" />
                    <line x1="66" y1="0" x2="98" y2="0" />
                    <line x1="66" y1="0" x2="66" y2="6" />

                    {/* +10 / +20 Pitch Rungs */}
                    <line x1="-74" y1="-42" x2="-48" y2="-42" />
                    <line x1="-48" y1="-42" x2="-48" y2="-36" />
                    <line x1="48" y1="-42" x2="74" y2="-42" />
                    <line x1="48" y1="-42" x2="48" y2="-36" />

                    <line x1="-64" y1="-84" x2="-42" y2="-84" />
                    <line x1="42" y1="-84" x2="64" y2="-84" />

                    {/* -10 / -20 Pitch Rungs (dashed) */}
                    <line x1="-74" y1="42" x2="-48" y2="42" strokeDasharray="5 3" />
                    <line x1="-48" y1="42" x2="-48" y2="36" />
                    <line x1="48" y1="42" x2="74" y2="42" strokeDasharray="5 3" />
                    <line x1="48" y1="42" x2="48" y2="36" />

                    <line x1="-64" y1="84" x2="-42" y2="84" strokeDasharray="5 3" />
                    <line x1="42" y1="84" x2="64" y2="84" strokeDasharray="5 3" />
                  </g>
                </g>

                {/* Side Airspeed & Altitude Combiner Rails + Live Digital Readouts */}
                <g stroke={hudTheme.stroke} strokeWidth="1.45" fill="none">
                  <path d="M 54 64 L 44 64 L 44 186 L 54 186" />
                  <line x1="44" y1="95" x2="51" y2="95" />
                  <line x1="44" y1="125" x2="54" y2="125" />
                  <line x1="44" y1="155" x2="51" y2="155" />

                  <path d="M 326 64 L 336 64 L 336 186 L 326 186" />
                  <line x1="329" y1="95" x2="336" y2="95" />
                  <line x1="326" y1="125" x2="336" y2="125" />
                  <line x1="329" y1="155" x2="336" y2="155" />

                  {/* Upper Bank Angle Arc & Ticks */}
                  <path d="M 150 30 A 78 78 0 0 1 230 30" strokeOpacity="0.5" />
                  <line x1="190" y1="15" x2="190" y2="23" />
                  <line x1="163" y1="21" x2="166" y2="28" />
                  <line x1="217" y1="21" x2="214" y2="28" />
                </g>

                <text
                  x="38"
                  y="129"
                  textAnchor="end"
                  fill={hudTheme.text}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {hud.speedKts}
                </text>
                <text
                  x="38"
                  y="142"
                  textAnchor="end"
                  fill={hudTheme.text}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  M{hud.mach.toFixed(2)}
                </text>
                <text
                  x="342"
                  y="129"
                  textAnchor="start"
                  fill={hudTheme.text}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {hud.altitudeM}m
                </text>
                <text
                  x="342"
                  y="142"
                  textAnchor="start"
                  fill={hudTheme.text}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {hud.headingDeg}°
                </text>
              </svg>
            )}

            <svg
              viewBox="0 0 140 140"
              className="h-[clamp(92px,13.6vh,144px)] w-[clamp(92px,13.6vh,144px)]"
              style={{
                transform: hud.aimLocked ? 'scale(1.06)' : 'scale(1)',
              }}
            >
              {/* Outer Aim Circle */}
              <circle
                cx="70"
                cy="70"
                r="58"
                fill="none"
                stroke={hud.aimLocked ? '#ef4444' : 'rgba(226, 232, 240, 0.78)'}
                strokeWidth={hud.aimLocked ? '3' : '1.75'}
                strokeDasharray={hud.aimLocked ? 'none' : '18 8'}
              />

              {/* Inner Precision Ring */}
              <circle
                cx="70"
                cy="70"
                r="14"
                fill="none"
                stroke={hud.aimLocked ? '#ef4444' : 'rgba(56, 189, 248, 0.75)'}
                strokeWidth="1.5"
              />

              {/* Center Aim Pip */}
              <circle
                cx="70"
                cy="70"
                r="2.4"
                fill={hud.aimLocked ? '#ef4444' : '#f8fafc'}
              />

              {/* Cardinal Crosshair Ticks */}
              <line
                x1="70"
                y1="4"
                x2="70"
                y2="20"
                stroke={hud.aimLocked ? '#ef4444' : 'rgba(226, 232, 240, 0.8)'}
                strokeWidth="2"
              />
              <line
                x1="70"
                y1="120"
                x2="70"
                y2="136"
                stroke={hud.aimLocked ? '#ef4444' : 'rgba(226, 232, 240, 0.8)'}
                strokeWidth="2"
              />
              <line
                x1="4"
                y1="70"
                x2="20"
                y2="70"
                stroke={hud.aimLocked ? '#ef4444' : 'rgba(226, 232, 240, 0.8)'}
                strokeWidth="2"
              />
              <line
                x1="120"
                y1="70"
                x2="136"
                y2="70"
                stroke={hud.aimLocked ? '#ef4444' : 'rgba(226, 232, 240, 0.8)'}
                strokeWidth="2"
              />

              {/* Red Target-Lock Corner Brackets */}
              {hud.aimLocked && (
                <g stroke="#ef4444" strokeWidth="2.5" fill="none">
                  <path d="M 24 40 L 24 24 L 40 24" />
                  <path d="M 100 24 L 116 24 L 116 40" />
                  <path d="M 116 100 L 116 116 L 100 116" />
                  <path d="M 40 116 L 24 116 L 24 100" />
                </g>
              )}

              {/* Hit Confirmation Diagonal X */}
              {hud.hitFlash && (
                <g stroke="#fbbf24" strokeWidth="2.5">
                  <line x1="48" y1="48" x2="57" y2="57" />
                  <line x1="92" y1="48" x2="83" y2="57" />
                  <line x1="48" y1="92" x2="57" y2="83" />
                  <line x1="92" y1="92" x2="83" y2="83" />
                </g>
              )}
            </svg>

            {/* Locked Target Callout directly beneath Aim Circle */}
            {hud.aimLocked && hud.lockedTarget && (
              <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap border border-red-500/80 bg-slate-950/90 px-2.5 py-0.5 text-center">
                <span className="font-display text-xs font-bold tracking-wide text-red-400">
                  {hud.lockedTarget.label}
                </span>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-mono-tabular text-xs font-semibold text-slate-100">
                  {hud.lockedTarget.distance}m
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Multiplayer Shot Down Respawn Countdown Overlay */}
      {hud.phase === 'playing' &&
        hud.mode === 'multiplayer' &&
        hud.multiplayer &&
        !hud.multiplayer.alive && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-xl border border-red-500/60 bg-slate-950/90 px-7 py-5 text-center shadow-2xl">
              <div className="font-display text-2xl font-bold tracking-wide text-red-400">
                Jet Shot Down
              </div>
              <div className="mt-1.5 font-mono-tabular text-sm text-slate-200">
                Respawning in {hud.multiplayer.respawnInSec.toFixed(1)}s...
              </div>
            </div>
          </div>
        )}

      {/* TOP BAR: Base Integrity & Wave (Left) | Alerts (Center) | Island Radar & Audio/Pause (Right) */}
      <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
        {/* Top-Left Status Cluster + Enemy Locator Box (Arranged side-by-side so Middle Left Controls remain unobstructed) */}
        {hud.phase !== 'menu' ? (
          <div className="pointer-events-auto flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <div className="w-[254px] rounded-lg border border-white/15 bg-slate-950/84 px-3.5 py-3 text-slate-100">
              {hud.mode === 'multiplayer' && hud.multiplayer ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-cyan-400" />
                      <span className="font-display text-sm font-bold tracking-wide text-cyan-200">
                        Room {hud.multiplayer.roomId}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        onMouseDown={(e) => e.preventDefault()}
                        className="flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-950/60 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-900/70"
                        title="Copy invite link to this room"
                      >
                        {copiedInvite ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Invite</span>
                          </>
                        )}
                      </button>
                      {hud.multiplayer.connected ? (
                        <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {hud.multiplayer.reconnecting
                        ? 'Reconnecting to server...'
                        : `${hud.multiplayer.playerCount} Pilot${hud.multiplayer.playerCount === 1 ? '' : 's'} Online`}
                    </span>
                    {hud.multiplayer.pingMs !== null && (
                      <span className="font-mono-tabular text-slate-300">
                        {hud.multiplayer.pingMs} ms
                      </span>
                    )}
                  </div>
                </>
              ) : hud.mode === 'f16' ? (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Crosshair className="h-4 w-4 text-orange-400" />
                      <span className="font-display text-sm font-bold tracking-wide">
                        F-16 1v1 Mode
                      </span>
                    </div>
                    <span className="font-mono-tabular text-sm font-bold text-orange-400">
                      {hud.kills} / 50
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full bg-orange-500 transition-all duration-200"
                      style={{ width: `${Math.min(100, Math.round((hud.kills / 50) * 100))}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Solo vs F-16 (200 HP · No Regen · No Wingmen)
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-sky-400" />
                      <span className="font-display text-sm font-bold tracking-wide">
                        Island Base
                      </span>
                    </div>
                    <span
                      className={`font-mono-tabular text-sm font-bold ${
                        basePct <= 30
                          ? 'text-red-400'
                          : basePct <= 60
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {basePct}% ({hud.baseHp})
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className={`h-full transition-all duration-200 ${
                        basePct <= 30
                          ? 'bg-red-500'
                          : basePct <= 60
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${basePct}%` }}
                    />
                  </div>
                </>
              )}

              {/* Prominent Player Jet Health Bar */}
              <div className="mt-3 border-t border-white/10 pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold tracking-wide text-slate-100">
                    Jet Health
                  </span>
                  <span
                    className={`font-mono-tabular text-sm font-bold ${
                      playerPct <= 30
                        ? 'text-red-400'
                        : playerPct <= 60
                          ? 'text-amber-400'
                          : 'text-sky-400'
                    }`}
                  >
                    {hud.playerHp} / {hud.maxPlayerHp}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      playerPct <= 30
                        ? 'bg-red-500'
                        : playerPct <= 60
                          ? 'bg-amber-500'
                          : 'bg-sky-400'
                    }`}
                    style={{ width: `${playerPct}%` }}
                  />
                </div>
                {hud.playerHp < hud.maxPlayerHp && (
                  <div className="mt-1 text-[11px] font-medium text-emerald-400">
                    {hud.mode === 'f16'
                      ? 'Destroy the F-16 to restore health'
                      : 'No auto-regen · Fly through Island Rings to heal'}
                  </div>
                )}
              </div>

              <div className="mt-2.5 flex items-center gap-2.5 text-xs text-slate-300">
                {hud.mode === 'multiplayer' && hud.multiplayer ? (
                  <>
                    <span className="font-semibold text-cyan-300">
                      Kills {hud.kills}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-tabular">
                      Deaths {hud.multiplayer.deaths}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-tabular">
                      Score: {hud.score.toLocaleString()}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-amber-400">
                      {hud.mode === 'f16' ? `Duel ${hud.wave}/50` : `Wave ${hud.wave}`}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-tabular">
                      {hud.mode === 'f16'
                        ? `Kills ${hud.kills}/50`
                        : hud.kills < 80
                          ? `Kills ${hud.kills}/80`
                          : `Kills ${hud.kills}`}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-tabular">
                      Score: {hud.score.toLocaleString()}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
            {/* Live Pilots Scoreboard (Multiplayer) OR Enemy Locator Box (Singleplayer) */}
            {hud.phase === 'playing' && hud.mode === 'multiplayer' && hud.multiplayer ? (
              <div className="w-[260px] rounded-lg border border-white/15 bg-slate-950/84 px-3.5 py-2.5 text-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-wide text-cyan-300">
                    Pilots Online ({hud.multiplayer.roster.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setEnemyBoxCollapsed((v) => !v)}
                    className="text-[11px] font-medium text-slate-400 hover:text-slate-100"
                  >
                    {enemyBoxCollapsed ? 'Show' : 'Hide'}
                  </button>
                </div>

                {!enemyBoxCollapsed && (
                  <div className="mt-2 space-y-1.5">
                    {hud.multiplayer.roster.map((p) => {
                      const pHpPct = Math.max(
                        0,
                        Math.round((p.hp / p.maxHp) * 100),
                      );
                      const indicator = !p.isSelf
                        ? hud.targetIndicators.find((ti) => ti.remoteId === p.id)
                        : undefined;
                      return (
                        <div
                          key={p.id}
                          className={`rounded border px-2 py-1.5 text-xs ${
                            indicator?.isLocked
                              ? 'border-red-500/80 bg-red-950/50'
                              : p.isSelf
                                ? 'border-cyan-400/50 bg-cyan-950/35'
                                : 'border-white/10 bg-slate-900/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {indicator ? (
                                <ArrowUp
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    indicator.isLocked ? 'text-red-400' : 'text-cyan-300'
                                  }`}
                                  style={{ transform: `rotate(${indicator.relAngleDeg}deg)` }}
                                />
                              ) : null}
                              <span className="truncate font-semibold text-slate-100">
                                {p.name} {p.isSelf ? '(You)' : ''}
                              </span>
                              <span className="shrink-0 rounded border border-white/15 bg-slate-800/90 px-1 py-0.5 font-mono-tabular text-[9px] font-bold uppercase text-cyan-300">
                                {getAircraftSpec(p.aircraftClass).shortName}
                              </span>
                            </div>
                            <span className="font-mono-tabular shrink-0 text-[11px] text-slate-300">
                              {p.kills}K / {p.deaths}D
                              {indicator ? ` · ${indicator.distance}m` : ''}
                            </span>
                          </div>
                          <div className="mt-1 h-1 w-full overflow-hidden bg-slate-800">
                            <div
                              className={`h-full ${
                                !p.alive
                                  ? 'bg-slate-600'
                                  : p.isSelf
                                    ? 'bg-cyan-400'
                                    : indicator?.isLocked
                                      ? 'bg-red-500'
                                      : 'bg-amber-400'
                              }`}
                              style={{ width: `${p.alive ? pHpPct : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    {hud.multiplayer.roster.length <= 1 && (
                      <div className="rounded border border-cyan-500/25 bg-cyan-950/30 px-2 py-1.5 text-[11px] text-cyan-200">
                        Waiting for another pilot — click Invite or open a second tab with Room{' '}
                        <span className="font-mono-tabular font-bold">{hud.multiplayer.roomId}</span>.
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : hud.phase === 'playing' ? (
              <div className="w-[260px] rounded-lg border border-white/15 bg-slate-950/84 px-3.5 py-2.5 text-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-wide text-red-400">
                    Enemy Locations ({hud.targetIndicators.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setEnemyBoxCollapsed((v) => !v)}
                    className="text-[11px] font-medium text-slate-400 hover:text-slate-100"
                  >
                    {enemyBoxCollapsed ? 'Show' : 'Hide'}
                  </button>
                </div>

                {!enemyBoxCollapsed && (
                  <div className="mt-2 space-y-1.5">
                    {hud.targetIndicators.length === 0 ? (
                      <div className="text-[11px] text-slate-400">
                        Airspace clear — awaiting next wave
                      </div>
                    ) : (
                      hud.targetIndicators.slice(0, 4).map((enemy) => {
                        const hpPct = Math.max(
                          0,
                          Math.round((enemy.hp / enemy.maxHp) * 100),
                        );
                        return (
                          <div
                            key={enemy.id}
                            className={`rounded border px-2 py-1.5 text-xs ${
                              enemy.isLocked
                                ? 'border-red-500/75 bg-red-950/50'
                                : 'border-white/10 bg-slate-900/70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <ArrowUp
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    enemy.isLocked
                                      ? 'text-red-400'
                                      : 'text-amber-400'
                                  }`}
                                  style={{
                                    transform: `rotate(${enemy.relAngleDeg}deg)`,
                                  }}
                                />
                                <span className="truncate font-semibold text-slate-100">
                                  {enemy.kind === 'f16'
                                    ? 'F-16 Viper'
                                    : enemy.kind === 'bomber'
                                      ? 'Bomber'
                                      : enemy.kind === 'stealth'
                                        ? 'Stealth'
                                        : 'Scout'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`text-[11px] font-medium ${
                                    enemy.directionLabel === 'Ahead'
                                      ? 'text-emerald-400'
                                      : 'text-sky-300'
                                  }`}
                                >
                                  {enemy.directionLabel}
                                </span>
                                <span className="font-mono-tabular text-[11px] text-slate-400">
                                  {enemy.distance}m
                                </span>
                              </div>
                            </div>
                            <div className="mt-1 h-1 w-full overflow-hidden bg-slate-800">
                              <div
                                className={`h-full ${
                                  enemy.isLocked ? 'bg-red-500' : 'bg-amber-400'
                                }`}
                                style={{ width: `${hpPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                    {hud.targetIndicators.length > 4 && (
                      <div className="text-right text-[11px] text-slate-400">
                        +{hud.targetIndicators.length - 4} more on radar
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            {/* Enemy Locator + Wingmen Stacked in Column 2 to Keep Middle Left Clear */}
            {hud.phase === 'playing' && hud.allies.length > 0 && (
              <div className="w-[244px] rounded-lg border border-white/15 bg-slate-950/84 px-3.5 py-2.5 text-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold tracking-wide text-sky-400">
                    Wingmen ({hud.allies.length})
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Gun &amp; Missiles
                  </span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {hud.allies.map((ally) => {
                    const allyHpPct = Math.max(
                      0,
                      Math.min(100, Math.round((ally.hp / ally.maxHp) * 100)),
                    );
                    return (
                      <div
                        key={ally.id}
                        className="rounded border border-white/10 bg-slate-900/70 px-2 py-1.5 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sky-300">
                            {ally.name}
                          </span>
                          <span
                            className={`font-medium ${
                              ally.state === 'recharging'
                                ? 'text-emerald-400'
                                : ally.state === 'down'
                                  ? 'text-red-400'
                                  : 'text-slate-300'
                            }`}
                          >
                            {ally.state === 'recharging'
                              ? 'Recharging Ammo'
                              : ally.state === 'down'
                                ? ally.name === 'Viper-1'
                                  ? 'Viper 1 is down'
                                  : 'Falcon 2 down'
                                : `${ally.bullets} Gun · ${ally.missiles} Msl`}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden bg-slate-800">
                            <div
                              className={`h-full ${
                                allyHpPct <= 35 ? 'bg-red-500' : 'bg-sky-400'
                              }`}
                              style={{ width: `${allyHpPct}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular text-[10px] text-slate-400">
                            {ally.hp} HP
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-white/15 bg-slate-950/82 px-4 py-2.5">
            <span className="font-display text-lg font-bold tracking-wider text-slate-100">
              Plane Wars
            </span>
          </div>
        )}

        {/* Top-Center Event Banners */}
        <div className="flex flex-col items-center gap-2">
          {hud.waveBanner && hud.phase === 'playing' && (
            <div className="rounded-md border border-amber-400/50 bg-slate-950/90 px-4 py-1.5 text-center">
              <span className="font-display text-sm font-bold tracking-wide text-amber-300">
                {hud.waveBanner}
              </span>
            </div>
          )}
          {hud.rearmNotice && hud.phase === 'playing' && (
            <div className="rounded-md border border-emerald-400/50 bg-slate-950/90 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              {hud.rearmNotice}
            </div>
          )}
          {hud.leaderRadio && hud.phase === 'playing' && (
            <div className="rounded-md border border-red-400/70 bg-slate-950/92 px-4 py-1.5 text-center">
              <span className="font-display text-xs font-bold tracking-wide text-red-300">
                {hud.leaderRadio}
              </span>
            </div>
          )}
          {hud.killFeed && hud.phase === 'playing' && (
            <div className="rounded-md border border-white/15 bg-slate-950/85 px-3 py-1 text-xs font-medium text-slate-200">
              {hud.killFeed}
            </div>
          )}
          {hud.outOfBoundsWarning && hud.phase === 'playing' && (
            <div className="rounded-md border border-red-500/70 bg-red-950/90 px-3.5 py-1 text-xs font-semibold text-red-200">
              Leaving Island Airspace — Turn Back to Base
            </div>
          )}
        </div>

        {/* Top-Right Tactical Island Radar + Action Buttons */}
        <div className="pointer-events-auto flex items-start gap-3">
          {hud.phase !== 'menu' && (
            <div className="relative h-28 w-28 overflow-hidden rounded-full border border-white/20 bg-slate-950/85">
              {/* Radar Rings & Crosshairs */}
              <div className="absolute inset-3 rounded-full border border-sky-400/20" />
              <div className="absolute inset-7 rounded-full border border-sky-400/20" />
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-sky-400/20" />
              <div className="absolute right-0 left-0 top-1/2 h-px bg-sky-400/20" />

              {/* Central Island Base Icon */}
              <div className="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 bg-emerald-400" />

              {/* Player Jet Marker */}
              <div
                className="absolute top-0 left-0"
                style={{
                  transform: `translate3d(${(0.5 + hud.playerRadar.rx * 0.44) * 112}px, ${(0.5 + hud.playerRadar.rz * 0.44) * 112}px, 0) translate(-50%, -50%)`,
                }}
              >
                <ArrowUp
                  className="h-3 w-3 text-sky-300"
                  style={{ transform: `rotate(${hud.playerRadar.headingDeg}deg)` }}
                />
              </div>

              {/* Allied Wingmen Blips */}
              {hud.allies.map(
                (ally) =>
                  ally.state !== 'down' && (
                    <div
                      key={`radar-ally-${ally.id}`}
                      className={`absolute top-0 left-0 h-2 w-2 ${
                        ally.state === 'recharging'
                          ? 'bg-emerald-300'
                          : 'bg-sky-400'
                      }`}
                      style={{
                        transform: `translate3d(${(0.5 + ally.rx * 0.44) * 112}px, ${(0.5 + ally.rz * 0.44) * 112}px, 0) translate(-50%, -50%) rotate(45deg)`,
                      }}
                    />
                  ),
              )}

              {/* Enemy Blips */}
              {hud.radarBlips.map((b) => (
                <div
                  key={b.id}
                  className={`absolute top-0 left-0 h-2 w-2 rounded-full ${
                    b.isLocked
                      ? 'bg-red-500 ring-2 ring-red-300'
                      : b.kind === 'bomber'
                        ? 'bg-amber-400'
                        : 'bg-red-400'
                  }`}
                  style={{
                    transform: `translate3d(${(0.5 + b.rx * 0.44) * 112}px, ${(0.5 + b.rz * 0.44) * 112}px, 0) translate(-50%, -50%)`,
                  }}
                />
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-950/85 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-sky-400" />
              )}
            </button>

            {(hud.phase === 'playing' || hud.phase === 'paused') && (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePause();
                  }}
                  aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-slate-950/85 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  {hud.phase === 'paused' ? (
                    <Play className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Pause className="h-4 w-4 text-slate-200" />
                  )}
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onChangeControlMode(controlMode === 'tablet' ? 'computer' : 'tablet');
                  }}
                  aria-label={`Switch to ${controlMode === 'tablet' ? 'Computer' : 'Tablet'} mode`}
                  title={controlMode === 'tablet' ? 'Tablet Mode Active (Tap for Computer Mode)' : 'Computer Mode Active (Tap for Tablet Mode)'}
                  className={`flex h-11 w-11 flex-col items-center justify-center rounded-lg border text-[9px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    controlMode === 'tablet'
                      ? 'border-cyan-400/60 bg-cyan-950/85 text-cyan-200 hover:bg-cyan-900/80'
                      : 'border-white/15 bg-slate-950/85 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {controlMode === 'tablet' ? (
                    <Tablet className="h-3.5 w-3.5 text-cyan-300" />
                  ) : (
                    <Monitor className="h-3.5 w-3.5 text-sky-300" />
                  )}
                  <span className="mt-0.5 leading-none">
                    {controlMode === 'tablet' ? 'TAB' : 'PC'}
                  </span>
                </button>

                {controlMode === 'tablet' && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleCockpit();
                    }}
                    aria-label={hud.cockpitView ? 'Switch to Chase camera' : 'Switch to Cockpit view'}
                    className={`flex h-11 w-11 flex-col items-center justify-center rounded-lg border text-[9px] font-bold transition-colors ${
                      hud.cockpitView
                        ? 'border-emerald-400/70 bg-emerald-950/85 text-emerald-300'
                        : 'border-white/15 bg-slate-950/85 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span className="mt-0.5 leading-none">
                      {hud.cockpitView ? 'CAM' : 'CKPT'}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* MIDDLE-LEFT CONTROLS & SPECIAL ABILITY PANEL */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <div className="pointer-events-auto fixed left-4 top-1/2 z-20 -translate-y-1/2">
          {controlsCollapsed ? (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                setControlsCollapsed(false);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/88 px-3 py-2 text-xs font-bold text-slate-200 shadow-xl hover:bg-slate-900"
            >
              <span>Controls</span>
              <ChevronRight className="h-3.5 w-3.5 text-sky-400" />
            </button>
          ) : (
            <div className="w-[214px] rounded-xl border border-white/15 bg-slate-950/88 p-2.5 text-slate-100 shadow-xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Plane className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span className="font-display text-xs font-bold tracking-wide text-slate-100">
                    Controls
                  </span>
                  <span className="truncate rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-cyan-300">
                    {activeSpec.shortName}
                  </span>
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setControlsCollapsed(true);
                  }}
                  aria-label="Hide controls"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              {controlMode === 'computer' ? (
                <div className="mt-2 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Move / Boost</span>
                    <span className="font-mono-tabular font-semibold text-slate-100">
                      ↑ ↓ ← →
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Barrel Roll</span>
                    <span className="font-mono-tabular font-semibold text-sky-300">
                      A / D
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Climb / Dive</span>
                    <span className="font-mono-tabular font-semibold text-slate-200">
                      P / L
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Minigun</span>
                    <span className="font-mono-tabular font-semibold text-amber-300">
                      Space
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Missile</span>
                    <span className="font-mono-tabular font-semibold text-red-400">
                      Enter
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Flares</span>
                    <span className="font-mono-tabular font-semibold text-orange-300">
                      O
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Ability</span>
                    <span className="font-mono-tabular font-semibold text-cyan-300">
                      E
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Look Back / View</span>
                    <span className="font-mono-tabular font-semibold text-slate-300">
                      K / 4
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-2 space-y-1 text-[11px] text-slate-300">
                  <div>Left Stick: Turn, Boost, Brake</div>
                  <div>Climb / Dive: Altitude Buttons</div>
                  <div>Right: Roll L/R, Flare, Ability</div>
                  <div>Fire: Gun Hold &amp; Missile Tap</div>
                </div>
              )}

              {/* Active Aircraft Special Ability [E] Button */}
              <div className="mt-2.5 border-t border-white/10 pt-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerAbility();
                  }}
                  disabled={hud.phase !== 'playing' || hud.abilityCooldown > 0}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                    hud.abilityActiveTimer > 0
                      ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200'
                      : hud.abilityCooldown <= 0
                        ? 'border-cyan-400/75 bg-cyan-950/75 text-cyan-100 hover:bg-cyan-900/75'
                        : 'border-white/10 bg-slate-900/80 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                    <span className="flex items-center gap-1 truncate">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      <span className="truncate">{hud.abilityName}</span>
                    </span>
                    <span className="font-mono-tabular shrink-0 text-[10px]">
                      {hud.abilityActiveTimer > 0
                        ? `${hud.abilityActiveTimer.toFixed(1)}s`
                        : hud.abilityCooldown <= 0
                          ? '[E]'
                          : `${hud.abilityCooldown.toFixed(0)}s`}
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all ${
                        hud.abilityActiveTimer > 0
                          ? 'bg-emerald-400'
                          : hud.abilityCooldown <= 0
                            ? 'bg-cyan-400'
                            : 'bg-slate-500'
                      }`}
                      style={{
                        width: `${
                          hud.abilityCooldown <= 0
                            ? 100
                            : Math.max(
                                0,
                                Math.min(
                                  100,
                                  Math.round(
                                    ((hud.abilityMaxCooldown - hud.abilityCooldown) /
                                      Math.max(1, hud.abilityMaxCooldown)) *
                                      100,
                                  ),
                                ),
                              )
                        }%`,
                      }}
                    />
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CENTER OVERLAYS: Title Menu, Pause, Victory, Game Over */}
      {hud.phase === 'menu' && (
        <div className="pointer-events-auto mx-auto my-auto w-[min(580px,92vw)] max-h-[calc(100vh-110px)] overflow-y-auto rounded-xl border border-white/15 bg-slate-950/92 p-5 text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Plane Wars
            </h1>
            {hud.highScore > 0 && (
              <span className="font-mono-tabular text-sm font-semibold text-amber-400">
                Best {hud.highScore.toLocaleString()}
              </span>
            )}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Choose your aircraft and controls, then take flight over the island. Line targets inside your
            aim circle until it turns red, then lock missiles or fire miniguns.
          </p>

          {/* Computer Mode vs Tablet Mode Picker */}
          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-slate-400">
              Controls Mode:
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeControlMode('computer')}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                  controlMode === 'computer'
                    ? 'border-sky-400 bg-sky-950/60 text-white shadow-lg'
                    : 'border-white/10 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Monitor
                  className={`h-5 w-5 shrink-0 ${
                    controlMode === 'computer' ? 'text-sky-300' : 'text-slate-400'
                  }`}
                />
                <div>
                  <div className="font-display text-xs font-bold">Computer Mode</div>
                  <div className="text-[10px] text-slate-400">
                    Keyboard Flight Controls
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeControlMode('tablet')}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                  controlMode === 'tablet'
                    ? 'border-cyan-400 bg-cyan-950/60 text-white shadow-lg'
                    : 'border-white/10 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Tablet
                  className={`h-5 w-5 shrink-0 ${
                    controlMode === 'tablet' ? 'text-cyan-300' : 'text-slate-400'
                  }`}
                />
                <div>
                  <div className="font-display text-xs font-bold">Tablet Mode</div>
                  <div className="text-[10px] text-slate-400">
                    Joystick &amp; Touch Buttons
                  </div>
                </div>
              </button>
            </div>
          </div>

          {controlMode === 'computer' ? (
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-white/10 bg-slate-900/75 p-3.5 text-xs sm:grid-cols-4">
              <div>
                <div className="font-semibold text-slate-100">Arrow Keys</div>
                <div className="mt-0.5 text-slate-400">
                  Forward / Back / Turn
                </div>
              </div>
              <div>
                <div className="font-semibold text-sky-300">A / D · P / L · K</div>
                <div className="mt-0.5 text-slate-400">
                  Barrel Roll · Climb/Dive · Look Back
                </div>
              </div>
              <div>
                <div className="font-semibold text-amber-300">Spacebar</div>
                <div className="mt-0.5 text-slate-400">
                  Miniguns (No Cooldown)
                </div>
              </div>
              <div>
                <div className="font-semibold text-red-400">Enter · O · E</div>
                <div className="mt-0.5 text-slate-400">
                  Missiles · Flares · Ability
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-cyan-500/25 bg-slate-900/75 p-3.5 text-xs sm:grid-cols-4">
              <div>
                <div className="font-semibold text-sky-300">Flight Joystick</div>
                <div className="mt-0.5 text-slate-400">
                  Turn · Boost · Brake
                </div>
              </div>
              <div>
                <div className="font-semibold text-cyan-300">ROLL L / ROLL R</div>
                <div className="mt-0.5 text-slate-400">
                  Left / Right Barrel Roll
                </div>
              </div>
              <div>
                <div className="font-semibold text-amber-300">GUN &amp; MISSILE</div>
                <div className="mt-0.5 text-slate-400">
                  Hold Gun · Tap Missile
                </div>
              </div>
              <div>
                <div className="font-semibold text-orange-300">ABILITY &amp; FLARE</div>
                <div className="mt-0.5 text-slate-400">
                  Special Power · Flares
                </div>
              </div>
            </div>
          )}

          {/* Equipped World Aircraft Card + Garage Button */}
          <div className="mt-4 rounded-xl border border-cyan-400/40 bg-slate-900/80 p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded border border-white/20 bg-slate-800 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-cyan-300">
                    {selectedSpec.countryCode}
                  </span>
                  <span className="font-display truncate text-sm font-bold text-white">
                    {selectedSpec.name}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {selectedSpec.role} · <span className="text-cyan-300">{selectedSpec.abilityName}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-slate-400">
                  <span>{selectedSpec.maxHp} HP</span>
                  <span>·</span>
                  <span>{Math.round(selectedSpec.topSpeed * 8.4)} kts</span>
                  <span>·</span>
                  <span>{selectedSpec.maxBullets} Gun</span>
                  <span>·</span>
                  <span>{selectedSpec.maxMissiles} Missiles</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setGarageOpen(true)}
                className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-cyan-300/70 bg-cyan-500/20 px-4 py-2.5 text-xs font-bold text-cyan-100 transition-colors hover:bg-cyan-500/35"
              >
                <Wrench className="h-4 w-4 text-cyan-300" />
                <span>Garage ({WORLD_AIRCRAFT.length} Planes)</span>
              </button>
            </div>
          </div>

          {/* Environment & Weather Selection */}
          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-slate-400">Environment &amp; Weather:</div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'day' as const, name: 'Day', desc: 'Clear Skies', Icon: Sun, iconColor: 'text-amber-300' },
                { id: 'sunset' as const, name: 'Sunset', desc: 'Golden Hour', Icon: Sunrise, iconColor: 'text-orange-400' },
                { id: 'night' as const, name: 'Night', desc: 'Midnight Ops', Icon: Moon, iconColor: 'text-sky-300' },
                { id: 'storm' as const, name: 'Storm', desc: 'Thunderstorms', Icon: CloudLightning, iconColor: 'text-cyan-300' },
              ].map((env) => (
                <button
                  key={env.id}
                  type="button"
                  onClick={() => setSelectedEnvironment(env.id)}
                  className={`flex flex-col items-center rounded-lg border p-2 text-center transition-all ${
                    selectedEnvironment === env.id
                      ? 'border-cyan-400 bg-cyan-950/60 text-white shadow-lg'
                      : 'border-white/10 bg-slate-900/60 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <env.Icon className={`h-3.5 w-3.5 ${env.iconColor}`} />
                    <span className="font-display text-xs font-bold text-slate-100">{env.name}</span>
                  </div>
                  <span className="mt-0.5 text-[9px] text-cyan-300">{env.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onStartGame('normal', selectedAircraft, selectedEnvironment)}
              className="flex flex-col items-start rounded-lg border border-amber-400/50 bg-amber-500/15 p-4 text-left transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-amber-300">
                  Normal Mode
                </span>
                <Play className="h-4 w-4 fill-current text-amber-400" />
              </div>
              <span className="mt-1 text-xs leading-relaxed text-slate-300">
                Defend the island base with 2 wingmen. Destroy 80 enemies to complete, or continue for a higher score.
              </span>
            </button>

            <button
              type="button"
              onClick={() => onStartGame('f16', selectedAircraft, selectedEnvironment)}
              className="flex flex-col items-start rounded-lg border border-orange-400/50 bg-orange-500/15 p-4 text-left transition-colors hover:bg-orange-500/25 focus-visible:outline-2 focus-visible:outline-orange-300"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-orange-300">
                  F-16 1v1 Mode
                </span>
                <Crosshair className="h-4 w-4 text-orange-400" />
              </div>
              <span className="mt-1 text-xs leading-relaxed text-slate-300">
                No wingmen. Duel 1 F-16 bot at a time (200 HP, no regen). Defeat 50 F-16s to complete.
              </span>
            </button>
          </div>

          {/* Real-Time Multiplayer Dogfight Card */}
          <div className="mt-3 rounded-lg border border-cyan-400/55 bg-cyan-950/35 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-300" />
                <span className="font-display text-base font-bold text-cyan-300">
                  Multiplayer Dogfight
                </span>
              </div>
              <span className="text-[11px] font-medium text-cyan-200/80">
                Live WebSocket Arena
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Battle real pilots in the same 3D sky. Share a Room Code or invite link to fly together.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={callsign}
                onChange={(e) => handleCallsignChange(e.target.value)}
                placeholder="Callsign"
                maxLength={16}
                aria-label="Pilot Callsign"
                className="w-full rounded border border-white/15 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none sm:w-36"
              />
              <input
                type="text"
                value={roomId}
                onChange={(e) =>
                  setRoomId(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9-]/g, '')
                      .slice(0, 16),
                  )
                }
                placeholder="ROOM CODE"
                maxLength={16}
                aria-label="Room Code"
                className="font-mono-tabular w-full rounded border border-white/15 bg-slate-900/90 px-3 py-2 text-xs font-bold uppercase text-cyan-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none sm:w-32"
              />
              <button
                type="button"
                onClick={() =>
                  onStartMultiplayer(
                    roomId || 'ALPHA-1',
                    callsign || 'Pilot-1',
                    selectedAircraft,
                    selectedEnvironment,
                  )
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                <Users className="h-3.5 w-3.5" />
                Launch Multiplayer ({selectedSpec.shortName})
              </button>
            </div>
          </div>

          <div className="mt-4 text-xs text-slate-400">
            Fly through green Island Rings to heal &amp; rearm · Press E for Special Ability · Avoid plunging into the ocean.
          </div>
        </div>
      )}

      {hud.phase === 'paused' && (
        <div className="pointer-events-auto mx-auto my-auto w-[min(440px,90vw)] rounded-xl border border-white/15 bg-slate-950/92 p-6 text-center text-slate-100 shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-white">
            {hud.mode === 'multiplayer' ? 'Flight Menu' : 'Mission Paused'}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {hud.mode === 'multiplayer' && hud.multiplayer
              ? `Room ${hud.multiplayer.roomId} · ${hud.multiplayer.playerCount} Pilot(s) · ${hud.kills} Kills / ${hud.multiplayer.deaths} Deaths`
              : hud.mode === 'f16'
                ? `F-16 Duel ${hud.wave} / 50 · Kills ${hud.kills} / 50`
                : `Wave ${hud.wave} · Kills ${hud.kills} · Base Integrity ${basePct}%`}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeControlMode('computer')}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                controlMode === 'computer'
                  ? 'border-sky-400 bg-sky-950/65 text-sky-200'
                  : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Monitor className="h-4 w-4" />
              Computer Mode
            </button>
            <button
              type="button"
              onClick={() => onChangeControlMode('tablet')}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                controlMode === 'tablet'
                  ? 'border-cyan-400 bg-cyan-950/65 text-cyan-200'
                  : 'border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Tablet className="h-4 w-4" />
              Tablet Mode
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onTogglePause}
              className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume
            </button>
            {hud.mode !== 'multiplayer' ? (
              <button
                type="button"
                onClick={() => onStartGame(hud.mode, hud.aircraftClass, hud.environment)}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Restart
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCopyInvite}
                className="flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-950/60 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-900/70"
              >
                {copiedInvite ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copiedInvite ? 'Copied Link' : 'Copy Invite'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedAircraft(hud.aircraftClass);
                setGarageOpen(true);
              }}
              className="flex items-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-950/60 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-900/70"
            >
              <Wrench className="h-4 w-4" />
              Garage
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              Menu
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'victory' && (
        <div className="pointer-events-auto mx-auto my-auto w-[min(480px,92vw)] rounded-xl border border-emerald-400/50 bg-slate-950/94 p-7 text-slate-100 shadow-2xl">
          <div className="flex items-center gap-3">
            <Trophy className="h-7 w-7 text-amber-400" />
            <h2 className="font-display text-3xl font-bold text-emerald-400">
              {hud.mode === 'f16' ? 'F-16 Mode Complete!' : 'Mission Complete!'}
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-300">
            {hud.mode === 'f16'
              ? 'You defeated all 50 F-16 challengers solo without wingmen.'
              : 'You destroyed 80 hostile aircraft and defended the island airbase. Play again or continue for a higher score.'}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 rounded-lg border border-white/10 bg-slate-900/80 p-4 text-center">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Aircraft Down</div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-amber-400">
                {hud.kills}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Best Score</div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-emerald-400">
                {hud.highScore.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onReturnMenu}
              className="mr-auto rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800"
            >
              Mode Menu
            </button>
            <button
              type="button"
              onClick={() => onStartGame(hud.mode, hud.aircraftClass, hud.environment)}
              className="flex items-center gap-2 rounded-lg border border-white/20 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-100 transition-colors hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
            {hud.mode === 'normal' && (
              <button
                type="button"
                onClick={onContinueEndless}
                className="flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Continue
              </button>
            )}
          </div>
        </div>
      )}

      {hud.phase === 'gameover' && (
        <div className="pointer-events-auto mx-auto my-auto w-[min(460px,92vw)] rounded-xl border border-red-500/40 bg-slate-950/94 p-7 text-slate-100 shadow-2xl">
          <h2 className="font-display text-3xl font-bold text-red-400">
            {hud.defeatReason === 'water'
              ? 'Crashed Into Ocean'
              : hud.defeatReason === 'player'
                ? 'Jet Shot Down'
                : 'Island Base Lost'}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {hud.defeatReason === 'water'
              ? `Your ${activeSpec.shortName} impacted the sea and exploded.`
              : hud.mode === 'f16'
                ? `An F-16 shot down your aircraft at ${hud.kills} / 50 kills.`
                : hud.defeatReason === 'player'
                  ? `Enemy fire brought down your aircraft on Wave ${hud.wave}.`
                  : `Enemy waves overwhelmed your island defenses on Wave ${hud.wave}.`}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 rounded-lg border border-white/10 bg-slate-900/80 p-4 text-center">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Aircraft Down</div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-amber-400">
                {hud.kills}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Best Score</div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-emerald-400">
                {hud.highScore.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onReturnMenu}
              className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800"
            >
              Mode Menu
            </button>
            <button
              type="button"
              onClick={() => onStartGame(hud.mode, hud.aircraftClass, hud.environment)}
              className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        </div>
      )}

      {/* TABLET MULTI-TOUCH FLIGHT & WEAPON CONTROLS */}
      {hud.phase === 'playing' &&
        controlMode === 'tablet' &&
        (hud.mode !== 'multiplayer' || hud.multiplayer?.alive !== false) && (
          <TabletFlightControls
            hud={hud}
            missileReady={missileReady}
            onJoystick={onJoystick}
            onVirtualKey={onVirtualKey}
            onTriggerMissile={onTriggerMissile}
            onTriggerAbility={onTriggerAbility}
          />
        )}

      {/* BOTTOM COLLAPSIBLE WEAPON & FLIGHT DOCK (Computer Mode) */}
      {hud.phase !== 'menu' && controlMode === 'computer' ? (
        <div className="flex flex-col items-center pb-4">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-t-md border border-b-0 border-white/15 bg-slate-950/85 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show HUD
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide HUD
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto w-[min(980px,95vw)] rounded-xl border border-white/15 bg-slate-950/85 px-4 py-3 text-slate-100">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-center sm:gap-4">
                {/* Miniguns (Space — 120 Bullets, No Cooldown) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-300">
                      Miniguns [Space]
                    </span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        hud.bullets <= 20 ? 'text-red-400' : 'text-slate-100'
                      }`}
                    >
                      {hud.bullets} / {hud.maxBullets}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className={`h-full ${
                        hud.bullets <= 20 ? 'bg-red-500' : 'bg-amber-400'
                      }`}
                      style={{ width: `${bulletPct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {hud.bullets === 0
                      ? 'Empty — Fly through Island Rings to Rearm'
                      : 'Rapid Fire · No Cooldown'}
                  </div>
                </div>

                {/* Missiles (Enter — 6 Missiles, 1s Cooldown) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-red-400">
                      Missiles [Enter]
                    </span>
                    <span className="font-mono-tabular font-bold text-slate-100">
                      {hud.missiles} / {hud.maxMissiles}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5">
                    {Array.from({ length: hud.maxMissiles }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-2.5 flex-1 rounded-xs transition-colors ${
                          idx < hud.missiles ? 'bg-red-500' : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <div className="h-1 flex-1 overflow-hidden bg-slate-800">
                      <div
                        className={`h-full ${
                          missileReady ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${missileCooldownPct}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular text-slate-300">
                      {hud.missiles === 0
                        ? 'Empty'
                        : missileReady
                          ? 'Ready'
                          : `${hud.missileCooldown.toFixed(1)}s`}
                    </span>
                  </div>
                </div>

                {/* Countermeasure Flares (O — 200 Flares, Recharge in Island Rings) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-orange-300">
                      Flares [O]
                    </span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        hud.flares <= 30 ? 'text-red-400' : 'text-slate-100'
                      }`}
                    >
                      {hud.flares} / {hud.maxFlares}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className={`h-full ${
                        hud.flares <= 30 ? 'bg-red-500' : 'bg-orange-400'
                      }`}
                      style={{ width: `${flarePct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {hud.flares === 0
                      ? 'Empty — Recharge in Island Rings'
                      : 'Decoy Missiles · Island Rings'}
                  </div>
                </div>

                {/* Flight Telemetry & Key Legend */}
                <div className="flex flex-col justify-between border-t border-white/10 pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                    <span className="font-mono-tabular whitespace-nowrap">
                      {hud.speedKts} kts
                    </span>
                    <span className="text-slate-600">·</span>
                    <span
                      className={`font-mono-tabular whitespace-nowrap font-bold ${
                        hud.supersonic ? 'text-sky-300' : 'text-slate-200'
                      }`}
                    >
                      M {hud.mach.toFixed(2)}
                      {hud.supersonic ? ' SUPERSONIC' : ''}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-tabular whitespace-nowrap">
                      Alt {hud.altitudeM}m
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1.5 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Crosshair className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                      <span className="truncate">
                        ↑↓←→ Move · A/D Roll · P/L Up/Dn · O Flares
                      </span>
                    </div>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleCockpit();
                      }}
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold transition-colors ${
                        hud.cockpitView
                          ? 'border-emerald-400/70 bg-emerald-950/70 text-emerald-300'
                          : 'border-white/20 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      [4] {hud.cockpitView ? 'Chase' : 'Cockpit'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Interactive Cockpit Console Pushbuttons (visible in Cockpit Mode) */}
              {hud.cockpitView && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <TabletHoldButton
                      keyCode="Space"
                      onVirtualKey={onVirtualKey}
                      disabled={hud.bullets === 0}
                      ariaLabel="Fire Minigun"
                      className={`rounded border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                        hud.bullets > 0
                          ? 'border-amber-400/60 bg-amber-950/70 text-amber-300 active:bg-amber-500 active:text-slate-950'
                          : 'border-white/10 bg-slate-900/70 text-slate-500'
                      }`}
                    >
                      GUN [Space]
                    </TabletHoldButton>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerMissile();
                      }}
                      disabled={hud.missiles === 0 || !missileReady}
                      className={`rounded border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                        hud.missiles > 0 && missileReady
                          ? 'border-red-400/70 bg-red-950/75 text-red-300 hover:bg-red-900/80 active:bg-red-500 active:text-slate-950'
                          : 'border-white/10 bg-slate-900/70 text-slate-500'
                      }`}
                    >
                      MISSILE [Enter]
                    </button>

                    <TabletHoldButton
                      keyCode="KeyO"
                      onVirtualKey={onVirtualKey}
                      disabled={hud.flares === 0}
                      ariaLabel="Deploy Countermeasure Flares"
                      className={`rounded border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                        hud.flares > 0
                          ? 'border-orange-400/70 bg-orange-950/75 text-orange-300 hover:bg-orange-900/80 active:bg-orange-500 active:text-slate-950'
                          : 'border-white/10 bg-slate-900/70 text-slate-500'
                      }`}
                    >
                      FLARES [O]
                    </TabletHoldButton>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerAbility();
                      }}
                      disabled={hud.abilityCooldown > 0}
                      className={`rounded border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                        hud.abilityActiveTimer > 0
                          ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200'
                          : hud.abilityCooldown <= 0
                            ? 'border-cyan-400/70 bg-cyan-950/75 text-cyan-300 hover:bg-cyan-900/80'
                            : 'border-white/10 bg-slate-900/70 text-slate-500'
                      }`}
                    >
                      ABILITY [E]
                    </button>

                    <TabletHoldButton
                      keyCode="ArrowUp"
                      onVirtualKey={onVirtualKey}
                      ariaLabel="Engage Afterburner"
                      className={`rounded border px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors ${
                        hud.supersonic
                          ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                          : 'border-sky-400/50 bg-slate-900 text-sky-300 hover:bg-slate-800 active:bg-sky-500 active:text-slate-950'
                      }`}
                    >
                      AFTERBURNER [↑]
                    </TabletHoldButton>

                    <TabletHoldButton
                      keyCode="ArrowDown"
                      onVirtualKey={onVirtualKey}
                      ariaLabel="Airbrake"
                      className="rounded border border-white/20 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 active:bg-slate-700"
                    >
                      BRAKE [↓]
                    </TabletHoldButton>

                    <TabletHoldButton
                      keyCode="KeyP"
                      onVirtualKey={onVirtualKey}
                      ariaLabel="Climb"
                      className="rounded border border-white/20 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 active:bg-slate-700"
                    >
                      CLIMB [P]
                    </TabletHoldButton>

                    <TabletHoldButton
                      keyCode="KeyL"
                      onVirtualKey={onVirtualKey}
                      ariaLabel="Dive"
                      className="rounded border border-white/20 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 active:bg-slate-700"
                    >
                      DIVE [L]
                    </TabletHoldButton>

                    <TabletHoldButton
                      keyCode="KeyA"
                      onVirtualKey={onVirtualKey}
                      ariaLabel="Barrel Roll Left"
                      className="rounded border border-sky-400/50 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-800 active:bg-sky-500 active:text-slate-950"
                    >
                      ROLL L [A]
                    </TabletHoldButton>

                    <TabletHoldButton
                      keyCode="KeyD"
                      onVirtualKey={onVirtualKey}
                      ariaLabel="Barrel Roll Right"
                      className="rounded border border-sky-400/50 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-800 active:bg-sky-500 active:text-slate-950"
                    >
                      ROLL R [D]
                    </TabletHoldButton>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setHudThemeIdx((i) => (i + 1) % HUD_THEMES.length);
                      }}
                      className="rounded border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-1 font-mono-tabular text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/70"
                    >
                      HUD: {hudTheme.label}
                    </button>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleCockpit();
                      }}
                      className="rounded border border-white/25 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-slate-700"
                    >
                      CHASE [4]
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div />
      )}

      {/* WORLD AIRCRAFT GARAGE MODAL */}
      {garageOpen && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6">
          <div className="flex max-h-[90vh] w-[min(920px,96vw)] flex-col overflow-hidden rounded-2xl border border-cyan-400/40 bg-slate-950/96 text-slate-100 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Wrench className="h-5 w-5 text-cyan-300" />
                <div>
                  <h2 className="font-display text-lg font-bold tracking-wide text-white">
                    World Aircraft Garage
                  </h2>
                  <p className="text-xs text-slate-400">
                    {WORLD_AIRCRAFT.length} iconic aircraft from around the world with unique stats and special abilities
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGarageOpen(false)}
                aria-label="Close garage"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Region Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-slate-900/60 px-5 py-2.5">
              {(
                ['All', 'North America', 'Europe & Eurasia', 'Asia-Pacific', 'Classics'] as const
              ).map((region) => {
                const count =
                  region === 'All'
                    ? WORLD_AIRCRAFT.length
                    : WORLD_AIRCRAFT.filter((a) => a.region === region).length;
                return (
                  <button
                    key={region}
                    type="button"
                    onClick={() => setGarageRegion(region)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      garageRegion === region
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-white/10 bg-slate-900/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {region} ({count})
                  </button>
                );
              })}
            </div>

            {/* Two-Pane Browser + Spec Inspector */}
            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[1.25fr_1fr]">
              {/* Left Grid: All Matching Planes */}
              <div className="grid grid-cols-1 gap-2 overflow-y-auto p-4 sm:grid-cols-2 md:border-r md:border-white/10">
                {garageFilteredAircraft.map((ac) => {
                  const isSelected = selectedAircraft === ac.id;
                  return (
                    <button
                      key={ac.id}
                      type="button"
                      onClick={() => {
                        setSelectedAircraft(ac.id);
                        if (hud.phase === 'menu') {
                          onPreviewAircraft(ac.id);
                        }
                      }}
                      className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-cyan-400 bg-cyan-950/55 shadow-lg'
                          : 'border-white/10 bg-slate-900/65 hover:border-white/25 hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded border border-white/15 bg-slate-800 px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-cyan-300">
                              {ac.countryCode}
                            </span>
                            <span className="font-display truncate text-sm font-bold text-white">
                              {ac.shortName}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-medium text-slate-300">
                            {ac.name}
                          </div>
                        </div>
                        <span
                          className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/30"
                          style={{ backgroundColor: ac.palette.stripeHex }}
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10px]">
                        <span className="truncate font-medium text-cyan-300">
                          {ac.abilityName}
                        </span>
                        <span className="font-mono-tabular shrink-0 text-slate-400">
                          {ac.maxHp} HP
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Inspector: Selected Aircraft Specs & Special Ability */}
              <div className="flex flex-col justify-between overflow-y-auto bg-slate-900/45 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border border-cyan-400/40 bg-cyan-950/70 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-cyan-200">
                      {selectedSpec.country}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      {selectedSpec.role}
                    </span>
                  </div>

                  <h3 className="font-display mt-2 text-2xl font-bold text-white">
                    {selectedSpec.name}
                  </h3>

                  {/* Performance Bars */}
                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Airframe Armor</span>
                        <span className="font-mono-tabular font-bold text-sky-300">
                          {selectedSpec.maxHp} HP
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${Math.min(100, Math.round((selectedSpec.maxHp / 1400) * 100))}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Top Speed</span>
                        <span className="font-mono-tabular font-bold text-emerald-300">
                          {Math.round(selectedSpec.topSpeed * 8.4)} kts
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${Math.min(100, Math.round((selectedSpec.topSpeed / 128) * 100))}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Turn Agility</span>
                        <span className="font-mono-tabular font-bold text-amber-300">
                          {(selectedSpec.turnRate * 4).toFixed(1)}G
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-amber-400"
                          style={{ width: `${Math.min(100, Math.round((selectedSpec.turnRate / 2.75) * 100))}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-lg border border-white/10 bg-slate-950/70 p-2">
                        <div className="text-[10px] text-slate-400">Cannon</div>
                        <div className="font-mono-tabular text-xs font-bold text-amber-300">
                          {selectedSpec.maxBullets} ({selectedSpec.gunDamage}d)
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-slate-950/70 p-2">
                        <div className="text-[10px] text-slate-400">Missiles</div>
                        <div className="font-mono-tabular text-xs font-bold text-red-400">
                          {selectedSpec.maxMissiles} Racks
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-slate-950/70 p-2">
                        <div className="text-[10px] text-slate-400">Flares</div>
                        <div className="font-mono-tabular text-xs font-bold text-orange-300">
                          {selectedSpec.maxFlares}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Special Ability Card */}
                  <div className="mt-4 rounded-xl border border-cyan-400/40 bg-cyan-950/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
                        <Sparkles className="h-4 w-4 text-cyan-300" />
                        <span>Special Ability [E]</span>
                      </div>
                      <span className="font-mono-tabular text-[11px] font-semibold text-cyan-300">
                        {selectedSpec.abilityCooldownSec}s CD
                      </span>
                    </div>
                    <div className="font-display mt-1.5 text-sm font-bold text-white">
                      {selectedSpec.abilityName}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {selectedSpec.abilityDesc}
                    </p>
                  </div>
                </div>

                {/* Confirm / Launch Action */}
                <div className="mt-5 flex items-center justify-end gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setGarageOpen(false)}
                    className="rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Close
                  </button>
                  {hud.phase === 'menu' ? (
                    <button
                      type="button"
                      onClick={() => {
                        onPreviewAircraft(selectedSpec.id);
                        setGarageOpen(false);
                      }}
                      className="flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                    >
                      <Check className="h-4 w-4" />
                      Equip {selectedSpec.shortName}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setGarageOpen(false);
                        if (hud.mode === 'multiplayer' && hud.multiplayer) {
                          onStartMultiplayer(
                            hud.multiplayer.roomId,
                            hud.multiplayer.callsign,
                            selectedSpec.id,
                            hud.environment,
                          );
                        } else {
                          onStartGame(hud.mode, selectedSpec.id, hud.environment);
                        }
                      }}
                      className="flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {hud.mode === 'multiplayer'
                        ? `Rejoin as ${selectedSpec.shortName}`
                        : `Fly ${selectedSpec.shortName}`}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
