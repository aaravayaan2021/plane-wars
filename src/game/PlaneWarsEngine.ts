import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_AIRCRAFT_ID, getAircraftSpec } from './aircraftCatalog';
import { SoundEngine } from './audio';
import {
  AirbaseRig,
  buildAirbase,
  buildEnemyAircraft,
  buildEnvironment,
  buildMissileProjectile,
  buildPlayerJet,
  DestructibleObstacle,
  EnemyRig,
  groundHeightAt,
  PLATEAU_Y,
  PlayerJetRig,
  TreeBreakAssets,
} from './models';
import {
  ClientToServerMsg,
  FlareSpawnPayload,
  MissileNetSnapshot,
  MultiplayerLivery,
  MultiplayerRosterEntry,
  PlayerNetSnapshot,
  ServerToClientMsg,
} from './multiplayerTypes';
import { createParticleGlowTexture, createSkyDomeTexture } from './textures';
import {
  AircraftClass,
  AllyIndicator,
  EnemyKind,
  GameMode,
  GamePhase,
  HudState,
  RadarBlip,
  TargetIndicator,
} from './types';

interface ActiveEnemy {
  id: number;
  kind: EnemyKind;
  label: string;
  rig: EnemyRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  heading: number;
  pitch: number;
  roll: number;
  speed: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  missileCooldown: number;
  orbitDir: number;
  points: number;
}

interface ActiveAlly {
  id: number;
  name: string;
  rig: PlayerJetRig;
  pos: THREE.Vector3;
  heading: number;
  pitch: number;
  roll: number;
  speed: number;
  hp: number;
  maxHp: number;
  bullets: number;
  maxBullets: number;
  missiles: number;
  maxMissiles: number;
  missileCooldown: number;
  minigunTimer: number;
  muzzleFlashTimer: number;
  nextPylonIndex: number;
  rearmCooldown: number;
  state: 'combat' | 'recharging' | 'down';
  targetEnemyId: number | null;
  patrolOffsetAngle: number;
}

interface BulletProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  fromEnemy: boolean;
  byPlayer: boolean;
  damage: number;
  visualOnly?: boolean;
}

interface RemotePlayerEntity {
  id: string;
  numericId: number;
  name: string;
  livery: MultiplayerLivery;
  aircraftClass: AircraftClass;
  rig: PlayerJetRig;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  heading: number;
  targetHeading: number;
  pitch: number;
  targetPitch: number;
  roll: number;
  targetRoll: number;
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
  trailTimer: number;
  smokeTimer: number;
}

interface RemoteMissileEntity {
  id: string;
  ownerId: string;
  targetId: string | null;
  decoyed: boolean;
  mesh: THREE.Group;
  flame: THREE.Mesh;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  vel: THREE.Vector3;
}

interface ActiveFlare {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  smokeTimer: number;
}

interface HomingMissile {
  mesh: THREE.Group;
  flame: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  targetId: number | null;
  locked: boolean;
  byPlayer: boolean;
  fromEnemy: boolean;
  enemyTargetKind?: 'player' | 'ally' | 'base';
  targetAllyId?: number | null;
  decoyFlare?: ActiveFlare | null;
  life: number;
  speed: number;
}

interface DroppedBomb {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
}

interface ExplosionParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: THREE.Vector3;
  gravity: number;
  drag: number;
  bounce: number;
  flutterPhase: number;
  flutterAmp: number;
  groundOffset: number;
}

interface FallingTree {
  group: THREE.Group;
  axis: THREE.Vector3;
  angle: number;
  angVel: number;
  vel: THREE.Vector3;
  groundHit: boolean;
  bounceCount: number;
  restTime: number;
  age: number;
  tipHeight: number;
  species: 'pine' | 'broadleaf' | 'palm';
  baseScale: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  pivotQuat: THREE.Quaternion;
  crownMat?: THREE.MeshStandardMaterial;
  settleAngle: number;
}

// Pre-allocated scratch math helpers (zero per-frame GC churn)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _segAB = new THREE.Vector3();
const _segAP = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _rollPullQuat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _plusX = new THREE.Vector3(1, 0, 0);
const _minusZ = new THREE.Vector3(0, 0, -1);
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

function distToSegmentSq(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
): number {
  _segAB.copy(b).sub(a);
  const abLenSq = _segAB.lengthSq();
  if (abLenSq <= 1e-6) return p.distanceToSquared(a);
  _segAP.copy(p).sub(a);
  const t = THREE.MathUtils.clamp(_segAP.dot(_segAB) / abLenSq, 0, 1);
  _segAB.multiplyScalar(t).add(a);
  return p.distanceToSquared(_segAB);
}

const HIGH_SCORE_KEY = 'plane_wars_high_score_v1';

