import * as THREE from 'three';
import { DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { isPS4 } from '../utils/ps4Compat.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';
import { OUTFITS, WEAPONS } from '../characters/animeRoster.js';
import { supabase } from '../supabaseClient.js';

function makeVoxelTex(baseHex, detailHex, pattern = 'noise') {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  if (pattern === 'brick') {
    ctx.fillStyle = detailHex;
    for (let y = 0; y < 64; y += 16) {
      ctx.fillRect(0, y, 64, 2);
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = off; x < 64; x += 32) ctx.fillRect(x, y, 2, 16);
    }
  } else if (pattern === 'wood') {
    ctx.fillStyle = detailHex;
    for (let x = 4; x < 64; x += 10) ctx.fillRect(x, 0, 3, 64);
  } else if (pattern === 'plank') {
    ctx.fillStyle = detailHex;
    for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 2);
  } else if (pattern === 'ore') {
    ctx.fillStyle = detailHex;
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(Math.floor(Math.random() * 14) * 4 + 4, Math.floor(Math.random() * 14) * 4 + 4, 6, 6);
    }
  } else if (pattern === 'water') {
    ctx.fillStyle = detailHex;
    for (let y = 8; y < 64; y += 16) ctx.fillRect(4, y, 28, 3);
  } else {
    ctx.fillStyle = detailHex;
    for (let i = 0; i < 65; i++) {
      ctx.fillRect(Math.floor(Math.random() * 16) * 4, Math.floor(Math.random() * 16) * 4, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

const BLOCK_DEFS = {
  grass:     { id: 'grass',     name: '🟩 Çimen',     tex: () => makeVoxelTex('#16a34a', '#15803d', 'noise'), solid: true },
  leaves:    { id: 'leaves',    name: '🍃 Yaprak',    tex: () => makeVoxelTex('#22c55e', '#14532d', 'noise'), solid: true },
  dirt:      { id: 'dirt',      name: '🟫 Toprak',    tex: () => makeVoxelTex('#6b4226', '#4a2c18', 'noise'), solid: true },
  stone:     { id: 'stone',     name: '🪨 Taş',       tex: () => makeVoxelTex('#64748b', '#334155', 'noise'), solid: true },
  sandstone: { id: 'sandstone', name: '🟨 Kumtaşı',   tex: () => makeVoxelTex('#eab308', '#ca8a04', 'plank'), solid: true },
  diamond:   { id: 'diamond',   name: '💎 Elmas',     tex: () => makeVoxelTex('#475569', '#00f3ff', 'ore'),   solid: true },
  lavastone: { id: 'lavastone', name: '🌋 Lavtaşı',   tex: () => makeVoxelTex('#1e1b18', '#ff4500', 'ore'),   solid: true, isLight: true },
  wood:      { id: 'wood',      name: '🌲 Odun',      tex: () => makeVoxelTex('#5c3a21', '#3b2313', 'wood'),  solid: true },
  plank:     { id: 'plank',     name: '🪵 Kalas',     tex: () => makeVoxelTex('#b45309', '#78350f', 'plank'), solid: true },
  brick:     { id: 'brick',     name: '🧱 Tuğla',     tex: () => makeVoxelTex('#991b1b', '#e2e8f0', 'brick'), solid: true },
  glass:     { id: 'glass',     name: '🪟 Cam',       tex: () => makeVoxelTex('#bae6fd', '#ffffff', 'water'), solid: true, transparent: true },
  torch:     { id: 'torch',     name: '🔥 Meşale',    tex: () => makeVoxelTex('#f59e0b', '#fef08a', 'noise'), solid: false, isLight: true },
  water:     { id: 'water',     name: '💧 Su',        tex: () => makeVoxelTex('#0284c7', '#38bdf8', 'water'), solid: false, transparent: true }
};

function countItems(grid) {
  const c = {};
  grid.forEach(item => { if (item) c[item] = (c[item] || 0) + 1; });
  return c;
}
function totalNonEmpty(grid) {
  return grid.filter(Boolean).length;
}

const CRAFT_RECIPES = [
  { id: 'plank', name: '🪵 4x İşlenmiş Kalas', icon: '🪵', outType: 'block', outKey: 'plank', count: 4, match: (g) => countItems(g).wood === 1 && totalNonEmpty(g) === 1 },
  { id: 'brick', name: '🧱 4x Kızıl Tuğla', icon: '🧱', outType: 'block', outKey: 'brick', count: 4, match: (g) => countItems(g).stone === 2 && countItems(g).dirt === 1 && totalNonEmpty(g) === 3 },
  { id: 'glass', name: '🪟 4x Cam Bloğu', icon: '🪟', outType: 'block', outKey: 'glass', count: 4, match: (g) => countItems(g).sandstone === 2 && countItems(g).lavastone === 1 && totalNonEmpty(g) === 3 },
  { id: 'pickaxe', name: '⛏️ Elmas Kazma (2x Kazı +2 Güç)', icon: '⛏️', outType: 'tool', outKey: 'pickaxe', count: 1, match: (g) => (countItems(g).diamond >= 2 || countItems(g).stone >= 3) && countItems(g).wood >= 2 },
  { id: 'rod', name: '🎣 Olta (Göl & Nehirden Balık Tut)', icon: '🎣', outType: 'tool', outKey: 'rod', count: 1, match: (g) => countItems(g).wood === 3 && totalNonEmpty(g) === 3 },
  { id: 'sword', name: '🗡️ Lav & Elmas Kılıcı (+30 Hasar)', icon: '🗡️', outType: 'tool', outKey: 'sword', count: 1, match: (g) => countItems(g).diamond >= 2 && countItems(g).wood >= 1 && (countItems(g).lavastone >= 1 || totalNonEmpty(g) === 3) },
  { id: 'helmet', name: '🪖 Zırh Kaskı (+15 Can & +1 Zırh)', icon: '🪖', outType: 'armor', outKey: 'helmet', count: 1, match: (g) => (countItems(g).stone === 5 || countItems(g).diamond === 5) && totalNonEmpty(g) === 5 },
  { id: 'chestplate', name: '🦺 Üst Zırh (+35 Can & +3 Zırh)', icon: '🦺', outType: 'armor', outKey: 'chestplate', count: 1, match: (g) => (countItems(g).stone === 8 || countItems(g).diamond === 8) && totalNonEmpty(g) === 8 },
  { id: 'leggings', name: '👖 Alt Zırh (+25 Can & +2 Zırh)', icon: '👖', outType: 'armor', outKey: 'leggings', count: 1, match: (g) => (countItems(g).stone === 7 || countItems(g).diamond === 7) && totalNonEmpty(g) === 7 },
  { id: 'boots', name: '👢 Zırh Botları (+15 Can & +Hız)', icon: '👢', outType: 'armor', outKey: 'boots', count: 1, match: (g) => (countItems(g).stone === 4 || countItems(g).diamond === 4) && totalNonEmpty(g) === 4 }
];

function createSpeechSprite(nickname, chatText = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  if (chatText) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(24, 14, 464, 86, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    const shortMsg = chatText.length > 30 ? chatText.slice(0, 29) + '…' : chatText;
    ctx.fillText(shortMsg, 256, 66);
  }

  ctx.fillStyle = 'rgba(10, 12, 20, 0.78)';
  ctx.beginPath();
  ctx.roundRect(126, 114, 260, 44, 12);
  ctx.fill();

  ctx.fillStyle = '#ffd700';
  ctx.font = 'bold 24px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(nickname, 256, 144);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.4, 1.28, 1);
  return sprite;
}

// =========================================================================
// YÜZEN BALIK MODELİ (Nehir & Göllerde Yüzer)
// =========================================================================
function buildFishMesh() {
  const group = new THREE.Group();
  const colors = [0xf97316, 0x38bdf8, 0xfacc15, 0xf43f5e];
  const col = colors[Math.floor(Math.random() * colors.length)];
  const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.3 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.52), bodyMat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.22), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  tail.position.z = -0.35;
  const finL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.14), bodyMat);
  finL.position.set(-0.16, -0.02, 0.04);
  const finR = finL.clone();
  finR.position.set(0.16, -0.02, 0.04);

  group.add(body, tail, finL, finR);
  group.userData = { tail };
  return group;
}

function buildDetailedAnimalMesh(kind) {
  const group = new THREE.Group();
  const configs = {
    cow:     { body: 0x5c3a21, head: 0x78350f, scale: 1.0, horn: true },
    sheep:   { body: 0xf1f5f9, head: 0x475569, scale: 0.88, horn: false },
    chicken: { body: 0xffffff, head: 0xffffff, scale: 0.58, comb: true }
  };
  const cfg = configs[kind] || configs.cow;
  const s = cfg.scale;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.56 * s, 1.05 * s), new THREE.MeshStandardMaterial({ color: cfg.body, roughness: 0.85 }));
  torso.position.y = 0.62 * s;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.44 * s, 0.46 * s), new THREE.MeshStandardMaterial({ color: cfg.head }));
  head.position.set(0, 0.88 * s, 0.62 * s);
  group.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
  const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.13 * s, 0.13 * s].forEach(ex => {
    const ew = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.09 * s, 0.04 * s), eyeWhite);
    ew.position.set(ex, 0.94 * s, 0.85 * s);
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.06 * s, 0.05 * s), eyeMat);
    ep.position.set(ex, 0.94 * s, 0.86 * s);
    group.add(ew, ep);
  });

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.16 * s, 0.12 * s), new THREE.MeshStandardMaterial({ color: cfg.comb ? 0xf59e0b : 0xfda4af }));
  snout.position.set(0, 0.80 * s, 0.88 * s);
  group.add(snout);

  if (cfg.horn) {
    [-0.2 * s, 0.2 * s].forEach(hx => {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.18 * s, 0.08 * s), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      horn.position.set(hx, 1.15 * s, 0.6 * s);
      group.add(horn);
    });
  }
  if (cfg.comb) {
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.16 * s, 0.22 * s), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    comb.position.set(0, 1.15 * s, 0.62 * s);
    group.add(comb);
  }

  const legGeo = new THREE.BoxGeometry(0.16 * s, 0.42 * s, 0.16 * s);
  const legMat = new THREE.MeshStandardMaterial({ color: cfg.head });
  const legs = [];
  [[-0.22 * s, 0.35 * s], [0.22 * s, 0.35 * s], [-0.22 * s, -0.35 * s], [0.22 * s, -0.35 * s]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.21 * s, lz);
    group.add(leg);
    legs.push(leg);
  });

  group.userData.legs = legs;
  return group;
}

