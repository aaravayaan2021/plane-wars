export type AircraftId =
  | 'f35'
  | 'f22'
  | 'f16'
  | 'f18'
  | 'f15'
  | 'f14'
  | 'a10'
  | 'sr71'
  | 'b2'
  | 'su57'
  | 'mig29'
  | 'typhoon'
  | 'rafale'
  | 'gripen'
  | 'j20'
  | 'f2'
  | 'tejas'
  | 'kf21'
  | 'p51';

export type AircraftRegion =
  | 'North America'
  | 'Europe & Eurasia'
  | 'Asia-Pacific'
  | 'Classics';

export type AirframeModelStyle =
  | 'f35'
  | 'twin_stealth'
  | 'single_viper'
  | 'twin_hornet'
  | 'twin_eagle'
  | 'tomcat'
  | 'a10'
  | 'blackbird'
  | 'flying_wing'
  | 'su57'
  | 'delta_canard_single'
  | 'delta_canard_twin'
  | 'j20_stealth'
  | 'delta_tailless'
  | 'prop_warbird';

export interface AircraftSpec {
  id: AircraftId;
  shortName: string;
  name: string;
  country: string;
  countryCode: string;
  region: AircraftRegion;
  role: string;
  modelStyle: AirframeModelStyle;
  palette: {
    baseHex: string;
    ramHex: string;
    panelHex: string;
    stripeHex: string;
    tailFlashHex: number;
    canopyHex: number;
    radomeHex: number;
  };
  wingtipOffset: { x: number; y: number; z: number };
  maxHp: number;
  maxBullets: number;
  maxMissiles: number;
  maxFlares: number;
  topSpeed: number;
  turnRate: number;
  gunDamage: number;
  missileCooldown: number;
}

