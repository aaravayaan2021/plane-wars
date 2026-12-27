import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createRunwayTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Weathered dark tarmac
  ctx.fillStyle = '#23272e';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle runway concrete slab seams
  ctx.strokeStyle = 'rgba(12, 15, 20, 0.42)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < 1024; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 64; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }

  // Asphalt aggregate speckle
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const v = 26 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rubber tire skid marks near touchdown zones (both runway ends)
  ctx.fillStyle = 'rgba(8, 10, 14, 0.48)';
  for (let i = 0; i < 36; i++) {
    const rx = 178 + Math.random() * 156;
    ctx.fillRect(
      rx,
      85 + Math.random() * 165,
      2.5 + Math.random() * 3.5,
      70 + Math.random() * 70,
    );
    ctx.fillRect(
      rx,
      715 + Math.random() * 165,
      2.5 + Math.random() * 3.5,
      70 + Math.random() * 70,
    );
  }

  // Subtle asphalt expansion cracks & weather patches
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.38)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 28; i++) {
    let cx = 40 + Math.random() * 432;
    let cy = 60 + Math.random() * 900;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 26;
      cy += (Math.random() - 0.5) * 32;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Side shoulder stripes (weathered off-white)
  ctx.fillStyle = '#dbe3ec';
  ctx.fillRect(22, 16, 11, 992);
  ctx.fillRect(479, 16, 11, 992);

  // Yellow taxiway edge lines
  ctx.fillStyle = 'rgba(217, 155, 28, 0.72)';
  ctx.fillRect(10, 20, 4, 984);
  ctx.fillRect(498, 20, 4, 984);

  // Centerline dashed markings
  ctx.fillStyle = '#eef2f6';
  for (let y = 175; y < 845; y += 64) {
    ctx.fillRect(251, y, 10, 36);
  }

  // Threshold piano keys at both ends
  for (let x = 58; x <= 434; x += 36) {
    if (Math.abs(x - 246) < 28) continue;
    ctx.fillRect(x, 26, 18, 62);
    ctx.fillRect(x, 936, 18, 62);
  }

  // Runway designation numbers ("36" / "18")
  ctx.fillStyle = 'rgba(238, 242, 246, 0.92)';
  ctx.font = 'bold 46px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('36', 256, 142);
  ctx.save();
  ctx.translate(256, 886);
  ctx.rotate(Math.PI);
  ctx.fillText('18', 0, 0);
  ctx.restore();

  // Tactical fixed-distance aiming bars
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(142, 195, 34, 62);
  ctx.fillRect(336, 195, 34, 62);
  ctx.fillRect(142, 765, 34, 62);
  ctx.fillRect(336, 765, 34, 62);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createTerrainTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6c7261';
  ctx.fillRect(0, 0, size, size);

  // Neutral-light mottled soil, mineral & turf micro-variation (tinted cleanly by slope-aware vertexColors)
  const palette = [
    '#7b826d',
    '#636a58',
    '#878571',
    '#948e79',
    '#565d4f',
    '#7a7c77',
    '#6d6859',
  ];
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.14 + Math.random() * 0.22;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * size,
      Math.random() * size,
      8 + Math.random() * 44,
      5 + Math.random() * 30,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Sedimentary fracture lines & erosion gullies
  ctx.strokeStyle = 'rgba(28, 30, 26, 0.2)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 220; i++) {
    let px = Math.random() * size;
    let py = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 4; s++) {
      px += (Math.random() - 0.5) * 40;
      py += (Math.random() - 0.5) * 40;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Fine granular scree, grass blades & soil speckle
  for (let i = 0; i < 42000; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.8, 1.8);
  }

  return finalizeColorTexture(canvas, maxAniso, 36, 36);
}

export function createConcreteTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#676e76';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete slab tonal variation
  for (let gy = 0; gy < size; gy += 64) {
    for (let gx = 0; gx < size; gx += 64) {
      const shade = 98 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
      ctx.fillRect(gx + 1, gy + 1, 62, 62);
    }
  }

  // Fine mineral grain & weathering oil spots
  for (let i = 0; i < 12000; i++) {
    const v = 80 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.42)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  for (let i = 0; i < 18; i++) {
    const ox = Math.random() * size;
    const oy = Math.random() * size;
    const r = 10 + Math.random() * 24;
    const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, r);
    g.addColorStop(0, 'rgba(20, 24, 28, 0.25)');
    g.addColorStop(1, 'rgba(20, 24, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(ox - r, oy - r, r * 2, r * 2);
  }

  // Expansion tar joints
  ctx.strokeStyle = 'rgba(22, 26, 32, 0.6)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= size; g += 64) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, maxAniso, 6, 6);
}

