import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';

export function startRunJump(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];
  sound.startMusic(state.selectedEra);

  const hasDoubleGold = state.activeBoosts.includes('doubleGold');
  let hasShield = state.activeBoosts.includes('shield');
  let isOverdrive = state.activeBoosts.includes('overdrive');

  ['doubleGold', 'shield', 'overdrive'].forEach(bId => {
    const idx = state.activeBoosts.indexOf(bId);
    if (idx !== -1) state.activeBoosts.splice(idx, 1);
  });

  const mount = document.getElementById(mountId);
  mount.style.position = 'relative';

  // HUD ve Mobil Yön/Zıplama Butonları
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:14px; z-index:10;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.95rem;">
      <span id="rj-score">Skor: 0</span>
      <span>${state.selectedChar === 'kuro' ? '🥷 Çift Zıplama Aktif' : 'A/D: İleri-Geri • Space: Zıpla (Yaratıkların Üstüne Atla!)'}</span>
    </div>
    <div style="display:flex; justify-content:space-between; pointer-events:auto;">
      <div style="display:flex; gap:10px;">
        <button id="rj-left" style="width:86px; height:62px; border-radius:14px; background:rgba(255,255,255,0.22); font-size:1rem; color:#fff; border:1px solid #fff; font-weight:bold;">◀ GERİ</button>
        <button id="rj-right" style="width:86px; height:62px; border-radius:14px; background:rgba(255,255,255,0.22); font-size:1rem; color:#fff; border:1px solid #fff; font-weight:bold;">İLERİ ▶</button>
      </div>
      <button id="rj-jump" style="width:115px; height:64px; border-radius:14px; font-size:1.05rem; background:${era.accent}; color:#fff; border:1px solid #fff; font-weight:bold;">▲ ZIPLA</button>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 800;
  const height = 450;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.025);

  const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
  camera.position.set(0, 4.2, 11.5);
  camera.lookAt(0, 1.8, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
  dirLight.position.set(5, 14, 8);
  scene.add(dirLight);

  // 3D Koşu Platformu ve Arka Plan Sütunları
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(36, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  ground.position.y = -0.5;
  scene.add(ground);

  const trackLine = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.08, 0.15),
    new THREE.MeshBasicMaterial({ color: era.accent })
  );
  trackLine.position.set(0, 0.02, 2.2);
  scene.add(trackLine);

  const pillars = [];
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 7, 0.8),
      new THREE.MeshStandardMaterial({ color: era.secondary, emissive: era.secondary, emissiveIntensity: 0.2 })
    );
    p.position.set(-14 + i * 4.5, 3.5, -3.5);
    scene.add(p);
    pillars.push(p);
  }

  // 3D Anime Kahramanı (Sağa doğru koşar pozisyonda)
  const hero = create3DAnimeCharacter(state.selectedChar, isOverdrive);
  hero.rotation.y = -Math.PI / 2;
  hero.position.set(-4.5, 0, 0);
  scene.add(hero);

  // Kalkan Küresi
  const shieldSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x00f3ff, wireframe: true, transparent: true, opacity: 0.45 })
  );
  shieldSphere.position.y = 1.0;
  shieldSphere.visible = hasShield;
  hero.add(shieldSphere);

  // Fizik ve Kontrol Değişkenleri
  const maxJumps = state.selectedChar === 'kuro' ? 2 : 1;
  let jumpCount = 0;
  let velY = 0;
  const gravity = state.selectedEra === 'postmodern' ? -0.014 : -0.018;
  let moveDir = 0;
  const keys = {};

  const triggerJump = () => {
    if (isGameOver) return;
    if (hero.position.y <= 0.02) jumpCount = 0;
    if (jumpCount < maxJumps) {
      velY = 0.34;
      jumpCount++;
      sound.playJump();
      hero.userData.weaponPivot.rotation.x = 1.1;
    }
  };

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') triggerJump();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  document.getElementById('rj-left').onpointerdown = () => moveDir = -1;
  document.getElementById('rj-left').onpointerup = () => moveDir = 0;
  document.getElementById('rj-right').onpointerdown = () => moveDir = 1;
  document.getElementById('rj-right').onpointerup = () => moveDir = 0;
  document.getElementById('rj-jump').onpointerdown = triggerJump;

  if (isOverdrive) {
    setTimeout(() => { isOverdrive = false; }, 10000);
  }

  // Engeller, Yaratıklar ve Altınlar
  const entities = [];
  const spawnTimer = setInterval(() => {
    if (isGameOver) return;
    const roll = Math.random();

    if (roll < 0.45) {
      // 3D Dikenli Tuzak Engeli
      const obs = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.35, 6),
        new THREE.MeshStandardMaterial({ color: era.secondary, emissive: era.secondary, emissiveIntensity: 0.4 })
      );
      obs.position.set(11, 0.68, 0);
      obs.userData = { kind: 'obstacle' };
      scene.add(obs);
      entities.push(obs);
    } else if (roll < 0.85) {
      // 3D Boynuzlu Yaratık (Üstüne zıplanabilir!)
      const monster = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff1e56, emissive: 0x900c3f, emissiveIntensity: 0.4 }));
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 5), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
      horn.position.y = 0.65;
      monster.add(body, horn);
      const isFlyer = Math.random() > 0.6;
      monster.position.set(11, isFlyer ? 2.1 : 0.6, 0);
      monster.userData = { kind: 'monster', isFlyer, baseY: isFlyer ? 2.1 : 0.6 };
      scene.add(monster);
      entities.push(monster);
    }

    // Altın Küre
    if (Math.random() > 0.35) {
      const coin = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.1, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xffa500, emissiveIntensity: 0.6 })
      );
      coin.position.set(12.2, 1.5 + Math.random() * 1.8, 0);
      coin.userData = { kind: 'coin' };
      scene.add(coin);
      entities.push(coin);
    }
  }, Math.max(750, 1450 / diff.speedMult));

  let score = 0;
  let isGameOver = false;
  let animId;
  let runCycle = 0;
  const worldSpeed = 0.13 * diff.speedMult;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    runCycle += 0.22;
    score += 0.25 * diff.rewardMult;

    // İleri / Geri Hareket
    let vx = 0;
    if (keys['ArrowLeft'] || keys['KeyA'] || moveDir === -1) vx = -0.11;
    if (keys['ArrowRight'] || keys['KeyD'] || moveDir === 1) vx = 0.11;
    hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -7.2, 5.5);

    // Dikey Fizik (Zıplama ve Yerçekimi)
    hero.position.y += velY;
    if (hero.position.y > 0) {
      velY += gravity;
      hero.rotation.z = Math.sin(runCycle) * 0.2;
    } else {
      hero.position.y = 0;
      velY = 0;
      jumpCount = 0;
      hero.rotation.z = 0;
      hero.userData.weaponPivot.rotation.x = 0;
      // Koşu Bacak Animasyonu
      hero.userData.leftLeg.rotation.x = Math.sin(runCycle) * 0.7;
      hero.userData.rightLeg.rotation.x = -Math.sin(runCycle) * 0.7;
    }

    hero.userData.cape.rotation.x = 0.35 + Math.sin(runCycle) * 0.15;
    hero.userData.auraRing.rotation.z += 0.05;

    // Arka plan sütunları kaydırma
    pillars.forEach(p => {
      p.position.x -= worldSpeed * 0.6;
      if (p.position.x < -16) p.position.x = 16;
    });

    // Engel, Yaratık ve Altın Güncelleme
    for (let i = entities.length - 1; i >= 0; i--) {
      const ent = entities[i];
      ent.position.x -= worldSpeed * (ent.userData.kind === 'monster' ? 1.15 : 1.0);

      if (ent.userData.kind === 'coin') ent.rotation.y += 0.08;
      if (ent.userData.kind === 'monster') {
        ent.rotation.y += 0.05;
        if (!ent.userData.isFlyer) ent.position.y = ent.userData.baseY + Math.abs(Math.sin(runCycle * 0.7 + i)) * 0.8;
      }

      const dx = Math.abs(hero.position.x - ent.position.x);
      const dy = hero.position.y - ent.position.y;

      if (dx < 0.75 && Math.abs(dy) < 0.95) {
        if (ent.userData.kind === 'coin') {
          sound.playCoin();
          score += 30 * diff.rewardMult;
          scene.remove(ent);
          entities.splice(i, 1);
          continue;
        }

        // Yaratık kafasına zıplama (Stomp) kontrolü
        if (ent.userData.kind === 'monster' && velY < 0 && dy > 0.25) {
          sound.playHit(5);
          velY = 0.28;
          score += 50 * diff.rewardMult;
          scene.remove(ent);
          entities.splice(i, 1);
          continue;
        }

        if (isOverdrive || hasShield) {
          if (!isOverdrive) { hasShield = false; shieldSphere.visible = false; }
          sound.playExplosion();
          scene.remove(ent);
          entities.splice(i, 1);
          continue;
        }

        finish3DRunJump();
        return;
      }

      if (ent.position.x < -12) {
        scene.remove(ent);
        entities.splice(i, 1);
      }
    }

    document.getElementById('rj-score').textContent = `Skor: ${Math.floor(score)} ${isOverdrive ? '⚡ OVERDRIVE' : ''}`;
    renderer.render(scene, camera);
  }
  animate();

  function finish3DRunJump() {
    isGameOver = true;
    sound.stopMusic();
    sound.playExplosion();
    clearInterval(spawnTimer);
    let earnedGold = Math.floor(score / 4);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.9); border:2px solid #00f3ff; padding:25px 40px; border-radius:14px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:20;';
    endBox.style.pointerEvents = "auto"; endBox.innerHTML = `🏃‍♂️ BOYUT KOŞUSU BİTTİ!<br/><br/>Skor: ${Math.floor(score)} | Altın: +${earnedGold} 🪙<div style="display:flex; gap:10px; justify-content:center; margin-top:16px;"><button onclick="document.getElementById('btn-restart-game').click()" style="padding:10px 18px; border-radius:8px; background:#f59e0b; color:#000; border:none; font-weight:bold; cursor:pointer;">🔄 Tekrar Oyna</button><button onclick="document.getElementById('btn-back-lobby').click()" style="padding:10px 18px; border-radius:8px; background:#ef4444; color:#fff; border:none; font-weight:bold; cursor:pointer;">🚪 Çıkış</button></div>`;
    mount.appendChild(endBox);

    onGameEnd(earnedGold);
  }

  return () => {
    isGameOver = true;
    sound.stopMusic();
    clearInterval(spawnTimer);
    cancelAnimationFrame(animId);
    renderer.dispose();
  };
}
