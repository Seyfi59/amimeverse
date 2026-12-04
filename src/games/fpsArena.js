import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';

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

  // HUD, Boss Can Barı ve Mobil Yön Kontrolleri
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:12px; z-index:10;';
  overlay.innerHTML = `
    <div>
      <div style="display:flex; justify-content:space-between; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.92rem;">
        <span id="fps-score">Seviye 1 | Av: 0/10 | Can: ❤️❤️❤️</span>
        <span id="fps-weapon">🗡️ Mızrak & 🪨 Taş Sapanı</span>
      </div>
      <div id="boss-hud" style="display:none; margin-top:8px; background:rgba(0,0,0,0.75); border:2px solid #ef4444; border-radius:8px; padding:6px 10px;">
        <div style="display:flex; justify-content:space-between; font-size:0.85rem; color:#fca5a5; font-weight:bold; margin-bottom:4px;">
          <span>🦖 DEV T-REX BOSS (ÜSTTEN GÖRÜNÜM AKTİF!)</span>
          <span id="boss-hp-text">100%</span>
        </div>
        <div style="width:100%; height:10px; background:#333; border-radius:5px; overflow:hidden;">
          <div id="boss-hp-bar" style="width:100%; height:100%; background:linear-gradient(90deg, #ef4444, #f59e0b); transition:width 0.15s;"></div>
        </div>
      </div>
    </div>

    <div id="crosshair" style="align-self:center; font-size:32px; color:#ffd700; text-shadow:0 0 10px #ff4500; transition:transform 0.08s;">⊕</div>

    <div style="display:flex; justify-content:space-between; align-items:flex-end;">
      <div style="display:flex; gap:6px; pointer-events:auto;">
        <button id="fps-left" style="padding:10px 14px; border-radius:8px; background:rgba(0,0,0,0.55); color:#fff; border:1px solid #ffd700; font-weight:bold;">◀ SOL</button>
        <button id="fps-up" style="display:none; padding:10px 14px; border-radius:8px; background:rgba(0,0,0,0.55); color:#fff; border:1px solid #ffd700; font-weight:bold;">▲ İLERİ</button>
        <button id="fps-down" style="display:none; padding:10px 14px; border-radius:8px; background:rgba(0,0,0,0.55); color:#fff; border:1px solid #ffd700; font-weight:bold;">▼ GERİ</button>
        <button id="fps-right" style="padding:10px 14px; border-radius:8px; background:rgba(0,0,0,0.55); color:#fff; border:1px solid #ffd700; font-weight:bold;">SAĞ ▶</button>
      </div>
      <div style="text-align:right; font-size:11px; color:#fef08a; text-shadow:1px 1px 3px #000;">
        A/D: Sağa-Sola Kaç • Tıkla: Mızrak & Sapan Atışı<br/>Boss'ta W/A/S/D ile Tüm Yönlere Kaç!
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 800;
  const height = 480;
  const scene = new THREE.Scene();

  // Antik Çağ Sıcak Tarih Öncesi Gökyüzü ve Atmosfer
  const skyColor = state.selectedEra === 'ancient' ? '#3b2314' : era.bgColor;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.FogExp2(skyColor, 0.022);

  const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 120);
  camera.position.set(0, 1.7, 7);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  mount.appendChild(renderer.domElement);

  // Işıklandırma ve Tarih Öncesi Güneş
  scene.add(new THREE.AmbientLight(0xffeedd, 0.85));
  const sunLight = new THREE.DirectionalLight(0xffb703, 1.8);
  sunLight.position.set(10, 20, -15);
  scene.add(sunLight);

  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 16), new THREE.MeshBasicMaterial({ color: 0xff9e00 }));
  sunOrb.position.set(0, 14, -45);
  scene.add(sunOrb);

  // Antik Çağ Toprak & Yosun Zemini
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 70),
    new THREE.MeshStandardMaterial({ color: state.selectedEra === 'ancient' ? 0x4a3520 : 0x1e293b, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const gridHelper = new THREE.GridHelper(44, 22, era.accent, 0x3d2b1f);
  gridHelper.position.y = 0.02;
  scene.add(gridHelper);

  // Antik Tapınak Sütunları, Kayalar ve Tarih Öncesi Ağaçlar
  const torchFlames = [];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -11 : 11;
    const zPos = 4 - Math.floor(i / 2) * 8;

    // Antik Taş Sütun
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.8, 6.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x8d7b68, roughness: 0.85 })
    );
    pillar.position.set(side, 3.25, zPos);
    scene.add(pillar);

    // Sütun Üstü Meşale Ateşi
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 0.9, 6),
      new THREE.MeshBasicMaterial({ color: 0xff5400 })
    );
    flame.position.set(side, 6.9, zPos);
    scene.add(flame);
    torchFlames.push(flame);

    // Tarih Öncesi Palmiye / Eğrelti Ağacı
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 4.5, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    trunk.position.set(side * 1.35, 2.25, zPos - 3);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x2d6a4f }));
    leaves.position.set(side * 1.35, 4.8, zPos - 3);
    scene.add(trunk, leaves);
  }

  // Birinci Şahıs Eller: Sağ Elde Mızrak, Sol Elde Taş Sapanı
  const fpWeapons = new THREE.Group();

  // Sağ El: Mızrak (Spear)
  const spearGroup = new THREE.Group();
  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
  spearShaft.rotation.x = Math.PI / 2;
  const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 6), new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8 }));
  spearTip.rotation.x = -Math.PI / 2;
  spearTip.position.z = -1.05;
  spearGroup.add(spearShaft, spearTip);
  spearGroup.position.set(0.55, -0.35, -0.75);

  // Sol El: Y-Şekilli Taş Sapanı (Slingshot)
  const slingGroup = new THREE.Group();
  const slingHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  const slingForkL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.25, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  slingForkL.position.set(-0.08, 0.22, 0);
  slingForkL.rotation.z = 0.4;
  const slingForkR = slingForkL.clone();
  slingForkR.position.set(0.08, 0.22, 0);
  slingForkR.rotation.z = -0.4;
  const loadedStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07), new THREE.MeshStandardMaterial({ color: 0x9ca3af }));
  loadedStone.position.set(0, 0.25, 0);
  slingGroup.add(slingHandle, slingForkL, slingForkR, loadedStone);
  slingGroup.position.set(-0.55, -0.38, -0.75);

  fpWeapons.add(spearGroup, slingGroup);
  camera.add(fpWeapons);
  scene.add(camera);

  // Boss Fight İçin 3D Anime Karakteri (Üstten Görünümde Ortaya Çıkar)
  const playerAvatar = create3DAnimeCharacter(state.selectedChar, isOverdrive);
  playerAvatar.visible = false;
  scene.add(playerAvatar);

  // Oyun Durum Değişkenleri
  let level = 1;
  let kills = 0;
  let killsNeeded = 10;
  let score = 0;
  let hp = 3;
  let isBossMode = false;
  let bossMesh = null;
  let bossHp = 100;
  let bossMaxHp = 100;
  let isGameOver = false;
  let lastShotTime = 0;
  let shotToggle = false; // Mızrak ve Taş Sapanı sırayla ateş eder
  const fireCooldown = isOverdrive ? 110 : (state.selectedChar === 'nova' ? 180 : 250);

  const dinosaurs = [];
  const projectiles = [];
  const bossRocks = [];
  const shards = [];

  if (isOverdrive) {
    setTimeout(() => { isOverdrive = false; }, 10000);
  }

  // Patlama / Kan / Kıvılcım Parçacıkları
  function spawnBurst(pos, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color }));
      p.position.copy(pos);
      p.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.3, Math.random() * 0.25, (Math.random() - 0.5) * 0.3);
      p.userData.life = 24;
      scene.add(p);
      shards.push(p);
    }
  }

  // 3D Yırtıcı Dinozor Modeli Üretici (Velociraptor & Triceratops)
  function spawnDinosaur() {
    const dino = new THREE.Group();
    const isRaptor = Math.random() > 0.35;
    const skinColor = isRaptor ? 0x3f6212 : 0x7c2d12;
    const mat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6 });

    // Gövde ve Kuyruk
    const body = new THREE.Mesh(new THREE.BoxGeometry(isRaptor ? 0.8 : 1.3, isRaptor ? 0.9 : 1.2, isRaptor ? 1.8 : 2.2), mat);
    body.position.y = 1.0;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 6), mat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 1.1, -1.5);

    // Kafa ve Keskin Dişler / Boynuzlar
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.6, 0.9), mat);
    head.position.set(0, 1.55, 1.05);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    eyeL.position.set(-0.33, 1.65, 1.1);
    const eyeR = eyeL.clone();
    eyeR.position.set(0.33, 1.65, 1.1);

    dino.add(body, tail, head, eyeL, eyeR);

    if (!isRaptor) {
      // Triceratops Boynuzları
      const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      horn1.rotation.x = Math.PI / 2;
      horn1.position.set(-0.22, 1.75, 1.65);
      const horn2 = horn1.clone();
      horn2.position.set(0.22, 1.75, 1.65);
      dino.add(horn1, horn2);
    }

    dino.position.set((Math.random() - 0.5) * 16, 0, -28);
    dino.userData = {
      hp: isRaptor ? 1 : 2,
      speed: (isRaptor ? 0.11 : 0.075) * diff.speedMult * (1 + (level - 1) * 0.15)
    };
    scene.add(dino);
    dinosaurs.push(dino);
  }

  // Dev 3D T-REX BOSS Oluşturucu (Üstten Görünüm Boss Fight)
  function startTRexBossFight() {
    isBossMode = true;
    sound.playExplosion();

    // Sahnedeki normal dinozorları temizle
    dinosaurs.forEach(d => scene.remove(d));
    dinosaurs.length = 0;

    // 1. Şahıs silahlarını gizle, 3D Anime Karakterini sahneye çıkar
    fpWeapons.visible = false;
    playerAvatar.visible = true;
    playerAvatar.position.set(0, 0, 6);

    // Boss Can Barını Aç
    bossMaxHp = (12 + level * 6) * diff.rewardMult;
    bossHp = bossMaxHp;
    document.getElementById('boss-hud').style.display = 'block';
    document.getElementById('crosshair').style.display = 'none';
    document.getElementById('fps-up').style.display = 'inline-block';
    document.getElementById('fps-down').style.display = 'inline-block';
    updateBossHud();

    // Dev T-Rex 3D Modeli
    bossMesh = new THREE.Group();
    const rexMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x450a0a, emissiveIntensity: 0.4, roughness: 0.5 });
    const rexBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 4.2), rexMat);
    rexBody.position.y = 2.2;
    const rexHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 2.4), rexMat);
    rexHead.position.set(0, 3.6, 2.2);
    const rexTail = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 7), rexMat);
    rexTail.rotation.x = -Math.PI / 2;
    rexTail.position.set(0, 2.2, -3.8);

    // Parlayan Sarı Gözler ve Beyaz Dişler
    const bEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    bEyeL.position.set(-0.96, 4.0, 2.5);
    const bEyeR = bEyeL.clone();
    bEyeR.position.set(0.96, 4.0, 2.5);

    bossMesh.add(rexBody, rexHead, rexTail, bEyeL, bEyeR);
    bossMesh.position.set(0, 0, -9);
    scene.add(bossMesh);
  }

  function updateBossHud() {
    const pct = Math.max(0, Math.round((bossHp / bossMaxHp) * 100));
    document.getElementById('boss-hp-bar').style.width = `${pct}%`;
    document.getElementById('boss-hp-text').textContent = `${pct}%`;
  }

  // Klavye & Dokunmatik Hareket Kontrolleri
  const keys = {};
  const touchMove = { left: false, right: false, up: false, down: false };

  window.addEventListener('keydown', (e) => { keys[e.code] = true; });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const bindTouch = (id, dir) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.onpointerdown = () => touchMove[dir] = true;
    el.onpointerup = () => touchMove[dir] = false;
    el.onpointerout = () => touchMove[dir] = false;
  };
  bindTouch('fps-left', 'left');
  bindTouch('fps-right', 'right');
  bindTouch('fps-up', 'up');
  bindTouch('fps-down', 'down');

  // Fare ile Nişan Alma
  const mouseNdc = new THREE.Vector2(0, 0);
  renderer.domElement.addEventListener('pointermove', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (!isBossMode) {
      camera.rotation.y = -mouseNdc.x * 0.65;
      camera.rotation.x = THREE.MathUtils.clamp(mouseNdc.y * 0.35, -0.35, 0.4);
    }
  });

  // Saldırı: Mızrak & Taş Sapanı Fırlatma
  const raycaster = new THREE.Raycaster();
  function fireWeapon(e) {
    if (isGameOver) return;
    const now = performance.now();
    if (now - lastShotTime < fireCooldown) return;
    lastShotTime = now;

    shotToggle = !shotToggle;
    sound.playLaser();

    if (!isBossMode) {
      // 1. Şahıs Modu: Sağ eldeki Mızrak veya Sol eldeki Taş Sapanı animasyonu
      if (shotToggle) {
        spearGroup.position.z = -1.25;
        setTimeout(() => { spearGroup.position.z = -0.75; }, 100);
      } else {
        slingGroup.position.z = -1.05;
        setTimeout(() => { slingGroup.position.z = -0.75; }, 100);
      }

      // Görsel Mızrak / Taş Mermisi
      const projMesh = shotToggle
        ? new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.2, 6), new THREE.MeshBasicMaterial({ color: level > 1 ? 0xff4500 : 0xfef08a }))
        : new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
      if (shotToggle) projMesh.rotation.x = -Math.PI / 2;

      projMesh.position.copy(camera.position);
      projMesh.position.y -= 0.2;
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      projMesh.userData = { vel: dir.multiplyScalar(0.95), life: 45, dmg: shotToggle ? 1 : 1.5 };
      scene.add(projMesh);
      projectiles.push(projMesh);

      // Tam Merkez Nişangah (0, 0) İsabet Kontrolü
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hits = raycaster.intersectObjects(dinosaurs, true);
      if (hits.length > 0) {
        let hitDino = hits[0].object;
        while (hitDino.parent && !dinosaurs.includes(hitDino)) hitDino = hitDino.parent;
        if (dinosaurs.includes(hitDino)) {
          hitDino.userData.hp -= (isOverdrive ? 5 : 1);
          spawnBurst(hits[0].point, 0xffd700, 6);
          if (hitDino.userData.hp <= 0) {
            sound.playExplosion();
            spawnBurst(hitDino.position, 0xef4444, 14);
            scene.remove(hitDino);
            dinosaurs.splice(dinosaurs.indexOf(hitDino), 1);
            kills++;
            score += 30 * diff.rewardMult;
            updateHud();
            if (kills >= killsNeeded) startTRexBossFight();
          }
        }
      }
    } else {
      // BOSS FIGHT (Üstten Görünüm): Karakterden T-Rex'e doğru Mızrak / Taş Fırlat!
      const rect = renderer.domElement.getBoundingClientRect();
      if (e) {
        mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }

      raycaster.setFromCamera(mouseNdc, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
      const targetPoint = new THREE.Vector3();
      raycaster.ray.intersectPlane(plane, targetPoint);

      const aimDir = targetPoint ? targetPoint.sub(playerAvatar.position).setY(0).normalize() : new THREE.Vector3(0, 0, -1);
      playerAvatar.rotation.y = Math.atan2(-aimDir.x, -aimDir.z);

      const projMesh = shotToggle
        ? new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xffd700 }))
        : new THREE.Mesh(new THREE.DodecahedronGeometry(0.24), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      if (shotToggle) {
        projMesh.rotation.x = -Math.PI / 2;
      }
      projMesh.position.copy(playerAvatar.position).add(new THREE.Vector3(0, 1.1, 0));
      projMesh.userData = { vel: aimDir.multiplyScalar(0.55), life: 60, dmg: isOverdrive ? 3 : 1, isBossShot: true };
      scene.add(projMesh);
      projectiles.push(projMesh);
    }
  }

  renderer.domElement.addEventListener('pointerdown', fireWeapon);

  // Normal Dinozor Üretici
  const spawnInterval = setInterval(() => {
    if (!isGameOver && !isBossMode) spawnDinosaur();
  }, Math.max(700, 1450 / diff.speedMult));

  // Boss Saldırı Zamanlayıcısı (T-Rex ateşli kaya fırlatır)
  const bossAttackInterval = setInterval(() => {
    if (isGameOver || !isBossMode || !bossMesh) return;
    sound.playExplosion();
    for (let k = -1; k <= 1; k++) {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65),
        new THREE.MeshBasicMaterial({ color: 0xff4500 })
      );
      rock.position.copy(bossMesh.position).add(new THREE.Vector3(0, 1.2, 1.5));
      const toPlayer = new THREE.Vector3().subVectors(playerAvatar.position, bossMesh.position).setY(0).normalize();
      toPlayer.x += k * 0.25;
      rock.userData = { vel: toPlayer.normalize().multiplyScalar(0.18 * diff.speedMult), life: 120 };
      scene.add(rock);
      bossRocks.push(rock);
    }
  }, Math.max(1300, 2400 / diff.speedMult));

  function updateHud() {
    const hearts = '❤️'.repeat(Math.max(0, hp));
    document.getElementById('fps-score').textContent = `Seviye ${level} | Av: ${kills}/${killsNeeded} | Can: ${hearts}${hasShield ? ' 🛡️' : ''}`;
    document.getElementById('fps-weapon').textContent = level === 1 ? '🗡️ Mızrak & 🪨 Taş Sapanı' : '🔥 Obsidyen Mızrak & Alev Sapanı';
  }
  updateHud();

  let animId;
  let tick = 0;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.06;

    // Meşale alevleri titremesi
    torchFlames.forEach((f, idx) => {
      f.scale.y = 0.85 + Math.sin(tick * 3 + idx) * 0.25;
    });

    // Parçacık efektleri
    for (let i = shards.length - 1; i >= 0; i--) {
      shards[i].position.add(shards[i].userData.vel);
      shards[i].userData.life--;
      if (shards[i].userData.life <= 0) { scene.remove(shards[i]); shards.splice(i, 1); }
    }

    // Mızrak ve Taş Mermileri
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.position.add(p.userData.vel);
      p.userData.life--;

      // Boss Fight sırasında T-Rex isabet kontrolü
      if (p.userData.isBossShot && bossMesh && p.position.distanceTo(bossMesh.position.clone().setY(1.2)) < 2.6) {
        bossHp -= p.userData.dmg;
        sound.playHit(4);
        spawnBurst(p.position, 0xffd700, 10);
        scene.remove(p);
        projectiles.splice(i, 1);
        updateBossHud();

        if (bossHp <= 0) {
          // T-REX YENİLDİ! Sonraki Seviyeye Geç
          sound.playWin();
          spawnBurst(bossMesh.position, 0xff4500, 30);
          scene.remove(bossMesh);
          bossMesh = null;
          bossRocks.forEach(r => scene.remove(r));
          bossRocks.length = 0;

          isBossMode = false;
          level++;
          kills = 0;
          killsNeeded += 5;
          score += 250 * diff.rewardMult;
          hp = Math.min(3, hp + 1);

          playerAvatar.visible = false;
          fpWeapons.visible = true;
          document.getElementById('boss-hud').style.display = 'none';
          document.getElementById('crosshair').style.display = 'block';
          document.getElementById('fps-up').style.display = 'none';
          document.getElementById('fps-down').style.display = 'none';
          updateHud();
        }
        continue;
      }

      if (p.userData.life <= 0) {
        scene.remove(p);
        projectiles.splice(i, 1);
      }
    }

    if (!isBossMode) {
      // --- NORMAL SEVİYE (1. ŞAHIS KAMERA + SAĞA-SOLA KAÇINMA) ---
      let moveX = 0;
      if (keys['KeyA'] || keys['ArrowLeft'] || touchMove.left) moveX -= 0.14;
      if (keys['KeyD'] || keys['ArrowRight'] || touchMove.right) moveX += 0.14;

      camera.position.x = THREE.MathUtils.clamp(camera.position.x + moveX, -8.5, 8.5);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.7 + Math.sin(tick * 2) * 0.03, 0.15);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, 7, 0.1);

      // Dinozorların yaklaşması
      for (let i = dinosaurs.length - 1; i >= 0; i--) {
        const d = dinosaurs[i];
        d.position.z += d.userData.speed;
        d.position.y = Math.abs(Math.sin(tick * 2.5 + i)) * 0.25;

        // Oyuncuya çarpma kontrolü (Sağa sola kaçtıysan çarpmaz!)
        if (d.position.z >= 6.2 && Math.abs(d.position.x - camera.position.x) < 1.35) {
          sound.playExplosion();
          spawnBurst(d.position, 0xff0000, 12);
          scene.remove(d);
          dinosaurs.splice(i, 1);

          if (hasShield) {
            hasShield = false;
            updateHud();
          } else {
            hp--;
            updateHud();
            if (hp <= 0) { endFpsGame(); return; }
          }
          continue;
        }

        if (d.position.z > 9) {
          scene.remove(d);
          dinosaurs.splice(i, 1);
        }
      }
    } else {
      // --- T-REX BOSS FIGHT (ÜSTTEN GÖRÜNÜM + TÜM EKSENLERDE HAREKET) ---
      camera.position.lerp(new THREE.Vector3(0, 18.5, 11.5), 0.08);
      camera.lookAt(0, 0, -1);

      // Karakterin Tüm Eksenlerde (W/A/S/D) Hareketi
      let vx = 0, vz = 0;
      if (keys['KeyA'] || keys['ArrowLeft'] || touchMove.left) vx -= 0.16;
      if (keys['KeyD'] || keys['ArrowRight'] || touchMove.right) vx += 0.16;
      if (keys['KeyW'] || keys['ArrowUp'] || touchMove.up) vz -= 0.16;
      if (keys['KeyS'] || keys['ArrowDown'] || touchMove.down) vz += 0.16;

      playerAvatar.position.x = THREE.MathUtils.clamp(playerAvatar.position.x + vx, -9.5, 9.5);
      playerAvatar.position.z = THREE.MathUtils.clamp(playerAvatar.position.z + vz, -11, 9.5);

      if (vx !== 0 || vz !== 0) {
        playerAvatar.userData.leftLeg.rotation.x = Math.sin(tick * 3) * 0.7;
        playerAvatar.userData.rightLeg.rotation.x = -Math.sin(tick * 3) * 0.7;
      }

      // Dev T-Rex'in Oyuncuyu Takip Etmesi
      if (bossMesh) {
        const chaseDir = new THREE.Vector3().subVectors(playerAvatar.position, bossMesh.position).setY(0).normalize();
        bossMesh.position.add(chaseDir.multiplyScalar(0.045 * diff.speedMult));
        bossMesh.rotation.y = Math.atan2(chaseDir.x, chaseDir.z);
        bossMesh.position.y = Math.abs(Math.sin(tick * 1.8)) * 0.35;

        // T-Rex gövde teması
        if (bossMesh.position.distanceTo(playerAvatar.position) < 2.2) {
          bossMesh.position.sub(chaseDir.multiplyScalar(25));
          takeBossDamage();
        }
      }

      // T-Rex Ateş Kayaları Hareketi
      for (let i = bossRocks.length - 1; i >= 0; i--) {
        const r = bossRocks[i];
        r.position.add(r.userData.vel);
        r.rotation.x += 0.1;
        r.userData.life--;

        if (r.position.distanceTo(playerAvatar.position.clone().setY(1.0)) < 1.1) {
          scene.remove(r);
          bossRocks.splice(i, 1);
          takeBossDamage();
          continue;
        }
        if (r.userData.life <= 0) {
          scene.remove(r);
          bossRocks.splice(i, 1);
        }
      }
    }

    renderer.render(scene, camera);
  }

  function takeBossDamage() {
    sound.playExplosion();
    spawnBurst(playerAvatar.position, 0xff0000, 12);
    if (hasShield) {
      hasShield = false;
      updateHud();
    } else {
      hp--;
      updateHud();
      if (hp <= 0) endFpsGame();
    }
  }

  animate();

  function endFpsGame() {
    isGameOver = true;
    sound.stopMusic();
    clearInterval(spawnInterval);
    clearInterval(bossAttackInterval);
    let earnedGold = Math.floor(score / 3);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #ffd700; padding:25px 40px; border-radius:14px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:20;';
    endBox.innerHTML = `🦖 ANTİK AV TAMAMLANDI!<br/><br/>Ulaşılan Seviye: ${level}<br/>Skor: ${score}<br/>Kazanılan Altın: +${earnedGold} 🪙`;
    mount.appendChild(endBox);

    onGameEnd(earnedGold);
  }

  return () => {
    isGameOver = true;
    sound.stopMusic();
    clearInterval(spawnInterval);
    clearInterval(bossAttackInterval);
    cancelAnimationFrame(animId);
    renderer.dispose();
  };
}