export function createConcreteNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const seam = x % 32 < 2 || y % 32 < 2 ? -0.45 : 0;
      heights[y * size + x] = seam + (Math.random() - 0.5) * 0.14;
    }
  }
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeNormalTexture(canvas, maxAniso, 6, 6);
}

export function createCorrugatedSteelTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a5460';
  ctx.fillRect(0, 0, size, size);

  // Corrugated ribs + weathered steel sheen
  const ribW = 16;
  for (let x = 0; x < size; x += ribW) {
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0, '#37404a');
    g.addColorStop(0.35, '#596473');
    g.addColorStop(0.65, '#47515d');
    g.addColorStop(1, '#313942');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, ribW, size);
  }

  // Horizontal structural plate overlap & rivets
  for (let y = 64; y < size; y += 128) {
    ctx.fillStyle = 'rgba(15, 20, 26, 0.45)';
    ctx.fillRect(0, y, size, 3);
    ctx.fillStyle = 'rgba(200, 215, 230, 0.22)';
    for (let x = 6; x < size; x += 16) {
      ctx.fillRect(x, y - 5, 2, 2);
    }
  }

  // Subtle vertical rain grime streaks
  for (let i = 0; i < 65; i++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    ctx.fillStyle = 'rgba(15, 20, 26, 0.14)';
    ctx.fillRect(sx, sy, 2 + Math.random() * 4, 24 + Math.random() * 80);
  }

  return finalizeColorTexture(canvas, maxAniso, 3, 2);
}

export function createCorrugatedSteelNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rib = Math.sin((x / 8) * Math.PI * 2) * 0.65;
      const seam = y % 64 < 2 ? -0.35 : 0;
      heights[y * size + x] = rib + seam;
    }
  }
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeNormalTexture(canvas, maxAniso, 3, 2);
}

export function createFuelTankTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b949e';
  ctx.fillRect(0, 0, size, size);

  // Welded steel ring seams
  ctx.strokeStyle = 'rgba(28, 34, 42, 0.48)';
  ctx.lineWidth = 2;
  for (let y = 80; y < size; y += 85) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let x = 64; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Yellow & black hazard band + aviation JP-8 fuel stencil
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 175, size, 32);
  ctx.fillStyle = '#18181b';
  for (let x = -32; x < size + 32; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 175);
    ctx.lineTo(x + 22, 175);
    ctx.lineTo(x + 6, 207);
    ctx.lineTo(x - 16, 207);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('JP-8 AVIATION', 256, 268);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('FLAMMABLE', 256, 304);

  // Weathering patina streaks
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 14);
  }

  return finalizeColorTexture(canvas, maxAniso);
}

export function createBarkTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#533c29';
  ctx.fillRect(0, 0, w, h);

  // Deep vertical bark fissures & sun-bleached ridges
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle =
      i % 3 === 0 ? '#322215' : i % 3 === 1 ? '#694e36' : '#43301f';
    ctx.fillRect(x, y, 2 + Math.random() * 5, 28 + Math.random() * 90);
  }
  // Subtle green lichen spots
  ctx.fillStyle = 'rgba(72, 102, 54, 0.28)';
  for (let i = 0; i < 60; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, maxAniso, 2, 3);
}

export function createBarkNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      heights[y * size + x] =
        Math.sin(u * 12 + Math.sin(v * 3) * 1.4) * 0.55 +
        Math.cos(u * 23 - v * 2) * 0.25 +
        (Math.random() - 0.5) * 0.22;
    }
  }
  const strength = 2.8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeNormalTexture(canvas, maxAniso, 2, 3);
}

export function createFoliageTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa894';
  ctx.fillRect(0, 0, size, size);

  // Neutral-green dappled leaf clusters (tinted by instanceColor)
  const tones = ['#b5c4ab', '#75856f', '#92a489', '#61715c', '#cad6bf'];
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.45 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * size,
      Math.random() * size,
      3 + Math.random() * 8,
      2 + Math.random() * 5,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return finalizeColorTexture(canvas, maxAniso, 2, 2);
}

