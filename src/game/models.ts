import * as THREE from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';
import { AircraftClass, EnemyKind } from './types';
import { MultiplayerLivery } from './multiplayerTypes';
import {
  createAircraftNormalMap,
  createAircraftSkinTexture,
  createBarkNormalMap,
  createBarkTexture,
  createCloudPuffTexture,
  createConcreteNormalMap,
  createConcreteTexture,
  createCorrugatedSteelNormalMap,
  createCorrugatedSteelTexture,
  createF35NormalMap,
  createF35PcdTexture,
  createF35SkinTexture,
  createFoliageTexture,
  createFuelTankTexture,
  createHeartwoodTexture,
  createLeafSprigTexture,
  createPalmFrondTexture,
  createParticleGlowTexture,
  createRockNormalMap,
  createRockTexture,
  createRunwayTexture,
  createTerrainNormalMap,
  createTerrainTexture,
  createWaterNormalMap,
  createWingVaporTexture,
} from './textures';

function withTangents(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const indexed = geo.index ? geo : mergeVertices(geo);
  if (
    indexed.index &&
    indexed.attributes.position &&
    indexed.attributes.normal &&
    indexed.attributes.uv
  ) {
    indexed.computeTangents();
  }
  return indexed;
}

import { getAircraftSpec } from './aircraftCatalog';

export interface PlayerJetRig {
  root: THREE.Group;
  minigunBarrels: THREE.Group;
  muzzleFlashL: THREE.Mesh;
  muzzleFlashR: THREE.Mesh;
  afterburnerL: THREE.Mesh;
  afterburnerR: THREE.Mesh;
  wingMissiles: THREE.Group[];
  vaporCone: THREE.Group;
  vaporMaterials: THREE.MeshBasicMaterial[];
  canopyGlass: THREE.Mesh;
  pilotGroup: THREE.Group;
  fuselage: THREE.Mesh;
  dorsalSpine: THREE.Mesh;
  exteriorCockpit: THREE.Group;
  cockpitInterior: THREE.Group;
  cockpitStick: THREE.Group;
  cockpitThrottle: THREE.Group;
  cockpitLockLed: THREE.MeshBasicMaterial;
  cockpitMachLed: THREE.MeshBasicMaterial;
  cockpitCautionLed: THREE.MeshBasicMaterial;
  propeller?: THREE.Group;
}

export interface EnemyRig {
  root: THREE.Group;
  propellers: THREE.Object3D[];
  afterburners: THREE.Mesh[];
  hitRadius: number;
}

export interface AirbaseRig {
  root: THREE.Group;
  radarDish: THREE.Group;
  rearmBeaconGroup: THREE.Group;
  rearmRings: THREE.Mesh[];
  beaconLights: THREE.Mesh[];
}

import { PLATEAU_Y, groundHeightAt } from './terrain';
export { PLATEAU_Y, groundHeightAt };

function makeWingGeometry(
  span: number,
  rootChord: number,
  tipChord: number,
  sweepBack: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(span, sweepBack);
  shape.lineTo(span, sweepBack + tipChord);
  shape.lineTo(0, rootChord);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.35,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function makeTailFinGeometry(
  height: number,
  rootChord: number,
  tipChord: number,
  sweep: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(sweep, height);
  shape.lineTo(sweep + tipChord, height);
  shape.lineTo(rootChord, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.3,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function makeMissileMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe2ea,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  });
  const seekerMat = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    roughness: 0.12,
    metalness: 0.55,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.38,
    metalness: 0.35,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.42,
    metalness: 0.78,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105 * scale, 0.105 * scale, 1.58 * scale, 12),
    bodyMat,
  );
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const warheadBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.109 * scale, 0.109 * scale, 0.11 * scale, 12),
    bandMat,
  );
  warheadBand.rotation.x = Math.PI / 2;
  warheadBand.position.z = -0.45 * scale;
  g.add(warheadBand);

  const motorBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108 * scale, 0.108 * scale, 0.08 * scale, 12),
    finMat,
  );
  motorBand.rotation.x = Math.PI / 2;
  motorBand.position.z = 0.22 * scale;
  g.add(motorBand);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.105 * scale, 0.34 * scale, 12),
    bodyMat,
  );
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -0.94 * scale;
  g.add(nose);

  const seekerEye = new THREE.Mesh(
    new THREE.SphereGeometry(0.055 * scale, 10, 8),
    seekerMat,
  );
  seekerEye.position.z = -1.1 * scale;
  g.add(seekerEye);

  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082 * scale, 0.102 * scale, 0.12 * scale, 10),
    finMat,
  );
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = 0.82 * scale;
  g.add(nozzle);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.02 * scale, 0.3 * scale, 0.24 * scale),
      finMat,
    );
    fin.position.z = 0.58 * scale;
    fin.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    g.add(fin);

    const canard = new THREE.Mesh(
      new THREE.BoxGeometry(0.016 * scale, 0.2 * scale, 0.14 * scale),
      finMat,
    );
    canard.position.z = -0.62 * scale;
    canard.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    g.add(canard);
  }
  return g;
}

export function buildMissileProjectile(): {
  root: THREE.Group;
  flame: THREE.Mesh;
} {
  const root = makeMissileMesh(1.28);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 1.35, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 1.65;

  const coreFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.9, 8),
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  coreFlame.position.y = -0.18;
  flame.add(coreFlame);

  root.add(flame);
  return { root, flame };
}

function makeF35ChineStrakeGeometry(): THREE.BufferGeometry {
  // Authentic Lockheed Martin F-35 stealth nose-to-DSI-intake chine blending cleanly into wing leading edge
  const shape = new THREE.Shape();
  shape.moveTo(0, -5.95);
  shape.bezierCurveTo(0.24, -4.85, 0.56, -3.55, 0.88, -2.15);
  shape.lineTo(1.06, -0.75);
  shape.lineTo(1.06, 2.85);
  shape.lineTo(0, 2.85);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return withTangents(geo);
}

function makeF35WingGeometry(): THREE.BufferGeometry {
  // Exact F-35A Lightning II trapezoidal wing: 33.5 deg swept leading edge, -14 deg forward-swept trailing edge, cropped tips
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(3.75, 2.08);
  shape.lineTo(3.75, 3.04);
  shape.lineTo(0, 3.35);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.055,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return withTangents(geo);
}

function makeF35StabilatorGeometry(): THREE.BufferGeometry {
  // F-35A all-moving swept horizontal stabilator with cropped stealth trailing edge
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(2.02, 1.18);
  shape.lineTo(2.02, 1.82);
  shape.lineTo(0, 2.02);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return withTangents(geo);
}

interface JetPalette {
  baseHex: string;
  ramHex: string;
  panelHex: string;
  stripeHex: string;
  tailFlashHex: number;
  canopyHex: number;
  radomeHex: number;
}

const JET_LIVERY_PALETTES: Record<MultiplayerLivery, JetPalette> = {
  player: {
    baseHex: '#495058',
    ramHex: '#717983',
    panelHex: '#3f464e',
    stripeHex: '#38bdf8',
    tailFlashHex: 0x38bdf8,
    canopyHex: 0xa6833c,
    radomeHex: 0x3b4148,
  },
  ally1: {
    baseHex: '#284a6e',
    ramHex: '#7fb3e6',
    panelHex: '#1f3954',
    stripeHex: '#38bdf8',
    tailFlashHex: 0x38bdf8,
    canopyHex: 0x5ea8dc,
    radomeHex: 0x243b55,
  },
  ally2: {
    baseHex: '#234f44',
    ramHex: '#63ad99',
    panelHex: '#1a3b33',
    stripeHex: '#fbbf24',
    tailFlashHex: 0x34d399,
    canopyHex: 0x4db89c,
    radomeHex: 0x1e3832,
  },
  crimson: {
    baseHex: '#701a1a',
    ramHex: '#d97757',
    panelHex: '#4a1212',
    stripeHex: '#f87171',
    tailFlashHex: 0xef4444,
    canopyHex: 0xd97706,
    radomeHex: 0x2b1215,
  },
  gold: {
    baseHex: '#1e222b',
    ramHex: '#d4af37',
    panelHex: '#14171f',
    stripeHex: '#fbbf24',
    tailFlashHex: 0xfacc15,
    canopyHex: 0xeab308,
    radomeHex: 0x262933,
  },
  arctic: {
    baseHex: '#cbd5e1',
    ramHex: '#64748b',
    panelHex: '#94a3b8',
    stripeHex: '#0284c7',
    tailFlashHex: 0x0ea5e9,
    canopyHex: 0x38bdf8,
    radomeHex: 0x475569,
  },
  obsidian: {
    baseHex: '#12161f',
    ramHex: '#374151',
    panelHex: '#090c12',
    stripeHex: '#dc2626',
    tailFlashHex: 0xef4444,
    canopyHex: 0xb91c1c,
    radomeHex: 0x0b0e14,
  },
};

