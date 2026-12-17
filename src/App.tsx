import { useCallback, useEffect, useRef, useState } from 'react';
import { TacticalHud } from './components/TacticalHud';
import { DEFAULT_AIRCRAFT_ID, getAircraftSpec } from './game/aircraftCatalog';
import { PlaneWarsEngine } from './game/PlaneWarsEngine';
import { AircraftClass, ControlMode, GameMode, HudState } from './game/types';
import { PokiSdkHelper } from './game/pokiSdk';

const CONTROL_MODE_KEY = 'plane_wars_control_mode_v1';

function detectInitialControlMode(): ControlMode {
  if (typeof window === 'undefined') return 'computer';
  try {
    const saved = window.localStorage.getItem(CONTROL_MODE_KEY);
    if (saved === 'computer' || saved === 'tablet') return saved;
    if (
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    ) {
      return 'tablet';
    }
  } catch {
    // Ignore detection errors
  }
  return 'computer';
}

const DEFAULT_SPEC = getAircraftSpec(DEFAULT_AIRCRAFT_ID);

const INITIAL_HUD: HudState = {
  phase: 'menu',
  mode: 'normal',
  aircraftClass: DEFAULT_AIRCRAFT_ID,
  environment: 'day',
  score: 0,
  highScore: 0,
  wave: 1,
  enemiesRemaining: 0,
  waveBanner: null,
  baseHp: 1000,
  maxBaseHp: 1000,
  playerHp: DEFAULT_SPEC.maxHp,
  maxPlayerHp: DEFAULT_SPEC.maxHp,
  bullets: DEFAULT_SPEC.maxBullets,
  maxBullets: DEFAULT_SPEC.maxBullets,
  missiles: DEFAULT_SPEC.maxMissiles,
  maxMissiles: DEFAULT_SPEC.maxMissiles,
  missileCooldown: 0,
  maxMissileCooldown: DEFAULT_SPEC.missileCooldown,
  flares: DEFAULT_SPEC.maxFlares,
  maxFlares: DEFAULT_SPEC.maxFlares,
  speedKts: 0,
  mach: 0,
  supersonic: false,
  cockpitView: false,
  altitudeM: 0,
  headingDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  aimLocked: false,
  lockedTarget: null,
  incomingMissileWarning: false,
  hitFlash: false,
  killFeed: null,
  leaderRadio: null,
  rearmNotice: null,
  outOfBoundsWarning: false,
  radarBlips: [],
  playerRadar: { rx: 0, rz: 0.35, headingDeg: 0 },
  targetIndicators: [],
  allies: [],
  rearmBeacon: null,
  playerDamagedFlash: false,
  defeatReason: null,
  kills: 0,
  accuracyPct: 0,
  abilityKind: DEFAULT_SPEC.abilityKind,
  abilityName: DEFAULT_SPEC.abilityName,
  abilityCooldown: 0,
  abilityMaxCooldown: DEFAULT_SPEC.abilityCooldownSec,
  abilityActiveTimer: 0,
  multiplayer: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PlaneWarsEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [controlMode, setControlMode] = useState<ControlMode>(detectInitialControlMode);

  useEffect(() => {
    PokiSdkHelper.init();
    const container = mountRef.current;
    if (!container) return;

    const engine = new PlaneWarsEngine(container, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const prevPhaseRef = useRef(hud.phase);
  useEffect(() => {
    if (prevPhaseRef.current !== 'gameover' && hud.phase === 'gameover') {
      PokiSdkHelper.commercialBreak(() => {
        console.log('Poki commercial break completed.');
      });
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase]);

  const handleControlModeChange = useCallback((nextMode: ControlMode) => {
    setControlMode(nextMode);
    if (nextMode === 'computer') {
      engineRef.current?.setJoystick(0, 0);
    }
    try {
      window.localStorage.setItem(CONTROL_MODE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleStartGame = useCallback(
    (mode: GameMode, aircraftClass: AircraftClass = 'f35', environment: 'day' | 'sunset' | 'night' | 'storm' = 'day') => {
      engineRef.current?.startNewGame(mode, aircraftClass, environment);
    },
    [],
  );

  const handleStartMultiplayer = useCallback(
    (
      roomId: string,
      callsign: string,
      aircraftClass: AircraftClass = 'f35',
      environment: 'day' | 'sunset' | 'night' | 'storm' = 'day',
    ) => {
      engineRef.current?.startMultiplayer(roomId, callsign, aircraftClass, environment);
    },
    [],
  );

  const handleContinueEndless = useCallback(() => {
    engineRef.current?.continueEndless();
  }, []);

  const handleReturnMenu = useCallback(() => {
    engineRef.current?.returnToMenu();
  }, []);

  const handleTogglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setHud((curr) => {
      if (curr.phase === 'playing') engine.setPhase('paused');
      else if (curr.phase === 'paused') engine.setPhase('playing');
      return curr;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMuted((prev) => {
      const next = !prev;
      engine.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleCockpit = useCallback(() => {
    engineRef.current?.toggleCockpitView();
  }, []);

  const handleTriggerMissile = useCallback(() => {
    engineRef.current?.triggerMissile();
  }, []);

  const handleTriggerAbility = useCallback(() => {
    engineRef.current?.triggerAbility();
  }, []);

  const handlePreviewAircraft = useCallback((aircraftClass: AircraftClass) => {
    engineRef.current?.previewAircraft(aircraftClass);
  }, []);

  const handleVirtualKey = useCallback((code: string, pressed: boolean) => {
    engineRef.current?.setVirtualKey(code, pressed);
  }, []);

  const handleJoystick = useCallback((nx: number, ny: number) => {
    engineRef.current?.setJoystick(nx, ny);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950 select-none">
      {/* Dedicated WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Plane Wars 3D Viewport"
      />

      {/* Semantic Tactical HUD Overlay */}
      <TacticalHud
        hud={hud}
        muted={muted}
        controlMode={controlMode}
        onChangeControlMode={handleControlModeChange}
        onToggleMute={handleToggleMute}
        onStartGame={handleStartGame}
        onStartMultiplayer={handleStartMultiplayer}
        onContinueEndless={handleContinueEndless}
        onReturnMenu={handleReturnMenu}
        onTogglePause={handleTogglePause}
        onToggleCockpit={handleToggleCockpit}
        onTriggerMissile={handleTriggerMissile}
        onTriggerAbility={handleTriggerAbility}
        onPreviewAircraft={handlePreviewAircraft}
        onVirtualKey={handleVirtualKey}
        onJoystick={handleJoystick}
      />
    </main>
  );
}