function buildDetailedMonsterMesh(monsterType) {
  const group = new THREE.Group();

  if (monsterType === 'ghost') {
    const ghostMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.55, transparent: true, opacity: 0.68 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 1.25, 10), ghostMat);
    body.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), ghostMat);
    head.position.y = 1.92;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.16), ghostMat);
    armL.position.set(-0.46, 1.35, 0.22); armL.rotation.x = -0.9;
    const armR = armL.clone(); armR.position.set(0.46, 1.35, 0.22);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat); eyeL.position.set(-0.12, 1.95, 0.29);
    const eyeR = eyeL.clone(); eyeR.position.set(0.12, 1.95, 0.29);
    group.add(body, head, armL, armR, eyeL, eyeR);
    group.userData = { armL, armR, legL: null, legR: null, isGhost: true };
    return group;
  }

  if (monsterType === 'skeleton') {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1 });
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.18), boneMat);
    spine.position.y = 1.12;
    group.add(spine);
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.32), ribMat);
      rib.position.set(0, 0.92 + r * 0.2, 0);
      group.add(rib);
    }
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), boneMat);
    skull.position.y = 1.76;
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), socketMat); eyeL.position.set(-0.12, 1.80, 0.23);
    const eyeR = eyeL.clone(); eyeR.position.set(0.12, 1.80, 0.23);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), boneMat); armL.position.set(-0.38, 1.25, 0.28); armL.rotation.x = -1.2;
    const armR = armL.clone(); armR.position.set(0.38, 1.25, 0.28);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.74, 0.13), boneMat); legL.position.set(-0.15, 0.37, 0);
    const legR = legL.clone(); legR.position.set(0.15, 0.37, 0);
    group.add(skull, eyeL, eyeR, armL, armR, legL, legR);
    group.userData = { armL, armR, legL, legR, isGhost: false };
    return group;
  }

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.9 });
  const tornMat = new THREE.MeshStandardMaterial({ color: 0x365314 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.34), shirtMat);
  torso.position.y = 1.12;
  const tear1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.36), tornMat); tear1.position.set(-0.18, 0.95, 0);
  const tear2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.36), tornMat); tear2.position.set(0.2, 1.28, 0);
  group.add(torso, tear1, tear2);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), skinMat);
  head.position.y = 1.78;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.05), eyeMat); eyeL.position.set(-0.13, 1.82, 0.25);
  const eyeR = eyeL.clone(); eyeR.position.set(0.13, 1.82, 0.25);
  group.add(head, eyeL, eyeR);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.2), skinMat); armL.position.set(-0.43, 1.28, 0.28); armL.rotation.x = -1.35;
  const armR = armL.clone(); armR.position.set(0.43, 1.28, 0.28);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.74, 0.24), pantsMat); legL.position.set(-0.16, 0.37, 0);
  const legR = legL.clone(); legR.position.set(0.16, 0.37, 0);
  group.add(armL, armR, legL, legR);
  group.userData = { armL, armR, legL, legR, isGhost: false };
  return group;
}

