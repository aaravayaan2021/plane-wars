import { useEffect, useRef, useState } from 'react';
import { TacticalHud } from './components/TacticalHud';
import { PlaneWarsEngine } from './game/PlaneWarsEngine';
import { AircraftClass, GameMode, HudState } from './game/types';
import { PokiSdkHelper } from './game/pokiSdk';

const INITIAL_HUD: HudState = {
  phase: 'menu',
  mode: 'normal',
  score: 0,
  highScore: 0,
  wave: 1,
  enemiesRemaining: 0,
  waveBanner: null,
  baseHp: 1000,
  maxBaseHp: 1000,
  playerHp: 900,
  maxPlayerHp: 900,
  bullets: 120,
  maxBullets: 120,
  missiles: 6,
  maxMissiles: 6,
  missileCooldown: 0,
  maxMissileCooldown: 1.0,
  flares: 200,
  maxFlares: 200,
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
  multiplayer: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PlaneWarsEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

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
        console.log("Poki commercial break completed.");
      });
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase]);

  const handleStartGame = (mode: GameMode, aircraftClass: AircraftClass = 'f35') => {
    engineRef.current?.startNewGame(mode, aircraftClass);
  };

  const handleStartMultiplayer = (roomId: string, callsign: string) => {
    engineRef.current?.startMultiplayer(roomId, callsign);
  };

  const handleTogglePause = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (hud.phase === 'playing') engine.setPhase('paused');
    else if (hud.phase === 'paused') engine.setPhase('playing');
  };

  const handleToggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !muted;
    setMuted(next);
    engine.setMuted(next);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950">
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
        onToggleMute={handleToggleMute}
        onStartGame={handleStartGame}
        onStartMultiplayer={handleStartMultiplayer}
        onContinueEndless={() => engineRef.current?.continueEndless()}
        onReturnMenu={() => engineRef.current?.returnToMenu()}
        onTogglePause={handleTogglePause}
        onToggleCockpit={() => engineRef.current?.toggleCockpitView()}
        onTriggerMissile={() => engineRef.current?.triggerMissile()}
        onVirtualKey={(code, pressed) =>
          engineRef.current?.setVirtualKey(code, pressed)
        }
        onSelectPerk={(perkId) => engineRef.current?.selectPerk(perkId)}
      />
    </main>
  );
}