export function buildPlayerJet(
  maxAniso: number,
  isSoftwareGl: boolean,
  livery: MultiplayerLivery = 'player',
  aircraftClass: AircraftClass = 'f35',
): PlayerJetRig {
  const root = new THREE.Group();
  const spec = getAircraftSpec(aircraftClass);
  const style = spec.modelStyle;

  const basePalette = JET_LIVERY_PALETTES[livery] ?? JET_LIVERY_PALETTES.player;
  const palette: JetPalette =
    livery === 'player'
      ? spec.palette
      : {
          ...spec.palette,
          stripeHex: basePalette.stripeHex,
          tailFlashHex: basePalette.tailFlashHex,
          ramHex: basePalette.ramHex,
        };

  const hullTex = createF35SkinTexture(
    palette.baseHex,
    palette.ramHex,
    '#2e343b',
    maxAniso,
    palette.panelHex,
    palette.stripeHex,
  );
  const hullNormal = createF35NormalMap(maxAniso);
  const hullMat = new THREE.MeshPhysicalMaterial({
    map: hullTex,
    normalMap: hullNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.39,
    metalness: 0.52,
    clearcoat: 0.2,
    clearcoatRoughness: 0.36,
  });
  const ramEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.ramHex).getHex(),
    roughness: 0.46,
    metalness: 0.34,
  });
  const radomeMat = new THREE.MeshStandardMaterial({
    color: palette.radomeHex,
    roughness: 0.54,
    metalness: 0.28,
  });
  const darkCompositeMat = new THREE.MeshStandardMaterial({
    color: 0x22272e,
    roughness: 0.5,
    metalness: 0.65,
  });
  const intakeInnerMat = new THREE.MeshStandardMaterial({
    color: 0x06080c,
    roughness: 0.9,
    metalness: 0.15,
  });
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x676f79,
    roughness: 0.28,
    metalness: 0.9,
    anisotropy: 0.8,
  });
  const nozzleDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x252a32,
    roughness: 0.32,
    metalness: 0.92,
    anisotropy: 0.78,
  });
  const tailFlashMat = new THREE.MeshStandardMaterial({
    color: palette.tailFlashHex,
    roughness: 0.36,
    metalness: 0.42,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: palette.canopyHex,
    roughness: 0.055,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.54,
    transmission: isSoftwareGl ? 0 : 0.68,
    transparent: true,
    opacity: isSoftwareGl ? 0.66 : 0.9,
    depthWrite: false,
  });

  // 1. Airframe-Specific Fuselage (-Z is nose, +Z is tail)
  const isFlyingWing = style === 'flying_wing';
  const isBlackbird = style === 'blackbird';
  const isProp = style === 'prop_warbird';
  const isTwinEngine =
    style === 'twin_stealth' ||
    style === 'twin_hornet' ||
    style === 'twin_eagle' ||
    style === 'tomcat' ||
    style === 'a10' ||
    style === 'blackbird' ||
    style === 'flying_wing' ||
    style === 'su57' ||
    style === 'delta_canard_twin' ||
    style === 'j20_stealth';

  const lathePoints = isBlackbird
    ? [
        new THREE.Vector2(0.0, -8.35),
        new THREE.Vector2(0.22, -6.9),
        new THREE.Vector2(0.45, -5.0),
        new THREE.Vector2(0.66, -2.5),
        new THREE.Vector2(0.74, 0.2),
        new THREE.Vector2(0.72, 2.8),
        new THREE.Vector2(0.55, 4.65),
        new THREE.Vector2(0.0, 4.65),
      ]
    : isFlyingWing
      ? [
          new THREE.Vector2(0.0, -4.65),
          new THREE.Vector2(0.48, -3.55),
          new THREE.Vector2(0.92, -1.8),
          new THREE.Vector2(1.06, 0.4),
          new THREE.Vector2(0.86, 2.25),
          new THREE.Vector2(0.0, 3.05),
        ]
      : isProp
        ? [
            new THREE.Vector2(0.0, -5.5),
            new THREE.Vector2(0.42, -5.15),
            new THREE.Vector2(0.56, -3.6),
            new THREE.Vector2(0.6, -1.4),
            new THREE.Vector2(0.52, 1.2),
            new THREE.Vector2(0.36, 3.5),
            new THREE.Vector2(0.24, 4.4),
            new THREE.Vector2(0.0, 4.4),
          ]
        : isTwinEngine
          ? [
              new THREE.Vector2(0.0, -6.45),
              new THREE.Vector2(0.25, -5.3),
              new THREE.Vector2(0.52, -3.95),
              new THREE.Vector2(0.82, -2.25),
              new THREE.Vector2(0.98, -0.35),
              new THREE.Vector2(1.04, 1.55),
              new THREE.Vector2(0.94, 3.25),
              new THREE.Vector2(0.76, 4.2),
              new THREE.Vector2(0.0, 4.2),
            ]
          : [
              new THREE.Vector2(0.0, -6.25),
              new THREE.Vector2(0.26, -5.2),
              new THREE.Vector2(0.52, -3.95),
              new THREE.Vector2(0.76, -2.45),
              new THREE.Vector2(0.88, -0.55),
              new THREE.Vector2(0.92, 1.35),
              new THREE.Vector2(0.82, 3.05),
              new THREE.Vector2(0.62, 4.15),
              new THREE.Vector2(0.0, 4.15),
            ];

  const fuselageGeo = new THREE.LatheGeometry(lathePoints, 28);
  fuselageGeo.rotateX(-Math.PI / 2);
  if (isProp) {
    fuselageGeo.scale(0.84, 0.92, 1.0);
  } else if (isFlyingWing) {
    fuselageGeo.scale(1.65, 0.42, 1.0);
  } else if (isBlackbird) {
    fuselageGeo.scale(0.95, 0.56, 1.0);
  } else if (style === 'single_viper' || style === 'delta_canard_single' || style === 'delta_tailless') {
    fuselageGeo.scale(0.88, 0.62, 1.0);
  } else if (isTwinEngine) {
    fuselageGeo.scale(1.24, 0.54, 1.0);
  } else {
    fuselageGeo.scale(1.18, 0.56, 1.0);
  }
  fuselageGeo.computeTangents();
  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // Chined Stealth Side Strakes for chined jets
  if (!isProp && !isFlyingWing) {
    const chineGeo = makeF35ChineStrakeGeometry();
    const chineScaleX = isBlackbird ? 0.72 : style === 'single_viper' ? 0.68 : 1.0;
    const chineScaleZ = isBlackbird ? 1.24 : 1.0;
    for (const side of [-1, 1]) {
      const chine = new THREE.Mesh(chineGeo, hullMat);
      chine.scale.set(side * chineScaleX, 1, chineScaleZ);
      chine.position.set(side * 0.06, -0.02, isBlackbird ? -0.8 : 0);
      chine.castShadow = true;
      chine.receiveShadow = true;
      root.add(chine);
    }
  }

  // Underside Weapons Bay Doors / Ventral Radiator
  if (isProp) {
    const bellyScoop = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.36, 1.95),
      hullMat,
    );
    bellyScoop.position.set(0, -0.48, -0.35);
    root.add(bellyScoop);
  } else if (!isFlyingWing) {
    const bellyBayTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.04, 3.5),
      ramEdgeMat,
    );
    bellyBayTrim.position.set(0, -0.485, 0.35);
    root.add(bellyBayTrim);

    const bellyBayDoor = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.05, 3.38),
      hullMat,
    );
    bellyBayDoor.position.set(0, -0.508, 0.35);
    root.add(bellyBayDoor);
  }

  // 2. Nose Radome / Propeller Spinner + Chin Sensors
  let propeller: THREE.Group | undefined;
  if (isProp) {
    const noseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.48, 0.55, 16),
      tailFlashMat,
    );
    noseRing.rotation.x = Math.PI / 2;
    noseRing.position.set(0, 0.02, -5.32);
    root.add(noseRing);

    const spinner = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.85, 16),
      radomeMat,
    );
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.set(0, 0.02, -5.96);
    root.add(spinner);

    propeller = new THREE.Group();
    propeller.position.set(0, 0.02, -5.85);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.35,
      metalness: 0.6,
    });
    const bladeTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.4,
      metalness: 0.3,
    });
    for (let i = 0; i < 4; i++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (i * Math.PI) / 2;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.55, 0.045),
        bladeMat,
      );
      blade.position.y = 0.85;
      blade.rotation.y = 0.28;
      bladeWrap.add(blade);
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.16, 0.05),
        bladeTipMat,
      );
      tip.position.y = 1.56;
      tip.rotation.y = 0.28;
      bladeWrap.add(tip);
      propeller.add(bladeWrap);
    }
    root.add(propeller);
  } else if (!isFlyingWing) {
    const radomeLen = isBlackbird ? 2.55 : 1.95;
    const radomeZ = isBlackbird ? -8.15 : -6.12;
    const radome = new THREE.Mesh(
      new THREE.ConeGeometry(isBlackbird ? 0.32 : 0.4, radomeLen, 16),
      radomeMat,
    );
    radome.rotation.x = -Math.PI / 2;
    radome.scale.set(isBlackbird ? 1.1 : 1.26, 1.0, 0.7);
    radome.position.set(0, -0.02, radomeZ);
    radome.castShadow = true;
    root.add(radome);

    const radomeCollar = new THREE.Mesh(
      new THREE.TorusGeometry(isBlackbird ? 0.31 : 0.39, 0.028, 8, 20),
      ramEdgeMat,
    );
    radomeCollar.scale.set(isBlackbird ? 1.1 : 1.26, 0.7, 1.0);
    radomeCollar.position.set(0, -0.02, isBlackbird ? -6.9 : -5.18);
    root.add(radomeCollar);

    if (style === 'f35') {
      const eotsHousing = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.42, 6),
        darkCompositeMat,
      );
      eotsHousing.rotation.x = Math.PI / 2;
      eotsHousing.position.set(0, -0.22, -4.75);
      root.add(eotsHousing);

      const eotsSapphire = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.125, 0),
        new THREE.MeshPhysicalMaterial({
          color: 0x3b7a68,
          emissive: 0x0f2e26,
          emissiveIntensity: 0.35,
          roughness: 0.06,
          metalness: 0.2,
          clearcoat: 1.0,
        }),
      );
      eotsSapphire.scale.set(1.0, 0.85, 1.35);
      eotsSapphire.position.set(0, -0.24, -4.95);
      root.add(eotsSapphire);
    }
  }

  // 3. Airframe-Specific Air Intakes (Chin Viper/Typhoon vs Side Cheek vs Box Eagle/Tomcat vs Buried B-2)
  if (style === 'single_viper' || style === 'delta_canard_single') {
    const chinCowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.48, 3.6, 14),
      hullMat,
    );
    chinCowl.rotation.x = Math.PI / 2;
    chinCowl.scale.set(1.22, 0.56, 1.0);
    chinCowl.position.set(0, -0.34, -0.95);
    root.add(chinCowl);

    const chinThroat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.38, 0.35, 12),
      intakeInnerMat,
    );
    chinThroat.rotation.x = Math.PI / 2;
    chinThroat.scale.set(1.22, 0.52, 1.0);
    chinThroat.position.set(0, -0.34, -2.72);
    root.add(chinThroat);
  } else if (isFlyingWing) {
    for (const side of [-1, 1]) {
      const dorsalInlet = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.22, 1.9),
        hullMat,
      );
      dorsalInlet.position.set(side * 1.15, 0.28, -0.5);
      root.add(dorsalInlet);

      const inletVoid = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.14, 0.22),
        intakeInnerMat,
      );
      inletVoid.position.set(side * 1.15, 0.28, -1.42);
      root.add(inletVoid);
    }
  } else if (!isProp && !isBlackbird) {
    const intakeX =
      style === 'twin_eagle' || style === 'tomcat'
        ? 0.92
        : style === 'delta_canard_twin' || style === 'delta_tailless'
          ? 0.72
          : 0.68;
    for (const side of [-1, 1]) {
      const intakeCowl = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.5, 4.95),
        hullMat,
      );
      intakeCowl.position.set(side * intakeX, -0.06, -0.45);
      intakeCowl.castShadow = true;
      intakeCowl.receiveShadow = true;
      root.add(intakeCowl);

      const lipUpper = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.075, 0.42),
        ramEdgeMat,
      );
      lipUpper.position.set(side * intakeX, 0.17, -2.92);
      lipUpper.rotation.y = side * (style === 'twin_eagle' ? 0.05 : 0.28);
      root.add(lipUpper);

      const lipOuter = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.5, 0.48),
        ramEdgeMat,
      );
      lipOuter.position.set(side * (intakeX + 0.26), -0.06, -2.84);
      lipOuter.rotation.x = 0.24;
      root.add(lipOuter);

      const intakeThroat = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.38, 0.35),
        intakeInnerMat,
      );
      intakeThroat.position.set(side * intakeX, -0.06, -2.86);
      root.add(intakeThroat);

      if (style === 'f35' || style === 'j20_stealth') {
        const dsiBump = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 14, 12),
          hullMat,
        );
        dsiBump.scale.set(0.65, 0.86, 2.2);
        dsiBump.position.set(side * (intakeX - 0.19), -0.05, -2.92);
        root.add(dsiBump);
      }
    }
  }

  // 4. Exterior Cockpit Shell + Canopy + Dorsal Spine
  const exteriorCockpit = new THREE.Group();
  root.add(exteriorCockpit);

  const canopyZ = isBlackbird ? -4.15 : isFlyingWing ? -2.35 : isProp ? -0.45 : -2.36;
  const cockpitTub = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.26, 2.0),
    intakeInnerMat,
  );
  cockpitTub.position.set(0, 0.25, canopyZ - 0.08);
  exteriorCockpit.add(cockpitTub);

  const glareShield = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.14, 0.45),
    darkCompositeMat,
  );
  glareShield.position.set(0, 0.35, canopyZ - 0.66);
  exteriorCockpit.add(glareShield);

  const pilotGroup = new THREE.Group();
  const seatHeadrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.36, 0.16),
    darkCompositeMat,
  );
  seatHeadrest.position.set(0, 0.48, canopyZ + 0.48);
  pilotGroup.add(seatHeadrest);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x2b313a,
      roughness: 0.3,
      metalness: 0.45,
    }),
  );
  helmet.position.set(0, 0.54, canopyZ + 0.22);
  pilotGroup.add(helmet);
  root.add(pilotGroup);

  const canopyGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 24, 16),
    canopyMat,
  );
  canopyGlass.scale.set(
    isFlyingWing ? 1.15 : 0.88,
    isFlyingWing ? 0.56 : 0.74,
    isFlyingWing ? 2.15 : isProp ? 2.25 : 3.05,
  );
  canopyGlass.position.set(0, isFlyingWing ? 0.35 : 0.46, canopyZ);
  canopyGlass.renderOrder = 2;
  root.add(canopyGlass);

  const canopyBow = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.024, 8, 18, Math.PI),
    darkCompositeMat,
  );
  canopyBow.scale.set(0.95, 0.82, 1);
  canopyBow.position.set(0, 0.42, canopyZ + 0.58);
  exteriorCockpit.add(canopyBow);

  const dorsalSpine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, isBlackbird ? 5.6 : 4.3, 12),
    hullMat,
  );
  dorsalSpine.rotation.x = Math.PI / 2;
  dorsalSpine.scale.set(isFlyingWing ? 1.5 : 1.18, 1.0, isFlyingWing ? 0.32 : 0.54);
  dorsalSpine.position.set(0, isFlyingWing ? 0.26 : 0.42, isBlackbird ? 0.6 : 0.82);
  dorsalSpine.castShadow = true;
  root.add(dorsalSpine);

  // 5. Authentic Panoramic Glass Cockpit (Cockpit View '4')
  const cockpitInterior = new THREE.Group();
  cockpitInterior.visible = false;
  root.add(cockpitInterior);

  const cockpitStick = new THREE.Group();
  const cockpitThrottle = new THREE.Group();
  const cockpitLockLed = new THREE.MeshBasicMaterial({ color: 0x331111 });
  const cockpitMachLed = new THREE.MeshBasicMaterial({ color: 0x0f293a });
  const cockpitCautionLed = new THREE.MeshBasicMaterial({ color: 0x2b2009 });

  if (livery === 'player') {
    const matteDashMat = new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.82,
      metalness: 0.2,
    });
    const consoleMat = new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      roughness: 0.72,
      metalness: 0.28,
    });
    const knobMetalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.88,
    });
    const buttonDarkMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.3,
    });
    const buttonCapGreenMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const buttonCapAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const buttonCapCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const buttonCapRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const noseCowlingGeo = new THREE.CylinderGeometry(
      0.38,
      0.64,
      2.35,
      16,
      1,
      false,
      -Math.PI * 0.55,
      Math.PI * 1.1,
    );
    noseCowlingGeo.rotateX(-Math.PI / 2);
    noseCowlingGeo.scale(1.3, 0.62, 1.0);
    const noseCowling = new THREE.Mesh(noseCowlingGeo, hullMat);
    noseCowling.position.set(0, 0.06, -3.96);
    cockpitInterior.add(noseCowling);

    const noseUnderside = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.6, 2.3, 14),
      hullMat,
    );
    noseUnderside.rotation.x = -Math.PI / 2;
    noseUnderside.scale.set(1.26, 0.5, 1.0);
    noseUnderside.position.set(0, -0.14, -3.95);
    cockpitInterior.add(noseUnderside);

    const antiGlareStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.05, 1.45),
      matteDashMat,
    );
    antiGlareStrip.position.set(0, 0.33, -3.6);
    antiGlareStrip.rotation.x = 0.07;
    cockpitInterior.add(antiGlareStrip);

    const tubFloor = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.08, 1.58),
      intakeInnerMat,
    );
    tubFloor.position.set(0, 0.08, -2.24);
    cockpitInterior.add(tubFloor);

    const forwardBulkhead = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.42, 0.14),
      matteDashMat,
    );
    forwardBulkhead.position.set(0, 0.25, -2.84);
    cockpitInterior.add(forwardBulkhead);

    const glareCoaming = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.055, 0.32),
      matteDashMat,
    );
    glareCoaming.position.set(0, 0.455, -2.76);
    glareCoaming.rotation.x = 0.08;
    cockpitInterior.add(glareCoaming);

    for (const side of [-1, 1]) {
      const sideConsole = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.22, 1.38),
        consoleMat,
      );
      sideConsole.position.set(side * 0.44, 0.21, -2.24);
      cockpitInterior.add(sideConsole);

      const sillRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.06, 1.5),
        matteDashMat,
      );
      sillRail.position.set(side * 0.52, 0.43, -2.28);
      cockpitInterior.add(sillRail);

      const framePost = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.022, 1.05),
        matteDashMat,
      );
      framePost.position.set(side * 0.49, 0.52, -2.3);
      framePost.rotation.x = 0.08;
      cockpitInterior.add(framePost);

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const btnMat =
            (r + c) % 3 === 0
              ? buttonCapGreenMat
              : (r + c) % 3 === 1
                ? buttonCapCyanMat
                : buttonDarkMat;
          const cBtn = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.022, 0.032),
            btnMat,
          );
          cBtn.position.set(
            side * (0.37 + c * 0.055),
            0.332,
            -2.66 + r * 0.08,
          );
          cockpitInterior.add(cBtn);
        }
      }
    }

    const mainDashGroup = new THREE.Group();
    mainDashGroup.position.set(0, 0.34, -2.68);
    mainDashGroup.rotation.x = -0.18;
    cockpitInterior.add(mainDashGroup);

    const pcdBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.31, 0.05),
      matteDashMat,
    );
    pcdBezel.position.set(0, -0.02, -0.025);
    mainDashGroup.add(pcdBezel);

    const pcdTex = createF35PcdTexture(maxAniso);
    const pcdScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.71, 0.265),
      new THREE.MeshBasicMaterial({ map: pcdTex }),
    );
    pcdScreen.position.set(0, -0.02, 0.008);
    mainDashGroup.add(pcdScreen);

    const lowerStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.055, 0.045),
      consoleMat,
    );
    lowerStrip.position.set(0, -0.2, 0.01);
    mainDashGroup.add(lowerStrip);

    const leftWarnGroup = new THREE.Group();
    leftWarnGroup.position.set(-0.42, 0.02, 0.01);
    leftWarnGroup.rotation.y = 0.16;
    mainDashGroup.add(leftWarnGroup);

    const leftWarnPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.19, 0.032),
      matteDashMat,
    );
    leftWarnGroup.add(leftWarnPlate);

    const armGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.034, 0.024),
      buttonCapRedMat,
    );
    armGuard.position.set(-0.018, 0.06, 0.024);
    leftWarnGroup.add(armGuard);

    const armToggle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.026, 8),
      knobMetalMat,
    );
    armToggle.rotation.x = Math.PI / 3;
    armToggle.position.set(-0.018, 0.06, 0.032);
    leftWarnGroup.add(armToggle);

    const cautionBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.024, 0.02),
      cockpitCautionLed,
    );
    cautionBtn.position.set(0.018, 0.06, 0.022);
    leftWarnGroup.add(cautionBtn);

    const lockBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.024, 0.02),
      cockpitLockLed,
    );
    lockBtn.position.set(0, 0.022, 0.022);
    leftWarnGroup.add(lockBtn);

    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const stBtn = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.02, 0.018),
        i === 0 ? buttonCapGreenMat : i === 1 ? buttonCapAmberMat : buttonCapCyanMat,
      );
      stBtn.position.set(-0.018 + col * 0.036, -0.02 - row * 0.032, 0.021);
      leftWarnGroup.add(stBtn);
    }

    const rightWarnGroup = new THREE.Group();
    rightWarnGroup.position.set(0.42, 0.02, 0.01);
    rightWarnGroup.rotation.y = -0.16;
    mainDashGroup.add(rightWarnGroup);

    const rightWarnPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.19, 0.032),
      matteDashMat,
    );
    rightWarnGroup.add(rightWarnPlate);

    const machBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.024, 0.02),
      cockpitMachLed,
    );
    machBtn.position.set(0, 0.06, 0.022);
    rightWarnGroup.add(machBtn);

    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const rBtn = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.02, 0.018),
        i === 0 ? buttonCapRedMat : i === 1 ? buttonCapAmberMat : buttonCapGreenMat,
      );
      rBtn.position.set(-0.018 + col * 0.036, 0.016 - row * 0.032, 0.021);
      rightWarnGroup.add(rBtn);
    }

    for (const kx of [-0.018, 0.018]) {
      const rKnob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.012, 0.024, 10),
        knobMetalMat,
      );
      rKnob.rotation.x = Math.PI / 2;
      rKnob.position.set(kx, -0.058, 0.024);
      rightWarnGroup.add(rKnob);
    }

    cockpitStick.position.set(0.39, 0.32, -2.28);
    const stickBoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.044, 0.05, 10),
      matteDashMat,
    );
    stickBoot.position.y = 0.02;
    cockpitStick.add(stickBoot);

    const stickShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.02, 0.08, 10),
      knobMetalMat,
    );
    stickShaft.position.y = 0.07;
    cockpitStick.add(stickShaft);

    const stickGrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.085, 0.046),
      matteDashMat,
    );
    stickGrip.position.set(0, 0.14, -0.008);
    stickGrip.rotation.x = 0.15;
    cockpitStick.add(stickGrip);

    const pickleBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.014, 8),
      buttonCapRedMat,
    );
    pickleBtn.rotation.x = Math.PI / 2;
    pickleBtn.position.set(-0.009, 0.168, 0.018);
    cockpitStick.add(pickleBtn);

    const hatSwitch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.007, 0.014, 8),
      buttonDarkMat,
    );
    hatSwitch.rotation.x = Math.PI / 2;
    hatSwitch.position.set(0.009, 0.168, 0.018);
    cockpitStick.add(hatSwitch);
    cockpitInterior.add(cockpitStick);

    const throttleTrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.035, 0.24),
      matteDashMat,
    );
    throttleTrack.position.set(-0.38, 0.33, -2.3);
    cockpitInterior.add(throttleTrack);

    cockpitThrottle.position.set(-0.38, 0.35, -2.3);
    const tArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.07, 0.028),
      knobMetalMat,
    );
    tArm.position.set(0, 0.03, 0);
    cockpitThrottle.add(tArm);

    const tGrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.034, 0.054),
      matteDashMat,
    );
    tGrip.position.set(0, 0.072, -0.01);
    cockpitThrottle.add(tGrip);

    const tThumbBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.016, 0.016),
      buttonCapAmberMat,
    );
    tThumbBtn.position.set(0.04, 0.078, -0.01);
    cockpitThrottle.add(tThumbBtn);
    cockpitInterior.add(cockpitThrottle);
  }

  // 6. Signature Main Wings + Forward Canards / Swept Geometry per Airframe Style
  const buildMainWingGeo = (): THREE.BufferGeometry => {
    switch (style) {
      case 'a10':
        return withTangents(makeWingGeometry(4.95, 2.55, 1.55, 0.25, 0.16));
      case 'prop_warbird':
        return withTangents(makeWingGeometry(4.65, 2.05, 1.05, 0.32, 0.12));
      case 'flying_wing':
        return withTangents(makeWingGeometry(5.55, 4.9, 1.65, 3.85, 0.14));
      case 'blackbird':
        return withTangents(makeWingGeometry(3.85, 6.2, 1.25, 4.6, 0.1));
      case 'tomcat':
        return withTangents(makeWingGeometry(4.3, 2.95, 0.95, 3.15, 0.12));
      case 'su57':
        return withTangents(makeWingGeometry(4.35, 3.8, 1.05, 2.35, 0.12));
      case 'delta_canard_single':
      case 'delta_canard_twin':
      case 'delta_tailless':
        return withTangents(makeWingGeometry(4.05, 4.35, 0.95, 3.35, 0.11));
      case 'j20_stealth':
        return withTangents(makeWingGeometry(4.1, 3.85, 1.15, 2.65, 0.11));
      case 'twin_eagle':
        return withTangents(makeWingGeometry(4.2, 3.55, 1.25, 2.05, 0.12));
      case 'twin_hornet':
        return withTangents(makeWingGeometry(4.05, 2.95, 1.05, 1.65, 0.11));
      case 'single_viper':
        return withTangents(makeWingGeometry(3.6, 3.1, 0.95, 1.85, 0.1));
      case 'twin_stealth':
        return withTangents(makeWingGeometry(4.1, 3.6, 1.05, 2.2, 0.12));
      case 'f35':
      default:
        return makeF35WingGeometry();
    }
  };

  const wingGeoR = buildMainWingGeo();
  const wingRootX = isFlyingWing ? 0.9 : isBlackbird ? 0.68 : isProp ? 0.56 : 1.04;
  const wingRootY = style === 'a10' ? -0.14 : isProp ? -0.18 : -0.01;
  const wingRootZ = isFlyingWing ? -1.85 : isBlackbird ? -1.45 : isProp ? -1.2 : -0.75;

  const wingR = new THREE.Mesh(wingGeoR, hullMat);
  wingR.position.set(wingRootX, wingRootY, wingRootZ);
  wingR.castShadow = true;
  wingR.receiveShadow = true;
  root.add(wingR);

  const wingL = new THREE.Mesh(wingGeoR, hullMat);
  wingL.scale.x = -1;
  wingL.position.set(-wingRootX, wingRootY, wingRootZ);
  wingL.castShadow = true;
  wingL.receiveShadow = true;
  root.add(wingL);

  // Wingtip pods, stripes & squadron wing bands
  const tipPos = spec.wingtipOffset;
  for (const side of [-1, 1]) {
    if (style === 'a10') {
      const tipPod = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.26, 1.65),
        tailFlashMat,
      );
      tipPod.position.set(side * 6.02, -0.14, 0.3);
      root.add(tipPod);
    } else if (style === 'single_viper' || style === 'twin_hornet') {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.14, 1.45),
        ramEdgeMat,
      );
      rail.position.set(side * tipPos.x, tipPos.y, tipPos.z - 0.55);
      root.add(rail);
    } else if (isFlyingWing) {
      const sawtooth = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.08, 0.35),
        ramEdgeMat,
      );
      sawtooth.position.set(side * 3.15, -0.02, 2.35);
      sawtooth.rotation.y = side * 0.58;
      root.add(sawtooth);
    }

    const wingBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, isProp ? 1.25 : 1.65),
      tailFlashMat,
    );
    wingBand.position.set(
      side * Math.min(3.35, tipPos.x * 0.65),
      wingRootY + 0.02,
      isFlyingWing ? 0.55 : isProp ? -0.15 : 1.02,
    );
    root.add(wingBand);
  }

  // Forward Canards (Typhoon, Rafale, Gripen, J-20)
  if (
    style === 'delta_canard_single' ||
    style === 'delta_canard_twin' ||
    style === 'j20_stealth'
  ) {
    const canardGeo = withTangents(makeWingGeometry(1.38, 1.05, 0.34, 0.62, 0.065));
    const cz = style === 'j20_stealth' ? -2.65 : -2.95;
    for (const side of [-1, 1]) {
      const canard = new THREE.Mesh(canardGeo, hullMat);
      if (side === -1) canard.scale.x = -1;
      canard.position.set(side * 0.62, 0.08, cz);
      canard.castShadow = true;
      root.add(canard);
    }
  }

  // Airframe-Specific Nacelles, LERX Strakes, Shock Cones & Dorsal Pods
  if (style === 'a10') {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.42, 3.3, 14),
        hullMat,
      );
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 1.18, 0.72, 1.65);
      pod.castShadow = true;
      root.add(pod);

      const podFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.2, 14),
        intakeInnerMat,
      );
      podFace.rotation.x = Math.PI / 2;
      podFace.position.set(side * 1.18, 0.72, -0.02);
      root.add(podFace);

      const podRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.04, 8, 16),
        tailFlashMat,
      );
      podRing.position.set(side * 1.18, 0.72, -0.02);
      root.add(podRing);
    }
  } else if (style === 'blackbird') {
    for (const side of [-1, 1]) {
      const enginePod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.56, 6.4, 16),
        hullMat,
      );
      enginePod.rotation.x = Math.PI / 2;
      enginePod.position.set(side * 2.42, -0.04, 1.35);
      enginePod.castShadow = true;
      root.add(enginePod);

      const shockCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 1.55, 14),
        ramEdgeMat,
      );
      shockCone.rotation.x = -Math.PI / 2;
      shockCone.position.set(side * 2.42, -0.04, -2.55);
      root.add(shockCone);

      const intakeRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.04, 8, 16),
        tailFlashMat,
      );
      intakeRing.position.set(side * 2.42, -0.04, -1.85);
      root.add(intakeRing);
    }
  } else if (
    style === 'su57' ||
    style === 'twin_hornet' ||
    style === 'tomcat' ||
    style === 'twin_stealth'
  ) {
    const lerxGeo = withTangents(makeWingGeometry(1.05, 3.1, 0.45, 2.0, 0.09));
    for (const side of [-1, 1]) {
      const lerx = new THREE.Mesh(lerxGeo, hullMat);
      if (side === -1) lerx.scale.x = -1;
      lerx.position.set(side * 0.45, 0.06, -3.45);
      root.add(lerx);
    }
  }

  // 7. Horizontal Stabilators (omitted on Tailless Deltas & B-2 Flying Wing!)
  const hasHorizontalStabs =
    style !== 'flying_wing' &&
    style !== 'blackbird' &&
    style !== 'delta_canard_single' &&
    style !== 'delta_canard_twin' &&
    style !== 'delta_tailless';
  if (hasHorizontalStabs) {
    const stabGeo =
      style === 'a10'
        ? withTangents(makeWingGeometry(2.55, 1.35, 1.15, 0.05, 0.1))
        : style === 'prop_warbird'
          ? withTangents(makeWingGeometry(1.85, 0.95, 0.55, 0.15, 0.08))
          : makeF35StabilatorGeometry();
    const stabX = isProp ? 0.25 : 0.76;
    const stabY = style === 'a10' ? 0.18 : isProp ? 0.05 : -0.02;
    const stabZ = isProp ? 3.25 : 2.75;

    const stabR = new THREE.Mesh(stabGeo, hullMat);
    stabR.position.set(stabX, stabY, stabZ);
    stabR.castShadow = true;
    root.add(stabR);

    const stabL = new THREE.Mesh(stabGeo, hullMat);
    stabL.scale.x = -1;
    stabL.position.set(-stabX, stabY, stabZ);
    stabL.castShadow = true;
    root.add(stabL);
  }

  if (!isFlyingWing && !isProp) {
    for (const side of [-1, 1]) {
      const boom = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.25, 2.25, 10),
        hullMat,
      );
      boom.rotation.x = Math.PI / 2;
      boom.scale.set(1.15, 0.72, 1.0);
      boom.position.set(side * (isBlackbird ? 1.25 : 0.68), 0.02, 3.65);
      boom.castShadow = true;
      root.add(boom);

      const boomTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.65, 8),
        ramEdgeMat,
      );
      boomTip.rotation.x = Math.PI / 2;
      boomTip.position.set(side * (isBlackbird ? 1.25 : 0.68), 0.02, 5.05);
      root.add(boomTip);
    }
  }

  // 8. Vertical Stabilizer(s): Single Fin, Twin Canted/Upright Fins, Blackbird Pod Fins, or Zero Tail (B-2)!
  const singleTail =
    style === 'single_viper' ||
    style === 'delta_canard_single' ||
    style === 'delta_canard_twin' ||
    style === 'delta_tailless' ||
    style === 'prop_warbird';

  if (!isFlyingWing) {
    const finGeo = withTangents(
      style === 'a10'
        ? makeTailFinGeometry(1.95, 1.45, 0.85, 0.25, 0.09)
        : isProp
          ? makeTailFinGeometry(1.55, 1.35, 0.65, 0.45, 0.08)
          : singleTail
            ? makeTailFinGeometry(2.35, 2.15, 0.72, 1.15, 0.09)
            : makeTailFinGeometry(2.05, 1.98, 0.68, 1.18, 0.085),
    );

    if (singleTail) {
      const finGroup = new THREE.Group();
      finGroup.position.set(0, 0.22, isProp ? 2.85 : 2.05);
      const vFin = new THREE.Mesh(finGeo, hullMat);
      vFin.position.set(-0.045, 0, 0);
      vFin.castShadow = true;
      finGroup.add(vFin);

      const finTopTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.2, 0.75),
        tailFlashMat,
      );
      finTopTrim.position.set(0, isProp ? 1.52 : 2.3, isProp ? 0.72 : 1.45);
      finGroup.add(finTopTrim);
      root.add(finGroup);
    } else {
      for (const side of [-1, 1]) {
        const finGroup = new THREE.Group();
        if (style === 'a10') {
          finGroup.position.set(side * 2.95, 0.22, 2.85);
          finGroup.rotation.z = 0;
        } else if (style === 'blackbird') {
          finGroup.position.set(side * 2.42, 0.45, 2.5);
          finGroup.rotation.z = side * 0.24; // SR-71 inward-canted fins!
        } else if (style === 'twin_eagle') {
          finGroup.position.set(side * 0.96, 0.16, 2.15);
          finGroup.rotation.z = 0;
        } else if (style === 'su57' || style === 'j20_stealth') {
          finGroup.position.set(side * 0.98, 0.14, 2.15);
          finGroup.rotation.z = -side * 0.36;
        } else if (style === 'twin_stealth' || style === 'tomcat' || style === 'twin_hornet') {
          finGroup.position.set(side * 0.78, 0.14, 2.15);
          finGroup.rotation.z = -side * 0.3;
        } else {
          finGroup.position.set(side * 0.64, 0.14, 2.15);
          finGroup.rotation.z = -side * 0.28;
        }

        const vFin = new THREE.Mesh(finGeo, hullMat);
        vFin.position.set(-0.042, 0, 0);
        vFin.castShadow = true;
        finGroup.add(vFin);

        const finTopTrim = new THREE.Mesh(
          new THREE.BoxGeometry(0.105, 0.2, 0.78),
          tailFlashMat,
        );
        finTopTrim.position.set(
          0,
          style === 'a10' ? 1.92 : 2.02,
          style === 'a10' ? 0.68 : 1.52,
        );
        finGroup.add(finTopTrim);

        const finLeTrim = new THREE.Mesh(
          new THREE.BoxGeometry(0.092, 2.1, 0.09),
          ramEdgeMat,
        );
        finLeTrim.position.set(0, 1.0, style === 'a10' ? 0.14 : 0.6);
        finLeTrim.rotation.x = style === 'a10' ? 0.14 : 0.52;
        finGroup.add(finLeTrim);

        root.add(finGroup);
      }
    }
  }

  // 9. Cannon / Rotary Minigun Barrels
  const gunX = style === 'a10' ? 0 : isProp ? -1.85 : -0.66;
  const gunY = style === 'a10' ? -0.25 : isProp ? -0.18 : 0.18;
  const gunZ = style === 'a10' ? -5.85 : isProp ? -1.65 : -2.6;
  if (!isProp) {
    const gunFairing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 1.85, 10),
      hullMat,
    );
    gunFairing.rotation.x = Math.PI / 2;
    gunFairing.scale.set(1.15, 0.68, 1);
    gunFairing.position.set(gunX, gunY, gunZ + 0.95);
    root.add(gunFairing);
  }

  const minigunBarrels = new THREE.Group();
  minigunBarrels.position.set(gunX, gunY, gunZ);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.55, 6),
      titaniumMat,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(Math.cos(angle) * 0.048, Math.sin(angle) * 0.048, -0.1);
    minigunBarrels.add(barrel);
  }
  root.add(minigunBarrels);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
  });
  const muzzleFlashL = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 1.1, 8),
    flashMat,
  );
  muzzleFlashL.rotation.x = -Math.PI / 2;
  muzzleFlashL.position.set(gunX, gunY, gunZ - 0.42);
  muzzleFlashL.visible = false;
  root.add(muzzleFlashL);

  const muzzleFlashR = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.85, 8),
    flashMat.clone(),
  );
  muzzleFlashR.rotation.x = -Math.PI / 2;
  muzzleFlashR.position.set(isProp ? -gunX : gunX, gunY, gunZ - 0.48);
  muzzleFlashR.visible = false;
  root.add(muzzleFlashR);

  // 10. Exhaust Nozzles & Twin/Single Afterburner Plumes
  const nozzleOffsetsX = isBlackbird
    ? [-2.42, 2.42]
    : isTwinEngine
      ? [-0.58, 0.58]
      : [0];
  const nozzleZ = isBlackbird ? 4.55 : isFlyingWing ? 2.4 : 4.22;

  if (!isProp) {
    for (const nx of nozzleOffsetsX) {
      const nozzleShroud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.7, 18),
        hullMat,
      );
      nozzleShroud.rotation.x = Math.PI / 2;
      nozzleShroud.position.set(nx, 0.0, nozzleZ);
      root.add(nozzleShroud);

      const petalCount = 12;
      const petalGeo = new THREE.ConeGeometry(0.1, 0.56, 4);
      for (let i = 0; i < petalCount; i++) {
        const a = (i / petalCount) * Math.PI * 2;
        const petal = new THREE.Mesh(
          petalGeo,
          i % 2 === 0 ? nozzleDarkMat : titaniumMat,
        );
        petal.position.set(nx + Math.cos(a) * 0.39, Math.sin(a) * 0.39, nozzleZ + 0.52);
        petal.rotation.x = Math.PI / 2 + 0.1;
        petal.rotation.z = -a;
        root.add(petal);
      }

      const innerTurbineGlow = new THREE.Mesh(
        new THREE.RingGeometry(0.1, 0.32, 16),
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          side: THREE.DoubleSide,
        }),
      );
      innerTurbineGlow.position.set(nx, 0, nozzleZ + 0.4);
      root.add(innerTurbineGlow);
    }
  }

  const leftBurnerX = nozzleOffsetsX[0];
  const rightBurnerX = nozzleOffsetsX.length > 1 ? nozzleOffsetsX[1] : 0;

  const afterburnerL = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 2.55, 16),
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  afterburnerL.rotation.x = Math.PI / 2;
  afterburnerL.position.set(leftBurnerX, 0.0, nozzleZ + 1.88);

  const corePlume = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 1.65, 12),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  corePlume.position.set(0, -0.25, 0);
  afterburnerL.add(corePlume);

  for (const dy of [-0.68, -0.18, 0.3]) {
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.145, 0),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    diamond.scale.set(0.95, 1.75, 0.95);
    diamond.position.set(0, dy, 0);
    afterburnerL.add(diamond);
  }
  if (isProp) afterburnerL.visible = false;
  root.add(afterburnerL);

  const afterburnerR = new THREE.Mesh(
    new THREE.ConeGeometry(nozzleOffsetsX.length > 1 ? 0.36 : 0.19, nozzleOffsetsX.length > 1 ? 2.45 : 1.9, 14),
    new THREE.MeshBasicMaterial({
      color: nozzleOffsetsX.length > 1 ? 0x60a5fa : 0xffffff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  afterburnerR.rotation.x = Math.PI / 2;
  afterburnerR.position.set(rightBurnerX, 0.0, nozzleZ + (nozzleOffsetsX.length > 1 ? 1.84 : 1.6));
  if (isProp) afterburnerR.visible = false;
  root.add(afterburnerR);

  // 11. Underwing Weapon Pylons & Wing Missiles (sized cleanly to maxMissiles)
  const wingMissiles: THREE.Group[] = [];
  const pylonOffsets: [number, number, number][] = [
    [-1.78, -0.23, 0.95],
    [1.78, -0.23, 0.95],
    [-2.75, -0.22, 1.32],
    [2.75, -0.22, 1.32],
    [-3.65, -0.21, 1.68],
    [3.65, -0.21, 1.68],
    [-2.25, -0.22, 1.15],
    [2.25, -0.22, 1.15],
    [-3.2, -0.21, 1.5],
    [3.2, -0.21, 1.5],
  ];
  const missileSlots = Math.min(pylonOffsets.length, spec.maxMissiles);
  for (let i = 0; i < missileSlots; i++) {
    const [mx, my, mz] = pylonOffsets[i];
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.22, 1.05),
      hullMat,
    );
    pylon.position.set(mx, my + 0.12, mz);
    root.add(pylon);

    const missile = makeMissileMesh(i >= 4 ? 0.78 : 0.86);
    missile.position.set(mx, my, mz);
    root.add(missile);
    wingMissiles.push(missile);
  }

  // 12. Low-Vis Wingtip Navigation Lights & Tail Strobe
  const navGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const portLight = new THREE.Mesh(
    navGeo,
    new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  );
  portLight.position.set(-tipPos.x, tipPos.y, tipPos.z);
  root.add(portLight);

  const stbdLight = new THREE.Mesh(
    navGeo,
    new THREE.MeshBasicMaterial({ color: 0x22ff66 }),
  );
  stbdLight.position.set(tipPos.x, tipPos.y, tipPos.z);
  root.add(stbdLight);

  if (!isFlyingWing) {
    const tailStrobe = new THREE.Mesh(
      navGeo,
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    tailStrobe.position.set(singleTail ? 0 : -0.95, 2.08, 3.65);
    root.add(tailStrobe);
  }

  // 13. Supersonic Over-Wing & Chine Air Vapor Condensation Sheets
  const vaporCone = new THREE.Group();
  vaporCone.visible = false;
  const vaporTex = createWingVaporTexture();
  const vaporMaterials: THREE.MeshBasicMaterial[] = [];

  const makeWingAirGeo = (): THREE.BufferGeometry => {
    const shape = new THREE.Shape();
    shape.moveTo(0.68, -2.15);
    shape.lineTo(1.04, -0.75);
    shape.lineTo(4.76, 1.32);
    shape.lineTo(4.76, 2.28);
    shape.lineTo(1.04, 2.55);
    shape.lineTo(0.68, 2.15);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape, 10);
    const uvAttr = geo.attributes.uv;
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const u = THREE.MathUtils.clamp((px - 0.68) / (4.76 - 0.68), 0, 1);
      const v = THREE.MathUtils.clamp((py + 2.15) / 4.7, 0, 1);
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
    geo.rotateX(Math.PI / 2);
    return geo;
  };

  const wingAirGeo = makeWingAirGeo();
  const baseAirMat = new THREE.MeshBasicMaterial({
    map: vaporTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const upperAirMat = new THREE.MeshBasicMaterial({
    map: vaporTex,
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lerxAirMat = new THREE.MeshBasicMaterial({
    map: vaporTex,
    color: 0xf8fafc,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  vaporMaterials.push(baseAirMat, upperAirMat, lerxAirMat);

  for (const side of [-1, 1]) {
    const lowerSheet = new THREE.Mesh(wingAirGeo, baseAirMat);
    lowerSheet.scale.x = side;
    lowerSheet.position.set(0, 0.08, 0);
    lowerSheet.renderOrder = 3;
    vaporCone.add(lowerSheet);

    const upperSheet = new THREE.Mesh(wingAirGeo, upperAirMat);
    upperSheet.scale.set(side * 0.94, 1, 1.06);
    upperSheet.position.set(0, 0.18, 0.2);
    upperSheet.rotation.z = -side * 0.03;
    upperSheet.renderOrder = 3;
    vaporCone.add(upperSheet);

    const lerxRibbon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 3.85),
      lerxAirMat,
    );
    lerxRibbon.rotation.x = -Math.PI / 2;
    lerxRibbon.rotation.z = -side * 0.12;
    lerxRibbon.position.set(side * 0.96, 0.15, -0.45);
    lerxRibbon.renderOrder = 3;
    vaporCone.add(lerxRibbon);
  }

  root.add(vaporCone);

  return {
    root,
    minigunBarrels,
    muzzleFlashL,
    muzzleFlashR,
    afterburnerL,
    afterburnerR,
    wingMissiles,
    vaporCone,
    vaporMaterials,
    canopyGlass,
    pilotGroup,
    fuselage,
    dorsalSpine,
    exteriorCockpit,
    cockpitInterior,
    cockpitStick,
    cockpitThrottle,
    cockpitLockLed,
    cockpitMachLed,
    cockpitCautionLed,
    propeller,
  };
}

export function buildEnemyAircraft(
  kind: EnemyKind,
  maxAniso: number,
): EnemyRig {
  const root = new THREE.Group();
  const propellers: THREE.Object3D[] = [];
  const afterburners: THREE.Mesh[] = [];

  const enemyNorm = createAircraftNormalMap(maxAniso);
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b7280,
    roughness: 0.26,
    metalness: 0.92,
    anisotropy: 0.8,
  });
  const nozzleDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x222730,
    roughness: 0.32,
    metalness: 0.9,
    anisotropy: 0.75,
  });
  const intakeVoidMat = new THREE.MeshBasicMaterial({ color: 0x04060a });

  const addNavLights = (wx: number, wy: number, wz: number) => {
    const navGeo = new THREE.SphereGeometry(0.085, 8, 8);
    const port = new THREE.Mesh(
      navGeo,
      new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
    );
    port.position.set(-wx, wy, wz);
    root.add(port);
    const stbd = new THREE.Mesh(
      navGeo,
      new THREE.MeshBasicMaterial({ color: 0x22ff66 }),
    );
    stbd.position.set(wx, wy, wz);
    root.add(stbd);
  };

  const addSegmentedNozzle = (
    x: number,
    y: number,
    z: number,
    radius: number,
    plumeColor: number,
    plumeLen = 2.0,
  ) => {
    const shroud = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.06, radius * 1.15, 0.58, 18),
      nozzleDarkMat,
    );
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(x, y, z - 0.15);
    root.add(shroud);

    const petalGeo = new THREE.ConeGeometry(radius * 0.22, 0.52, 4);
    const petalCount = 12;
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(
        petalGeo,
        i % 2 === 0 ? nozzleDarkMat : titaniumMat,
      );
      petal.position.set(
        x + Math.cos(a) * radius * 0.88,
        y + Math.sin(a) * radius * 0.88,
        z + 0.25,
      );
      petal.rotation.x = Math.PI / 2 + 0.12;
      petal.rotation.z = -a;
      root.add(petal);
    }

    const turbineGlow = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.25, radius * 0.78, 16),
      new THREE.MeshBasicMaterial({
        color: plumeColor,
        side: THREE.DoubleSide,
      }),
    );
    turbineGlow.position.set(x, y, z + 0.18);
    root.add(turbineGlow);

    const burner = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.78, plumeLen, 14),
      new THREE.MeshBasicMaterial({
        color: plumeColor,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    burner.rotation.x = Math.PI / 2;
    burner.position.set(x, y, z + 0.35 + plumeLen * 0.5);

    const core = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.44, plumeLen * 0.65, 10),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      }),
    );
    core.position.set(0, -plumeLen * 0.15, 0);
    burner.add(core);
    root.add(burner);
    afterburners.push(burner);
  };

  if (kind === 'f16') {
    // High-contrast Ghost Silver & Viper Orange F-16C Aggressor Livery (AAA Sculpted Area-Ruled Hull)
    const f16Skin = createAircraftSkinTexture('#94a3b8', '#64748b', '#f97316', maxAniso);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: f16Skin,
      normalMap: enemyNorm,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 0.35,
      metalness: 0.55,
      clearcoat: 0.24,
      clearcoatRoughness: 0.34,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.44,
      metalness: 0.78,
    });
    const viperOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.34,
      metalness: 0.3,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0x451a03,
      emissiveIntensity: 0.22,
      roughness: 0.06,
      metalness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.86,
    });

    const lathePts = [
      new THREE.Vector2(0.0, -5.85),
      new THREE.Vector2(0.24, -4.65),
      new THREE.Vector2(0.45, -3.45),
      new THREE.Vector2(0.56, -1.8),
      new THREE.Vector2(0.58, 0.6),
      new THREE.Vector2(0.52, 2.85),
      new THREE.Vector2(0.42, 3.85),
      new THREE.Vector2(0.0, 3.85),
    ];
    const fuseGeo = new THREE.LatheGeometry(lathePts, 24);
    fuseGeo.rotateX(-Math.PI / 2);
    fuseGeo.scale(1.16, 0.68, 1.0);
    fuseGeo.computeTangents();
    const fuse = new THREE.Mesh(fuseGeo, bodyMat);
    fuse.castShadow = true;
    fuse.receiveShadow = true;
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.25, 18), darkMat);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(1.12, 1.0, 0.72);
    nose.position.set(0, -0.02, -5.12);
    nose.castShadow = true;
    root.add(nose);

    const noseBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.41, 0.045, 8, 20),
      viperOrangeMat,
    );
    noseBand.scale.set(1.12, 0.7, 1.0);
    noseBand.position.set(0, -0.02, -3.95);
    root.add(noseBand);

    const pitot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.028, 0.75, 6),
      titaniumMat,
    );
    pitot.rotation.x = -Math.PI / 2;
    pitot.position.set(0, -0.02, -6.58);
    root.add(pitot);

    // Sculpted F-16 Under-Chin Smile Intake with Turbine Fan
    const chinIntake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.42, 3.65, 14),
      bodyMat,
    );
    chinIntake.rotation.x = Math.PI / 2;
    chinIntake.scale.set(1.18, 0.64, 1.0);
    chinIntake.position.set(0, -0.44, -0.82);
    chinIntake.castShadow = true;
    root.add(chinIntake);

    const intakeLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.05, 8, 16),
      viperOrangeMat,
    );
    intakeLip.scale.set(1.16, 0.62, 1.0);
    intakeLip.position.set(0, -0.44, -2.65);
    root.add(intakeLip);

    const intakeThroat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.35, 14),
      intakeVoidMat,
    );
    intakeThroat.rotation.x = Math.PI / 2;
    intakeThroat.scale.set(1.12, 0.6, 1.0);
    intakeThroat.position.set(0, -0.44, -2.5);
    root.add(intakeThroat);

    const compressorHub = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.22, 10),
      titaniumMat,
    );
    compressorHub.rotation.x = -Math.PI / 2;
    compressorHub.position.set(0, -0.44, -2.38);
    root.add(compressorHub);

    // Detailed Cockpit Tub, ACES II Headrest, HUD & Pilot Helmet
    const glareShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.12, 0.4),
      darkMat,
    );
    glareShield.position.set(0, 0.32, -2.85);
    root.add(glareShield);

    const seatHeadrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.34, 0.14),
      darkMat,
    );
    seatHeadrest.position.set(0, 0.45, -1.75);
    root.add(seatHeadrest);

    const pilotHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.35 }),
    );
    pilotHelmet.position.set(0, 0.5, -2.04);
    root.add(pilotHelmet);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 22, 14),
      canopyMat,
    );
    canopy.scale.set(0.84, 0.72, 2.85);
    canopy.position.set(0, 0.44, -2.22);
    root.add(canopy);

    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.3, 3.85, 12),
      bodyMat,
    );
    spine.rotation.x = Math.PI / 2;
    spine.scale.set(1.1, 0.72, 1.0);
    spine.position.set(0, 0.34, 0.92);
    root.add(spine);

    const lerxGeo = withTangents(makeWingGeometry(0.75, 2.55, 0.35, 1.6, 0.08));
    const wingGeo = withTangents(makeWingGeometry(3.65, 2.6, 0.82, 1.5, 0.11));
    const hStabGeo = withTangents(makeWingGeometry(2.15, 1.45, 0.52, 0.85, 0.08));

    for (const side of [-1, 1]) {
      const lerx = new THREE.Mesh(lerxGeo, bodyMat);
      if (side === -1) lerx.scale.x = -1;
      lerx.position.set(side * 0.28, 0.04, -2.35);
      root.add(lerx);

      const wing = new THREE.Mesh(wingGeo, bodyMat);
      if (side === -1) wing.scale.x = -1;
      wing.position.set(side * 0.5, 0.0, -0.55);
      wing.castShadow = true;
      wing.receiveShadow = true;
      root.add(wing);

      const wingStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 1.55),
        viperOrangeMat,
      );
      wingStripe.position.set(side * 2.55, 0.02, 0.72);
      root.add(wingStripe);

      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.2, 0.95),
        darkMat,
      );
      pylon.position.set(side * 2.1, -0.14, 0.65);
      root.add(pylon);

      const underMissile = makeMissileMesh(0.76);
      underMissile.position.set(side * 2.1, -0.32, 0.55);
      root.add(underMissile);

      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.12, 1.45),
        darkMat,
      );
      rail.position.set(side * 4.18, 0.0, 1.32);
      root.add(rail);

      const tipMissile = makeMissileMesh(0.72);
      tipMissile.position.set(side * 4.24, 0.0, 1.15);
      root.add(tipMissile);

      const hStab = new THREE.Mesh(hStabGeo, bodyMat);
      if (side === -1) hStab.scale.x = -1;
      hStab.position.set(side * 0.42, -0.02, 2.35);
      hStab.rotation.z = -side * 0.08;
      root.add(hStab);

      const vStrake = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.48, 1.4),
        darkMat,
      );
      vStrake.position.set(side * 0.38, -0.44, 2.75);
      vStrake.rotation.z = side * 0.28;
      root.add(vStrake);
    }

    const vFin = new THREE.Mesh(
      withTangents(makeTailFinGeometry(2.08, 1.88, 0.62, 1.05, 0.1)),
      bodyMat,
    );
    vFin.position.set(0, 0.28, 1.95);
    vFin.castShadow = true;
    root.add(vFin);

    const ecmPod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 1.25, 10),
      darkMat,
    );
    ecmPod.rotation.x = Math.PI / 2;
    ecmPod.position.set(0, 0.44, 3.62);
    root.add(ecmPod);

    const rudderCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.28, 0.72),
      viperOrangeMat,
    );
    rudderCap.position.set(0, 2.28, 3.3);
    root.add(rudderCap);

    addNavLights(4.2, 0.0, 1.65);
    addSegmentedNozzle(0, 0, 3.98, 0.44, 0xf97316, 2.15);

    return { root, propellers, afterburners, hitRadius: 3.9 };
  }

  if (kind === 'scout') {
    // Crimson Forward-Swept Canard Interceptor (Su-47 Berkut / Crimson Viper style)
    const skin = createAircraftSkinTexture('#991b1b', '#520d0d', '#fb923c', maxAniso);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: skin,
      normalMap: enemyNorm,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 0.36,
      metalness: 0.6,
      clearcoat: 0.25,
      clearcoatRoughness: 0.32,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.46,
      metalness: 0.78,
    });
    const blazeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.32,
      metalness: 0.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef08a,
      emissive: 0x9a3412,
      emissiveIntensity: 0.32,
      roughness: 0.07,
      metalness: 0.22,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });

    const fusePts = [
      new THREE.Vector2(0.0, -5.25),
      new THREE.Vector2(0.24, -4.1),
      new THREE.Vector2(0.44, -2.75),
      new THREE.Vector2(0.58, -1.0),
      new THREE.Vector2(0.62, 1.2),
      new THREE.Vector2(0.5, 2.95),
      new THREE.Vector2(0.42, 3.35),
      new THREE.Vector2(0.0, 3.35),
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 22);
    fuseGeo.rotateX(-Math.PI / 2);
    fuseGeo.scale(1.14, 0.72, 1.0);
    fuseGeo.computeTangents();
    const fuse = new THREE.Mesh(fuseGeo, bodyMat);
    fuse.castShadow = true;
    fuse.receiveShadow = true;
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.95, 16), trimMat);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(1.12, 1.0, 0.72);
    nose.position.z = -4.55;
    nose.castShadow = true;
    root.add(nose);

    const pilotHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      trimMat,
    );
    pilotHelmet.position.set(0, 0.44, -1.35);
    root.add(pilotHelmet);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 18, 12),
      glassMat,
    );
    canopy.scale.set(0.84, 0.68, 2.35);
    canopy.position.set(0, 0.42, -1.45);
    root.add(canopy);

    const dorsalSpine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.3, 3.2, 10),
      bodyMat,
    );
    dorsalSpine.rotation.x = Math.PI / 2;
    dorsalSpine.scale.set(1.08, 0.65, 1.0);
    dorsalSpine.position.set(0, 0.34, 0.95);
    root.add(dorsalSpine);

    // Side Cheek Intakes & Compressor Fans
    for (const side of [-1, 1]) {
      const intakeBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.38, 2.95),
        bodyMat,
      );
      intakeBox.position.set(side * 0.56, -0.05, 0.15);
      root.add(intakeBox);

      const throat = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.28, 0.25),
        intakeVoidMat,
      );
      throat.position.set(side * 0.56, -0.05, -1.28);
      root.add(throat);

      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.06, 0.28),
        blazeMat,
      );
      lip.position.set(side * 0.56, 0.14, -1.34);
      root.add(lip);
    }

    // Distinct Forward Nose Canards
    const canardGeo = withTangents(makeWingGeometry(1.38, 0.85, 0.32, 0.42, 0.08));
    const canardR = new THREE.Mesh(canardGeo, blazeMat);
    canardR.position.set(0.32, 0.06, -2.55);
    root.add(canardR);
    const canardL = new THREE.Mesh(canardGeo, blazeMat);
    canardL.scale.x = -1;
    canardL.position.set(-0.32, 0.06, -2.55);
    root.add(canardL);

    // Forward-swept main wings + underwing missiles
    const wingGeo = withTangents(makeWingGeometry(3.65, 2.15, 0.72, -1.15, 0.12));
    const wingR = new THREE.Mesh(wingGeo, bodyMat);
    wingR.position.set(0.45, 0, 0.25);
    wingR.castShadow = true;
    root.add(wingR);

    const wingL = new THREE.Mesh(wingGeo, bodyMat);
    wingL.scale.x = -1;
    wingL.position.set(-0.45, 0, 0.25);
    wingL.castShadow = true;
    root.add(wingL);

    const finGeo = withTangents(makeTailFinGeometry(1.48, 1.35, 0.42, 0.72, 0.09));
    for (const side of [-1, 1]) {
      const tipFin = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.16, 1.15),
        blazeMat,
      );
      tipFin.position.set(side * 4.12, 0.0, -0.52);
      root.add(tipFin);

      const m = makeMissileMesh(0.72);
      m.position.set(side * 2.15, -0.24, 0.18);
      root.add(m);

      const vFin = new THREE.Mesh(finGeo, bodyMat);
      vFin.position.set(side * 0.44, 0.28, 1.65);
      vFin.rotation.z = -side * 0.34;
      vFin.castShadow = true;
      root.add(vFin);
    }

    addNavLights(4.15, 0.0, -0.52);
    addSegmentedNozzle(0, 0, 3.45, 0.42, 0xf97316, 1.85);

    return { root, propellers, afterburners, hitRadius: 3.8 };
  }

  if (kind === 'bomber') {
    // Heavy Twin-Prop Flying Fortress with Framed Glazed Nose, Dorsal Turret, Radial Engine Cowls & Invasion Stripes
    const skin = createAircraftSkinTexture('#4a583f', '#2e3826', '#eab308', maxAniso);
    const hullMat = new THREE.MeshPhysicalMaterial({
      map: skin,
      normalMap: enemyNorm,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.52,
      metalness: 0.46,
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.42,
      metalness: 0.8,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.42,
      metalness: 0.25,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.82,
    });

    const bPts = [
      new THREE.Vector2(0.0, -5.2),
      new THREE.Vector2(0.76, -4.4),
      new THREE.Vector2(0.98, -2.5),
      new THREE.Vector2(1.04, 0.5),
      new THREE.Vector2(0.88, 2.9),
      new THREE.Vector2(0.56, 4.75),
      new THREE.Vector2(0.26, 5.4),
      new THREE.Vector2(0.0, 5.4),
    ];
    const fuseGeo = new THREE.LatheGeometry(bPts, 22);
    fuseGeo.rotateX(-Math.PI / 2);
    fuseGeo.scale(1.02, 1.08, 1.0);
    fuseGeo.computeTangents();
    const fuse = new THREE.Mesh(fuseGeo, hullMat);
    fuse.castShadow = true;
    fuse.receiveShadow = true;
    root.add(fuse);

    // Framed Glazed Bombardier Nose Dome
    const noseDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 16, 12),
      glassMat,
    );
    noseDome.scale.set(0.98, 0.94, 1.48);
    noseDome.position.z = -4.95;
    root.add(noseDome);

    for (let f = 0; f < 4; f++) {
      const frameRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.86, 0.032, 6, 16),
        darkMat,
      );
      frameRing.rotation.y = (f * Math.PI) / 4;
      frameRing.scale.set(0.98, 0.94, 1.48);
      frameRing.position.z = -4.95;
      root.add(frameRing);
    }

    // Armored Pilot Cockpit Step Windshield
    const pilotCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.42, 1.35),
      glassMat,
    );
    pilotCanopy.position.set(0, 1.02, -3.15);
    root.add(pilotCanopy);
    const canopyFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 0.08, 1.4),
      hullMat,
    );
    canopyFrame.position.set(0, 1.24, -3.15);
    root.add(canopyFrame);

    // Dorsal Gun Turret & Twin Jacketed Barrels
    const turret = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      glassMat,
    );
    turret.position.set(0, 1.04, -0.8);
    root.add(turret);
    const turretCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.64, 0.14, 14),
      darkMat,
    );
    turretCollar.position.set(0, 1.0, -0.8);
    root.add(turretCollar);
    for (const gx of [-0.15, 0.15]) {
      const gun = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.045, 1.25, 8),
        titaniumMat,
      );
      gun.rotation.x = Math.PI / 2;
      gun.position.set(gx, 1.28, -0.2);
      root.add(gun);
    }

    const bombBay = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.48, 4.4),
      darkMat,
    );
    bombBay.position.set(0, -0.88, 0);
    root.add(bombBay);

    const wingGeo = withTangents(makeWingGeometry(6.8, 2.7, 1.15, 1.1, 0.22));
    const wingR = new THREE.Mesh(wingGeo, hullMat);
    wingR.position.set(0.85, 0.25, -1.2);
    wingR.castShadow = true;
    wingR.receiveShadow = true;
    root.add(wingR);

    const wingL = new THREE.Mesh(wingGeo, hullMat);
    wingL.scale.x = -1;
    wingL.position.set(-0.85, 0.25, -1.2);
    wingL.castShadow = true;
    wingL.receiveShadow = true;
    root.add(wingL);

    for (const side of [-1, 1]) {
      const invStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.28, 2.15),
        stripeMat,
      );
      invStripe.position.set(side * 4.85, 0.26, 0.22);
      root.add(invStripe);

      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.42, 3.05, 14),
        hullMat,
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 3.1, 0.05, -0.95);
      nacelle.castShadow = true;
      root.add(nacelle);

      const cowlRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.49, 0.08, 8, 16),
        darkMat,
      );
      cowlRing.position.set(side * 3.1, 0.05, -2.46);
      root.add(cowlRing);

      const exhaustRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.045, 6, 14),
        titaniumMat,
      );
      exhaustRing.position.set(side * 3.1, 0.05, -1.85);
      root.add(exhaustRing);

      const propHub = new THREE.Group();
      propHub.position.set(side * 3.1, 0.05, -2.62);
      const spinner = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.52, 12),
        titaniumMat,
      );
      spinner.rotation.x = -Math.PI / 2;
      spinner.position.z = -0.15;
      propHub.add(spinner);

      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 1.85, 0.04),
          darkMat,
        );
        blade.rotation.z = (b * Math.PI * 2) / 3;
        blade.rotation.y = 0.25;
        propHub.add(blade);
      }
      root.add(propHub);
      propellers.push(propHub);
    }

    const hStab = withTangents(makeWingGeometry(2.85, 1.4, 0.65, 0.55, 0.12));
    const hR = new THREE.Mesh(hStab, hullMat);
    hR.position.set(0.5, 0.3, 3.6);
    root.add(hR);
    const hL = new THREE.Mesh(hStab, hullMat);
    hL.scale.x = -1;
    hL.position.set(-0.5, 0.3, 3.6);
    root.add(hL);

    const vFinGeo = withTangents(makeTailFinGeometry(1.95, 1.45, 0.62, 0.5, 0.12));
    for (const side of [-1, 1]) {
      const vFin = new THREE.Mesh(vFinGeo, hullMat);
      vFin.position.set(side * 2.55, 0.35, 3.95);
      vFin.castShadow = true;
      root.add(vFin);
    }

    addNavLights(7.6, 0.25, 0.45);
    return { root, propellers, afterburners, hitRadius: 5.6 };
  }

  // 'stealth' gunship — Faceted Obsidian B-2 / YF-23 Blended Stealth Strike Wing
  const stealthSkin = createF35SkinTexture('#0d121c', '#2b3448', '#ef4444', maxAniso, '#171f2e', '#dc2626');
  const stealthNorm = createF35NormalMap(maxAniso);
  const stealthMat = new THREE.MeshPhysicalMaterial({
    map: stealthSkin,
    normalMap: stealthNorm,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.26,
    metalness: 0.78,
    clearcoat: 0.3,
    clearcoatRoughness: 0.24,
  });
  const edgeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.52,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.55,
    roughness: 0.06,
    metalness: 0.28,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9,
  });

  // Blended Chined Stealth Lifting-Body Hull
  const chineShape = new THREE.Shape();
  chineShape.moveTo(0, -4.9);
  chineShape.lineTo(0.85, -3.1);
  chineShape.lineTo(1.55, -0.6);
  chineShape.lineTo(1.45, 2.8);
  chineShape.lineTo(0.65, 3.8);
  chineShape.lineTo(0, 3.4);
  chineShape.lineTo(-0.65, 3.8);
  chineShape.lineTo(-1.45, 2.8);
  chineShape.lineTo(-1.55, -0.6);
  chineShape.lineTo(-0.85, -3.1);
  chineShape.closePath();

  const chineHullGeo = new THREE.ExtrudeGeometry(chineShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  chineHullGeo.rotateX(Math.PI / 2);
  withTangents(chineHullGeo);
  const chineHull = new THREE.Mesh(chineHullGeo, stealthMat);
  chineHull.position.y = 0.08;
  chineHull.castShadow = true;
  chineHull.receiveShadow = true;
  root.add(chineHull);

  // Sculpted Stealth Dorsal Spine
  const sPts = [
    new THREE.Vector2(0.0, -4.65),
    new THREE.Vector2(0.45, -3.0),
    new THREE.Vector2(0.76, -0.6),
    new THREE.Vector2(0.72, 1.8),
    new THREE.Vector2(0.42, 3.45),
    new THREE.Vector2(0.0, 3.45),
  ];
  const centerPodGeo = new THREE.LatheGeometry(sPts, 16);
  centerPodGeo.rotateX(-Math.PI / 2);
  centerPodGeo.scale(1.18, 0.62, 1.0);
  centerPodGeo.computeTangents();
  const centerPod = new THREE.Mesh(centerPodGeo, stealthMat);
  centerPod.castShadow = true;
  root.add(centerPod);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 12),
    visorMat,
  );
  visor.scale.set(0.95, 0.44, 2.45);
  visor.position.set(0, 0.34, -1.35);
  root.add(visor);

  const wingGeo = withTangents(makeWingGeometry(4.65, 3.55, 0.85, 2.6, 0.11));
  const wR = new THREE.Mesh(wingGeo, stealthMat);
  wR.position.set(0.95, 0, -0.85);
  wR.castShadow = true;
  wR.receiveShadow = true;
  root.add(wR);

  const wL = new THREE.Mesh(wingGeo, stealthMat);
  wL.scale.x = -1;
  wL.position.set(-0.95, 0, -0.85);
  wL.castShadow = true;
  wL.receiveShadow = true;
  root.add(wL);

  const vTailGeo = withTangents(makeTailFinGeometry(1.55, 1.45, 0.45, 0.9, 0.09));
  for (const side of [-1, 1]) {
    // Dorsal flush serrated stealth intake
    const dorsalIntake = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.24, 1.85),
      stealthMat,
    );
    dorsalIntake.position.set(side * 0.78, 0.22, -0.85);
    root.add(dorsalIntake);

    const intakeSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.22),
      intakeVoidMat,
    );
    intakeSlit.position.set(side * 0.78, 0.23, -1.78);
    root.add(intakeSlit);

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.09, 4.95),
      edgeAccentMat,
    );
    edge.position.set(side * 3.15, 0.02, 0.52);
    edge.rotation.y = side * 0.99;
    root.add(edge);

    const vTail = new THREE.Mesh(vTailGeo, stealthMat);
    vTail.position.set(side * 0.88, 0.18, 2.05);
    vTail.rotation.z = -side * 0.68;
    root.add(vTail);

    // Serrated Twin Stealth Exhaust Shroud + Ruby Burner
    const exhaustDeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.22, 0.85),
      nozzleDarkMat,
    );
    exhaustDeck.position.set(side * 0.55, 0.04, 3.55);
    root.add(exhaustDeck);

    const b = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 1.85, 10),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    b.rotation.x = Math.PI / 2;
    b.position.set(side * 0.55, 0.02, 4.75);
    root.add(b);
    afterburners.push(b);
  }

  addNavLights(5.55, 0.0, 2.05);
  return { root, propellers, afterburners, hitRadius: 4.1 };
}