export function createPalmFrondTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Central stem rachis (bottom y=506 up to tip y=16)
  const stemGrad = ctx.createLinearGradient(128, h, 128, 12);
  stemGrad.addColorStop(0, '#5d7332');
  stemGrad.addColorStop(1, '#7ea346');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 504);
  ctx.lineTo(128, 18);
  ctx.stroke();

  // Feathered palm leaflets radiating symmetrically along both sides
  const pairs = 26;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const py = 486 - t * 454;
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const len = 26 + envelope * 94;
    const width = 5.5 + envelope * 4.5;
    for (const side of [-1, 1]) {
      const tipX = 128 + side * len;
      const tipY = py - 24 - envelope * 18;
      const leafGrad = ctx.createLinearGradient(128, py, tipX, tipY);
      leafGrad.addColorStop(0, '#4f7a2c');
      leafGrad.addColorStop(0.55, '#689c3b');
      leafGrad.addColorStop(1, '#84b34b');
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(128, py + width * 0.45);
      ctx.quadraticCurveTo(128 + side * len * 0.55, py - 18, tipX, tipY);
      ctx.quadraticCurveTo(128 + side * len * 0.55, py - 4, 128, py - width * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }

  return finalizeColorTexture(canvas, maxAniso);
}

export function createLeafSprigTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Fine branching woody twig stem
  ctx.strokeStyle = '#5c422a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.quadraticCurveTo(118, 150, 130, 38);
  ctx.stroke();

  // Secondary twigs
  const subBranches: [number, number, number, number][] = [
    [124, 190, 56, 148],
    [122, 168, 196, 132],
    [124, 128, 48, 86],
    [126, 110, 204, 72],
    [128, 72, 82, 34],
    [128, 66, 178, 30],
  ];
  ctx.lineWidth = 3;
  for (const [x1, y1, x2, y2] of subBranches) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Neutral-green pointed leaves (tinted per tree instanceColor)
  const leafSpots: [number, number, number, number, number][] = [
    [54, 146, -2.5, 34, 14],
    [76, 162, -2.1, 28, 12],
    [92, 178, -2.7, 24, 11],
    [198, 130, -0.6, 34, 14],
    [172, 146, -0.9, 28, 12],
    [154, 162, -0.4, 24, 11],
    [46, 84, -2.3, 36, 15],
    [74, 102, -2.0, 30, 13],
    [96, 118, -2.5, 25, 11],
    [206, 70, -0.7, 36, 15],
    [176, 88, -1.0, 30, 13],
    [152, 104, -0.5, 25, 11],
    [80, 34, -2.0, 30, 13],
    [102, 52, -2.3, 26, 11],
    [178, 30, -1.0, 30, 13],
    [154, 48, -0.7, 26, 11],
    [129, 28, -1.55, 34, 14],
    [122, 74, -1.75, 26, 12],
    [136, 134, -1.35, 26, 12],
  ];
  for (let i = 0; i < leafSpots.length; i++) {
    const [lx, ly, ang, len, wid] = leafSpots[i];
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, i % 2 === 0 ? '#687e5c' : '#7b946c');
    grad.addColorStop(0.6, i % 2 === 0 ? '#9ab587' : '#a8c295');
    grad.addColorStop(1, '#c4daa9');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len * 0.2, 0);
    ctx.quadraticCurveTo(len * 0.35, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.35, wid, -len * 0.2, 0);
    ctx.closePath();
    ctx.fill();
    // Subtle central vein
    ctx.strokeStyle = 'rgba(220, 238, 196, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.1, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  }

  return finalizeColorTexture(canvas, maxAniso);
}

export function createHeartwoodTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8a373';
  ctx.fillRect(0, 0, size, size);

  // Vertical fibrous split-wood streaks
  for (let x = 0; x < size; x += 2) {
    const shade = (Math.sin(x * 0.42) + Math.random() * 0.9) * 14;
    const r = Math.min(245, Math.max(120, Math.round(198 + shade)));
    const g = Math.min(220, Math.max(92, Math.round(161 + shade * 0.85)));
    const b = Math.min(180, Math.max(60, Math.round(112 + shade * 0.65)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, 0, 2, size);
  }
  // Darker splinter stress lines
  ctx.fillStyle = 'rgba(92, 60, 32, 0.28)';
  for (let i = 0; i < 42; i++) {
    ctx.fillRect(
      Math.random() * size,
      Math.random() * size,
      1 + Math.random() * 2,
      18 + Math.random() * 44,
    );
  }

  return finalizeColorTexture(canvas, maxAniso, 1, 2);
}

export function createRockTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#73787e';
  ctx.fillRect(0, 0, size, size);

  // Volcanic mineral bands & cracks
  const tones = ['#5a6066', '#858a90', '#676b6e', '#92969b', '#4d5258'];
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.2 + Math.random() * 0.25;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * size,
      Math.random() * size,
      12 + Math.random() * 48,
      5 + Math.random() * 14,
      (Math.random() - 0.5) * 0.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(18, 22, 26, 0.42)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 75; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 48;
      y += (Math.random() - 0.5) * 32;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, maxAniso, 2, 2);
}

