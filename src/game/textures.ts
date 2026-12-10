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
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 1024);

  // Asphalt aggregate speckle
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const v = 30 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rubber tire skid marks near touchdown zones (both runway ends)
  ctx.fillStyle = 'rgba(10, 12, 16, 0.42)';
  for (let i = 0; i < 28; i++) {
    const rx = 185 + Math.random() * 142;
    ctx.fillRect(rx, 95 + Math.random() * 155, 3 + Math.random() * 3, 70 + Math.random() * 65);
    ctx.fillRect(rx, 725 + Math.random() * 155, 3 + Math.random() * 3, 70 + Math.random() * 65);
  }

  // Subtle asphalt expansion cracks & weather patches
  ctx.strokeStyle = 'rgba(12, 14, 18, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 24; i++) {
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
  ctx.fillStyle = 'rgba(238, 242, 246, 0.9)';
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
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#47553b';
  ctx.fillRect(0, 0, 512, 512);

  // Organic highland moss, dry coastal scrub, volcanic soil & stone patches
  const palette = ['#4d5d3f', '#38462f', '#5d5c43', '#66604d', '#2f3a29', '#565955'];
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.16 + Math.random() * 0.24;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 512,
      Math.random() * 512,
      8 + Math.random() * 34,
      5 + Math.random() * 24,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine granular soil/grass micro-detail
  for (let i = 0; i < 16000; i++) {
    const shade =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillStyle = shade;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }

  return finalizeColorTexture(canvas, maxAniso, 32, 32);
}

export function createConcreteTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#646b73';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3000; i++) {
    const v = 85 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  ctx.strokeStyle = 'rgba(25, 29, 34, 0.45)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= 256; g += 64) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(256, g);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, maxAniso, 4, 4);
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
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed aluminum grain & weathering streaks
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 14 + Math.random() * 24, 1);
  }

  // Subtle panel tonal variation
  ctx.fillStyle = panelHex;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 64, 512, 128);
  ctx.fillRect(0, 320, 512, 96);
  ctx.globalAlpha = 1;

  // Tactical squadron accent stripe + thin trim
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 236, 512, 24);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillRect(0, 232, 512, 4);
  ctx.fillRect(0, 260, 512, 4);

  // Panel seams & grime along joints
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 128; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Fine rivets
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let y = 70; y < 512; y += 64) {
    for (let x = 12; x < 512; x += 24) {
      ctx.fillRect(x, y, 2, 2);
      ctx.fillRect(x, y - 14, 2, 2);
    }
  }

  return finalizeColorTexture(canvas, maxAniso);
}

export function createAircraftNormalMap(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Flat neutral normal (128, 128, 255)
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 512, 512);

  // Beveled panel seam grooves
  for (let y = 64; y < 512; y += 64) {
    ctx.fillStyle = 'rgb(128,96,245)';
    ctx.fillRect(0, y - 2, 512, 2);
    ctx.fillStyle = 'rgb(128,160,245)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let x = 128; x < 512; x += 128) {
    ctx.fillStyle = 'rgb(96,128,245)';
    ctx.fillRect(x - 2, 0, 2, 512);
    ctx.fillStyle = 'rgb(160,128,245)';
    ctx.fillRect(x, 0, 2, 512);
  }

  // Raised rivet bumps
  for (let y = 70; y < 512; y += 64) {
    for (let x = 12; x < 512; x += 24) {
      ctx.fillStyle = 'rgb(150,150,255)';
      ctx.fillRect(x, y, 3, 3);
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
  const size = 256;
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
        Math.sin(nx * 13 + ny * 11) * 0.15 +
        (Math.random() - 0.5) * 0.18;
      heights[y * size + x] = h;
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
  return finalizeNormalTexture(canvas, maxAniso, 32, 32);
}

export function createWaterNormalMap(maxAniso: number): THREE.CanvasTexture {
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
      const h =
        Math.sin(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 6 - v * 5) * 0.25 +
        Math.sin(u * 11 + v * 9) * 0.16 +
        Math.cos(u * 17 - v * 15) * 0.1;
      heights[y * size + x] = h;
    }
  }

  const strength = 1.9;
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
  return finalizeNormalTexture(canvas, maxAniso, 34, 34);
}

export function createSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#0a1e3f');
  grad.addColorStop(0.22, '#1d4b82');
  grad.addColorStop(0.4, '#548ab8');
  grad.addColorStop(0.485, '#9ec0db');
  grad.addColorStop(0.515, '#e8dccd');
  grad.addColorStop(0.58, '#6e8ba6');
  grad.addColorStop(1.0, '#0d1b2b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Realistic high-altitude striated cirrus cloud bands
  for (let i = 0; i < 90; i++) {
    const cx = Math.random() * 1024;
    const cy = 75 + Math.random() * 165;
    const w = 100 + Math.random() * 230;
    const h = 3 + Math.random() * 10;
    const cGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.5);
    cGrad.addColorStop(0, 'rgba(255, 250, 242, 0.19)');
    cGrad.addColorStop(1, 'rgba(255, 250, 242, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.5, h, (Math.random() - 0.5) * 0.12, 0, Math.PI * 2);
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


