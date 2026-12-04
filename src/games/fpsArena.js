import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';

export function startFpsArena(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];

  // Aktif boostları kontrol et ve stoktan düş
  const hasDoubleGold = state.activeBoosts.includes('doubleGold');
  let hasShield = state.activeBoosts.includes('shield');
  let isOverdrive = state.activeBoosts.includes('overdrive');

  ['doubleGold', 'shield', 'overdrive'].forEach(bId => {
    const idx = state.activeBoosts.indexOf(bId);
    if (idx !== -1) state.activeBoosts.splice(idx, 1);
  });

  const mount = document.getElementById(mountId);
  mount.style.position = 'relative';

  // HUD ve Nişangah (Crosshair) Arayüzü
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:15px;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; font-weight:bold; text-shadow:1px 1px 4px #000;">
      <span id="fps-score">Skor: 0 | Can: ❤️❤️❤️</span>
      <span id="fps-status">${state.selectedChar === 'nova' ? '🚀 Nova Seri Atış Aktif' : 'Fare ile Nişan Al • Tıkla Ateş Et'}</span>
    </div>
    <div style="align-self:center; font-size:28px; color:#00f3ff; text-shadow:0 0 8px #00f3ff;">⊕</div>
    <div style="text-align:center; font-size:13px; color:#ccc;">Düşmanlar sana ulaşmadan lazerle yok et!</div>
  `;
  mount.appendChild(overlay);

  // Three.js Sahne, Kamera ve Renderer Kurulumu
  const width = 800;
  const height = 480;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.035);

  const camera = new THREE.PerspectiveCamera(70, width / height, 0.1, 100);
  camera.position.set(0, 1.6, 5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  mount.appendChild(renderer.domElement);

  // Işıklandırma
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambientLight);
  const dirLight = new THREE.DirectionalLight(era.accent, 1.5);
  dirLight.position.set(5, 10, 7);
  scene.add(dirLight);

  // Çağ Temalı Zemin Izgarası
  const gridHelper = new THREE.GridHelper(60, 30, era.accent, 0x444444);
  scene.add(gridHelper);

  // Birinci Şahıs Anime Lazer Silahı (Sağ Alt Köşe)
  const gunGroup = new THREE.Group();
  const gunBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.2 })
  );
  const gunCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.06, 0.5),
    new THREE.MeshBasicMaterial({ color: isOverdrive ? 0xffd700 : era.accent })
  );
  gunCore.position.y = 0.08;
  gunGroup.add(gunBody, gunCore);
  gunGroup.position.set(0.45, -0.35, -0.8);
  camera.add(gunGroup);
  scene.add(camera);

  // Oyun Değişkenleri
  const enemies = [];
  const lasers = [];
  let score = 0;
  let hp = 3;
  let isGameOver = false;
  let lastShotTime = 0;
  const fireCooldown = isOverdrive ? 90 : (state.selectedChar === 'nova' ? 180 : 280);

  if (isOverdrive) {
    setTimeout(() => { isOverdrive = false; gunCore.material.color.set(era.accent); }, 10000);
  }

  // Fare ile Kamera Bakış Açısı Kontrolü
  const mouse = new THREE.Vector2();
  const onMouseMove = (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / height) * 2 + 1;
    camera.rotation.y = -mouse.x * 0.65;
    camera.rotation.x = THREE.MathUtils.clamp(mouse.y * 0.4, -0.35, 0.45);
  };
  renderer.domElement.addEventListener('mousemove', onMouseMove);

  // Ateş Etme Mekanizması
  const raycaster = new THREE.Raycaster();
  const shoot = () => {
    if (isGameOver) return;
    const now = performance.now();
    if (now - lastShotTime < fireCooldown) return;
    lastShotTime = now;

    // Silah geri tepme animasyonu
    gunGroup.position.z = -0.65;
    setTimeout(() => { gunGroup.position.z = -0.8; }, 70);

    // Lazer Işını Görseli
    const laserGeo = new THREE.CylinderGeometry(0.03, 0.03, 18, 8);
    laserGeo.rotateX(Math.PI / 2);
    const laserMat = new THREE.MeshBasicMaterial({ color: isOverdrive ? 0xffd700 : 0x00f3ff });
    const laserMesh = new THREE.Mesh(laserGeo, laserMat);
    laserMesh.position.copy(camera.position);
    laserMesh.rotation.copy(camera.rotation);
    laserMesh.translateZ(-9);
    laserMesh.translateX(0.3);
    laserMesh.translateY(-0.2);
    scene.add(laserMesh);
    lasers.push({ mesh: laserMesh, life: 6 });

    // Hedef Vurma Kontrolü (Raycasting)
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(enemies);
    if (hits.length > 0) {
      const hitEnemy = hits[0].object;
      scene.remove(hitEnemy);
      const idx = enemies.indexOf(hitEnemy);
      if (idx !== -1) enemies.splice(idx, 1);
      score += 20 * diff.rewardMult;
      updateHud();
    }
  };
  renderer.domElement.addEventListener('mousedown', shoot);

  // Çağ Temalı 3D Düşman Üretici
  const spawnInterval = setInterval(() => {
    if (isGameOver) return;
    const geo = state.selectedEra === 'space'
      ? new THREE.OctahedronGeometry(0.65)
      : state.selectedEra === 'medieval'
      ? new THREE.DodecahedronGeometry(0.65)
      : new THREE.BoxGeometry(1.1, 1.4, 1.1);

    const mat = new THREE.MeshStandardMaterial({
      color: era.accent,
      emissive: era.accent,
      emissiveIntensity: 0.35
    });
    const enemy = new THREE.Mesh(geo, mat);
    enemy.position.set((Math.random() - 0.5) * 14, 1.3, -24);
    scene.add(enemy);
    enemies.push(enemy);
  }, Math.max(650, 1400 / diff.speedMult));

  function updateHud() {
    const hearts = '❤️'.repeat(Math.max(0, hp));
    const shieldTxt = hasShield ? ' 🛡️' : '';
    document.getElementById('fps-score').textContent = `Skor: ${score} | Can: ${hearts}${shieldTxt}`;
  }
  updateHud();

  // Ana 3D Render Döngüsü
  let animId;
  const enemySpeed = 0.065 * diff.speedMult;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);

    // Lazer izlerini temizle
    for (let i = lasers.length - 1; i >= 0; i--) {
      lasers[i].life--;
      if (lasers[i].life <= 0) {
        scene.remove(lasers[i].mesh);
        lasers.splice(i, 1);
      }
    }

    // Düşman hareketi
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      en.position.z += enemySpeed;
      en.rotation.y += 0.03;

      if (en.position.z >= 4.2) {
        scene.remove(en);
        enemies.splice(i, 1);

        if (hasShield) {
          hasShield = false;
          updateHud();
        } else {
          hp--;
          updateHud();
          if (hp <= 0) {
            endFpsGame();
            return;
          }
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
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.88); border:2px solid #00f3ff; padding:30px 50px; border-radius:12px; text-align:center; color:#ffd700; font-size:22px; font-weight:bold;';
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