export const WORLD_AIRCRAFT: AircraftSpec[] = [
  {
    id: 'f35',
    shortName: 'F-35',
    name: 'F-35A Lightning II',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Stealth Multirole',
    modelStyle: 'f35',
    palette: {
      baseHex: '#495058',
      ramHex: '#717983',
      panelHex: '#3f464e',
      stripeHex: '#38bdf8',
      tailFlashHex: 0x38bdf8,
      canopyHex: 0xa6833c,
      radomeHex: 0x3b4148,
    },
    wingtipOffset: { x: 4.79, y: -0.01, z: 2.24 },
    maxHp: 900,
    maxBullets: 120,
    maxMissiles: 6,
    maxFlares: 200,
    topSpeed: 92,
    turnRate: 1.95,
    gunDamage: 26,
    missileCooldown: 1.0,
  },
  {
    id: 'f22',
    shortName: 'F-22',
    name: 'F-22A Raptor',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Stealth Air Dominance',
    modelStyle: 'twin_stealth',
    palette: {
      baseHex: '#525b66',
      ramHex: '#84909e',
      panelHex: '#3d4550',
      stripeHex: '#60a5fa',
      tailFlashHex: 0x60a5fa,
      canopyHex: 0xb8923a,
      radomeHex: 0x454d58,
    },
    wingtipOffset: { x: 5.15, y: -0.01, z: 2.25 },
    maxHp: 920,
    maxBullets: 130,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 104,
    turnRate: 2.35,
    gunDamage: 27,
    missileCooldown: 0.92,
  },
  {
    id: 'f16',
    shortName: 'F-16',
    name: 'F-16C Fighting Falcon',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Light Dogfighter',
    modelStyle: 'single_viper',
    palette: {
      baseHex: '#64707d',
      ramHex: '#94a3b8',
      panelHex: '#475569',
      stripeHex: '#f59e0b',
      tailFlashHex: 0xf59e0b,
      canopyHex: 0xd4a442,
      radomeHex: 0x334155,
    },
    wingtipOffset: { x: 4.55, y: -0.02, z: 1.95 },
    maxHp: 780,
    maxBullets: 140,
    maxMissiles: 6,
    maxFlares: 200,
    topSpeed: 96,
    turnRate: 2.55,
    gunDamage: 25,
    missileCooldown: 0.95,
  },
  {
    id: 'f18',
    shortName: 'F/A-18',
    name: 'F/A-18E Super Hornet',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Carrier Multirole',
    modelStyle: 'twin_hornet',
    palette: {
      baseHex: '#5b6673',
      ramHex: '#9ca8b8',
      panelHex: '#444e59',
      stripeHex: '#ef4444',
      tailFlashHex: 0xef4444,
      canopyHex: 0x7dd3fc,
      radomeHex: 0x47505b,
    },
    wingtipOffset: { x: 5.05, y: 0.0, z: 1.85 },
    maxHp: 980,
    maxBullets: 130,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 91,
    turnRate: 2.1,
    gunDamage: 26,
    missileCooldown: 0.9,
  },
  {
    id: 'f15',
    shortName: 'F-15EX',
    name: 'F-15EX Eagle II',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Heavy Air Superiority',
    modelStyle: 'twin_eagle',
    palette: {
      baseHex: '#57626f',
      ramHex: '#8d99a7',
      panelHex: '#3e4854',
      stripeHex: '#38bdf8',
      tailFlashHex: 0x38bdf8,
      canopyHex: 0x93c5fd,
      radomeHex: 0x3b444f,
    },
    wingtipOffset: { x: 5.1, y: 0.02, z: 2.0 },
    maxHp: 1050,
    maxBullets: 150,
    maxMissiles: 10,
    maxFlares: 220,
    topSpeed: 106,
    turnRate: 1.9,
    gunDamage: 27,
    missileCooldown: 0.85,
  },
  {
    id: 'f14',
    shortName: 'F-14D',
    name: 'F-14D Super Tomcat',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Fleet Swept-Wing Interceptor',
    modelStyle: 'tomcat',
    palette: {
      baseHex: '#cbd5e1',
      ramHex: '#64748b',
      panelHex: '#94a3b8',
      stripeHex: '#facc15',
      tailFlashHex: 0xfacc15,
      canopyHex: 0x60a5fa,
      radomeHex: 0x1e293b,
    },
    wingtipOffset: { x: 5.25, y: 0.04, z: 2.35 },
    maxHp: 1000,
    maxBullets: 130,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 102,
    turnRate: 1.95,
    gunDamage: 26,
    missileCooldown: 0.9,
  },
  {
    id: 'a10',
    shortName: 'A-10',
    name: 'A-10C Thunderbolt II',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Heavy Armored Striker',
    modelStyle: 'a10',
    palette: {
      baseHex: '#3f4a37',
      ramHex: '#6b755d',
      panelHex: '#2e3728',
      stripeHex: '#eab308',
      tailFlashHex: 0xeab308,
      canopyHex: 0x6794b8,
      radomeHex: 0x2b3228,
    },
    wingtipOffset: { x: 6.02, y: -0.14, z: 0.3 },
    maxHp: 1400,
    maxBullets: 180,
    maxMissiles: 10,
    maxFlares: 240,
    topSpeed: 78,
    turnRate: 1.75,
    gunDamage: 32,
    missileCooldown: 1.0,
  },
  {
    id: 'sr71',
    shortName: 'SR-71',
    name: 'SR-71 Blackbird',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Mach 3+ Strategic Jet',
    modelStyle: 'blackbird',
    palette: {
      baseHex: '#151922',
      ramHex: '#334155',
      panelHex: '#0b0e14',
      stripeHex: '#ef4444',
      tailFlashHex: 0xef4444,
      canopyHex: 0xf59e0b,
      radomeHex: 0x0f172a,
    },
    wingtipOffset: { x: 4.55, y: -0.04, z: 2.85 },
    maxHp: 760,
    maxBullets: 100,
    maxMissiles: 6,
    maxFlares: 180,
    topSpeed: 128,
    turnRate: 1.65,
    gunDamage: 25,
    missileCooldown: 1.0,
  },
  {
    id: 'b2',
    shortName: 'B-2',
    name: 'B-2 Spirit',
    country: 'United States',
    countryCode: 'USA',
    region: 'North America',
    role: 'Stealth Flying Wing',
    modelStyle: 'flying_wing',
    palette: {
      baseHex: '#1f242c',
      ramHex: '#3f4754',
      panelHex: '#15181e',
      stripeHex: '#94a3b8',
      tailFlashHex: 0x94a3b8,
      canopyHex: 0x94a3b8,
      radomeHex: 0x1b2028,
    },
    wingtipOffset: { x: 6.4, y: -0.02, z: 2.35 },
    maxHp: 1250,
    maxBullets: 110,
    maxMissiles: 10,
    maxFlares: 220,
    topSpeed: 84,
    turnRate: 1.6,
    gunDamage: 28,
    missileCooldown: 0.95,
  },
  {
    id: 'su57',
    shortName: 'Su-57',
    name: 'Su-57 Felon',
    country: 'Russia',
    countryCode: 'RUS',
    region: 'Europe & Eurasia',
    role: 'Supersonic Stealth Fighter',
    modelStyle: 'su57',
    palette: {
      baseHex: '#3b4e63',
      ramHex: '#7d9ab8',
      panelHex: '#28384a',
      stripeHex: '#e2e8f0',
      tailFlashHex: 0x38bdf8,
      canopyHex: 0x94a3b8,
      radomeHex: 0xe2e8f0,
    },
    wingtipOffset: { x: 5.38, y: -0.01, z: 2.12 },
    maxHp: 820,
    maxBullets: 110,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 104,
    turnRate: 2.45,
    gunDamage: 27,
    missileCooldown: 0.95,
  },
  {
    id: 'mig29',
    shortName: 'MiG-29',
    name: 'MiG-29 Fulcrum',
    country: 'Russia',
    countryCode: 'RUS',
    region: 'Europe & Eurasia',
    role: 'Frontline Interceptor',
    modelStyle: 'twin_hornet',
    palette: {
      baseHex: '#526269',
      ramHex: '#8899a2',
      panelHex: '#3b484e',
      stripeHex: '#ef4444',
      tailFlashHex: 0xef4444,
      canopyHex: 0x7dd3fc,
      radomeHex: 0x475569,
    },
    wingtipOffset: { x: 5.05, y: 0.0, z: 1.85 },
    maxHp: 860,
    maxBullets: 125,
    maxMissiles: 6,
    maxFlares: 220,
    topSpeed: 98,
    turnRate: 2.25,
    gunDamage: 26,
    missileCooldown: 0.95,
  },
  {
    id: 'typhoon',
    shortName: 'Typhoon',
    name: 'Eurofighter Typhoon',
    country: 'United Kingdom & Europe',
    countryCode: 'EUR',
    region: 'Europe & Eurasia',
    role: 'Delta-Canard Interceptor',
    modelStyle: 'delta_canard_single',
    palette: {
      baseHex: '#68737f',
      ramHex: '#9aa6b2',
      panelHex: '#4f5964',
      stripeHex: '#38bdf8',
      tailFlashHex: 0x38bdf8,
      canopyHex: 0x93c5fd,
      radomeHex: 0x4a525d,
    },
    wingtipOffset: { x: 4.95, y: -0.02, z: 2.15 },
    maxHp: 880,
    maxBullets: 140,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 100,
    turnRate: 2.35,
    gunDamage: 26,
    missileCooldown: 0.92,
  },
  {
    id: 'rafale',
    shortName: 'Rafale',
    name: 'Dassault Rafale',
    country: 'France',
    countryCode: 'FRA',
    region: 'Europe & Eurasia',
    role: 'Omnirole Canard',
    modelStyle: 'delta_canard_twin',
    palette: {
      baseHex: '#59636e',
      ramHex: '#8d98a5',
      panelHex: '#424b55',
      stripeHex: '#2563eb',
      tailFlashHex: 0x3b82f6,
      canopyHex: 0xd9a441,
      radomeHex: 0x47515c,
    },
    wingtipOffset: { x: 4.95, y: -0.02, z: 2.15 },
    maxHp: 910,
    maxBullets: 135,
    maxMissiles: 8,
    maxFlares: 220,
    topSpeed: 96,
    turnRate: 2.3,
    gunDamage: 27,
    missileCooldown: 0.9,
  },
  {
    id: 'gripen',
    shortName: 'Gripen',
    name: 'Saab JAS 39 Gripen',
    country: 'Sweden',
    countryCode: 'SWE',
    region: 'Europe & Eurasia',
    role: 'Agile Lightweight Multirole',
    modelStyle: 'delta_canard_single',
    palette: {
      baseHex: '#4b5b63',
      ramHex: '#8ea3ab',
      panelHex: '#35434a',
      stripeHex: '#facc15',
      tailFlashHex: 0xfacc15,
      canopyHex: 0x7dd3fc,
      radomeHex: 0x3d4b52,
    },
    wingtipOffset: { x: 4.75, y: -0.02, z: 2.05 },
    maxHp: 850,
    maxBullets: 135,
    maxMissiles: 6,
    maxFlares: 200,
    topSpeed: 95,
    turnRate: 2.4,
    gunDamage: 26,
    missileCooldown: 0.92,
  },
  {
    id: 'j20',
    shortName: 'J-20',
    name: 'Chengdu J-20 Mighty Dragon',
    country: 'China',
    countryCode: 'CHN',
    region: 'Asia-Pacific',
    role: 'Long-Range Stealth Canard',
    modelStyle: 'j20_stealth',
    palette: {
      baseHex: '#333b46',
      ramHex: '#64748b',
      panelHex: '#232933',
      stripeHex: '#f43f5e',
      tailFlashHex: 0xf43f5e,
      canopyHex: 0xc084fc,
      radomeHex: 0x29303a,
    },
    wingtipOffset: { x: 4.95, y: 0.0, z: 2.35 },
    maxHp: 940,
    maxBullets: 120,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 102,
    turnRate: 2.05,
    gunDamage: 26,
    missileCooldown: 0.92,
  },
  {
    id: 'f2',
    shortName: 'F-2',
    name: 'Mitsubishi F-2 Viper Zero',
    country: 'Japan',
    countryCode: 'JPN',
    region: 'Asia-Pacific',
    role: 'Maritime Strike Fighter',
    modelStyle: 'single_viper',
    palette: {
      baseHex: '#1e3a5f',
      ramHex: '#3b82f6',
      panelHex: '#172554',
      stripeHex: '#e2e8f0',
      tailFlashHex: 0xef4444,
      canopyHex: 0x93c5fd,
      radomeHex: 0x1e293b,
    },
    wingtipOffset: { x: 4.75, y: -0.02, z: 2.0 },
    maxHp: 870,
    maxBullets: 130,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 95,
    turnRate: 2.25,
    gunDamage: 26,
    missileCooldown: 0.92,
  },
  {
    id: 'tejas',
    shortName: 'Tejas',
    name: 'HAL Tejas Mk1A',
    country: 'India',
    countryCode: 'IND',
    region: 'Asia-Pacific',
    role: 'Lightweight Delta Fighter',
    modelStyle: 'delta_tailless',
    palette: {
      baseHex: '#5c6873',
      ramHex: '#94a3b8',
      panelHex: '#475569',
      stripeHex: '#f97316',
      tailFlashHex: 0xf97316,
      canopyHex: 0xd4a442,
      radomeHex: 0x334155,
    },
    wingtipOffset: { x: 4.65, y: -0.02, z: 2.05 },
    maxHp: 820,
    maxBullets: 140,
    maxMissiles: 6,
    maxFlares: 200,
    topSpeed: 92,
    turnRate: 2.45,
    gunDamage: 26,
    missileCooldown: 0.95,
  },
  {
    id: 'kf21',
    shortName: 'KF-21',
    name: 'KAI KF-21 Boramae',
    country: 'South Korea',
    countryCode: 'KOR',
    region: 'Asia-Pacific',
    role: '4.5-Gen Stealth Multirole',
    modelStyle: 'twin_stealth',
    palette: {
      baseHex: '#4b5563',
      ramHex: '#7c8a99',
      panelHex: '#374151',
      stripeHex: '#38bdf8',
      tailFlashHex: 0x38bdf8,
      canopyHex: 0xa6833c,
      radomeHex: 0x3f4752,
    },
    wingtipOffset: { x: 5.05, y: -0.01, z: 2.2 },
    maxHp: 910,
    maxBullets: 135,
    maxMissiles: 8,
    maxFlares: 200,
    topSpeed: 97,
    turnRate: 2.15,
    gunDamage: 27,
    missileCooldown: 0.92,
  },
  {
    id: 'p51',
    shortName: 'P-51D',
    name: 'P-51D Mustang',
    country: 'United States (WWII)',
    countryCode: 'USA',
    region: 'Classics',
    role: 'Classic Prop Warbird',
    modelStyle: 'prop_warbird',
    palette: {
      baseHex: '#94a3b8',
      ramHex: '#4d5d3b',
      panelHex: '#64748b',
      stripeHex: '#eab308',
      tailFlashHex: 0xef4444,
      canopyHex: 0x93c5fd,
      radomeHex: 0xdc2626,
    },
    wingtipOffset: { x: 5.2, y: -0.02, z: 0.35 },
    maxHp: 740,
    maxBullets: 220,
    maxMissiles: 4,
    maxFlares: 160,
    topSpeed: 72,
    turnRate: 2.75,
    gunDamage: 30,
    missileCooldown: 1.05,
  },
];

export const DEFAULT_AIRCRAFT_ID: AircraftId = 'f35';

export const AIRCRAFT_BY_ID: Record<AircraftId, AircraftSpec> = Object.fromEntries(
  WORLD_AIRCRAFT.map((spec) => [spec.id, spec]),
) as Record<AircraftId, AircraftSpec>;

export function isValidAircraftId(value: string | undefined): value is AircraftId {
  return typeof value === 'string' && value in AIRCRAFT_BY_ID;
}

export function getAircraftSpec(id: string | undefined): AircraftSpec {
  if (isValidAircraftId(id)) {
    return AIRCRAFT_BY_ID[id];
  }
  return AIRCRAFT_BY_ID[DEFAULT_AIRCRAFT_ID];
}