export function createRockNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      heights[y * size + x] =
        Math.sin(u * 4 + v * 7) * 0.35 +
        Math.cos(u * 9 - v * 3) * 0.22 +
        Math.sin(u * 17 + v * 13) * 0.14 +
        (Math.random() - 0.5) * 0.15;
    }
  }
  const strength = 3.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeNormalTexture(canvas, maxAniso, 2, 2);
}

export function createCloudPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Soft overlapping cumulus lobes — bright sunlit dome & cooler shadowed base
  const lobes: [number, number, number, string, string][] = [
    [128, 134, 96, 'rgba(225, 232, 240, 0.36)', 'rgba(225, 232, 240, 0)'],
    [92, 138, 72, 'rgba(232, 238, 245, 0.32)', 'rgba(232, 238, 245, 0)'],
    [164, 138, 74, 'rgba(232, 238, 245, 0.32)', 'rgba(232, 238, 245, 0)'],
    [126, 98, 76, 'rgba(255, 255, 255, 0.46)', 'rgba(255, 255, 255, 0)'],
    [96, 114, 58, 'rgba(252, 253, 255, 0.36)', 'rgba(252, 253, 255, 0)'],
    [158, 114, 60, 'rgba(252, 253, 255, 0.36)', 'rgba(252, 253, 255, 0)'],
    [128, 158, 84, 'rgba(198, 210, 224, 0.28)', 'rgba(198, 210, 224, 0)'],
  ];

  for (const [cx, cy, r, c0, c1] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, c0);
    g.addColorStop(0.58, c0.replace(/[\d.]+\)$/, '0.16)'));
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function finalizeNormalTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createAircraftSkinTexture(
  baseHex: string,
  panelHex: string,
  stripeHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // High-frequency brushed aerospace aluminum & airflow weathering streaks
  for (let i = 0; i < 9500; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.042)';
    ctx.fillRect(
      Math.random() * size,
      Math.random() * size,
      20 + Math.random() * 44,
      1.5,
    );
  }

  // Multi-panel metallic tonal variation
  ctx.fillStyle = panelHex;
  ctx.globalAlpha = 0.3;
  ctx.fillRect(0, 128, size, 240);
  ctx.fillRect(0, 620, size, 190);
  ctx.fillRect(256, 380, 512, 160);
  ctx.globalAlpha = 1;

  // Exhaust & gun-bay soot shading near rear quarter
  const soot = ctx.createLinearGradient(0, 820, 0, size);
  soot.addColorStop(0, 'rgba(0,0,0,0)');
  soot.addColorStop(1, 'rgba(10,12,16,0.28)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 820, size, 204);

  // Tactical squadron accent stripe + thin trim
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 470, size, 42);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
  ctx.fillRect(0, 464, size, 6);
  ctx.fillRect(0, 512, size, 6);

  // Panel seams, access hatches & grime along joints
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 2.4;
  for (let y = 128; y < size; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let x = 256; x < size; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.lineWidth = 2;
  for (const [hx, hy, hw, hh] of [
    [96, 170, 130, 90],
    [410, 170, 180, 95],
    [760, 170, 140, 90],
    [130, 650, 160, 110],
    [680, 650, 170, 110],
  ]) {
    ctx.strokeRect(hx, hy, hw, hh);
  }

  // Maintenance warning stencils
  ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('NO STEP', 112, 200);
  ctx.fillText('DANGER JET INTAKE', 425, 200);
  ctx.fillText('RESCUE', 705, 685);

  // Fine rivets
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  for (let y = 136; y < size; y += 128) {
    for (let x = 16; x < size; x += 32) {
      ctx.fillRect(x, y, 2.5, 2.5);
      ctx.fillRect(x, y - 18, 2.5, 2.5);
    }
  }

  return finalizeColorTexture(canvas, maxAniso);
}

export function createAircraftNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Flat neutral normal (128, 128, 255)
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);

  // Beveled panel seam grooves
  for (let y = 128; y < size; y += 128) {
    ctx.fillStyle = 'rgb(128,96,245)';
    ctx.fillRect(0, y - 2, size, 2);
    ctx.fillStyle = 'rgb(128,160,245)';
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 256; x < size; x += 256) {
    ctx.fillStyle = 'rgb(96,128,245)';
    ctx.fillRect(x - 2, 0, 2, size);
    ctx.fillStyle = 'rgb(160,128,245)';
    ctx.fillRect(x, 0, 2, size);
  }

  ctx.strokeStyle = 'rgb(112,128,248)';
  ctx.lineWidth = 2;
  for (const [hx, hy, hw, hh] of [
    [96, 170, 130, 90],
    [410, 170, 180, 95],
    [760, 170, 140, 90],
    [130, 650, 160, 110],
    [680, 650, 170, 110],
  ]) {
    ctx.strokeRect(hx, hy, hw, hh);
  }

  // Raised flush rivet dimples
  for (let y = 136; y < size; y += 128) {
    for (let x = 16; x < size; x += 32) {
      ctx.fillStyle = 'rgb(152,152,255)';
      ctx.fillRect(x, y, 3, 3);
      ctx.fillRect(x, y - 18, 3, 3);
    }
  }

  return finalizeNormalTexture(canvas, maxAniso);
}

