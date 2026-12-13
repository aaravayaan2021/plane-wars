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
  createConcreteTexture,
  createF35NormalMap,
  createF35PcdTexture,
  createF35SkinTexture,
  createParticleGlowTexture,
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
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.34,
    metalness: 0.38,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.25,
    metalness: 0.55,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.4,
    metalness: 0.3,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x2b323b,
    roughness: 0.48,
    metalness: 0.72,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105 * scale, 0.105 * scale, 1.55 * scale, 10),
    bodyMat,
  );
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const warheadBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108 * scale, 0.108 * scale, 0.11 * scale, 10),
    bandMat,
  );
  warheadBand.rotation.x = Math.PI / 2;
  warheadBand.position.z = -0.45 * scale;
  g.add(warheadBand);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.105 * scale, 0.38 * scale, 10),
    tipMat,
  );
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -0.96 * scale;
  g.add(nose);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.02 * scale, 0.28 * scale, 0.24 * scale),
      finMat,
    );
    fin.position.z = 0.56 * scale;
    fin.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    g.add(fin);
  }
  return g;
}

export function buildMissileProjectile(): {
  root: THREE.Group;
  flame: THREE.Mesh;
} {
  const root = makeMissileMesh(1.25);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 1.2, 8),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
    }),
  );
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 1.5;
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

  const basePalette = JET_LIVERY_PALETTES[livery] ?? JET_LIVERY_PALETTES.player;
  const palette: JetPalette =
    livery === 'player' && aircraftClass === 'a10'
      ? {
          baseHex: '#3f4a37',
          ramHex: '#6b755d',
          panelHex: '#2e3728',
          stripeHex: '#eab308',
          tailFlashHex: 0xeab308,
          canopyHex: 0x6794b8,
          radomeHex: 0x2b3228,
        }
      : livery === 'player' && aircraftClass === 'su57'
        ? {
            baseHex: '#3b4e63',
            ramHex: '#7d9ab8',
            panelHex: '#28384a',
            stripeHex: '#e2e8f0',
            tailFlashHex: 0x38bdf8,
            canopyHex: 0x94a3b8,
            radomeHex: 0xe2e8f0,
          }
        : basePalette;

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

  // 1. Wide, Muscular Chined F-35 Lightning II Blended Fuselage (-Z is nose, +Z is tail)
  const lathePoints = [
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
  fuselageGeo.scale(1.18, 0.56, 1.0);
  fuselageGeo.computeTangents();
  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // Chined Stealth Side Strakes running from Nose Radome past DSI Intakes into Main Wings
  const chineGeo = makeF35ChineStrakeGeometry();
  const chineR = new THREE.Mesh(chineGeo, hullMat);
  chineR.position.set(0.06, -0.02, 0);
  chineR.castShadow = true;
  chineR.receiveShadow = true;
  root.add(chineR);

  const chineL = new THREE.Mesh(chineGeo, hullMat);
  chineL.scale.x = -1;
  chineL.position.set(-0.06, -0.02, 0);
  chineL.castShadow = true;
  chineL.receiveShadow = true;
  root.add(chineL);

  // Underside Stealth Internal Weapons Bay Doors (Compass Ghost Gray RAM outline)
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

  // 2. Chined Stealth Nose Radome + Iconic EOTS Faceted Sapphire Chin Prism
  const radome = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 1.95, 16),
    radomeMat,
  );
  radome.rotation.x = -Math.PI / 2;
  radome.scale.set(1.26, 1.0, 0.7);
  radome.position.set(0, -0.02, -6.12);
  radome.castShadow = true;
  root.add(radome);

  const radomeCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.028, 8, 20),
    ramEdgeMat,
  );
  radomeCollar.scale.set(1.26, 0.7, 1.0);
  radomeCollar.position.set(0, -0.02, -5.18);
  root.add(radomeCollar);

  // EOTS (Electro-Optical Targeting System) Diamond Prism Pod under F-35 Chin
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

  // 3. Twin Cheek Diverterless Supersonic Inlets (DSI) with Iconic Compression Bumps
  for (const side of [-1, 1]) {
    const intakeCowl = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.5, 4.95),
      hullMat,
    );
    intakeCowl.position.set(side * 0.68, -0.06, -0.45);
    intakeCowl.castShadow = true;
    intakeCowl.receiveShadow = true;
    root.add(intakeCowl);

    // Swept forward-canted DSI inlet outer lip (RAM Ghost Gray trim)
    const lipUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.075, 0.42),
      ramEdgeMat,
    );
    lipUpper.position.set(side * 0.68, 0.17, -2.92);
    lipUpper.rotation.y = side * 0.28;
    root.add(lipUpper);

    const lipOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.5, 0.48),
      ramEdgeMat,
    );
    lipOuter.position.set(side * 0.94, -0.06, -2.84);
    lipOuter.rotation.x = 0.24;
    root.add(lipOuter);

    // Dark recessed intake throat
    const intakeThroat = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.38, 0.35),
      intakeInnerMat,
    );
    intakeThroat.position.set(side * 0.68, -0.06, -2.86);
    root.add(intakeThroat);

    // Signature F-35 smooth curved DSI compression diverter bump at inner intake wall
    const dsiBump = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 12),
      hullMat,
    );
    dsiBump.scale.set(0.65, 0.86, 2.2);
    dsiBump.position.set(side * 0.49, -0.05, -2.92);
    root.add(dsiBump);
  }

  // 4. Exterior Cockpit Shell + Gold-Bronze F-35 Canopy + Sculpted Twin-Hump Dorsal Spine
  const exteriorCockpit = new THREE.Group();
  root.add(exteriorCockpit);

  const cockpitTub = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.26, 2.0),
    intakeInnerMat,
  );
  cockpitTub.position.set(0, 0.25, -2.45);
  exteriorCockpit.add(cockpitTub);

  const glareShield = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.14, 0.45),
    darkCompositeMat,
  );
  glareShield.position.set(0, 0.35, -3.02);
  exteriorCockpit.add(glareShield);

  const pilotGroup = new THREE.Group();
  const seatHeadrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.36, 0.16),
    darkCompositeMat,
  );
  seatHeadrest.position.set(0, 0.48, -1.88);
  pilotGroup.add(seatHeadrest);

  // HMDS Gen III Matte Carbon Stealth Helmet + Dark Visor
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x2b313a,
      roughness: 0.3,
      metalness: 0.45,
    }),
  );
  helmet.position.set(0, 0.54, -2.14);
  pilotGroup.add(helmet);
  root.add(pilotGroup);

  // Authentic F-35A Gold-Bronze ITO Bubble Canopy + Single Structural Bow Hoop
  const canopyGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 24, 16),
    canopyMat,
  );
  canopyGlass.scale.set(0.88, 0.74, 3.05);
  canopyGlass.position.set(0, 0.46, -2.36);
  canopyGlass.renderOrder = 2;
  root.add(canopyGlass);

  const canopyBow = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.024, 8, 18, Math.PI),
    darkCompositeMat,
  );
  canopyBow.scale.set(0.95, 0.82, 1);
  canopyBow.position.set(0, 0.42, -1.78);
  exteriorCockpit.add(canopyBow);

  // Wide Muscular Dorsal Spine running aft from Canopy to Engine Shroud
  const dorsalSpine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, 4.3, 12),
    hullMat,
  );
  dorsalSpine.rotation.x = Math.PI / 2;
  dorsalSpine.scale.set(1.18, 1.0, 0.54);
  dorsalSpine.position.set(0, 0.42, 0.82);
  dorsalSpine.castShadow = true;
  root.add(dorsalSpine);

  // 5. Authentic F-35 Lightning II Panoramic Glass Cockpit (Cockpit View '4')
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

    // Sculpted Forward Chined Nose Cowling in Have Glass V Stealth Gray (zero HUD obstruction)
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

    // Cockpit Tub Floor & Forward Bulkhead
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

    // Side Consoles + Sleek Canopy Sills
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

      // Console Switch Banks (ahead of throttle on left / ahead of sidestick on right)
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

    // Main Instrument Panel: Authentic F-35 Single 20x8-inch Panoramic Cockpit Display (PCD)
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

    // Lower Center Standby Flight Instrument & Guarded Master Arm Strip
    const lowerStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.055, 0.045),
      consoleMat,
    );
    lowerStrip.position.set(0, -0.2, 0.01);
    mainDashGroup.add(lowerStrip);

    // Left Master Arm & Caution LED Panel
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

    // Right Gear / Mach / Countermeasure Strip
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

    // Authentic F-35 Right-Hand Side-Stick Controller (mounted on right console, leaving center clear!)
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

    // Left Console Single P&W F135 HOTAS Throttle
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

  // 6. Signature Main Wings (F-35 trapezoidal, A-10 straight wide-span, Su-57 wide swept delta)
  const wingGeoR =
    aircraftClass === 'a10'
      ? withTangents(makeWingGeometry(4.95, 2.55, 1.55, 0.25, 0.16))
      : aircraftClass === 'su57'
        ? withTangents(makeWingGeometry(4.35, 3.8, 1.05, 2.35, 0.12))
        : makeF35WingGeometry();
  const wingR = new THREE.Mesh(wingGeoR, hullMat);
  wingR.position.set(1.04, aircraftClass === 'a10' ? -0.14 : -0.01, -0.75);
  wingR.castShadow = true;
  wingR.receiveShadow = true;
  root.add(wingR);

  const wingL = new THREE.Mesh(wingGeoR, hullMat);
  wingL.scale.x = -1;
  wingL.position.set(-1.04, aircraftClass === 'a10' ? -0.14 : -0.01, -0.75);
  wingL.castShadow = true;
  wingL.receiveShadow = true;
  root.add(wingL);

  // Leading-edge RAM Tape Strips, Livery Squadron Wing Stripes & Wingtip Fairings
  for (const side of [-1, 1]) {
    if (aircraftClass === 'a10') {
      const tipPod = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.26, 1.65),
        tailFlashMat,
      );
      tipPod.position.set(side * 6.02, -0.14, 0.3);
      root.add(tipPod);
    } else {
      const leStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.085, aircraftClass === 'su57' ? 4.85 : 4.24),
        ramEdgeMat,
      );
      leStrip.position.set(
        side * (aircraftClass === 'su57' ? 3.2 : 2.91),
        -0.01,
        aircraftClass === 'su57' ? 0.42 : 0.31,
      );
      leStrip.rotation.y = side * (aircraftClass === 'su57' ? 0.98 : 1.064);
      root.add(leStrip);

      const tipCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.09, 1.02),
        ramEdgeMat,
      );
      tipCap.position.set(
        side * (aircraftClass === 'su57' ? 5.38 : 4.78),
        -0.01,
        aircraftClass === 'su57' ? 2.12 : 1.81,
      );
      root.add(tipCap);
    }

    // Distinct colored squadron wing band so every player/wingman stands out visually
    const wingBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, aircraftClass === 'a10' ? 1.85 : 1.65),
      tailFlashMat,
    );
    wingBand.position.set(side * 3.15, aircraftClass === 'a10' ? -0.13 : 0.01, 1.02);
    root.add(wingBand);
  }

  // Class-Specific Airframe Features (A-10 High Nacelles / Su-57 Blended LERX)
  if (aircraftClass === 'a10') {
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
  } else if (aircraftClass === 'su57') {
    const lerxGeo = withTangents(makeWingGeometry(1.05, 3.1, 0.45, 2.0, 0.09));
    for (const side of [-1, 1]) {
      const lerx = new THREE.Mesh(lerxGeo, hullMat);
      if (side === -1) lerx.scale.x = -1;
      lerx.position.set(side * 0.45, 0.06, -3.45);
      root.add(lerx);
    }
  }

  // 7. Twin Horizontal Stabilators + Twin Tailboom Fairings
  const stabGeo =
    aircraftClass === 'a10'
      ? withTangents(makeWingGeometry(2.55, 1.35, 1.15, 0.05, 0.1))
      : makeF35StabilatorGeometry();
  const stabR = new THREE.Mesh(stabGeo, hullMat);
  stabR.position.set(0.76, aircraftClass === 'a10' ? 0.18 : -0.02, 2.75);
  stabR.castShadow = true;
  root.add(stabR);

  const stabL = new THREE.Mesh(stabGeo, hullMat);
  stabL.scale.x = -1;
  stabL.position.set(-0.76, aircraftClass === 'a10' ? 0.18 : -0.02, 2.75);
  stabL.castShadow = true;
  root.add(stabL);

  for (const side of [-1, 1]) {
    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.25, 2.25, 10),
      hullMat,
    );
    boom.rotation.x = Math.PI / 2;
    boom.scale.set(1.15, 0.72, 1.0);
    boom.position.set(side * 0.68, 0.02, 3.65);
    boom.castShadow = true;
    root.add(boom);

    const boomTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.65, 8),
      ramEdgeMat,
    );
    boomTip.rotation.x = Math.PI / 2;
    boomTip.position.set(side * 0.68, 0.02, 5.05);
    root.add(boomTip);
  }

  // 8. Twin Vertical Stabilizers (A-10 wide upright H-tail fins / Su-57 wide canted fins / F-35 canted tails)
  const finGeo = withTangents(
    aircraftClass === 'a10'
      ? makeTailFinGeometry(1.95, 1.45, 0.85, 0.25, 0.09)
      : makeTailFinGeometry(2.05, 1.98, 0.68, 1.18, 0.085),
  );
  for (const side of [-1, 1]) {
    const finGroup = new THREE.Group();
    if (aircraftClass === 'a10') {
      finGroup.position.set(side * 2.95, 0.22, 2.85);
      finGroup.rotation.z = 0;
    } else if (aircraftClass === 'su57') {
      finGroup.position.set(side * 0.96, 0.14, 2.15);
      finGroup.rotation.z = -side * 0.36;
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
      aircraftClass === 'a10' ? 1.92 : 2.02,
      aircraftClass === 'a10' ? 0.68 : 1.52,
    );
    finGroup.add(finTopTrim);

    const finLeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.092, 2.1, 0.09),
      ramEdgeMat,
    );
    finLeTrim.position.set(0, 1.0, aircraftClass === 'a10' ? 0.14 : 0.6);
    finLeTrim.rotation.x = aircraftClass === 'a10' ? 0.14 : 0.52;
    finGroup.add(finLeTrim);

    root.add(finGroup);
  }

  // 9. Signature Asymmetric Left-Shoulder GAU-22/A 25mm Internal Gun Fairing
  const gunFairing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 1.85, 10),
    hullMat,
  );
  gunFairing.rotation.x = Math.PI / 2;
  gunFairing.scale.set(1.15, 0.68, 1);
  gunFairing.position.set(-0.66, 0.18, -1.65);
  root.add(gunFairing);

  const minigunBarrels = new THREE.Group();
  minigunBarrels.position.set(-0.66, 0.18, -2.6);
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
  muzzleFlashL.position.set(-0.66, 0.18, -3.02);
  muzzleFlashL.visible = false;
  root.add(muzzleFlashL);

  const muzzleFlashR = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.85, 8),
    flashMat.clone(),
  );
  muzzleFlashR.rotation.x = -Math.PI / 2;
  muzzleFlashR.position.set(-0.66, 0.18, -3.08);
  muzzleFlashR.visible = false;
  root.add(muzzleFlashR);

  // 10. Pratt & Whitney F135-PW-100 Stealth Sawtooth Chevron Exhaust Nozzle
  const nozzleShroud = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.56, 0.72, 20),
    hullMat,
  );
  nozzleShroud.rotation.x = Math.PI / 2;
  nozzleShroud.position.set(0, 0.0, 4.22);
  root.add(nozzleShroud);

  // 15 Serrated / Sawtooth Titanium-Inconel Nozzle Petals
  const petalCount = 15;
  const petalGeo = new THREE.ConeGeometry(0.115, 0.62, 4);
  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(
      petalGeo,
      i % 2 === 0 ? nozzleDarkMat : titaniumMat,
    );
    petal.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 4.78);
    petal.rotation.x = Math.PI / 2 + 0.1;
    petal.rotation.z = -a;
    root.add(petal);
  }

  const innerTurbineGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.38, 18),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
    }),
  );
  innerTurbineGlow.position.set(0, 0, 4.65);
  root.add(innerTurbineGlow);

  // Supersonic P&W F135 Mach-Diamond Afterburner Plume
  const afterburnerL = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 2.65, 16),
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  afterburnerL.rotation.x = Math.PI / 2;
  afterburnerL.position.set(0, 0.0, 6.18);

  const corePlume = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 1.75, 12),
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
      new THREE.OctahedronGeometry(0.155, 0),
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
  root.add(afterburnerL);

  const afterburnerR = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 1.9, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  afterburnerR.rotation.x = Math.PI / 2;
  afterburnerR.position.set(0, 0.0, 5.82);
  root.add(afterburnerR);

  // 11. Authentic F-35A Beast-Mode Pylons (6 Underwing Stealth Pylons + AIM-120 / AIM-9X Missiles)
  const wingMissiles: THREE.Group[] = [];
  const pylonOffsets: [number, number, number][] = [
    [-1.78, -0.23, 0.95],
    [1.78, -0.23, 0.95],
    [-2.82, -0.22, 1.38],
    [2.82, -0.22, 1.38],
    [-3.82, -0.21, 1.78],
    [3.82, -0.21, 1.78],
  ];
  for (let i = 0; i < pylonOffsets.length; i++) {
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

  // 12. Low-Vis Wingtip Navigation Lights & Tail Fin Anti-Collision Strobe
  const navGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const portLight = new THREE.Mesh(
    navGeo,
    new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  );
  portLight.position.set(-4.79, -0.01, 2.24);
  root.add(portLight);

  const stbdLight = new THREE.Mesh(
    navGeo,
    new THREE.MeshBasicMaterial({ color: 0x22ff66 }),
  );
  stbdLight.position.set(4.79, -0.01, 2.24);
  root.add(stbdLight);

  const tailStrobe = new THREE.Mesh(
    navGeo,
    new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
  );
  tailStrobe.position.set(-1.18, 2.08, 3.85);
  root.add(tailStrobe);

  // 13. Supersonic Over-Wing & Chine Air Vapor Condensation Sheets hugging F-35 Trapezoidal Wings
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

  if (kind === 'f16') {
    // High-contrast Ghost Silver & Viper Orange F-16C Aggressor Livery
    const f16Skin = createAircraftSkinTexture('#94a3b8', '#64748b', '#f97316', maxAniso);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: f16Skin,
      normalMap: enemyNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.36,
      metalness: 0.56,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.44,
      metalness: 0.78,
    });
    const viperOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.36,
      metalness: 0.28,
    });
    const intakeVoidMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0x451a03,
      emissiveIntensity: 0.2,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.88,
    });

    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.56, 7.6, 16),
      bodyMat,
    );
    fuse.rotation.x = Math.PI / 2;
    fuse.scale.set(1.12, 0.72, 1.0);
    fuse.castShadow = true;
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.55, 16), darkMat);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(1.1, 1.0, 0.72);
    nose.position.set(0, -0.02, -5.05);
    nose.castShadow = true;
    root.add(nose);

    const noseBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.44, 0.26, 16),
      viperOrangeMat,
    );
    noseBand.rotation.x = Math.PI / 2;
    noseBand.scale.set(1.12, 1.0, 0.72);
    noseBand.position.set(0, -0.02, -3.72);
    root.add(noseBand);

    const pitot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.025, 0.65, 6),
      darkMat,
    );
    pitot.rotation.x = -Math.PI / 2;
    pitot.position.set(0, -0.02, -6.58);
    root.add(pitot);

    const chinIntake = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.42, 3.6),
      bodyMat,
    );
    chinIntake.position.set(0, -0.44, -0.8);
    chinIntake.castShadow = true;
    root.add(chinIntake);

    const intakeLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.44, 0.24),
      viperOrangeMat,
    );
    intakeLip.position.set(0, -0.44, -2.62);
    intakeLip.rotation.x = 0.22;
    root.add(intakeLip);

    const intakeThroat = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.3, 0.26),
      intakeVoidMat,
    );
    intakeThroat.position.set(0, -0.44, -2.56);
    root.add(intakeThroat);

    const pilotHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      darkMat,
    );
    pilotHelmet.position.set(0, 0.46, -2.15);
    root.add(pilotHelmet);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 18, 12),
      canopyMat,
    );
    canopy.scale.set(0.84, 0.72, 2.75);
    canopy.position.set(0, 0.44, -2.2);
    root.add(canopy);

    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.28, 3.6, 10),
      bodyMat,
    );
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, 0.34, 0.9);
    root.add(spine);

    const lerxGeo = makeWingGeometry(0.72, 2.5, 0.35, 1.55, 0.08);
    const wingGeo = makeWingGeometry(3.65, 2.6, 0.82, 1.5, 0.11);
    const hStabGeo = makeWingGeometry(2.15, 1.45, 0.52, 0.85, 0.08);

    for (const side of [-1, 1]) {
      const lerx = new THREE.Mesh(lerxGeo, bodyMat);
      if (side === -1) lerx.scale.x = -1;
      lerx.position.set(side * 0.28, 0.04, -2.35);
      root.add(lerx);

      const wing = new THREE.Mesh(wingGeo, bodyMat);
      if (side === -1) wing.scale.x = -1;
      wing.position.set(side * 0.5, 0.0, -0.55);
      wing.castShadow = true;
      root.add(wing);

      const wingStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 1.55),
        viperOrangeMat,
      );
      wingStripe.position.set(side * 2.55, 0.02, 0.72);
      root.add(wingStripe);

      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.12, 1.45),
        darkMat,
      );
      rail.position.set(side * 4.18, 0.0, 1.32);
      root.add(rail);

      const tipMissile = makeMissileMesh(0.74);
      tipMissile.position.set(side * 4.24, 0.0, 1.15);
      root.add(tipMissile);

      const hStab = new THREE.Mesh(hStabGeo, bodyMat);
      if (side === -1) hStab.scale.x = -1;
      hStab.position.set(side * 0.42, -0.02, 2.35);
      hStab.rotation.z = -side * 0.08;
      root.add(hStab);

      const vStrake = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.46, 1.35),
        darkMat,
      );
      vStrake.position.set(side * 0.38, -0.44, 2.75);
      vStrake.rotation.z = side * 0.28;
      root.add(vStrake);
    }

    const vFin = new THREE.Mesh(
      makeTailFinGeometry(2.05, 1.85, 0.62, 1.05, 0.1),
      bodyMat,
    );
    vFin.position.set(0, 0.28, 1.95);
    vFin.castShadow = true;
    root.add(vFin);

    const rudderCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.28, 0.72),
      viperOrangeMat,
    );
    rudderCap.position.set(0, 2.25, 3.3);
    root.add(rudderCap);

    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.32, 0.85, 16),
      darkMat,
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0, 4.15);
    root.add(nozzle);

    const burner = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 1.85, 12),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
    );
    burner.rotation.x = Math.PI / 2;
    burner.position.set(0, 0, 5.25);
    root.add(burner);
    afterburners.push(burner);

    return { root, propellers, afterburners, hitRadius: 3.9 };
  }

  if (kind === 'scout') {
    // Crimson Forward-Swept Canard Interceptor
    const skin = createAircraftSkinTexture('#991b1b', '#520d0d', '#fb923c', maxAniso);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: skin,
      normalMap: enemyNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.4,
      metalness: 0.62,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.48,
      metalness: 0.78,
    });
    const blazeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.35,
      metalness: 0.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef08a,
      emissive: 0x9a3412,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
    });

    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.58, 6.4, 14),
      bodyMat,
    );
    fuse.rotation.x = Math.PI / 2;
    fuse.castShadow = true;
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 14), trimMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -4.25;
    nose.castShadow = true;
    root.add(nose);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 12, 10),
      glassMat,
    );
    canopy.scale.set(0.84, 0.68, 2.2);
    canopy.position.set(0, 0.42, -1.4);
    root.add(canopy);

    // Distinct Forward Nose Canards
    const canardGeo = makeWingGeometry(1.35, 0.85, 0.32, 0.42, 0.08);
    const canardR = new THREE.Mesh(canardGeo, blazeMat);
    canardR.position.set(0.32, 0.06, -2.55);
    root.add(canardR);
    const canardL = new THREE.Mesh(canardGeo, blazeMat);
    canardL.scale.x = -1;
    canardL.position.set(-0.32, 0.06, -2.55);
    root.add(canardL);

    // Forward-swept main wings
    const wingGeo = makeWingGeometry(3.65, 2.15, 0.72, -1.15, 0.12);
    const wingR = new THREE.Mesh(wingGeo, bodyMat);
    wingR.position.set(0.45, 0, 0.25);
    wingR.castShadow = true;
    root.add(wingR);

    const wingL = new THREE.Mesh(wingGeo, bodyMat);
    wingL.scale.x = -1;
    wingL.position.set(-0.45, 0, 0.25);
    wingL.castShadow = true;
    root.add(wingL);

    for (const side of [-1, 1]) {
      const tipFin = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.16, 1.15),
        blazeMat,
      );
      tipFin.position.set(side * 4.12, 0.0, -0.52);
      root.add(tipFin);

      const vFin = new THREE.Mesh(
        makeTailFinGeometry(1.42, 1.32, 0.42, 0.7, 0.09),
        bodyMat,
      );
      vFin.position.set(side * 0.42, 0.28, 1.65);
      vFin.rotation.z = -side * 0.34;
      vFin.castShadow = true;
      root.add(vFin);
    }

    const burner = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 1.7, 10),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
      }),
    );
    burner.rotation.x = Math.PI / 2;
    burner.position.z = 3.95;
    root.add(burner);
    afterburners.push(burner);

    return { root, propellers, afterburners, hitRadius: 3.8 };
  }

  if (kind === 'bomber') {
    // Heavy Twin-Prop Flying Fortress with Dorsal Turret & Yellow Invasion Stripes
    const skin = createAircraftSkinTexture('#4a583f', '#2e3826', '#eab308', maxAniso);
    const hullMat = new THREE.MeshStandardMaterial({
      map: skin,
      normalMap: enemyNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.58,
      metalness: 0.44,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.45,
      metalness: 0.78,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.42,
      metalness: 0.25,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.1,
      metalness: 0.15,
      clearcoat: 1.0,
    });

    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 0.92, 9.6, 16),
      hullMat,
    );
    fuse.rotation.x = Math.PI / 2;
    fuse.scale.set(1.05, 1.1, 1);
    fuse.castShadow = true;
    root.add(fuse);

    const noseDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      glassMat,
    );
    noseDome.scale.set(1, 0.95, 1.45);
    noseDome.position.z = -4.95;
    root.add(noseDome);

    // Dorsal Gun Turret & Twin Barrels
    const turret = new THREE.Mesh(
      new THREE.SphereGeometry(0.54, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      glassMat,
    );
    turret.position.set(0, 1.0, -0.9);
    root.add(turret);
    for (const gx of [-0.14, 0.14]) {
      const gun = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6),
        darkMat,
      );
      gun.rotation.x = Math.PI / 2;
      gun.position.set(gx, 1.24, -0.35);
      root.add(gun);
    }

    const bombBay = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.5, 4.4),
      darkMat,
    );
    bombBay.position.set(0, -0.85, 0);
    root.add(bombBay);

    const wingGeo = makeWingGeometry(6.8, 2.7, 1.15, 1.1, 0.22);
    const wingR = new THREE.Mesh(wingGeo, hullMat);
    wingR.position.set(0.85, 0.25, -1.2);
    wingR.castShadow = true;
    root.add(wingR);

    const wingL = new THREE.Mesh(wingGeo, hullMat);
    wingL.scale.x = -1;
    wingL.position.set(-0.85, 0.25, -1.2);
    wingL.castShadow = true;
    root.add(wingL);

    for (const side of [-1, 1]) {
      const invStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.28, 2.15),
        stripeMat,
      );
      invStripe.position.set(side * 4.85, 0.26, 0.22);
      root.add(invStripe);

      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.42, 2.9, 12),
        darkMat,
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 3.1, 0.05, -0.95);
      nacelle.castShadow = true;
      root.add(nacelle);

      const propHub = new THREE.Group();
      propHub.position.set(side * 3.1, 0.05, -2.5);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.65, 0.04),
          darkMat,
        );
        blade.rotation.z = (b * Math.PI) / 3;
        propHub.add(blade);
      }
      root.add(propHub);
      propellers.push(propHub);
    }

    const hStab = makeWingGeometry(2.8, 1.4, 0.65, 0.55, 0.12);
    const hR = new THREE.Mesh(hStab, hullMat);
    hR.position.set(0.5, 0.3, 3.4);
    root.add(hR);
    const hL = new THREE.Mesh(hStab, hullMat);
    hL.scale.x = -1;
    hL.position.set(-0.5, 0.3, 3.4);
    root.add(hL);

    const vFinGeo = makeTailFinGeometry(1.9, 1.4, 0.6, 0.5, 0.12);
    for (const side of [-1, 1]) {
      const vFin = new THREE.Mesh(vFinGeo, hullMat);
      vFin.position.set(side * 2.5, 0.35, 3.85);
      root.add(vFin);
    }

    return { root, propellers, afterburners, hitRadius: 5.6 };
  }

  // 'stealth' gunship — Matte Obsidian Flying-Wedge with Ruby Infrared Visor
  const stealthSkin = createAircraftSkinTexture('#0d111a', '#1b2232', '#ef4444', maxAniso);
  const stealthMat = new THREE.MeshStandardMaterial({
    map: stealthSkin,
    normalMap: enemyNorm,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.28,
    metalness: 0.84,
  });
  const edgeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.55,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.65,
    roughness: 0.08,
    metalness: 0.3,
    clearcoat: 1.0,
  });

  const fuse = new THREE.Mesh(
    new THREE.ConeGeometry(1.22, 8.1, 4),
    stealthMat,
  );
  fuse.rotation.x = -Math.PI / 2;
  fuse.rotation.z = Math.PI / 4;
  fuse.scale.set(1.42, 0.48, 1.0);
  fuse.castShadow = true;
  root.add(fuse);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 12, 10),
    visorMat,
  );
  visor.scale.set(0.95, 0.42, 2.35);
  visor.position.set(0, 0.34, -1.15);
  root.add(visor);

  const wingGeo = makeWingGeometry(4.65, 3.55, 0.85, 2.6, 0.11);
  const wR = new THREE.Mesh(wingGeo, stealthMat);
  wR.position.set(0.55, 0, -0.85);
  wR.castShadow = true;
  root.add(wR);

  const wL = new THREE.Mesh(wingGeo, stealthMat);
  wL.scale.x = -1;
  wL.position.set(-0.55, 0, -0.85);
  wL.castShadow = true;
  root.add(wL);

  const vTailGeo = makeTailFinGeometry(1.5, 1.4, 0.45, 0.9, 0.09);
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.09, 4.9),
      edgeAccentMat,
    );
    edge.position.set(side * 2.85, 0.02, 0.55);
    edge.rotation.y = side * 0.99;
    root.add(edge);

    const vTail = new THREE.Mesh(vTailGeo, stealthMat);
    vTail.position.set(side * 0.75, 0.18, 2.1);
    vTail.rotation.z = -side * 0.68;
    root.add(vTail);

    const b = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 1.7, 8),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.88,
      }),
    );
    b.rotation.x = Math.PI / 2;
    b.position.set(side * 0.48, 0, 4.4);
    root.add(b);
    afterburners.push(b);
  }

  return { root, propellers, afterburners, hitRadius: 4.1 };
}

