import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { isPS4 } from '../utils/ps4Compat.js';

const BLOCK_TYPES = [
  { id: 'wood',  name: '🪵 Odun',   color: 0x78350f, topColor: 0x92400e },
  { id: 'stone', name: '🪨 Taş',    color: 0x64748b, topColor: 0x94a3b8 },
  { id: 'dirt',  name: '🟫 Toprak', color: 0x5c3a21, topColor: 0x15803d },
  { id: 'torch', name: '🔥 Meşale', color: 0xf59e0b, topColor: 0xfef08a, isLight: true }
];

export function startRblocksCraft(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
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

  // HUD: Gece/Gündüz Zamanlayıcı, 3 Can, Hotbar ve Multi-Touch Kontroller
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:12px 16px; z-index:10; font-family:Segoe UI, sans-serif; touch-action:none;';
  overlay.innerHTML = `
    <!-- ÜST BAR: Zaman Döngüsü (3dk Gündüz / 2dk Gece) & Can / Skor -->
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
      <div style="background:rgba(10,12,20,0.82); border:1px solid #22c55e; border-radius:10px; padding:6px 12px; font-size:0.88rem; font-weight:bold;">
        <span id="rb-lives">❤️❤️❤️</span> | <span id="rb-score" style="color:#ffd700;">Skor: 0</span> | <span id="rb-weapon" style="color:#00f3ff;">🗡️ Taş Kılıç</span>
      </div>

      <div id="rb-time-box" style="background:rgba(15,23,42,0.88); border:2px solid #facc15; border-radius:20px; padding:6px 16px; font-size:0.9rem; font-weight:900; color:#fef08a; text-shadow:1px 1px 3px #000;">
        ☀️ GÜNDÜZ — 03:00
      </div>

      <div style="pointer-events:auto;">
        <button id="rb-craft-btn" style="padding:7px 12px; border-radius:10px; background:linear-gradient(135deg, #d97706, #92400e); border:2px solid #ffd700; color:#fff; font-weight:bold; cursor:pointer; font-size:0.82rem;">⚒️ Craft (2 Odun + 2 Taş = Elmas Kılıç)</button>
      </div>
    </div>

    <!-- ORTA NİŞANGAH & UYARI -->
    <div style="align-self:center; text-align:center;">
      <div id="rb-toast" style="background:rgba(0,0,0,0.75); color:#ffd700; padding:4px 12px; border-radius:14px; font-size:0.82rem; font-weight:bold; margin-bottom:6px; opacity:0; transition:opacity 0.25s;"></div>
      <div style="font-size:30px; color:#ffffff; text-shadow:0 0 8px #000;">+</div>
    </div>

    <!-- ALT PANEL: Sol Joystick, Orta Blok Envanteri (Hotbar), Sağ Aksiyon Butonları -->
    <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:8px;">
      <div id="rb-joy-zone" style="pointer-events:auto; width:115px; height:115px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid #22c55e; backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none; flex-shrink:0;">
        <div id="rb-joy-knob" style="width:46px; height:46px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none; will-change:transform;"></div>
      </div>

      <!-- Blok Seçim Çubuğu (Hotbar) -->
      <div id="rb-hotbar" style="pointer-events:auto; display:flex; gap:6px; background:rgba(10,12,20,0.85); padding:6px; border-radius:12px; border:1px solid rgba(255,255,255,0.25); flex-wrap:wrap; justify-content:center;">
        <button data-slot="wood"  class="rb-slot" style="padding:7px 10px; border-radius:8px; border:2px solid #ffd700; background:#451a03; color:#fff; font-weight:bold; font-size:0.78rem; cursor:pointer;">🪵 <span id="inv-wood">6</span></button>
        <button data-slot="stone" class="rb-slot" style="padding:7px 10px; border-radius:8px; border:1px solid #64748b; background:#1e293b; color:#fff; font-weight:bold; font-size:0.78rem; cursor:pointer;">🪨 <span id="inv-stone">6</span></button>
        <button data-slot="dirt"  class="rb-slot" style="padding:7px 10px; border-radius:8px; border:1px solid #64748b; background:#14532d; color:#fff; font-weight:bold; font-size:0.78rem; cursor:pointer;">🟫 <span id="inv-dirt">8</span></button>
        <button data-slot="torch" class="rb-slot" style="padding:7px 10px; border-radius:8px; border:1px solid #64748b; background:#78350f; color:#fef08a; font-weight:bold; font-size:0.78rem; cursor:pointer;">🔥 <span id="inv-torch">3</span></button>
      </div>

      <!-- Sağ El Aksiyon Butonları: Zıpla, Kaz/Vur, Blok Koy -->
      <div style="pointer-events:auto; display:flex; flex-direction:column; gap:8px; align-items:flex-end; flex-shrink:0;">
        <button id="rb-btn-jump" style="width:66px; height:48px; border-radius:14px; background:rgba(59,130,246,0.82); border:2px solid #93c5fd; color:#fff; font-weight:bold; font-size:0.85rem; touch-action:none;">▲ ZIPLA</button>
        <div style="display:flex; gap:8px;">
          <button id="rb-btn-mine" style="width:74px; height:68px; border-radius:18px; background:radial-gradient(circle, #ef4444, #991b1b); border:2px solid #ffd700; color:#fff; font-weight:bold; font-size:0.85rem; touch-action:none;">⛏️ KAZ/VUR</button>
          <button id="rb-btn-place" style="width:74px; height:68px; border-radius:18px; background:radial-gradient(circle, #22c55e, #15803d); border:2px solid #bbf7d0; color:#fff; font-weight:bold; font-size:0.85rem; touch-action:none;">🧱 KOY</button>
        </div>
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  // Three.js Sahne Kurulumu
  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x60a5fa);
  scene.fog = new THREE.FogExp2(0x60a5fa, 0.018);

  const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 120);
  camera.position.set(0, 2.7, 6);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'none';
  mount.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3f6212, 1.0);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
  sunLight.position.set(20, 35, 15);
  scene.add(sunLight);

  // Güneş ve Ay Küreleri
  const sunMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  sunMesh.position.set(25, 38, -45);
  const moonMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 3.2), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
  moonMesh.position.set(-25, -30, -45);
  scene.add(sunMesh, moonMesh);

  // Voksel Blok Sistemi (1x1x1 Küpler)
  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const edgesGeo = new THREE.EdgesGeometry(blockGeo);
  const edgesMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 });

  const worldBlocks = []; // Raycast ve çarpışma için blok mesh listesi
  const blockMap = new Map(); // "x,y,z" -> mesh

  function keyOf(x, y, z) { return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`; }

  function addVoxelBlock(x, y, z, typeId, isIndestructible = false) {
    const k = keyOf(x, y, z);
    if (blockMap.has(k)) return null;

    const bInfo = BLOCK_TYPES.find(b => b.id === typeId) || BLOCK_TYPES[2];
    const mat = new THREE.MeshStandardMaterial({
      color: bInfo.topColor,
      emissive: bInfo.isLight ? 0xff9e00 : 0x000000,
      emissiveIntensity: bInfo.isLight ? 0.8 : 0,
      roughness: 0.85
    });

    const mesh = new THREE.Mesh(blockGeo, mat);
    mesh.position.set(Math.round(x), Math.round(y), Math.round(z));
    mesh.add(new THREE.LineSegments(edgesGeo, edgesMat));
    mesh.userData = { typeId, isIndestructible };

    if (bInfo.isLight) {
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

  // Başlangıç Voksel Arazisi, Ağaçlar ve Taş Kayalıklar İnşası
  const gridRadius = isPS4 ? 12 : 16;
  for (let x = -gridRadius; x <= gridRadius; x++) {
    for (let z = -gridRadius; z <= gridRadius; z++) {
      addVoxelBlock(x, 0, z, 'dirt', true); // Ana zemin katmanı
      // Doğal tepeler
      if (Math.abs(x) > 5 && Math.abs(z) > 5 && (Math.sin(x * 0.4) + Math.cos(z * 0.4)) > 1.1) {
        addVoxelBlock(x, 1, z, 'stone', false);
      }
    }
  }

  // Voksel Ağaçlar (Odun Kütüğü + Yaprak Tacı)
  const treeCoords = [[-5, -5], [6, -4], [-7, 5], [7, 6], [0, -9], [-9, 0], [9, -2]];
  treeCoords.forEach(([tx, tz]) => {
    addVoxelBlock(tx, 1, tz, 'wood', false);
    addVoxelBlock(tx, 2, tz, 'wood', false);
    addVoxelBlock(tx, 3, tz, 'wood', false);
    for (let lx = -1; lx <= 1; lx++) {
      for (let lz = -1; lz <= 1; lz++) {
        addVoxelBlock(tx + lx, 4, tz + lz, 'dirt', false);
      }
    }
  });

  // 1. Şahıs Sağ El: Kazma / Kılıç / Seçili Blok Görünümü
  const handItem = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x92400e })
  );
  handItem.position.set(0.55, -0.38, -0.8);
  camera.add(handItem);
  scene.add(camera);

  // Envanter, Can, Silah ve Zaman Döngüsü Durumu
  const inv = { wood: 6, stone: 6, dirt: 8, torch: 3 };
  let selectedSlot = 'wood';
  let lives = 3;
  let score = 0;
  let swordDamage = hasOverdrive ? 35 : 15;
  let invulnTimer = 0;
  let isGameOver = false;

  // ZAMAN DÖNGÜSÜ: Gündüz = 180 sn (3 dk), Gece = 120 sn (2 dk) -> Toplam 300 sn döngü
  const DAY_DURATION = 180;
  const NIGHT_DURATION = 120;
  const FULL_CYCLE = DAY_DURATION + NIGHT_DURATION;
  let cycleElapsed = 0; // Saniye cinsinden geçen süre
  let isNight = false;

  function showToast(msg) {
    const t = document.getElementById('rb-toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    setTimeout(() => { if (t) t.style.opacity = '0'; }, 2400);
  }

  function updateHud() {
    document.getElementById('lives') && (document.getElementById('rb-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + (hasShield ? '🛡️' : ''));
    document.getElementById('rb-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + (hasShield ? '🛡️' : '');
    document.getElementById('rb-score').textContent = `Skor: ${score}`;
    document.getElementById('inv-wood').textContent = inv.wood;
    document.getElementById('inv-stone').textContent = inv.stone;
    document.getElementById('inv-dirt').textContent = inv.dirt;
    document.getElementById('inv-torch').textContent = inv.torch;
  }

  // Hotbar Seçimi
  document.querySelectorAll('.rb-slot').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      selectedSlot = btn.dataset.slot;
      document.querySelectorAll('.rb-slot').forEach(b => b.style.border = '1px solid #64748b');
      btn.style.border = '2px solid #ffd700';
      const bInfo = BLOCK_TYPES.find(b => b.id === selectedSlot);
      if (bInfo) handItem.material.color.setHex(bInfo.topColor);
    };
  });

  // Craft Butonu: Elmas Kılıç Üretimi
  document.getElementById('rb-craft-btn').onclick = (e) => {
    e.stopPropagation();
    if (inv.wood >= 2 && inv.stone >= 2) {
      inv.wood -= 2;
      inv.stone -= 2;
      swordDamage += 20;
      sound.playWin();
      document.getElementById('rb-weapon').textContent = '💎 Elmas Kılıç (+Hasar)';
      showToast('💎 Elmas Kılıç Üretildi! Gece yaratıklarına çok daha güçlü vurursun!');
      updateHud();
    } else {
      showToast('⚠️ Yetersiz malzeme! (2 Odun ve 2 Taş kazmalısın)');
    }
  };

  // Gece Yaratıkları (Zombiler & İskeletler)
  const zombies = [];
  function spawnNightMonster() {
    const zGroup = new THREE.Group();
    const isCreeper = Math.random() > 0.65;
    const bodyColor = isCreeper ? 0x16a34a : 0x15803d;
    const headColor = isCreeper ? 0x22c55e : 0x4d7c0f;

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
    const spawnDist = gridRadius - 1;
    zGroup.position.set(Math.cos(angle) * spawnDist, 0.5, Math.sin(angle) * spawnDist);
    zGroup.userData = {
      hp: (isCreeper ? 30 : 45) * diff.speedMult,
      speed: (isCreeper ? 0.048 : 0.036) * diff.speedMult,
      atkTimer: 0
    };
    scene.add(zGroup);
    zombies.push(zGroup);
  }

  // Blok Kazma / Yaratığa Vurma & Blok Yerleştirme (Raycast)
  const raycaster = new THREE.Raycaster();

  function mineOrAttack() {
    if (isGameOver) return;
    handItem.position.z = -1.15;
    setTimeout(() => { handItem.position.z = -0.8; }, 90);

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    // 1. Önce menzilde yaratık var mı kontrol et (5.5 birim menzil)
    const zHits = raycaster.intersectObjects(zombies, true);
    if (zHits.length > 0 && zHits[0].distance <= 5.5) {
      let targetZ = zHits[0].object;
      while (targetZ.parent && !zombies.includes(targetZ)) targetZ = targetZ.parent;
      if (zombies.includes(targetZ)) {
        sound.playHit(4);
        targetZ.userData.hp -= swordDamage;
        // Geri itme (Knockback)
        const push = new THREE.Vector3().subVectors(targetZ.position, camera.position).setY(0).normalize();
        targetZ.position.add(push.multiplyScalar(0.9));

        if (targetZ.userData.hp <= 0) {
          sound.playExplosion();
          scene.remove(targetZ);
          zombies.splice(zombies.indexOf(targetZ), 1);
          score += 50 * diff.rewardMult;
          inv.wood += 1;
          showToast('🧟 Yaratık Yenildi! (+50 Skor, +1 Odun)');
          updateHud();
        }
        return;
      }
    }

    // 2. Yaratık yoksa bakılan bloğu kaz ve envantere ekle (6 birim menzil)
    const bHits = raycaster.intersectObjects(worldBlocks, false);
    if (bHits.length > 0 && bHits[0].distance <= 6.0) {
      const hitMesh = bHits[0].object;
      const bType = hitMesh.userData.typeId;
      if (removeVoxelBlock(hitMesh)) {
        sound.playHit(2);
        inv[bType] = (inv[bType] || 0) + 1;
        score += 10 * diff.rewardMult;
        updateHud();
      }
    }
  }

  function placeSelectedBlock() {
    if (isGameOver) return;
    if ((inv[selectedSlot] || 0) <= 0) {
      showToast('⚠️ Envanterde bu bloktan kalmadı! Önce kazmalısın.');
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

      // Oyuncunun kendi içine blok koymasını engelle
      if (Math.abs(nx - camera.position.x) < 0.7 && Math.abs(nz - camera.position.z) < 0.7 && ny <= Math.ceil(camera.position.y)) {
        return;
      }

      if (ny >= 1 && ny <= 12 && addVoxelBlock(nx, ny, nz, selectedSlot, false)) {
        inv[selectedSlot]--;
        sound.playCoin();
        score += 15 * diff.rewardMult;
        updateHud();
      }
    }
  }

  // Multi-Touch Joystick + Sağ Parmak Kamera Döndürme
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

  // PC Fare & Klavye Kontrolleri
  let isMouseDragging = false, prevMouseX = 0, prevMouseY = 0;
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (e.button === 2) { placeSelectedBlock(); return; }
    isMouseDragging = true;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mousemove', (e) => {
    if (!isMouseDragging) return;
    camera.rotation.y -= (e.clientX - prevMouseX) * 0.0045;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - (e.clientY - prevMouseY) * 0.0045, -1.2, 1.2);
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });
  window.addEventListener('mouseup', () => { isMouseDragging = false; });

  let velY = 0;
  let onGround = true;
  const triggerJump = () => {
    if (onGround) { velY = 0.22; onGround = false; sound.playJump(); }
  };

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

  // Gece Yaratık Doğurma Zamanlayıcısı (Sadece Gece 2 Dakikalık Evrede Çalışır!)
  const zombieSpawner = setInterval(() => {
    if (!isGameOver && isNight && zombies.length < (isPS4 ? 6 : 12)) {
      spawnNightMonster();
    }
  }, 3200);

  // Gerçek Zamanlı Saat Sayacı (3 Dk Gündüz -> 2 Dk Gece Döngüsü)
  let lastFrameTime = performance.now();
  let animId;

  function updateDayNightCycle(dt) {
    cycleElapsed = (cycleElapsed + dt) % FULL_CYCLE;
    const timeBox = document.getElementById('rb-time-box');

    if (cycleElapsed < DAY_DURATION) {
      // GÜNDÜZ (0..180 sn)
      if (isNight) {
        isNight = false;
        showToast('☀️ GÜNEŞ DOĞDU! Gece yaratıkları geri çekiliyor...');
        zombies.forEach(z => scene.remove(z));
        zombies.length = 0;
      }
      const rem = Math.ceil(DAY_DURATION - cycleElapsed);
      const mins = String(Math.floor(rem / 60)).padStart(2, '0');
      const secs = String(rem % 60).padStart(2, '0');
      if (timeBox) {
        timeBox.textContent = `☀️ GÜNDÜZ — ${mins}:${secs}`;
        timeBox.style.borderColor = '#facc15';
        timeBox.style.color = '#fef08a';
      }
      scene.background.setHex(0x60a5fa);
      scene.fog.color.setHex(0x60a5fa);
      sunLight.intensity = 1.4;
      hemiLight.intensity = 1.0;
      sunMesh.position.y = 38;
      moonMesh.position.y = -30;
    } else {
      // GECE (180..300 sn -> 2 Dakika)
      if (!isNight) {
        isNight = true;
        sound.playExplosion();
        showToast('🌙 GECE BAŞLADI (2 DK)! Zombiler saldırıyor, sığınağına geç veya savaş!');
        spawnNightMonster();
        spawnNightMonster();
      }
      const rem = Math.ceil(FULL_CYCLE - cycleElapsed);
      const mins = String(Math.floor(rem / 60)).padStart(2, '0');
      const secs = String(rem % 60).padStart(2, '0');
      if (timeBox) {
        timeBox.textContent = `🌙 GECE (TEHLİKE!) — ${mins}:${secs}`;
        timeBox.style.borderColor = '#ef4444';
        timeBox.style.color = '#fca5a5';
      }
      scene.background.setHex(0x090d16);
      scene.fog.color.setHex(0x090d16);
      sunLight.intensity = 0.25;
      hemiLight.intensity = 0.35;
      sunMesh.position.y = -30;
      moonMesh.position.y = 36;
    }
  }

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);

    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    updateDayNightCycle(dt);

    if (invulnTimer > 0) invulnTimer--;

    // Oyuncu Hareketi (Bakış açısına göre ileri/geri/sağ/sol)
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

      // Önünde 1 blok yüksekliğinde duvar yoksa ilerle (varsa zıplayarak üstüne çıkabilir)
      const footBlock = blockMap.get(keyOf(nextX, Math.floor(camera.position.y - 1.2), nextZ));
      if (!footBlock) {
        camera.position.x = nextX;
        camera.position.z = nextZ;
      }
    }

    // Dikey Yerçekimi ve Blok Üstünde Durma
    camera.position.y += velY;
    const groundBlock = blockMap.get(keyOf(camera.position.x, Math.floor(camera.position.y - 1.75), camera.position.z));
    const floorHeight = groundBlock ? groundBlock.position.y + 2.2 : 2.2;

    if (camera.position.y > floorHeight) {
      velY -= 0.012;
      onGround = false;
    } else {
      camera.position.y = floorHeight;
      velY = 0;
      onGround = true;
    }

    // Gece Yaratıkları Hareketi ve Saldırısı
    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i];
      const toPlayer = new THREE.Vector3().subVectors(camera.position, z.position).setY(0);
      const dist = toPlayer.length();

      if (dist > 1.35) {
        toPlayer.normalize();
        const nextZx = z.position.x + toPlayer.x * z.userData.speed;
        const nextZz = z.position.z + toPlayer.z * z.userData.speed;
        // Oyuncunun inşa ettiği duvarlara çarparsa duvarı kemirir!
        const wallInWay = blockMap.get(keyOf(nextZx, 1, nextZz));
        if (wallInWay) {
          if (z.userData.atkTimer <= 0) {
            z.userData.atkTimer = 70;
            removeVoxelBlock(wallInWay);
            sound.playHit(1);
          }
        } else {
          z.position.x = nextZx;
          z.position.z = nextZz;
        }
        z.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      } else if (z.userData.atkTimer <= 0 && invulnTimer <= 0) {
        z.userData.atkTimer = 60;
        sound.playExplosion();
        if (hasShield) {
          hasShield = false;
          showToast('🛡️ Enerji Kalkanı Zombi Saldırısını Engelledi!');
          updateHud();
        } else {
          lives--;
          invulnTimer = 60;
          if (lives > 0) {
            showToast(`💔 Zombi Vurdu! Kalan Can: ${lives}`);
            updateHud();
          } else {
            updateHud();
            finishRblocksGame();
            return;
          }
        }
      }
      if (z.userData.atkTimer > 0) z.userData.atkTimer--;
    }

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
      Skor: ${score} | Kazanılan Altın: +${earnedGold} 🪙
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
