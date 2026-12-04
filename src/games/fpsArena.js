import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';

export function startFpsArena(mountId, state, onGameEnd) {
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

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:14px; z-index:10;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.95rem;">
      <span id="fps-score">Skor: 0 | Can: ❤️❤️❤️</span>
      <span id="fps-status">${state.selectedChar === 'nova' ? '🚀 Nova Seri Atış' : 'Merkez Nişangahı (⊕) Yaratığa Getir & Ateş Et'}</span>
    </div>
    <div id="crosshair" style="align-self:center; font-size:34px; color:#00f3ff; text-shadow:0 0 12px #00f3ff; transition:transform 0.08s;">⊕</div>
    <div style="text-align:center; font-size:12px; color:#cbd5e1;">PC: Fareyi oynatıp nişangahı (⊕) hedefe getir ve tıkla • Mobil: Parmağını sürükle & dokun</div>
  `;
  mount.appendChild(overlay);

  const width = 800;
  const height = 480;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.032);

  const camera = new THREE.PerspectiveCamera(70, width / height, 0.1, 100);
  camera.position.set(0, 1.6, 5);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const dirLight = new THREE.DirectionalLight(era.accent, 1.8);
  dirLight.position.set(5, 12, 7);
  scene.add(dirLight);

  const gridHelper = new THREE.GridHelper(60, 30, era.accent, era.secondary);
  scene.add(gridHelper);
  for (let i = 0; i < 10; i++) { const side = i % 2 === 0 ? -9 : 9; const zPos = -4 - Math.floor(i / 2) * 6; const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 8, 8), new THREE.MeshStandardMaterial({ color: era.secondary, emissive: era.accent, emissiveIntensity: 0.25 })); col.position.set(side, 4, zPos); scene.add(col); }

  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(300);
  for (let i = 0; i < 300; i += 3) {
    starPos[i] = (Math.random() - 0.5) * 35;
    starPos[i + 1] = Math.random() * 12;
    starPos[i + 2] = -Math.random() * 40;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: era.secondary, size: 0.18 }));
  scene.add(starField);

  // Anime Lazer Silahı
  const gunGroup = new THREE.Group();
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.7), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 }));
  const gunCore = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.55), new THREE.MeshBasicMaterial({ color: isOverdrive ? 0xffd700 : era.accent }));
  gunCore.position.y = 0.08;
  gunGroup.add(gunBody, gunCore);
  gunGroup.position.set(0.42, -0.35, -0.8);
  camera.add(gunGroup);
  scene.add(camera);

  const enemies = [];
  const lasers = [];
  const shards = [];
  let score = 0;
  let hp = 3;
  let isGameOver = false;
  let lastShotTime = 0;
  let shakeTime = 0;
  const fireCooldown = isOverdrive ? 90 : (state.selectedChar === 'nova' ? 160 : 250);

  if (isOverdrive) {
    setTimeout(() => { isOverdrive = false; gunCore.material.color.set(era.accent); }, 10000);
  }

  function create3DExplosion(pos, color) {
    for (let i = 0; i < 14; i++) {
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color }));
      shard.position.copy(pos);
      shard.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.28, Math.random() * 0.22, (Math.random() - 0.5) * 0.28);
      shard.userData.life = 26;
      scene.add(shard);
      shards.push(shard);
    }
  }

  // Farklı Yaratık Modelleri Oluşturucu (Golem, Uçan Drone, Çok Gözlü Kuantum Canavarı)
  function spawnMonsterMesh() {
    const monsterGroup = new THREE.Group();
    const type = Math.floor(Math.random() * 3);
    const bodyMat = new THREE.MeshStandardMaterial({ color: era.accent, emissive: era.secondary, emissiveIntensity: 0.35 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0033 });

    if (type === 0) {
      // 1. Boynuzlu Taş / Zırhlı Golem
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.9), bodyMat);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), bodyMat);
      head.position.y = 0.95;
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
      hornL.position.set(-0.35, 1.35, 0);
      const hornR = hornL.clone();
      hornR.position.set(0.35, 1.35, 0);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.1), eyeMat);
      eye.position.set(0, 0.95, 0.36);
      monsterGroup.add(torso, head, hornL, hornR, eye);
      monsterGroup.userData = { moveStyle: 'walk', baseY: 1.1, speedMult: 0.9 };
    } else if (type === 1) {
      // 2. Kanatlı Uçan Siber Drone
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), bodyMat);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.4), new THREE.MeshStandardMaterial({ color: 0x00f3ff }));
      wingL.position.set(-0.85, 0.1, 0);
      const wingR = wingL.clone();
      wingR.position.set(0.85, 0.1, 0);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), eyeMat);
      eye.position.set(0, 0, 0.48);
      monsterGroup.add(core, wingL, wingR, eye);
      monsterGroup.userData = { moveStyle: 'fly', baseY: 2.1, speedMult: 1.15 };
    } else {
      // 3. Zikzak Çizen Çok Gözlü Kuantum Yaratığı
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.75), bodyMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), eyeMat);
      eye.position.set(0, 0, 0.65);
      monsterGroup.add(body, ring, eye);
      monsterGroup.userData = { moveStyle: 'zigzag', baseY: 1.5, speedMult: 1.05, phase: Math.random() * 6 };
    }

    monsterGroup.position.set((Math.random() - 0.5) * 13, monsterGroup.userData.baseY, -25);
    scene.add(monsterGroup);
    enemies.push(monsterGroup);
  }

  // Kamera Bakış Açısı Kontrolü (Fare / Parmak Sürükleme ile Kamerayı Çevirir)
  function aimCamera(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    camera.rotation.y = -nx * 0.75;
    camera.rotation.x = THREE.MathUtils.clamp(ny * 0.45, -0.4, 0.45);
  }

  // Ateş Etme: HER ZAMAN EKRAN ORTASINDAKİ NİŞANGAH (0, 0) DOĞRULTUSUNA ATEŞ EDER!
  const raycaster = new THREE.Raycaster();
  const fireCenterCrosshair = () => {
    if (isGameOver) return;
    const now = performance.now();
    if (now - lastShotTime < fireCooldown) return;
    lastShotTime = now;

    sound.playLaser();
    gunGroup.position.z = -0.6;
    const ch = document.getElementById('crosshair');
    if (ch) {
      ch.style.transform = 'scale(1.4)';
      ch.style.color = '#ff007f';
      setTimeout(() => { if (ch) { ch.style.transform = 'scale(1)'; ch.style.color = '#00f3ff'; } }, 90);
    }
    setTimeout(() => { gunGroup.position.z = -0.8; }, 75);

    // Lazer Işını Görseli (Tam Nişangah Merkezine Doğru)
    const laserGeo = new THREE.CylinderGeometry(0.03, 0.03, 22, 8);
    laserGeo.rotateX(Math.PI / 2);
    const laserMesh = new THREE.Mesh(laserGeo, new THREE.MeshBasicMaterial({ color: isOverdrive ? 0xffd700 : 0x00f3ff }));
    laserMesh.position.copy(camera.position);
    laserMesh.rotation.copy(camera.rotation);
    laserMesh.translateZ(-11);
    laserMesh.translateY(-0.12);
    scene.add(laserMesh);
    lasers.push({ mesh: laserMesh, life: 6 });

    // Tam Merkez (0, 0) Raycasting Kontrolü (recursive = true ile çok parçalı yaratıkları vurur)
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(enemies, true);
    if (hits.length > 0) {
      // Vurulan parçanın bağlı olduğu ana yaratık grubunu bul
      let hitObj = hits[0].object;
      while (hitObj.parent && !enemies.includes(hitObj)) {
        hitObj = hitObj.parent;
      }
      if (enemies.includes(hitObj)) {
        sound.playExplosion();
        create3DExplosion(hitObj.position, era.accent);
        scene.remove(hitObj);
        const idx = enemies.indexOf(hitObj);
        if (idx !== -1) enemies.splice(idx, 1);
        score += 25 * diff.rewardMult;
        updateHud();
      }
    }
  };

  renderer.domElement.addEventListener('pointermove', (e) => aimCamera(e.clientX, e.clientY));
  renderer.domElement.addEventListener('pointerdown', (e) => {
    aimCamera(e.clientX, e.clientY);
    fireCenterCrosshair();
  });

  const spawnInterval = setInterval(() => {
    if (!isGameOver) spawnMonsterMesh();
  }, Math.max(700, 1450 / diff.speedMult));

  function updateHud() {
    const hearts = '❤️'.repeat(Math.max(0, hp));
    document.getElementById('fps-score').textContent = `Skor: ${score} | Can: ${hearts}${hasShield ? ' 🛡️' : ''}`;
  }
  updateHud();

  let animId;
  let clockTick = 0;
  const baseEnemySpeed = 0.065 * diff.speedMult;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    clockTick += 0.05;

    camera.position.y = 1.6 + Math.sin(clockTick) * 0.035 + (shakeTime > 0 ? (Math.random() - 0.5) * 0.2 : 0);
    if (shakeTime > 0) shakeTime--;

    starField.rotation.z += 0.002;

    for (let i = lasers.length - 1; i >= 0; i--) {
      lasers[i].life--;
      if (lasers[i].life <= 0) { scene.remove(lasers[i].mesh); lasers.splice(i, 1); }
    }

    for (let i = shards.length - 1; i >= 0; i--) {
      shards[i].position.add(shards[i].userData.vel);
      shards[i].rotation.x += 0.15;
      shards[i].userData.life--;
      if (shards[i].userData.life <= 0) { scene.remove(shards[i]); shards.splice(i, 1); }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      const data = en.userData;
      en.position.z += baseEnemySpeed * data.speedMult;

      if (data.moveStyle === 'fly') {
        en.position.y = data.baseY + Math.sin(clockTick * 1.5 + i) * 0.35;
      } else if (data.moveStyle === 'zigzag') {
        en.position.x += Math.sin(clockTick + data.phase) * 0.06;
        en.rotation.z += 0.04;
      } else {
        en.position.y = data.baseY + Math.abs(Math.sin(clockTick * 1.2 + i)) * 0.25;
      }

      if (en.position.z >= 4.2) {
        sound.playExplosion();
        create3DExplosion(en.position, 0xff0000);
        scene.remove(en);
        enemies.splice(i, 1);
        shakeTime = 14;

        if (hasShield) {
          hasShield = false;
          updateHud();
        } else {
          hp--;
          updateHud();
          if (hp <= 0) { endFpsGame(); return; }
        }
      }
    }

    renderer.render(scene, camera);
  }
  animate();

  function endFpsGame() {
    isGameOver = true;
    sound.stopMusic();
    clearInterval(spawnInterval);
    let earnedGold = Math.floor(score / 3);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.9); border:2px solid #00f3ff; padding:25px 40px; border-radius:14px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:20;';
    endBox.innerHTML = `🎯 ARENA TAMAMLANDI!<br/><br/>Skor: ${score}<br/>Kazanılan Altın: +${earnedGold} 🪙`;
    mount.appendChild(endBox);

    onGameEnd(earnedGold);
  }

  return () => {
    isGameOver = true;
    sound.stopMusic();
    clearInterval(spawnInterval);
    cancelAnimationFrame(animId);
    renderer.dispose();
  };
}