export function buildAirbase(maxAniso: number): AirbaseRig {
  const root = new THREE.Group();
  root.position.y = PLATEAU_Y;

  const runwayTex = createRunwayTexture(maxAniso);
  const concreteTex = createConcreteTexture(maxAniso);

  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.82,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hangarMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.5,
    metalness: 0.62,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.45,
    metalness: 0.35,
  });
  const bunkerMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.25,
  });

  // Main Concrete Apron Foundation sitting flush on plateau
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(110, 0.45, 166),
    concreteMat,
  );
  apron.position.set(0, -0.1, 0);
  apron.receiveShadow = true;
  root.add(apron);

  // Runway Deck
  const runwayMat = new THREE.MeshStandardMaterial({
    map: runwayTex,
    roughness: 0.78,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const runway = new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 154), runwayMat);
  runway.position.set(-14, 0.18, 0);
  runway.receiveShadow = true;
  root.add(runway);

  // Runway Edge Beacon Lights
  const beaconLights: THREE.Mesh[] = [];
  const lightGeo = new THREE.SphereGeometry(0.42, 8, 8);
  const amberLightMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  for (let z = -70; z <= 70; z += 17.5) {
    for (const sx of [-26.5, -1.5]) {
      const m = new THREE.Mesh(
        lightGeo,
        Math.abs(z) === 70 ? greenLightMat : amberLightMat,
      );
      m.position.set(sx, 0.52, z);
      root.add(m);
      beaconLights.push(m);
    }
  }

  // Central Command Bunker + Radar Tower
  const bunkerBase = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 13.5, 6.5, 8),
    bunkerMat,
  );
  bunkerBase.position.set(26, 3.25, 0);
  bunkerBase.castShadow = true;
  bunkerBase.receiveShadow = true;
  root.add(bunkerBase);

  const bunkerDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(8.2, 9.5, 3.5, 8),
    concreteMat,
  );
  bunkerDeck.position.set(26, 8.2, 0);
  bunkerDeck.castShadow = true;
  root.add(bunkerDeck);

  const towerGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 6.2, 3.2, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1,
    }),
  );
  towerGlass.position.set(26, 11.4, 0);
  root.add(towerGlass);

  const towerRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.6, 1.1, 12),
    bunkerMat,
  );
  towerRoof.position.set(26, 13.4, 0);
  towerRoof.castShadow = true;
  root.add(towerRoof);

  // Rotating Radar Dish Assembly
  const radarDish = new THREE.Group();
  radarDish.position.set(26, 14.5, 0);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.65, 3.2, 8),
    hangarMat,
  );
  mast.position.y = 1.6;
  radarDish.add(mast);

  const dishBar = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 1.4, 0.55),
    accentMat,
  );
  dishBar.position.y = 3.2;
  dishBar.castShadow = true;
  radarDish.add(dishBar);
  root.add(radarDish);

  // Two Arched Aircraft Hangars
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

  const hangarGeo = new THREE.ExtrudeGeometry(hangarShape, {
    depth: 26,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  for (const hz of [-42, 34]) {
    const hangar = new THREE.Mesh(hangarGeo, hangarMat);
    hangar.position.set(24, 0, hz);
    hangar.rotation.y = -Math.PI / 2;
    hangar.castShadow = true;
    hangar.receiveShadow = true;
    root.add(hangar);
  }

  // Fuel Silos
  for (let i = 0; i < 3; i++) {
    const silo = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.2, 9.5, 16),
      concreteMat,
    );
    silo.position.set(-40, 4.75, -34 + i * 13);
    silo.castShadow = true;
    silo.receiveShadow = true;
    root.add(silo);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      accentMat,
    );
    cap.position.set(-40, 9.5, -34 + i * 13);
    root.add(cap);
  }

  // North Runway Overrun Apron & Approach Pad inside the central plateau
  const dock = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.9, 24),
    concreteMat,
  );
  dock.position.set(-14, -0.39, -89);
  dock.receiveShadow = true;
  root.add(dock);

  // Guard Watchtowers + Red Aviation Obstruction Beacons
  const obsMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const [wx, wz] of [
    [-46, 56],
    [46, -64],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.2, 14, 6),
      bunkerMat,
    );
    leg.position.set(wx, 7, wz);
    leg.castShadow = true;
    root.add(leg);

    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 2.6, 2.6, 8),
      hangarMat,
    );
    pod.position.set(wx, 14.8, wz);
    pod.castShadow = true;
    root.add(pod);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), obsMat);
    beacon.position.set(wx, 16.5, wz);
    root.add(beacon);
    beaconLights.push(beacon);
  }

  // Parked Tactical Fuel Tankers & Support Trucks by the Hangars
  const truckBodyMat = new THREE.MeshStandardMaterial({
    color: 0x4d5d42,
    roughness: 0.65,
    metalness: 0.25,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.88,
    metalness: 0.1,
  });
  for (const [tx, tz, rotY] of [
    [10, -24, 0.2],
    [12, 22, -0.35],
    [-31, -18, 0.05],
  ]) {
    const truck = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 6.2), truckBodyMat);
    chassis.position.y = 1.1;
    chassis.castShadow = true;
    truck.add(chassis);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.8), hangarMat);
    cab.position.set(0, 1.5, -2.0);
    cab.castShadow = true;
    truck.add(cab);
    for (const wz of [-1.8, 0.4, 2.1]) {
      for (const wx of [-1.2, 1.2]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.4, 10), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.48, wz);
        truck.add(w);
      }
    }
    truck.position.set(tx, 0.12, tz);
    truck.rotation.y = rotY;
    root.add(truck);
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