export function buildAirbase(maxAniso: number): AirbaseRig {
  const root = new THREE.Group();
  root.position.y = PLATEAU_Y;

  const runwayTex = createRunwayTexture(maxAniso);
  const concreteTex = createConcreteTexture(maxAniso);
  const concreteNorm = createConcreteNormalMap(maxAniso);
  const corrugatedTex = createCorrugatedSteelTexture(maxAniso);
  const corrugatedNorm = createCorrugatedSteelNormalMap(maxAniso);
  const fuelTankTex = createFuelTankTexture(maxAniso);

  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    normalMap: concreteNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const corrugatedMat = new THREE.MeshPhysicalMaterial({
    map: corrugatedTex,
    normalMap: corrugatedNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x64748b,
    roughness: 0.44,
    metalness: 0.68,
    clearcoat: 0.16,
    clearcoatRoughness: 0.35,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.72,
  });
  const hangarInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.9,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.42,
    metalness: 0.38,
  });
  const hazardStripeMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.5,
    metalness: 0.25,
  });
  const taxiYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.75,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const bunkerMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    normalMap: concreteNorm,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0x475569,
    roughness: 0.78,
    metalness: 0.2,
  });
  const radarLatticeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.38,
    metalness: 0.78,
  });

  // Main Concrete Apron Foundation sitting flush on plateau
  const apronGeo = withTangents(new THREE.BoxGeometry(110, 0.45, 166));
  const apron = new THREE.Mesh(apronGeo, concreteMat);
  apron.position.set(0, -0.1, 0);
  apron.receiveShadow = true;
  root.add(apron);

  // Taxiway Spurs & Painted Yellow Hold-Short / Apron Guide Lines
  for (const tz of [-42, 0, 34]) {
    const guideLine = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.04, 0.42),
      taxiYellowMat,
    );
    guideLine.position.set(8, 0.14, tz);
    root.add(guideLine);
  }
  const eastTaxiSpine = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.04, 118),
    taxiYellowMat,
  );
  eastTaxiSpine.position.set(6, 0.14, -4);
  root.add(eastTaxiSpine);

  for (const hz of [-70, 70]) {
    const holdShort = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.05, 0.48),
      taxiYellowMat,
    );
    holdShort.position.set(-14, 0.22, hz * 0.94);
    root.add(holdShort);
  }

  // Runway Deck
  const runwayMat = new THREE.MeshStandardMaterial({
    map: runwayTex,
    normalMap: concreteNorm,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.78,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const runwayGeo = withTangents(new THREE.BoxGeometry(24, 0.1, 154));
  const runway = new THREE.Mesh(runwayGeo, runwayMat);
  runway.position.set(-14, 0.18, 0);
  runway.receiveShadow = true;
  root.add(runway);

  // Carrier-Grade Arrestor Wires & Jet Blast Deflectors on Runway Ends
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.85,
  });
  for (const cz of [-52, -46, 46, 52]) {
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 22, 8),
      cableMat,
    );
    wire.rotation.z = Math.PI / 2;
    wire.position.set(-14, 0.26, cz);
    root.add(wire);
  }
  for (const [jbdZ, tilt] of [
    [-78.5, 0.45],
    [78.5, -0.45],
  ] as const) {
    const jbd = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1.5, 0.35),
      steelFrameMat,
    );
    jbd.position.set(-14, 0.65, jbdZ);
    jbd.rotation.x = tilt;
    jbd.castShadow = true;
    root.add(jbd);
  }

  // Runway Edge Beacon Lights + Ground Housings
  const beaconLights: THREE.Mesh[] = [];
  const lightGeo = new THREE.SphereGeometry(0.4, 8, 8);
  const housingGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.32, 8);
  const amberLightMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  for (let z = -70; z <= 70; z += 17.5) {
    for (const sx of [-26.5, -1.5]) {
      const housing = new THREE.Mesh(housingGeo, steelFrameMat);
      housing.position.set(sx, 0.28, z);
      root.add(housing);

      const m = new THREE.Mesh(
        lightGeo,
        Math.abs(z) === 70 ? greenLightMat : amberLightMat,
      );
      m.position.set(sx, 0.56, z);
      root.add(m);
      beaconLights.push(m);
    }
  }

  // Precision Approach Path Indicator (PAPI) Light Racks near both Runway Thresholds
  const papiRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const papiWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (const pz of [-63, 63]) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.35, 0.65),
      steelFrameMat,
    );
    bar.position.set(-29.2, 0.32, pz);
    root.add(bar);
    for (let k = 0; k < 4; k++) {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 6, 6),
        k < 2 ? papiRedMat : papiWhiteMat,
      );
      lamp.position.set(-27.6 - k * 1.05, 0.58, pz);
      root.add(lamp);
      beaconLights.push(lamp);
    }
  }

  // Central Command Bunker + Detailed ATC Observation Tower
  const bunkerBase = new THREE.Mesh(
    withTangents(new THREE.CylinderGeometry(11, 13.5, 6.5, 8)),
    bunkerMat,
  );
  bunkerBase.position.set(26, 3.25, 0);
  bunkerBase.castShadow = true;
  bunkerBase.receiveShadow = true;
  root.add(bunkerBase);

  // Blast Door Entry & Concrete Collar on Command Bunker
  const bunkerDoor = new THREE.Mesh(
    withTangents(new THREE.BoxGeometry(0.8, 4.2, 5.4)),
    corrugatedMat,
  );
  bunkerDoor.position.set(14.8, 2.1, 0);
  root.add(bunkerDoor);

  const bunkerDeck = new THREE.Mesh(
    withTangents(new THREE.CylinderGeometry(8.4, 9.8, 3.5, 8)),
    concreteMat,
  );
  bunkerDeck.position.set(26, 8.2, 0);
  bunkerDeck.castShadow = true;
  root.add(bunkerDeck);

  // Observation Catwalk Guardrail Ring
  const catwalk = new THREE.Mesh(
    new THREE.CylinderGeometry(8.9, 8.9, 0.3, 12),
    steelFrameMat,
  );
  catwalk.position.set(26, 9.85, 0);
  root.add(catwalk);

  // Warm Glowing Interior ATC Control Desk & Displays visible through Cab Glass
  const consoleGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const atcCore = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.2, 1.3, 10),
    steelFrameMat,
  );
  atcCore.position.set(26, 10.65, 0);
  root.add(atcCore);
  const atcScreenRing = new THREE.Mesh(
    new THREE.CylinderGeometry(4.32, 4.32, 0.52, 10),
    consoleGlowMat,
  );
  atcScreenRing.position.set(26, 11.15, 0);
  root.add(atcScreenRing);

  const towerGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(7.0, 6.2, 3.2, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.38,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    }),
  );
  towerGlass.position.set(26, 11.4, 0);
  root.add(towerGlass);

  // Vertical Steel Window Mullions around the ATC Cab
  for (let m = 0; m < 12; m++) {
    const a = (m / 12) * Math.PI * 2;
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 3.3, 0.28),
      steelFrameMat,
    );
    mullion.position.set(26 + Math.cos(a) * 6.65, 11.4, Math.sin(a) * 6.65);
    mullion.rotation.y = -a;
    mullion.rotation.z = -0.24;
    root.add(mullion);
  }

  const towerRoof = new THREE.Mesh(
    withTangents(new THREE.CylinderGeometry(7.4, 7.8, 1.1, 12)),
    bunkerMat,
  );
  towerRoof.position.set(26, 13.4, 0);
  towerRoof.castShadow = true;
  root.add(towerRoof);

  // Rooftop Satcom Radome & Whip Comms Antennas
  const radome = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 14, 10),
    radarLatticeMat,
  );
  radome.position.set(22.2, 14.9, 3.2);
  radome.castShadow = true;
  root.add(radome);
  for (const [ax, az, h] of [
    [29.5, -3.2, 4.5],
    [29.8, 2.8, 3.8],
  ]) {
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.12, h, 6),
      radarLatticeMat,
    );
    antenna.position.set(ax, 13.95 + h * 0.5, az);
    root.add(antenna);
  }

  // Rotating Parabolic Lattice Radar Dish Assembly
  const radarDish = new THREE.Group();
  radarDish.position.set(26, 14.3, 0);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.78, 3.2, 10),
    steelFrameMat,
  );
  mast.position.y = 1.6;
  radarDish.add(mast);

  const yoke = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.65, 1.1),
    accentMat,
  );
  yoke.position.y = 3.1;
  radarDish.add(yoke);

  // Concave Parabolic Dish Array + Cross-Bracing + Feed Horn
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.55, 0.16),
      radarLatticeMat,
    );
    const xPos = i * 1.1;
    const curveZ = -0.055 * xPos * xPos;
    slat.position.set(xPos, 3.8, curveZ);
    slat.rotation.y = -xPos * 0.11;
    slat.castShadow = true;
    radarDish.add(slat);
  }
  const radarBoom = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 0.28, 0.34),
    accentMat,
  );
  radarBoom.position.y = 3.8;
  radarDish.add(radarBoom);
  const feedHorn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.24, 1.8, 8),
    steelFrameMat,
  );
  feedHorn.rotation.x = Math.PI / 2;
  feedHorn.position.set(0, 3.8, 0.9);
  radarDish.add(feedHorn);
  root.add(radarDish);

  // Two Corrugated Steel Arched Aircraft Hangars with Lit Interiors & Blast Doors
  const hangarShape = new THREE.Shape();
  hangarShape.moveTo(-11, 0);
  hangarShape.lineTo(-11, 5.5);
  hangarShape.absarc(0, 5.5, 11, Math.PI, 0, true);
  hangarShape.lineTo(11, 0);
  hangarShape.lineTo(9.2, 0);
  hangarShape.lineTo(9.2, 5.5);
  hangarShape.absarc(0, 5.5, 9.2, 0, Math.PI, false);
  hangarShape.lineTo(-9.2, 0);
  hangarShape.closePath();

  const hangarGeo = withTangents(
    new THREE.ExtrudeGeometry(hangarShape, {
      depth: 26,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.2,
      bevelSegments: 2,
    }),
  );
  const archRibGeo = new THREE.TorusGeometry(10.85, 0.28, 6, 20, Math.PI);
  const bayLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (const hz of [-42, 34]) {
    const hangarGroup = new THREE.Group();
    hangarGroup.position.set(24, 0, hz);
    hangarGroup.rotation.y = -Math.PI / 2;

    const shell = new THREE.Mesh(hangarGeo, corrugatedMat);
    shell.castShadow = true;
    shell.receiveShadow = true;
    hangarGroup.add(shell);

    // Exterior Steel Reinforcement Arch Ribs + Rooftop Vents
    for (const rz of [2.5, 9.5, 16.5, 23.5]) {
      const rib = new THREE.Mesh(archRibGeo, steelFrameMat);
      rib.position.set(0, 5.5, rz);
      hangarGroup.add(rib);

      const vent = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.72, 0.85, 10),
        steelFrameMat,
      );
      vent.position.set(0, 16.6, rz);
      hangarGroup.add(vent);
    }

    // Recessed Dark Bay Interior, Rear Blast Wall, Open Sliding Doors & Overhead Lights
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(19.2, 14.5, 0.8),
      hangarInteriorMat,
    );
    backWall.position.set(0, 7.25, 25.4);
    hangarGroup.add(backWall);

    const bayFloor = new THREE.Mesh(
      new THREE.BoxGeometry(19.0, 0.14, 25.5),
      concreteMat,
    );
    bayFloor.position.set(0, 0.1, 13);
    bayFloor.receiveShadow = true;
    hangarGroup.add(bayFloor);

    for (const side of [-1, 1]) {
      const doorLeaf = new THREE.Mesh(
        withTangents(new THREE.BoxGeometry(1.1, 9.8, 5.5)),
        corrugatedMat,
      );
      doorLeaf.position.set(side * 9.8, 4.9, 1.5);
      doorLeaf.castShadow = true;
      hangarGroup.add(doorLeaf);

      const hazardPillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 5.4, 0.65),
        hazardStripeMat,
      );
      hazardPillar.position.set(side * 10.6, 2.7, -0.15);
      hangarGroup.add(hazardPillar);
    }

    for (const lz of [6, 13, 20]) {
      const lampBar = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.22, 0.65),
        bayLightMat,
      );
      lampBar.position.set(0, 13.6, lz);
      hangarGroup.add(lampBar);
    }

    root.add(hangarGroup);
  }

  // JP-8 Aviation Fuel Silos + Containment Berm + Manifold Piping
  const tankMat = new THREE.MeshPhysicalMaterial({
    map: fuelTankTex,
    normalMap: concreteNorm,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.42,
    metalness: 0.55,
    clearcoat: 0.15,
  });
  // Concrete containment dike
  for (const [bx, bz, bw, bd] of [
    [-40, -41.5, 13, 0.8],
    [-40, -0.5, 13, 0.8],
    [-46.2, -21, 0.8, 41.8],
    [-33.8, -21, 0.8, 41.8],
  ]) {
    const berm = new THREE.Mesh(
      withTangents(new THREE.BoxGeometry(bw, 1.35, bd)),
      concreteMat,
    );
    berm.position.set(bx, 0.68, bz);
    berm.castShadow = true;
    berm.receiveShadow = true;
    root.add(berm);
  }
  const pipeHeader = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 30, 8),
    accentMat,
  );
  pipeHeader.rotation.x = Math.PI / 2;
  pipeHeader.position.set(-35.2, 9.6, -21);
  root.add(pipeHeader);

  for (let i = 0; i < 3; i++) {
    const sz = -34 + i * 13;
    const silo = new THREE.Mesh(
      withTangents(new THREE.CylinderGeometry(4.2, 4.2, 9.5, 20)),
      tankMat,
    );
    silo.position.set(-40, 4.75, sz);
    silo.castShadow = true;
    silo.receiveShadow = true;
    root.add(silo);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      accentMat,
    );
    cap.position.set(-40, 9.5, sz);
    cap.castShadow = true;
    root.add(cap);

    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 9.6, 8),
      steelFrameMat,
    );
    riser.position.set(-35.2, 4.8, sz);
    root.add(riser);
  }

  // North Runway Overrun Apron & Approach Pad inside the central plateau
  const dock = new THREE.Mesh(
    withTangents(new THREE.BoxGeometry(14, 0.9, 24)),
    concreteMat,
  );
  dock.position.set(-14, -0.39, -89);
  dock.receiveShadow = true;
  root.add(dock);

  // Parked Tactical Oshkosh-Style Fuel Tankers & Support Trucks by the Hangars
  const truckBodyMat = new THREE.MeshStandardMaterial({
    color: 0x4d5d42,
    roughness: 0.62,
    metalness: 0.28,
  });
  const truckTankMat = new THREE.MeshPhysicalMaterial({
    map: fuelTankTex,
    color: 0xd6d3d1,
    roughness: 0.38,
    metalness: 0.58,
  });
  const truckGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.88,
    metalness: 0.1,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

  for (const [tx, tz, rotY] of [
    [10, -24, 0.2],
    [12, 22, -0.35],
    [-31, -18, 0.05],
  ]) {
    const truck = new THREE.Group();
    // Steel Chassis Frame & Bumper
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.45, 6.8),
      steelFrameMat,
    );
    chassis.position.y = 0.68;
    chassis.castShadow = true;
    truck.add(chassis);

    // Armored Forward Cab + Sloped Windshield + Headlights
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.55, 2.0),
      truckBodyMat,
    );
    cab.position.set(0, 1.48, -2.25);
    cab.castShadow = true;
    truck.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 0.62, 0.12),
      truckGlassMat,
    );
    windshield.position.set(0, 1.72, -3.26);
    windshield.rotation.x = 0.12;
    truck.add(windshield);

    for (const hx of [-0.78, 0.78]) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.08),
        headlightMat,
      );
      lamp.position.set(hx, 0.95, -3.28);
      truck.add(lamp);
    }

    // Cylindrical JP-8 Tanker Drum + Straps + Rear Pump Reel Cabinet
    const tankDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 3.6, 14),
      truckTankMat,
    );
    tankDrum.rotation.x = Math.PI / 2;
    tankDrum.position.set(0, 1.75, 0.72);
    tankDrum.castShadow = true;
    truck.add(tankDrum);

    for (const sz of [-0.4, 0.72, 1.85]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.97, 0.045, 6, 16),
        steelFrameMat,
      );
      band.position.set(0, 1.75, sz);
      truck.add(band);
    }

    const hoseBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.25, 0.85),
      truckBodyMat,
    );
    hoseBox.position.set(0, 1.45, 2.95);
    hoseBox.castShadow = true;
    truck.add(hoseBox);

    for (const wz of [-2.05, 0.45, 2.15]) {
      for (const wx of [-1.22, 1.22]) {
        const w = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 0.42, 12),
          wheelMat,
        );
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.5, wz);
        truck.add(w);
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.45, 8),
          steelFrameMat,
        );
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.5, wz);
        truck.add(hub);
      }
    }
    truck.position.set(tx, 0.12, tz);
    truck.rotation.y = rotY;
    root.add(truck);
  }

  // Guard Watchtowers (4-legged Cross-Braced Lattice Towers) + Red Obstruction Beacons
  // IMPORTANT: Push the two red watchtower beacons LAST into `beaconLights` so Engine blinking check (idx >= length - 2) stays exact!
  const obsMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const [wx, wz] of [
    [-46, 56],
    [46, -64],
  ]) {
    const towerGrp = new THREE.Group();
    towerGrp.position.set(wx, 0, wz);

    // Concrete Pier Pad
    const pad = new THREE.Mesh(
      withTangents(new THREE.BoxGeometry(5.8, 0.6, 5.8)),
      concreteMat,
    );
    pad.position.y = 0.3;
    pad.receiveShadow = true;
    towerGrp.add(pad);

    // 4 Tapered Corner Steel Legs
    for (const lx of [-1, 1]) {
      for (const lz of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.28, 13.8, 8),
          steelFrameMat,
        );
        leg.position.set(lx * 1.48, 7.0, lz * 1.48);
        leg.rotation.z = lx * 0.055;
        leg.rotation.x = -lz * 0.055;
        leg.castShadow = true;
        towerGrp.add(leg);
      }
    }

    // Horizontal Bracing Tiers
    for (const by of [3.5, 7.0, 10.5]) {
      const tScale = 1 - (by / 14) * 0.34;
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(3.4 * tScale, 0.2, 3.4 * tScale),
        steelFrameMat,
      );
      brace.position.y = by;
      towerGrp.add(brace);
    }

    // Armored Guard Pod + Glass Observation Windows + Roof + Searchlight
    const pod = new THREE.Mesh(
      withTangents(new THREE.CylinderGeometry(3.1, 2.5, 2.3, 8)),
      corrugatedMat,
    );
    pod.position.y = 14.7;
    pod.castShadow = true;
    towerGrp.add(pod);

    const glassBand = new THREE.Mesh(
      new THREE.CylinderGeometry(3.16, 3.04, 0.85, 8),
      towerGlass.material,
    );
    glassBand.position.y = 15.15;
    towerGrp.add(glassBand);

    const capRoof = new THREE.Mesh(
      new THREE.ConeGeometry(3.45, 1.15, 8),
      steelFrameMat,
    );
    capRoof.position.y = 16.4;
    capRoof.castShadow = true;
    towerGrp.add(capRoof);

    root.add(towerGrp);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), obsMat);
    beacon.position.set(wx, 17.25, wz);
    root.add(beacon);
    beaconLights.push(beacon);
  }

  // Glowing Repair & Rearm Island Rings above Runway
  const rearmBeaconGroup = new THREE.Group();
  rearmBeaconGroup.position.set(-14, 22.5, 0);
  const rearmRings: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const rz of [-18, 0, 18]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.48, 10, 32), ringMat);
    ring.position.z = rz;
    rearmBeaconGroup.add(ring);
    rearmRings.push(ring);
  }
  root.add(rearmBeaconGroup);

  return { root, radarDish, rearmBeaconGroup, rearmRings, beaconLights };
}

