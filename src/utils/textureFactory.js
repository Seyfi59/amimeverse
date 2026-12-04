import * as THREE from 'three';
import { isPS4 } from './ps4Compat.js';

function createCanvasTexture(drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, texSize, texSize);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function getTextures(eraId) {
  // 1. Sıcak Savana Toprağı & Kızıl Ot Zemini Dokusu
  const groundTex = createCanvasTexture((ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, eraId === 'ancient' ? '#5c3419' : '#1e293b');
    grad.addColorStop(1, eraId === 'ancient' ? '#3b210e' : '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const size = Math.random() * 6 + 1;
      if (eraId === 'ancient') {
        const r = Math.random();
        ctx.fillStyle = r > 0.6 ? 'rgba(180, 95, 30, 0.35)' : (r > 0.3 ? 'rgba(95, 110, 40, 0.3)' : 'rgba(30, 15, 5, 0.45)');
      } else {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(56, 189, 248, 0.15)' : 'rgba(15, 23, 42, 0.45)';
      }
      ctx.fillRect(x, y, size, size);
    }
  }, 10, 14);

  // 2. Kanyon Kayası & Antik Taş Dokusu
  const stoneTex = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = eraId === 'ancient' ? '#9c7a54' : '#334155';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,235,200,0.1)' : 'rgba(30,15,5,0.22)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 5, 3);
    }
  }, 2, 2);

  // 3. Gerçekçi Pullu & Benekli Dinozor Derisi Dokusu
  const scaleTex = createCanvasTexture((ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#5c4d3c');
    grad.addColorStop(0.5, '#7c6a53');
    grad.addColorStop(1, '#3d3124');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = (x + y) % 32 === 0 ? 'rgba(20, 15, 10, 0.38)' : 'rgba(255, 220, 180, 0.12)';
        ctx.beginPath();
        ctx.arc(x + 8, y + 8, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 3, 3);

  // 4. Bulutlu Güneş Gökyüzü Kubbesi Dokusu
  const skyTex = createCanvasTexture((ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (eraId === 'ancient') {
      grad.addColorStop(0, '#5a7d9a');
      grad.addColorStop(0.45, '#d4a373');
      grad.addColorStop(0.75, '#faedcd');
      grad.addColorStop(1, '#e07a5f');
    } else if (eraId === 'modern') {
      grad.addColorStop(0, '#090d16');
      grad.addColorStop(1, '#1d4ed8');
    } else {
      grad.addColorStop(0, '#140529');
      grad.addColorStop(1, '#be185d');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Yumuşak Bulut Katmanları
    for (let c = 0; c < 45; c++) {
      const cx = Math.random() * w;
      const cy = Math.random() * (h * 0.7);
      const rad = 40 + Math.random() * 90;
      const cGrad = ctx.createRadialGradient(cx, cy, 5, cx, cy, rad);
      cGrad.addColorStop(0, 'rgba(255, 248, 235, 0.35)');
      cGrad.addColorStop(1, 'rgba(255, 248, 235, 0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1, 1);

  return { groundTex, stoneTex, scaleTex, skyTex };
}
