export const PLATEAU_Y = 1.8;

function smoothstep(x: number, min: number, max: number): number {
  if (x <= min) return 0;
  if (x >= max) return 1;
  const t = (x - min) / (max - min);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Deterministic 360-degree Island terrain height function.
 * Sea level is y = 0. Central airbase plateau sits at y = PLATEAU_Y (1.8m).
 */
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  // Organic multi-lobed coastline radius (~460m - 640m radius, >1.1km across)
  const coastRadius =
    540 +
    Math.sin(angle * 3 + 0.5) * 58 +
    Math.cos(angle * 5 - 1.1) * 34 +
    Math.sin(angle * 2 + 2.0) * 44;

  // Flat central airbase plateau
  if (dist < 105) {
    return PLATEAU_Y;
  }

  // Outlying rocky islets in the surrounding ocean
  const isletCenters: [number, number, number, number][] = [
    [-760, -560, 88, 34],
    [790, -450, 78, 28],
    [680, 710, 96, 38],
    [-710, 660, 82, 30],
  ];
  let isletHeight = -10;
  for (const [ix, iz, ir, ih] of isletCenters) {
    const id = Math.hypot(x - ix, z - iz);
    if (id < ir) {
      const f = 1 - smoothstep(id, 6, ir);
      const bump = 1 + 0.25 * Math.sin(x * 0.06) * Math.cos(z * 0.06);
      isletHeight = Math.max(isletHeight, -4 + (ih + 4) * f * bump);
    }
  }

  // Main island falloff into the sea
  if (dist > coastRadius + 55) {
    return Math.max(-8.5, isletHeight);
  }

  const plateauBlend = smoothstep(dist, 105, 175);
  const shoreDrop = 1 - smoothstep(dist, coastRadius - 75, coastRadius + 38);

  // Rugged island ridges & volcanic mountain peaks across the vast island
  const ridge1 = Math.sin(x * 0.013 + 0.4) * Math.cos(z * 0.012 - 0.3) * 18;
  const ridge2 = Math.cos(x * 0.027 - 0.8) * Math.sin(z * 0.024 + 0.5) * 9;
  const peak1 = Math.max(0, 1 - Math.hypot(x - 285, z + 230) / 145) * 46;
  const peak2 = Math.max(0, 1 - Math.hypot(x + 295, z - 240) / 155) * 42;
  const peak3 = Math.max(0, 1 - Math.hypot(x - 260, z - 310) / 130) * 36;
  const peak4 = Math.max(0, 1 - Math.hypot(x + 320, z + 240) / 135) * 34;

  const naturalElevation = 4.2 + ridge1 + ridge2 + peak1 + peak2 + peak3 + peak4;
  const islandY = lerp(PLATEAU_Y, naturalElevation, plateauBlend);
  const finalY = -8.5 + (islandY + 8.5) * shoreDrop;

  return Math.max(finalY, isletHeight);
}