export function buildEnvironment(
  scene: THREE.Scene,
  maxAniso: number,
): {
  clouds: THREE.InstancedMesh;
  ocean: THREE.Mesh;
  oceanUniforms: { uTime: { value: number } };
  obstacles: DestructibleObstacle[];
  sunHaloMat: THREE.SpriteMaterial;
} {
  const terrainTex = createTerrainTexture(maxAniso);
  const terrainNorm = createTerrainNormalMap(maxAniso);
  const waterNorm = createWaterNormalMap(maxAniso);

  // 0. Glowing Solar Disc + Atmospheric Halo aligned with Sun DirectionalLight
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

  // 1. 360-degree Massive Island Terrain Mesh with altitude-based vertex coloring (reef, beach sand, lush turf, volcanic basalt)
  const terrainGeo = new THREE.PlaneGeometry(2100, 2100, 180, 180);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cReef = new THREE.Color(0x2a6f74);
  const cSand = new THREE.Color(0xd2bc8e);
  const cGrass = new THREE.Color(0x4b633c);
  const cRock = new THREE.Color(0x4d4b4a);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz);
    posAttr.setY(i, vy);

    if (vy < 0.05) {
      tmpColor.copy(cReef).lerp(cSand, THREE.MathUtils.clamp((vy + 3) / 3.05, 0, 1));
    } else if (vy < 2.6) {
      tmpColor.copy(cSand).lerp(cGrass, THREE.MathUtils.smoothstep(vy, 0.9, 2.6));
    } else if (vy < 20) {
      tmpColor.copy(cGrass).lerp(cRock, THREE.MathUtils.smoothstep(vy, 11, 22));
    } else {
      tmpColor.copy(cRock);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  terrainGeo.computeTangents();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    normalMap: terrainNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Dynamic PBR Ocean with Animated Gerstner-Style Waves, Coastal Reef Tint & Surf Foam
  const oceanGeo = new THREE.PlaneGeometry(4600, 4600, 140, 140);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position;
  const shoreAttr = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    const gh = groundHeightAt(ox, oz);
    // 1.0 right at shoreline (gh ~ 0), fading to 0.0 in deep open ocean (gh <= -6)
    shoreAttr[i] = THREE.MathUtils.clamp(1 - Math.abs(gh) / 5.5, 0, 1);
  }
  oceanGeo.setAttribute('aShore', new THREE.BufferAttribute(shoreAttr, 1));

  const oceanUniforms = { uTime: { value: 0 } };
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b4b6e,
    normalMap: waterNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.11,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    ior: 1.333,
  });

  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aShore;
        uniform float uTime;
        varying float vShore;
        varying vec3 vWorldPos;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float w1x = cos(position.x * 0.035 + uTime * 1.45) * 0.035 * 0.65;
        float w1z = sin(position.z * 0.042 + uTime * 1.15) * 0.042 * 0.55;
        float w2x = cos((position.x + position.z) * 0.065 - uTime * 1.8) * 0.065 * 0.3;
        objectNormal = normalize(vec3(-(w1x + w2x), 1.0, -(w1z + w2x)));`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vShore = aShore;
        float swell =
          sin(position.x * 0.035 + uTime * 1.45) * 0.65 +
          cos(position.z * 0.042 + uTime * 1.15) * 0.55 +
          sin((position.x + position.z) * 0.065 - uTime * 1.8) * 0.3;
        transformed.y += swell * (1.0 - aShore * 0.65);
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying float vShore;
        varying vec3 vWorldPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 deepWater = vec3(0.032, 0.21, 0.34);
        vec3 reefWater = vec3(0.11, 0.49, 0.53);
        diffuseColor.rgb = mix(deepWater, reefWater, smoothstep(0.05, 0.85, vShore));
        float surfWave = sin(vShore * 22.0 - uTime * 3.2 + sin(vWorldPos.x * 0.08 + vWorldPos.z * 0.08) * 2.0);
        float foam = smoothstep(0.62, 0.96, vShore) * smoothstep(0.25, 0.85, surfWave);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.95, 0.98), foam * 0.72);`,
      );
  };

  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, 0, 0);
  ocean.receiveShadow = true;
  scene.add(ocean);

  // 3. Realistic Multi-Species Island Forest (Layered Conifers + Broadleaf Canopy Trees)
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
          // Natural downward bough droop at outer tips
          pos.setY(i, vy - (r / rad) * 0.45);
        }
      }
      cone.computeVertexNormals();
      cone.translate(ox, ty, oz);
      cParts.push(cone.toNonIndexed());
    });

    return {
      trunk: mergeGeometries(tParts)!,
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
      trunk: mergeGeometries(tParts)!,
      crown: mergeGeometries(cParts)!,
    };
  };

  const obstacles: DestructibleObstacle[] = [];
  let nextObstacleId = 1;

  const pineGeo = buildPineParts();
  const pineCount = 480;
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3624,
    roughness: 0.94,
    metalness: 0.02,
  });
  const pineLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2d5a34,
    roughness: 0.86,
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
    dummy.scale.set(s * (0.94 + (attempt % 3) * 0.06), s, s * (0.94 + ((attempt + 1) % 3) * 0.06));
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
      0.38 + (attempt % 3) * 0.04,
      0.22 + (attempt % 5) * 0.024,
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
    color: 0x3b6e32,
    roughness: 0.84,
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
      0.42,
      0.27 + (bAttempt % 4) * 0.025,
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

  // 3b. Realistic Curved-Trunk Beachfront Coconut Palms (0.85 <= y <= 3.8)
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
    const frondCount = 9;
    for (let f = 0; f < frondCount; f++) {
      const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.12;
      const elevationBias = f % 3 === 0 ? 0.24 : f % 3 === 1 ? 0.05 : -0.14;
      const segs: [number, number, number, number][] = [
        [0.85, 0.28 + elevationBias, 0.16, 0.58],
        [1.75, 0.18 + elevationBias * 0.5, -0.26, 0.72],
        [2.6, -0.35 + elevationBias * 0.3, -0.62, 0.46],
      ];
      for (const [dist, dy, pitch, width] of segs) {
        const blade = new THREE.BoxGeometry(width, 0.07, 1.08);
        blade.rotateX(pitch);
        blade.translate(0, dy, dist);
        blade.rotateY(yaw);
        blade.translate(1.32, 6.4, 0.25);
        frondParts.push(blade.toNonIndexed());
      }
    }

    return {
      trunk: mergeGeometries(tParts)!,
      crown: mergeGeometries(frondParts)!,
    };
  };

  const palmGeo = buildPalmParts();
  const palmCount = 260;
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x6f563d,
    roughness: 0.92,
  });
  const palmTrunks = new THREE.InstancedMesh(
    palmGeo.trunk,
    palmTrunkMat,
    palmCount,
  );

  const palmCrownMat = new THREE.MeshStandardMaterial({
    color: 0x3e7b31,
    roughness: 0.78,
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

    color.setHSL(0.27 + (i % 4) * 0.016, 0.5, 0.29 + (i % 3) * 0.03);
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

  // 4. Instanced Jagged Volcanic Island Sea-Cliff Boulders & Shoreline Rocks
  const rockCount = 260;
  const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
  const rPos = rockGeo.attributes.position;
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
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x565c62,
    roughness: 0.92,
    metalness: 0.06,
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

    color.setScalar(0.75 + (i % 4) * 0.08);
    rocks.setColorAt(rPlaced, color);
    rPlaced++;
  }
  rocks.count = rPlaced;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // 5. High-Altitude Volumetric Cloud Banks (InstancedMesh)
  const cloudCount = 120;
  const cloudGeo = new THREE.IcosahedronGeometry(16, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  for (let i = 0; i < cloudCount; i++) {
    const cluster = Math.floor(i / 4);
    const ca = cluster * 0.62;
    const cr = 260 + (cluster % 6) * 120;
    const cx = Math.cos(ca) * cr + ((i % 4) - 1.5) * 24;
    const cz = Math.sin(ca) * cr + ((i % 2) - 0.5) * 22;
    const cy = 125 + (cluster % 4) * 18 + (i % 3) * 4;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, i * 0.5, 0);
    dummy.scale.set(1.8 + (i % 3) * 0.5, 0.55, 1.3 + (i % 2) * 0.4);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  clouds.frustumCulled = false;
  scene.add(clouds);

  return { clouds, ocean, oceanUniforms, obstacles, sunHaloMat };
}