/**
 * Exact Lockheed Martin F-35 Lightning II Have Glass V RAM Coating Texture:
 * - Dark Gunship-Slate Stealth Gray (#495058)
 * - Lighter Compass Ghost Gray (#717983) sawtooth/zig-zag RAM tape seams & access panel borders
 * - Low-visibility subdued charcoal USAF roundel & tactical maintenance stencils
 */
export function createF35SkinTexture(
  baseHex: string,
  ramTapeHex: string,
  stencilHex: string,
  maxAniso: number,
  panelHex = '#3f464e',
  stripeHex?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base stealth/squadron airframe coat
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Micro-flake metallic-matte airflow mottling
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.022)' : 'rgba(10,14,20,0.032)';
    ctx.fillRect(
      Math.random() * 1024,
      Math.random() * 1024,
      18 + Math.random() * 44,
      1.5,
    );
  }

  // Composite panel tonal variation
  ctx.fillStyle = panelHex;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 96, 1024, 160);
  ctx.fillRect(0, 560, 1024, 180);
  ctx.globalAlpha = 1;

  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 444, 1024, 28);
    ctx.fillRect(0, 744, 1024, 18);
  }

  // Sawtooth/zig-zag RAM tape seams & access panel borders
  const drawSawtoothSeamY = (y: number, teeth = 24, amp = 14) => {
    ctx.strokeStyle = ramTapeHex;
    ctx.lineWidth = 9;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    const step = 1024 / teeth;
    for (let i = 0; i <= teeth; i++) {
      const px = i * step;
      const py = y + (i % 2 === 0 ? -amp : amp);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Inner hairline panel gap
    ctx.strokeStyle = 'rgba(16, 20, 26, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };

  drawSawtoothSeamY(180, 26, 13);
  drawSawtoothSeamY(490, 28, 14);
  drawSawtoothSeamY(810, 26, 13);

  // Longitudinal RAM access door outlines & stealth tape borders
  ctx.strokeStyle = ramTapeHex;
  ctx.lineWidth = 6;
  for (const [rx, ry, rw, rh] of [
    [90, 235, 190, 175],
    [350, 245, 220, 165],
    [650, 235, 240, 175],
    [130, 550, 210, 195],
    [430, 560, 200, 185],
    [710, 550, 210, 195],
  ]) {
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
    ctx.strokeStyle = ramTapeHex;
    ctx.lineWidth = 6;
  }

  // Low-visibility tactical USAF Star-and-Bar & maintenance stencils
  const drawLowVisStarAndBar = (cx: number, cy: number, s: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = ramTapeHex;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(-s * 1.4, -s * 0.22, s * 2.8, s * 0.44);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = baseHex;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const a2 = a1 + Math.PI / 5;
      const r1 = s * 0.46;
      const r2 = s * 0.19;
      if (i === 0) ctx.moveTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
      else ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
      ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawLowVisStarAndBar(260, 322, 24);
  drawLowVisStarAndBar(760, 646, 24);

  // Subtle low-vis NO STEP / DANGER markings
  ctx.fillStyle = stencilHex;
  ctx.font = 'bold 14px monospace';
  ctx.globalAlpha = 0.72;
  ctx.fillText('NO STEP', 110, 260);
  ctx.fillText('NO STEP', 725, 575);
  ctx.fillText('RESCUE', 370, 270);
  ctx.globalAlpha = 1;

  return finalizeColorTexture(canvas, maxAniso);
}

export function createF35NormalMap(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth radar-absorbent flush composite surface
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 512, 512);

  // Crisp shallow flush sawtooth RAM seam grooves (zero legacy protruding rivets)
  const drawSeam = (y: number, teeth = 24, amp = 7) => {
    ctx.strokeStyle = 'rgb(128,108,248)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const step = 512 / teeth;
    for (let i = 0; i <= teeth; i++) {
      const px = i * step;
      const py = y + (i % 2 === 0 ? -amp : amp);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  drawSeam(90, 26, 6.5);
  drawSeam(245, 28, 7);
  drawSeam(405, 26, 6.5);

  ctx.strokeStyle = 'rgb(112,128,248)';
  ctx.lineWidth = 1.5;
  for (const [rx, ry, rw, rh] of [
    [45, 118, 95, 88],
    [175, 122, 110, 82],
    [325, 118, 120, 88],
    [65, 275, 105, 98],
    [215, 280, 100, 92],
    [355, 275, 105, 98],
  ]) {
    ctx.strokeRect(rx, ry, rw, rh);
  }

  return finalizeNormalTexture(canvas, maxAniso);
}

export function createTerrainNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const ny = (y / size) * Math.PI * 2;
      const h =
        Math.sin(nx * 3 + ny * 2) * 0.4 +
        Math.cos(nx * 7 - ny * 5) * 0.25 +
        Math.sin(nx * 13 + ny * 11) * 0.16 +
        Math.cos(nx * 23 - ny * 19) * 0.1 +
        (Math.random() - 0.5) * 0.18;
      heights[y * size + x] = h;
    }
  }

  const strength = 3.1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeNormalTexture(canvas, maxAniso, 36, 36);
}

