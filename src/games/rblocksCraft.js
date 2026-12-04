import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { isPS4 } from '../utils/ps4Compat.js';

// Prosedürel Minecraft Tarzı Piksel Blok Dokuları Oluşturucu
function makeVoxelTexture(baseHex, detailHex, pattern = 'noise') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  if (pattern === 'brick') {
    // Gerçekçi Tuğla ve Harç Çizgileri
    ctx.fillStyle = detailHex;
    for (let y = 0; y < 64; y += 16) {
      ctx.fillRect(0, y, 64, 2);
      const offset = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = offset; x < 64; x += 32) {
        ctx.fillRect(x, y, 2, 16);
      }
    }
  } else if (pattern === 'wood') {
    // Ahşap Damar Çizgileri
    ctx.fillStyle = detailHex;
    for (let x = 4; x < 64; x += 10) {
      ctx.fillRect(x, 0, 3, 64);
    }
  } else if (pattern === 'plank') {
    // İşlenmiş Kalas Tahtası
    ctx.fillStyle = detailHex;
    for (let y = 0; y < 64; y += 16) {
      ctx.fillRect(0, y, 64, 2);
    }
  } else if (pattern === 'craft') {
    // Crafting Table Izgarası
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(4, 4, 56, 56);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 56, 56);
    ctx.beginPath();
    ctx.moveTo(24, 4); ctx.lineTo(24, 60);
    ctx.moveTo(42, 4); ctx.lineTo(42, 60);
    ctx.moveTo(4, 24); ctx.lineTo(60, 24);
    ctx.moveTo(4, 42); ctx.lineTo(60, 42);
    ctx.stroke();
  } else if (pattern === 'chest') {
    // Envanter Sandığı Dokusu
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 60, 60);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(26, 26, 12, 12);
  } else {
    // Taş / Toprak / Cevher Benekleri
    ctx.fillStyle = detailHex;
    for (let i = 0; i < 65; i++) {
      ctx.fillRect(Math.floor(Math.random() * 16) * 4, Math.floor(Math.random() * 16) * 4, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

const BLOCK_CATALOG = {
  brick:  { id: 'brick',  name: '🧱 Tuğla',         tex: () => makeVoxelTexture('#991b1b', '#e2e8f0', 'brick'), solid: true },
  plank:  { id: 'plank',  name: '🪵 Kalas',         tex: () => makeVoxelTexture('#b45309', '#78350f', 'plank'), solid: true },
  wood:   { id: 'wood',   name: '🌲 Odun',          tex: () => makeVoxelTexture('#5c3a21', '#3b2313', 'wood'),  solid: true },
  stone:  { id: 'stone',  name: '🪨 Taş',           tex: () => makeVoxelTexture('#64748b', '#334155', 'noise'), solid: true },
  dirt:   { id: 'dirt',   name: '🟩 Çimen',         tex: () => makeVoxelTexture('#15803d', '#3f6212', 'noise'), solid: true },
  glass:  { id: 'glass',  name: '🪟 Cam',           tex: () => makeVoxelTexture('#bae6fd', '#ffffff', 'chest'), solid: true, transparent: true },
  torch:  { id: 'torch',  name: '🔥 Meşale',        tex: () => makeVoxelTexture('#f59e0b', '#fef08a', 'noise'), solid: false, isLight: true },
  craft:  { id: 'craft',  name: '⚒️ Craft Masası',  tex: () => makeVoxelTexture('#92400e', '#ffd700', 'craft'), solid: true, isInteractable: 'craft' },
  chest:  { id: 'chest',  name: '🧰 Sandık',        tex: () => makeVoxelTexture('#b45309', '#fbbf24', 'chest'), solid: true, isInteractable: 'chest' }
};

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

  // HUD: Can Barı, Açlık Barı, Güç Seviyesi, Zaman Döngüsü, Crafting Table & Sandık Modalları
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:10px 14px; z-index:10; font-family:Segoe UI, sans-serif; touch-action:none;';
  overlay.innerHTML = `
    <!-- ÜST PANEL: Can Barı, Açlık, Güç Seviyesi & Zaman Döngüsü -->
    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
      <div style="background:rgba(10,12,20,0.86); border:1px solid #22c55e; border-radius:10px; padding:7px 12px; min-width:220px;">
        <div style="display:flex; justify-content:space-between; font-size:0.8rem; font-weight:bold;">
          <span id="rb-power" style="color:#ffd700;">⚡ Güç Sv. 1</span>
          <span id="rb-score" style="color:#00f3ff;">Skor: 0</span>
        </div>
        <!-- Can Barı -->
        <div style="width:100%; height:9px; background:#222; border-radius:5px; margin-top:4px; overflow:hidden;">
          <div id="rb-hp-bar" style="width:100%; height:100%; background:linear-gradient(90deg, #ef4444, #22c55e); transition:width 0.2s;"></div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:#cbd5e1; margin-top:2px;">
          <span id="rb-hp-text">❤️ Can: 100/100</span>
          <span id="rb-hunger-text">🍗 Tokluk: 100%</span>
        </div>
      </div>

      <div id="rb-time-box" style="background:rgba(15,23,42,0.88); border:2px solid #facc15; border-radius:20px; padding:6px 15px; font-size:0.88rem; font-weight:900; color:#fef08a; text-shadow:1px 1px 3px #000;">
        ☀️ GÜNDÜZ — 03:00
      </div>

      <!-- Sağ Üst: Crafting Table, Sandık & Gıda Ye Butonları -->
      <div style="pointer-events:auto; display:flex; gap:6px; flex-wrap:wrap;">
        <button id="rb-eat-btn" style="padding:7px 10px; border-radius:9px; background:#15803d; border:1px solid #86efac; color:#fff; font-weight:bold; cursor:pointer; font-size:0.8rem;">🥩 Ye (<span id="inv-food">2</span>)</button>
        <button id="rb-open-craft" style="padding:7px 10px; border-radius:9px; background:#b45309; border:1px solid #ffd700; color:#fff; font-weight:bold; cursor:pointer; font-size:0.8rem;">⚒️ Crafting</button>
        <button id="rb-open-chest" style="padding:7px 10px; border-radius:9px; background:#1e293b; border:1px solid #38bdf8; color:#fff; font-weight:bold; cursor:pointer; font-size:0.8rem;">🧰 Sandık</button>
      </div>
    </div>

    <!-- ORTA NİŞANGAH & BİLDİRİM -->
    <div style="align-self:center; text-align:center;">
      <div id="rb-toast" style="background:rgba(0,0,0,0.82); border:1px solid #ffd700; color:#ffd700; padding:4px 14px; border-radius:14px; font-size:0.82rem; font-weight:bold; margin-bottom:6px; opacity:0; transition:opacity 0.25s;"></div>
      <div style="font-size:30px; color:#ffffff; text-shadow:0 0 8px #000;">+</div>
    </div>

    <!-- CRAFTING TABLE PENCERESİ -->
    <div id="rb-craft-modal" style="display:none; pointer-events:auto; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:92%; max-width:480px; background:rgba(12,15,26,0.96); border:2px solid #ffd700; border-radius:16px; padding:16px; z-index:30;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:8px; margin-bottom:10px;">
        <strong style="color:#ffd700;">⚒️ Crafting Table — Yapı & Alet Üretimi</strong>
        <button id="rb-close-craft" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-weight:bold; cursor:pointer;">✖</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:7px; font-size:0.82rem; max-height:260px; overflow-y:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px;">
          <div><strong>🧱 4x Tuğla Bloğu Üret</strong><br/><small style="color:#94a3b8;">Gereken: 2 Taş + 1 Toprak</small></div>
          <button data-craft="brick" style="padding:6px 12px; border-radius:6px; background:#22c55e; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px;">
          <div><strong>🪵 4x İşlenmiş Kalas Üret</strong><br/><small style="color:#94a3b8;">Gereken: 1 Odun</small></div>
          <button data-craft="plank" style="padding:6px 12px; border-radius:6px; background:#22c55e; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px;">
          <div><strong>⛏️ Çelik Kazma (Hızlı Kazı & +1 Güç)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Odun + 3 Taş</small></div>
          <button data-craft="pickaxe" style="padding:6px 12px; border-radius:6px; background:#00f3ff; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px;">
          <div><strong>🗡️ Elmas Kılıç (+25 Hasar & +2 Güç)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Odun + 3 Tuğla</small></div>
          <button data-craft="sword" style="padding:6px 12px; border-radius:6px; background:#00f3ff; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px;">
          <div><strong>🔥 4x Meşale & 🧰 1x Sandık</strong><br/><small style="color:#94a3b8;">Gereken: 2 Odun + 1 Taş</small></div>
          <button data-craft="torchChest" style="padding:6px 12px; border-radius:6px; background:#f59e0b; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
      </div>
    </div>

    <!-- ENVANTER SANDIĞI (CHEST) PENCERESİ -->
    <div id="rb-chest-modal" style="display:none; pointer-events:auto; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:92%; max-width:440px; background:rgba(12,15,26,0.96); border:2px solid #38bdf8; border-radius:16px; padding:16px; z-index:30;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:8px; margin-bottom:10px;">
        <strong style="color:#38bdf8;">🧰 Envanter Sandığı (Güvenli Depo)</strong>
        <button id="rb-close-chest" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-weight:bold; cursor:pointer;">✖</button>
      </div>
      <div id="rb-chest-items" style="display:flex; flex-direction:column; gap:7px; font-size:0.84rem;"></div>
    </div>

    <!-- ALT PANEL: Sol Joystick, Orta Blok Seçici (Hotbar), Sağ Aksiyonlar -->
    <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:8px;">
      <div id="rb-joy-zone" style="pointer-events:auto; width:115px; height:115px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid #22c55e; backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none; flex-shrink:0;">
        <div id="rb-joy-knob" style="width:46px; height:46px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none; will-change:transform;"></div>
      </div>

      <!-- Hotbar -->
      <div id="rb-hotbar" style="pointer-events:auto; display:flex; gap:5px; background:rgba(10,12,20,0.88); padding:6px; border-radius:12px; border:1px solid rgba(255,255,255,0.25); flex-wrap:wrap; justify-content:center;">
        <button data-slot="brick" class="rb-slot" style="padding:6px 9px; border-radius:8px; border:2px solid #ffd700; background:#7f1d1d; color:#fff; font-weight:bold; font-size:0.76rem; cursor:pointer;">🧱 <span id="inv-brick">8</span></button>
        <button data-slot="plank" class="rb-slot" style="padding:6px 9px; border-radius:8px; border:1px solid #64748b; background:#78350f; color:#fff; font-weight:bold; font-size:0.76rem; cursor:pointer;">🪵 <span id="inv-plank">8</span></button>
        <button data-slot="stone" class="rb-slot" style="padding:6px 9px; border-radius:8px; border:1px solid #64748b; background:#1e293b; color:#fff; font-weight:bold; font-size:0.76rem; cursor:pointer;">🪨 <span id="inv-stone">6</span></button>
        <button data-slot="dirt"  class="rb-slot" style="padding:6px 9px; border-radius:8px; border:1px solid #64748b; background:#14532d; color:#fff; font-weight:bold; font-size:0.76rem; cursor:pointer;">🟩 <span id="inv-dirt">8</span></button>
        <button data-slot="torch" class="rb-slot" style="padding:6px 9px; border-radius:8px; border:1px solid #64748b; background:#92400e; color:#fef08a; font-weight:bold; font-size:0.76rem; cursor:pointer;">🔥 <span id="inv-torch">4</span></button>
        <button data-slot="chest" class="rb-slot" style="padding:6px 9px; border-radius:8px; border:1px solid #64748b; background:#0f172a; color:#38bdf8; font-weight:bold; font-size:0.76rem; cursor:pointer;">🧰 <span id="inv-chest">1</span></button>
      </div>

      <div style="pointer-events:auto; display:flex; flex-direction:column; gap:8px; align-items:flex-end; flex-shrink:0;">
        <button id="rb-btn-jump" style="width:66px; height:46px; border-radius:14px; background:rgba(59,130,246,0.82); border:2px solid #93c5fd; color:#fff; font-weight:bold; font-size:0.84rem; touch-action:none;">▲ ZIPLA</button>
        <div style="display:flex; gap:8px;">
          <button id="rb-btn-mine" style="width:74px; height:66px; border-radius:18px; background:radial-gradient(circle, #ef4444, #991b1b); border:2px solid #ffd700; color:#fff; font-weight:bold; font-size:0.82rem; touch-action:none;">⛏️ KAZ/VUR</button>
          <button id="rb-btn-place" style="width:74px; height:66px; border-radius:18px; background:radial-gradient(circle, #22c55e, #15803d); border:2px solid #bbf7d0; color:#fff; font-weight:bold; font-size:0.82rem; touch-action:none;">🧱 KOY</button>
        </div>
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  // Sahne Kurulumu
  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x60a5fa);
  scene.fog = new THREE.FogExp2(0x60a5fa, 0.015);

  const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 140);
  camera.position.set(0, 2.7, 7);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'none';
  mount.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3f6212, 1.0);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
  sunLight.position.set(25, 42, 18);
  scene.add(sunLight);

  const sunMesh = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.5, 4.5), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  sunMesh.position.set(28, 42, -55);
  const moonMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.5, 3.5), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
  moonMesh.position.set(-28, -35, -55);
  scene.add(sunMesh, moonMesh);

  // Blok Materyal Önbelleği
  const blockMaterials = {};
  Object.values(BLOCK_CATALOG).forEach(b => {
    blockMaterials[b.id] = new THREE.MeshStandardMaterial({
      map: b.tex(),
      emissive: b.isLight ? 0xff9e00 : 0x000000,
      emissiveIntensity: b.isLight ? 0.85 : 0,
      transparent: !!b.transparent,
      opacity: b.transparent ? 0.65 : 1,
      roughness: 0.8
    });
  });

  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const worldBlocks = [];
  const blockMap = new Map();

  function keyOf(x, y, z) { return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`; }

  function addVoxelBlock(x, y, z, typeId, isIndestructible = false) {
    const k = keyOf(x, y, z);
    if (blockMap.has(k)) return null;

    const bInfo = BLOCK_CATALOG[typeId] || BLOCK_CATALOG.dirt;
    const mesh = new THREE.Mesh(blockGeo, blockMaterials[bInfo.id]);
    mesh.position.set(Math.round(x), Math.round(y), Math.round(z));
    mesh.userData = { typeId: bInfo.id, isIndestructible, interact: bInfo.isInteractable || null };

    if (bInfo.isLight && !isPS4) {
      const torchLight = new THREE.PointLight(0xffaa00, 1.8, 12);
      torchLight.position.set(0, 0.6, 0);
      mesh.add(torchLight);
    }

    scene.add(mesh);
    worldBlocks.push(mesh);
    blockMap.set(k, mesh);
    return mesh;
  }

  function removeVoxelBlock(mesh) {
    if (!mesh || mesh.userData.isIndestructible) return false;
    const k = keyOf(mesh.position.x, mesh.position.y, mesh.position.z);
    blockMap.delete(k);
    const idx = worldBlocks.indexOf(mesh);
    if (idx !== -1) worldBlocks.splice(idx, 1);
    scene.remove(mesh);
    return true;
  }

  // GENİŞLETİLMİŞ VOKSEL DÜNYA (56x56 / PS4 için 36x36)
  const gridRadius = isPS4 ? 18 : 28;
  for (let x = -gridRadius; x <= gridRadius; x++) {
    for (let z = -gridRadius; z <= gridRadius; z++) {
      addVoxelBlock(x, 0, z, 'dirt', true);
      if (Math.abs(x) > 6 && Math.abs(z) > 6 && (Math.sin(x * 0.35) + Math.cos(z * 0.35)) > 1.15) {
        addVoxelBlock(x, 1, z, 'stone', false);
      }
    }
  }

  // Başlangıç Kampı: Hazır Crafting Table, Envanter Sandığı ve Tuğla Duvar Örneği
  addVoxelBlock(-2, 1, 4, 'craft', false);
  addVoxelBlock(2, 1, 4, 'chest', false);
  addVoxelBlock(-3, 1, 4, 'torch', false);
  addVoxelBlock(3, 1, 4, 'torch', false);

  // Geniş Arazide Ağaçlar
  for (let t = 0; t < 18; t++) {
    const tx = Math.round((Math.random() - 0.5) * (gridRadius * 1.7));
    const tz = Math.round((Math.random() - 0.5) * (gridRadius * 1.7));
    if (Math.abs(tx) < 5 && Math.abs(tz) < 7) continue;

    addVoxelBlock(tx, 1, tz, 'wood', false);
    addVoxelBlock(tx, 2, tz, 'wood', false);
    addVoxelBlock(tx, 3, tz, 'wood', false);
    for (let lx = -1; lx <= 1; lx++) {
      for (let lz = -1; lz <= 1; lz++) {
        addVoxelBlock(tx + lx, 4, tz + lz, 'dirt', false);
      }
    }
  }

  // Sağ El Alet / Blok Görünümü
  const handItem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), blockMaterials.brick);
  handItem.position.set(0.55, -0.38, -0.8);
  camera.add(handItem);
  scene.add(camera);

  // Envanter & Sandık Depolama
  const inv = { brick: 8, plank: 8, wood: 4, stone: 6, dirt: 8, torch: 4, chest: 1, food: 2 };
  const chestStorage = JSON.parse(localStorage.getItem('animeverse_rblocks_chest') || '{"brick":12,"stone":10,"wood":8,"food":4}');

  let selectedSlot = 'brick';
  let hp = 100;
  let maxHp = 100;
  let hunger = 100;
  let powerLevel = hasOverdrive ? 3 : 1;
  let swordDamage = hasOverdrive ? 35 : 16;
  let hasPickaxe = false;
  let score = 0;
  let invulnTimer = 0;
  let isGameOver = false;

  // 3 Dakika Gündüz / 2 Dakika Gece Döngüsü
  const DAY_DURATION = 180;
  const NIGHT_DURATION = 120;
  const FULL_CYCLE = DAY_DURATION + NIGHT_DURATION;
  let cycleElapsed = 0;
  let isNight = false;

  function showToast(msg) {
    const t = document.getElementById('rb-toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    setTimeout(() => { if (t) t.style.opacity = '0'; }, 2500);
  }

  function updateHud() {
    document.getElementById('rb-power').textContent = `⚡ Güç Sv. ${powerLevel}`;
    document.getElementById('rb-score').textContent = `Skor: ${score}`;
    document.getElementById('rb-hp-bar').style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    document.getElementById('rb-hp-text').textContent = `❤️ Can: ${Math.ceil(hp)}/${maxHp}${hasShield ? ' 🛡️' : ''}`;
    document.getElementById('rb-hunger-text').textContent = `🍗 Tokluk: ${Math.ceil(hunger)}%`;

    document.getElementById('inv-brick').textContent = inv.brick;
    document.getElementById('inv-plank').textContent = inv.plank;
    document.getElementById('inv-stone').textContent = inv.stone;
    document.getElementById('inv-dirt').textContent = inv.dirt;
    document.getElementById('inv-torch').textContent = inv.torch;
    document.getElementById('inv-chest').textContent = inv.chest;
    document.getElementById('inv-food').textContent = inv.food;
  }

  // Hotbar Seçimi
  document.querySelectorAll('.rb-slot').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      selectedSlot = btn.dataset.slot;
      document.querySelectorAll('.rb-slot').forEach(b => b.style.border = '1px solid #64748b');
      btn.style.border = '2px solid #ffd700';
      if (blockMaterials[selectedSlot]) handItem.material = blockMaterials[selectedSlot];
    };
  });

  // Gıda Tüketme (Can & Tokluk Yenileme)
  document.getElementById('rb-eat-btn').onclick = (e) => {
    e.stopPropagation();
    if (inv.food <= 0) {
      showToast('⚠️ Çantada yiyecek yok! Hayvan avlayarak et topla.');
      return;
    }
    inv.food--;
    hunger = Math.min(100, hunger + 35);
    hp = Math.min(maxHp, hp + 30);
    sound.playCoin();
    showToast('🥩 Et Yendi! (+30 Can, +35 Tokluk)');
    updateHud();
  };

  // Crafting Table Modal İşlemleri
  const craftModal = document.getElementById('rb-craft-modal');
  document.getElementById('rb-open-craft').onclick = (e) => { e.stopPropagation(); craftModal.style.display = 'block'; };
  document.getElementById('rb-close-craft').onclick = () => { craftModal.style.display = 'none'; };

  craftModal.querySelectorAll('[data-craft]').forEach(btn => {
    btn.onclick = () => {
      const recipe = btn.dataset.craft;
      if (recipe === 'brick') {
        if (inv.stone >= 2 && inv.dirt >= 1) {
          inv.stone -= 2; inv.dirt -= 1; inv.brick += 4;
          sound.playWin(); showToast('🧱 4x Tuğla Bloğu Üretildi!');
        } else showToast('⚠️ 2 Taş + 1 Çimen gerekli!');
      } else if (recipe === 'plank') {
        if (inv.wood >= 1) {
          inv.wood -= 1; inv.plank += 4;
          sound.playWin(); showToast('🪵 4x Kalas Üretildi!');
        } else showToast('⚠️ 1 Odun gerekli!');
      } else if (recipe === 'pickaxe') {
        if (inv.wood >= 2 && inv.stone >= 3) {
          inv.wood -= 2; inv.stone -= 3;
          hasPickaxe = true; powerLevel++;
          sound.playWin(); showToast('⛏️ Çelik Kazma Üretildi! (+1 Güç Seviyesi)');
        } else showToast('⚠️ 2 Odun + 3 Taş gerekli!');
      } else if (recipe === 'sword') {
        if (inv.wood >= 2 && inv.brick >= 3) {
          inv.wood -= 2; inv.brick -= 3;
          swordDamage += 25; powerLevel += 2;
          sound.playWin(); showToast('🗡️ Elmas Kılıç Üretildi! (+25 Hasar, +2 Güç)');
        } else showToast('⚠️ 2 Odun + 3 Tuğla gerekli!');
      } else if (recipe === 'torchChest') {
        if (inv.wood >= 2 && inv.stone >= 1) {
          inv.wood -= 2; inv.stone -= 1; inv.torch += 4; inv.chest += 1;
          sound.playWin(); showToast('🔥 4x Meşale ve 🧰 1x Sandık Üretildi!');
        } else showToast('⚠️ 2 Odun + 1 Taş gerekli!');
      }
      updateHud();
    };
  });

  // Envanter Sandığı (Chest) Modal İşlemleri
  const chestModal = document.getElementById('rb-chest-modal');
  function renderChestModal() {
    const box = document.getElementById('rb-chest-items');
    const keysList = ['brick', 'plank', 'wood', 'stone', 'food'];
    const names = { brick: '🧱 Tuğla', plank: '🪵 Kalas', wood: '🌲 Odun', stone: '🪨 Taş', food: '🥩 Et/Gıda' };
    box.innerHTML = keysList.map(k => `
      <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px;">
        <span>${names[k]} — Çanta: <strong>${inv[k]}</strong> | Sandık: <strong style="color:#38bdf8;">${chestStorage[k] || 0}</strong></span>
        <div style="display:flex; gap:6px;">
          <button data-store="${k}" style="padding:4px 9px; border-radius:6px; background:#f59e0b; color:#000; border:none; font-weight:bold; cursor:pointer;">Sandığa Koy</button>
          <button data-take="${k}" style="padding:4px 9px; border-radius:6px; background:#22c55e; color:#000; border:none; font-weight:bold; cursor:pointer;">Al</button>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-store]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.store;
        if (inv[k] > 0) {
          inv[k]--; chestStorage[k] = (chestStorage[k] || 0) + 1;
          localStorage.setItem('animeverse_rblocks_chest', JSON.stringify(chestStorage));
          updateHud(); renderChestModal();
        }
      };
    });
    box.querySelectorAll('[data-take]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.take;
        if ((chestStorage[k] || 0) > 0) {
          chestStorage[k]--; inv[k]++;
          localStorage.setItem('animeverse_rblocks_chest', JSON.stringify(chestStorage));
          updateHud(); renderChestModal();
        }
      };
    });
  }

  document.getElementById('rb-open-chest').onclick = (e) => { e.stopPropagation(); renderChestModal(); chestModal.style.display = 'block'; };
  document.getElementById('rb-close-chest').onclick = () => { chestModal.style.display = 'none'; };

  // =========================================================================
  // DOST HAYVANLAR (İnek, Koyun, Tavuk -> Gıda Kaynağı)
  // =========================================================================
  const animals = [];
  function spawnAnimal() {
    const aGroup = new THREE.Group();
    const types = [
      { name: 'İnek', color: 0x78350f, spot: 0xffffff, scale: 1.0 },
      { name: 'Koyun', color: 0xf8fafc, spot: 0xcbd5e1, scale: 0.85 },
      { name: 'Tavuk', color: 0xfef08a, spot: 0xef4444, scale: 0.55 }
    ];
    const t = types[Math.floor(Math.random() * types.length)];
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7 * t.scale, 0.55 * t.scale, 1.0 * t.scale), new THREE.MeshStandardMaterial({ color: t.color }));
    body.position.y = 0.55 * t.scale;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45 * t.scale, 0.45 * t.scale, 0.45 * t.scale), new THREE.MeshStandardMaterial({ color: t.spot }));
    head.position.set(0, 0.85 * t.scale, 0.55 * t.scale);
    aGroup.add(body, head);

    aGroup.position.set((Math.random() - 0.5) * (gridRadius * 1.5), 0.5, (Math.random() - 0.5) * (gridRadius * 1.5));
    aGroup.userData = { hp: 20, dirX: (Math.random() - 0.5) * 0.02, dirZ: (Math.random() - 0.5) * 0.02, turnTimer: 80 };
    scene.add(aGroup);
    animals.push(aGroup);
  }

  for (let a = 0; a < (isPS4 ? 5 : 10); a++) spawnAnimal();

  // =========================================================================
  // GECE CANAVARLARI (Yavaş Hareket + Yalnızca Menzile Girince Saldırı)
  // =========================================================================
  const zombies = [];
  function spawnNightMonster() {
    const zGroup = new THREE.Group();
    const isSkeleton = Math.random() > 0.5;
    const bodyColor = isSkeleton ? 0xe2e8f0 : 0x15803d;
    const headColor = isSkeleton ? 0xf8fafc : 0x4d7c0f;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.0, 0.38), new THREE.MeshStandardMaterial({ color: bodyColor }));
    torso.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshStandardMaterial({ color: headColor }));
    head.position.y = 1.7;

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    eyeL.position.set(-0.14, 1.72, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.set(0.14, 1.72, 0.28);

    zGroup.add(torso, head, eyeL, eyeR);

    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.min(gridRadius - 2, 16 + Math.random() * 8);
    zGroup.position.set(camera.position.x + Math.cos(angle) * spawnDist, 0.5, camera.position.z + Math.sin(angle) * spawnDist);
    zGroup.position.x = THREE.MathUtils.clamp(zGroup.position.x, -gridRadius + 2, gridRadius - 2);
    zGroup.position.z = THREE.MathUtils.clamp(zGroup.position.z, -gridRadius + 2, gridRadius - 2);

    zGroup.userData = {
      hp: 40 * diff.speedMult,
      // Daha yavaş ve dengeli hareket hızı (0.022)
      speed: 0.022 * diff.speedMult,
      aggroRange: 10.5, // Sadece 10.5 blok yakına girince takip eder
      attackRange: 1.65, // Sadece 1.65 blok yakına gelince vurur
      atkTimer: 45,
      wanderX: (Math.random() - 0.5) * 0.015,
      wanderZ: (Math.random() - 0.5) * 0.015
    };
    scene.add(zGroup);
    zombies.push(zGroup);
  }

  // Kazma / Avlanma / Savaş ve Blok Koyma
  const raycaster = new THREE.Raycaster();

  function mineOrAttack() {
    if (isGameOver) return;
    handItem.position.z = -1.15;
    setTimeout(() => { handItem.position.z = -0.8; }, 90);

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    // 1. Canavar Saldırısı
    const zHits = raycaster.intersectObjects(zombies, true);
    if (zHits.length > 0 && zHits[0].distance <= 5.5) {
      let targetZ = zHits[0].object;
      while (targetZ.parent && !zombies.includes(targetZ)) targetZ = targetZ.parent;
      if (zombies.includes(targetZ)) {
        sound.playHit(4);
        targetZ.userData.hp -= swordDamage;
        const push = new THREE.Vector3().subVectors(targetZ.position, camera.position).setY(0).normalize();
        targetZ.position.add(push.multiplyScalar(1.1));

        if (targetZ.userData.hp <= 0) {
          sound.playExplosion();
          scene.remove(targetZ);
          zombies.splice(zombies.indexOf(targetZ), 1);
          score += 60 * diff.rewardMult;
          powerLevel++;
          inv.brick += 2;
          showToast('🧟 Yaratık Yenildi! (+60 Skor, +1 Güç, +2 Tuğla)');
          updateHud();
        }
        return;
      }
    }

    // 2. Hayvan Avlama (Gıda Elde Etme)
    const aHits = raycaster.intersectObjects(animals, true);
    if (aHits.length > 0 && aHits[0].distance <= 5.5) {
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
          showToast('🥩 Av Başarılı! (+2 Et/Gıda Çantaya Eklendi)');
          updateHud();
          setTimeout(() => { if (!isGameOver) spawnAnimal(); }, 8000);
        }
        return;
      }
    }

    // 3. Blok Etkileşimi veya Kazma
    const bHits = raycaster.intersectObjects(worldBlocks, false);
    if (bHits.length > 0 && bHits[0].distance <= 6.2) {
      const hitMesh = bHits[0].object;
      if (hitMesh.userData.interact === 'craft') { craftModal.style.display = 'block'; return; }
      if (hitMesh.userData.interact === 'chest') { renderChestModal(); chestModal.style.display = 'block'; return; }

      const bType = hitMesh.userData.typeId;
      if (removeVoxelBlock(hitMesh)) {
        sound.playHit(2);
        const yieldCount = hasPickaxe ? 2 : 1;
        inv[bType] = (inv[bType] || 0) + yieldCount;
        score += 10 * diff.rewardMult;
        updateHud();
      }
    }
  }

  function placeSelectedBlock() {
    if (isGameOver) return;
    if ((inv[selectedSlot] || 0) <= 0) {
      showToast('⚠️ Çantada bu bloktan kalmadı! Crafting veya kazı yap.');
      return;
    }

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const bHits = raycaster.intersectObjects(worldBlocks, false);
    if (bHits.length > 0 && bHits[0].distance <= 6.5) {
      const hit = bHits[0];
      const normal = hit.face.normal;
      const nx = Math.round(hit.object.position.x + normal.x);
      const ny = Math.round(hit.object.position.y + normal.y);
      const nz = Math.round(hit.object.position.z + normal.z);

      if (Math.abs(nx - camera.position.x) < 0.7 && Math.abs(nz - camera.position.z) < 0.7 && ny <= Math.ceil(camera.position.y)) return;

      if (ny >= 1 && ny <= 14 && addVoxelBlock(nx, ny, nz, selectedSlot, false)) {
        inv[selectedSlot]--;
        sound.playCoin();
        score += 15 * diff.rewardMult;
        updateHud();
      }
    }
  }

  // Multi-Touch Kontroller
  const joyZone = document.getElementById('rb-joy-zone');
  const joyKnob = document.getElementById('rb-joy-knob');
  let joyTouchId = null, aimTouchId = null;
  let joyOriginX = 0, joyOriginY = 0, lastAimX = 0, lastAimY = 0;
  const moveVec = { x: 0, z: 0 };
  const keys = {};

  function updateJoy(cx, cy) {
    const rawDx = cx - joyOriginX;
    const rawDy = cy - joyOriginY;
    const dist = Math.min(Math.hypot(rawDx, rawDy), 42);
    const angle = Math.atan2(rawDy, rawDx);
    joyKnob.style.transform = `translate3d(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px, 0)`;
    if (Math.hypot(rawDx, rawDy) < 4) { moveVec.x = 0; moveVec.z = 0; }
    else { moveVec.x = Math.cos(angle) * (dist / 42); moveVec.z = Math.sin(angle) * (dist / 42); }
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      joyTouchId = e.changedTouches[0].identifier;
      joyOriginX = e.changedTouches[0].clientX;
      joyOriginY = e.changedTouches[0].clientY;
    }
  }, { passive: false });

  renderer.domElement.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== joyTouchId && aimTouchId === null) {
        aimTouchId = t.identifier;
        lastAimX = t.clientX;
        lastAimY = t.clientY;
      }
    }
  }, { passive: false });

  const onTouchMove = (e) => {
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
      else if (t.identifier === aimTouchId) {
        const dx = t.clientX - lastAimX;
        const dy = t.clientY - lastAimY;
        lastAimX = t.clientX;
        lastAimY = t.clientY;
        camera.rotation.y -= dx * 0.0055;
        camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - dy * 0.0055, -1.2, 1.2);
      }
    }
  };

  const onTouchEnd = (e) => {
    let hasJoy = false, hasAim = false;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId) hasJoy = true;
      if (e.touches[i].identifier === aimTouchId) hasAim = true;
    }
    if (!hasJoy && joyTouchId !== null) { joyTouchId = null; moveVec.x = 0; moveVec.z = 0; joyKnob.style.transform = 'translate3d(0,0,0)'; }
    if (!hasAim) aimTouchId = null;
  };

  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('touchend', onTouchEnd);
  document.addEventListener('touchcancel', onTouchEnd);

  let isMouseDragging = false, prevMouseX = 0, prevMouseY = 0;
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (e.button === 2) { placeSelectedBlock(); return; }
    isMouseDragging = true; prevMouseX = e.clientX; prevMouseY = e.clientY;
  });
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mousemove', (e) => {
    if (!isMouseDragging) return;
    camera.rotation.y -= (e.clientX - prevMouseX) * 0.0045;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - (e.clientY - prevMouseY) * 0.0045, -1.2, 1.2);
    prevMouseX = e.clientX; prevMouseY = e.clientY;
  });
  window.addEventListener('mouseup', () => { isMouseDragging = false; });

  let velY = 0, onGround = true;
  const triggerJump = () => { if (onGround) { velY = 0.22; onGround = false; sound.playJump(); } };

  const onKeyDown = (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') triggerJump();
    if (e.code === 'KeyF') mineOrAttack();
    if (e.code === 'KeyG' || e.code === 'KeyE') placeSelectedBlock();
  };
  const onKeyUp = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  document.getElementById('rb-btn-jump').addEventListener('touchstart', (e) => { e.preventDefault(); triggerJump(); }, { passive: false });
  document.getElementById('rb-btn-jump').addEventListener('mousedown', triggerJump);
  document.getElementById('rb-btn-mine').addEventListener('touchstart', (e) => { e.preventDefault(); mineOrAttack(); }, { passive: false });
  document.getElementById('rb-btn-mine').addEventListener('mousedown', mineOrAttack);
  document.getElementById('rb-btn-place').addEventListener('touchstart', (e) => { e.preventDefault(); placeSelectedBlock(); }, { passive: false });
  document.getElementById('rb-btn-place').addEventListener('mousedown', placeSelectedBlock);

  const zombieSpawner = setInterval(() => {
    if (!isGameOver && isNight && zombies.length < (isPS4 ? 5 : 10)) spawnNightMonster();
  }, 4500);

  let lastFrameTime = performance.now();
  let animId;

  function updateDayNightCycle(dt) {
    cycleElapsed = (cycleElapsed + dt) % FULL_CYCLE;
    const timeBox = document.getElementById('rb-time-box');

    if (cycleElapsed < DAY_DURATION) {
      if (isNight) {
        isNight = false;
        showToast('☀️ GÜNEŞ DOĞDU! Gece yaratıkları dağılıyor...');
        zombies.forEach(z => scene.remove(z));
        zombies.length = 0;
      }
      const rem = Math.ceil(DAY_DURATION - cycleElapsed);
      if (timeBox) {
        timeBox.textContent = `☀️ GÜNDÜZ — ${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        timeBox.style.borderColor = '#facc15';
        timeBox.style.color = '#fef08a';
      }
      scene.background.setHex(0x60a5fa);
      scene.fog.color.setHex(0x60a5fa);
      sunLight.intensity = 1.4;
      hemiLight.intensity = 1.0;
      sunMesh.position.y = 42;
      moonMesh.position.y = -35;
    } else {
      if (!isNight) {
        isNight = true;
        sound.playExplosion();
        showToast('🌙 GECE OLDU (2 DK)! Yaratıklar yaklaşırsa saldırır!');
        spawnNightMonster();
      }
      const rem = Math.ceil(FULL_CYCLE - cycleElapsed);
      if (timeBox) {
        timeBox.textContent = `🌙 GECE — ${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        timeBox.style.borderColor = '#ef4444';
        timeBox.style.color = '#fca5a5';
      }
      scene.background.setHex(0x090d16);
      scene.fog.color.setHex(0x090d16);
      sunLight.intensity = 0.25;
      hemiLight.intensity = 0.35;
      sunMesh.position.y = -35;
      moonMesh.position.y = 38;
    }
  }

  updateHud();

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);

    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    updateDayNightCycle(dt);
    if (invulnTimer > 0) invulnTimer--;

    // Yavaş Açlık Azalması
    if (hunger > 0) hunger = Math.max(0, hunger - dt * 0.22);

    // Oyuncu Hareketi
    let inputX = moveVec.x;
    let inputZ = moveVec.z;
    if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
    if (keys['KeyW'] || keys['ArrowUp']) inputZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) inputZ += 1;

    const len = Math.hypot(inputX, inputZ);
    if (len > 0.05) {
      const nx = inputX / Math.max(1, len);
      const nz = inputZ / Math.max(1, len);
      const yaw = camera.rotation.y;
      const moveWorldX = (nx * Math.cos(yaw) + nz * Math.sin(yaw)) * 0.13;
      const moveWorldZ = (-nx * Math.sin(yaw) + nz * Math.cos(yaw)) * 0.13;

      const nextX = THREE.MathUtils.clamp(camera.position.x + moveWorldX, -gridRadius + 1, gridRadius - 1);
      const nextZ = THREE.MathUtils.clamp(camera.position.z + moveWorldZ, -gridRadius + 1, gridRadius - 1);

      const footBlock = blockMap.get(keyOf(nextX, Math.floor(camera.position.y - 1.2), nextZ));
      if (!footBlock) {
        camera.position.x = nextX;
        camera.position.z = nextZ;
      }
    }

    camera.position.y += velY;
    const groundBlock = blockMap.get(keyOf(camera.position.x, Math.floor(camera.position.y - 1.75), camera.position.z));
    const floorHeight = groundBlock ? groundBlock.position.y + 2.2 : 2.2;

    if (camera.position.y > floorHeight) { velY -= 0.012; onGround = false; }
    else { camera.position.y = floorHeight; velY = 0; onGround = true; }

    // Dost Hayvanların Gezinmesi
    animals.forEach(a => {
      a.userData.turnTimer--;
      if (a.userData.turnTimer <= 0) {
        a.userData.turnTimer = 90 + Math.random() * 80;
        a.userData.dirX = (Math.random() - 0.5) * 0.025;
        a.userData.dirZ = (Math.random() - 0.5) * 0.025;
      }
      a.position.x = THREE.MathUtils.clamp(a.position.x + a.userData.dirX, -gridRadius + 2, gridRadius - 2);
      a.position.z = THREE.MathUtils.clamp(a.position.z + a.userData.dirZ, -gridRadius + 2, gridRadius - 2);
      a.rotation.y = Math.atan2(a.userData.dirX, a.userData.dirZ);
    });

    // Gece Canavarları: Yavaş Hareket + Yalnızca Menzile Girince Takip & Saldırı
    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i];
      const toPlayer = new THREE.Vector3().subVectors(camera.position, z.position).setY(0);
      const dist = toPlayer.length();

      if (dist <= z.userData.aggroRange) {
        // Menzile girdi: Yavaşça oyuncuya yaklaşır
        if (dist > z.userData.attackRange) {
          toPlayer.normalize();
          const nextZx = z.position.x + toPlayer.x * z.userData.speed;
          const nextZz = z.position.z + toPlayer.z * z.userData.speed;
          const wallInWay = blockMap.get(keyOf(nextZx, 1, nextZz));
          if (!wallInWay) {
            z.position.x = nextZx;
            z.position.z = nextZz;
          }
          z.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
        } else if (z.userData.atkTimer <= 0 && invulnTimer <= 0) {
          // Yakın dövüş menziline ulaştı: Saldır!
          z.userData.atkTimer = 85;
          sound.playExplosion();
          if (hasShield) {
            hasShield = false;
            showToast('🛡️ Enerji Kalkanı Darbeyi Engelledi!');
          } else {
            hp -= 18;
            invulnTimer = 45;
            if (hp <= 0) {
              hp = 0;
              updateHud();
              finishRblocksGame();
              return;
            }
          }
        }
      } else {
        // Menzil dışında: Sakin devriye yürüyüşü
        z.position.x = THREE.MathUtils.clamp(z.position.x + z.userData.wanderX, -gridRadius + 2, gridRadius - 2);
        z.position.z = THREE.MathUtils.clamp(z.position.z + z.userData.wanderZ, -gridRadius + 2, gridRadius - 2);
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
    let earnedGold = Math.floor(score / 3);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #22c55e; padding:26px 40px; border-radius:16px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:30; pointer-events:auto;';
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
    cancelAnimationFrame(animId);
    document.removeEventListener('touchmove', onTouchMove);
    document.removeEventListener('touchend', onTouchEnd);
    document.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.dispose();
  };
}