export interface DestructibleObstacle {
  id: number;
  kind: 'tree' | 'rock';
  species: 'pine' | 'broadleaf' | 'palm' | 'rock';
  x: number;
  y: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  meshes: THREE.InstancedMesh[];
  instanceIndex: number;
  origMatrix: THREE.Matrix4;
  broken: boolean;
}

export interface TreeSpeciesBreakGeos {
  snapX: number;
  snapY: number;
  snapZ: number;
  stumpTrunk: THREE.BufferGeometry;
  stumpSplinters: THREE.BufferGeometry;
  upperTrunk: THREE.BufferGeometry;
  upperSplinters: THREE.BufferGeometry;
  upperCrown: THREE.BufferGeometry;
  crownBaseHex: number;
  trunkMat: THREE.MeshStandardMaterial;
  crownMat: THREE.MeshStandardMaterial;
  tipHeight: number;
}

export interface TreeBreakAssets {
  pine: TreeSpeciesBreakGeos;
  broadleaf: TreeSpeciesBreakGeos;
  palm: TreeSpeciesBreakGeos;
  heartwoodMat: THREE.MeshStandardMaterial;
  barkMat: THREE.MeshStandardMaterial;
  palmTrunkMat: THREE.MeshStandardMaterial;
  leafSprigMat: THREE.MeshStandardMaterial;
  palmFrondMat: THREE.MeshStandardMaterial;
  splinterGeo: THREE.BufferGeometry;
  barkShardGeo: THREE.BufferGeometry;
  branchGeo: THREE.BufferGeometry;
  leafSprigGeo: THREE.BufferGeometry;
  frondBladeGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export function buildEnvironment(
  scene: THREE.Scene,
  maxAniso: number,
): {
  clouds: THREE.InstancedMesh;
  cloudMat: THREE.MeshBasicMaterial;
  ocean: THREE.Mesh;
  oceanUniforms: { uTime: { value: number } };
  oceanEnvUniforms: {
    uDeepColor: { value: THREE.Color };
    uReefColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  obstacles: DestructibleObstacle[];
  treeAssets: TreeBreakAssets;
  sunHaloMat: THREE.SpriteMaterial;
  starsPoints: THREE.Points;
  starsMat: THREE.PointsMaterial;
} {
  const terrainTex = createTerrainTexture(maxAniso);
  const terrainNorm = createTerrainNormalMap(maxAniso);
  const waterNorm = createWaterNormalMap(maxAniso);
  const barkTex = createBarkTexture(maxAniso);
  const barkNorm = createBarkNormalMap(maxAniso);
  const foliageTex = createFoliageTexture(maxAniso);
  const leafSprigTex = createLeafSprigTexture(maxAniso);
  const heartwoodTex = createHeartwoodTexture(maxAniso);
  const palmFrondTex = createPalmFrondTexture(maxAniso);
  const rockTex = createRockTexture(maxAniso);
  const rockNorm = createRockNormalMap(maxAniso);
  const cloudPuffTex = createCloudPuffTexture();

  // 0. Glowing Solar/Lunar Disc + Atmospheric Halo & Night Starfield Dome
  const sunHaloMat = new THREE.SpriteMaterial({
    map: createParticleGlowTexture(),
    color: 0xfff3d1,
    transparent: true,
    opacity: 0.95,
    fog: false,
    depthWrite: false,
  });
  const sunHalo = new THREE.Sprite(sunHaloMat);
  sunHalo.position.set(1120, 1440, 800);
  sunHalo.scale.set(420, 420, 1);
  scene.add(sunHalo);

  // Night Starfield Dome
  const starCount = 950;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const sColor = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const u = ((i * 0.61803398875) % 1);
    const v = ((i * 0.38196601125 + 0.13) % 1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(0.08 + v * 0.92); // Upper sky dome
    const r = 2240;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = i % 5 === 0 ? 0.62 : i % 7 === 0 ? 0.11 : 0.58;
    const sat = i % 5 === 0 ? 0.55 : i % 7 === 0 ? 0.35 : 0.08;
    sColor.setHSL(tint, sat, 0.78 + (i % 4) * 0.06);
    starColors[i * 3] = sColor.r;
    starColors[i * 3 + 1] = sColor.g;
    starColors[i * 3 + 2] = sColor.b;
  }
  const starsGeo = new THREE.BufferGeometry();
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starsGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starsMat = new THREE.PointsMaterial({
    size: 9.5,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const starsPoints = new THREE.Points(starsGeo, starsMat);
  scene.add(starsPoints);

  // 1. High-Res Slope-Aware 360° Volcanic Island Terrain (wet shore, beach sand, turf, exposed cliff basalt)
  const terrainGeo = new THREE.PlaneGeometry(2100, 2100, 220, 220);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();

  const normAttr = terrainGeo.attributes.normal;
  const colors = new Float32Array(posAttr.count * 3);
  const cReef = new THREE.Color(0x22686e);
  const cWetSand = new THREE.Color(0x9e8760);
  const cSand = new THREE.Color(0xd5bf91);
  const cGrass = new THREE.Color(0x466337);
  const cLush = new THREE.Color(0x37522c);
  const cRock = new THREE.Color(0x4a4847);
  const cRidge = new THREE.Color(0x63605d);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const ny = normAttr.getY(i);
    const steepRock = THREE.MathUtils.smoothstep(0.88 - ny, 0.0, 0.26);

    if (vy < 0.05) {
      tmpColor.copy(cReef).lerp(cWetSand, THREE.MathUtils.clamp((vy + 3) / 3.05, 0, 1));
    } else if (vy < 0.85) {
      tmpColor.copy(cWetSand).lerp(cSand, THREE.MathUtils.smoothstep(vy, 0.05, 0.85));
    } else if (vy < 2.9) {
      tmpColor.copy(cSand).lerp(cGrass, THREE.MathUtils.smoothstep(vy, 0.9, 2.9));
    } else {
      const grassVar = 0.5 + 0.5 * Math.sin(vx * 0.045 + vz * 0.038);
      tmpColor.copy(cGrass).lerp(cLush, grassVar * 0.75);
      const altRock = THREE.MathUtils.smoothstep(vy, 13, 27);
      const rockMix = Math.max(altRock, steepRock);
      tmpColor.lerp(cRock, rockMix);
      if (vy > 28) {
        tmpColor.lerp(cRidge, THREE.MathUtils.smoothstep(vy, 28, 44) * 0.65);
      }
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeTangents();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    normalMap: terrainNorm,
    normalScale: new THREE.Vector2(0.95, 0.95),
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });
  terrainMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWorldPos;
        varying vec3 vTerrWorldNorm;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTerrWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWorldPos;
        varying vec3 vTerrWorldNorm;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float cliffFactor = 1.0 - smoothstep(0.58, 0.84, vTerrWorldNorm.y);
        float strata = sin(vTerrWorldPos.y * 1.85 + sin(vTerrWorldPos.x * 0.06 + vTerrWorldPos.z * 0.05) * 2.2) * 0.5 + 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.76 + strata * 0.34), cliffFactor * 0.85);
        float wetShore = 1.0 - smoothstep(0.0, 1.05, vTerrWorldPos.y);
        diffuseColor.rgb *= mix(1.0, 0.72, wetShore);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wetGloss = 1.0 - smoothstep(0.0, 0.95, vTerrWorldPos.y);
        roughnessFactor = mix(roughnessFactor, 0.24, wetGloss * 0.85);`,
      );
  };
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Dynamic PBR Ocean with 4-Wave Swell, Fresnel Sky Reflection, Sun Glint & Shoreline Surf
  const oceanGeo = new THREE.PlaneGeometry(4600, 4600, 160, 160);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position;
  const shoreAttr = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    const gh = groundHeightAt(ox, oz);
    shoreAttr[i] = THREE.MathUtils.clamp(1 - Math.abs(gh) / 5.5, 0, 1);
  }
  oceanGeo.setAttribute('aShore', new THREE.BufferAttribute(shoreAttr, 1));

  const oceanUniforms = { uTime: { value: 0 } };
  const oceanEnvUniforms = {
    uDeepColor: { value: new THREE.Color(0x042b47) },
    uReefColor: { value: new THREE.Color(0x147b82) },
    uSkyColor: { value: new THREE.Color(0x8ec5ea) },
    uSunColor: { value: new THREE.Color(0xfff1d6) },
    uSunDir: { value: new THREE.Vector3(165, 220, 120).normalize() },
  };
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b4b6e,
    normalMap: waterNorm,
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughness: 0.1,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.333,
  });

  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.uniforms.uDeepColor = oceanEnvUniforms.uDeepColor;
    shader.uniforms.uReefColor = oceanEnvUniforms.uReefColor;
    shader.uniforms.uSkyColor = oceanEnvUniforms.uSkyColor;
    shader.uniforms.uSunColor = oceanEnvUniforms.uSunColor;
    shader.uniforms.uSunDir = oceanEnvUniforms.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aShore;
        uniform float uTime;
        varying float vShore;
        varying vec3 vOceanWorldPos;
        varying vec3 vWaveNorm;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float w1x = cos(position.x * 0.035 + uTime * 1.45) * 0.035 * 0.68;
        float w1z = sin(position.z * 0.042 + uTime * 1.15) * 0.042 * 0.56;
        float w2d = cos((position.x + position.z) * 0.068 - uTime * 1.85) * 0.068 * 0.34;
        float w3d = cos((position.x * 0.12 - position.z * 0.09) + uTime * 2.35) * 0.11 * 0.18;
        objectNormal = normalize(vec3(-(w1x + w2d + w3d), 1.0, -(w1z + w2d - w3d)));
        vWaveNorm = objectNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vShore = aShore;
        float swell =
          sin(position.x * 0.035 + uTime * 1.45) * 0.68 +
          cos(position.z * 0.042 + uTime * 1.15) * 0.56 +
          sin((position.x + position.z) * 0.068 - uTime * 1.85) * 0.34 +
          sin((position.x * 0.12 - position.z * 0.09) + uTime * 2.35) * 0.18;
        transformed.y += swell * (1.0 - aShore * 0.65);
        vOceanWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uReefColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying float vShore;
        varying vec3 vOceanWorldPos;
        varying vec3 vWaveNorm;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 baseOcean = mix(uDeepColor, uReefColor, smoothstep(0.05, 0.85, vShore));
        vec3 viewDirW = normalize(cameraPosition - vOceanWorldPos);
        vec3 nW = normalize(vWaveNorm);
        float fresnel = pow(1.0 - clamp(dot(nW, viewDirW), 0.0, 1.0), 4.0);
        diffuseColor.rgb = mix(baseOcean, uSkyColor, fresnel * 0.62);

        // Animated coastal breaker & surf foam
        float surfWave = sin(vShore * 24.0 - uTime * 3.4 + sin(vOceanWorldPos.x * 0.085 + vOceanWorldPos.z * 0.075) * 2.2);
        float foam = smoothstep(0.58, 0.96, vShore) * smoothstep(0.2, 0.86, surfWave);
        float crestFoam = (1.0 - smoothstep(0.95, 0.992, nW.y)) * 0.16;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 0.99), clamp(foam * 0.78 + crestFoam, 0.0, 0.85));

        // Crisp sun specular sparkle on wave crests
        vec3 halfDir = normalize(uSunDir + viewDirW);
        float spec = pow(max(dot(nW, halfDir), 0.0), 140.0);
        diffuseColor.rgb += uSunColor * spec * 0.75;`,
      );
  };

  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, 0, 0);
  ocean.receiveShadow = true;
  scene.add(ocean);

  // 3. Textured Multi-Species Island Forest (Conifers + Broadleaf + Curved Feathered Palms)
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const buildPineParts = (): {
    trunk: THREE.BufferGeometry;
    crown: THREE.BufferGeometry;
  } => {
    const tParts: THREE.BufferGeometry[] = [];
    const rootFlare = new THREE.CylinderGeometry(0.42, 0.88, 1.4, 8);
    rootFlare.translate(0, 0.7, 0);
    tParts.push(rootFlare.toNonIndexed());

    const mainTrunk = new THREE.CylinderGeometry(0.15, 0.44, 6.2, 8);
    mainTrunk.translate(0, 3.4, 0);
    tParts.push(mainTrunk.toNonIndexed());

    for (const [bx, by, bz, rz] of [
      [-0.45, 3.6, 0.15, 0.65],
      [0.42, 4.7, -0.15, -0.62],
    ]) {
      const branch = new THREE.CylinderGeometry(0.06, 0.14, 1.45, 6);
      branch.rotateZ(rz);
      branch.translate(bx, by, bz);
      tParts.push(branch.toNonIndexed());
    }

    const cParts: THREE.BufferGeometry[] = [];
    const tiers: [number, number, number, number, number][] = [
      [3.7, 3.25, 2.8, 0.14, -0.1],
      [5.2, 2.75, 2.65, -0.12, 0.14],
      [6.65, 2.25, 2.45, 0.1, 0.08],
      [7.95, 1.72, 2.15, -0.08, -0.1],
      [9.15, 1.15, 1.9, 0.02, 0.02],
    ];
    tiers.forEach(([ty, rad, ht, ox, oz], ti) => {
      const cone = new THREE.ConeGeometry(rad, ht, 11, 2);
      const pos = cone.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const r = Math.hypot(vx, vz);
        if (r > 0.05) {
          const ang = Math.atan2(vz, vx);
          const wave =
            0.84 +
            0.24 * Math.sin(ang * 4 + ti * 1.9) +
            0.12 * Math.cos(ang * 7 - ti);
          pos.setX(i, vx * wave);
          pos.setZ(i, vz * wave);
          pos.setY(i, vy - (r / rad) * 0.45);
        }
      }
      cone.computeVertexNormals();
      cone.translate(ox, ty, oz);
      cParts.push(cone.toNonIndexed());
    });

    return {
      trunk: withTangents(mergeGeometries(tParts)!),
      crown: mergeGeometries(cParts)!,
    };
  };

  const buildBroadleafParts = (): {
    trunk: THREE.BufferGeometry;
    crown: THREE.BufferGeometry;
  } => {
    const tParts: THREE.BufferGeometry[] = [];
    const base = new THREE.CylinderGeometry(0.44, 0.85, 3.2, 8);
    base.translate(0, 1.6, 0);
    tParts.push(base.toNonIndexed());

    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.3;
      const limb = new THREE.CylinderGeometry(0.15, 0.3, 2.7, 6);
      limb.translate(0, 1.35, 0);
      limb.rotateZ(0.42);
      limb.rotateY(a);
      limb.translate(0, 2.7, 0);
      tParts.push(limb.toNonIndexed());
    }

    const cParts: THREE.BufferGeometry[] = [];
    const lobes: [number, number, number, number][] = [
      [0, 6.2, 0, 2.35],
      [1.45, 5.4, 0.65, 1.85],
      [-1.4, 5.5, 0.5, 1.9],
      [0.2, 5.3, -1.45, 1.85],
      [0.85, 6.75, -0.55, 1.55],
      [-0.75, 6.65, 0.7, 1.5],
    ];
    lobes.forEach(([lx, ly, lz, lr], li) => {
      const blob = new THREE.IcosahedronGeometry(lr, 1);
      const pos = blob.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n =
          0.9 +
          0.14 * Math.sin(vx * 2.1 + li) * Math.cos(vz * 2.3 - vy);
        pos.setXYZ(i, vx * n, vy * n * 0.78, vz * n);
      }
      blob.computeVertexNormals();
      blob.translate(lx, ly, lz);
      cParts.push(blob.toNonIndexed());
    });

    return {
      trunk: withTangents(mergeGeometries(tParts)!),
      crown: mergeGeometries(cParts)!,
    };
  };

  const obstacles: DestructibleObstacle[] = [];
  let nextObstacleId = 1;

  const pineGeo = buildPineParts();
  const pineCount = 480;
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    normalMap: barkNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0x8f745a,
    roughness: 0.94,
    metalness: 0.02,
  });
  const pineLeafMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0x4b874f,
    roughness: 0.84,
    metalness: 0.02,
  });
  const pineTrunks = new THREE.InstancedMesh(pineGeo.trunk, barkMat, pineCount);
  const pineCrowns = new THREE.InstancedMesh(pineGeo.crown, pineLeafMat, pineCount);
  pineCrowns.castShadow = true;

  let placed = 0;
  let attempt = 0;
  while (placed < pineCount && attempt < 4200) {
    attempt++;
    const angle = (attempt * 2.39996) % (Math.PI * 2);
    const radius = 118 + ((attempt * 29.3) % 445);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const ty = groundHeightAt(tx, tz);
    if (ty < 3.0 || ty > 40) continue;

    const s = 0.82 + ((attempt * 13) % 34) * 0.01;
    dummy.position.set(tx, ty - 0.2, tz);
    dummy.rotation.set(
      ((attempt % 5) - 2) * 0.025,
      attempt * 0.7,
      ((attempt % 7) - 3) * 0.02,
    );
    dummy.scale.set(
      s * (0.94 + (attempt % 3) * 0.06),
      s,
      s * (0.94 + ((attempt + 1) % 3) * 0.06),
    );
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(placed, dummy.matrix);
    pineCrowns.setMatrixAt(placed, dummy.matrix);

    obstacles.push({
      id: nextObstacleId++,
      kind: 'tree',
      species: 'pine',
      x: tx,
      y: ty - 0.2,
      z: tz,
      radius: 2.55 * s,
      minY: ty - 0.2,
      maxY: ty - 0.2 + 10.2 * s,
      meshes: [pineTrunks, pineCrowns],
      instanceIndex: placed,
      origMatrix: dummy.matrix.clone(),
      broken: false,
    });

    color.setHSL(
      0.32 + ((attempt % 7) - 3) * 0.014,
      0.24 + (attempt % 3) * 0.04,
      0.56 + (attempt % 5) * 0.04,
    );
    pineCrowns.setColorAt(placed, color);
    placed++;
  }
  pineTrunks.count = placed;
  pineCrowns.count = placed;
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineCrowns.instanceMatrix.needsUpdate = true;
  if (pineCrowns.instanceColor) pineCrowns.instanceColor.needsUpdate = true;
  pineTrunks.computeBoundingSphere();
  pineCrowns.computeBoundingSphere();
  scene.add(pineTrunks);
  scene.add(pineCrowns);

  const broadGeo = buildBroadleafParts();
  const broadCount = 260;
  const broadLeafMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0x5d9444,
    roughness: 0.82,
    metalness: 0.02,
  });
  const broadTrunks = new THREE.InstancedMesh(broadGeo.trunk, barkMat, broadCount);
  const broadCrowns = new THREE.InstancedMesh(
    broadGeo.crown,
    broadLeafMat,
    broadCount,
  );
  broadCrowns.castShadow = true;

  let bPlaced = 0;
  let bAttempt = 0;
  while (bPlaced < broadCount && bAttempt < 3200) {
    bAttempt++;
    const angle = (bAttempt * 1.83 + 0.9) % (Math.PI * 2);
    const radius = 120 + ((bAttempt * 37.7) % 410);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const ty = groundHeightAt(tx, tz);
    if (ty < 2.6 || ty > 28) continue;

    const s = 0.82 + ((bAttempt * 11) % 28) * 0.01;
    dummy.position.set(tx, ty - 0.18, tz);
    dummy.rotation.set(0, bAttempt * 1.13, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    broadTrunks.setMatrixAt(bPlaced, dummy.matrix);
    broadCrowns.setMatrixAt(bPlaced, dummy.matrix);

    obstacles.push({
      id: nextObstacleId++,
      kind: 'tree',
      species: 'broadleaf',
      x: tx,
      y: ty - 0.18,
      z: tz,
      radius: 2.8 * s,
      minY: ty - 0.18,
      maxY: ty - 0.18 + 8.5 * s,
      meshes: [broadTrunks, broadCrowns],
      instanceIndex: bPlaced,
      origMatrix: dummy.matrix.clone(),
      broken: false,
    });

    color.setHSL(
      0.27 + ((bAttempt % 6) - 2.5) * 0.015,
      0.26,
      0.58 + (bAttempt % 4) * 0.04,
    );
    broadCrowns.setColorAt(bPlaced, color);
    bPlaced++;
  }
  broadTrunks.count = bPlaced;
  broadCrowns.count = bPlaced;
  broadTrunks.instanceMatrix.needsUpdate = true;
  broadCrowns.instanceMatrix.needsUpdate = true;
  if (broadCrowns.instanceColor) broadCrowns.instanceColor.needsUpdate = true;
  broadTrunks.computeBoundingSphere();
  broadCrowns.computeBoundingSphere();
  scene.add(broadTrunks);
  scene.add(broadCrowns);

  // 3b. Curved Beachfront Coconut Palms with Feathered Alpha-Cutout Frond Blades
  const buildPalmParts = (): {
    trunk: THREE.BufferGeometry;
    crown: THREE.BufferGeometry;
  } => {
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.28, 2.0, 0.08),
      new THREE.Vector3(0.82, 4.2, 0.18),
      new THREE.Vector3(1.32, 6.4, 0.25),
    ]);
    const curvedTrunk = new THREE.TubeGeometry(trunkCurve, 14, 0.34, 8, false);
    const tPos = curvedTrunk.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const py = tPos.getY(i);
      const t = THREE.MathUtils.clamp(py / 6.4, 0, 1);
      const spine = trunkCurve.getPointAt(t);
      const taper = 1.25 - t * 0.68 + Math.sin(py * 9.5) * 0.035;
      tPos.setX(i, spine.x + (tPos.getX(i) - spine.x) * taper);
      tPos.setZ(i, spine.z + (tPos.getZ(i) - spine.z) * taper);
    }
    curvedTrunk.computeVertexNormals();

    const tParts: THREE.BufferGeometry[] = [curvedTrunk.toNonIndexed()];
    for (const [cx, cy, cz] of [
      [1.16, 6.22, 0.42],
      [1.48, 6.2, 0.14],
      [1.24, 6.18, 0.08],
    ]) {
      const nut = new THREE.SphereGeometry(0.24, 7, 6);
      nut.translate(cx, cy, cz);
      tParts.push(nut.toNonIndexed());
    }

    const frondParts: THREE.BufferGeometry[] = [];
    const frondCount = 10;
    for (let f = 0; f < frondCount; f++) {
      const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.16;
      const lift = f % 3 === 0 ? 0.55 : f % 3 === 1 ? 0.28 : 0.05;
      const frond = new THREE.PlaneGeometry(1.45, 3.35, 2, 5);
      // Orient plane flat in XZ extending from z=0 (petiole base) to z=3.35 (frond tip)
      frond.rotateX(-Math.PI / 2);
      frond.translate(0, 0, 1.675);
      const fPos = frond.attributes.position;
      for (let i = 0; i < fPos.count; i++) {
        const fx = fPos.getX(i);
        const fz = fPos.getZ(i);
        const s = THREE.MathUtils.clamp(fz / 3.35, 0, 1);
        // Parabolic tropical droop + slight V-crease along spine
        const archY = Math.sin(s * Math.PI * 0.72) * (0.65 + lift) - s * s * 1.15 - Math.abs(fx) * 0.18;
        fPos.setY(i, archY);
      }
      frond.computeVertexNormals();
      frond.rotateY(yaw);
      frond.translate(1.32, 6.42, 0.25);
      frondParts.push(frond.toNonIndexed());
    }

    return {
      trunk: withTangents(mergeGeometries(tParts)!),
      crown: mergeGeometries(frondParts)!,
    };
  };

  const palmGeo = buildPalmParts();
  const palmCount = 260;
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    normalMap: barkNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xa68967,
    roughness: 0.92,
  });
  const palmTrunks = new THREE.InstancedMesh(
    palmGeo.trunk,
    palmTrunkMat,
    palmCount,
  );

  const palmCrownMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
  });
  const palmCrowns = new THREE.InstancedMesh(
    palmGeo.crown,
    palmCrownMat,
    palmCount,
  );
  palmCrowns.castShadow = true;

  let pPlaced = 0;
  for (let i = 0; i < 3400 && pPlaced < palmCount; i++) {
    const a = i * 2.17;
    const r = 395 + ((i * 29.7) % 245);
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    const py = groundHeightAt(px, pz);
    if (py < 0.85 || py > 4.2) continue;

    const ps = 0.82 + (i % 5) * 0.11;
    dummy.position.set(px, py - 0.15, pz);
    dummy.rotation.set(0, i * 1.37, 0);
    dummy.scale.set(ps, ps, ps);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(pPlaced, dummy.matrix);
    palmCrowns.setMatrixAt(pPlaced, dummy.matrix);

    obstacles.push({
      id: nextObstacleId++,
      kind: 'tree',
      species: 'palm',
      x: px,
      y: py - 0.15,
      z: pz,
      radius: 2.85 * ps,
      minY: py - 0.15,
      maxY: py - 0.15 + 7.2 * ps,
      meshes: [palmTrunks, palmCrowns],
      instanceIndex: pPlaced,
      origMatrix: dummy.matrix.clone(),
      broken: false,
    });

    color.setHSL(0.28 + (i % 4) * 0.015, 0.25, 0.75 + (i % 3) * 0.06);
    palmCrowns.setColorAt(pPlaced, color);
    pPlaced++;
  }
  palmTrunks.count = pPlaced;
  palmCrowns.count = pPlaced;
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  if (palmCrowns.instanceColor) palmCrowns.instanceColor.needsUpdate = true;
  palmTrunks.computeBoundingSphere();
  palmCrowns.computeBoundingSphere();
  scene.add(palmTrunks);
  scene.add(palmCrowns);

  // 3c. Species-Accurate Splintered Stump, Falling Upper Tree & Debris Assets
  const heartwoodMat = new THREE.MeshStandardMaterial({
    map: heartwoodTex,
    color: 0xdab98e,
    roughness: 0.96,
    metalness: 0.0,
  });
  const leafSprigMat = new THREE.MeshStandardMaterial({
    map: leafSprigTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
  });

  const buildSplinterRing = (
    count: number,
    radius: number,
    yBase: number,
    dir: 1 | -1,
    centerX = 0,
    centerZ = 0,
  ): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    // Inner fractured core disc
    const cap = new THREE.CylinderGeometry(
      radius * 0.94,
      radius * 0.98,
      0.16,
      8,
    );
    cap.translate(centerX, yBase + dir * 0.05, centerZ);
    parts.push(cap.toNonIndexed());

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ((i % 2) * 0.16);
      const h = 0.42 + ((i * 37) % 10) * 0.075;
      const w = Math.max(0.08, radius * 0.32);
      const spike = new THREE.ConeGeometry(w, h, 4);
      if (dir === -1) {
        spike.rotateX(Math.PI);
      }
      spike.scale(0.65, 1, 1.3);
      spike.rotateY(ang);
      spike.rotateZ((Math.sin(i * 2.1) * 0.14) * dir);
      spike.translate(
        centerX + Math.cos(ang) * radius * 0.62,
        yBase + dir * (h * 0.46),
        centerZ + Math.sin(ang) * radius * 0.62,
      );
      parts.push(spike.toNonIndexed());
    }
    // Tall central jagged shard
    const core = new THREE.ConeGeometry(radius * 0.48, 0.95, 5);
    if (dir === -1) core.rotateX(Math.PI);
    core.translate(centerX + radius * 0.1, yBase + dir * 0.45, centerZ - radius * 0.08);
    parts.push(core.toNonIndexed());

    return mergeGeometries(parts)!;
  };

  // Pine break assets (snap at y = 2.05)
  const pineSnapY = 2.05;
  const pineStumpParts: THREE.BufferGeometry[] = [];
  const pRootFlare = new THREE.CylinderGeometry(0.42, 0.88, 1.4, 8);
  pRootFlare.translate(0, 0.7, 0);
  pineStumpParts.push(pRootFlare.toNonIndexed());
  const pStumpBody = new THREE.CylinderGeometry(0.36, 0.44, 0.85, 8);
  pStumpBody.translate(0, 1.66, 0);
  pineStumpParts.push(pStumpBody.toNonIndexed());
  const pineUpperTrunkParts: THREE.BufferGeometry[] = [];
  const pUpperCyl = new THREE.CylinderGeometry(0.15, 0.36, 4.45, 8);
  pUpperCyl.translate(0, 2.22, 0);
  pineUpperTrunkParts.push(pUpperCyl.toNonIndexed());
  for (const [bx, by, bz, rz] of [
    [-0.45, 3.6 - pineSnapY, 0.15, 0.65],
    [0.42, 4.7 - pineSnapY, -0.15, -0.62],
  ]) {
    const branch = new THREE.CylinderGeometry(0.06, 0.14, 1.45, 6);
    branch.rotateZ(rz);
    branch.translate(bx, by, bz);
    pineUpperTrunkParts.push(branch.toNonIndexed());
  }
  const pineUpperCrown = pineGeo.crown.clone();
  pineUpperCrown.translate(0, -pineSnapY, 0);

  // Broadleaf break assets (snap at y = 2.15)
  const broadSnapY = 2.15;
  const broadStumpBody = new THREE.CylinderGeometry(0.56, 0.85, 2.25, 8);
  broadStumpBody.translate(0, 1.12, 0);
  const broadUpperParts: THREE.BufferGeometry[] = [];
  const bUpperBase = new THREE.CylinderGeometry(0.44, 0.56, 1.15, 8);
  bUpperBase.translate(0, 0.57, 0);
  broadUpperParts.push(bUpperBase.toNonIndexed());
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.3;
    const limb = new THREE.CylinderGeometry(0.15, 0.3, 2.7, 6);
    limb.translate(0, 1.35, 0);
    limb.rotateZ(0.42);
    limb.rotateY(a);
    limb.translate(0, 2.7 - broadSnapY, 0);
    broadUpperParts.push(limb.toNonIndexed());
  }
  const broadUpperCrown = broadGeo.crown.clone();
  broadUpperCrown.translate(0, -broadSnapY, 0);

  // Palm break assets (snap along curve at t = 0.36 -> y ~ 2.3)
  const palmSnapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.0, 0.08),
    new THREE.Vector3(0.82, 4.2, 0.18),
    new THREE.Vector3(1.32, 6.4, 0.25),
  ]);
  const palmSnapPt = palmSnapCurve.getPointAt(0.36);
  const palmStumpCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.14, 1.1, 0.04),
    palmSnapPt.clone(),
  ]);
  const palmStumpGeo = new THREE.TubeGeometry(palmStumpCurve, 6, 0.38, 8, false);
  const pStPos = palmStumpGeo.attributes.position;
  for (let i = 0; i < pStPos.count; i++) {
    const py = pStPos.getY(i);
    const t = THREE.MathUtils.clamp(py / palmSnapPt.y, 0, 1);
    const sp = palmStumpCurve.getPointAt(t);
    const taper = 1.25 - t * 0.22 + Math.sin(py * 9.5) * 0.035;
    pStPos.setX(i, sp.x + (pStPos.getX(i) - sp.x) * taper);
    pStPos.setZ(i, sp.z + (pStPos.getZ(i) - sp.z) * taper);
  }
  palmStumpGeo.computeVertexNormals();

  const palmUpperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    palmSnapCurve.getPointAt(0.66).sub(palmSnapPt),
    palmSnapCurve.getPointAt(1.0).sub(palmSnapPt),
  ]);
  const palmUpperGeo = new THREE.TubeGeometry(palmUpperCurve, 10, 0.34, 8, false);
  const pUpPos = palmUpperGeo.attributes.position;
  for (let i = 0; i < pUpPos.count; i++) {
    const py = pUpPos.getY(i);
    const t = THREE.MathUtils.clamp(py / (6.4 - palmSnapPt.y), 0, 1);
    const sp = palmUpperCurve.getPointAt(t);
    const taper = 1.0 - t * 0.44 + Math.sin((py + palmSnapPt.y) * 9.5) * 0.03;
    pUpPos.setX(i, sp.x + (pUpPos.getX(i) - sp.x) * taper);
    pUpPos.setZ(i, sp.z + (pUpPos.getZ(i) - sp.z) * taper);
  }
  palmUpperGeo.computeVertexNormals();
  const palmUpperTrunkParts: THREE.BufferGeometry[] = [palmUpperGeo.toNonIndexed()];
  for (const [cx, cy, cz] of [
    [1.16, 6.22, 0.42],
    [1.48, 6.2, 0.14],
    [1.24, 6.18, 0.08],
  ]) {
    const nut = new THREE.SphereGeometry(0.24, 7, 6);
    nut.translate(cx - palmSnapPt.x, cy - palmSnapPt.y, cz - palmSnapPt.z);
    palmUpperTrunkParts.push(nut.toNonIndexed());
  }
  const palmUpperCrown = palmGeo.crown.clone();
  palmUpperCrown.translate(-palmSnapPt.x, -palmSnapPt.y, -palmSnapPt.z);

  // Tapered splintered shard geometry (pale split wood)
  const splinterGeo = new THREE.ConeGeometry(0.14, 1.85, 4);
  splinterGeo.scale(0.55, 1, 1.35);

  // Curved bark strip geometry
  const barkShardGeo = new THREE.CylinderGeometry(0.42, 0.45, 1.15, 5, 1, true, 0, Math.PI * 0.42);
  barkShardGeo.translate(-0.22, 0, -0.22);

  // Tapered broken branch twig geometry
  const branchGeo = new THREE.CylinderGeometry(0.055, 0.115, 1.9, 6);

  // Slightly arched double-sided botanical leaf sprig card
  const leafSprigGeo = new THREE.PlaneGeometry(1.55, 1.55, 2, 2);
  const lsPos = leafSprigGeo.attributes.position;
  for (let i = 0; i < lsPos.count; i++) {
    const lx = lsPos.getX(i);
    const ly = lsPos.getY(i);
    lsPos.setZ(i, -0.18 * (lx * lx + ly * ly * 0.5));
  }
  leafSprigGeo.computeVertexNormals();

  // Single feathered arched palm frond blade for flying palm debris
  const frondBladeGeo = new THREE.PlaneGeometry(1.35, 3.1, 2, 5);
  frondBladeGeo.rotateX(-Math.PI / 2);
  frondBladeGeo.translate(0, 0, 1.55);
  const fbPos = frondBladeGeo.attributes.position;
  for (let i = 0; i < fbPos.count; i++) {
    const fx = fbPos.getX(i);
    const fz = fbPos.getZ(i);
    const s = THREE.MathUtils.clamp(fz / 3.1, 0, 1);
    fbPos.setY(i, Math.sin(s * Math.PI * 0.72) * 0.52 - s * s * 0.95 - Math.abs(fx) * 0.16);
  }
  frondBladeGeo.computeVertexNormals();

  const treeAssets: TreeBreakAssets = {
    pine: {
      snapX: 0,
      snapY: pineSnapY,
      snapZ: 0,
      stumpTrunk: withTangents(mergeGeometries(pineStumpParts)!),
      stumpSplinters: buildSplinterRing(7, 0.36, 2.02, 1),
      upperTrunk: withTangents(mergeGeometries(pineUpperTrunkParts)!),
      upperSplinters: buildSplinterRing(7, 0.35, 0.04, -1),
      upperCrown: pineUpperCrown,
      crownBaseHex: 0x4b874f,
      trunkMat: barkMat,
      crownMat: pineLeafMat,
      tipHeight: 10.2 - pineSnapY,
    },
    broadleaf: {
      snapX: 0,
      snapY: broadSnapY,
      snapZ: 0,
      stumpTrunk: withTangents(broadStumpBody.toNonIndexed()),
      stumpSplinters: buildSplinterRing(8, 0.55, 2.15, 1),
      upperTrunk: withTangents(mergeGeometries(broadUpperParts)!),
      upperSplinters: buildSplinterRing(8, 0.53, 0.04, -1),
      upperCrown: broadUpperCrown,
      crownBaseHex: 0x5d9444,
      trunkMat: barkMat,
      crownMat: broadLeafMat,
      tipHeight: 8.6 - broadSnapY,
    },
    palm: {
      snapX: palmSnapPt.x,
      snapY: palmSnapPt.y,
      snapZ: palmSnapPt.z,
      stumpTrunk: withTangents(palmStumpGeo.toNonIndexed()),
      stumpSplinters: buildSplinterRing(
        7,
        0.34,
        palmSnapPt.y - 0.04,
        1,
        palmSnapPt.x,
        palmSnapPt.z,
      ),
      upperTrunk: withTangents(mergeGeometries(palmUpperTrunkParts)!),
      upperSplinters: buildSplinterRing(7, 0.33, 0.04, -1),
      upperCrown: palmUpperCrown,
      crownBaseHex: 0x6ea641,
      trunkMat: palmTrunkMat,
      crownMat: palmCrownMat,
      tipHeight: 7.4 - palmSnapPt.y,
    },
    heartwoodMat,
    barkMat,
    palmTrunkMat,
    leafSprigMat,
    palmFrondMat: palmCrownMat,
    splinterGeo,
    barkShardGeo,
    branchGeo,
    leafSprigGeo,
    frondBladeGeo,
    dispose: () => {
      for (const sp of [
        treeAssets.pine,
        treeAssets.broadleaf,
        treeAssets.palm,
      ]) {
        sp.stumpTrunk.dispose();
        sp.stumpSplinters.dispose();
        sp.upperTrunk.dispose();
        sp.upperSplinters.dispose();
        sp.upperCrown.dispose();
      }
      splinterGeo.dispose();
      barkShardGeo.dispose();
      branchGeo.dispose();
      leafSprigGeo.dispose();
      frondBladeGeo.dispose();
      heartwoodMat.dispose();
      leafSprigMat.dispose();
    },
  };

  // 4. Instanced Striated Volcanic Basalt Sea-Cliff Boulders & Shoreline Rocks
  const rockCount = 260;
  const rawRockGeo = new THREE.DodecahedronGeometry(3.2, 1);
  const rPos = rawRockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    const crag =
      0.86 +
      0.16 * Math.sin(vx * 1.3 + vy * 0.9) +
      0.11 * Math.cos(vz * 1.4 - vx * 0.7);
    rPos.setXYZ(i, vx * crag, vy * (0.88 + crag * 0.12), vz * crag);
  }
  rawRockGeo.computeVertexNormals();
  const rockGeo = withTangents(rawRockGeo);

  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    normalMap: rockNorm,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0x8f9499,
    roughness: 0.92,
    metalness: 0.05,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  let rPlaced = 0;
  for (let i = 0; i < 1600 && rPlaced < rockCount; i++) {
    const a = i * 1.91;
    const r = 122 + ((i * 37) % 580);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    const ry = groundHeightAt(rx, rz);
    if (ry < -0.5) continue;
    const rs = 0.65 + (i % 7) * 0.22;
    dummy.position.set(rx, ry + 0.25, rz);
    dummy.rotation.set(i * 0.4, i * 0.9, i * 0.2);
    dummy.scale.set(rs * 1.35, rs * 0.72, rs);
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced, dummy.matrix);

    obstacles.push({
      id: nextObstacleId++,
      kind: 'rock',
      species: 'rock',
      x: rx,
      y: ry + 0.25,
      z: rz,
      radius: 3.4 * rs,
      minY: ry - 1.5,
      maxY: ry + 0.25 + 2.4 * rs,
      meshes: [rocks],
      instanceIndex: rPlaced,
      origMatrix: dummy.matrix.clone(),
      broken: false,
    });

    color.setScalar(0.76 + (i % 4) * 0.08);
    rocks.setColorAt(rPlaced, color);
    rPlaced++;
  }
  rocks.count = rPlaced;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // 5. Soft Camera-Billboarded Cumulus Cloud Formations (Single-Draw-Call InstancedMesh)
  const clusterCount = 34;
  const puffsPerCluster = 5;
  const cloudCount = clusterCount * puffsPerCluster;
  const cloudGeo = new THREE.PlaneGeometry(1, 1);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudPuffTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    fog: true,
  });
  cloudMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 instCenter = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
      float instScaleX = length( ( modelViewMatrix * instanceMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz );
      float instScaleY = length( ( modelViewMatrix * instanceMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
      vec4 mvPosition = vec4( instCenter.xyz + vec3( position.x * instScaleX, position.y * instScaleY, 0.0 ), 1.0 );
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };

  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  const puffOffsets: [number, number, number, number, number, number][] = [
    [0, 6, 0, 74, 44, 0xffffff],
    [-26, 0, 8, 56, 32, 0xe8eff7],
    [26, -1, -7, 58, 34, 0xedf2f8],
    [-11, -4, -18, 48, 28, 0xdce6f2],
    [13, 9, 14, 52, 34, 0xffffff],
  ];
  let ci = 0;
  for (let c = 0; c < clusterCount; c++) {
    const ca = c * 0.62 + (c % 3) * 0.14;
    const cr = 270 + (c % 6) * 135;
    const baseX = Math.cos(ca) * cr;
    const baseZ = Math.sin(ca) * cr;
    const baseY = 128 + (c % 4) * 20;
    const bankScale = 0.88 + (c % 4) * 0.14;
    for (let p = 0; p < puffsPerCluster; p++) {
      const [ox, oy, oz, pw, ph, tint] = puffOffsets[p];
      dummy.position.set(
        baseX + ox * bankScale,
        baseY + oy * bankScale,
        baseZ + oz * bankScale,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(pw * bankScale, ph * bankScale, 1);
      dummy.updateMatrix();
      clouds.setMatrixAt(ci, dummy.matrix);
      color.setHex(tint);
      clouds.setColorAt(ci, color);
      ci++;
    }
  }
  clouds.instanceMatrix.needsUpdate = true;
  if (clouds.instanceColor) clouds.instanceColor.needsUpdate = true;
  clouds.frustumCulled = false;
  scene.add(clouds);

  return {
    clouds,
    cloudMat,
    ocean,
    oceanUniforms,
    oceanEnvUniforms,
    obstacles,
    treeAssets,
    sunHaloMat,
    starsPoints,
    starsMat,
  };
}
