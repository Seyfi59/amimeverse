import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';

const POWERUP_TYPES = [
  { id: 'steel',       label: '⚙️ ÇELİK TOP',      color: 0x94a3b8 },
  { id: 'double',      label: '♊ ÇİFT TOP',       color: 0x00f3ff },
  { id: 'doubleSteel', label: '⚙️♊ ÇİFT ÇELİK',   color: 0xe2e8f0 },
  { id: 'fire',        label: '🔥 ATEŞ TOPU',      color: 0xff4500 },
  { id: 'bomb',        label: '💣 PATLAYAN TOP',   color: 0xfacc15 },
  { id: 'penta',       label: '🖐️ 5\'Lİ TOP',      color: 0xe879f9 }
];

export function startBlockBreaker(mountId, state, onGameEnd) {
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

  // HUD ve Seviye Göstergesi
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:14px 18px; z-index:10; touch-action:none;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.95rem; flex-wrap:wrap; gap:8px;">
      <span id="bb-level-badge" style="background:rgba(0,0,0,0.65); border:1px solid #ffd700; padding:4px 12px; border-radius:20px; color:#ffd700;">SEVİYE 1 / 250</span>
      <span id="bb-score">Skor: 0 | Blok: 0 | Top: 1</span>
      <span id="bb-boost-toast" style="color:#00f3ff; font-size:0.9rem;">🕹️ Joystick: Hareket • ⚔️ Savur</span>
    </div>
    <div style="display:flex; justify-content:space-between; align-items:flex-end; pointer-events:auto; padding-bottom:6px;">
      <div id="bb-joy-zone" style="width:115px; height:115px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid #00f3ff; backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none;">
        <div id="bb-joy-knob" style="width:46px; height:46px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none;"></div>
      </div>
      <button id="bb-swing" style="width:118px; height:82px; border-radius:22px; background:radial-gradient(circle, #ef4444, #991b1b); border:3px solid #ffd700; color:#fff; font-weight:bold; font-size:1.05rem; box-shadow:0 0 18px rgba(239,68,68,0.65); touch-action:none;">⚔️ SAVUR</button>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.02);

  const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
  camera.position.set(0, 13.0, 14.2);
  camera.lookAt(0, 0, -1.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'none';
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.45);
  dirLight.position.set(6, 16, 10);
  scene.add(dirLight);

  const grid = new THREE.GridHelper(22, 22, era.accent, era.secondary);
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: era.accent, emissive: era.accent, emissiveIntensity: 0.4 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 21), wallMat);
  leftWall.position.set(-8.2, 0.6, -1.2);
  const rightWall = leftWall.clone();
  rightWall.position.set(8.2, 0.6, -1.2);
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.2, 0.4), wallMat);
  topWall.position.set(0, 0.6, -11.6);
  scene.add(leftWall, rightWall, topWall);

  let shieldBar = null;
  if (hasShield) {
    shieldBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.75 }));
    shieldBar.position.set(0, 0.2, 8.8);
    scene.add(shieldBar);
  }

  const hero = create3DAnimeCharacter(state.selectedChar, hasOverdrive, state.equippedOutfit, state.equippedWeapon);
  hero.position.set(0, 0, 7.8);
  scene.add(hero);

  const slashArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.12, 8, 20, Math.PI),
    new THREE.MeshBasicMaterial({ color: hero.userData.weaponColor, transparent: true, opacity: 0 })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.1, -0.7);
  hero.add(slashArc);

  let swingTimer = 0;
  function triggerSwordSwing() {
    swingTimer = 14;
    slashArc.material.opacity = 0.95;
  }

  // Oyun Değişkenleri
  let currentLevel = Math.min(250, Math.max(1, parseInt(localStorage.getItem('animeverse_bb_level') || '1', 10)));
  let score = 0;
  let hitCounter = 0;
  let isGameOver = false;
  let levelTransitioning = false;

  const balls = [];
  const blocks = [];
  const powerupDrops = [];
  const shards = [];

  // Top Oluşturma Fonksiyonu (normal, steel, fire, bomb)
  function spawnBall(x, z, vx, vz, type = 'normal') {
    const typeColors = { normal: 0xffffff, steel: 0x94a3b8, fire: 0xff4500, bomb: 0xfacc15 };
    const emissiveColors = { normal: era.accent, steel: 0x38bdf8, fire: 0xff2200, bomb: 0xf59e0b };
    const radius = type === 'bomb' ? 0.48 : (type === 'steel' ? 0.44 : 0.4);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 16, 16),
      new THREE.MeshStandardMaterial({
        color: typeColors[type] || 0xffffff,
        emissive: emissiveColors[type] || era.accent,
        emissiveIntensity: type === 'normal' ? 0.85 : 1.1,
        metalness: type === 'steel' ? 0.9 : 0.2,
        roughness: 0.2
      })
    );
    mesh.position.set(x, 0.5, z);
    scene.add(mesh);
    balls.push({ mesh, vel: new THREE.Vector3(vx, 0, vz), type });
  }

  function clearArray(arr) {
    while (arr.length > 0) {
      const item = arr.pop();
      scene.remove(item.mesh || item);
    }
  }

  // =========================================================================
  // 250 SEVİYELİ PROSEDÜREL HARİTA VE ZIRHLI BLOK ÜRETİCİ
  // =========================================================================
  function buildLevel(lvl) {
    levelTransitioning = false;
    clearArray(balls);
    clearArray(blocks);
    clearArray(powerupDrops);

    // Seviyeye göre dengeli artan hız (1. seviye yavaş ve rahat başlar)
    const levelSpeed = Math.min(0.21, (0.092 + (lvl - 1) * 0.00055) * diff.speedMult);
    spawnBall(0, 5.5, levelSpeed * 0.65, -levelSpeed, hasOverdrive ? 'fire' : 'normal');

    const pattern = (lvl - 1) % 10; // 10 farklı mimari desen + seviye bazlı dağınık mutasyon
    const maxRows = Math.min(7, 3 + Math.floor((lvl + 1) / 3));
    const cols = 8;

    // Deterministik ama her seviyede farklılaşan sözde-rastgele üreteç
    let seed = lvl * 9301 + 49297;
    const seededRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let r = 0; r < maxRows; r++) {
      for (let c = 0; c < cols; c++) {
        let place = false;
        let offsetX = 0;
        let offsetZ = 0;

        if (lvl === 1) {
          // 1. Seviye: Klasik düzenli dizilim
          place = r < 3;
        } else if (lvl === 2) {
          // 2. Seviye: Daha fazla ve dağınık yerleşim
          place = seededRand() > 0.22;
          offsetX = (seededRand() - 0.5) * 0.65;
          offsetZ = (seededRand() - 0.5) * 0.45;
        } else {
          // 3..250 Seviye Varyantları
          switch (pattern) {
            case 0: // Dağınık Kaos Kümesi
              place = seededRand() > 0.24;
              offsetX = (seededRand() - 0.5) * 0.8;
              offsetZ = (seededRand() - 0.5) * 0.55;
              break;
            case 1: // Satranç & Zırhlı Koridor
              place = (r + c) % 2 === 0 || seededRand() > 0.55;
              break;
            case 2: // Piramit / V-Formasyonu
              place = Math.abs(c - 3.5) <= r + 1.2;
              break;
            case 3: // Ters Elmas Formasyonu
              place = Math.abs(c - 3.5) + Math.abs(r - maxRows / 2) <= 4.2;
              break;
            case 4: // Kale Surları ve İç Çekirdek
              place = r === 0 || r === maxRows - 1 || c === 0 || c === cols - 1 || (c >= 2 && c <= 5 && r % 2 === 1);
              break;
            case 5: // Dalga Formasyonu
              place = true;
              offsetZ = Math.sin(c * 0.9 + lvl) * 0.55;
              break;
            case 6: // İkiz Kuleler
              place = c <= 2 || c >= 5 || r === 0;
              break;
            case 7: // Spiral / Merdiven
              place = (c + r) % 3 !== 0;
              offsetX = (r % 2 === 0 ? 0.35 : -0.35);
              break;
            case 8: // Çapraz X Bariyeri
              place = Math.abs(c - r) <= 1 || Math.abs((cols - 1 - c) - r) <= 1 || seededRand() > 0.65;
              break;
            default: // Hiper Dağınık Labirent
              place = seededRand() > 0.2;
              offsetX = (seededRand() - 0.5) * 0.7;
              offsetZ = (seededRand() - 0.5) * 0.5;
              break;
          }
        }

        if (!place) continue;

        const bx = THREE.MathUtils.clamp(-6.4 + c * 1.83 + offsetX, -7.0, 7.0);
        const bz = -10.2 + r * 1.25 + offsetZ;

        // Çok Vuruşlu Blok Canı Belirleme (Seviye 2'den itibaren zırhlı bloklar çıkar)
        let maxHp = 1;
        if (lvl >= 2) {
          const armorRoll = seededRand();
          if (lvl >= 15 && armorRoll > 0.82) maxHp = 4;      // Obsidyen Rün Bloğu (4 Vuruş)
          else if (lvl >= 5 && armorRoll > 0.68) maxHp = 3;  // Altın Zırhlı Blok (3 Vuruş)
          else if (armorRoll > 0.55) maxHp = 2;              // Gümüş Zırhlı Blok (2 Vuruş)
        }

        const blockGeo = maxHp >= 3
          ? new THREE.OctahedronGeometry(0.68)
          : (maxHp === 2 ? new THREE.CylinderGeometry(0.68, 0.75, 0.85, 6) : new THREE.BoxGeometry(1.48, 0.82, 0.85));

        const blockMat = new THREE.MeshStandardMaterial({
          color: getBlockColorByHp(maxHp, r),
          emissive: getBlockColorByHp(maxHp, r),
          emissiveIntensity: maxHp > 1 ? 0.35 : 0.2,
          metalness: maxHp > 1 ? 0.75 : 0.3,
          roughness: 0.25
        });

        const mesh = new THREE.Mesh(blockGeo, blockMat);
        mesh.position.set(bx, 0.52, bz);
        scene.add(mesh);
        blocks.push({ mesh, hp: maxHp, maxHp, row: r });
      }
    }

    updateTopHud();
  }

  function getBlockColorByHp(hp, row) {
    if (hp === 4) return 0xa855f7; // Mor Obsidyen (4 vuruş)
    if (hp === 3) return 0xffd700; // Altın Zırh (3 vuruş)
    if (hp === 2) return 0x94a3b8; // Gümüş Çelik (2 vuruş)
    return era.particleColors[row % era.particleColors.length];
  }

  function showToast(msg) {
    const el = document.getElementById('bb-boost-toast');
    if (el) el.textContent = msg;
  }

  function updateTopHud() {
    document.getElementById('bb-level-badge').textContent = `SEVİYE ${currentLevel} / 250`;
    document.getElementById('bb-score').textContent = `Skor: ${score} | Blok: ${blocks.length} | Top: ${balls.length}`;
  }

  function spawn3DShards(pos, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color }));
      s.position.copy(pos);
      s.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.28, Math.random() * 0.24, (Math.random() - 0.5) * 0.28);
      s.userData.life = 22;
      scene.add(s);
      shards.push(s);
    }
  }

  // Kırılan Bloktan Boost Kapsülü Düşürme
  function maybeSpawnPowerup(pos) {
    if (Math.random() > 0.28) return; // %28 ihtimalle boost kapsülü düşer
    const pType = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    const capsule = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.14, 8, 16),
      new THREE.MeshStandardMaterial({ color: pType.color, emissive: pType.color, emissiveIntensity: 0.7 })
    );
    capsule.rotation.x = Math.PI / 2;
    capsule.position.set(pos.x, 0.55, pos.z);
    scene.add(capsule);
    powerupDrops.push({ mesh: capsule, type: pType });
  }

  // Düşen Boost Kapsülünü Yakalama ve Top Güçlendirmelerini Uygulama
  function applyPowerup(pType) {
    sound.playCoin();
    score += 40 * diff.rewardMult;
    showToast(`✨ BOOST ALINDI: ${pType.label}`);

    const refBall = balls[0] || { mesh: { position: new THREE.Vector3(hero.position.x, 0.5, 6.0) }, vel: new THREE.Vector3(0.08, 0, -0.11) };
    const spd = Math.hypot(refBall.vel.x, refBall.vel.z) || 0.11;
    const pos = refBall.mesh.position;

    if (pType.id === 'steel') {
      // Mevcut topları Çelik Top yap
      balls.forEach(b => {
        b.type = 'steel';
        b.mesh.material.color.setHex(0x94a3b8);
        b.mesh.material.emissive.setHex(0x38bdf8);
      });
    } else if (pType.id === 'double') {
      // Çift Top: Sahneye ekstra top ekle
      spawnBall(pos.x, pos.z, -refBall.vel.x || spd * 0.6, -Math.abs(refBall.vel.z), refBall.type);
    } else if (pType.id === 'doubleSteel') {
      // Çift Çelik Top
      balls.forEach(b => {
        b.type = 'steel';
        b.mesh.material.color.setHex(0x94a3b8);
        b.mesh.material.emissive.setHex(0x38bdf8);
      });
      spawnBall(pos.x, pos.z, -refBall.vel.x || spd * 0.6, -Math.abs(refBall.vel.z), 'steel');
    } else if (pType.id === 'fire') {
      // Ateş Topu
      balls.forEach(b => {
        b.type = 'fire';
        b.mesh.material.color.setHex(0xff4500);
        b.mesh.material.emissive.setHex(0xff2200);
      });
    } else if (pType.id === 'bomb') {
      // Patlayan Top
      balls.forEach(b => {
        b.type = 'bomb';
        b.mesh.material.color.setHex(0xfacc15);
        b.mesh.material.emissive.setHex(0xf59e0b);
      });
    } else if (pType.id === 'penta') {
      // 5'li Top: Sahnedeki top sayısı en az 5 olana kadar yeni toplar fırlat
      const angles = [-0.7, -0.35, 0, 0.35, 0.7];
      angles.forEach(ang => {
        if (balls.length < 8) {
          spawnBall(pos.x, pos.z, Math.sin(ang) * spd, -Math.cos(ang) * spd, refBall.type);
        }
      });
    }
    updateTopHud();
  }

  // Blok Hasar ve Patlama (Ateş / Bomba Alan Etkisi)
  function damageBlock(index, dmg, ballType, impactPos) {
    const b = blocks[index];
    if (!b) return;

    b.hp -= dmg;
    hitCounter++;

    if (b.hp <= 0) {
      const bPos = b.mesh.position.clone();
      const bColor = b.mesh.material.color.getHex();
      spawn3DShards(bPos, bColor, 12);
      maybeSpawnPowerup(bPos);
      scene.remove(b.mesh);
      blocks.splice(index, 1);
      score += 15 * b.maxHp * diff.rewardMult;
      sound.playHit(hitCounter % 8);

      // Ateş Topu veya Patlayan Top ise yakındaki blokları da patlat!
      if (ballType === 'fire' || ballType === 'bomb') {
        const blastRadius = ballType === 'bomb' ? 3.4 : 2.3;
        sound.playExplosion();
        spawn3DShards(impactPos, ballType === 'bomb' ? 0xfacc15 : 0xff4500, 16);
        for (let k = blocks.length - 1; k >= 0; k--) {
          if (blocks[k].mesh.position.distanceTo(bPos) <= blastRadius) {
            const nb = blocks[k];
            spawn3DShards(nb.mesh.position, nb.mesh.material.color.getHex(), 8);
            scene.remove(nb.mesh);
            blocks.splice(k, 1);
            score += 15 * diff.rewardMult;
          }
        }
      }

      // Akira Ateş Büyücüsü Pasifi
      if (state.selectedChar === 'akira' && hitCounter % 6 === 0 && blocks.length > 0) {
        const extra = blocks.pop();
        spawn3DShards(extra.mesh.position, 0xff4500, 10);
        scene.remove(extra.mesh);
        score += 20 * diff.rewardMult;
      }
    } else {
      // Çok vuruşlu blok çatladı: Rengini ve boyutunu güncelle
      sound.playHit(2);
      spawn3DShards(b.mesh.position, 0xffffff, 5);
      const newCol = getBlockColorByHp(b.hp, b.row);
      b.mesh.material.color.setHex(newCol);
      b.mesh.material.emissive.setHex(newCol);
      b.mesh.scale.multiplyScalar(0.92);
    }
  }

  // ANALOG JOYSTICK + MULTI-TOUCH KONTROLÜ
  const hitRange = hasOverdrive ? 2.6 : 1.85;
  const joyZone = document.getElementById('bb-joy-zone');
  const joyKnob = document.getElementById('bb-joy-knob');
  const btnSwing = document.getElementById('bb-swing');
  let joyTouchId = null;
  let joyX = 0;
  const keys = {};

  function updateJoy(cx, cy) {
    const rect = joyZone.getBoundingClientRect();
    let dx = (cx - (rect.left + rect.width / 2)) / (rect.width / 2);
    let dy = (cy - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    joyX = dx;
    joyKnob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      joyTouchId = e.changedTouches[0].identifier;
      updateJoy(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        updateJoy(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
      }
    }
  }, { passive: false });

  const endJoy = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        joyTouchId = null; joyX = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      }
    }
  };
  window.addEventListener('touchend', endJoy);
  window.addEventListener('touchcancel', endJoy);

  let mouseJoy = false;
  joyZone.addEventListener('mousedown', (e) => { e.stopPropagation(); mouseJoy = true; updateJoy(e.clientX, e.clientY); });
  window.addEventListener('mousemove', (e) => { if (mouseJoy) updateJoy(e.clientX, e.clientY); });
  window.addEventListener('mouseup', () => { if (mouseJoy) { mouseJoy = false; joyX = 0; joyKnob.style.transform = 'translate(0px, 0px)'; } });

  btnSwing.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); sound.playLaser(); triggerSwordSwing(); }, { passive: false });
  btnSwing.addEventListener('mousedown', (e) => { e.stopPropagation(); sound.playLaser(); triggerSwordSwing(); });
  renderer.domElement.addEventListener('touchstart', (e) => { e.preventDefault(); sound.playLaser(); triggerSwordSwing(); }, { passive: false });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') { sound.playLaser(); triggerSwordSwing(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  renderer.domElement.addEventListener('mousemove', (e) => {
    if (mouseJoy || joyTouchId !== null) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    hero.position.x = THREE.MathUtils.clamp(nx * 7.2, -6.8, 6.8);
  });
  renderer.domElement.addEventListener('mousedown', () => {
    if (!mouseJoy) { sound.playLaser(); triggerSwordSwing(); }
  });

  // İlk Seviyeyi İnşa Et
  buildLevel(currentLevel);

  let animId, tick = 0;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.08;

    let vx = joyX * 0.28;
    if (keys['ArrowLeft'] || keys['KeyA']) vx -= 0.24;
    if (keys['ArrowRight'] || keys['KeyD']) vx += 0.24;
    hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -6.8, 6.8);

    hero.userData.auraRing.rotation.z += 0.04;
    hero.userData.cape.rotation.x = 0.25 + Math.sin(tick) * 0.12;

    if (swingTimer > 0) {
      swingTimer--;
      hero.userData.weaponPivot.rotation.y = Math.sin((14 - swingTimer) * 0.45) * 2.2;
      hero.userData.weaponPivot.rotation.x = 0.8;
      slashArc.material.opacity = swingTimer / 14;
    } else {
      hero.userData.weaponPivot.rotation.y = Math.sin(tick * 0.5) * 0.15;
      hero.userData.weaponPivot.rotation.x = 0;
      slashArc.material.opacity = 0;
    }

    // Parçacıklar
    for (let i = shards.length - 1; i >= 0; i--) {
      shards[i].position.add(shards[i].userData.vel);
      shards[i].userData.life--;
      if (shards[i].userData.life <= 0) { scene.remove(shards[i]); shards.splice(i, 1); }
    }

    // Düşen Boost Kapsülleri
    for (let i = powerupDrops.length - 1; i >= 0; i--) {
      const drop = powerupDrops[i];
      drop.mesh.position.z += 0.075;
      drop.mesh.rotation.z += 0.08;

      if (Math.abs(drop.mesh.position.z - hero.position.z) < 1.1 && Math.abs(drop.mesh.position.x - hero.position.x) < 1.55) {
        applyPowerup(drop.type);
        scene.remove(drop.mesh);
        powerupDrops.splice(i, 1);
        continue;
      }
      if (drop.mesh.position.z > 9.5) {
        scene.remove(drop.mesh);
        powerupDrops.splice(i, 1);
      }
    }

    // Blok Animasyonu
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].maxHp > 1) blocks[i].mesh.rotation.y += 0.02;
    }

    // Çoklu Top Döngüsü
    for (let bIdx = balls.length - 1; bIdx >= 0; bIdx--) {
      const bObj = balls[bIdx];
      const bMesh = bObj.mesh;
      bMesh.position.add(bObj.vel);
      bMesh.rotation.x += 0.1;
      bMesh.rotation.z += 0.1;

      if (bMesh.position.x <= -7.6) { bMesh.position.x = -7.58; bObj.vel.x = Math.abs(bObj.vel.x); sound.playHit(1); }
      if (bMesh.position.x >= 7.6)  { bMesh.position.x = 7.58;  bObj.vel.x = -Math.abs(bObj.vel.x); sound.playHit(1); }
      if (bMesh.position.z <= -10.8) { bMesh.position.z = -10.78; bObj.vel.z = Math.abs(bObj.vel.z); sound.playHit(2); }

      // Kılıç Savurma Karşılama
      if (bObj.vel.z > 0 && Math.abs(bMesh.position.z - (hero.position.z - 0.7)) < 0.75) {
        const distX = bMesh.position.x - hero.position.x;
        if (Math.abs(distX) <= hitRange) {
          triggerSwordSwing();
          sound.playLaser();
          bObj.vel.z = -Math.abs(bObj.vel.z);
          bObj.vel.x = distX * 0.11;
          spawn3DShards(bMesh.position, hero.userData.weaponColor, 8);
        }
      }

      // Blok Çarpışma Kontrolü
      for (let i = blocks.length - 1; i >= 0; i--) {
        const blk = blocks[i];
        if (Math.abs(bMesh.position.x - blk.mesh.position.x) < 1.1 && Math.abs(bMesh.position.z - blk.mesh.position.z) < 0.72) {
          const isSteel = bObj.type === 'steel';
          const dmg = isSteel ? 99 : (bObj.type === 'fire' || bObj.type === 'bomb' ? 3 : 1);

          // Çelik top bloğu delip geçer (sekmez!); diğer toplar seker
          if (!isSteel) {
            bObj.vel.z *= -1;
          }

          damageBlock(i, dmg, bObj.type, bMesh.position.clone());
          updateTopHud();
          if (!isSteel) break;
        }
      }

      // Alt Sınırdan Kaçan Top Kontrolü
      if (bMesh.position.z > 9.2) {
        scene.remove(bMesh);
        balls.splice(bIdx, 1);
        updateTopHud();

        // Sadece SAHNEDEKİ SON TOP DA kaçırıldığında can/kalkan kontrolü yap!
        if (balls.length === 0 && !levelTransitioning) {
          if (hasShield) {
            hasShield = false;
            if (shieldBar) scene.remove(shieldBar);
            const spd = Math.min(0.21, (0.092 + (currentLevel - 1) * 0.00055) * diff.speedMult);
            spawnBall(hero.position.x, 5.5, spd * 0.6, -spd, 'normal');
            sound.playCoin();
            showToast('🛡️ ENERJİ KALKANI SON TOPU KURTARDI!');
            updateTopHud();
          } else {
            finish3DBlockBreaker(false);
            return;
          }
        }
      }
    }

    // Tüm Bloklar Kırıldığında Bir Sonraki Seviyeye Geçiş (250 Seviyeye Kadar)
    if (blocks.length === 0 && !levelTransitioning) {
      levelTransitioning = true;
      sound.playWin();
      score += 100 * diff.rewardMult;

      if (currentLevel >= 250) {
        finish3DBlockBreaker(true);
        return;
      }

      currentLevel++;
      localStorage.setItem('animeverse_bb_level', String(currentLevel));
      showToast(`🎉 SEVİYE ${currentLevel} BAŞLIYOR!`);

      setTimeout(() => {
        if (!isGameOver) buildLevel(currentLevel);
      }, 900);
    }

    renderer.render(scene, camera);
  }
  animate();

  function finish3DBlockBreaker(isAllCompleted) {
    isGameOver = true;
    sound.stopMusic();
    isAllCompleted ? sound.playWin() : sound.playExplosion();
    let earnedGold = Math.floor(score / 2) + (isAllCompleted ? 500 * diff.rewardMult : 0);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #00f3ff; padding:24px 36px; border-radius:16px; text-align:center; color:#ffd700; font-size:19px; font-weight:bold; z-index:30; pointer-events:auto;';
    endBox.innerHTML = `
      ${isAllCompleted ? '👑 250 SEVİYENİN TAMAMI TAMAMLANDI!' : `💀 SON TOP KAÇTI! (Seviye ${currentLevel})`}<br/><br/>
      Skor: ${score} | Altın: +${earnedGold} 🪙
      <div style="display:flex; gap:10px; justify-content:center; margin-top:16px;">
        <button onclick="document.getElementById('btn-restart-game').click()" style="padding:10px 18px; border-radius:8px; background:#f59e0b; color:#000; border:none; font-weight:bold; cursor:pointer;">🔄 Tekrar Oyna</button>
        <button onclick="document.getElementById('btn-back-lobby').click()" style="padding:10px 18px; border-radius:8px; background:#ef4444; color:#fff; border:none; font-weight:bold; cursor:pointer;">🚪 Çıkış</button>
      </div>
    `;
    mount.appendChild(endBox);
    onGameEnd(earnedGold);
  }

  return () => { isGameOver = true; sound.stopMusic(); cancelAnimationFrame(animId); renderer.dispose(); };
}