export class PlaneWarsEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudState) => void;
  private sound = new SoundEngine();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private glowTexture!: THREE.CanvasTexture;

  private playerRig!: PlayerJetRig;
  private airbaseRig!: AirbaseRig;
  private cloudsMesh!: THREE.InstancedMesh;
  private cloudMat!: THREE.MeshBasicMaterial;
  private oceanUniforms!: { uTime: { value: number } };
  private oceanEnvUniforms!: {
    uDeepColor: { value: THREE.Color };
    uReefColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  private starsMat!: THREE.PointsMaterial;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private explosionFlashLight!: THREE.PointLight;
  private muzzleLight!: THREE.PointLight;
  private wingtipTrailTimer = 0;
  private damageSmokeTimer = 0;
  private cameraShakeAmp = 0;
  private smoothedCamPos = new THREE.Vector3(0, 55, 155);
  private freeSprites: THREE.Sprite[] = [];

  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private lastTime = 0;
  private elapsed = 0;

  // Game State
  private phase: GamePhase = 'menu';
  private mode: GameMode = 'normal';
  private environment: 'day' | 'sunset' | 'night' | 'storm' = 'day';
  private skyDomeMat!: THREE.MeshBasicMaterial;
  private sunHaloMat!: THREE.SpriteMaterial;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private lightningTimer = 0;
  private lightningFlashDuration = 0;
  private thunderTimer: number | null = null;
  private victoryTriggered = false;
  private score = 0;
  private highScore = 0;
  private wave = 1;
  private waveClearTimer = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;

  private baseHp = 1000;
  private readonly maxBaseHp = 1000;
  private playerHp = 900;
  private maxPlayerHp = 900;
  private aircraftClass: AircraftClass = DEFAULT_AIRCRAFT_ID;
  private builtAircraftClass: AircraftClass = DEFAULT_AIRCRAFT_ID;

  private bullets = 120;
  private maxBullets = 120;
  private missiles = 6;
  private maxMissiles = 6;
  private missileCooldown = 0;
  private maxMissileCooldown = 1.0;
  private flares = 200;
  private maxFlares = 200;
  private flareFireTimer = 0;

  private activeTopSpeed = 92;
  private activeTurnRate = 1.95;
  private muzzleDamage = 26;

  private minigunFireTimer = 0;
  private muzzleFlashTimer = 0;
  private nextPylonIndex = 0;
  private rearmCooldown = 0;
  private rearmNotice: string | null = null;
  private rearmNoticeTimer = 0;
  private killFeed: string | null = null;
  private killFeedTimer = 0;
  private leaderRadio: string | null = null;
  private leaderRadioTimer = 0;
  private hitFlashTimer = 0;
  private playerDamagedTimer = 0;
  private defeatReason: 'base' | 'player' | 'water' | null = null;

  private shotsFired = 0;
  private shotsHit = 0;
  private kills = 0;

  // Player kinematics
  private playerPos = new THREE.Vector3(-14, 28, 125);
  private playerHeading = 0; // 0 = looking along -Z toward base
  private playerSpeed = 28;
  private playerMach = 0.35;
  private wasSupersonic = false;
  private playerRoll = 0;
  private playerBankRoll = 0;
  private playerPitch = 0;
  private playerAltitude = 28;
  private playerBaseY = 28;
  private barrelRollDir: -1 | 0 | 1 = 0;
  private barrelRollProgress = 0;
  private queuedBarrelDir: -1 | 0 | 1 = 0;
  private barrelLateralPrev = 0;

  // Input flags
  private keys: Record<string, boolean> = {};
  private joyTurn = 0;
  private joyThrust = 0;
  private cockpitView = false;
  private wasLookingBack = false;
  private lockedTargetId: number | null = null;
  private lockedRemotePlayerId: string | null = null;
  private wasAimLocked = false;
  private nextEntityId = 1;

  // Multiplayer WebSocket state
  private ws: WebSocket | null = null;
  private mpWantConnect = false;
  private mpConnected = false;
  private mpReconnecting = false;
  private mpRoomId = 'ALPHA-1';
  private mpCallsign = 'Pilot-1';
  private mpAircraftClass: AircraftClass = 'f35';
  private mpSelfId: string | null = null;
  private mpAlive = true;
  private mpRespawnInSec = 0;
  private mpDeaths = 0;
  private mpPingMs: number | null = null;
  private mpReconnectTimer: number | null = null;
  private mpStateSendTimer = 0;
  private mpPingTimer = 0;
  private remotePlayers = new Map<string, RemotePlayerEntity>();
  private remoteMissiles = new Map<string, RemoteMissileEntity>();
  private mpRoster: MultiplayerRosterEntry[] = [];

  // Active simulation entities
  private allies: ActiveAlly[] = [];
  private enemies: ActiveEnemy[] = [];
  private bulletPool: BulletProjectile[] = [];
  private activeMissiles: HomingMissile[] = [];
  private activeFlares: ActiveFlare[] = [];
  private bombs: DroppedBomb[] = [];
  private particles: ExplosionParticle[] = [];
  private obstacles: DestructibleObstacle[] = [];
  private debris: DebrisChunk[] = [];

  // Shared projectile & debris geometries/materials
  private playerBulletGeo = new THREE.BoxGeometry(0.18, 0.18, 2.8);
  private enemyBulletGeo = new THREE.BoxGeometry(0.32, 0.32, 3.8);
  private playerBulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private allyBulletMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  private flareGeo = new THREE.SphereGeometry(0.34, 6, 6);
  private flareMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  private bombGeo = PlaneWarsEngine.createMk82BombGeometry();
  private bombMat = new THREE.MeshStandardMaterial({
    color: 0x3f4a3c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
    roughness: 0.36,
    metalness: 0.72,
  });
  private treeAssets!: TreeBreakAssets;
  private pineSprigMat!: THREE.MeshStandardMaterial;
  private broadSprigMat!: THREE.MeshStandardMaterial;
  private treeStumps: THREE.Group[] = [];
  private fallingTrees: FallingTree[] = [];
  private rockDebrisGeo = new THREE.DodecahedronGeometry(0.95, 0);
  private rockDebrisMat = new THREE.MeshStandardMaterial({
    color: 0x626970,
    roughness: 0.9,
    metalness: 0.06,
  });

  private static createMk82BombGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    // Body along -Z (nose toward -Z, tail fins at +Z)
    const body = new THREE.CylinderGeometry(0.32, 0.32, 1.8, 12);
    body.rotateX(Math.PI / 2);
    parts.push(body.toNonIndexed());

    const nose = new THREE.ConeGeometry(0.32, 0.72, 12);
    nose.rotateX(-Math.PI / 2);
    nose.translate(0, 0, -1.26);
    parts.push(nose.toNonIndexed());

    const tailCone = new THREE.CylinderGeometry(0.18, 0.32, 0.55, 10);
    tailCone.rotateX(Math.PI / 2);
    tailCone.translate(0, 0, 1.15);
    parts.push(tailCone.toNonIndexed());

    for (let i = 0; i < 4; i++) {
      const fin = new THREE.BoxGeometry(0.05, 0.64, 0.52);
      fin.rotateZ((i * Math.PI) / 2 + Math.PI / 4);
      fin.translate(0, 0, 1.28);
      parts.push(fin.toNonIndexed());
    }
    return mergeGeometries(parts)!;
  }

  constructor(container: HTMLElement, onHudUpdate: (hud: HudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = window.localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = parseInt(saved, 10) || 0;
    } catch {
      // Ignore storage failures
    }

    this.initScene();
    this.bindEvents();
    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9fb8cf, 0.00052);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.65, 3600);
    this.camera.position.set(0, 55, 155);
    this.smoothedCamPos.copy(this.camera.position);

    // Mandatory studio/outdoor environment reflection via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Sky Dome
    const skyTex = createSkyDomeTexture();
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(2400, 24, 16),
      this.skyDomeMat,
    );
    this.scene.add(skyDome);

    // 3-point warm/cool outdoor lighting rig
    const hemi = new THREE.HemisphereLight(0x9bd0ff, 0x3b4d34, 0.72);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.15);
    sun.position.set(165, 220, 120);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 900;
    const d = 300;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-140, 80, -160);
    this.scene.add(rim);
    this.rimLight = rim;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.glowTexture = createParticleGlowTexture();

    // Pre-allocate reusable smoke/explosion sprite pool (zero per-frame SpriteMaterial allocations)
    const poolSize = this.isSoftwareGl ? 140 : 320;
    for (let i = 0; i < poolSize; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTexture,
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      sprite.visible = false;
      this.scene.add(sprite);
      this.freeSprites.push(sprite);
    }

    // Build Island terrain, ocean, trees, rocks, clouds & night stars
    const env = buildEnvironment(this.scene, maxAniso);
    this.cloudsMesh = env.clouds;
    this.cloudMat = env.cloudMat;
    this.oceanUniforms = env.oceanUniforms;
    this.oceanEnvUniforms = env.oceanEnvUniforms;
    this.obstacles = env.obstacles;
    this.treeAssets = env.treeAssets;
    this.pineSprigMat = this.treeAssets.leafSprigMat.clone();
    this.pineSprigMat.color.setHex(0x4f8e52);
    this.broadSprigMat = this.treeAssets.leafSprigMat.clone();
    this.broadSprigMat.color.setHex(0x74ae54);
    this.sunHaloMat = env.sunHaloMat;
    this.starsMat = env.starsMat;

    // Storm Rain Streak Overlay (3D world-space rain streaks around camera)
    const rainCount = 260;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 110;
      const ry = (Math.random() - 0.5) * 70;
      const rz = (Math.random() - 0.5) * 110;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.35;
      this.rainPositions[idx + 4] = ry - 2.6;
      this.rainPositions[idx + 5] = rz - 0.25;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.rainPositions, 3),
    );
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Dynamic explosion illumination light
    this.explosionFlashLight = new THREE.PointLight(0xff9e44, 0, 160, 1.6);
    this.scene.add(this.explosionFlashLight);

    // Build Island Airbase
    this.airbaseRig = buildAirbase(maxAniso);
    this.scene.add(this.airbaseRig.root);

    // Build Player Jet + Dynamic Gunfire Light
    this.playerRig = buildPlayerJet(maxAniso, this.isSoftwareGl, 'player', this.aircraftClass);
    this.playerRig.root.position.copy(this.playerPos);
    this.muzzleLight = new THREE.PointLight(0xfef08a, 0, 28, 2);
    this.muzzleLight.position.set(0, -0.3, -2.5);
    this.playerRig.root.add(this.muzzleLight);
    this.scene.add(this.playerRig.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable
    ) {
      return;
    }

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space' ||
      e.code === 'Enter'
    ) {
      e.preventDefault();
    }

    const wasDown = this.keys[e.code];
    this.keys[e.code] = true;

    if (e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase === 'playing' && e.code === 'Enter' && !wasDown) {
      this.tryFireMissile();
    }

    if (this.phase === 'playing' && !wasDown) {
      if (e.code === 'KeyA') {
        this.triggerBarrelRoll(1);
      } else if (e.code === 'KeyD') {
        this.triggerBarrelRoll(-1);
      }
    }

    if (
      !wasDown &&
      (this.phase === 'playing' || this.phase === 'paused') &&
      (e.code === 'Digit4' || e.code === 'Numpad4' || e.key === '4')
    ) {
      this.toggleCockpitView();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleBlur = (): void => {
    this.keys = {};
    this.joyTurn = 0;
    this.joyThrust = 0;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
  }

  public setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.sound.isMuted();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      this.keys = {};
      this.joyTurn = 0;
      this.joyThrust = 0;
    }
    this.emitHud();
  }

  public toggleCockpitView(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.cockpitView = !this.cockpitView;
    this.updateCamera(0.016);
    this.camera.updateMatrixWorld();
    this.emitHud();
  }

  public triggerMissile(): void {
    if (this.phase === 'playing') {
      this.tryFireMissile();
      this.emitHud();
    }
  }

  public previewAircraft(aircraftClass: AircraftClass): void {
    this.aircraftClass = aircraftClass;
    if (aircraftClass !== this.builtAircraftClass) {
      const prevPos = this.playerRig.root.position.clone();
      const prevRot = this.playerRig.root.rotation.clone();
      const oldRoot = this.playerRig.root;
      oldRoot.remove(this.muzzleLight);
      this.scene.remove(oldRoot);
      this.disposeObjectResources(oldRoot);
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.playerRig = buildPlayerJet(maxAniso, this.isSoftwareGl, 'player', aircraftClass);
      this.playerRig.root.position.copy(prevPos);
      this.playerRig.root.rotation.copy(prevRot);
      this.playerRig.root.add(this.muzzleLight);
      this.scene.add(this.playerRig.root);
      this.builtAircraftClass = aircraftClass;
    }
    this.emitHud();
  }

  public setJoystick(nx: number, ny: number): void {
    const cleanX = Number.isFinite(nx) ? THREE.MathUtils.clamp(nx, -1, 1) : 0;
    const cleanY = Number.isFinite(ny) ? THREE.MathUtils.clamp(ny, -1, 1) : 0;
    this.joyTurn = Math.abs(cleanX) < 0.08 ? 0 : -cleanX;
    this.joyThrust = Math.abs(cleanY) < 0.08 ? 0 : -cleanY;
  }

  public setVirtualKey(code: string, pressed: boolean): void {
    const wasDown = Boolean(this.keys[code]);
    this.keys[code] = pressed;
    if (pressed && !wasDown && this.phase === 'playing') {
      if (code === 'Enter') {
        this.tryFireMissile();
      } else if (code === 'KeyA') {
        this.triggerBarrelRoll(1);
      } else if (code === 'KeyD') {
        this.triggerBarrelRoll(-1);
      }
    }
  }

  private triggerBarrelRoll(dir: 1 | -1): void {
    if (this.barrelRollDir === 0) {
      this.barrelRollDir = dir;
      this.barrelRollProgress = 0;
      this.barrelLateralPrev = 0;
      this.queuedBarrelDir = 0;
      this.sound.playBarrelRoll();
    } else if (dir !== this.barrelRollDir) {
      this.queuedBarrelDir = dir;
    }
  }

  private getBarrelRollTheta(): number {
    if (this.barrelRollDir === 0) return 0;
    const t = THREE.MathUtils.clamp(this.barrelRollProgress, 0, 1);
    // Smooth fly-by-wire aileron roll envelope: crisp entry & cushioned recovery
    const u = 0.62 * t + 0.38 * (t * t * (3 - 2 * t));
    return u * Math.PI * 2;
  }

  private getPlayerQuaternion(out: THREE.Quaternion): THREE.Quaternion {
    _euler.set(this.playerPitch, this.playerHeading, this.playerRoll, 'YXZ');
    out.setFromEuler(_euler);
    if (this.barrelRollDir !== 0) {
      const theta = this.getBarrelRollTheta();
      const pullBackPitch = 0.22 * Math.sin(theta * 0.5);
      _rollPullQuat.setFromAxisAngle(_plusX, pullBackPitch);
      out.multiply(_rollPullQuat);
    }
    return out;
  }

  private clearThunderTimer(): void {
    if (this.thunderTimer !== null) {
      window.clearTimeout(this.thunderTimer);
      this.thunderTimer = null;
    }
  }

  private restoreSunLightForEnv(): void {
    if (!this.sunLight) return;
    if (this.environment === 'day') {
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 2.15;
      this.skyDomeMat?.color.setHex(0xffffff);
    } else if (this.environment === 'sunset') {
      this.sunLight.color.setHex(0xff6b00);
      this.sunLight.intensity = 2.8;
      this.skyDomeMat?.color.setHex(0xd97757);
    } else if (this.environment === 'night') {
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.75;
      this.skyDomeMat?.color.setHex(0x0d172a);
    } else {
      this.sunLight.color.setHex(0x64748b);
      this.sunLight.intensity = 0.9;
      this.skyDomeMat?.color.setHex(0x283548);
    }
  }

  private getWingtipLocalOffset(aircraftClass: AircraftClass): { x: number; y: number; z: number } {
    return getAircraftSpec(aircraftClass).wingtipOffset;
  }

  private disposeObjectResources(root: THREE.Object3D): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || disposedMats.has(mat)) continue;
          disposedMats.add(mat);
          const rec = mat as unknown as Record<string, unknown>;
          for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
            const tex = rec[key];
            if (tex instanceof THREE.Texture && !disposedTexs.has(tex)) {
              disposedTexs.add(tex);
              tex.dispose();
            }
          }
          mat.dispose();
        }
      }
    });
  }

  private snapCameraToPlayer(): void {
    const lookBack = this.phase === 'playing' && Boolean(this.keys['KeyK']);
    _forward.set(-Math.sin(this.playerHeading), 0, -Math.cos(this.playerHeading));
    this.smoothedCamPos
      .copy(this.playerPos)
      .addScaledVector(_forward, lookBack ? 18.5 : -18.5);
    this.smoothedCamPos.y += 4.8;
    this.camera.position.copy(this.smoothedCamPos);
    this.updateCamera(0.016);
    this.camera.updateMatrixWorld();
  }

  public setEnvironment(env: 'day' | 'sunset' | 'night' | 'storm'): void {
    this.environment = env;
    this.lightningFlashDuration = 0;
    this.lightningTimer = env === 'storm' ? 2.5 + Math.random() * 4 : 0;
    this.clearThunderTimer();
    if (!this.sunLight || !this.hemiLight || !this.rimLight) return;

    this.restoreSunLightForEnv();

    if (env === 'day') {
      this.hemiLight.color.setHex(0x9bd0ff);
      this.hemiLight.groundColor.setHex(0x3b4d34);
      this.hemiLight.intensity = 0.72;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.55;
      this.sunHaloMat?.color.setHex(0xfff3d1);
      if (this.sunHaloMat) this.sunHaloMat.opacity = 0.95;
      if (this.cloudMat) {
        this.cloudMat.color.setHex(0xffffff);
        this.cloudMat.opacity = 0.88;
      }
      if (this.starsMat) this.starsMat.opacity = 0.0;
      if (this.oceanEnvUniforms) {
        this.oceanEnvUniforms.uDeepColor.value.setHex(0x042b47);
        this.oceanEnvUniforms.uReefColor.value.setHex(0x147b82);
        this.oceanEnvUniforms.uSkyColor.value.setHex(0x8ec5ea);
        this.oceanEnvUniforms.uSunColor.value.setHex(0xfff1d6);
      }
      if (this.rainLines) this.rainLines.visible = false;
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x9fb8cf);
        (this.scene.fog as THREE.FogExp2).density = 0.00052;
      }
      this.renderer.toneMappingExposure = 1.06;
    } else if (env === 'sunset') {
      this.hemiLight.color.setHex(0x5b3870);
      this.hemiLight.groundColor.setHex(0x381e18);
      this.hemiLight.intensity = 0.6;
      this.rimLight.color.setHex(0xffb703);
      this.rimLight.intensity = 0.9;
      this.sunHaloMat?.color.setHex(0xff7b29);
      if (this.sunHaloMat) this.sunHaloMat.opacity = 0.95;
      if (this.cloudMat) {
        this.cloudMat.color.setHex(0xfdba74);
        this.cloudMat.opacity = 0.86;
      }
      if (this.starsMat) this.starsMat.opacity = 0.28;
      if (this.oceanEnvUniforms) {
        this.oceanEnvUniforms.uDeepColor.value.setHex(0x0e1c36);
        this.oceanEnvUniforms.uReefColor.value.setHex(0x2a4f5e);
        this.oceanEnvUniforms.uSkyColor.value.setHex(0xd97757);
        this.oceanEnvUniforms.uSunColor.value.setHex(0xff7b29);
      }
      if (this.rainLines) this.rainLines.visible = false;
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x7c3aed);
        (this.scene.fog as THREE.FogExp2).density = 0.00065;
      }
      this.renderer.toneMappingExposure = 1.15;
    } else if (env === 'night') {
      this.hemiLight.color.setHex(0x0f172a);
      this.hemiLight.groundColor.setHex(0x090d16);
      this.hemiLight.intensity = 0.35;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.4;
      this.sunHaloMat?.color.setHex(0x93c5fd);
      if (this.sunHaloMat) this.sunHaloMat.opacity = 0.38;
      if (this.cloudMat) {
        this.cloudMat.color.setHex(0x1e293b);
        this.cloudMat.opacity = 0.56;
      }
      if (this.starsMat) this.starsMat.opacity = 0.92;
      if (this.oceanEnvUniforms) {
        this.oceanEnvUniforms.uDeepColor.value.setHex(0x030b1a);
        this.oceanEnvUniforms.uReefColor.value.setHex(0x08233a);
        this.oceanEnvUniforms.uSkyColor.value.setHex(0x1e293b);
        this.oceanEnvUniforms.uSunColor.value.setHex(0x93c5fd);
      }
      if (this.rainLines) this.rainLines.visible = false;
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x090d16);
        (this.scene.fog as THREE.FogExp2).density = 0.00075;
      }
      this.renderer.toneMappingExposure = 1.25;
    } else if (env === 'storm') {
      this.hemiLight.color.setHex(0x1e293b);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.4;
      this.rimLight.color.setHex(0x0ea5e9);
      this.rimLight.intensity = 0.5;
      this.sunHaloMat?.color.setHex(0x64748b);
      if (this.sunHaloMat) this.sunHaloMat.opacity = 0.2;
      if (this.cloudMat) {
        this.cloudMat.color.setHex(0x334155);
        this.cloudMat.opacity = 0.94;
      }
      if (this.starsMat) this.starsMat.opacity = 0.0;
      if (this.oceanEnvUniforms) {
        this.oceanEnvUniforms.uDeepColor.value.setHex(0x071524);
        this.oceanEnvUniforms.uReefColor.value.setHex(0x143342);
        this.oceanEnvUniforms.uSkyColor.value.setHex(0x334155);
        this.oceanEnvUniforms.uSunColor.value.setHex(0x64748b);
      }
      if (this.rainLines) this.rainLines.visible = true;
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x0f172a);
        (this.scene.fog as THREE.FogExp2).density = 0.0011;
      }
      this.renderer.toneMappingExposure = 1.1;
    }
  }

  public startNewGame(
    mode: GameMode = this.mode,
    aircraftClass: AircraftClass = 'f35',
    environment: 'day' | 'sunset' | 'night' | 'storm' = 'day',
  ): void {
    this.setEnvironment(environment);
    if (mode !== 'multiplayer') {
      this.disconnectMultiplayer();
    }
    this.clearDynamicEntities();

    this.mode = mode;
    this.aircraftClass = aircraftClass;
    const spec = getAircraftSpec(aircraftClass);
    this.maxPlayerHp = spec.maxHp;
    this.maxBullets = spec.maxBullets;
    this.maxMissiles = spec.maxMissiles;
    this.maxFlares = spec.maxFlares;
    this.maxMissileCooldown = spec.missileCooldown;
    this.activeTopSpeed = spec.topSpeed;
    this.activeTurnRate = spec.turnRate;
    this.muzzleDamage = spec.gunDamage;
    this.playerHp = this.maxPlayerHp;
    this.bullets = this.maxBullets;
    this.missiles = this.maxMissiles;

    if (aircraftClass !== this.builtAircraftClass) {
      const oldRoot = this.playerRig.root;
      oldRoot.remove(this.muzzleLight);
      this.scene.remove(oldRoot);
      this.disposeObjectResources(oldRoot);
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.playerRig = buildPlayerJet(maxAniso, this.isSoftwareGl, 'player', aircraftClass);
      this.playerRig.root.add(this.muzzleLight);
      this.scene.add(this.playerRig.root);
      this.builtAircraftClass = aircraftClass;
    }
    this.victoryTriggered = false;
    this.score = 0;
    this.wave = 1;
    this.baseHp = this.maxBaseHp;
    this.missileCooldown = 0;
    this.flares = this.maxFlares;
    this.flareFireTimer = 0;
    this.rearmCooldown = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.kills = 0;
    this.killFeed = null;
    this.leaderRadio = null;
    this.leaderRadioTimer = 0;
    this.rearmNotice = null;
    this.waveClearTimer = 0;
    this.playerDamagedTimer = 0;
    this.defeatReason = null;
    this.lockedTargetId = null;
    this.lockedRemotePlayerId = null;
    this.mpAlive = true;
    this.mpRespawnInSec = 0;
    this.mpDeaths = 0;
    this.playerRig.root.visible = true;

    this.playerPos.set(-14, 28, 128);
    this.playerHeading = 0;
    this.playerSpeed = 28;
    this.playerMach = 0.35;
    this.wasSupersonic = false;
    this.playerRig.vaporCone.visible = false;
    this.playerRoll = 0;
    this.playerBankRoll = 0;
    this.playerPitch = 0;
    this.playerAltitude = 28;
    this.playerBaseY = 28;
    this.barrelRollDir = 0;
    this.barrelRollProgress = 0;
    this.queuedBarrelDir = 0;
    this.barrelLateralPrev = 0;
    this.cameraShakeAmp = 0;
    this.syncWingMissiles();

    this.phase = 'playing';
    this.smoothedCamPos.set(-14, 32.8, 146.5);
    this.camera.position.copy(this.smoothedCamPos);
    this.camera.up.set(0, 1, 0);
    this.updateCamera(0.016);
    this.camera.updateMatrixWorld();

    if (this.mode === 'normal') {
      this.spawnAllies();
      this.spawnWave(this.wave);
    } else if (this.mode === 'f16') {
      // 1v1 F-16 Mode: no wingmen, face one 200-HP F-16 bot at a time
      this.spawnF16Challenger();
    } else {
      this.waveBanner = `Connecting to Room ${this.mpRoomId}...`;
      this.waveBannerTimer = 3.0;
    }
    this.emitHud();
  }

  public startMultiplayer(
    roomId: string,
    callsign: string,
    aircraftClass: AircraftClass = 'f35',
    environment: 'day' | 'sunset' | 'night' | 'storm' = 'day',
  ): void {
    const cleanRoom =
      roomId
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 16) || 'ALPHA-1';
    const cleanName = callsign.trim().slice(0, 16) || 'Pilot-1';

    this.disconnectMultiplayer();
    this.mpRoomId = cleanRoom;
    this.mpCallsign = cleanName;
    this.mpAircraftClass = aircraftClass;
    this.mpWantConnect = true;

    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('room', cleanRoom);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Ignore history errors
      }
    }

    this.startNewGame('multiplayer', aircraftClass, environment);
    this.connectMultiplayerSocket();
  }

  private connectMultiplayerSocket(): void {
    if (!this.mpWantConnect || this.disposed) return;
    if (this.mpReconnectTimer !== null) {
      window.clearTimeout(this.mpReconnectTimer);
      this.mpReconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket || this.disposed) return;
      this.mpConnected = true;
      this.mpReconnecting = false;
      this.sendNet({
        type: 'join',
        roomId: this.mpRoomId,
        callsign: this.mpCallsign,
        aircraftClass: this.mpAircraftClass,
      });
      this.sendNet({ type: 'ping', t: performance.now() });
    };

    socket.onmessage = (ev) => {
      if (this.ws !== socket || this.disposed) return;
      try {
        const msg = JSON.parse(String(ev.data)) as ServerToClientMsg;
        this.handleServerMessage(msg);
      } catch {
        // Ignore malformed packet
      }
    };

    const scheduleReconnect = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.mpConnected = false;
      if (this.mpWantConnect && !this.disposed) {
        this.mpReconnecting = true;
        if (this.mpReconnectTimer === null) {
          this.mpReconnectTimer = window.setTimeout(() => {
            this.mpReconnectTimer = null;
            this.connectMultiplayerSocket();
          }, 1500);
        }
        this.emitHud();
      }
    };

    socket.onclose = scheduleReconnect;
    socket.onerror = () => {
      try {
        socket.close();
      } catch {
        // Ignore
      }
    };
  }

  private disconnectMultiplayer(): void {
    this.mpWantConnect = false;
    this.mpConnected = false;
    this.mpReconnecting = false;
    this.mpSelfId = null;
    this.lockedRemotePlayerId = null;
    this.mpRoster = [];
    if (this.mpReconnectTimer !== null) {
      window.clearTimeout(this.mpReconnectTimer);
      this.mpReconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.clearRemoteEntities();
  }

  private clearRemoteEntities(): void {
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.rig.root);
    }
    this.remotePlayers.clear();

    for (const rm of this.remoteMissiles.values()) {
      this.scene.remove(rm.mesh);
    }
    this.remoteMissiles.clear();
  }

  private sendNet(msg: ClientToServerMsg): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private upsertRemotePlayer(snap: PlayerNetSnapshot, snapImmediate = false): void {
    if (snap.id === this.mpSelfId) return;
    const remoteClass: AircraftClass = snap.aircraftClass ?? 'f35';
    let rp = this.remotePlayers.get(snap.id);
    if (!rp) {
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      const rig = buildPlayerJet(maxAniso, this.isSoftwareGl, snap.livery, remoteClass);
      rig.root.position.set(snap.x, snap.y, snap.z);
      rig.root.rotation.set(snap.pitch, snap.heading, snap.roll, 'YXZ');
      rig.root.visible = snap.alive;
      this.scene.add(rig.root);

      rp = {
        id: snap.id,
        numericId: this.nextEntityId++,
        name: snap.name,
        livery: snap.livery,
        aircraftClass: remoteClass,
        rig,
        pos: new THREE.Vector3(snap.x, snap.y, snap.z),
        targetPos: new THREE.Vector3(snap.x, snap.y, snap.z),
        heading: snap.heading,
        targetHeading: snap.heading,
        pitch: snap.pitch,
        targetPitch: snap.pitch,
        roll: snap.roll,
        targetRoll: snap.roll,
        speed: snap.speed,
        mach: snap.mach,
        afterburner: snap.afterburner,
        barrelRollDir: snap.barrelRollDir,
        hp: snap.hp,
        maxHp: snap.maxHp,
        alive: snap.alive,
        respawnInSec: snap.respawnInSec,
        kills: snap.kills,
        deaths: snap.deaths,
        score: snap.score,
        trailTimer: 0,
        smokeTimer: 0,
      };
      this.remotePlayers.set(snap.id, rp);
      return;
    }

    rp.name = snap.name;
    rp.targetPos.set(snap.x, snap.y, snap.z);
    rp.targetHeading = snap.heading;
    rp.targetPitch = snap.pitch;
    rp.targetRoll = snap.roll;
    if (snapImmediate) {
      rp.pos.copy(rp.targetPos);
      rp.heading = snap.heading;
      rp.pitch = snap.pitch;
      rp.roll = snap.roll;
      rp.rig.root.position.copy(rp.pos);
    }
    rp.speed = snap.speed;
    rp.mach = snap.mach;
    rp.afterburner = snap.afterburner;
    rp.barrelRollDir = snap.barrelRollDir;
    rp.hp = snap.hp;
    rp.maxHp = snap.maxHp;
    rp.alive = snap.alive;
    rp.respawnInSec = snap.respawnInSec;
    rp.kills = snap.kills;
    rp.deaths = snap.deaths;
    rp.score = snap.score;
    rp.rig.root.visible = snap.alive;
  }

  private removeRemotePlayer(playerId: string): void {
    const rp = this.remotePlayers.get(playerId);
    if (!rp) return;
    this.scene.remove(rp.rig.root);
    this.remotePlayers.delete(playerId);
    if (this.lockedRemotePlayerId === playerId) {
      this.lockedRemotePlayerId = null;
    }
  }

  private reconcileMultiplayerPlayers(
    players: PlayerNetSnapshot[],
    snapSelf = false,
  ): void {
    const activeIds = new Set<string>();
    const roster: MultiplayerRosterEntry[] = [];

    for (const snap of players) {
      activeIds.add(snap.id);
      const isSelf = snap.id === this.mpSelfId;

      if (isSelf) {
        this.playerHp = snap.hp;
        this.maxPlayerHp = snap.maxHp;
        this.kills = snap.kills;
        this.score = snap.score;
        this.mpDeaths = snap.deaths;
        this.mpAlive = snap.alive;
        this.mpRespawnInSec = snap.respawnInSec;
        this.playerRig.root.visible = snap.alive;
        if (snapSelf) {
          this.playerPos.set(snap.x, snap.y, snap.z);
          this.playerBaseY = snap.y;
          this.playerAltitude = snap.y;
          this.playerHeading = snap.heading;
          this.playerPitch = snap.pitch;
          this.playerRoll = snap.roll;
          this.playerBankRoll = 0;
          this.barrelRollDir = 0;
          this.barrelRollProgress = 0;
          this.barrelLateralPrev = 0;
          this.snapCameraToPlayer();
        }
      } else {
        this.upsertRemotePlayer(snap, snapSelf);
      }

      roster.push({
        id: snap.id,
        name: snap.name,
        livery: snap.livery,
        aircraftClass: snap.aircraftClass ?? 'f35',
        hp: snap.hp,
        maxHp: snap.maxHp,
        alive: snap.alive,
        kills: snap.kills,
        deaths: snap.deaths,
        score: snap.score,
        isSelf,
      });
    }

    for (const existingId of Array.from(this.remotePlayers.keys())) {
      if (!activeIds.has(existingId)) {
        this.removeRemotePlayer(existingId);
      }
    }

    roster.sort((a, b) => b.kills - a.kills || b.score - a.score || a.deaths - b.deaths);
    this.mpRoster = roster;
  }

  private reconcileMultiplayerMissiles(missiles: MissileNetSnapshot[]): void {
    const activeIds = new Set<string>();
    for (const snap of missiles) {
      activeIds.add(snap.id);
      let rm = this.remoteMissiles.get(snap.id);
      if (!rm) {
        const { root, flame } = buildMissileProjectile();
        root.position.set(snap.x, snap.y, snap.z);
        _v1.set(snap.vx, snap.vy, snap.vz);
        if (_v1.lengthSq() > 0.01) {
          _v1.normalize();
          root.quaternion.setFromUnitVectors(_minusZ, _v1);
        }
        this.scene.add(root);
        rm = {
          id: snap.id,
          ownerId: snap.ownerId,
          targetId: snap.targetId,
          decoyed: snap.decoyed,
          mesh: root,
          flame,
          pos: new THREE.Vector3(snap.x, snap.y, snap.z),
          targetPos: new THREE.Vector3(snap.x, snap.y, snap.z),
          vel: new THREE.Vector3(snap.vx, snap.vy, snap.vz),
        };
        this.remoteMissiles.set(snap.id, rm);
      } else {
        rm.targetId = snap.targetId;
        rm.decoyed = snap.decoyed;
        rm.targetPos.set(snap.x, snap.y, snap.z);
        rm.vel.set(snap.vx, snap.vy, snap.vz);
      }
    }

    for (const existingId of Array.from(this.remoteMissiles.keys())) {
      if (!activeIds.has(existingId)) {
        const rm = this.remoteMissiles.get(existingId);
        if (rm) this.scene.remove(rm.mesh);
        this.remoteMissiles.delete(existingId);
      }
    }
  }

  private handleServerMessage(msg: ServerToClientMsg): void {
    switch (msg.type) {
      case 'welcome': {
        this.mpConnected = true;
        this.mpReconnecting = false;
        this.mpSelfId = msg.playerId;
        this.mpRoomId = msg.roomId;
        this.bullets = msg.bullets;
        this.maxBullets = msg.maxBullets;
        this.missiles = msg.missilesLeft;
        this.maxMissiles = msg.maxMissiles;
        this.flares = msg.flares;
        this.syncWingMissiles();
        this.reconcileMultiplayerPlayers(msg.players, true);
        this.reconcileMultiplayerMissiles(msg.missiles);
        this.waveBanner = `Multiplayer Arena · Room ${msg.roomId}`;
        this.waveBannerTimer = 2.6;
        this.sound.playWaveAlert();
        break;
      }
      case 'snapshot': {
        this.reconcileMultiplayerPlayers(msg.players, false);
        this.reconcileMultiplayerMissiles(msg.missiles);
        if (msg.selfAmmo) {
          if (typeof msg.selfAmmo.hp === 'number') {
            this.playerHp = msg.selfAmmo.hp;
          }
          this.bullets = msg.selfAmmo.bullets;
          this.missiles = msg.selfAmmo.missiles;
          this.missileCooldown = msg.selfAmmo.missileCooldown;
          this.flares = msg.selfAmmo.flares;
          this.syncWingMissiles();
        }
        break;
      }
      case 'player_joined': {
        this.upsertRemotePlayer(msg.player, true);
        this.killFeed = `${msg.player.name} joined the airspace`;
        this.killFeedTimer = 2.4;
        break;
      }
      case 'player_left': {
        this.removeRemotePlayer(msg.playerId);
        this.killFeed = `${msg.name} left the arena`;
        this.killFeedTimer = 2.4;
        break;
      }
      case 'bullet_fired': {
        if (msg.ownerId === this.mpSelfId) break;
        const mesh = new THREE.Mesh(this.enemyBulletGeo, this.enemyBulletMat);
        _v1.set(msg.ox, msg.oy, msg.oz);
        _v2.set(msg.dx, msg.dy, msg.dz).normalize();
        mesh.position.copy(_v1);
        mesh.quaternion.setFromUnitVectors(_minusZ, _v2);
        this.scene.add(mesh);
        this.bulletPool.push({
          mesh,
          pos: _v1.clone(),
          vel: _v2.clone().multiplyScalar(460),
          life: 0.95,
          fromEnemy: true,
          byPlayer: false,
          damage: 0,
          visualOnly: true,
        });
        break;
      }
      case 'flare_burst': {
        if (msg.ownerId === this.mpSelfId) break;
        this.spawnFlareVisuals(msg.flares);
        break;
      }
      case 'explosion': {
        _v1.set(msg.x, msg.y, msg.z);
        this.spawnExplosion(_v1, msg.scale);
        break;
      }
      case 'hit_event': {
        if (msg.attackerId === this.mpSelfId) {
          this.shotsHit++;
          this.hitFlashTimer = 0.1;
          this.sound.playHitMarker();
        }
        if (msg.victimId === this.mpSelfId) {
          this.playerDamagedTimer = 0.22;
          this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.38);
          this.sound.playBaseHit();
        }
        break;
      }
      case 'kill_event': {
        if (msg.weapon === 'crash') {
          this.killFeed = `${msg.victimName} crashed into the ocean`;
        } else {
          const wLabel = msg.weapon === 'missile' ? 'AIM-9X' : '25mm';
          this.killFeed = `${msg.killerName} shot down ${msg.victimName} (${wLabel})`;
        }
        this.killFeedTimer = 3.0;
        if (msg.victimId === this.mpSelfId) {
          this.mpAlive = false;
          this.playerHp = 0;
          this.mpRespawnInSec = 3.5;
          this.playerRig.root.visible = false;
        }
        break;
      }
      case 'rearmed': {
        if (msg.playerId === this.mpSelfId) {
          this.playerHp = msg.hp;
          this.bullets = msg.bullets;
          this.missiles = msg.missiles;
          this.flares = msg.flares;
          this.missileCooldown = 0;
          this.syncWingMissiles();
          this.rearmNotice =
            `Island Rings · Health, Gun (${this.maxBullets}), Missiles (${this.maxMissiles}) & Flares (${this.maxFlares}) Recharged`;
          this.rearmNoticeTimer = 2.5;
          this.sound.playResupply();
        }
        break;
      }
      case 'respawned': {
        if (msg.player.id === this.mpSelfId) {
          this.mpAlive = true;
          this.mpRespawnInSec = 0;
          this.playerHp = msg.player.hp;
          this.bullets = this.maxBullets;
          this.missiles = this.maxMissiles;
          this.flares = this.maxFlares;
          this.missileCooldown = 0;
          this.syncWingMissiles();
          this.playerPos.set(msg.player.x, msg.player.y, msg.player.z);
          this.playerBaseY = msg.player.y;
          this.playerAltitude = msg.player.y;
          this.playerHeading = msg.player.heading;
          this.playerPitch = 0;
          this.playerRoll = 0;
          this.playerBankRoll = 0;
          this.barrelRollDir = 0;
          this.barrelRollProgress = 0;
          this.barrelLateralPrev = 0;
          this.playerRig.root.visible = true;
          this.snapCameraToPlayer();
          this.waveBanner = 'Back Airborne — Good Hunting';
          this.waveBannerTimer = 2.0;
        } else {
          this.upsertRemotePlayer(msg.player, true);
        }
        break;
      }
      case 'pong': {
        this.mpPingMs = Math.max(1, Math.round(performance.now() - msg.t));
        break;
      }
    }
  }

  private spawnFlareVisuals(flares: FlareSpawnPayload[]): void {
    for (const fl of flares) {
      const pos = new THREE.Vector3(fl.x, fl.y, fl.z);
      const vel = new THREE.Vector3(fl.vx, fl.vy, fl.vz);
      const mesh = new THREE.Mesh(this.flareGeo, this.flareMat);
      mesh.position.copy(pos);
      this.scene.add(mesh);

      this.activeFlares.push({
        mesh,
        pos,
        vel,
        life: 3.1,
        smokeTimer: 0,
      });
      this.spawnSmokeTrail(pos, 0xfef08a, 1.8);
    }
  }

  private updateRemoteEntities(dt: number): void {
    const posAlpha = 1 - Math.exp(-14 * dt);
    const rotAlpha = 1 - Math.exp(-16 * dt);

    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) {
        rp.rig.root.visible = false;
        continue;
      }
      rp.rig.root.visible = true;

      // Dead-reckoning assist + smooth interpolation
      _forward.set(-Math.sin(rp.targetHeading), 0, -Math.cos(rp.targetHeading));
      rp.targetPos.addScaledVector(_forward, rp.speed * dt * 0.6);
      rp.pos.lerp(rp.targetPos, posAlpha);

      let hDiff = rp.targetHeading - rp.heading;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      rp.heading += hDiff * rotAlpha;
      rp.pitch += (rp.targetPitch - rp.pitch) * rotAlpha;

      let rDiff = rp.targetRoll - rp.roll;
      while (rDiff > Math.PI) rDiff -= Math.PI * 2;
      while (rDiff < -Math.PI) rDiff += Math.PI * 2;
      rp.roll += rDiff * rotAlpha;

      rp.rig.root.position.copy(rp.pos);
      rp.rig.root.rotation.set(rp.pitch, rp.heading, rp.roll, 'YXZ');

      const burnerScale = rp.afterburner
        ? 1.65 + Math.sin(this.elapsed * 45 + rp.numericId) * 0.16
        : 0.85;
      rp.rig.afterburnerL.scale.set(1, burnerScale, 1);
      rp.rig.afterburnerR.scale.set(1, burnerScale, 1);
      if (rp.rig.propeller) {
        rp.rig.propeller.rotation.z += dt * 42;
      }

      if (rp.mach >= 0.92) {
        const vaporStrength = rp.mach >= 1.0 ? 0.78 : 0.42;
        rp.rig.vaporCone.visible = true;
        const [baseMat, upperMat, lerxMat] = rp.rig.vaporMaterials;
        if (baseMat) baseMat.opacity = vaporStrength * 0.78;
        if (upperMat) upperMat.opacity = vaporStrength * 0.54;
        if (lerxMat) lerxMat.opacity = vaporStrength * 0.68;
      } else {
        rp.rig.vaporCone.visible = false;
      }

      rp.trailTimer -= dt;
      if (
        rp.trailTimer <= 0 &&
        (Math.abs(rp.roll) > 0.25 || rp.barrelRollDir !== 0 || rp.afterburner)
      ) {
        rp.trailTimer = rp.barrelRollDir !== 0 ? 0.035 : 0.055;
        _euler.set(rp.pitch, rp.heading, rp.roll, 'YXZ');
        _quat.setFromEuler(_euler);
        const tip = this.getWingtipLocalOffset(rp.aircraftClass);
        for (const sx of [-tip.x, tip.x]) {
          _v1.set(sx, tip.y, tip.z).applyQuaternion(_quat).add(rp.pos);
          this.spawnSmokeTrail(_v1, 0xf1f5f9, 0.7);
        }
      }

      rp.smokeTimer -= dt;
      if (rp.smokeTimer <= 0) {
        rp.smokeTimer = 0.095;
        if (rp.hp < rp.maxHp * 0.45) {
          this.spawnSmokeTrail(rp.pos, 0x334155, 1.5);
        }
      }
    }

    for (const rm of this.remoteMissiles.values()) {
      rm.targetPos.addScaledVector(rm.vel, dt);
      rm.pos.lerp(rm.targetPos, 1 - Math.exp(-18 * dt));
      rm.mesh.position.copy(rm.pos);
      if (rm.vel.lengthSq() > 0.01) {
        _v3.copy(rm.vel).normalize();
        rm.mesh.quaternion.setFromUnitVectors(_minusZ, _v3);
      }
      if (Math.random() < 0.7) {
        this.spawnSmokeTrail(
          rm.pos,
          rm.ownerId === this.mpSelfId ? 0xe2e8f0 : 0xf97316,
          rm.ownerId === this.mpSelfId ? 1.4 : 1.65,
        );
      }
    }
  }

  public continueEndless(): void {
    if (this.phase !== 'victory') return;
    this.phase = 'playing';
    if (this.enemies.length === 0 && this.waveClearTimer <= 0) {
      this.waveClearTimer = 1.2;
      this.waveBanner = 'Mission Continued — Next Wave Inbound';
      this.waveBannerTimer = 2.0;
    }
    this.emitHud();
  }

  public returnToMenu(): void {
    this.disconnectMultiplayer();
    this.clearDynamicEntities();
    this.clearThunderTimer();
    this.lightningFlashDuration = 0;
    this.restoreSunLightForEnv();
    this.phase = 'menu';
    this.playerRig.root.visible = true;
    this.barrelRollDir = 0;
    this.barrelRollProgress = 0;
    this.queuedBarrelDir = 0;
    this.barrelLateralPrev = 0;
    this.playerBankRoll = 0;
    this.playerRoll = 0;
    this.waveClearTimer = 0;
    this.waveBanner = null;
    this.killFeed = null;
    this.leaderRadio = null;
    this.rearmNotice = null;
    this.keys = {};
    this.joyTurn = 0;
    this.joyThrust = 0;
    this.emitHud();
  }

  private clearDynamicEntities(): void {
    this.clearRemoteEntities();
    for (const a of this.allies) {
      this.scene.remove(a.rig.root);
    }
    this.allies = [];

    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];

    for (const b of this.bulletPool) {
      this.scene.remove(b.mesh);
    }
    this.bulletPool = [];

    for (const m of this.activeMissiles) {
      this.scene.remove(m.mesh);
    }
    this.activeMissiles = [];

    for (const f of this.activeFlares) {
      this.scene.remove(f.mesh);
    }
    this.activeFlares = [];

    for (const bomb of this.bombs) {
      this.scene.remove(bomb.mesh);
    }
    this.bombs = [];

    for (const p of this.particles) {
      p.sprite.visible = false;
      this.freeSprites.push(p.sprite);
    }
    this.particles = [];

    for (const d of this.debris) {
      this.scene.remove(d.mesh);
    }
    this.debris = [];

    for (const s of this.treeStumps) {
      this.scene.remove(s);
    }
    this.treeStumps = [];

    for (const ft of this.fallingTrees) {
      this.scene.remove(ft.group);
      ft.crownMat?.dispose();
    }
    this.fallingTrees = [];

    const restoredMeshes = new Set<THREE.InstancedMesh>();
    for (const obs of this.obstacles) {
      if (obs.broken) {
        obs.broken = false;
        for (const m of obs.meshes) {
          m.setMatrixAt(obs.instanceIndex, obs.origMatrix);
          restoredMeshes.add(m);
        }
      }
    }
    for (const m of restoredMeshes) {
      m.instanceMatrix.needsUpdate = true;
    }
  }

  private syncWingMissiles(): void {
    const count = this.missiles;
    for (let i = 0; i < this.playerRig.wingMissiles.length; i++) {
      this.playerRig.wingMissiles[i].visible = i < count;
    }
  }

  private syncAllyWingMissiles(ally: ActiveAlly): void {
    for (let i = 0; i < ally.rig.wingMissiles.length; i++) {
      ally.rig.wingMissiles[i].visible = i < ally.missiles;
    }
  }

  private spawnAllies(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const configs: Array<{
      name: string;
      livery: 'ally1' | 'ally2';
      startPos: THREE.Vector3;
      patrolOffsetAngle: number;
    }> = [
      {
        name: 'Viper-1',
        livery: 'ally1',
        startPos: new THREE.Vector3(-36, 30, 118),
        patrolOffsetAngle: 0,
      },
      {
        name: 'Falcon-2',
        livery: 'ally2',
        startPos: new THREE.Vector3(10, 30, 118),
        patrolOffsetAngle: Math.PI,
      },
    ];

    for (const cfg of configs) {
      const rig = buildPlayerJet(maxAniso, this.isSoftwareGl, cfg.livery);
      rig.root.position.copy(cfg.startPos);
      this.scene.add(rig.root);

      const ally: ActiveAlly = {
        id: this.nextEntityId++,
        name: cfg.name,
        rig,
        pos: cfg.startPos.clone(),
        heading: 0,
        pitch: 0,
        roll: 0,
        speed: 36,
        hp: 900,
        maxHp: 900,
        bullets: 120,
        maxBullets: 120,
        missiles: 6,
        maxMissiles: 6,
        missileCooldown: 1.0,
        minigunTimer: 0,
        muzzleFlashTimer: 0,
        nextPylonIndex: 0,
        rearmCooldown: 0,
        state: 'combat',
        targetEnemyId: null,
        patrolOffsetAngle: cfg.patrolOffsetAngle,
      };
      this.syncAllyWingMissiles(ally);
      this.allies.push(ally);
    }
  }

  private spawnWave(waveNum: number): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const scouts = 4 + Math.min(8, waveNum);
    const bombers = waveNum >= 2 ? Math.min(5, Math.floor(waveNum * 0.85)) : 0;
    const stealths = waveNum >= 3 ? Math.min(4, Math.floor((waveNum - 1) * 0.7)) : 0;

    const queue: EnemyKind[] = [];
    for (let i = 0; i < scouts; i++) queue.push('scout');
    for (let i = 0; i < bombers; i++) queue.push('bomber');
    for (let i = 0; i < stealths; i++) queue.push('stealth');

    queue.forEach((kind, idx) => {
      const rig = buildEnemyAircraft(kind, maxAniso);
      // Spawn directly over the island (45m - 85m from base center)
      const spreadAngle =
        waveNum === 1
          ? -Math.PI * 0.85 + (idx / Math.max(1, queue.length - 1)) * Math.PI * 0.7
          : (idx / queue.length) * Math.PI * 2 + waveNum * 0.65;
      const radius = 45 + (idx % 3) * 20;
      const alt =
        kind === 'bomber'
          ? 34 + (idx % 3) * 4
          : kind === 'stealth'
            ? 27 + (idx % 3) * 4
            : 24 + (idx % 4) * 3.5;

      const pos = new THREE.Vector3(
        Math.cos(spreadAngle) * radius,
        alt,
        Math.sin(spreadAngle) * radius,
      );
      const dxP = pos.x - this.playerPos.x;
      const dzP = pos.z - this.playerPos.z;
      if (Math.hypot(dxP, dzP) < 135) {
        const awayFromPlayer =
          Math.hypot(dxP, dzP) < 1
            ? spreadAngle
            : Math.atan2(dzP, dxP) + ((idx % 5) - 2) * 0.25;
        pos.x = this.playerPos.x + Math.cos(awayFromPlayer) * 155;
        pos.z = this.playerPos.z + Math.sin(awayFromPlayer) * 155;
        const distC = Math.hypot(pos.x, pos.z);
        if (distC > 260) {
          pos.x *= 260 / distC;
          pos.z *= 260 / distC;
        }
      }
      pos.y = Math.max(groundHeightAt(pos.x, pos.z) + 12, pos.y);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);

      const hp =
        kind === 'bomber'
          ? 420 + waveNum * 45
          : kind === 'stealth'
            ? 280 + waveNum * 30
            : 180 + waveNum * 20;

      const speed =
        kind === 'bomber'
          ? 22 + Math.min(10, waveNum * 1.1)
          : kind === 'stealth'
            ? 38 + Math.min(14, waveNum * 1.4)
            : 31 + Math.min(12, waveNum * 1.3);

      const label =
        kind === 'bomber'
          ? 'Heavy Bomber'
          : kind === 'stealth'
            ? 'Stealth Gunship'
            : 'Scout Striker';

      const heading = Math.atan2(-pos.x, -pos.z);

      this.enemies.push({
        id: this.nextEntityId++,
        kind,
        label,
        rig,
        pos,
        vel: new THREE.Vector3(),
        heading,
        pitch: 0,
        roll: 0,
        speed,
        hp,
        maxHp: hp,
        attackCooldown: 1.4 + Math.random() * 2.0,
        missileCooldown: 3.5 + Math.random() * 3.5,
        orbitDir: idx % 2 === 0 ? 1 : -1,
        points: kind === 'bomber' ? 350 : kind === 'stealth' ? 280 : 150,
      });
    });

    this.waveBanner = `Wave ${waveNum} — Incoming Hostiles (${queue.length})`;
    this.waveBannerTimer = 3.2;
    this.sound.playWaveAlert();
  }

  private spawnF16Challenger(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const rig = buildEnemyAircraft('f16', maxAniso);

    const angle =
      this.wave === 1
        ? -Math.PI * 0.52
        : Math.random() * Math.PI * 2;
    const radius = this.wave === 1 ? 145 : 155 + Math.random() * 115;
    const alt = this.wave === 1 ? 30 : 28 + Math.random() * 20;

    const pos = new THREE.Vector3(
      Math.cos(angle) * radius,
      alt,
      Math.sin(angle) * radius,
    );
    const dxP = pos.x - this.playerPos.x;
    const dzP = pos.z - this.playerPos.z;
    if (Math.hypot(dxP, dzP) < 165) {
      const awayAngle = Math.atan2(-this.playerPos.z, -this.playerPos.x);
      pos.x = Math.cos(awayAngle) * 195;
      pos.z = Math.sin(awayAngle) * 195;
    }
    pos.y = Math.max(groundHeightAt(pos.x, pos.z) + 14, pos.y);
    rig.root.position.copy(pos);
    this.scene.add(rig.root);

    const heading = Math.atan2(
      -(this.playerPos.x - pos.x),
      -(this.playerPos.z - pos.z),
    );

    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'f16',
      label: 'F-16 Viper',
      rig,
      pos,
      vel: new THREE.Vector3(),
      heading,
      pitch: 0,
      roll: 0,
      speed: 42,
      hp: 200,
      maxHp: 200,
      attackCooldown: 1.4,
      missileCooldown: 4.5 + Math.random() * 2.0,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      points: 500,
    });

    this.waveBanner = `F-16 Duel ${this.wave} / 50 — 1v1 (200 HP · No Regen)`;
    this.waveBannerTimer = 2.8;
    this.sound.playWaveAlert();
  }

  private tryFireMinigun(): void {
    if (this.mode === 'multiplayer' && !this.mpAlive) return;
    if (this.bullets <= 0) return;
    this.bullets--;
    this.shotsFired++;
    this.muzzleFlashTimer = 0.055;
    this.sound.playMinigunShot();

    // Compute GAU-22/A muzzle position & genuine crosshair convergence ray (no auto-aim)
    this.getPlayerQuaternion(_quat);
    _v1.set(-0.66, 0.18, -3.02).applyQuaternion(_quat).add(this.playerPos);

    if (this.cockpitView) {
      _v3.set(0, 0.74, -1.96).applyQuaternion(_quat).add(this.playerPos);
      _camTarget.set(0, -0.05, -1).applyQuaternion(_quat).normalize();
      _v3.addScaledVector(_camTarget, 210);
    } else {
      _forward.set(-Math.sin(this.playerHeading), 0, -Math.cos(this.playerHeading));
      _camDesired.copy(this.playerPos).addScaledVector(_forward, -18.5);
      _camDesired.y += 4.8;
      _camTarget.copy(this.playerPos).addScaledVector(_forward, 130);
      _camTarget.y += 0.8 + this.playerPitch * 70;
      _camTarget.sub(_camDesired).normalize();
      _v3.copy(_camDesired).addScaledVector(_camTarget, 210);
    }
    _v2.copy(_v3).sub(_v1).normalize();

    // Rotary cannon dispersion widens slightly during high-G roll maneuvers
    const rollDispersion = Math.min(
      1,
      Math.abs(this.playerBankRoll) + (this.barrelRollDir !== 0 ? 0.45 : 0),
    );
    const spread = 0.022 + rollDispersion * 0.024;
    _v2.x += (Math.random() - 0.5) * spread;
    _v2.y += (Math.random() - 0.5) * spread;
    _v2.z += (Math.random() - 0.5) * spread;
    _v2.normalize();

    if (this.mode === 'multiplayer') {
      this.sendNet({
        type: 'fire_bullet',
        ox: _v1.x,
        oy: _v1.y,
        oz: _v1.z,
        dx: _v2.x,
        dy: _v2.y,
        dz: _v2.z,
      });
    }

    const mesh = new THREE.Mesh(this.playerBulletGeo, this.playerBulletMat);
    mesh.position.copy(_v1);
    mesh.quaternion.setFromUnitVectors(_minusZ, _v2);
    this.scene.add(mesh);

    this.bulletPool.push({
      mesh,
      pos: _v1.clone(),
      vel: _v2.clone().multiplyScalar(460),
      life: 0.95,
      fromEnemy: false,
      byPlayer: true,
      damage: this.muzzleDamage,
      visualOnly: this.mode === 'multiplayer',
    });
  }

  private tryFireMissile(): void {
    if (this.mode === 'multiplayer' && !this.mpAlive) return;
    if (this.missiles <= 0 || this.missileCooldown > 0) return;
    this.missiles--;
    this.missileCooldown = this.maxMissileCooldown; // Strict 1-second cooldown
    this.shotsFired++;
    this.syncWingMissiles();
    this.sound.playMissileLaunch();

    this.getPlayerQuaternion(_quat);
    _forward.copy(_minusZ).applyQuaternion(_quat).normalize();

    const side = this.nextPylonIndex % 2 === 0 ? -2.2 : 2.2;
    this.nextPylonIndex++;
    _v1.set(side, -0.4, -0.5).applyQuaternion(_quat).add(this.playerPos);

    if (this.mode === 'multiplayer') {
      const targetId = this.lockedRemotePlayerId;
      const launchDir = _forward.clone();
      if (!targetId) {
        launchDir.x += (Math.random() - 0.5) * 0.032;
        launchDir.y += (Math.random() - 0.5) * 0.032;
        launchDir.z += (Math.random() - 0.5) * 0.032;
        launchDir.normalize();
      }
      this.sendNet({
        type: 'fire_missile',
        ox: _v1.x,
        oy: _v1.y,
        oz: _v1.z,
        dx: launchDir.x,
        dy: launchDir.y,
        dz: launchDir.z,
        targetId,
      });
      return;
    }

    const { root, flame } = buildMissileProjectile();
    root.position.copy(_v1);

    // Lock onto red-aimed target; otherwise dumb-fire straight
    const targetId = this.lockedTargetId;
    const isLocked = targetId !== null;

    const launchDir = _forward.clone();
    if (!isLocked) {
      launchDir.x += (Math.random() - 0.5) * 0.032;
      launchDir.y += (Math.random() - 0.5) * 0.032;
      launchDir.z += (Math.random() - 0.5) * 0.032;
      launchDir.normalize();
    }

    root.quaternion.setFromUnitVectors(_minusZ, launchDir);
    this.scene.add(root);

    this.activeMissiles.push({
      mesh: root,
      flame,
      pos: _v1.clone(),
      vel: launchDir.multiplyScalar(155),
      targetId,
      locked: isLocked,
      byPlayer: true,
      fromEnemy: false,
      life: 5.5,
      speed: 175,
    });
  }

  private tryDeployFlares(): void {
    if (this.mode === 'multiplayer' && !this.mpAlive) return;
    if (this.flares <= 0) return;
    const count = Math.min(2, this.flares);
    this.flares -= count;
    this.sound.playFlarePop();

    this.getPlayerQuaternion(_quat);
    _forward.copy(_minusZ).applyQuaternion(_quat).normalize();

    const sides = count === 2 ? [-1, 1] : [Math.random() < 0.5 ? -1 : 1];
    const netFlares: FlareSpawnPayload[] = [];
    for (const side of sides) {
      _v1.set(side * 0.72, -0.25, 2.25).applyQuaternion(_quat).add(this.playerPos);
      _v2
        .set(
          side * (16 + Math.random() * 7),
          -5 - Math.random() * 4,
          10 + Math.random() * 5,
        )
        .applyQuaternion(_quat)
        .addScaledVector(_forward, this.playerSpeed * 0.35);

      netFlares.push({
        x: _v1.x,
        y: _v1.y,
        z: _v1.z,
        vx: _v2.x,
        vy: _v2.y,
        vz: _v2.z,
      });

      const mesh = new THREE.Mesh(this.flareGeo, this.flareMat);
      mesh.position.copy(_v1);
      this.scene.add(mesh);

      this.activeFlares.push({
        mesh,
        pos: _v1.clone(),
        vel: _v2.clone(),
        life: 3.1,
        smokeTimer: 0,
      });

      this.spawnSmokeTrail(_v1, 0xfef08a, 1.8);
    }

    if (this.mode === 'multiplayer' && netFlares.length > 0) {
      this.sendNet({
        type: 'deploy_flare',
        flares: netFlares,
      });
    }
  }

  private spawnWaterSplash(pos: THREE.Vector3): void {
    const sprayCount = this.isSoftwareGl ? 7 : 14;
    for (let i = 0; i < sprayCount; i++) {
      const startScale = 2.0 + Math.random() * 2.4;
      const sprite = this.acquireParticleSprite(
        pos,
        i % 2 === 0 ? 0xf8fafc : 0x7dd3fc,
        0.9,
        startScale,
      );
      if (!sprite) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 18;
      this.particles.push({
        sprite,
        vel: new THREE.Vector3(
          Math.cos(ang) * spd,
          14 + Math.random() * 22,
          Math.sin(ang) * spd,
        ),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.4,
        startScale,
        endScale: startScale * 2.8,
      });
    }
  }

  private handlePlayerWaterCrash(): void {
    if (this.phase !== 'playing') return;
    _v1.set(this.playerPos.x, 0.6, this.playerPos.z);
    this.spawnExplosion(_v1, 2.2);
    this.spawnWaterSplash(_v1);
    this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.85);
    this.muzzleLight.intensity = 0;

    if (this.mode === 'multiplayer') {
      if (!this.mpAlive) return;
      this.mpAlive = false;
      this.playerHp = 0;
      this.mpRespawnInSec = 3.5;
      this.playerRig.root.visible = false;
      this.killFeed = `${this.mpCallsign} crashed into the ocean`;
      this.killFeedTimer = 3.0;
      this.sendNet({ type: 'water_crash' });
      this.emitHud();
    } else {
      this.playerHp = 0;
      this.defeatReason = 'water';
      this.phase = 'gameover';
      this.emitHud();
    }
  }

  private fireAllyMinigun(ally: ActiveAlly, target: ActiveEnemy): void {
    if (ally.bullets <= 0) return;
    ally.bullets--;
    ally.muzzleFlashTimer = 0.055;

    _euler.set(ally.pitch, ally.heading, ally.roll);
    _quat.setFromEuler(_euler);

    for (const side of [-1.35, 1.35]) {
      _v1.set(side, -0.22, -2.5).applyQuaternion(_quat).add(ally.pos);
      const dist = _v1.distanceTo(target.pos);
      const travelT = dist / 430;
      _v2.copy(target.pos).addScaledVector(target.vel, travelT * 0.42).sub(_v1).normalize();
      _v2.x += (Math.random() - 0.5) * 0.048;
      _v2.y += (Math.random() - 0.5) * 0.048;
      _v2.z += (Math.random() - 0.5) * 0.048;
      _v2.normalize();

      const mesh = new THREE.Mesh(this.playerBulletGeo, this.allyBulletMat);
      mesh.position.copy(_v1);
      mesh.quaternion.setFromUnitVectors(_minusZ, _v2);
      this.scene.add(mesh);

      this.bulletPool.push({
        mesh,
        pos: _v1.clone(),
        vel: _v2.clone().multiplyScalar(430),
        life: 0.9,
        fromEnemy: false,
        byPlayer: false,
        damage: 11,
      });
    }
  }

  private fireAllyMissile(ally: ActiveAlly, target: ActiveEnemy): void {
    if (ally.missiles <= 0 || ally.missileCooldown > 0) return;
    ally.missiles--;
    ally.missileCooldown = 2.0;
    this.syncAllyWingMissiles(ally);

    _euler.set(ally.pitch, ally.heading, ally.roll);
    _quat.setFromEuler(_euler);
    _forward.copy(_minusZ).applyQuaternion(_quat).normalize();

    const side = ally.nextPylonIndex % 2 === 0 ? -2.2 : 2.2;
    ally.nextPylonIndex++;
    _v1.set(side, -0.4, -0.5).applyQuaternion(_quat).add(ally.pos);

    const { root, flame } = buildMissileProjectile();
    root.position.copy(_v1);
    root.quaternion.setFromUnitVectors(_minusZ, _forward);
    this.scene.add(root);

    this.activeMissiles.push({
      mesh: root,
      flame,
      pos: _v1.clone(),
      vel: _forward.clone().multiplyScalar(150),
      targetId: target.id,
      locked: true,
      byPlayer: false,
      fromEnemy: false,
      life: 5.5,
      speed: 170,
    });
  }

  private acquireParticleSprite(
    pos: THREE.Vector3,
    colorHex: number,
    opacity: number,
    scale: number,
  ): THREE.Sprite | null {
    const sprite = this.freeSprites.pop();
    if (!sprite) return null;
    const mat = sprite.material as THREE.SpriteMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = opacity;
    sprite.position.copy(pos);
    sprite.scale.setScalar(scale);
    sprite.visible = true;
    return sprite;
  }

  private spawnExplosion(pos: THREE.Vector3, scale = 1): void {
    this.sound.playExplosion(scale);
    this.explosionFlashLight.position.copy(pos);
    this.explosionFlashLight.intensity = 115 * scale;
    const dist = this.playerPos.distanceTo(pos);
    if (dist < 135) {
      this.cameraShakeAmp = Math.max(
        this.cameraShakeAmp,
        (1 - dist / 135) * 0.48 * scale,
      );
    }

    // 1. Blinding Core Flash Burst
    const flash = this.acquireParticleSprite(pos, 0xffffff, 0.98, 4.4 * scale);
    if (flash) {
      this.particles.push({
        sprite: flash,
        vel: new THREE.Vector3(0, 1.5, 0),
        life: 0,
        maxLife: 0.19,
        startScale: 4.4 * scale,
        endScale: 10.5 * scale,
      });
    }

    // 2. Incandescent Fireball Billows + Rising Soot Plume + Fast Embers
    const billowCount = this.isSoftwareGl ? 6 : 12;
    for (let i = 0; i < billowCount; i++) {
      const isFire = i % 3 !== 2;
      const startScale = (isFire ? 2.4 + Math.random() * 2.0 : 3.2 + Math.random() * 2.6) * scale;
      const colorHex = isFire
        ? i % 3 === 0
          ? 0xfef08a
          : 0xf97316
        : 0x334155;
      const sprite = this.acquireParticleSprite(pos, colorHex, isFire ? 0.94 : 0.72, startScale);
      if (!sprite) break;

      this.particles.push({
        sprite,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * (isFire ? 22 : 12) * scale,
          (Math.random() * 14 + (isFire ? 2 : 8)) * scale,
          (Math.random() - 0.5) * (isFire ? 22 : 12) * scale,
        ),
        life: 0,
        maxLife: (isFire ? 0.42 : 0.88) + Math.random() * 0.35,
        startScale,
        endScale: startScale * (isFire ? 2.5 : 3.4),
      });
    }

    const sparkCount = this.isSoftwareGl ? 4 : 8;
    for (let s = 0; s < sparkCount; s++) {
      const startScale = (0.9 + Math.random() * 0.8) * scale;
      const spark = this.acquireParticleSprite(
        pos,
        s % 2 === 0 ? 0xfde047 : 0xfb923c,
        0.95,
        startScale,
      );
      if (!spark) break;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.3) * Math.PI;
      const spd = (26 + Math.random() * 26) * scale;
      this.particles.push({
        sprite: spark,
        vel: new THREE.Vector3(
          Math.cos(theta) * Math.cos(phi) * spd,
          Math.sin(phi) * spd + 6,
          Math.sin(theta) * Math.cos(phi) * spd,
        ),
        life: 0,
        maxLife: 0.34 + Math.random() * 0.25,
        startScale,
        endScale: 0.25 * scale,
      });
    }
  }

  private spawnSmokeTrail(pos: THREE.Vector3, colorHex = 0xcbd5e1, scale = 1.6): void {
    const sprite = this.acquireParticleSprite(pos, colorHex, 0.45, scale);
    if (!sprite) return;

    this.particles.push({
      sprite,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        1.5,
        (Math.random() - 0.5) * 2,
      ),
      life: 0,
      maxLife: 0.4,
      startScale: scale,
      endScale: scale * 2.3,
    });
  }

  private damageEnemy(enemy: ActiveEnemy, dmg: number, byPlayer = true): void {
    enemy.hp -= dmg;
    if (byPlayer) {
      this.shotsHit++;
      this.hitFlashTimer = 0.1;
      this.sound.playHitMarker();
    }

    if (enemy.hp <= 0) {
      this.spawnExplosion(enemy.pos, enemy.kind === 'bomber' ? 1.8 : 1.25);
      this.scene.remove(enemy.rig.root);
      this.enemies = this.enemies.filter((e) => e.id !== enemy.id);

      this.score += enemy.points;
      this.kills++;
      this.killFeed = byPlayer
        ? `Destroyed ${enemy.label} (+${enemy.points})`
        : `Wingman destroyed ${enemy.label} (+${enemy.points})`;
      this.killFeedTimer = 2.4;

      if (this.score > this.highScore) {
        this.highScore = this.score;
        try {
          window.localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
        } catch {
          // Ignore storage error
        }
      }

      if (this.mode === 'f16') {
        this.playerHp = this.maxPlayerHp;
        this.rearmNotice = `F-16 Destroyed · Jet Health Restored (${this.maxPlayerHp} HP)`;
        this.rearmNoticeTimer = 2.4;
        this.sound.playResupply();
      }

      const killGoal = this.mode === 'f16' ? 50 : 80;
      if (!this.victoryTriggered && this.kills >= killGoal) {
        this.victoryTriggered = true;
        this.phase = 'victory';
        this.waveClearTimer = 0;
        this.waveBanner = null;
        this.emitHud();
        return;
      }

      if (this.enemies.length === 0) {
        if (this.mode === 'f16') {
          this.waveClearTimer = 1.8;
          this.waveBanner = `F-16 Destroyed (${this.kills}/50) — Health Restored · Next F-16 Inbound`;
          this.waveBannerTimer = 2.0;
        } else {
          this.waveClearTimer = 2.6;
          this.waveBanner = `Wave ${this.wave} Cleared — Rearming Systems`;
          this.waveBannerTimer = 2.4;
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (this.mode === 'multiplayer' && !this.mpAlive) {
      this.playerRig.root.visible = false;
      this.muzzleLight.intensity = 0;
      this.mpRespawnInSec = Math.max(0, this.mpRespawnInSec - dt);
      return;
    }
    this.playerRig.root.visible = true;

    if (this.playerRig.propeller) {
      this.playerRig.propeller.rotation.z += dt * 45;
    }

    const up = Boolean(this.keys['ArrowUp']);
    const down = Boolean(this.keys['ArrowDown']);
    const left = Boolean(this.keys['ArrowLeft']);
    const right = Boolean(this.keys['ArrowRight']);
    const climbUp = Boolean(this.keys['KeyP']);
    const diveDown = Boolean(this.keys['KeyL']);

    // Steering Left / Right (yaw + banking roll; computer keys unchanged, tablet stick analog)
    const keyTurn = (left ? 1 : 0) - (right ? 1 : 0);
    const turnInput = keyTurn !== 0 ? keyTurn : this.joyTurn;
    this.playerHeading += turnInput * this.activeTurnRate * dt;
    const targetBankRoll = turnInput * 0.68;
    this.playerBankRoll = THREE.MathUtils.damp(
      this.playerBankRoll,
      targetBankRoll,
      7.5,
      dt,
    );

    // Real aerodynamic 360° Barrel Roll (A = Left, D = Right)
    if (this.barrelRollDir === 0) {
      if (this.keys['KeyA'] && !this.keys['KeyD']) {
        this.triggerBarrelRoll(1);
      } else if (this.keys['KeyD'] && !this.keys['KeyA']) {
        this.triggerBarrelRoll(-1);
      }
    }

    let barrelRollAngle = 0;
    let barrelVertical = 0;
    let dLat = 0;
    let barrelPullStick = 0;
    if (this.barrelRollDir !== 0) {
      this.barrelRollProgress += dt / 0.86;
      if (this.barrelRollProgress >= 1) {
        dLat = 0 - this.barrelLateralPrev;
        this.barrelLateralPrev = 0;
        if (this.queuedBarrelDir !== 0) {
          this.barrelRollDir = this.queuedBarrelDir;
          this.queuedBarrelDir = 0;
          this.barrelRollProgress = 0;
          this.sound.playBarrelRoll();
        } else if (this.keys['KeyA'] && !this.keys['KeyD']) {
          this.barrelRollDir = 1;
          this.barrelRollProgress = 0;
          this.sound.playBarrelRoll();
        } else if (this.keys['KeyD'] && !this.keys['KeyA']) {
          this.barrelRollDir = -1;
          this.barrelRollProgress = 0;
          this.sound.playBarrelRoll();
        } else {
          this.barrelRollDir = 0;
          this.barrelRollProgress = 0;
        }
      }

      if (this.barrelRollDir !== 0) {
        const theta = this.getBarrelRollTheta();
        barrelRollAngle = this.barrelRollDir * theta;
        const barrelRadius = 6.5;
        const barrelLateral = -this.barrelRollDir * barrelRadius * Math.sin(theta);
        barrelVertical = barrelRadius * (1 - Math.cos(theta));
        dLat += barrelLateral - this.barrelLateralPrev;
        this.barrelLateralPrev = barrelLateral;
        barrelPullStick = 0.22 * Math.sin(theta * 0.5);
      }
    }
    this.playerRoll = this.playerBankRoll + barrelRollAngle;

    // Forwards (ArrowUp / Stick Up) / Airbrake (ArrowDown / Stick Down — forward flight only)
    const keyThrust = (up ? 1 : 0) - (down ? 1 : 0);
    const thrustInput = keyThrust !== 0 ? keyThrust : this.joyThrust;
    const isAfterburner = thrustInput > 0.25;
    const isAirbrake = thrustInput < -0.25;
    const minSpeed = 10;
    const maxSpeed = this.activeTopSpeed;
    let targetSpeed = 24; // Smooth combat cruise when idle
    let targetPitch = 0;
    if (thrustInput > 0.08) {
      targetSpeed = 24 + (maxSpeed - 24) * thrustInput;
      targetPitch = -0.05 * thrustInput;
    } else if (thrustInput < -0.08) {
      targetSpeed = 24 + (minSpeed - 24) * Math.abs(thrustInput);
      targetPitch = 0.06 * Math.abs(thrustInput);
    }
    this.playerSpeed = Math.max(
      minSpeed,
      THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 5.2, dt),
    );
    this.playerMach = Math.max(0, (this.playerSpeed * 8.4) / 661);

    // Sonic boom trigger when punching through Mach 1.0
    if (!this.wasSupersonic && this.playerMach >= 1.0) {
      this.wasSupersonic = true;
      this.sound.playSonicBoom();
      this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.52);
    } else if (this.wasSupersonic && this.playerMach < 0.86) {
      this.wasSupersonic = false;
    }

    // Vertical Up (KeyP) / Down (KeyL)
    const vertInput = (climbUp ? 1 : 0) - (diveDown ? 1 : 0);
    if (vertInput !== 0) {
      this.playerAltitude += vertInput * 28 * dt;
      targetPitch += vertInput * 0.22;
    }
    const groundH = groundHeightAt(this.playerPos.x, this.playerPos.z);
    const overWater = groundH < -0.2;
    const minGroundClearance = overWater ? 0 : groundH + 2.2;
    this.playerAltitude = THREE.MathUtils.clamp(
      this.playerAltitude,
      minGroundClearance,
      135,
    );
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, targetPitch, 6.5, dt);

    // Compute planar/3D forward direction + helical barrel roll lateral/vertical path
    _forward.set(-Math.sin(this.playerHeading), 0, -Math.cos(this.playerHeading));
    this.playerPos.addScaledVector(_forward, this.playerSpeed * dt);
    if (dLat !== 0) {
      this.playerPos.x += Math.cos(this.playerHeading) * dLat;
      this.playerPos.z += -Math.sin(this.playerHeading) * dLat;
    }
    this.playerBaseY = THREE.MathUtils.damp(
      this.playerBaseY,
      Math.max(minGroundClearance, this.playerAltitude),
      7.5,
      dt,
    );
    this.playerPos.y = Math.max(
      minGroundClearance,
      this.playerBaseY + barrelVertical,
    );

    // Water Crash Explosion when plunging into ocean water
    const postMoveGroundH = groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (postMoveGroundH < -0.2 && this.playerPos.y <= 1.25) {
      this.handlePlayerWaterCrash();
      return;
    }

    // Constrain to Island combat airspace (soft bank back if beyond 760m)
    const distFromCenter = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (distFromCenter > 760) {
      const pull = (distFromCenter - 760) * 0.55;
      this.playerPos.x -= (this.playerPos.x / distFromCenter) * pull * dt * 4;
      this.playerPos.z -= (this.playerPos.z / distFromCenter) * pull * dt * 4;
    }

    // Break trees & boulders if the player crashes into them
    this.checkObstacleCollisions();

    // Apply transform to player jet model
    this.playerRig.root.position.copy(this.playerPos);
    this.getPlayerQuaternion(_quat);
    this.playerRig.root.quaternion.copy(_quat);

    // Afterburner intensity scales with forward thrust
    const burnerScale = isAfterburner
      ? 1.65 + Math.sin(this.elapsed * 45) * 0.16
      : isAirbrake
        ? 0.35
        : 0.85;
    this.playerRig.afterburnerL.scale.set(1, burnerScale, 1);
    this.playerRig.afterburnerR.scale.set(1, burnerScale, 1);

    // Live 3D Cockpit Stick, Dual Throttle Quadrant & Status Warning LEDs
    if (this.cockpitView) {
      this.playerRig.cockpitStick.rotation.x = THREE.MathUtils.damp(
        this.playerRig.cockpitStick.rotation.x,
        -(this.playerPitch + barrelPullStick) * 1.1,
        14,
        dt,
      );
      const stickRollDeflection = THREE.MathUtils.clamp(
        this.playerBankRoll + this.barrelRollDir * 0.65,
        -0.72,
        0.72,
      );
      this.playerRig.cockpitStick.rotation.z = THREE.MathUtils.damp(
        this.playerRig.cockpitStick.rotation.z,
        stickRollDeflection * 0.55,
        14,
        dt,
      );
      const targetThrottleZ = isAfterburner ? -2.37 : isAirbrake ? -2.24 : -2.3;
      this.playerRig.cockpitThrottle.position.z = THREE.MathUtils.damp(
        this.playerRig.cockpitThrottle.position.z,
        targetThrottleZ,
        10,
        dt,
      );
      this.playerRig.cockpitLockLed.color.setHex(
        this.lockedTargetId !== null ? 0xef4444 : 0x331111,
      );
      this.playerRig.cockpitMachLed.color.setHex(
        this.playerMach >= 1.0 ? 0x38bdf8 : 0x0f293a,
      );
      this.playerRig.cockpitCautionLed.color.setHex(
        this.playerHp < this.maxPlayerHp * 0.45 || this.bullets <= 15
          ? 0xfbbf24
          : 0x2b2009,
      );
    }

    // Over-wing & LERX supersonic air condensation sheets (no circle around fuselage)
    if (this.playerMach >= 0.92) {
      const transonicPeak = Math.exp(-Math.pow((this.playerMach - 1.02) / 0.16, 2));
      const supersonicSustain = this.playerMach >= 1.0 ? 0.78 : 0;
      const vaporStrength = THREE.MathUtils.clamp(
        Math.max(transonicPeak, supersonicSustain),
        0,
        1,
      );
      this.playerRig.vaporCone.visible = vaporStrength > 0.02;
      const shimmer = 1 + Math.sin(this.elapsed * 38) * 0.035;
      this.playerRig.vaporCone.rotation.set(0, 0, 0);
      this.playerRig.vaporCone.scale.set(1, shimmer, 0.96 + vaporStrength * 0.14);
      const [baseMat, upperMat, lerxMat] = this.playerRig.vaporMaterials;
      if (baseMat) baseMat.opacity = vaporStrength * 0.78;
      if (upperMat) upperMat.opacity = vaporStrength * 0.54;
      if (lerxMat) lerxMat.opacity = vaporStrength * 0.68;
    } else {
      this.playerRig.vaporCone.visible = false;
    }

    // Minigun firing (Space — ZERO cooldown, 22 rounds/sec)
    if (this.keys['Space']) {
      this.minigunFireTimer -= dt;
      if (this.minigunFireTimer <= 0) {
        this.tryFireMinigun();
        this.minigunFireTimer = 0.045;
      }
      this.playerRig.minigunBarrels.rotation.z += dt * 38;
    } else {
      this.minigunFireTimer = 0;
    }

    // Countermeasure Flares (KeyO — 200 flares, decoy incoming enemy missiles)
    if (this.keys['KeyO']) {
      this.flareFireTimer -= dt;
      if (this.flareFireTimer <= 0) {
        this.tryDeployFlares();
        this.flareFireTimer = 0.11;
      }
    } else {
      this.flareFireTimer = 0;
    }

    // Wingtip, wing-surface & LERX air condensation trails during high-G banks, barrel rolls, or supersonic boost
    this.wingtipTrailTimer -= dt;
    if (
      this.wingtipTrailTimer <= 0 &&
      (Math.abs(this.playerBankRoll) > 0.22 || this.barrelRollDir !== 0 || isAfterburner)
    ) {
      this.wingtipTrailTimer = this.barrelRollDir !== 0 ? 0.025 : 0.04;
      this.getPlayerQuaternion(_quat);
      const tip = this.getWingtipLocalOffset(this.aircraftClass);
      for (const sx of [-tip.x, tip.x]) {
        _v1.set(sx, tip.y, tip.z).applyQuaternion(_quat).add(this.playerPos);
        this.spawnSmokeTrail(_v1, 0xf1f5f9, 0.72);
      }
      if (this.playerMach >= 0.94) {
        // Streaming supersonic air off upper F-35 trapezoidal wing trailing edges
        for (const wx of [-3.95, -2.75, -1.65, 1.65, 2.75, 3.95]) {
          _v1.set(wx, 0.08, 2.18).applyQuaternion(_quat).add(this.playerPos);
          this.spawnSmokeTrail(_v1, 0xf8fafc, 0.62);
        }
      }
      if (Math.abs(this.playerBankRoll) > 0.35 || this.barrelRollDir !== 0 || isAfterburner) {
        for (const lx of [-0.98, 0.98]) {
          _v1.set(lx, 0.14, -0.45).applyQuaternion(_quat).add(this.playerPos);
          this.spawnSmokeTrail(_v1, 0xe2e8f0, 0.52);
        }
      }
    }

    // Engine damage smoke plume when player jet is below 45% HP
    this.damageSmokeTimer -= dt;
    if (this.damageSmokeTimer <= 0) {
      this.damageSmokeTimer = 0.085;
      if (this.playerHp < this.maxPlayerHp * 0.45) {
        _v1
          .copy(this.playerPos)
          .addScaledVector(_forward, -4.5);
        this.spawnSmokeTrail(_v1, 0x334155, 1.55);
      }
      for (const ally of this.allies) {
        if (ally.state !== 'down' && ally.hp < ally.maxHp * 0.45) {
          this.spawnSmokeTrail(ally.pos, 0x334155, 1.45);
        }
      }
      for (const e of this.enemies) {
        if (e.hp < e.maxHp * 0.45) {
          this.spawnSmokeTrail(e.pos, 0x3f3f46, 1.5);
        }
      }
    }

    // Muzzle flash visibility & dynamic gunfire light
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      this.playerRig.muzzleFlashL.visible = true;
      this.playerRig.muzzleFlashR.visible = true;
      this.muzzleLight.intensity = 18 + Math.random() * 12;
      const fs = 0.75 + Math.random() * 0.6;
      this.playerRig.muzzleFlashL.scale.set(fs, fs, fs);
      this.playerRig.muzzleFlashR.scale.set(fs, fs, fs);
    } else {
      this.playerRig.muzzleFlashL.visible = false;
      this.playerRig.muzzleFlashR.visible = false;
      this.muzzleLight.intensity = 0;
    }

    // Missile cooldown tick
    if (this.missileCooldown > 0) {
      this.missileCooldown = Math.max(0, this.missileCooldown - dt);
    }

    // Check Island Rings (above runway) for Jet Repair (Normal) & Gun/Missile/Flare Recharge
    // In Multiplayer mode, the server authorizes Island Rings resupply and notifies the client.
    if (this.rearmCooldown > 0) this.rearmCooldown -= dt;
    if (this.mode !== 'multiplayer') {
      const distToRearm = Math.hypot(this.playerPos.x + 14, this.playerPos.z);
      const canHealAtRing = this.mode !== 'f16' && this.playerHp < this.maxPlayerHp;
      const needsAmmoAtRing =
        this.bullets < this.maxBullets ||
        this.missiles < this.maxMissiles ||
        this.flares < this.maxFlares;
      if (
        distToRearm < 32 &&
        this.playerPos.y >= 10 &&
        this.playerPos.y <= 42 &&
        this.rearmCooldown <= 0 &&
        (canHealAtRing || needsAmmoAtRing)
      ) {
        this.bullets = this.maxBullets;
        this.missiles = this.maxMissiles;
        this.flares = this.maxFlares;
        this.missileCooldown = 0;
        if (this.mode !== 'f16') {
          this.playerHp = this.maxPlayerHp;
        }
        this.syncWingMissiles();
        this.rearmCooldown = 4.0;
        this.rearmNotice =
          this.mode === 'f16'
            ? `Island Rings · Gun (${this.maxBullets}), Missiles (${this.maxMissiles}) & Flares (${this.maxFlares}) Recharged`
            : `Island Rings · Health, Gun (${this.maxBullets}), Missiles (${this.maxMissiles}) & Flares (${this.maxFlares}) Recharged`;
        this.rearmNoticeTimer = 2.5;
        this.sound.playResupply();
      }
    }
    // Jet health never regenerates passively — Normal heals at Island Rings, F-16 heals on kill
  }

  private updateCamera(dt: number): void {
    const inCockpit = this.phase !== 'menu' && this.cockpitView;
    const lookBack = this.phase === 'playing' && Boolean(this.keys['KeyK']);
    this.playerRig.canopyGlass.visible = !inCockpit;
    this.playerRig.pilotGroup.visible = !inCockpit;
    this.playerRig.fuselage.visible = !inCockpit;
    this.playerRig.dorsalSpine.visible = !inCockpit || lookBack;
    this.playerRig.exteriorCockpit.visible = !inCockpit;
    this.playerRig.cockpitInterior.visible = inCockpit && !lookBack;

    const desiredNear = inCockpit ? 0.24 : 0.65;
    let projDirty = false;
    if (Math.abs(this.camera.near - desiredNear) > 0.01) {
      this.camera.near = desiredNear;
      projDirty = true;
    }

    if (this.phase === 'menu') {
      this.wasLookingBack = false;
      const orbitAngle = this.elapsed * 0.16;
      _camDesired.set(
        Math.sin(orbitAngle) * 175,
        68,
        Math.cos(orbitAngle) * 175,
      );
      this.camera.up.set(0, 1, 0);
      this.smoothedCamPos.lerp(_camDesired, 1 - Math.exp(-3 * dt));
      this.camera.position.copy(this.smoothedCamPos);
      _camTarget.set(0, 12, 0);
      this.camera.lookAt(_camTarget);
      if (Math.abs(this.camera.fov - 62) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 62, 5, dt);
        projDirty = true;
      }
      if (projDirty) this.camera.updateProjectionMatrix();
      return;
    }

    if (inCockpit) {
      this.wasLookingBack = lookBack;
      this.getPlayerQuaternion(_quat);
      if (lookBack) {
        _v1.set(0, 0.94, -1.78).applyQuaternion(_quat).add(this.playerPos);
      } else {
        _v1.set(0, 0.74, -1.96).applyQuaternion(_quat).add(this.playerPos);
      }
      this.smoothedCamPos.copy(_v1);
      this.camera.position.copy(_v1);

      if (this.cameraShakeAmp > 0.002) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShakeAmp * 0.35;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShakeAmp * 0.35;
        this.cameraShakeAmp = THREE.MathUtils.damp(this.cameraShakeAmp, 0, 12, dt);
      } else {
        this.cameraShakeAmp = 0;
      }

      _v3.set(0, 1, 0).applyQuaternion(_quat).normalize();
      this.camera.up.copy(_v3);

      _v2
        .set(0, lookBack ? 0.05 : -0.05, lookBack ? 1 : -1)
        .applyQuaternion(_quat)
        .normalize();
      _camTarget.copy(this.camera.position).addScaledVector(_v2, 130);
      this.camera.lookAt(_camTarget);

      const cockpitBoost = this.keys['ArrowUp'] || this.joyThrust > 0.25;
      const cockpitBrake = this.keys['ArrowDown'] || this.joyThrust < -0.25;
      const cockpitFov = cockpitBoost ? 74 : cockpitBrake ? 64 : 68;
      if (Math.abs(this.camera.fov - cockpitFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, cockpitFov, 6, dt);
        projDirty = true;
      }
      if (projDirty) this.camera.updateProjectionMatrix();
      return;
    }

    // Chase camera aligned behind jet tail (or ahead looking back when KeyK is held)
    _forward.set(-Math.sin(this.playerHeading), 0, -Math.cos(this.playerHeading));
    _camDesired
      .copy(this.playerPos)
      .addScaledVector(_forward, lookBack ? 18.5 : -18.5);
    _camDesired.y += 4.8;

    if (lookBack !== this.wasLookingBack) {
      this.smoothedCamPos.copy(_camDesired);
      this.wasLookingBack = lookBack;
    } else {
      this.smoothedCamPos.lerp(_camDesired, 1 - Math.exp(-11 * dt));
    }
    this.camera.position.copy(this.smoothedCamPos);

    if (this.cameraShakeAmp > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShakeAmp;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShakeAmp;
      this.cameraShakeAmp = THREE.MathUtils.damp(this.cameraShakeAmp, 0, 12, dt);
    } else {
      this.cameraShakeAmp = 0;
    }

    // Subtle horizon roll coupling during steep turns & barrel rolls (zero snap at 360°)
    const barrelCamRoll =
      this.barrelRollDir !== 0
        ? this.barrelRollDir * Math.sin(this.getBarrelRollTheta()) * 0.22
        : 0;
    const camRoll = (lookBack ? -1 : 1) * (this.playerBankRoll * 0.16 + barrelCamRoll);
    _v1.set(0, 1, 0).applyAxisAngle(_forward, camRoll);
    this.camera.up.lerp(_v1, 1 - Math.exp(-9 * dt)).normalize();

    // Aim point ahead of nose (or behind tail when looking backwards)
    _camTarget
      .copy(this.playerPos)
      .addScaledVector(_forward, lookBack ? -130 : 130);
    _camTarget.y += 0.8 + (lookBack ? -1 : 1) * this.playerPitch * 70;
    this.camera.lookAt(_camTarget);

    // Dynamic speed FOV punch
    const chaseBoost = this.keys['ArrowUp'] || this.joyThrust > 0.25;
    const chaseBrake = this.keys['ArrowDown'] || this.joyThrust < -0.25;
    const targetFov = chaseBoost ? 70 : chaseBrake ? 58 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      projDirty = true;
    }
    if (projDirty) this.camera.updateProjectionMatrix();
  }

  private updateAllies(dt: number): void {
    for (let idx = 0; idx < this.allies.length; idx++) {
      const ally = this.allies[idx];

      if (ally.state === 'down') {
        continue;
      }

      if (ally.missileCooldown > 0) {
        ally.missileCooldown = Math.max(0, ally.missileCooldown - dt);
      }
      if (ally.rearmCooldown > 0) {
        ally.rearmCooldown -= dt;
      }

      // Trigger Recharge Run ONLY when out of gun/missile ammo (bots never recharge health)
      if (ally.state === 'combat' && ally.bullets <= 6 && ally.missiles === 0) {
        ally.state = 'recharging';
        ally.targetEnemyId = null;
      }

      // Check Island Rings (above runway) for Wingman Gun & Missile Recharge only (no HP heal)
      const distToRearm = Math.hypot(ally.pos.x + 14, ally.pos.z);
      if (
        distToRearm < 30 &&
        ally.pos.y >= 10 &&
        ally.pos.y <= 42 &&
        ally.rearmCooldown <= 0 &&
        (ally.bullets < ally.maxBullets || ally.missiles < ally.maxMissiles)
      ) {
        ally.bullets = ally.maxBullets;
        ally.missiles = ally.maxMissiles;
        ally.missileCooldown = 0;
        this.syncAllyWingMissiles(ally);
        ally.rearmCooldown = 4.0;
        ally.state = 'combat';
      }

      let desiredHeading = ally.heading;
      let desiredAlt = 32;
      let targetSpeed = 48;
      let engagedTarget: ActiveEnemy | undefined;

      if (ally.state === 'recharging') {
        // Fly directly through the green Island Rings above the runway
        const dx = -14 - ally.pos.x;
        const dz = 0 - ally.pos.z;
        desiredHeading = Math.atan2(-dx, -dz);
        desiredAlt = 22.5;
        targetSpeed = 58;
      } else if (this.enemies.length > 0) {
        // Assign target (prefer spreading fire between the 2 wingmen)
        const otherAlly = this.allies[1 - idx];
        let bestEnemy: ActiveEnemy | undefined;
        let bestScore = Infinity;
        for (const e of this.enemies) {
          let score = ally.pos.distanceTo(e.pos);
          if (this.enemies.length > 1 && otherAlly?.targetEnemyId === e.id) {
            score += 95;
          }
          if (score < bestScore) {
            bestScore = score;
            bestEnemy = e;
          }
        }
        engagedTarget = bestEnemy;
        ally.targetEnemyId = bestEnemy ? bestEnemy.id : null;

        if (bestEnemy) {
          const dx = bestEnemy.pos.x - ally.pos.x;
          const dz = bestEnemy.pos.z - ally.pos.z;
          const dist = Math.hypot(dx, dz);
          desiredHeading = Math.atan2(-dx, -dz);
          desiredAlt = THREE.MathUtils.clamp(bestEnemy.pos.y, 18, 60);
          targetSpeed = dist > 90 ? 58 : dist < 36 ? 34 : 46;
        }
      } else {
        ally.targetEnemyId = null;
        // Orbit around the Island Airbase waiting for next wave
        const orbitAngle = this.elapsed * 0.45 + ally.patrolOffsetAngle;
        const wx = Math.cos(orbitAngle) * 65;
        const wz = Math.sin(orbitAngle) * 65;
        desiredHeading = Math.atan2(-(wx - ally.pos.x), -(wz - ally.pos.z));
        desiredAlt = 34;
        targetSpeed = 42;
      }

      // Smooth heading & banking roll
      let diff = desiredHeading - ally.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnRate = ally.state === 'recharging' ? 2.55 : 2.15;
      ally.heading += THREE.MathUtils.clamp(diff, -turnRate * dt, turnRate * dt);

      const targetRoll = THREE.MathUtils.clamp(-diff * 0.65, -0.62, 0.62);
      ally.roll = THREE.MathUtils.damp(ally.roll, targetRoll, 5.5, dt);
      ally.speed = THREE.MathUtils.damp(ally.speed, targetSpeed, 4.5, dt);

      const altDelta = desiredAlt - ally.pos.y;
      const targetPitch = THREE.MathUtils.clamp(altDelta * 0.025, -0.25, 0.25);
      ally.pitch = THREE.MathUtils.damp(ally.pitch, targetPitch, 5.0, dt);

      _forward.set(-Math.sin(ally.heading), 0, -Math.cos(ally.heading));
      ally.pos.addScaledVector(_forward, ally.speed * dt);
      const minClear = groundHeightAt(ally.pos.x, ally.pos.z) + 10;
      ally.pos.y = THREE.MathUtils.damp(
        ally.pos.y,
        Math.max(minClear, desiredAlt),
        3.2,
        dt,
      );

      // Keep wingmen within island combat airspace
      const distCenter = Math.hypot(ally.pos.x, ally.pos.z);
      if (distCenter > 480) {
        const pull = (distCenter - 480) * 0.6;
        ally.pos.x -= (ally.pos.x / distCenter) * pull * dt * 3;
        ally.pos.z -= (ally.pos.z / distCenter) * pull * dt * 3;
      }

      ally.rig.root.position.copy(ally.pos);
      ally.rig.root.rotation.set(ally.pitch, ally.heading, ally.roll, 'YXZ');
      const burnerScale = ally.speed > 50 ? 1.4 : 0.9;
      ally.rig.afterburnerL.scale.set(1, burnerScale, 1);
      ally.rig.afterburnerR.scale.set(1, burnerScale, 1);

      // Weapons AI: Fire Miniguns & Missiles at engaged enemy when in combat
      let firingGun = false;
      if (ally.state === 'combat' && engagedTarget) {
        _euler.set(ally.pitch, ally.heading, ally.roll);
        _quat.setFromEuler(_euler);
        _forward.copy(_minusZ).applyQuaternion(_quat).normalize();
        _v1.copy(engagedTarget.pos).sub(ally.pos);
        const dist = _v1.length();
        _v1.normalize();
        const aimDot = _forward.dot(_v1);

        if (ally.missiles > 0 && ally.missileCooldown <= 0 && dist < 210 && aimDot > 0.8) {
          this.fireAllyMissile(ally, engagedTarget);
        }

        if (ally.bullets > 0 && dist < 175 && aimDot > 0.85) {
          firingGun = true;
          ally.minigunTimer -= dt;
          if (ally.minigunTimer <= 0) {
            this.fireAllyMinigun(ally, engagedTarget);
            ally.minigunTimer = 0.095;
          }
          ally.rig.minigunBarrels.rotation.z += dt * 34;
        }
      }
      if (!firingGun) {
        ally.minigunTimer = 0;
      }

      if (ally.muzzleFlashTimer > 0) {
        ally.muzzleFlashTimer -= dt;
        ally.rig.muzzleFlashL.visible = true;
        ally.rig.muzzleFlashR.visible = true;
      } else {
        ally.rig.muzzleFlashL.visible = false;
        ally.rig.muzzleFlashR.visible = false;
      }
    }
  }

  private damageAlly(ally: ActiveAlly, dmg: number): void {
    if (ally.state === 'down') return;
    ally.hp = Math.max(0, ally.hp - dmg);
    if (ally.hp <= 0) {
      this.spawnExplosion(ally.pos, 1.4);
      ally.state = 'down';
      ally.rig.root.visible = false;
      ally.rig.muzzleFlashL.visible = false;
      ally.rig.muzzleFlashR.visible = false;
      const callout =
        ally.name === 'Viper-1' ? 'Viper 1 is down' : 'Falcon 2 down';
      this.leaderRadio = `Leader: "${callout}"`;
      this.leaderRadioTimer = 4.2;
      this.sound.playRadioCallout(callout);
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      // Animate propellers / afterburners
      for (const prop of e.rig.propellers) {
        prop.rotation.z += dt * 28;
      }

      if (e.kind === 'f16') {
        // 1v1 F-16 Dogfight AI: actively hunts at medium range while keeping clear of the player
        const dxPlayer = this.playerPos.x - e.pos.x;
        const dzPlayer = this.playerPos.z - e.pos.z;
        const distPlayer = Math.hypot(dxPlayer, dzPlayer);
        const angleToPlayer = Math.atan2(-dxPlayer, -dzPlayer);
        const angleAwayFromPlayer = Math.atan2(dxPlayer, dzPlayer);

        let desiredHeading = angleToPlayer;
        let turnRate = 1.9;
        let targetSpeed = 48;

        if (distPlayer < 105) {
          // Break sharply away so the F-16 never gets close to the player
          desiredHeading = angleAwayFromPlayer + e.orbitDir * 0.42;
          turnRate = 3.4;
          targetSpeed = 62;
        } else if (distPlayer < 165) {
          // Wide standoff dogfight orbit around medium range
          desiredHeading = angleToPlayer + e.orbitDir * 1.48;
          turnRate = 2.45;
          targetSpeed = 52;
        } else if (distPlayer < 235) {
          desiredHeading = angleToPlayer + e.orbitDir * 0.45;
          turnRate = 2.0;
          targetSpeed = 48;
        } else {
          desiredHeading = angleToPlayer;
          turnRate = 2.3;
          targetSpeed = 58;
        }

        let diff = desiredHeading - e.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        e.heading += THREE.MathUtils.clamp(diff, -turnRate * dt, turnRate * dt);

        const targetRoll = THREE.MathUtils.clamp(-diff * 0.65, -0.64, 0.64);
        e.roll = THREE.MathUtils.damp(e.roll, targetRoll, 5.2, dt);

        e.speed = THREE.MathUtils.damp(e.speed, targetSpeed, 4.2, dt);

        let desiredAlt = THREE.MathUtils.clamp(this.playerPos.y, 20, 128);
        if (distPlayer < 115 && Math.abs(e.pos.y - this.playerPos.y) < 16) {
          desiredAlt = THREE.MathUtils.clamp(
            this.playerPos.y + (e.orbitDir > 0 ? 18 : -14),
            20,
            128,
          );
        }
        const minAlt = groundHeightAt(e.pos.x, e.pos.z) + 12;
        const targetAlt = Math.max(minAlt, desiredAlt);
        const targetPitch = THREE.MathUtils.clamp((targetAlt - e.pos.y) * 0.024, -0.26, 0.26);
        e.pitch = THREE.MathUtils.damp(e.pitch, targetPitch, 4.5, dt);

        _forward.set(-Math.sin(e.heading), 0, -Math.cos(e.heading));
        e.vel.copy(_forward).multiplyScalar(e.speed);
        e.pos.addScaledVector(e.vel, dt);

        // Hard standoff floor so the F-16 cannot close within 75m even if chased
        const sepX = e.pos.x - this.playerPos.x;
        const sepZ = e.pos.z - this.playerPos.z;
        const sepDist = Math.hypot(sepX, sepZ);
        if (sepDist < 88) {
          const nx = sepDist > 0.01 ? sepX / sepDist : Math.sin(e.heading);
          const nz = sepDist > 0.01 ? sepZ / sepDist : Math.cos(e.heading);
          const push = (88 - sepDist) * Math.min(1, 5.5 * dt);
          e.pos.x += nx * push;
          e.pos.z += nz * push;
        }

        const maxIslandRadius = 460;
        const newDist = Math.hypot(e.pos.x, e.pos.z);
        if (newDist > maxIslandRadius) {
          const scale = maxIslandRadius / newDist;
          e.pos.x *= scale;
          e.pos.z *= scale;
          e.heading = Math.atan2(-e.pos.x, -e.pos.z) + e.orbitDir * 0.45;
        }

        e.pos.y = THREE.MathUtils.damp(e.pos.y, targetAlt, 2.8, dt);
        e.rig.root.position.copy(e.pos);
        e.rig.root.rotation.set(e.pitch, e.heading, e.roll, 'YXZ');

        e.attackCooldown -= dt;
        e.missileCooldown -= dt;

        const playerDist = e.pos.distanceTo(this.playerPos);
        const playerVelX = -Math.sin(this.playerHeading) * this.playerSpeed;
        const playerVelZ = -Math.cos(this.playerHeading) * this.playerSpeed;

        if (e.attackCooldown <= 0 && playerDist < 245) {
          this.fireEnemyBurst(
            e,
            true,
            this.playerPos,
            playerVelX,
            playerVelZ,
          );
          e.attackCooldown = 1.08;
        }

        if (e.missileCooldown <= 0 && playerDist < 275) {
          this.fireEnemyMissile(e, 'player', null, this.playerPos);
          e.missileCooldown = 5.2 + Math.random() * 2.2;
        }
        continue;
      }

      // Navigate toward island base (0, y, 0) then orbit/attack while staying clear of player
      const distToBase = Math.hypot(e.pos.x, e.pos.z);
      const angleToBase = Math.atan2(-e.pos.x, -e.pos.z);
      const dxPlayer = this.playerPos.x - e.pos.x;
      const dzPlayer = this.playerPos.z - e.pos.z;
      const distPlayer = Math.hypot(dxPlayer, dzPlayer);
      const minStandoff = e.kind === 'bomber' ? 120 : 105;

      let desiredHeading = angleToBase;
      if (distPlayer < minStandoff) {
        // Peel away from player so enemies never fly close to your jet
        desiredHeading = Math.atan2(dxPlayer, dzPlayer) + e.orbitDir * 0.55;
      } else if (e.kind === 'bomber') {
        if (distToBase < 22) {
          // Tight pass over the island runway before banking back
          desiredHeading = angleToBase + e.orbitDir * 1.15;
        } else if (distToBase > 165) {
          desiredHeading = angleToBase;
        }
      } else {
        // Scouts & Stealth range across the expanded island (~48m - 210m)
        if (distToBase < 48) {
          desiredHeading = angleToBase + e.orbitDir * 1.4;
        } else if (distToBase > 210) {
          desiredHeading = angleToBase;
        } else {
          desiredHeading = angleToBase + Math.sin(this.elapsed * 1.3 + e.id) * 0.2;
        }
      }

      // Shortest angular turn
      let diff = desiredHeading - e.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const baseTurnRate =
        e.kind === 'bomber' ? 0.95 : e.kind === 'stealth' ? 1.65 : 1.45;
      const turnRate =
        distPlayer < minStandoff
          ? 3.2
          : distToBase > 180
            ? Math.max(baseTurnRate, 2.2)
            : baseTurnRate;
      const turnStep = THREE.MathUtils.clamp(diff, -turnRate * dt, turnRate * dt);
      e.heading += turnStep;

      const targetRoll = THREE.MathUtils.clamp(-diff * 0.6, -0.58, 0.58);
      e.roll = THREE.MathUtils.damp(e.roll, targetRoll, 4.5, dt);

      _forward.set(-Math.sin(e.heading), 0, -Math.cos(e.heading));
      e.vel.copy(_forward).multiplyScalar(e.speed);
      e.pos.addScaledVector(e.vel, dt);

      // Keep enemies outside an inner proximity bubble around the player
      const sepX = e.pos.x - this.playerPos.x;
      const sepZ = e.pos.z - this.playerPos.z;
      const sepDist = Math.hypot(sepX, sepZ);
      if (sepDist < 80) {
        const nx = sepDist > 0.01 ? sepX / sepDist : Math.sin(e.heading);
        const nz = sepDist > 0.01 ? sepZ / sepDist : Math.cos(e.heading);
        const push = (80 - sepDist) * Math.min(1, 5.0 * dt);
        e.pos.x += nx * push;
        e.pos.z += nz * push;
      }

      // Hard-keep every enemy strictly over the island land (never over the ocean)
      const maxIslandRadius = 320;
      const newDist = Math.hypot(e.pos.x, e.pos.z);
      if (newDist > maxIslandRadius) {
        const scale = maxIslandRadius / newDist;
        e.pos.x *= scale;
        e.pos.z *= scale;
        e.heading = Math.atan2(-e.pos.x, -e.pos.z) + e.orbitDir * 0.45;
      }

      // Gentle altitude sine patrol (with vertical clearance if player gets close)
      const baseAlt = e.kind === 'bomber' ? 35 : e.kind === 'stealth' ? 28 : 25;
      let patAlt = baseAlt + Math.sin(this.elapsed * 0.9 + e.id) * 3.5;
      if (sepDist < 95 && Math.abs(patAlt - this.playerPos.y) < 14) {
        patAlt = this.playerPos.y + (e.orbitDir > 0 ? 15 : -14);
      }
      const targetAlt = Math.max(
        groundHeightAt(e.pos.x, e.pos.z) + 12,
        THREE.MathUtils.clamp(patAlt, 18, 95),
      );
      e.pos.y = THREE.MathUtils.damp(e.pos.y, targetAlt, 2.5, dt);

      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.set(0, e.heading, e.roll, 'YXZ');

      // Attack AI: Enemies shoot rapid guns + homing missiles at Player/Wingmen & Island Base
      e.attackCooldown -= dt;
      e.missileCooldown -= dt;

      let nearestTargetPos: THREE.Vector3 = this.playerPos;
      let nearestTargetDist = e.pos.distanceTo(this.playerPos);
      let nearestTargetVelX = -Math.sin(this.playerHeading) * this.playerSpeed;
      let nearestTargetVelZ = -Math.cos(this.playerHeading) * this.playerSpeed;
      let nearestTargetKind: 'player' | 'ally' = 'player';
      let nearestAllyId: number | null = null;

      for (const ally of this.allies) {
        if (ally.state === 'down') continue;
        const dAlly = e.pos.distanceTo(ally.pos);
        if (dAlly < nearestTargetDist) {
          nearestTargetDist = dAlly;
          nearestTargetPos = ally.pos;
          nearestTargetVelX = -Math.sin(ally.heading) * ally.speed;
          nearestTargetVelZ = -Math.cos(ally.heading) * ally.speed;
          nearestTargetKind = 'ally';
          nearestAllyId = ally.id;
        }
      }

      if (e.attackCooldown <= 0) {
        if (e.kind === 'bomber' && distToBase < 62) {
          this.dropEnemyBomb(e);
          if (nearestTargetDist < 200) {
            this.fireEnemyBurst(
              e,
              true,
              nearestTargetPos,
              nearestTargetVelX,
              nearestTargetVelZ,
            );
          }
          e.attackCooldown = 2.2;
        } else if (nearestTargetDist < 235) {
          // Shoot gun bursts at closest friendly jet (player or wingman)
          this.fireEnemyBurst(
            e,
            true,
            nearestTargetPos,
            nearestTargetVelX,
            nearestTargetVelZ,
          );
          e.attackCooldown =
            e.kind === 'stealth' ? 0.95 : e.kind === 'bomber' ? 1.45 : 1.25;
        } else if (distToBase < 145) {
          this.fireEnemyBurst(e, false);
          e.attackCooldown = e.kind === 'stealth' ? 1.3 : 1.75;
        }
      }

      if (e.missileCooldown <= 0) {
        if (nearestTargetDist < 255) {
          this.fireEnemyMissile(
            e,
            nearestTargetKind,
            nearestAllyId,
            nearestTargetPos,
          );
          e.missileCooldown =
            (e.kind === 'stealth' ? 4.8 : e.kind === 'scout' ? 6.0 : 6.8) -
            Math.min(1.5, this.wave * 0.2) +
            Math.random() * 2.2;
        } else if (distToBase < 165) {
          _v3.set(0, PLATEAU_Y + 6, 0);
          this.fireEnemyMissile(e, 'base', null, _v3);
          e.missileCooldown = 7.2 + Math.random() * 2.4;
        }
      }
    }
  }

  private dropEnemyBomb(enemy: ActiveEnemy): void {
    const mesh = new THREE.Mesh(this.bombGeo, this.bombMat);
    mesh.position.copy(enemy.pos);
    mesh.position.y -= 1.2;
    const vel = enemy.vel.clone().multiplyScalar(0.35);
    if (vel.lengthSq() > 0.01) {
      _v3.copy(vel).normalize();
      mesh.quaternion.setFromUnitVectors(_minusZ, _v3);
    }
    this.scene.add(mesh);

    this.bombs.push({
      mesh,
      pos: mesh.position.clone(),
      vel,
      damage: 45,
    });
  }

  private fireEnemyMissile(
    enemy: ActiveEnemy,
    targetKind: 'player' | 'ally' | 'base',
    targetAllyId: number | null,
    targetPos: THREE.Vector3,
  ): void {
    const { root, flame } = buildMissileProjectile();
    const spawnPos = enemy.pos.clone();
    spawnPos.y -= 0.7;
    const dir = _v2.copy(targetPos).sub(spawnPos).normalize();
    root.position.copy(spawnPos);
    root.quaternion.setFromUnitVectors(_minusZ, dir);
    this.scene.add(root);

    this.activeMissiles.push({
      mesh: root,
      flame,
      pos: spawnPos,
      vel: dir.clone().multiplyScalar(92),
      targetId: null,
      locked: true,
      byPlayer: false,
      fromEnemy: true,
      enemyTargetKind: targetKind,
      targetAllyId,
      life: 6.0,
      speed: 96,
    });
  }

  private fireEnemyBurst(
    enemy: ActiveEnemy,
    aimAtAircraft: boolean,
    targetPos: THREE.Vector3 = this.playerPos,
    targetVelX = 0,
    targetVelZ = 0,
  ): void {
    const offsets = enemy.kind === 'bomber' ? [-1.6, 0, 1.6] : [-0.95, 0.95];
    // Per-burst tracking error so maneuvering aircraft regularly cause enemy bursts to miss
    const burstError = enemy.kind === 'stealth' ? 0.042 : 0.064;
    const errX = (Math.random() - 0.5) * burstError;
    const errY = (Math.random() - 0.5) * burstError * 0.7;
    const errZ = (Math.random() - 0.5) * burstError;
    const leadFactor = 0.25 + Math.random() * 0.35;

    for (const sx of offsets) {
      const mesh = new THREE.Mesh(this.enemyBulletGeo, this.enemyBulletMat);
      mesh.position.copy(enemy.pos);
      mesh.position.x += sx;

      if (aimAtAircraft) {
        const dist = enemy.pos.distanceTo(targetPos);
        const travelT = dist / 195;
        _forward.set(targetVelX, 0, targetVelZ);
        _v2
          .copy(targetPos)
          .addScaledVector(_forward, travelT * leadFactor)
          .sub(mesh.position)
          .normalize();
        const spread = enemy.kind === 'stealth' ? 0.064 : 0.088;
        _v2.x += errX + (Math.random() - 0.5) * spread;
        _v2.y += errY + (Math.random() - 0.5) * spread * 0.7;
        _v2.z += errZ + (Math.random() - 0.5) * spread;
        _v2.normalize();
      } else {
        _v2.set(
          (Math.random() - 0.5) * 38,
          PLATEAU_Y + 6,
          (Math.random() - 0.5) * 44,
        )
          .sub(mesh.position)
          .normalize();
      }

      mesh.quaternion.setFromUnitVectors(_minusZ, _v2);
      this.scene.add(mesh);

      this.bulletPool.push({
        mesh,
        pos: mesh.position.clone(),
        vel: _v2.clone().multiplyScalar(195),
        life: 1.65,
        fromEnemy: true,
        byPlayer: false,
        damage: enemy.kind === 'stealth' ? 10 : enemy.kind === 'bomber' ? 8 : 6,
      });
    }
  }

  private updateProjectiles(dt: number): void {
    // Bullets (swept segment checks prevent tunneling while tighter radii allow genuine misses)
    for (let i = this.bulletPool.length - 1; i >= 0; i--) {
      const b = this.bulletPool[i];
      b.life -= dt;
      _prevPos.copy(b.pos);
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);

      let remove = b.life <= 0 || b.pos.y < groundHeightAt(b.pos.x, b.pos.z);

      if (!remove && !b.visualOnly && !b.fromEnemy) {
        for (const e of this.enemies) {
          if (distToSegmentSq(e.pos, _prevPos, b.pos) <= e.rig.hitRadius * e.rig.hitRadius) {
            this.damageEnemy(e, b.damage, b.byPlayer);
            this.spawnSmokeTrail(b.pos, b.byPlayer ? 0xfbbf24 : 0x38bdf8, 1.3);
            remove = true;
            break;
          }
        }
      } else if (!remove && !b.visualOnly && b.fromEnemy) {
        // Check hit on player, wingmen, or base
        if (distToSegmentSq(this.playerPos, _prevPos, b.pos) < 3.1 * 3.1) {
          this.damagePlayer(b.damage);
          this.spawnSmokeTrail(b.pos, 0xef4444, 1.8);
          remove = true;
        } else {
          for (const ally of this.allies) {
            if (
              ally.state !== 'down' &&
              distToSegmentSq(ally.pos, _prevPos, b.pos) < 3.1 * 3.1
            ) {
              this.damageAlly(ally, b.damage);
              this.spawnSmokeTrail(b.pos, 0xef4444, 1.6);
              remove = true;
              break;
            }
          }
          if (
            !remove &&
            Math.hypot(b.pos.x, b.pos.z) < 55 &&
            b.pos.y <= PLATEAU_Y + 11
          ) {
            this.damageBase(b.damage);
            this.spawnSmokeTrail(b.pos, 0xf97316, 2.0);
            remove = true;
          }
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.bulletPool.splice(i, 1);
      }
    }

    // Countermeasure Flares simulation (hot burning decoy pellets + smoke trails)
    for (let i = this.activeFlares.length - 1; i >= 0; i--) {
      const f = this.activeFlares[i];
      f.life -= dt;
      f.vel.multiplyScalar(Math.max(0.2, 1 - 1.35 * dt));
      f.vel.y -= 15 * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.mesh.position.copy(f.pos);
      const pulse = 0.85 + Math.sin(this.elapsed * 42 + i) * 0.25;
      f.mesh.scale.setScalar(pulse * Math.min(1, f.life * 1.4));

      f.smokeTimer -= dt;
      if (f.smokeTimer <= 0) {
        f.smokeTimer = 0.085;
        this.spawnSmokeTrail(f.pos, f.life > 1.8 ? 0xfdba74 : 0xe2e8f0, 1.25);
      }

      const groundY = Math.max(0.25, groundHeightAt(f.pos.x, f.pos.z));
      if (f.life <= 0 || f.pos.y <= groundY) {
        this.scene.remove(f.mesh);
        this.activeFlares.splice(i, 1);
      }
    }

    // Homing Missiles: locked missiles relentlessly chase their assigned target until crashing into something
    for (let i = this.activeMissiles.length - 1; i >= 0; i--) {
      const m = this.activeMissiles[i];
      m.life -= dt;

      let hasLiveTarget = false;
      if (!m.fromEnemy && m.locked) {
        const target =
          m.targetId !== null
            ? this.enemies.find((e) => e.id === m.targetId)
            : undefined;
        if (target) {
          hasLiveTarget = true;
          _v1.copy(target.pos).sub(m.pos).normalize();
          _v2.copy(m.vel).normalize();
          _v2.lerp(_v1, Math.min(1, 4.4 * dt)).normalize();
          m.vel.copy(_v2).multiplyScalar(m.speed);
        }
      } else if (m.fromEnemy && m.locked) {
        let targetPos: THREE.Vector3 | null = null;
        if (m.enemyTargetKind === 'player') {
          // Check if an active flare decoys this incoming missile away from the player
          if (!m.decoyFlare && this.activeFlares.length > 0) {
            let bestFlare: ActiveFlare | null = null;
            let bestDist = Infinity;
            for (const f of this.activeFlares) {
              if (f.life <= 0.25) continue;
              const distMissile = m.pos.distanceTo(f.pos);
              const distPlayer = this.playerPos.distanceTo(f.pos);
              if (
                (distMissile < 135 || (distPlayer < 95 && m.pos.distanceTo(this.playerPos) < 190)) &&
                distMissile < bestDist
              ) {
                bestDist = distMissile;
                bestFlare = f;
              }
            }
            if (bestFlare) {
              m.decoyFlare = bestFlare;
            }
          }

          if (m.decoyFlare) {
            if (m.decoyFlare.life > 0) {
              targetPos = m.decoyFlare.pos;
            } else {
              m.decoyFlare = null;
            }
          } else {
            targetPos = this.playerPos;
          }
        } else if (m.enemyTargetKind === 'ally' && m.targetAllyId != null) {
          const ally = this.allies.find(
            (a) => a.id === m.targetAllyId && a.state !== 'down',
          );
          if (ally) targetPos = ally.pos;
        } else {
          _v3.set(0, PLATEAU_Y + 5, 0);
          targetPos = _v3;
        }

        if (targetPos) {
          hasLiveTarget = true;
          _v1.copy(targetPos).sub(m.pos).normalize();
          _v2.copy(m.vel).normalize();
          const turnGain = m.decoyFlare ? 4.2 : 2.35;
          _v2.lerp(_v1, Math.min(1, turnGain * dt)).normalize();
          m.vel.copy(_v2).multiplyScalar(m.speed);
        }
      }

      _prevPos.copy(m.pos);
      m.pos.addScaledVector(m.vel, dt);
      m.mesh.position.copy(m.pos);
      _v3.copy(m.vel).normalize();
      m.mesh.quaternion.setFromUnitVectors(_minusZ, _v3);

      // Smoke trail puff (orange-red for hostile missiles, white for friendly)
      if (Math.random() < 0.72) {
        this.spawnSmokeTrail(
          m.pos,
          m.fromEnemy ? 0xf97316 : 0xe2e8f0,
          m.fromEnemy ? 1.65 : 1.4,
        );
      }

      let crashed = false;
      if (!m.fromEnemy) {
        for (const e of this.enemies) {
          const hitR = e.rig.hitRadius + 1.4;
          if (distToSegmentSq(e.pos, _prevPos, m.pos) <= hitR * hitR) {
            this.damageEnemy(e, 130, m.byPlayer);
            this.spawnExplosion(m.pos, 1.6);
            this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.3);
            for (let k = 0; k < 8; k++) {
              const sparkDir = new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18);
              this.spawnSmokeTrail(m.pos.clone().addScaledVector(sparkDir, 0.25), Math.random() > 0.5 ? 0xfbbf24 : 0xef4444, 1.8);
            }
            crashed = true;
            break;
          }
        }
      } else {
        if (m.decoyFlare && distToSegmentSq(m.decoyFlare.pos, _prevPos, m.pos) <= 4.4 * 4.4) {
          this.spawnExplosion(m.pos, 1.1);
          crashed = true;
        } else if (distToSegmentSq(this.playerPos, _prevPos, m.pos) <= 3.4 * 3.4) {
          this.damagePlayer(55);
          this.spawnExplosion(m.pos, 1.5);
          this.hitFlashTimer = 0.35;
          this.playerDamagedTimer = 0.4;
          this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.65);
          for (let k = 0; k < 8; k++) {
            this.spawnSmokeTrail(this.playerPos.clone().add(new THREE.Vector3((Math.random()-0.5)*4, (Math.random()-0.5)*4, (Math.random()-0.5)*4)), 0xef4444, 2.0);
          }
          crashed = true;
        } else {
          for (const ally of this.allies) {
            if (ally.state !== 'down' && distToSegmentSq(ally.pos, _prevPos, m.pos) <= 3.4 * 3.4) {
              this.damageAlly(ally, 55);
              this.spawnExplosion(m.pos, 1.4);
              for (let k = 0; k < 6; k++) {
                this.spawnSmokeTrail(ally.pos.clone().add(new THREE.Vector3((Math.random()-0.5)*3, (Math.random()-0.5)*3, (Math.random()-0.5)*3)), 0xfbbf24, 1.6);
              }
              crashed = true;
              break;
            }
          }
          if (
            !crashed &&
            Math.hypot(m.pos.x, m.pos.z) < 55 &&
            m.pos.y <= PLATEAU_Y + 12
          ) {
            this.damageBase(40);
            this.spawnExplosion(m.pos, 1.1);
            crashed = true;
          }
        }
      }

      // Check crashes into trees & boulders
      if (!crashed) {
        for (const obs of this.obstacles) {
          if (obs.broken) continue;
          if (m.pos.y < obs.minY || m.pos.y > obs.maxY + 0.8) continue;
          const dx = m.pos.x - obs.x;
          const dz = m.pos.z - obs.z;
          const hitR = obs.radius + 1.1;
          if (dx * dx + dz * dz <= hitR * hitR) {
            this.breakObstacle(obs, m.pos.y, false);
            this.spawnExplosion(m.pos, 1.05);
            crashed = true;
            break;
          }
        }
      }

      // Check crashes into island terrain, mountains, or ocean surface
      const surfaceY = Math.max(0.25, groundHeightAt(m.pos.x, m.pos.z));
      if (!crashed && m.pos.y <= surfaceY) {
        this.spawnExplosion(m.pos, 1.0);
        crashed = true;
      }

      // Unguided or orphaned missiles clean up if they fly off the edge of the world
      const outOfWorld =
        (!m.locked && m.life <= 0) ||
        (!hasLiveTarget && m.life < -14) ||
        Math.hypot(m.pos.x, m.pos.z) > 2200 ||
        m.pos.y > 700;

      if (crashed || outOfWorld) {
        this.scene.remove(m.mesh);
        this.activeMissiles.splice(i, 1);
      }
    }

    // Dropped Bomber Ordnance
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const bomb = this.bombs[i];
      bomb.vel.y -= 28 * dt;
      bomb.pos.addScaledVector(bomb.vel, dt);
      bomb.mesh.position.copy(bomb.pos);
      if (bomb.vel.lengthSq() > 0.01) {
        _v3.copy(bomb.vel).normalize();
        bomb.mesh.quaternion.setFromUnitVectors(_minusZ, _v3);
      }

      const groundY = groundHeightAt(bomb.pos.x, bomb.pos.z);
      if (bomb.pos.y <= groundY + 0.5) {
        this.spawnExplosion(bomb.pos, 1.4);
        if (Math.hypot(bomb.pos.x, bomb.pos.z) < 78) {
          this.damageBase(bomb.damage);
        }
        this.scene.remove(bomb.mesh);
        this.bombs.splice(i, 1);
      }
    }
  }

  private damagePlayer(dmg: number): void {
    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.playerDamagedTimer = 0.38;
    this.hitFlashTimer = 0.3;
    this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.55);
    this.sound.playBaseHit();
    if (this.playerHp <= 0 && this.phase === 'playing') {
      this.spawnExplosion(this.playerPos, 1.8);
      this.defeatReason = 'player';
      this.phase = 'gameover';
      this.emitHud();
    }
  }

  private damageBase(dmg: number): void {
    if (this.mode !== 'normal') return;
    this.baseHp = Math.max(0, this.baseHp - dmg);
    this.sound.playBaseHit();
    if (this.baseHp <= 0 && this.phase === 'playing') {
      this.defeatReason = 'base';
      this.phase = 'gameover';
      this.emitHud();
    }
  }

  private checkObstacleCollisions(): void {
    const jetRadius = 3.5;
    for (const obs of this.obstacles) {
      if (obs.broken) continue;
      if (this.playerPos.y + 1.5 < obs.minY || this.playerPos.y - 1.5 > obs.maxY) {
        continue;
      }
      const dx = this.playerPos.x - obs.x;
      const dz = this.playerPos.z - obs.z;
      const hitDist = obs.radius + jetRadius;
      if (dx * dx + dz * dz <= hitDist * hitDist) {
        this.breakObstacle(obs);
      }
    }
  }

  private breakObstacle(
    obs: DestructibleObstacle,
    impactYOverride?: number,
    fromPlayer = true,
  ): void {
    obs.broken = true;
    for (const m of obs.meshes) {
      m.setMatrixAt(obs.instanceIndex, _zeroMatrix);
      m.instanceMatrix.needsUpdate = true;
    }

    const impactY = THREE.MathUtils.clamp(
      impactYOverride ?? this.playerPos.y,
      obs.minY + 0.8,
      obs.maxY,
    );
    _v1.set(obs.x, impactY, obs.z);

    // Compute horizontal direction of the impact (jet forward or outward from missile)
    let dirX = -Math.sin(this.playerHeading);
    let dirZ = -Math.cos(this.playerHeading);
    if (!fromPlayer) {
      const randAng = Math.random() * Math.PI * 2;
      dirX = Math.cos(randAng);
      dirZ = Math.sin(randAng);
    }
    const impactSpeed = fromPlayer ? this.playerSpeed : 42;
    const fwdX = fromPlayer ? dirX * impactSpeed * 0.45 : dirX * 14;
    const fwdZ = fromPlayer ? dirZ * impactSpeed * 0.45 : dirZ * 14;

    if (obs.kind === 'rock') {
      // Spawn dust burst clouds for shattered boulders
      const puffCount = this.isSoftwareGl ? 3 : 6;
      for (let i = 0; i < puffCount; i++) {
        _v2.set(
          obs.x + (Math.random() - 0.5) * 3.5,
          impactY + (Math.random() - 0.3) * 2.8,
          obs.z + (Math.random() - 0.5) * 3.5,
        );
        this.spawnSmokeTrail(_v2, 0x94a3b8, 2.8);
      }

      const chunkCount = this.isSoftwareGl ? 7 : 14;
      for (let i = 0; i < chunkCount; i++) {
        const s = 0.55 + Math.random() * 0.95;
        const baseScale = new THREE.Vector3(
          s * (0.75 + Math.random() * 0.65),
          s * (0.65 + Math.random() * 0.55),
          s * (0.75 + Math.random() * 0.65),
        );
        const mesh = new THREE.Mesh(this.rockDebrisGeo, this.rockDebrisMat);
        mesh.position.set(
          obs.x + (Math.random() - 0.5) * obs.radius * 0.9,
          impactY + (Math.random() - 0.4) * 2.2,
          obs.z + (Math.random() - 0.5) * obs.radius * 0.9,
        );
        mesh.rotation.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI,
        );
        mesh.scale.copy(baseScale);
        this.scene.add(mesh);

        const angle = Math.random() * Math.PI * 2;
        const radialSpeed = 10 + Math.random() * 20;
        this.debris.push({
          mesh,
          vel: new THREE.Vector3(
            fwdX + Math.cos(angle) * radialSpeed,
            8 + Math.random() * 18,
            fwdZ + Math.sin(angle) * radialSpeed,
          ),
          angVel: new THREE.Vector3(
            (Math.random() - 0.5) * 11,
            (Math.random() - 0.5) * 11,
            (Math.random() - 0.5) * 11,
          ),
          life: 0,
          maxLife: 1.55 + Math.random() * 0.85,
          baseScale,
          gravity: 38,
          drag: 0.35,
          bounce: 0.25,
          flutterPhase: 0,
          flutterAmp: 0,
          groundOffset: 0.45,
        });
      }

      if (fromPlayer) {
        this.sound.playExplosion(0.8);
        this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.68);
        if (this.mode !== 'multiplayer') {
          const dmg = 95;
          this.killFeed = `Crashed into Boulder — Rock Shattered (-${dmg} HP)`;
          this.killFeedTimer = 1.9;
          this.damagePlayer(dmg);
        }
      }
      return;
    }

    // === REALISTIC TREE BREAKING (Persistent Stump + Toppling Trunk + Splinters & Leaves) ===
    const species = obs.species === 'broadleaf' || obs.species === 'palm' ? obs.species : 'pine';
    const sp = this.treeAssets[species];

    // Decompose original tree instance matrix so stump & toppling trunk match exact placement
    const basePos = new THREE.Vector3();
    const baseQuat = new THREE.Quaternion();
    const baseScale = new THREE.Vector3();
    obs.origMatrix.decompose(basePos, baseQuat, baseScale);

    // Match individual tree crown tint (from instanceColor)
    const crownTint = new THREE.Color(sp.crownBaseHex);
    const instColor = new THREE.Color();
    const crownMesh = obs.meshes[1];
    if (crownMesh && crownMesh.instanceColor) {
      crownMesh.getColorAt(obs.instanceIndex, instColor);
      crownTint.multiply(instColor);
    }

    // 1. Leave behind a rooted jagged splintered stump
    const stumpGroup = new THREE.Group();
    stumpGroup.position.copy(basePos);
    stumpGroup.quaternion.copy(baseQuat);
    stumpGroup.scale.copy(baseScale);
    const stumpBark = new THREE.Mesh(sp.stumpTrunk, sp.trunkMat);
    const stumpCore = new THREE.Mesh(sp.stumpSplinters, this.treeAssets.heartwoodMat);
    stumpGroup.add(stumpBark, stumpCore);
    this.scene.add(stumpGroup);
    this.treeStumps.push(stumpGroup);
    if (this.treeStumps.length > 75) {
      const oldest = this.treeStumps.shift()!;
      this.scene.remove(oldest);
    }

    // 2. Spawn the snapped upper trunk + canopy hinging & toppling in the impact direction
    const snapLocal = new THREE.Vector3(sp.snapX, sp.snapY, sp.snapZ)
      .multiply(baseScale)
      .applyQuaternion(baseQuat)
      .add(basePos);

    const upperGroup = new THREE.Group();
    upperGroup.position.copy(snapLocal);
    upperGroup.quaternion.copy(baseQuat);
    upperGroup.scale.copy(baseScale);
    const upperBark = new THREE.Mesh(sp.upperTrunk, sp.trunkMat);
    const upperCore = new THREE.Mesh(sp.upperSplinters, this.treeAssets.heartwoodMat);
    const clonedCrownMat = sp.crownMat.clone();
    clonedCrownMat.color.copy(crownTint);
    const upperCrown = new THREE.Mesh(sp.upperCrown, clonedCrownMat);
    upperCrown.castShadow = !this.isSoftwareGl;
    upperGroup.add(upperBark, upperCore, upperCrown);
    this.scene.add(upperGroup);

    // Rotation axis perpendicular to impact direction (world Y x impactDir tilts trunk forward)
    const fallAxis = new THREE.Vector3(dirZ, 0, -dirX).normalize();
    if (fallAxis.lengthSq() < 0.001) fallAxis.set(1, 0, 0);

    // Gentle forward/side kick so the trunk snaps slightly off the stump as it falls
    const kickSpeed = fromPlayer
      ? THREE.MathUtils.clamp(impactSpeed * 0.16, 4.5, 11.5)
      : 6.5;

    this.fallingTrees.push({
      group: upperGroup,
      axis: fallAxis,
      angle: 0.05,
      angVel: fromPlayer ? 1.55 + Math.min(1.8, impactSpeed * 0.022) : 1.35,
      vel: new THREE.Vector3(dirX * kickSpeed, 3.2 + Math.random() * 2.4, dirZ * kickSpeed),
      groundHit: false,
      bounceCount: 0,
      restTime: 0,
      age: 0,
      tipHeight: sp.tipHeight * baseScale.y,
      species,
      baseScale: baseScale.clone(),
      baseQuat: baseQuat.clone(),
      pivotQuat: new THREE.Quaternion(),
      crownMat: clonedCrownMat,
      settleAngle: Math.PI * 0.5 + (Math.random() - 0.5) * 0.08,
    });
    if (this.fallingTrees.length > 36) {
      const oldest = this.fallingTrees.shift()!;
      this.scene.remove(oldest.group);
      oldest.crownMat?.dispose();
    }

    // 3. Sawdust, wood-chip haze & crushed leaf mist burst right at the snap plane
    const puffCount = this.isSoftwareGl ? 4 : 8;
    for (let i = 0; i < puffCount; i++) {
      const isSawdust = i < Math.ceil(puffCount * 0.5);
      _v2.set(
        snapLocal.x + (Math.random() - 0.5) * 2.4 + dirX * (i * 0.35),
        snapLocal.y + (Math.random() - 0.25) * (isSawdust ? 1.6 : 4.2),
        snapLocal.z + (Math.random() - 0.5) * 2.4 + dirZ * (i * 0.35),
      );
      this.spawnSmokeTrail(
        _v2,
        isSawdust ? 0xd2b48c : crownTint.getHex(),
        isSawdust ? 2.1 : 2.9,
      );
    }

    // 4. Species-accurate debris: pale heartwood splinters, bark strips, branches & fluttering foliage/fronds
    const sprigMat = species === 'pine' ? this.pineSprigMat : this.broadSprigMat;
    const splinterCount = this.isSoftwareGl ? 4 : 8;
    const barkCount = this.isSoftwareGl ? 3 : 6;
    const branchCount = this.isSoftwareGl ? 2 : 4;
    const leafCount = this.isSoftwareGl ? 7 : 15;

    const addDebris = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: THREE.Vector3,
      scale: THREE.Vector3,
      vel: THREE.Vector3,
      angVel: THREE.Vector3,
      gravity: number,
      drag: number,
      bounce: number,
      maxLife: number,
      flutterAmp: number,
      groundOffset: number,
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
      );
      mesh.scale.copy(scale);
      this.scene.add(mesh);
      this.debris.push({
        mesh,
        vel,
        angVel,
        life: 0,
        maxLife,
        baseScale: scale,
        gravity,
        drag,
        bounce,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterAmp,
        groundOffset,
      });
    };

    // Pale fresh heartwood splinters blasting from the snapped trunk
    for (let i = 0; i < splinterCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 19;
      const s = 0.65 + Math.random() * 0.9;
      addDebris(
        this.treeAssets.splinterGeo,
        this.treeAssets.heartwoodMat,
        new THREE.Vector3(
          snapLocal.x + (Math.random() - 0.5) * 1.1,
          snapLocal.y + (Math.random() - 0.3) * 1.6,
          snapLocal.z + (Math.random() - 0.5) * 1.1,
        ),
        new THREE.Vector3(s, s * (0.8 + Math.random() * 0.9), s),
        new THREE.Vector3(
          fwdX * 0.85 + Math.cos(ang) * spd,
          7 + Math.random() * 16,
          fwdZ * 0.85 + Math.sin(ang) * spd,
        ),
        new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 16,
        ),
        36,
        0.55,
        0.2,
        2.1 + Math.random() * 1.2,
        0,
        0.22,
      );
    }

    // Furrowed outer bark strips peeling outward from the break
    for (let i = 0; i < barkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 15;
      const s = 0.7 + Math.random() * 0.7;
      addDebris(
        this.treeAssets.barkShardGeo,
        sp.trunkMat,
        new THREE.Vector3(
          snapLocal.x + Math.cos(ang) * 0.55,
          snapLocal.y + (Math.random() - 0.3) * 1.5,
          snapLocal.z + Math.sin(ang) * 0.55,
        ),
        new THREE.Vector3(s, s * (0.75 + Math.random() * 0.85), s),
        new THREE.Vector3(
          fwdX * 0.7 + Math.cos(ang) * spd,
          5 + Math.random() * 12,
          fwdZ * 0.7 + Math.sin(ang) * spd,
        ),
        new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
        ),
        33,
        0.95,
        0.16,
        2.3 + Math.random() * 1.1,
        1.5,
        0.2,
      );
    }

    // Torn woody branches / twigs whipping off the canopy
    for (let i = 0; i < branchCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 7 + Math.random() * 16;
      const s = 0.75 + Math.random() * 0.75;
      addDebris(
        this.treeAssets.branchGeo,
        sp.trunkMat,
        new THREE.Vector3(
          snapLocal.x + (Math.random() - 0.5) * 2.2,
          impactY + (Math.random() - 0.1) * 2.8,
          snapLocal.z + (Math.random() - 0.5) * 2.2,
        ),
        new THREE.Vector3(s, s * (0.85 + Math.random() * 0.65), s),
        new THREE.Vector3(
          fwdX * 0.65 + Math.cos(ang) * spd,
          6 + Math.random() * 13,
          fwdZ * 0.65 + Math.sin(ang) * spd,
        ),
        new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        31,
        0.75,
        0.22,
        2.5 + Math.random() * 1.0,
        0,
        0.24,
      );
    }

    // Fluttering leaf sprigs (pine/broadleaf) or full feathered torn palm fronds (palm)
    for (let i = 0; i < leafCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 5 + Math.random() * 18;
      const isPalm = species === 'palm' && i < 6;
      const geo = isPalm ? this.treeAssets.frondBladeGeo : this.treeAssets.leafSprigGeo;
      const mat = isPalm ? this.treeAssets.palmFrondMat : sprigMat;
      const s = isPalm ? 0.8 + Math.random() * 0.45 : 0.7 + Math.random() * 0.95;
      addDebris(
        geo,
        mat,
        new THREE.Vector3(
          snapLocal.x + (Math.random() - 0.5) * obs.radius * 1.4,
          Math.max(impactY, snapLocal.y + 1.2) + Math.random() * 3.8,
          snapLocal.z + (Math.random() - 0.5) * obs.radius * 1.4,
        ),
        new THREE.Vector3(s, s, s),
        new THREE.Vector3(
          fwdX * 0.55 + Math.cos(ang) * spd,
          3.5 + Math.random() * 11,
          fwdZ * 0.55 + Math.sin(ang) * spd,
        ),
        new THREE.Vector3(
          (Math.random() - 0.5) * 6.5,
          (Math.random() - 0.5) * 8.5,
          (Math.random() - 0.5) * 6.5,
        ),
        isPalm ? 12.5 : 8.2,
        isPalm ? 2.1 : 2.8,
        0.05,
        3.2 + Math.random() * 1.8,
        isPalm ? 4.5 : 6.5,
        0.18,
      );
    }

    if (fromPlayer) {
      const speedRatio = THREE.MathUtils.clamp(this.playerSpeed / this.activeTopSpeed, 0.25, 1);
      this.sound.playTreeBreak(species, speedRatio);
      this.cameraShakeAmp = Math.max(this.cameraShakeAmp, 0.48);
      // Slight realistic speed scrub when punching through timber (never reversing)
      this.playerSpeed = Math.max(12, this.playerSpeed * 0.88);

      if (this.mode !== 'multiplayer') {
        const dmg = species === 'broadleaf' ? 54 : species === 'pine' ? 48 : 38;
        const speciesName =
          species === 'palm' ? 'Palm Tree' : species === 'broadleaf' ? 'Oak Tree' : 'Pine Tree';
        this.killFeed = `Snapped ${speciesName} — Timber Down (-${dmg} HP)`;
        this.killFeedTimer = 1.9;
        this.damagePlayer(dmg);
      }
    } else {
      this.sound.playTreeBreak(species, 0.7);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.sprite.visible = false;
        this.freeSprites.push(p.sprite);
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
        continue;
      }
      p.sprite.position.addScaledVector(p.vel, dt);
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, t));
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.85;
    }

    // Update toppling snapped trees (hinge, accelerate under gravity, slam ground, settle & fade)
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const ft = this.fallingTrees[i];
      ft.age += dt;

      if (!ft.groundHit) {
        // Gravity torque accelerates tilt as trunk moves past vertical
        ft.angVel += Math.sin(Math.min(Math.PI * 0.5, ft.angle + 0.14)) * 5.2 * dt;
        ft.angle += ft.angVel * dt;

        // Slight ballistic arc as the trunk kicks off the stump
        ft.vel.y -= 26 * dt;
        ft.group.position.addScaledVector(ft.vel, dt);
        const dampXZ = Math.max(0.2, 1 - 1.4 * dt);
        ft.vel.x *= dampXZ;
        ft.vel.z *= dampXZ;

        const groundAtBase = groundHeightAt(ft.group.position.x, ft.group.position.z);
        if (ft.group.position.y < groundAtBase + 0.35) {
          ft.group.position.y = groundAtBase + 0.35;
          ft.vel.y = 0;
          ft.vel.x *= 0.3;
          ft.vel.z *= 0.3;
        }

        // Check if canopy/top has slammed into the hillside (axis x +Y = (-axis.z, 0, +axis.x))
        const tipOffsetY = Math.cos(ft.angle) * ft.tipHeight;
        const tipHoriz = Math.sin(ft.angle) * ft.tipHeight;
        const tipDirX = -ft.axis.z;
        const tipDirZ = ft.axis.x;
        const tipGround = groundHeightAt(
          ft.group.position.x + tipDirX * tipHoriz * 0.75,
          ft.group.position.z + tipDirZ * tipHoriz * 0.75,
        );
        const tipWorldY = ft.group.position.y + tipOffsetY;

        if (ft.angle >= ft.settleAngle || tipWorldY <= tipGround + 0.8) {
          ft.groundHit = true;
          ft.settleAngle = Math.min(ft.angle, ft.settleAngle);
          ft.angVel = -Math.abs(ft.angVel) * 0.24;
          ft.vel.set(0, 0, 0);

          // Kick up impact dust & leaf cloud right where the crown slams the ground
          const hitX = ft.group.position.x + tipDirX * tipHoriz * 0.65;
          const hitZ = ft.group.position.z + tipDirZ * tipHoriz * 0.65;
          const hitY = Math.max(groundHeightAt(hitX, hitZ) + 0.8, tipWorldY);
          const dustCol = ft.species === 'palm' ? 0x86ab58 : 0x6b7f4f;
          const burst = this.isSoftwareGl ? 2 : 4;
          for (let k = 0; k < burst; k++) {
            _v2.set(
              hitX + (Math.random() - 0.5) * 4.2,
              hitY + Math.random() * 1.4,
              hitZ + (Math.random() - 0.5) * 4.2,
            );
            this.spawnSmokeTrail(_v2, k === 0 ? 0x9c8b70 : dustCol, 2.5);
          }
        }
      } else {
        // Short damped bounce on impact, then lie still on the terrain
        if (ft.bounceCount < 2) {
          ft.angle += ft.angVel * dt;
          ft.angVel += (ft.settleAngle - ft.angle) * 28 * dt;
          ft.angVel *= Math.max(0.2, 1 - 6.5 * dt);
          if (Math.abs(ft.angle - ft.settleAngle) < 0.015 && Math.abs(ft.angVel) < 0.2) {
            ft.angle = ft.settleAngle;
            ft.angVel = 0;
            ft.bounceCount = 2;
          }
        } else {
          ft.restTime += dt;
        }
      }

      ft.pivotQuat.setFromAxisAngle(ft.axis, ft.angle);
      ft.group.quaternion.copy(ft.pivotQuat).multiply(ft.baseQuat);

      // Keep resting timber visible for ~8 seconds, then gently settle into terrain & remove
      if (ft.restTime > 8.0) {
        const fadeT = (ft.restTime - 8.0) / 2.2;
        if (fadeT >= 1) {
          this.scene.remove(ft.group);
          ft.crownMat?.dispose();
          this.fallingTrees.splice(i, 1);
          continue;
        }
        ft.group.position.y -= dt * 1.8;
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
        continue;
      }
      d.vel.y -= d.gravity * dt;
      const damp = Math.max(0.1, 1 - d.drag * dt);
      d.vel.x *= damp;
      d.vel.z *= damp;
      if (d.flutterAmp > 0) {
        // Gentle aerodynamic side-to-side flutter for falling leaves & fronds
        const sway = Math.sin(d.life * 5.8 + d.flutterPhase) * d.flutterAmp * dt;
        d.vel.x += sway * Math.cos(d.flutterPhase);
        d.vel.z += sway * Math.sin(d.flutterPhase);
      }
      d.mesh.position.addScaledVector(d.vel, dt);
      const gy = groundHeightAt(d.mesh.position.x, d.mesh.position.z);
      if (d.mesh.position.y < gy + d.groundOffset) {
        d.mesh.position.y = gy + d.groundOffset;
        if (d.vel.y < 0) {
          d.vel.y = -d.vel.y * d.bounce;
          d.vel.x *= 0.58;
          d.vel.z *= 0.58;
          d.angVel.multiplyScalar(0.55);
          if (Math.abs(d.vel.y) < 1.2) {
            d.vel.y = 0;
            d.angVel.multiplyScalar(0.2);
          }
        }
      }
      d.mesh.rotation.x += d.angVel.x * dt;
      d.mesh.rotation.y += d.angVel.y * dt;
      d.mesh.rotation.z += d.angVel.z * dt;
      if (t > 0.72) {
        const shrink = Math.max(0.01, 1 - (t - 0.72) / 0.28);
        d.mesh.scale.copy(d.baseScale).multiplyScalar(shrink);
      }
    }
  }

  private evaluateAimAndIndicators(): {
    lockedTarget: TargetIndicator | null;
    indicators: TargetIndicator[];
    radarBlips: RadarBlip[];
  } {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const cx = width * 0.5;
    const cy = height * 0.5;
    // Matches the visual Aim Circle radius in TacticalHud
    const aimRadiusPx = Math.max(46, Math.min(72, height * 0.068));

    let bestDistPx = aimRadiusPx;
    let bestTarget: TargetIndicator | null = null;
    const indicators: TargetIndicator[] = [];
    const radarBlips: RadarBlip[] = [];

    const targets: Array<{
      id: number;
      remoteId?: string;
      kind: EnemyKind;
      label: string;
      hp: number;
      maxHp: number;
      pos: THREE.Vector3;
    }> =
      this.mode === 'multiplayer'
        ? Array.from(this.remotePlayers.values())
            .filter((rp) => rp.alive)
            .map((rp) => ({
              id: rp.numericId,
              remoteId: rp.id,
              kind: 'player' as const,
              label: rp.name,
              hp: rp.hp,
              maxHp: rp.maxHp,
              pos: rp.pos,
            }))
        : this.enemies.map((e) => ({
            id: e.id,
            kind: e.kind,
            label: e.label,
            hp: e.hp,
            maxHp: e.maxHp,
            pos: e.pos,
          }));

    for (const e of targets) {
      _proj.copy(e.pos).project(this.camera);
      const inFront = _proj.z < 1;
      const sx = ((_proj.x + 1) * 0.5) * width;
      const sy = (-(_proj.y - 1) * 0.5) * height;
      const distance = Math.round(this.playerPos.distanceTo(e.pos));
      const screenDist = Math.hypot(sx - cx, sy - cy);

      // Compute relative bearing from player nose (-Z in local heading space)
      const dx = e.pos.x - this.playerPos.x;
      const dz = e.pos.z - this.playerPos.z;
      const worldBearing = Math.atan2(-dx, -dz); // matches playerHeading convention
      let relRad = this.playerHeading - worldBearing; // + = right, - = left
      while (relRad > Math.PI) relRad -= Math.PI * 2;
      while (relRad < -Math.PI) relRad += Math.PI * 2;
      const relAngleDeg = Math.round((relRad * 180) / Math.PI);

      let directionLabel = 'Ahead';
      const absDeg = Math.abs(relAngleDeg);
      if (absDeg <= 22) directionLabel = 'Ahead';
      else if (absDeg <= 68)
        directionLabel = relAngleDeg > 0 ? 'Front-Right' : 'Front-Left';
      else if (absDeg <= 112)
        directionLabel = relAngleDeg > 0 ? 'Right' : 'Left';
      else if (absDeg <= 155)
        directionLabel = relAngleDeg > 0 ? 'Back-Right' : 'Back-Left';
      else directionLabel = 'Behind';

      const indicator: TargetIndicator = {
        id: e.id,
        remoteId: e.remoteId,
        kind: e.kind,
        label: e.label,
        hp: e.hp,
        maxHp: e.maxHp,
        distance,
        screenX: sx,
        screenY: sy,
        inFront,
        isLocked: false,
        relAngleDeg,
        directionLabel,
      };

      if (
        !this.keys['KeyK'] &&
        inFront &&
        distance < 540 &&
        screenDist <= bestDistPx
      ) {
        bestDistPx = screenDist;
        bestTarget = indicator;
      }

      indicators.push(indicator);

      // Radar coordinates relative to Island Base (range 600m)
      radarBlips.push({
        id: e.id,
        remoteId: e.remoteId,
        kind: e.kind,
        rx: THREE.MathUtils.clamp(e.pos.x / 600, -1, 1),
        rz: THREE.MathUtils.clamp(e.pos.z / 600, -1, 1),
        distance,
        isLocked: false,
      });
    }

    indicators.sort((a, b) => a.distance - b.distance);

    if (bestTarget) {
      bestTarget.isLocked = true;
      this.lockedTargetId = bestTarget.id;
      this.lockedRemotePlayerId = bestTarget.remoteId ?? null;
      const blip = radarBlips.find((b) => b.id === bestTarget!.id);
      if (blip) blip.isLocked = true;
      if (!this.wasAimLocked) {
        this.sound.playLockOn();
      }
      this.wasAimLocked = true;
    } else {
      this.lockedTargetId = null;
      this.lockedRemotePlayerId = null;
      this.wasAimLocked = false;
    }

    return { lockedTarget: bestTarget, indicators, radarBlips };
  }

  private emitHud(): void {
    const { lockedTarget, indicators, radarBlips } =
      this.evaluateAimAndIndicators();

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    _v1.set(-14, 22.5, 0);
    const rearmDist = Math.round(this.playerPos.distanceTo(_v1));
    _proj.copy(_v1).project(this.camera);
    const needsRingBeacon =
      (this.mode !== 'f16' && this.playerHp < this.maxPlayerHp * 0.65) ||
      this.bullets < 35 ||
      this.missiles === 0 ||
      this.flares < 40;
    const rearmBeacon = needsRingBeacon
      ? {
          x: ((_proj.x + 1) * 0.5) * width,
          y: (-(_proj.y - 1) * 0.5) * height,
          inFront: _proj.z < 1,
          distance: rearmDist,
        }
      : null;

    const headingDeg =
      ((Math.round((-this.playerHeading * 180) / Math.PI) % 360) + 360) % 360;

    const accuracyPct =
      this.shotsFired > 0
        ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100))
        : 0;

    const incomingMissileWarning =
      this.mode === 'multiplayer'
        ? this.mpAlive &&
          Array.from(this.remoteMissiles.values()).some(
            (m) => m.targetId !== null && m.targetId === this.mpSelfId && !m.decoyed,
          )
        : this.activeMissiles.some(
            (m) =>
              m.fromEnemy &&
              m.locked &&
              m.enemyTargetKind === 'player' &&
              !m.decoyFlare,
          );

    const allyIndicators: AllyIndicator[] = this.allies.map((ally) => {
      _proj.copy(ally.pos).project(this.camera);
      return {
        id: ally.id,
        name: ally.name,
        hp: Math.round(ally.hp),
        maxHp: ally.maxHp,
        bullets: ally.bullets,
        maxBullets: ally.maxBullets,
        missiles: ally.missiles,
        maxMissiles: ally.maxMissiles,
        state: ally.state,
        screenX: ((_proj.x + 1) * 0.5) * width,
        screenY: (-(_proj.y - 1) * 0.5) * height,
        inFront: _proj.z < 1 && ally.state !== 'down',
        distance: Math.round(this.playerPos.distanceTo(ally.pos)),
        rx: THREE.MathUtils.clamp(ally.pos.x / 600, -1, 1),
        rz: THREE.MathUtils.clamp(ally.pos.z / 600, -1, 1),
      };
    });

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      aircraftClass: this.aircraftClass,
      environment: this.environment,
      score: this.score,
      highScore: this.highScore,
      wave: this.wave,
      enemiesRemaining:
        this.mode === 'multiplayer' ? indicators.length : this.enemies.length,
      waveBanner: this.waveBanner,
      baseHp: this.baseHp,
      maxBaseHp: this.maxBaseHp,
      playerHp: Math.round(this.playerHp),
      maxPlayerHp: this.maxPlayerHp,
      bullets: this.bullets,
      maxBullets: this.maxBullets,
      missiles: this.missiles,
      maxMissiles: this.maxMissiles,
      missileCooldown: Number(this.missileCooldown.toFixed(2)),
      maxMissileCooldown: this.maxMissileCooldown,
      flares: this.flares,
      maxFlares: this.maxFlares,
      speedKts: Math.round(Math.abs(this.playerSpeed) * 8.4),
      mach: Number(this.playerMach.toFixed(2)),
      supersonic: this.playerMach >= 1.0,
      altitudeM: Math.round(this.playerPos.y * 12),
      headingDeg,
      pitchDeg: Math.round((this.playerPitch * 180) / Math.PI),
      rollDeg: Math.round((this.playerRoll * 180) / Math.PI),
      aimLocked: lockedTarget !== null,
      lockedTarget,
      incomingMissileWarning,
      hitFlash: this.hitFlashTimer > 0,
      killFeed: this.killFeed,
      leaderRadio: this.leaderRadio,
      rearmNotice: this.rearmNotice,
      outOfBoundsWarning: Math.hypot(this.playerPos.x, this.playerPos.z) > 700,
      radarBlips,
      playerRadar: {
        rx: THREE.MathUtils.clamp(this.playerPos.x / 600, -1, 1),
        rz: THREE.MathUtils.clamp(this.playerPos.z / 600, -1, 1),
        headingDeg,
      },
      targetIndicators: indicators,
      allies: allyIndicators,
      rearmBeacon,
      playerDamagedFlash: this.playerDamagedTimer > 0,
      cockpitView: this.cockpitView,
      defeatReason: this.defeatReason,
      kills: this.kills,
      accuracyPct,
      multiplayer:
        this.mode === 'multiplayer'
          ? {
              connected: this.mpConnected,
              reconnecting: this.mpReconnecting,
              roomId: this.mpRoomId,
              selfId: this.mpSelfId,
              callsign: this.mpCallsign,
              playerCount: Math.max(1, this.mpRoster.length),
              alive: this.mpAlive,
              respawnInSec: Number(this.mpRespawnInSec.toFixed(1)),
              deaths: this.mpDeaths,
              pingMs: this.mpPingMs,
              roster: this.mpRoster,
            }
          : null,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Ambient Island Base & Ocean animations
    this.oceanUniforms.uTime.value = this.elapsed;
    if (this.explosionFlashLight.intensity > 0.05) {
      this.explosionFlashLight.intensity = THREE.MathUtils.damp(
        this.explosionFlashLight.intensity,
        0,
        11,
        dt,
      );
    } else {
      this.explosionFlashLight.intensity = 0;
    }

    this.airbaseRig.radarDish.rotation.y += dt * 1.1;
    this.airbaseRig.rearmRings.forEach((ring, i) => {
      ring.rotation.z = this.elapsed * (0.8 + i * 0.25);
    });
    const blinkOn = Math.sin(this.elapsed * 4.5) > -0.25;
    this.airbaseRig.beaconLights.forEach((b, idx) => {
      if (idx >= this.airbaseRig.beaconLights.length - 2) {
        b.visible = blinkOn;
      }
    });
    this.cloudsMesh.rotation.y += dt * 0.004;

    if (this.rainLines?.visible) {
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = this.rainPositions;
      const camX = this.camera.position.x;
      const camY = this.camera.position.y;
      const camZ = this.camera.position.z;
      this.rainLines.position.set(camX, camY, camZ);
      const fallY = 78 * dt;
      const driftX = 11 * dt;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i] -= driftX;
        arr[i + 1] -= fallY;
        arr[i + 3] -= driftX;
        arr[i + 4] -= fallY;
        if (arr[i + 1] < -35) {
          const rx = (Math.random() - 0.5) * 110;
          const ry = 35;
          const rz = (Math.random() - 0.5) * 110;
          arr[i] = rx;
          arr[i + 1] = ry;
          arr[i + 2] = rz;
          arr[i + 3] = rx - 0.35;
          arr[i + 4] = ry - 2.6;
          arr[i + 5] = rz - 0.25;
        }
      }
      posAttr.needsUpdate = true;
    }

    // Continuous procedural jet turbine & afterburner sound
    this.sound.updateEngineSound(
      this.phase === 'playing' && (this.mode !== 'multiplayer' || this.mpAlive),
      Math.abs(this.playerSpeed) / 84,
      Boolean(this.keys['ArrowUp'] || this.joyThrust > 0.25),
    );

    if (this.phase === 'playing' || (this.phase === 'paused' && this.mode === 'multiplayer')) {
      if (this.environment === 'storm') {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 3 + Math.random() * 6;
          this.lightningFlashDuration = 0.22;
          this.sunLight.intensity = 7.5;
          this.sunLight.color.setHex(0xf0fdf4);
          this.skyDomeMat?.color.setHex(0x64748b);
          this.clearThunderTimer();
          this.thunderTimer = window.setTimeout(() => {
            this.thunderTimer = null;
            if (
              !this.disposed &&
              this.environment === 'storm' &&
              (this.phase === 'playing' ||
                (this.phase === 'paused' && this.mode === 'multiplayer'))
            ) {
              this.sound.playThunder();
            }
          }, 250 + Math.random() * 700);
        }
      }

      if (this.lightningFlashDuration > 0) {
        this.lightningFlashDuration -= dt;
        if (this.lightningFlashDuration <= 0) {
          this.restoreSunLightForEnv();
        }
      }

      if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
      if (this.playerDamagedTimer > 0) this.playerDamagedTimer -= dt;
      if (this.waveBannerTimer > 0) {
        this.waveBannerTimer -= dt;
        if (this.waveBannerTimer <= 0) this.waveBanner = null;
      }
      if (this.killFeedTimer > 0) {
        this.killFeedTimer -= dt;
        if (this.killFeedTimer <= 0) this.killFeed = null;
      }
      if (this.leaderRadioTimer > 0) {
        this.leaderRadioTimer -= dt;
        if (this.leaderRadioTimer <= 0) this.leaderRadio = null;
      }
      if (this.rearmNoticeTimer > 0) {
        this.rearmNoticeTimer -= dt;
        if (this.rearmNoticeTimer <= 0) this.rearmNotice = null;
      }

      if (this.mode !== 'multiplayer' && this.waveClearTimer > 0) {
        this.waveClearTimer -= dt;
        if (this.waveClearTimer <= 0) {
          if (this.mode === 'f16') {
            this.wave++;
            this.spawnF16Challenger();
          } else {
            // Auto-rearm gun & missiles and launch next wave
            this.bullets = this.maxBullets;
            this.missiles = this.maxMissiles;
            this.missileCooldown = 0;
            this.syncWingMissiles();
            for (const ally of this.allies) {
              if (ally.state !== 'down') {
                ally.bullets = ally.maxBullets;
                ally.missiles = ally.maxMissiles;
                ally.missileCooldown = 0;
                this.syncAllyWingMissiles(ally);
                ally.state = 'combat';
              }
            }
            this.wave++;
            this.spawnWave(this.wave);
          }
        }
      }

      if (this.phase === 'playing') {
        this.updatePlayer(dt);
      }

      if (this.mode === 'multiplayer') {
        this.updateRemoteEntities(dt);

        if (this.mpConnected && this.phase === 'playing') {
          this.mpStateSendTimer -= dt;
          if (this.mpStateSendTimer <= 0 && this.mpAlive) {
            this.mpStateSendTimer = 0.05; // 20Hz state sync
            this.sendNet({
              type: 'state',
              x: this.playerPos.x,
              y: this.playerPos.y,
              z: this.playerPos.z,
              heading: this.playerHeading,
              pitch: this.playerPitch,
              roll: this.playerRoll,
              speed: this.playerSpeed,
              mach: this.playerMach,
              afterburner: Boolean(this.keys['ArrowUp'] || this.joyThrust > 0.25),
              barrelRollDir: this.barrelRollDir,
            });
          }

          this.mpPingTimer -= dt;
          if (this.mpPingTimer <= 0) {
            this.mpPingTimer = 2.5;
            this.sendNet({ type: 'ping', t: performance.now() });
          }
        }
      } else {
        this.updateAllies(dt);
        this.updateEnemies(dt);
      }

      this.updateProjectiles(dt);
      this.updateParticles(dt);
    } else if (this.phase === 'menu') {
      // Gentle runway flyover loop preview in background
      const t = this.elapsed * 0.45;
      this.playerRig.root.position.set(
        Math.sin(t) * 65,
        28 + Math.sin(t * 2) * 3,
        Math.cos(t) * 85,
      );
      this.playerRig.root.rotation.set(0, t + Math.PI / 2, -0.35, 'YXZ');
      if (this.playerRig.propeller) {
        this.playerRig.propeller.rotation.z += dt * 42;
      }
    }

    this.updateCamera(dt);

    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.phase === 'playing' || (this.phase === 'paused' && this.mode === 'multiplayer')) {
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    this.disconnectMultiplayer();
    this.clearThunderTimer();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.handleResize);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener(
        'webglcontextlost',
        this.handleContextLost,
      );
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.handleContextRestored,
      );
    }

    this.clearDynamicEntities();
    this.freeSprites.forEach((s) => {
      this.scene.remove(s);
      (s.material as THREE.SpriteMaterial).dispose();
    });
    this.freeSprites = [];
    this.playerBulletGeo.dispose();
    this.enemyBulletGeo.dispose();
    this.playerBulletMat.dispose();
    this.allyBulletMat.dispose();
    this.enemyBulletMat.dispose();
    this.flareGeo.dispose();
    this.flareMat.dispose();
    this.bombGeo.dispose();
    this.bombMat.dispose();
    this.rockDebrisGeo.dispose();
    this.rockDebrisMat.dispose();
    this.treeAssets?.dispose();
    this.pineSprigMat?.dispose();
    this.broadSprigMat?.dispose();
    this.glowTexture?.dispose();
    this.envRT?.dispose();
    this.sound.dispose();

    this.scene?.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.InstancedMesh ||
        obj instanceof THREE.Points ||
        obj instanceof THREE.LineSegments
      ) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
