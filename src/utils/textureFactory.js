import * as THREE from 'three';

function createCanvasTexture(drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function getTextures(eraId) {
  // 1. Zemin Dokusu (Toprak/Yosun veya Metal/Izgara)
  const groundTex = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = eraId === 'ancient' ? '#3a2b1c' : (eraId === 'modern' ? '#1e293b' : '#180c2e');
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const size = Math.random() * 5 + 1;
      if (eraId === 'ancient') {
        ctx.fillStyle = Math.random() > 0.35 ? 'rgba(65, 88, 42, 0.35)' : 'rgba(25, 17, 10, 0.45)';
      } else {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(56, 189, 248, 0.12)' : 'rgba(15, 23, 42, 0.4)';
      }
      ctx.fillRect(x, y, size, size);
    }

    // Taş Patika / Çatlak Çizgileri
    ctx.strokeStyle = eraId === 'ancient' ? 'rgba(20, 14, 8, 0.4)' : 'rgba(0, 243, 255, 0.2)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.lineTo(Math.random() * w, Math.random() * h);
      ctx.stroke();
    }
  }, 8, 12);

  // 2. Antik Taş / Mermer Sütun Dokusu
  const stoneTex = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = eraId === 'ancient' ? '#7c6f64' : '#334155';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 4, 4);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    for (let y = 64; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, 1, 3);

  // 3. Dinozor & Canavar Pullu Deri Dokusu
  const scaleTex = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 24) {
      for (let x = 0; x < w; x += 24) {
        ctx.fillStyle = (x + y) % 48 === 0 ? 'rgba(20, 35, 10, 0.45)' : 'rgba(163, 230, 53, 0.15)';
        ctx.beginPath();
        ctx.arc(x + 12, y + 12, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 2, 2);

  return { groundTex, stoneTex, scaleTex };
}
