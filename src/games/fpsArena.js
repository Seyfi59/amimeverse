import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';

export function startFpsArena(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];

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
      <span id="fps-status">${state.selectedChar === 'nova' ? '🚀 Nova Seri Atış' : 'Dokun / Tıkla: Nişan Al & Ateş Et'}</span>
    </div>
    <div id="crosshair" style="align-self:center; font-size:30px; color:#00f3ff; text-shadow:0 0 10px #00f3ff; transition:transform 0.1s;">⊕</div>
    <div style="text-align:center; font-size:12px; color:#cbd5e1;">Mobil & PC: Hedefin üzerine dokun veya nişan alıp ateş et!</div>
  `;
  mount.appendChild(overlay);

  const width = 800;
  const height = 480;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.032);

  const camera = new THREE.PerspectiveCamera(70, width / height, 0.1, 100);
  camera.position.set(0, 1.6, 5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const dirLight = new THREE.DirectionalLight(era.accent, 1.8);
  dirLight.position.set(5, 12, 7);
  scene.add(dirLight);

  // Çağ Temalı Zemin Izgarası ve Uçuşan Enerji Parçacıkları
  const gridHelper = new THREE.GridHelper(60, 30, era.accent, era.secondary);
  scene.add(gridHelper);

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
  gunGroup.position.set(0.45, -0.35, -0.8);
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
  const fireCooldown = isOverdrive ? 90 : (state.selectedChar === 'nova' ? 170 : 260);

  if (isOverdrive) {
    setTimeout(() => { isOverdrive = false; gunCore.material.color.set(era.accent); }, 10000);
  }

  // 3D Patlama Parçacıkları Üretici
  function create3DExplosion(pos, color) {
    for (let i = 0; i < 12; i++) {
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color }));
      shard.position.copy(pos);
      shard.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.25, Math.random() * 0.2, (Math.random() - 0.5) * 0.25);
      shard.userData.life = 25;
      scene.add(shard);
      shards.push(shard);
    }
  }

  const raycaster = new THREE.Raycaster();

  function updateAimFromClientCoords(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    camera.rotation.y = -nx * 0.65;
    camera.rotation.x = THREE.MathUtils.clamp(ny * 0.4, -0.35, 0.45);
    return new THREE.Vector2(nx, ny);
  }

  const fireAtPoint = (ndcVector) => {
    if (isGameOver) return;
    const now = performance.now();
    if (now - lastShotTime < fireCooldown) return;
    lastShotTime = now;

    gunGroup.position.z = -0.62;
    const ch = document.getElementById('crosshair');
    if (ch) { ch.style.transform = 'scale(1.35)'; setTimeout(() => { if (ch) ch.style.transform = 'scale(1)'; }, 90); }
    setTimeout(() => { gunGroup.position.z = -0.8; }, 75);

    const laserGeo = new THREE.CylinderGeometry(0.035, 0.035, 18, 8);
    laserGeo.rotateX(Math.PI / 2);
    const laserMesh = new THREE.Mesh(laserGeo, new THREE.MeshBasicMaterial({ color: isOverdrive ? 0xffd700 : 0x00f3ff }));
    laserMesh.position.copy(camera.position);
    laserMesh.rotation.copy(camera.rotation);
    laserMesh.translateZ(-9);
    laserMesh.translateX(0.28);
    laserMesh.translateY(-0.2);
    scene.add(laserMesh);
    lasers.push({ mesh: laserMesh, life: 6 });

    // Hem ekran merkezinden hem de dokunulan noktadan isabet kontrolü
    raycaster.setFromCamera(ndcVector || new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(enemies);
    if (hits.length > 0) {
      const hitEnemy = hits[0].object;
      create3DExplosion(hitEnemy.position, era.accent);
      scene.remove(hitEnemy);
      const idx = enemies.indexOf(hitEnemy);
      if (idx !== -1) enemies.splice(idx, 1);
      score += 20 * diff.rewardMult;
      updateHud();
    }
  };

  renderer.domElement.addEventListener('mousemove', (e) => updateAimFromClientCoords(e.clientX, e.clientY));
  renderer.domElement.addEventListener('pointerdown', (e) => {
    const vec = updateAimFromClientCoords(e.clientX, e.clientY);
    fireAtPoint(vec);
  });

  const spawnInterval = setInterval(() => {
    if (isGameOver) return;
    const geo = state.selectedEra === 'postmodern'
      ? new THREE.TorusKnotGeometry(0.45, 0.16, 48, 8)
      : state.selectedEra === 'modern'
      ? new THREE.OctahedronGeometry(0.7)
      : new THREE.BoxGeometry(1.1, 1.4, 1.1);

    const mat = new THREE.MeshStandardMaterial({ color: era.accent, emissive: era.secondary, emissiveIntensity: 0.4 });
    const enemy = new THREE.Mesh(geo, mat);
    enemy.position.set((Math.random() - 0.5) * 14, 1.35, -24);
    scene.add(enemy);
    enemies.push(enemy);
  }, Math.max(650, 1380 / diff.speedMult));

  function updateHud() {
    const hearts = '❤️'.repeat(Math.max(0, hp));
    document.getElementById('fps-score').textContent = `Skor: ${score} | Can: ${hearts}${hasShield ? ' 🛡️' : ''}`;
  }
  updateHud();

  let animId;
  let clockTick = 0;
  const enemySpeed = 0.068 * diff.speedMult;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    clockTick += 0.05;

    // Hafif nefes alma / kamera hareketi ve darbe sarsıntısı
    camera.position.y = 1.6 + Math.sin(clockTick) * 0.04 + (shakeTime > 0 ? (Math.random() - 0.5) * 0.2 : 0);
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
      en.position.z += enemySpeed;
      en.rotation.y += 0.035;
      en.position.y = 1.35 + Math.sin(clockTick + i) * 0.2;

      if (en.position.z >= 4.2) {
        create3DExplosion(en.position, 0xff0000);
        scene.remove(en);
        enemies.splice(i, 1);
        shakeTime = 12;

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
    clearInterval(spawnInterval);
    cancelAnimationFrame(animId);
    renderer.dispose();
  };
}