export function createWaterNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const h =
        Math.sin(u * 4 + v * 2) * 0.34 +
        Math.cos(u * 6 - v * 5) * 0.24 +
        Math.sin(u * 11 + v * 9) * 0.18 +
        Math.cos(u * 17 - v * 15) * 0.12 +
        Math.sin(u * 29 + v * 23) * 0.08;
      heights[y * size + x] = h;
    }
  }

  const strength = 2.3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeNormalTexture(canvas, maxAniso, 42, 42);
}

export function createSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0.0, '#071734');
  grad.addColorStop(0.22, '#18467a');
  grad.addColorStop(0.4, '#4e85b5');
  grad.addColorStop(0.485, '#9ec2de');
  grad.addColorStop(0.515, '#e8dccd');
  grad.addColorStop(0.58, '#6684a0');
  grad.addColorStop(1.0, '#0b1929');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  // Realistic high-altitude striated cirrus & altostratus cloud wisps
  for (let i = 0; i < 160; i++) {
    const cx = Math.random() * 2048;
    const cy = 120 + Math.random() * 340;
    const w = 140 + Math.random() * 380;
    const h = 4 + Math.random() * 14;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.5);
    cGrad.addColorStop(0, 'rgba(255, 251, 245, 0.18)');
    cGrad.addColorStop(0.6, 'rgba(255, 250, 242, 0.07)');
    cGrad.addColorStop(1, 'rgba(255, 250, 242, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      w * 0.5,
      h,
      (Math.random() - 0.5) * 0.14,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createParticleGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 238, 198, 0.88)');
  grad.addColorStop(0.65, 'rgba(249, 115, 22, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWingVaporTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Base elliptical condensation cloud hugging mid-wing shock line
  const baseGrad = ctx.createRadialGradient(118, 128, 10, 128, 128, 118);
  baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  baseGrad.addColorStop(0.45, 'rgba(241, 248, 255, 0.58)');
  baseGrad.addColorStop(0.78, 'rgba(224, 242, 254, 0.18)');
  baseGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Chordwise high-speed airstream streaks sweeping front-to-back across the wing
  for (let i = 0; i < 42; i++) {
    const sx = 24 + (i / 42) * 204 + (Math.random() - 0.5) * 6;
    const syTop = 26 + Math.random() * 44;
    const syBot = 175 + Math.random() * 58;
    const streak = ctx.createLinearGradient(sx, syTop, sx, syBot);
    streak.addColorStop(0, 'rgba(255, 255, 255, 0)');
    streak.addColorStop(0.32, 'rgba(255, 255, 255, 0.34)');
    streak.addColorStop(0.7, 'rgba(240, 249, 255, 0.22)');
    streak.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = streak;
    ctx.fillRect(sx - 2, syTop, 4 + Math.random() * 5, syBot - syTop);
  }

  // Soft edge vignette fade so polygon seams disappear completely
  ctx.globalCompositeOperation = 'destination-in';
  const maskX = ctx.createLinearGradient(0, 0, 256, 0);
  maskX.addColorStop(0, 'rgba(0,0,0,0)');
  maskX.addColorStop(0.14, 'rgba(0,0,0,1)');
  maskX.addColorStop(0.84, 'rgba(0,0,0,1)');
  maskX.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = maskX;
  ctx.fillRect(0, 0, 256, 256);

  const maskY = ctx.createLinearGradient(0, 0, 0, 256);
  maskY.addColorStop(0, 'rgba(0,0,0,0)');
  maskY.addColorStop(0.16, 'rgba(0,0,0,1)');
  maskY.addColorStop(0.78, 'rgba(0,0,0,1)');
  maskY.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = maskY;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMfdRadarTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#031109';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle CRT scanlines
  ctx.fillStyle = 'rgba(34, 197, 94, 0.04)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Outer bezel grid & radar sweep arcs
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.48)';
  ctx.lineWidth = 2;
  for (const r of [100, 195, 290, 385]) {
    ctx.beginPath();
    ctx.arc(256, 448, r, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.stroke();
  }

  // Azimuth rays
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.28)';
  for (const ang of [-0.95, -0.5, 0, 0.5, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(256, 448);
    ctx.lineTo(256 + Math.sin(ang) * 390, 448 - Math.cos(ang) * 390);
    ctx.stroke();
  }

  // B-scope scan cone glow
  const coneGrad = ctx.createRadialGradient(256, 448, 20, 256, 448, 390);
  coneGrad.addColorStop(0, 'rgba(34, 197, 94, 0.24)');
  coneGrad.addColorStop(1, 'rgba(34, 197, 94, 0.03)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(256, 448);
  ctx.arc(256, 448, 390, -Math.PI * 0.62, -Math.PI * 0.4);
  ctx.closePath();
  ctx.fill();

  // Enemy target bricks & lock diamond
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(168, 205, 18, 8);
  ctx.fillRect(326, 265, 18, 8);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.strokeRect(240, 152, 32, 32);
  ctx.beginPath();
  ctx.moveTo(256, 140);
  ctx.lineTo(256, 196);
  ctx.stroke();

  // Edge OSB Labels
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  for (const [lx, lbl] of [
    [96, 'RWS'],
    [176, 'A/A'],
    [256, '40NM'],
    [336, 'SIL'],
    [416, 'AZ'],
  ] as const) {
    ctx.fillText(lbl, lx, 32);
  }
  ctx.fillText('MENU', 96, 492);
  ctx.fillText('TWS', 256, 492);
  ctx.fillText('EXP', 416, 492);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createMfdAdiTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#04111c';
  ctx.fillRect(0, 0, 512, 512);

  // Synthetic Attitude Ball
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 246, 138, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(100, 90, 312, 156);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(100, 246, 312, 160);

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(110, 246);
  ctx.lineTo(402, 246);
  ctx.stroke();

  ctx.lineWidth = 2;
  for (const dy of [-80, -40, 40, 80]) {
    ctx.beginPath();
    ctx.moveTo(212, 246 + dy);
    ctx.lineTo(300, 246 + dy);
    ctx.stroke();
  }
  ctx.restore();

  // Outer ADI ring + aircraft symbol
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 246, 140, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(210, 246);
  ctx.lineTo(240, 246);
  ctx.lineTo(256, 260);
  ctx.lineTo(272, 246);
  ctx.lineTo(302, 246);
  ctx.stroke();

  // Engine / Fuel Side Tapes
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('RPM 101%', 28, 86);
  ctx.fillText('EGT 645C', 28, 118);
  ctx.fillText('FF  7200', 28, 150);
  ctx.textAlign = 'right';
  ctx.fillText('FUEL 94%', 484, 86);
  ctx.fillText('HYD 3000', 484, 118);
  ctx.fillText('G   1.0', 484, 150);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('ADI', 96, 32);
  ctx.fillText('HUD', 256, 32);
  ctx.fillText('ENG', 416, 32);
  ctx.fillText('MENU', 96, 492);
  ctx.fillText('CHK', 256, 492);
  ctx.fillText('BIT', 416, 492);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createMfdStoresTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07110d';
  ctx.fillRect(0, 0, 512, 512);

  // Hornet Wing Planform Silhouette
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 128);
  ctx.lineTo(276, 195);
  ctx.lineTo(426, 282);
  ctx.lineTo(420, 315);
  ctx.lineTo(286, 298);
  ctx.lineTo(286, 368);
  ctx.lineTo(226, 368);
  ctx.lineTo(226, 298);
  ctx.lineTo(92, 315);
  ctx.lineTo(86, 282);
  ctx.lineTo(236, 195);
  ctx.closePath();
  ctx.stroke();

  // Pylon Weapon Status Boxes
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  for (const [bx, by, lbl, col] of [
    [94, 342, 'AIM9X', '#4ade80'],
    [164, 342, '9M', '#fbbf24'],
    [256, 412, 'M61 20MM', '#38bdf8'],
    [348, 342, '9M', '#fbbf24'],
    [418, 342, 'AIM9X', '#4ade80'],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.strokeRect(bx - 42, by - 20, 84, 30);
    ctx.fillStyle = col;
    ctx.fillText(lbl, bx, by + 2);
  }

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('STORES · ARMED', 256, 56);
  ctx.font = 'bold 19px monospace';
  ctx.fillText('GUN', 96, 490);
  ctx.fillText('MSL', 256, 490);
  ctx.fillText('JETT', 416, 490);

  return finalizeColorTexture(canvas, maxAniso);
}

export function createUfcPanelTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07140d';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CH 04   A/A', 28, 66);
  ctx.fillText('127.50  NAV', 28, 126);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('IFF 4201  ON', 28, 192);

  return finalizeColorTexture(canvas, maxAniso);
}

