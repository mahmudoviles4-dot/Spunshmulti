import * as THREE from 'three';
import type { FaceStyle, ShirtPattern } from '../shared/types.ts';

function finishTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, maxAniso = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createCheckerTexture(colorA: string, colorB: string, repeat = 4, maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);
  return finishTex(c, repeat, repeat, maxAniso);
}

export function createHazardStripeTexture(colorA = '#FACC15', colorB = '#1E293B', repeat = 3, maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colorB;
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 + 256, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  return finishTex(c, repeat, repeat, maxAniso);
}

export function createConveyorTexture(reverse = false, maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#334155';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 12);
  }
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dir = reverse ? -1 : 1;
  for (const cy of [64, 192]) {
    ctx.beginPath();
    ctx.moveTo(64, cy - 24 * dir);
    ctx.lineTo(128, cy + 20 * dir);
    ctx.lineTo(192, cy - 24 * dir);
    ctx.stroke();
  }
  return finishTex(c, 1, 2, maxAniso);
}

export function createGrassTexture(base = '#52B788', accent = '#40916C', maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = accent;
  for (let i = 0; i < 60; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    ctx.fillRect(x, y, 14, 14);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 30; i++) {
    const x = (i * 71) % 256;
    const y = (i * 53) % 256;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  return finishTex(c, 3, 3, maxAniso);
}

export function createBounceTexture(color = '#FF5A5F', maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(128, 128, 22, 0, Math.PI * 2);
  ctx.fill();
  return finishTex(c, 1, 1, maxAniso);
}

export function createShirtTexture(color: string, pattern: ShirtPattern): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === 'stripes') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let y = 0; y < 256; y += 44) {
      ctx.fillRect(0, y, 256, 18);
    }
  } else if (pattern === 'checkers') {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let x = 0; x < 256; x += 64) {
      for (let y = 0; y < 256; y += 64) {
        if ((x / 64 + y / 64) % 2 === 0) ctx.fillRect(x, y, 64, 64);
      }
    }
  } else if (pattern === 'star') {
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const cx = 128;
    const cy = 112;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 48 : 22;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFaceTexture(
  face: FaceStyle,
  override?: 'ouch' | 'victory' | null,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Rosy cartoon cheeks
  ctx.fillStyle = 'rgba(255, 105, 130, 0.35)';
  ctx.beginPath();
  ctx.ellipse(68, 152, 20, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(188, 152, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawEye = (x: number, y: number, rx = 18, ry = 22, px = 0, py = 0) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(x + px, y + py, Math.min(rx, ry) * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x + px + 3, y + py - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  };

  if (override === 'ouch') {
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    // X eyes
    for (const ex of [88, 168]) {
      ctx.beginPath();
      ctx.moveTo(ex - 16, 98);
      ctx.lineTo(ex + 16, 130);
      ctx.moveTo(ex + 16, 98);
      ctx.lineTo(ex - 16, 130);
      ctx.stroke();
    }
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(128, 178, 22, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (override === 'victory' || face === 'happy') {
    drawEye(88, 112, 18, 20, 0, 0);
    drawEye(168, 112, 18, 20, 0, 0);
    ctx.fillStyle = '#991B1B';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(128, 160, 40, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(128, 182, 18, Math.PI, 0, true);
    ctx.fill();
  } else if (face === 'goofy') {
    drawEye(88, 112, 22, 26, 6, 4);
    drawEye(168, 108, 16, 18, -5, -4);
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(128, 162, 34, 0, Math.PI);
    ctx.fill();
    // Goofy tongue sticking out
    ctx.fillStyle = '#FF5A79';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(134, 192, 15, 22, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (face === 'derp') {
    drawEye(88, 112, 20, 22, -8, 6);
    drawEye(168, 116, 20, 22, 8, -4);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 174);
    ctx.quadraticCurveTo(128, 156, 160, 176);
    ctx.stroke();
  } else if (face === 'angry') {
    drawEye(88, 118, 17, 16, 4, 2);
    drawEye(168, 118, 17, 16, -4, 2);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 86);
    ctx.lineTo(110, 102);
    ctx.moveTo(192, 86);
    ctx.lineTo(146, 102);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(92, 178);
    ctx.quadraticCurveTo(128, 154, 164, 178);
    ctx.stroke();
  } else if (face === 'shocked') {
    drawEye(88, 108, 22, 26, 0, 0);
    drawEye(168, 108, 22, 26, 0, 0);
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(128, 176, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // cool smirk
    drawEye(88, 114, 17, 14, 3, 0);
    drawEye(168, 114, 17, 14, 3, 0);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(92, 168);
    ctx.quadraticCurveTo(132, 186, 164, 156);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNameTagTexture(name: string, color = '#FFFFFF'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  const label = name.slice(0, 18);
  ctx.font = '700 48px "Fredoka", "Plus Jakarta Sans", sans-serif';
  const tw = Math.min(460, ctx.measureText(label).width + 52);
  const rx = (512 - tw) / 2;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(rx, 24, tw, 76, 38);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 63);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0, 'rgba(10, 15, 30, 0.55)');
  grad.addColorStop(0.55, 'rgba(10, 15, 30, 0.22)');
  grad.addColorStop(1, 'rgba(10, 15, 30, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