export function startRblocksCraft(mountId, state, onGameEnd) {
  const diff = DIFFICULTIES[state.selectedDifficulty];
  sound.startMusic(state.selectedEra);

  const hasDoubleGold = state.activeBoosts.includes('doubleGold');
  let hasShield = state.activeBoosts.includes('shield');
  const hasOverdrive = state.activeBoosts.includes('overdrive');

  ['doubleGold', 'shield', 'overdrive'].forEach(bId => {
    const idx = state.activeBoosts.indexOf(bId);
    if (idx !== -1) state.activeBoosts.splice(idx, 1);
  });

  const mount = document.getElementById(mountId);
  mount.style.position = 'relative';

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:10px 14px; z-index:10; font-family:Segoe UI, sans-serif; touch-action:none;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
      <div style="display:flex; flex-direction:column; gap:6px;">
        <div style="background:rgba(10,12,20,0.86); border:1px solid #22c55e; border-radius:10px; padding:7px 12px; min-width:230px;">
          <div style="display:flex; justify-content:space-between; font-size:0.78rem; font-weight:bold;">
            <span id="rb-power" style="color:#ffd700;">⚡ Güç Sv. 1 | 🛡️ Zırh: 0</span>
            <span id="rb-score" style="color:#00f3ff;">Skor: 0</span>
          </div>
          <div style="width:100%; height:9px; background:#222; border-radius:5px; margin-top:4px; overflow:hidden;">
            <div id="rb-hp-bar" style="width:100%; height:100%; background:linear-gradient(90deg, #ef4444, #22c55e); transition:width 0.2s;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:#cbd5e1; margin-top:2px;">
            <span id="rb-hp-text">❤️ Can: 100/100</span>
            <span id="rb-hunger-text">🍗 Tokluk: 100%</span>
          </div>
          <div id="rb-gear-badge" style="font-size:0.72rem; color:#fde047; margin-top:3px; border-top:1px solid rgba(255,255,255,0.1); padding-top:2px;">
            🗡️ Tahta Kılıç • ⛏️ Tahta Kazma
          </div>
        </div>

        <div style="pointer-events:auto; display:flex; gap:5px; flex-wrap:wrap;">
          <button id="rb-cam-btn" style="padding:6px 10px; border-radius:8px; background:#312e81; border:1px solid #818cf8; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem;">🎥 3. Şahıs</button>
          <button id="rb-open-wardrobe" style="padding:6px 10px; border-radius:8px; background:#701a75; border:1px solid #f0abfc; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem;">👕 Görünüm</button>
          <button id="rb-open-craft" style="padding:6px 10px; border-radius:8px; background:#b45309; border:1px solid #ffd700; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem;">⚒️ Crafting</button>
          <button id="rb-eat-btn" style="padding:6px 10px; border-radius:8px; background:#15803d; border:1px solid #86efac; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem;">🥩 Ye (<span id="inv-food">2</span>)</button>
        </div>
      </div>

      <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
        <div id="rb-time-box" style="background:rgba(15,23,42,0.88); border:2px solid #facc15; border-radius:20px; padding:5px 14px; font-size:0.84rem; font-weight:900; color:#fef08a;">
          ☀️ GÜNDÜZ — 03:00
        </div>
        <div id="rb-online-badge" style="background:rgba(0,0,0,0.65); border:1px solid #00f3ff; border-radius:12px; padding:2px 10px; font-size:0.74rem; color:#00f3ff; font-weight:bold;">
          🌐 Online Oyuncu: 1
        </div>
      </div>

      <div style="width:270px; max-width:42vw; background:rgba(10,12,20,0.48); backdrop-filter:blur(3px); border:1px solid rgba(255,255,255,0.2); border-radius:10px; padding:6px 10px; max-height:125px; overflow-y:auto; font-size:0.76rem; text-shadow:1px 1px 2px #000;" id="rb-live-chat-feed">
        <div style="color:#00f3ff; font-weight:bold;">💬 Dünya Sohbeti (Canlı)</div>
      </div>
    </div>

    <div style="align-self:center; text-align:center;">
      <div id="rb-toast" style="background:rgba(0,0,0,0.82); border:1px solid #ffd700; color:#ffd700; padding:4px 14px; border-radius:14px; font-size:0.82rem; font-weight:bold; margin-bottom:4px; opacity:0; transition:opacity 0.25s;"></div>
      <div style="font-size:28px; color:#ffffff; text-shadow:0 0 8px #000;">+</div>
    </div>

    <!-- SAĞ YAN PANEL: CANLI KARAKTER ÖNİZLEMELİ GİYDİRME & ANATOMİ ÖZELLEŞTİRME MENÜSÜ -->
    <div id="rb-wardrobe-modal" style="display:none; pointer-events:auto; position:absolute; top:56px; right:12px; width:340px; max-width:90vw; max-height:calc(100% - 140px); overflow-y:auto; background:rgba(10,14,24,0.88); backdrop-filter:blur(8px); border:2px solid #e879f9; border-radius:14px; padding:12px; z-index:50; box-shadow:0 8px 32px rgba(0,0,0,0.85); touch-action:auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:6px; margin-bottom:10px;">
        <strong style="color:#f0abfc; font-size:0.9rem;">👕 Görünüm & Anatomi Stüdyosu</strong>
        <button type="button" id="rb-close-wardrobe" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 9px; font-weight:bold; cursor:pointer;">✖</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:9px; font-size:0.78rem;">
        <div>
          <label style="color:#ffd700; font-weight:bold;">🧬 Vücut Yapısı:</label>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:4px;">
            <button type="button" data-body="human" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #38bdf8; font-weight:bold; cursor:pointer;">🧑 Normal İnsan</button>
            <button type="button" data-body="skeleton" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #e2e8f0; font-weight:bold; cursor:pointer;">💀 İskelet</button>
            <button type="button" data-body="ghost" style="padding:6px; border-radius:7px; background:#1e293b; color:#38bdf8; border:1px solid #00f3ff; font-weight:bold; cursor:pointer;">👻 Hayalet</button>
            <button type="button" data-body="zombie" style="padding:6px; border-radius:7px; background:#1e293b; color:#86efac; border:1px solid #22c55e; font-weight:bold; cursor:pointer;">🧟 Zombi</button>
          </div>
        </div>

        <div>
          <label style="color:#ffd700; font-weight:bold;">🎭 Kafa Şekli:</label>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px; margin-top:4px;">
            <button type="button" data-head="standard" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #94a3b8; font-weight:bold; cursor:pointer;">🙂 Normal</button>
            <button type="button" data-head="triangle" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #94a3b8; font-weight:bold; cursor:pointer;">🔺 Üçgen</button>
            <button type="button" data-head="horse" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #94a3b8; font-weight:bold; cursor:pointer;">🐴 At Kafası</button>
            <button type="button" data-head="donkey" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #94a3b8; font-weight:bold; cursor:pointer;">🫏 Eşek Kafası</button>
            <button type="button" data-head="skull" style="padding:6px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #94a3b8; font-weight:bold; cursor:pointer;">💀 Kurukafa</button>
            <button type="button" data-head="pumpkin" style="padding:6px; border-radius:7px; background:#1e293b; color:#fb923c; border:1px solid #f97316; font-weight:bold; cursor:pointer;">🎃 Balkabağı</button>
          </div>
        </div>

        <div>
          <label style="color:#00f3ff; font-weight:bold;">💇 Saç Şekli:</label>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px; margin-top:4px;">
            <button type="button" data-hstyle="spiky" style="padding:5px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #00f3ff; cursor:pointer;">⚡ Dikenli</button>
            <button type="button" data-hstyle="long" style="padding:5px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #00f3ff; cursor:pointer;">🌊 Uzun</button>
            <button type="button" data-hstyle="bun" style="padding:5px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #00f3ff; cursor:pointer;">⚔️ Topuz</button>
            <button type="button" data-hstyle="cyber" style="padding:5px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #00f3ff; cursor:pointer;">🤖 Siber</button>
            <button type="button" data-hstyle="none" style="padding:5px; border-radius:7px; background:#1e293b; color:#fff; border:1px solid #00f3ff; cursor:pointer;">🚫 Saçsız</button>
          </div>
        </div>

        <div>
          <label style="color:#00f3ff; font-weight:bold;">🎨 Saç Rengi:</label>
          <div style="display:flex; gap:5px; margin-top:4px; flex-wrap:wrap;">
            <button type="button" data-hair="0xdc2626" style="padding:5px 8px; border-radius:7px; background:#dc2626; color:#fff; border:1px solid #fff; cursor:pointer;">Kızıl</button>
            <button type="button" data-hair="0x0284c7" style="padding:5px 8px; border-radius:7px; background:#0284c7; color:#fff; border:1px solid #fff; cursor:pointer;">Mavi</button>
            <button type="button" data-hair="0xc026d3" style="padding:5px 8px; border-radius:7px; background:#c026d3; color:#fff; border:1px solid #fff; cursor:pointer;">Mor</button>
            <button type="button" data-hair="0xfacc15" style="padding:5px 8px; border-radius:7px; background:#ca8a04; color:#fff; border:1px solid #fff; cursor:pointer;">Altın</button>
            <button type="button" data-hair="0x16a34a" style="padding:5px 8px; border-radius:7px; background:#16a34a; color:#fff; border:1px solid #fff; cursor:pointer;">Yeşil</button>
          </div>
        </div>

        <div>
          <label style="color:#00f3ff; font-weight:bold;">🛡️ Zırh / Kıyafet:</label>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:4px;">
            ${OUTFITS.map(o => `<button type="button" data-wd-outfit="${o.id}" style="padding:6px; border-radius:7px; border:1px solid #00f3ff; background:#1e293b; color:#fff; font-weight:bold; cursor:pointer; text-align:left; font-size:0.74rem;">${o.name}</button>`).join('')}
          </div>
        </div>

        <div>
          <label style="color:#00f3ff; font-weight:bold;">⚔️ Silah Kuşan:</label>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:4px;">
            ${WEAPONS.map(w => `<button type="button" data-wd-weapon="${w.id}" style="padding:6px; border-radius:7px; border:1px solid #f43f5e; background:#1e293b; color:#fff; font-weight:bold; cursor:pointer; text-align:left; font-size:0.74rem;">${w.name}</button>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <!-- DRAG & DROP 3x3 CRAFTING TABLE -->
    <div id="rb-craft-modal" style="display:none; pointer-events:auto; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:94%; max-width:540px; background:rgba(12,15,26,0.97); border:2px solid #ffd700; border-radius:16px; padding:16px; z-index:35; box-shadow:0 0 40px rgba(0,0,0,0.95);">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:8px; margin-bottom:10px;">
        <strong style="color:#ffd700; font-size:1rem;">⚒️ Crafting Table (Sürükle & Bırak veya Tıkla)</strong>
        <button id="rb-close-craft" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-weight:bold; cursor:pointer;">✖</button>
      </div>

      <div style="display:flex; gap:14px; align-items:center; justify-content:space-around; flex-wrap:wrap;">
        <div style="flex:1; min-width:170px;">
          <div style="font-size:0.75rem; color:#00f3ff; margin-bottom:6px; font-weight:bold;">📦 Hammaddeler:</div>
          <div id="craft-mat-pool" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;"></div>
        </div>
        <div>
          <div style="font-size:0.75rem; color:#ffd700; margin-bottom:6px; font-weight:bold; text-align:center;">3x3 Üretim Alanı</div>
          <div id="craft-grid-3x3" style="display:grid; grid-template-columns:repeat(3, 48px); grid-template-rows:repeat(3, 48px); gap:5px; background:#090d16; padding:8px; border-radius:10px; border:1px solid #ffd700;"></div>
          <button id="craft-clear-grid" style="width:100%; margin-top:6px; padding:4px; border-radius:6px; background:#334155; color:#fff; border:none; font-size:0.75rem; cursor:pointer;">Izgarayı Temizle</button>
        </div>
        <div style="display:flex; flex-direction:column; align-items:center; gap:6px; min-width:120px;">
          <div style="font-size:0.75rem; color:#22c55e; font-weight:bold;">✨ Çıktı:</div>
          <div id="craft-result-slot" style="width:64px; height:64px; border-radius:12px; border:2px dashed #22c55e; background:#0f172a; display:flex; align-items:center; justify-content:center; font-size:1.8rem;">❓</div>
          <div id="craft-result-name" style="font-size:0.76rem; color:#cbd5e1; text-align:center; max-width:130px;">Malzeme yerleştir</div>
          <button id="craft-execute-btn" disabled style="padding:7px 14px; border-radius:8px; background:#22c55e; color:#000; border:none; font-weight:bold; cursor:pointer; opacity:0.5;">ÜRET</button>
        </div>
      </div>

      <div style="margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.12); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:0.74rem; color:#94a3b8;">
        <div id="equipped-armor-bar">🪖 Kask: Yok | 🦺 Üst: Yok | 👖 Alt: Yok | 👢 Bot: Yok</div>
        <details style="cursor:pointer; color:#00f3ff;">
          <summary>📜 Tarif Rehberi</summary>
          <div style="margin-top:4px; color:#cbd5e1; line-height:1.4;">
            • <strong>Kalas:</strong> 1 Odun | <strong>Tuğla:</strong> 2 Taş + 1 Toprak | <strong>Cam:</strong> 2 Kumtaşı + 1 Lavtaşı<br/>
            • <strong>Olta:</strong> 3 Odun | <strong>Elmas Kazma:</strong> 3 Taş + 2 Odun | <strong>Elmas Kılıç:</strong> 2 Elmas + 1 Lavtaşı + 1 Odun<br/>
            • <strong>Zırhlar:</strong> 4 Taş/Elmas (Bot), 5 (Kask), 7 (Alt Zırh), 8 (Üst Zırh)
          </div>
        </details>
      </div>
    </div>

    <!-- ALT PANEL -->
    <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:8px;">
      <div id="rb-joy-zone" style="pointer-events:auto; width:108px; height:108px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid #22c55e; backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none; flex-shrink:0;">
        <div id="rb-joy-knob" style="width:44px; height:44px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none;"></div>
      </div>

      <div style="pointer-events:auto; display:flex; flex-direction:column; gap:5px; align-items:center; flex:1; max-width:560px;">
        <div id="rb-hotbar" style="display:flex; gap:4px; background:rgba(10,12,20,0.88); padding:5px; border-radius:10px; border:1px solid rgba(255,255,255,0.25); flex-wrap:wrap; justify-content:center;">
          <button data-slot="woodSword" class="rb-slot" style="padding:5px 8px; border-radius:7px; border:2px solid #ffd700; background:#451a03; color:#fde047; font-weight:bold; font-size:0.74rem; cursor:pointer;">🗡️ <span id="inv-woodSword">1</span></button>
          <button data-slot="woodPick"  class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#451a03; color:#fed7aa; font-weight:bold; font-size:0.74rem; cursor:pointer;">⛏️ <span id="inv-woodPick">1</span></button>
          <button data-slot="brick"     class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#7f1d1d; color:#fff; font-weight:bold; font-size:0.74rem; cursor:pointer;">🧱 <span id="inv-brick">6</span></button>
          <button data-slot="plank"     class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#78350f; color:#fff; font-weight:bold; font-size:0.74rem; cursor:pointer;">🪵 <span id="inv-plank">6</span></button>
          <button data-slot="stone"     class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#1e293b; color:#fff; font-weight:bold; font-size:0.74rem; cursor:pointer;">🪨 <span id="inv-stone">6</span></button>
          <button data-slot="dirt"      class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#14532d; color:#fff; font-weight:bold; font-size:0.74rem; cursor:pointer;">🟫 <span id="inv-dirt">8</span></button>
          <button data-slot="torch"     class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#92400e; color:#fef08a; font-weight:bold; font-size:0.74rem; cursor:pointer;">🔥 <span id="inv-torch">4</span></button>
          <button data-slot="rod"       class="rb-slot" style="padding:5px 8px; border-radius:7px; border:1px solid #64748b; background:#0f172a; color:#38bdf8; font-weight:bold; font-size:0.74rem; cursor:pointer;">🎣 <span id="inv-rod">0</span></button>
        </div>

        <form id="rb-chat-form" style="display:flex; width:100%; gap:5px;">
          <input type="text" id="rb-chat-input" placeholder="💬 Oyunculara mesaj yaz (Enter)..." maxlength="80" style="flex:1; padding:6px 10px; border-radius:8px; border:1px solid #00f3ff; background:rgba(9,13,22,0.85); color:#fff; font-size:0.8rem;" />
          <button type="submit" style="padding:6px 12px; border-radius:8px; background:#00f3ff; color:#000; border:none; font-weight:bold; font-size:0.78rem; cursor:pointer;">Gönder</button>
        </form>
      </div>

      <div style="pointer-events:auto; display:flex; flex-direction:column; gap:7px; align-items:flex-end; flex-shrink:0;">
        <button id="rb-btn-jump" style="width:64px; height:42px; border-radius:12px; background:rgba(59,130,246,0.82); border:2px solid #93c5fd; color:#fff; font-weight:bold; font-size:0.8rem; touch-action:none;">▲ ZIPLA</button>
        <div style="display:flex; gap:7px;">
          <button id="rb-btn-mine" style="width:70px; height:62px; border-radius:16px; background:radial-gradient(circle, #ef4444, #991b1b); border:2px solid #ffd700; color:#fff; font-weight:bold; font-size:0.78rem; touch-action:none;">⛏️ KAZ/VUR</button>
          <button id="rb-btn-place" style="width:70px; height:62px; border-radius:16px; background:radial-gradient(circle, #22c55e, #15803d); border:2px solid #bbf7d0; color:#fff; font-weight:bold; font-size:0.78rem; touch-action:none;">🧱 KOY/OLTA</button>
        </div>
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x60a5fa);
  scene.fog = new THREE.FogExp2(0x60a5fa, 0.013);

  const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 160);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'none';
  mount.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3f6212, 1.0);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
  sunLight.position.set(30, 48, 22);
  scene.add(sunLight);

  const blockMaterials = {};
  Object.values(BLOCK_DEFS).forEach(b => {
    blockMaterials[b.id] = new THREE.MeshStandardMaterial({
      map: b.tex(),
      emissive: b.isLight ? 0xff7700 : 0x000000,
      emissiveIntensity: b.isLight ? 0.75 : 0,
      transparent: !!b.transparent,
      opacity: b.id === 'water' ? 0.78 : (b.transparent ? 0.65 : 1),
      roughness: 0.82
    });
  });

  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const worldBlocks = [];
  const blockMap = new Map();

  function keyOf(x, y, z) { return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`; }

  function addVoxelBlock(x, y, z, typeId, isBedrock = false) {
    const k = keyOf(x, y, z);
    if (blockMap.has(k)) return null;

    const def = BLOCK_DEFS[typeId] || BLOCK_DEFS.dirt;
    const mesh = new THREE.Mesh(blockGeo, blockMaterials[def.id]);
    mesh.position.set(Math.round(x), Math.round(y), Math.round(z));
    mesh.userData = { typeId: def.id, isBedrock, solid: def.solid };

    if (def.isLight && !isPS4) {
      const pLight = new THREE.PointLight(0xffaa00, 1.6, 11);
      pLight.position.set(0, 0.7, 0);
      mesh.add(pLight);
    }

    scene.add(mesh);
    worldBlocks.push(mesh);
    blockMap.set(k, mesh);
    return mesh;
  }

  const gridRadius = isPS4 ? 20 : 32;
  const depthMin = -4;
  const minedCoords = new Set();

  function revealUndergroundAt(bx, by, bz) {
    const dirs = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
    dirs.forEach(([dx, dy, dz]) => {
      const nx = bx + dx, ny = by + dy, nz = bz + dz;
      const k = keyOf(nx, ny, nz);
      if (ny < depthMin || minedCoords.has(k) || blockMap.has(k)) return;
      if (Math.abs(nx) > gridRadius || Math.abs(nz) > gridRadius) return;

      if (ny === depthMin) addVoxelBlock(nx, ny, nz, 'stone', true);
      else if (ny <= -2) {
        const oreRoll = Math.abs(Math.sin(nx * 12.9898 + nz * 78.233 + ny * 37.719));
        if (oreRoll > 0.88) addVoxelBlock(nx, ny, nz, 'diamond', false);
        else if (oreRoll > 0.78) addVoxelBlock(nx, ny, nz, 'lavastone', false);
        else addVoxelBlock(nx, ny, nz, 'stone', false);
      } else if (ny === -1) addVoxelBlock(nx, ny, nz, 'stone', false);
      else addVoxelBlock(nx, ny, nz, 'dirt', false);
    });
  }

  function removeVoxelBlock(mesh) {
    if (!mesh || mesh.userData.isBedrock) return false;
    const bx = mesh.position.x, by = mesh.position.y, bz = mesh.position.z;
    const k = keyOf(bx, by, bz);
    minedCoords.add(k);
    blockMap.delete(k);
    const idx = worldBlocks.indexOf(mesh);
    if (idx !== -1) worldBlocks.splice(idx, 1);
    scene.remove(mesh);
    revealUndergroundAt(bx, by, bz);
    return true;
  }

  // Ağaç Kesme & Devirme Fonksiyonu (Odun kırıldığında üstündeki tüm gövde ve yapraklar düşer!)
  function chopTreeAt(x, y, z) {
    let felledLogs = 0;
    for (let upY = y + 1; upY <= y + 8; upY++) {
      const above = blockMap.get(keyOf(x, upY, z));
      if (above && (above.userData.typeId === 'wood' || above.userData.typeId === 'leaves')) {
        if (above.userData.typeId === 'wood') felledLogs++;
        removeVoxelBlock(above);
      }
      // Yaprak tacını da temizle
      for (let lx = -1; lx <= 1; lx++) {
        for (let lz = -1; lz <= 1; lz++) {
          const leaf = blockMap.get(keyOf(x + lx, upY, z + lz));
          if (leaf && leaf.userData.typeId === 'leaves') removeVoxelBlock(leaf);
        }
      }
    }
    return felledLogs;
  }

  // Çok Katmanlı Nehir, Göl, Tepe ve Orman Dünyası
  const waterTiles = [];
  for (let x = -gridRadius; x <= gridRadius; x++) {
    for (let z = -gridRadius; z <= gridRadius; z++) {
      const riverCenter = Math.sin(z * 0.14) * 6 - 10;
      const distToRiver = Math.abs(x - riverCenter);
      const distToLake = Math.hypot(x - 16, z + 12);

      if (distToRiver < 2.4 || distToLake < 6.0) {
        addVoxelBlock(x, -1, z, 'sandstone', false);
        addVoxelBlock(x, 0, z, 'water', true);
        waterTiles.push({ x, z });
        continue;
      }
      if (distToRiver < 3.8 || distToLake < 7.8) {
        addVoxelBlock(x, 0, z, 'sandstone', false);
        continue;
      }

      let hillH = 0;
      const hNoise = Math.sin(x * 0.13) * Math.cos(z * 0.13) + Math.sin((x + z) * 0.09);
      if (Math.abs(x) > 7 || Math.abs(z) > 7) {
        if (hNoise > 1.2) hillH = 3;
        else if (hNoise > 0.8) hillH = 2;
        else if (hNoise > 0.4) hillH = 1;
      }

      for (let y = 0; y < hillH; y++) addVoxelBlock(x, y, z, 'dirt', false);
      addVoxelBlock(x, hillH, z, 'grass', false);
    }
  }

  addVoxelBlock(-2, 1, 5, 'torch', false);
  addVoxelBlock(2, 1, 5, 'torch', false);

  const treeCount = isPS4 ? 22 : 48;
  for (let t = 0; t < treeCount; t++) {
    const tx = Math.round((Math.random() - 0.5) * (gridRadius * 1.8));
    const tz = Math.round((Math.random() - 0.5) * (gridRadius * 1.8));
    if (Math.abs(tx) < 5 && Math.abs(tz) < 7) continue;

    let groundY = null;
    for (let y = 4; y >= 0; y--) {
      const b = blockMap.get(keyOf(tx, y, tz));
      if (b && b.userData.typeId === 'grass') { groundY = y; break; }
    }
    if (groundY === null) continue;

    const trunkH = 3 + (t % 2);
    for (let h = 1; h <= trunkH; h++) addVoxelBlock(tx, groundY + h, tz, 'wood', false);
    for (let lx = -1; lx <= 1; lx++) {
      for (let lz = -1; lz <= 1; lz++) {
        addVoxelBlock(tx + lx, groundY + trunkH + 1, tz + lz, 'leaves', false);
        if (Math.abs(lx) + Math.abs(lz) <= 1) addVoxelBlock(tx + lx, groundY + trunkH + 2, tz + lz, 'leaves', false);
      }
    }
  }

  // =========================================================================
  // NEHİR VE GÖLLERDE YÜZEN CANLI BALIKLAR
  // =========================================================================
  const fishes = [];
  function spawnFish() {
    if (waterTiles.length === 0) return;
    const spot = waterTiles[Math.floor(Math.random() * waterTiles.length)];
    const fMesh = buildFishMesh();
    fMesh.position.set(spot.x, 0.12, spot.z);
    fMesh.userData = { ...fMesh.userData, hp: 10, angle: Math.random() * Math.PI * 2, swimTick: Math.random() * 6 };
    scene.add(fMesh);
    fishes.push(fMesh);
  }
  for (let f = 0; f < (isPS4 ? 10 : 22); f++) spawnFish();

  // =========================================================================
  // KARAKTER MODELİ, GÖRÜNÜM ÖZELLEŞTİRME & 3. ŞAHIS VARSAYILAN KAMERA
  // =========================================================================
  const playerPos = new THREE.Vector3(0, 1.0, 6);
  let camYaw = 0;
  let camPitch = -0.18;
  let zoomDistance = 5.2; // Karakterin hareketlerini ve silah/kazma savurmasını görmek için 3. şahıs başlar (tekerlekle 1. şahsa geçer)

  const customLook = { hairColor: null, capeColor: null, bodyType: 'human', headShape: 'standard', hairStyle: 'spiky' };
  let isWardrobeOpen = false;
  let localHero = create3DAnimeCharacter(state.selectedChar, hasOverdrive, state.equippedOutfit, state.equippedWeapon, customLook);
  localHero.traverse(o => { o.frustumCulled = false; });
  scene.add(localHero);

  let myChatBubbleText = '';
  let myChatBubbleTimer = 0;
  let myNameSprite = createSpeechSprite(state.playerName, '');
  myNameSprite.position.set(0, 2.55, 0);
  localHero.add(myNameSprite);

  function rebuildLocalHero() {
    scene.remove(localHero);
    localHero = create3DAnimeCharacter(state.selectedChar, hasOverdrive, state.equippedOutfit, state.equippedWeapon, customLook);
    localHero.traverse(o => { o.frustumCulled = false; });
    myNameSprite = createSpeechSprite(state.playerName, myChatBubbleText);
    myNameSprite.position.set(0, 2.55, 0);
    localHero.add(myNameSprite);
    scene.add(localHero);
  }

  function setMySpeechBubble(text) {
    myChatBubbleText = text;
    myChatBubbleTimer = 420;
    localHero.remove(myNameSprite);
    myNameSprite = createSpeechSprite(state.playerName, text);
    myNameSprite.position.set(0, 2.55, 0);
    localHero.add(myNameSprite);
  }

  // 1. Şahıs Sağ El Aleti
  const handGroup = new THREE.Group();
  handGroup.position.set(0.52, -0.36, -0.78);
  const woodSwordMesh = new THREE.Group();
  const swBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.14), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
  swBlade.position.y = 0.25;
  woodSwordMesh.add(swBlade);
  woodSwordMesh.rotation.x = -0.35;

  const woodPickMesh = new THREE.Group();
  const pkHandle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), new THREE.MeshStandardMaterial({ color: 0x78350f }));
  const pkHead = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
  pkHead.position.y = 0.32;
  woodPickMesh.add(pkHandle, pkHead);
  woodPickMesh.rotation.x = -0.35;
  woodPickMesh.visible = false;

  const handBlockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), blockMaterials.brick);
  handBlockMesh.visible = false;
  handGroup.add(woodSwordMesh, woodPickMesh, handBlockMesh);
  camera.add(handGroup);
  scene.add(camera);

  function updateHandVisual(slot) {
    woodSwordMesh.visible = (slot === 'woodSword');
    woodPickMesh.visible = (slot === 'woodPick');
    handBlockMesh.visible = (slot !== 'woodSword' && slot !== 'woodPick' && slot !== 'rod');
    if (blockMaterials[slot]) handBlockMesh.material = blockMaterials[slot];
  }

  function updateCameraModeBtn() {
    const btn = document.getElementById('rb-cam-btn');
    if (btn) btn.textContent = zoomDistance < 1.0 ? '📷 1. Şahıs' : '🎥 3. Şahıs';
  }

  document.getElementById('rb-cam-btn').onclick = (e) => {
    e.stopPropagation();
    zoomDistance = zoomDistance < 1.0 ? 5.2 : 0;
    updateCameraModeBtn();
  };

  renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomDistance = THREE.MathUtils.clamp(zoomDistance + e.deltaY * 0.005, 0, 11);
    updateCameraModeBtn();
  }, { passive: false });

  // Görünüm & Giydirme Menüsü Olayları (Canlı Yan Önizleme + Dokunmatik/Fare Korumalı)
  const wardrobeModal = document.getElementById('rb-wardrobe-modal');
  wardrobeModal.addEventListener('mousedown', (e) => e.stopPropagation());
  wardrobeModal.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

  document.getElementById('rb-open-wardrobe').onclick = (e) => {
    e.stopPropagation();
    isWardrobeOpen = !isWardrobeOpen;
    wardrobeModal.style.display = isWardrobeOpen ? 'block' : 'none';
    if (isWardrobeOpen && zoomDistance < 3.5) {
      zoomDistance = 4.2;
      updateCameraModeBtn();
    }
  };
  document.getElementById('rb-close-wardrobe').onclick = (e) => {
    e.stopPropagation();
    isWardrobeOpen = false;
    wardrobeModal.style.display = 'none';
  };

  wardrobeModal.querySelectorAll('[data-body]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); customLook.bodyType = btn.dataset.body; sound.playCoin(); rebuildLocalHero(); };
  });
  wardrobeModal.querySelectorAll('[data-head]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); customLook.headShape = btn.dataset.head; sound.playCoin(); rebuildLocalHero(); };
  });
  wardrobeModal.querySelectorAll('[data-hstyle]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); customLook.hairStyle = btn.dataset.hstyle; sound.playCoin(); rebuildLocalHero(); };
  });
  wardrobeModal.querySelectorAll('[data-hair]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); customLook.hairColor = parseInt(btn.dataset.hair, 16); sound.playCoin(); rebuildLocalHero(); };
  });
  wardrobeModal.querySelectorAll('[data-wd-outfit]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); state.equippedOutfit = btn.dataset.wdOutfit; sound.playHit(2); rebuildLocalHero(); };
  });
  wardrobeModal.querySelectorAll('[data-wd-weapon]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); state.equippedWeapon = btn.dataset.wdWeapon; sound.playLaser(); rebuildLocalHero(); };
  });

  // Envanter & Crafting
  const inv = {
    woodSword: 1, woodPick: 1, brick: 6, plank: 6, wood: 6, stone: 6, dirt: 8,
    sandstone: 2, diamond: 0, lavastone: 0, glass: 2, torch: 4, rod: 0, food: 2
  };
  const equippedArmor = { helmet: false, chestplate: false, leggings: false, boots: false };
  const tools = { woodSword: true, woodPick: true, pickaxe: false, sword: false };
  let selectedSlot = 'woodSword';
  let lastPlacedBlockSlot = 'brick';

  let hp = 100, maxHp = 100, hunger = 100;
  let powerLevel = hasOverdrive ? 3 : 1;
  let armorPoints = 0;
  let swordDamage = hasOverdrive ? 38 : 18;
  let score = 0, invulnTimer = 0, isGameOver = false;
  let heroSwingTimer = 0, walkAnimTick = 0;

  const craftGrid = Array(9).fill(null);
  let draggedMat = null;

  function showToast(msg) {
    const t = document.getElementById('rb-toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    setTimeout(() => { if (t) t.style.opacity = '0'; }, 2500);
  }

  function updateHud() {
    document.getElementById('rb-power').textContent = `⚡ Güç Sv. ${powerLevel} | 🛡️ Zırh: ${armorPoints}`;
    document.getElementById('rb-score').textContent = `Skor: ${score}`;
    document.getElementById('rb-hp-bar').style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    document.getElementById('rb-hp-text').textContent = `❤️ Can: ${Math.ceil(hp)}/${maxHp}${hasShield ? ' 🛡️' : ''}`;
    document.getElementById('rb-hunger-text').textContent = `🍗 Tokluk: ${Math.ceil(hunger)}%`;

    const swLabel = tools.sword ? '💎 Elmas Kılıç' : '🗡️ Tahta Kılıç';
    const pkLabel = tools.pickaxe ? '💎 Elmas Kazma' : '⛏️ Tahta Kazma';
    const gearEl = document.getElementById('rb-gear-badge');
    if (gearEl) gearEl.textContent = `${swLabel} • ${pkLabel}`;

    ['woodSword', 'woodPick', 'brick', 'plank', 'stone', 'dirt', 'torch', 'rod', 'food'].forEach(k => {
      const el = document.getElementById(`inv-${k}`);
      if (el) el.textContent = inv[k] || 0;
    });

    const armBar = document.getElementById('equipped-armor-bar');
    if (armBar) {
      armBar.textContent = `🪖 Kask: ${equippedArmor.helmet ? '✅' : 'Yok'} | 🦺 Üst: ${equippedArmor.chestplate ? '✅' : 'Yok'} | 👖 Alt: ${equippedArmor.leggings ? '✅' : 'Yok'} | 👢 Bot: ${equippedArmor.boots ? '✅' : 'Yok'}`;
    }
  }

  function renderCraftingModal() {
    const pool = document.getElementById('craft-mat-pool');
    const gridEl = document.getElementById('craft-grid-3x3');
    const matKeys = ['wood', 'stone', 'dirt', 'sandstone', 'diamond', 'lavastone'];
    const matIcons = { wood: '🌲', stone: '🪨', dirt: '🟫', sandstone: '🟨', diamond: '💎', lavastone: '🌋' };

    pool.innerHTML = matKeys.map(k => `
      <div draggable="true" data-drag-mat="${k}" style="padding:6px; border-radius:8px; background:#1e293b; border:1px solid #00f3ff; text-align:center; cursor:grab; user-select:none; font-size:0.82rem; font-weight:bold;">
        ${matIcons[k]}<br/><small>${inv[k]}</small>
      </div>
    `).join('');

    pool.querySelectorAll('[data-drag-mat]').forEach(el => {
      const mat = el.dataset.dragMat;
      el.ondragstart = () => { draggedMat = mat; };
      el.onclick = () => {
        if ((inv[mat] || 0) <= 0) return;
        const emptyIdx = craftGrid.findIndex(x => x === null);
        if (emptyIdx !== -1) { inv[mat]--; craftGrid[emptyIdx] = mat; renderCraftingModal(); updateHud(); }
      };
    });

    gridEl.innerHTML = craftGrid.map((cell, idx) => `
      <div data-cell-idx="${idx}" style="width:48px; height:48px; border-radius:8px; background:#1e293b; border:1px solid #475569; display:flex; align-items:center; justify-content:center; font-size:1.35rem; cursor:pointer;">
        ${cell ? matIcons[cell] : ''}
      </div>
    `).join('');

    gridEl.querySelectorAll('[data-cell-idx]').forEach(cellEl => {
      const idx = parseInt(cellEl.dataset.cellIdx, 10);
      cellEl.ondragover = (e) => e.preventDefault();
      cellEl.ondrop = (e) => {
        e.preventDefault();
        if (draggedMat && (inv[draggedMat] || 0) > 0) {
          if (craftGrid[idx]) inv[craftGrid[idx]]++;
          inv[draggedMat]--; craftGrid[idx] = draggedMat; draggedMat = null; renderCraftingModal(); updateHud();
        }
      };
      cellEl.onclick = () => { if (craftGrid[idx]) { inv[craftGrid[idx]]++; craftGrid[idx] = null; renderCraftingModal(); updateHud(); } };
    });

    const matched = CRAFT_RECIPES.find(r => r.match(craftGrid));
    const resSlot = document.getElementById('craft-result-slot');
    const resName = document.getElementById('craft-result-name');
    const execBtn = document.getElementById('craft-execute-btn');

    if (matched) {
      resSlot.textContent = matched.icon;
      resName.textContent = matched.name;
      execBtn.disabled = false;
      execBtn.style.opacity = '1';
      execBtn.onclick = () => {
        craftGrid.fill(null);
        if (matched.outType === 'block') { inv[matched.outKey] = (inv[matched.outKey] || 0) + matched.count; lastPlacedBlockSlot = matched.outKey; }
        else if (matched.outType === 'tool') {
          if (matched.outKey === 'rod') inv.rod += 1;
          if (matched.outKey === 'pickaxe') { tools.pickaxe = true; powerLevel += 2; }
          if (matched.outKey === 'sword') { tools.sword = true; swordDamage += 30; powerLevel += 3; }
        } else if (matched.outType === 'armor' && !equippedArmor[matched.outKey]) {
          equippedArmor[matched.outKey] = true;
          const bonusHp = matched.outKey === 'chestplate' ? 35 : (matched.outKey === 'leggings' ? 25 : 15);
          const bonusDef = matched.outKey === 'chestplate' ? 3 : (matched.outKey === 'leggings' ? 2 : 1);
          maxHp += bonusHp; hp = maxHp; armorPoints += bonusDef; powerLevel += 2;
        }
        sound.playWin();
        showToast(`✨ ÜRETİLDİ: ${matched.name}`);
        renderCraftingModal();
        updateHud();
      };
    } else {
      resSlot.textContent = '❓';
      resName.textContent = 'Geçerli kombinasyon bekleniyor';
      execBtn.disabled = true;
      execBtn.style.opacity = '0.5';
    }
  }

  document.getElementById('rb-open-craft').onclick = (e) => { e.stopPropagation(); renderCraftingModal(); document.getElementById('rb-craft-modal').style.display = 'block'; };
  document.getElementById('rb-close-craft').onclick = () => {
    for (let i = 0; i < 9; i++) { if (craftGrid[i]) { inv[craftGrid[i]]++; craftGrid[i] = null; } }
    document.getElementById('rb-craft-modal').style.display = 'none';
    updateHud();
  };
  document.getElementById('craft-clear-grid').onclick = () => {
    for (let i = 0; i < 9; i++) { if (craftGrid[i]) { inv[craftGrid[i]]++; craftGrid[i] = null; } }
    renderCraftingModal();
    updateHud();
  };

  document.querySelectorAll('.rb-slot').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      selectedSlot = btn.dataset.slot;
      if (blockMaterials[selectedSlot]) lastPlacedBlockSlot = selectedSlot;
      document.querySelectorAll('.rb-slot').forEach(b => b.style.border = '1px solid #64748b');
      btn.style.border = '2px solid #ffd700';
      updateHandVisual(selectedSlot);
    };
  });

  document.getElementById('rb-eat-btn').onclick = (e) => {
    e.stopPropagation();
    if (inv.food <= 0) { showToast('⚠️ Çantada gıda yok! Hayvan avla veya balık tut.'); return; }
    inv.food--;
    hunger = Math.min(100, hunger + 35);
    hp = Math.min(maxHp, hp + 30);
    sound.playCoin();
    showToast('🥩 Gıda Tüketildi! (+30 Can, +35 Tokluk)');
    updateHud();
  };

  // Hayvanlar & Gece Yaratıkları
  const animals = [];
  function spawnAnimal() {
    const kinds = ['cow', 'sheep', 'chicken'];
    const aGroup = buildDetailedAnimalMesh(kinds[Math.floor(Math.random() * kinds.length)]);
    aGroup.position.set((Math.random() - 0.5) * (gridRadius * 1.4), 0.5, (Math.random() - 0.5) * (gridRadius * 1.4));
    aGroup.userData = { ...aGroup.userData, hp: 20, dirX: 0.015, dirZ: 0.015, timer: 80, walkCycle: Math.random() * 6 };
    scene.add(aGroup);
    animals.push(aGroup);
  }
  for (let i = 0; i < (isPS4 ? 6 : 12); i++) spawnAnimal();

  const zombies = [];
  function spawnNightMonster() {
    const mTypes = ['zombie', 'skeleton', 'ghost'];
    const mType = mTypes[Math.floor(Math.random() * mTypes.length)];
    const zGroup = buildDetailedMonsterMesh(mType);
    const ang = Math.random() * Math.PI * 2;
    zGroup.position.set(
      THREE.MathUtils.clamp(playerPos.x + Math.cos(ang) * 18, -gridRadius + 2, gridRadius - 2),
      0.5,
      THREE.MathUtils.clamp(playerPos.z + Math.sin(ang) * 18, -gridRadius + 2, gridRadius - 2)
    );
    zGroup.userData = { ...zGroup.userData, monsterType: mType, hp: 42 * diff.speedMult, speed: 0.022 * diff.speedMult, atkTimer: 50, walkCycle: Math.random() * 6 };
    scene.add(zGroup);
    zombies.push(zGroup);
  }

  // Küresel Saat
  const DAY_DURATION = 180, NIGHT_DURATION = 120, FULL_CYCLE = 300;
  let isNight = false;
  function getSyncedCycleElapsed() { return (Date.now() / 1000) % FULL_CYCLE; }

  // Multiplayer
  const remotePlayers = new Map();
  let mpChannel = null;
  function appendLiveChatFeed(sender, text) {
    const feed = document.getElementById('rb-live-chat-feed');
    if (!feed) return;
    const line = document.createElement('div');
    line.style.marginTop = '3px';
    line.innerHTML = `<strong style="color:#ffd700;">${sender}:</strong> <span style="color:#fff;">${text}</span>`;
    feed.appendChild(line);
    if (feed.children.length > 14) feed.removeChild(feed.children[1]);
    feed.scrollTop = feed.scrollHeight;
  }

  if (supabase) {
    mpChannel = supabase.channel('rblocks_world_room', { config: { presence: { key: state.playerName } } });
    mpChannel
      .on('presence', { event: 'sync' }, () => {
        const activeNames = Object.keys(mpChannel.presenceState());
        const badge = document.getElementById('rb-online-badge');
        if (badge) badge.textContent = `🌐 Online Oyuncu: ${Math.max(1, activeNames.length)}`;
        for (const [rName, rObj] of remotePlayers.entries()) {
          if (!activeNames.includes(rName)) { scene.remove(rObj.mesh); remotePlayers.delete(rName); }
        }
      })
      .on('broadcast', { event: 'player_move' }, ({ payload }) => {
        if (!payload || payload.name === state.playerName) return;
        let rp = remotePlayers.get(payload.name);
        if (!rp) {
          const rMesh = create3DAnimeCharacter(payload.char || 'kuro', false, payload.outfit || 'tunic', payload.weapon || 'katana');
          const rSprite = createSpeechSprite(payload.name, '');
          rSprite.position.set(0, 2.55, 0);
          rMesh.add(rSprite);
          scene.add(rMesh);
          rp = { mesh: rMesh, sprite: rSprite, targetPos: new THREE.Vector3(payload.x, payload.y, payload.z), targetYaw: payload.yaw || 0 };
          remotePlayers.set(payload.name, rp);
        }
        rp.targetPos.set(payload.x, payload.y, payload.z);
        rp.targetYaw = payload.yaw || 0;
      })
      .on('broadcast', { event: 'player_chat' }, ({ payload }) => {
        if (!payload || payload.name === state.playerName) return;
        appendLiveChatFeed(payload.name, payload.text);
        const rp = remotePlayers.get(payload.name);
        if (rp) { rp.mesh.remove(rp.sprite); rp.sprite = createSpeechSprite(payload.name, payload.text); rp.sprite.position.set(0, 2.55, 0); rp.mesh.add(rp.sprite); }
      })
      .subscribe(async (status) => { if (status === 'SUBSCRIBED') await mpChannel.track({ online_at: new Date().toISOString() }); });
  }

  document.getElementById('rb-chat-form').onsubmit = async (e) => {
    e.preventDefault();
    const input = document.getElementById('rb-chat-input');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = ''; input.blur();
    appendLiveChatFeed(state.playerName, msg);
    setMySpeechBubble(msg);
    if (mpChannel) await mpChannel.send({ type: 'broadcast', event: 'player_chat', payload: { name: state.playerName, text: msg } });
  };

  // =========================================================================
  // KAZMA, AĞAÇ KESME, BALIK TUTMA VE YARATIK SALDIRISI (1. & 3. ŞAHIS UYUMLU)
  // =========================================================================
  const raycaster = new THREE.Raycaster();

  function getInteractionRay() {
    // Karakterin göz hizasından tam ileriye ışın gönder (3. şahısta karakter vücuduna takılmaz!)
    const origin = new THREE.Vector3(playerPos.x, playerPos.y + 1.5, playerPos.z);
    const dir = new THREE.Vector3(
      -Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      -Math.cos(camYaw) * Math.cos(camPitch)
    ).normalize();
    raycaster.set(origin, dir);
  }

  function mineOrAttack() {
    if (isGameOver) return;
    heroSwingTimer = 14;
    handGroup.position.z = -1.1;
    handGroup.rotation.x = 0.55;
    setTimeout(() => { handGroup.position.z = -0.78; handGroup.rotation.x = 0; }, 120);

    getInteractionRay();
    const maxReach = 6.5;

    // 1. Gece Canavarına Saldırı
    const zHits = raycaster.intersectObjects(zombies, true);
    if (zHits.length > 0 && zHits[0].distance <= maxReach) {
      let targetZ = zHits[0].object;
      while (targetZ.parent && !zombies.includes(targetZ)) targetZ = targetZ.parent;
      if (zombies.includes(targetZ)) {
        sound.playHit(4);
        targetZ.userData.hp -= swordDamage;
        const push = new THREE.Vector3().subVectors(targetZ.position, playerPos).setY(0).normalize();
        targetZ.position.add(push.multiplyScalar(0.9));
        if (targetZ.userData.hp <= 0) {
          sound.playExplosion();
          scene.remove(targetZ);
          zombies.splice(zombies.indexOf(targetZ), 1);
          score += 60 * diff.rewardMult;
          powerLevel++;
          inv.diamond += 1;
          showToast('⚔️ Yaratık Yenildi! (+1 Elmas, +1 Güç)');
          updateHud();
        }
        return;
      }
    }

    // 2. Balık Yakalama (Su içindeki balıklara tıklayınca)
    const fHits = raycaster.intersectObjects(fishes, true);
    if (fHits.length > 0 && fHits[0].distance <= maxReach) {
      let targetF = fHits[0].object;
      while (targetF.parent && !fishes.includes(targetF)) targetF = targetF.parent;
      if (fishes.includes(targetF)) {
        sound.playCoin();
        scene.remove(targetF);
        fishes.splice(fishes.indexOf(targetF), 1);
        inv.food += 2;
        score += 30;
        showToast('🐠 Taze Balık Yakalandı! (+2 Gıda)');
        updateHud();
        setTimeout(() => { if (!isGameOver) spawnFish(); }, 6000);
        return;
      }
    }

    // 3. Hayvan Avlama
    const aHits = raycaster.intersectObjects(animals, true);
    if (aHits.length > 0 && aHits[0].distance <= maxReach) {
      let targetA = aHits[0].object;
      while (targetA.parent && !animals.includes(targetA)) targetA = targetA.parent;
      if (animals.includes(targetA)) {
        sound.playHit(3);
        targetA.userData.hp -= swordDamage;
        if (targetA.userData.hp <= 0) {
          sound.playCoin();
          scene.remove(targetA);
          animals.splice(animals.indexOf(targetA), 1);
          inv.food += 2;
          score += 25;
          showToast('🥩 Av Başarılı! (+2 Et/Gıda)');
          updateHud();
          setTimeout(() => { if (!isGameOver) spawnAnimal(); }, 8000);
        }
        return;
      }
    }

    // 4. Blok Kazma ve Ağaç Kesme
    const bHits = raycaster.intersectObjects(worldBlocks, false);
    if (bHits.length > 0 && bHits[0].distance <= maxReach) {
      const hitMesh = bHits[0].object;
      const bType = hitMesh.userData.typeId;
      const hx = hitMesh.position.x, hy = hitMesh.position.y, hz = hitMesh.position.z;

      if (removeVoxelBlock(hitMesh)) {
        sound.playHit(2);
        if (bType === 'wood') {
          // Ağaç gövdesi kesildiğinde üstündeki odunları da devir!
          const extraLogs = chopTreeAt(hx, hy, hz);
          const totalWood = (1 + extraLogs) * (tools.pickaxe ? 2 : 1);
          inv.wood = (inv.wood || 0) + totalWood;
          inv.food = (inv.food || 0) + 1;
          score += 25 * diff.rewardMult;
          showToast(`🪓 Ağaç Kesildi! (+${totalWood} Odun, +1 Elma)`);
        } else if (bType === 'leaves') {
          inv.wood = (inv.wood || 0) + 1;
          score += 8;
        } else {
          const yieldCount = tools.pickaxe ? 2 : 1;
          inv[bType] = (inv[bType] || 0) + yieldCount;
          score += 10 * diff.rewardMult;
        }
        updateHud();
      }
    }
  }

  function placeBlockOrFish() {
    if (isGameOver) return;
    heroSwingTimer = 10;
    getInteractionRay();
    const bHits = raycaster.intersectObjects(worldBlocks, false);

    if (bHits.length > 0 && bHits[0].distance <= 7.0) {
      const hit = bHits[0];

      if (selectedSlot === 'rod' && hit.object.userData.typeId === 'water') {
        if ((inv.rod || 0) <= 0) { showToast('⚠️ Önce Crafting Table\'dan Olta üretmelisin!'); return; }
        sound.playCoin();
        inv.food += 2;
        score += 30;
        showToast('🎣 Olta ile Balık Tutuldu! (+2 Gıda)');
        updateHud();
        return;
      }

      const blockToPlace = blockMaterials[selectedSlot] ? selectedSlot : lastPlacedBlockSlot;
      if ((inv[blockToPlace] || 0) <= 0) { showToast('⚠️ Çantada yerleştirilecek blok kalmadı!'); return; }

      const normal = hit.face.normal;
      const nx = Math.round(hit.object.position.x + normal.x);
      const ny = Math.round(hit.object.position.y + normal.y);
      const nz = Math.round(hit.object.position.z + normal.z);

      if (Math.abs(nx - playerPos.x) < 0.65 && Math.abs(nz - playerPos.z) < 0.65 && Math.abs(ny - playerPos.y) < 1.2) return;

      if (ny >= depthMin + 1 && ny <= 16 && addVoxelBlock(nx, ny, nz, blockToPlace, false)) {
        inv[blockToPlace]--;
        sound.playCoin();
        score += 15 * diff.rewardMult;
        updateHud();
      }
    }
  }

  // Fare Sol Tık = Kaz/Vur, Fare Sağ Tık = Blok Koy/Olta
  let isMouseDown = false, mouseMoved = false, prevMX = 0, prevMY = 0, downButton = 0;

  renderer.domElement.addEventListener('mousedown', (e) => {
    e.preventDefault();
    isMouseDown = true; mouseMoved = false; downButton = e.button; prevMX = e.clientX; prevMY = e.clientY;
  });
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('mousemove', (e) => {
    if (!isMouseDown) return;
    const dx = e.clientX - prevMX, dy = e.clientY - prevMY;
    if (Math.hypot(dx, dy) > 4) mouseMoved = true;
    camYaw -= dx * 0.0045;
    camPitch = THREE.MathUtils.clamp(camPitch - dy * 0.0045, -1.25, 1.25);
    prevMX = e.clientX; prevMY = e.clientY;
  });

  window.addEventListener('mouseup', (e) => {
    if (isMouseDown && !mouseMoved) {
      if (downButton === 0) mineOrAttack();
      else if (downButton === 2) placeBlockOrFish();
    }
    isMouseDown = false;
  });

  // Dokunmatik Kontroller
  const joyZone = document.getElementById('rb-joy-zone');
  const joyKnob = document.getElementById('rb-joy-knob');
  let joyTouchId = null, aimTouchId = null, joyOx = 0, joyOy = 0, lastAx = 0, lastAy = 0;
  const moveVec = { x: 0, z: 0 };
  const keys = {};

  function updateJoy(cx, cy) {
    const rdx = cx - joyOx, rdy = cy - joyOy;
    const dist = Math.min(Math.hypot(rdx, rdy), 40);
    const ang = Math.atan2(rdy, rdx);
    joyKnob.style.transform = `translate3d(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px, 0)`;
    if (Math.hypot(rdx, rdy) < 4) { moveVec.x = 0; moveVec.z = 0; }
    else { moveVec.x = Math.cos(ang) * (dist / 40); moveVec.z = Math.sin(ang) * (dist / 40); }
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      joyTouchId = e.changedTouches[0].identifier; joyOx = e.changedTouches[0].clientX; joyOy = e.changedTouches[0].clientY;
    }
  }, { passive: false });

  renderer.domElement.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== joyTouchId && aimTouchId === null) { aimTouchId = t.identifier; lastAx = t.clientX; lastAy = t.clientY; }
    }
  }, { passive: false });

  const onTouchMove = (e) => {
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
      else if (t.identifier === aimTouchId) {
        camYaw -= (t.clientX - lastAx) * 0.0055;
        camPitch = THREE.MathUtils.clamp(camPitch - (t.clientY - lastAy) * 0.0055, -1.25, 1.25);
        lastAx = t.clientX; lastAy = t.clientY;
      }
    }
  };
  const onTouchEnd = (e) => {
    let hasJ = false, hasA = false;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId) hasJ = true;
      if (e.touches[i].identifier === aimTouchId) hasA = true;
    }
    if (!hasJ && joyTouchId !== null) { joyTouchId = null; moveVec.x = 0; moveVec.z = 0; joyKnob.style.transform = 'translate3d(0,0,0)'; }
    if (!hasA) aimTouchId = null;
  };
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('touchend', onTouchEnd);
  document.addEventListener('touchcancel', onTouchEnd);

  let velY = 0, onGround = true;
  const triggerJump = () => { if (onGround) { velY = 0.22; onGround = false; sound.playJump(); } };

  const onKeyDown = (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    keys[e.code] = true;
    if (e.code === 'Space') triggerJump();
    if (e.code === 'KeyF') mineOrAttack();
    if (e.code === 'KeyG' || e.code === 'KeyE') placeBlockOrFish();
  };
  const onKeyUp = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  document.getElementById('rb-btn-jump').addEventListener('touchstart', (e) => { e.preventDefault(); triggerJump(); }, { passive: false });
  document.getElementById('rb-btn-jump').addEventListener('mousedown', triggerJump);
  document.getElementById('rb-btn-mine').addEventListener('touchstart', (e) => { e.preventDefault(); mineOrAttack(); }, { passive: false });
  document.getElementById('rb-btn-mine').addEventListener('mousedown', mineOrAttack);
  document.getElementById('rb-btn-place').addEventListener('touchstart', (e) => { e.preventDefault(); placeBlockOrFish(); }, { passive: false });
  document.getElementById('rb-btn-place').addEventListener('mousedown', placeBlockOrFish);

  let mpSyncTimer = 0;
  const zombieSpawner = setInterval(() => {
    if (!isGameOver && isNight && zombies.length < (isPS4 ? 6 : 12)) spawnNightMonster();
  }, 4500);

  let lastFrameTime = performance.now();
  let animId;

  updateHud();
  updateCameraModeBtn();

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);

    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    // Küresel Senkronize Saat
    const cycleElapsed = getSyncedCycleElapsed();
    const timeBox = document.getElementById('rb-time-box');
    if (cycleElapsed < DAY_DURATION) {
      if (isNight) {
        isNight = false;
        showToast('☀️ GÜNEŞ DOĞDU! Tüm dünyada gündüz başladı.');
        zombies.forEach(z => scene.remove(z));
        zombies.length = 0;
      }
      const rem = Math.ceil(DAY_DURATION - cycleElapsed);
      if (timeBox) {
        timeBox.textContent = `☀️ GÜNDÜZ — ${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        timeBox.style.borderColor = '#facc15'; timeBox.style.color = '#fef08a';
      }
      scene.background.setHex(0x60a5fa); scene.fog.color.setHex(0x60a5fa); sunLight.intensity = 1.4; hemiLight.intensity = 1.0;
    } else {
      if (!isNight) {
        isNight = true;
        sound.playExplosion();
        showToast('🌙 GECE BAŞLADI! Zombiler, İskeletler ve Hayaletler ortaya çıktı!');
        spawnNightMonster(); spawnNightMonster();
      }
      const rem = Math.ceil(FULL_CYCLE - cycleElapsed);
      if (timeBox) {
        timeBox.textContent = `🌙 GECE — ${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        timeBox.style.borderColor = '#ef4444'; timeBox.style.color = '#fca5a5';
      }
      scene.background.setHex(0x090d16); scene.fog.color.setHex(0x090d16); sunLight.intensity = 0.25; hemiLight.intensity = 0.35;
    }

    if (invulnTimer > 0) invulnTimer--;
    if (hunger > 0) hunger = Math.max(0, hunger - dt * 0.2);

    if (myChatBubbleTimer > 0) {
      myChatBubbleTimer--;
      if (myChatBubbleTimer === 0 && myChatBubbleText) setMySpeechBubble('');
    }

    // Oyuncu Hareketi & Karakter Uzuv Animasyonu
    let inX = moveVec.x, inZ = moveVec.z;
    if (keys['KeyA'] || keys['ArrowLeft']) inX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inX += 1;
    if (keys['KeyW'] || keys['ArrowUp']) inZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) inZ += 1;

    const len = Math.hypot(inX, inZ);
    const moveSpd = equippedArmor.boots ? 0.16 : 0.13;
    const isMoving = len > 0.05;

    if (isMoving) {
      walkAnimTick += 0.24;
      const nx = inX / Math.max(1, len), nz = inZ / Math.max(1, len);
      const wx = (nx * Math.cos(camYaw) + nz * Math.sin(camYaw)) * moveSpd;
      const wz = (-nx * Math.sin(camYaw) + nz * Math.cos(camYaw)) * moveSpd;
      const nextX = THREE.MathUtils.clamp(playerPos.x + wx, -gridRadius + 1, gridRadius - 1);
      const nextZ = THREE.MathUtils.clamp(playerPos.z + wz, -gridRadius + 1, gridRadius - 1);

      const footBlk = blockMap.get(keyOf(nextX, Math.floor(playerPos.y + 0.5), nextZ));
      if (!footBlk || !footBlk.userData.solid) {
        playerPos.x = nextX;
        playerPos.z = nextZ;
      }

      // Yürüme Kol/Bacak Salınımı
      localHero.userData.leftLeg.rotation.x = Math.sin(walkAnimTick) * 0.65;
      localHero.userData.rightLeg.rotation.x = -Math.sin(walkAnimTick) * 0.65;
      if (localHero.userData.leftArmPivot) localHero.userData.leftArmPivot.rotation.x = -Math.sin(walkAnimTick) * 0.55;
      localHero.userData.cape.rotation.x = 0.35 + Math.sin(walkAnimTick) * 0.15;
    } else {
      localHero.userData.leftLeg.rotation.x = THREE.MathUtils.lerp(localHero.userData.leftLeg.rotation.x, 0, 0.2);
      localHero.userData.rightLeg.rotation.x = THREE.MathUtils.lerp(localHero.userData.rightLeg.rotation.x, 0, 0.2);
      if (localHero.userData.leftArmPivot) localHero.userData.leftArmPivot.rotation.x = 0;
    }

    // Kılıç / Kazma Savurma Animasyonu (3. Şahıs Karakter Kolu Savurur)
    if (heroSwingTimer > 0) {
      heroSwingTimer--;
      const progress = (14 - heroSwingTimer) / 14;
      localHero.userData.weaponPivot.rotation.x = -Math.sin(progress * Math.PI) * 1.45;
      localHero.userData.weaponPivot.rotation.y = Math.sin(progress * Math.PI) * 0.85;
    } else {
      localHero.userData.weaponPivot.rotation.x = isMoving ? Math.sin(walkAnimTick) * 0.35 : 0;
      localHero.userData.weaponPivot.rotation.y = 0;
    }

    playerPos.y += velY;
    let highestGround = depthMin;
    for (let y = Math.floor(playerPos.y + 0.6); y >= depthMin; y--) {
      const b = blockMap.get(keyOf(playerPos.x, y, playerPos.z));
      if (b && b.userData.solid) { highestGround = y + 0.5; break; }
    }

    if (playerPos.y > highestGround) { velY -= 0.012; onGround = false; }
    else { playerPos.y = highestGround; velY = 0; onGround = true; }

    localHero.position.copy(playerPos);
    localHero.rotation.y = camYaw;

    if (zoomDistance < 1.0) {
      localHero.visible = false;
      handGroup.visible = true;
      camera.position.set(playerPos.x, playerPos.y + 1.65, playerPos.z);
      camera.rotation.y = camYaw;
      camera.rotation.x = camPitch;
    } else {
      localHero.visible = true;
      handGroup.visible = false;
      if (isWardrobeOpen) {
        // Menü sağda açıkken karakteri ön cepheden sol-orta alanda net göster
        localHero.rotation.y = camYaw + Math.PI;
        const frontX = playerPos.x + Math.sin(camYaw) * 3.8 + Math.cos(camYaw) * 0.95;
        const frontZ = playerPos.z + Math.cos(camYaw) * 3.8 - Math.sin(camYaw) * 0.95;
        camera.position.set(frontX, playerPos.y + 1.55, frontZ);
        camera.lookAt(playerPos.x + Math.cos(camYaw) * 0.95, playerPos.y + 1.25, playerPos.z - Math.sin(camYaw) * 0.95);
      } else {
        const offsetX = Math.sin(camYaw) * zoomDistance * Math.cos(camPitch * 0.6);
        const offsetZ = Math.cos(camYaw) * zoomDistance * Math.cos(camPitch * 0.6);
        const offsetY = 1.8 + Math.sin(-camPitch) * zoomDistance * 0.7;
        camera.position.set(playerPos.x + offsetX, playerPos.y + Math.max(1.2, offsetY), playerPos.z + offsetZ);
        camera.lookAt(playerPos.x, playerPos.y + 1.35, playerPos.z);
      }
    }

    // Multiplayer Senkronizasyon
    mpSyncTimer++;
    if (mpChannel && mpSyncTimer % 8 === 0) {
      mpChannel.send({
        type: 'broadcast',
        event: 'player_move',
        payload: { name: state.playerName, x: playerPos.x, y: playerPos.y, z: playerPos.z, yaw: camYaw, char: state.selectedChar, outfit: state.equippedOutfit, weapon: state.equippedWeapon }
      });
    }
    for (const rp of remotePlayers.values()) {
      rp.mesh.position.lerp(rp.targetPos, 0.2);
      rp.mesh.rotation.y = rp.targetYaw;
    }

    // Nehir & Göl Balıklarının Yüzmesi
    fishes.forEach(f => {
      f.userData.swimTick += 0.22;
      if (f.userData.tail) f.userData.tail.rotation.y = Math.sin(f.userData.swimTick) * 0.45;
      const nx = f.position.x + Math.sin(f.userData.angle) * 0.018;
      const nz = f.position.z + Math.cos(f.userData.angle) * 0.018;
      const tile = blockMap.get(keyOf(nx, 0, nz));
      if (tile && tile.userData.typeId === 'water') {
        f.position.x = nx; f.position.z = nz;
      } else {
        f.userData.angle += Math.PI * 0.75;
      }
      f.rotation.y = f.userData.angle;
    });

    // Hayvanların Yürümesi
    animals.forEach(a => {
      a.userData.timer--;
      a.userData.walkCycle += 0.14;
      if (a.userData.timer <= 0) { a.userData.timer = 100; a.userData.dirX = (Math.random() - 0.5) * 0.02; a.userData.dirZ = (Math.random() - 0.5) * 0.02; }
      a.position.x = THREE.MathUtils.clamp(a.position.x + a.userData.dirX, -gridRadius + 2, gridRadius - 2);
      a.position.z = THREE.MathUtils.clamp(a.position.z + a.userData.dirZ, -gridRadius + 2, gridRadius - 2);
      a.rotation.y = Math.atan2(a.userData.dirX, a.userData.dirZ);
      if (a.userData.legs) {
        a.userData.legs.forEach((leg, idx) => { leg.rotation.x = Math.sin(a.userData.walkCycle + (idx % 2 === 0 ? 0 : Math.PI)) * 0.45; });
      }
    });

    // Gece Yaratıkları
    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i];
      z.userData.walkCycle += 0.16;
      if (z.userData.isGhost) z.position.y = 0.8 + Math.sin(z.userData.walkCycle) * 0.25;
      else if (z.userData.legL && z.userData.legR) {
        z.userData.legL.rotation.x = Math.sin(z.userData.walkCycle) * 0.55;
        z.userData.legR.rotation.x = -Math.sin(z.userData.walkCycle) * 0.55;
      }

      const toP = new THREE.Vector3().subVectors(playerPos, z.position).setY(0);
      const dist = toP.length();
      if (dist <= 10.5) {
        if (dist > 1.6) {
          toP.normalize();
          z.position.x += toP.x * z.userData.speed;
          z.position.z += toP.z * z.userData.speed;
          z.rotation.y = Math.atan2(toP.x, toP.z);
        } else if (z.userData.atkTimer <= 0 && invulnTimer <= 0) {
          z.userData.atkTimer = 85;
          sound.playExplosion();
          if (hasShield) { hasShield = false; showToast('🛡️ Enerji Kalkanı Darbeyi Engelledi!'); }
          else {
            const dmg = Math.max(4, 18 - armorPoints * 2);
            hp -= dmg; invulnTimer = 45;
            if (hp <= 0) { hp = 0; updateHud(); finishRblocksGame(); return; }
          }
        }
      }
      if (z.userData.atkTimer > 0) z.userData.atkTimer--;
    }

    updateHud();
    renderer.render(scene, camera);
  }
  animate();

  function finishRblocksGame() {
    isGameOver = true;
    sound.stopMusic();
    sound.playExplosion();
    clearInterval(zombieSpawner);
    if (mpChannel) supabase.removeChannel(mpChannel);
    let earnedGold = Math.floor(score / 3);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #22c55e; padding:26px 40px; border-radius:16px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:40; pointer-events:auto;';
    endBox.innerHTML = `
      ⛏️ RBLOCKS CRAFT SONA ERDİ!<br/><br/>
      Güç Seviyesi: ${powerLevel} | Skor: ${score} | Altın: +${earnedGold} 🪙
      <div style="display:flex; gap:10px; justify-content:center; margin-top:16px;">
        <button onclick="document.getElementById('btn-restart-game').click()" style="padding:10px 18px; border-radius:8px; background:#f59e0b; color:#000; border:none; font-weight:bold; cursor:pointer;">🔄 Yeniden Başla</button>
        <button onclick="document.getElementById('btn-back-lobby').click()" style="padding:10px 18px; border-radius:8px; background:#ef4444; color:#fff; border:none; font-weight:bold; cursor:pointer;">🚪 Çıkış</button>
      </div>
    `;
    mount.appendChild(endBox);
    onGameEnd(earnedGold);
  }

  return () => {
    isGameOver = true;
    sound.stopMusic();
    clearInterval(zombieSpawner);
    if (mpChannel) supabase.removeChannel(mpChannel);
    cancelAnimationFrame(animId);
    document.removeEventListener('touchmove', onTouchMove);
    document.removeEventListener('touchend', onTouchEnd);
    document.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.dispose();
  };
}