/**
 * Authentic Lockheed Martin F-35 Lightning II 20x8-inch Panoramic Cockpit Display (PCD)
 * Wide glass touchscreen with TSD Tactical Map, EFI/ADI Attitude & F135 Engine Telemetry, and Weapons Bay Stores
 */
export function createF35PcdTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 410;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian anti-reflective avionics glass
  ctx.fillStyle = '#040910';
  ctx.fillRect(0, 0, 1024, 410);

  // Subtle LCD pixel scanlines
  ctx.fillStyle = 'rgba(56, 189, 248, 0.03)';
  for (let y = 0; y < 410; y += 3) {
    ctx.fillRect(0, y, 1024, 1);
  }

  // Dual Touch-Window Dividers + Top Touch Ribbon
  ctx.strokeStyle = '#1e3a52';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 1008, 394);
  ctx.beginPath();
  ctx.moveTo(410, 44);
  ctx.lineTo(410, 398);
  ctx.moveTo(735, 44);
  ctx.lineTo(735, 398);
  ctx.moveTo(8, 44);
  ctx.lineTo(1016, 44);
  ctx.stroke();

  // Top F-35 Portal Bar Tabs
  const tabs = ['TSD-1', 'TFLIR', 'DAS', 'ENG/FUEL', 'SMS', 'EW', 'CNI', 'BIT'];
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  tabs.forEach((lbl, idx) => {
    const tx = 70 + idx * 124;
    const active = idx === 0 || idx === 3 || idx === 4;
    ctx.fillStyle = active ? 'rgba(16, 185, 129, 0.22)' : 'rgba(30, 41, 59, 0.65)';
    ctx.fillRect(tx - 54, 12, 108, 26);
    ctx.strokeStyle = active ? '#34d399' : '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx - 54, 12, 108, 26);
    ctx.fillStyle = active ? '#6ee7b7' : '#94a3b8';
    ctx.fillText(lbl, tx, 31);
  });

  // Left Portal: Tactical Situation Display (TSD)
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 2;
  for (const r of [65, 125, 185]) {
    ctx.beginPath();
    ctx.arc(208, 250, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
  ctx.beginPath();
  ctx.moveTo(208, 60);
  ctx.lineTo(208, 390);
  ctx.moveTo(30, 250);
  ctx.lineTo(385, 250);
  ctx.stroke();

  // Ownship F-35 icon + hostile tracks
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(208, 236);
  ctx.lineTo(220, 260);
  ctx.lineTo(208, 254);
  ctx.lineTo(196, 260);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.5;
  for (const [hx, hy] of [
    [142, 155],
    [282, 178],
    [214, 118],
  ]) {
    ctx.strokeRect(hx - 10, hy - 10, 20, 20);
  }
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('APG-81 AESA · 40NM', 22, 72);
  ctx.fillText('MADL LINK: ACTIVE', 22, 386);

  // Center Portal: Attitude Horizon + P&W F135 Engine Telemetry
  ctx.save();
  ctx.beginPath();
  ctx.arc(572, 195, 96, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#0b4a6e';
  ctx.fillRect(460, 80, 224, 115);
  ctx.fillStyle = '#6c3614';
  ctx.fillRect(460, 195, 224, 120);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(470, 195);
  ctx.lineTo(674, 195);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(572, 195, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('F135-PW-100', 428, 326);
  ctx.fillText('N1  102%   EGT 682C', 428, 354);
  ctx.fillText('FUEL 94%   HYD 4000', 428, 382);

  // Right Portal: F-35 Stealth Planform & Stores Management (SMS)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(876, 86);
  ctx.lineTo(896, 146);
  ctx.lineTo(978, 222);
  ctx.lineTo(978, 260);
  ctx.lineTo(918, 250);
  ctx.lineTo(942, 314);
  ctx.lineTo(898, 314);
  ctx.lineTo(876, 286);
  ctx.lineTo(854, 314);
  ctx.lineTo(810, 314);
  ctx.lineTo(834, 250);
  ctx.lineTo(774, 260);
  ctx.lineTo(774, 222);
  ctx.lineTo(856, 146);
  ctx.closePath();
  ctx.stroke();

  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('GAU-22/A 25MM', 876, 352);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('AIM-120C / 9X RDY', 876, 380);

  return finalizeColorTexture(canvas, maxAniso);
}


