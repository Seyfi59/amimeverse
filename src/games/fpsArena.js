import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';
import { getTextures } from '../utils/textureFactory.js';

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
  overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:16px; z-index:10;';
  overlay.innerHTML = `
    <div>
      <div style="display:flex; justify-content:space-between; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:1.05rem;">
        <span id="fps-score">Seviye 1 | Av: 0/10 | Can: ❤️❤️❤️</span>
        <span id="fps-weapon">🗡️ Mızrak & 🪨 Taş Sapanı</span>
      </div>
      <div id="boss-hud" style="display:none; margin-top:10px; background:rgba(0,0,0,0.82); border:2px solid #ef4444; border-radius:10px; padding:8px 14px; max-width:650px; margin-left:auto; margin-right:auto;">
        <div style="display:flex; justify-content:space-between; font-size:0.9rem; color:#fca5a5; font-weight:bold; margin-bottom:5px;">
          <span>🦖 DEV T-REX BOSS (ÜSTTEN TAKTİK GÖRÜNÜM)</span>
          <span id="boss-hp-text">100%</span>
        </div>
        <div style="width:100%; height:12px; background:#222; border-radius:6px; overflow:hidden;">
          <div id="boss-hp-bar" style="width:100%; height:100%; background:linear-gradient(90deg, #ef4444, #f59e0b); transition:width 0.15s;"></div>
        </div>
      </div>
    </div>

    <div id="crosshair" style="align-self:center; font-size:36px; color:#ffd700; text-shadow:0 0 12px #ff4500; transition:transform 0.08s;">⊕</div>

    <div style="display:flex; justify-content:space-between; align-items:flex-end;">
      <div style="display:flex; gap:8px; pointer-events:auto;">
        <button id="fps-left" style="padding:11px 16px; border-radius:8px; background:rgba(0,0,0,0.6); color:#fff; border:1px solid #ffd700; font-weight:bold;">◀ SOL</button>
        <button id="fps-up" style="display:none; padding:11px 16px; border-radius:8px; background:rgba(0,0,0,0.6); color:#fff; border:1px solid #ffd700; font-weight:bold;">▲ İLERİ</button>
        <button id="fps-down" style="display:none; padding:11px 16px; border-radius:8px; background:rgba(0,0,0,0.6); color:#fff; border:1px solid #ffd700; font-weight:bold;">▼ GERİ</button>
        <button id="fps-right" style="padding:11px 16px; border-radius:8px; background:rgba(0,0,0,0.6); color:#fff; border:1px solid #ffd700; font-weight:bold;">SAĞ ▶</button>
      </div>
      <div style="text-align:right; font-size:12px; color:#fef08a; text-shadow:1px 1px 4px #000;">
        A/D: Sağa-Sola Kaç • Tıkla: Mızrak & Sapan Atışı<br/>Boss'ta W/A/S/D ile Tüm Yönlere Hareket Et!
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  // Geniş 16:9 Sinematik Çözünürlük
  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();

  const skyColor = state.selectedEra === 'ancient' ? '#4a2511' : era.bgColor;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.FogExp2(skyColor, 0.016);

  const camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 160);
  camera.position.set(0, 1.75, 8);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.appendChild(renderer.domElement);

  const textures = getTextures(state.selectedEra);

  // Gerçekçi Çok Katmanlı Işıklandırma ve Gölgeler
  const hemiLight = new THREE.HemisphereLight(0xffeedd, 0x2b1d0e, 0.8);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffb703, 2.0);
  sunLight.position.set(14, 26, -12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 75;
  const d = 22;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  // Arka Planda Volkanik Dağ Sıradağları ve Parlayan Krater
  for (let m = -2; m <= 2; m++) {
    const isVolcano = m === 0;
    const mHeight = isVolcano ? 22 : 14 + Math.abs(m) * 3;
    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(16, mHeight, 9),
      new THREE.MeshStandardMaterial({ color: isVolcano ? 0x2b1912 : 0x3d2817, roughness: 0.95 })
    );
    mountain.position.set(m * 18, mHeight / 2 - 1, -58 - Math.abs(m) * 4);
    scene.add(mountain);

    if (isVolcano) {
      const lavaGlow = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 3, 8),
        new THREE.MeshBasicMaterial({ color: 0xff4500 })
      );
      lavaGlow.position.set(0, mHeight - 1.2, -58);
      scene.add(lavaGlow);
    }
  }

  // Dokulu Antik Çağ Vadisi Zemini (BumpMap derinlikli)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 90),
    new THREE.MeshStandardMaterial({
      map: textures.groundTex,
      bumpMap: textures.groundTex,
      bumpScale: 0.15,
      roughness: 0.85
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Yanlarda Lav / Su Nehirleri
  const riverMat = new THREE.MeshBasicMaterial({ color: state.selectedEra === 'ancient' ? 0xea580c : 0x0284c7, transparent: true, opacity: 0.75 });
  const riverL = new THREE.Mesh(new THREE.PlaneGeometry(6, 90), riverMat);
  riverL.rotation.x = -Math.PI / 2;
  riverL.position.set(-16.5, 0.03, -10);
  const riverR = riverL.clone();
  riverR.position.set(16.5, 0.03, -10);
  scene.add(riverL, riverR);

  // Antik Tapınak Sütunları, Kemerler, Kayalar ve Palmiye Ağaçları
  const torchFlames = [];
  const palmCrowns = [];
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -12.5 : 12.5;
    const zPos = 6 - Math.floor(i / 2) * 8.5;

    // Kaide ve Dokulu Taş Sütun
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 2.1), new THREE.MeshStandardMaterial({ map: textures.stoneTex }));
    base.position.set(side, 0.4, zPos);
    base.castShadow = true;
    base.receiveShadow = true;

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.85, 7.2, 12),
      new THREE.MeshStandardMaterial({ map: textures.stoneTex, bumpMap: textures.stoneTex, bumpScale: 0.08, roughness: 0.75 })
    );
    pillar.position.set(side, 4.2, zPos);
    pillar.castShadow = true;
    scene.add(base, pillar);

    // Meşale Çanağı ve Ateşi
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 7), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
    flame.position.set(side, 8.2, zPos);
    scene.add(flame);
    torchFlames.push(flame);

    // Çok Katmanlı Tarih Öncesi Palmiye Ağacı
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 5.5, 8), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
    trunk.position.set(side * 1.15, 2.75, zPos - 4);
    trunk.castShadow = true;

    const crown = new THREE.Group();
    for (let leaf = 0; leaf < 6; leaf++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.8, 5), new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.7 }));
      frond.position.y = 5.4;
      frond.rotation.z = 1.1;
      frond.rotation.y = (leaf / 6) * Math.PI * 2;
      crown.add(frond);
    }
    crown.position.set(side * 1.15, 0, zPos - 4);
    scene.add(trunk, crown);
    palmCrowns.push(crown);
  }

  // Havada Süzülen Ortam Parçacıkları (Kül / Ateş Böcekleri)
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(450);
  for (let i = 0; i < 450; i += 3) {
    emberPos[i] = (Math.random() - 0.5) * 32;
    emberPos[i + 1] = Math.random() * 10;
    emberPos[i + 2] = 8 - Math.random() * 55;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffb703, size: 0.16 }));
  scene.add(embers);

  // 1. Şahıs Silahlar: Sağ Elde Mızrak, Sol Elde Taş Sapanı
  const fpWeapons = new THREE.Group();
  const spearGroup = new THREE.Group();
  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 1.9, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  spearShaft.rotation.x = Math.PI / 2;
  const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
  spearTip.rotation.x = -Math.PI / 2;
  spearTip.position.z = -1.1;
  spearGroup.add(spearShaft, spearTip);
  spearGroup.position.set(0.6, -0.38, -0.8);

  const slingGroup = new THREE.Group();
  const slingHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.38, 8), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
  const slingForkL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.28, 6), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
  slingForkL.position.set(-0.09, 0.24, 0);
  slingForkL.rotation.z = 0.42;
  const slingForkR = slingForkL.clone();
  slingForkR.position.set(0.09, 0.24, 0);
  slingForkR.rotation.z = -0.42;
  const loadedStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
  loadedStone.position.set(0, 0.27, 0);
  slingGroup.add(slingHandle, slingForkL, slingForkR, loadedStone);
  slingGroup.position.set(-0.6, -0.4, -0.8);

  fpWeapons.add(spearGroup, slingGroup);
  camera.add(fpWeapons);
  scene.add(camera);

  // Boss Fight İçin 3D Anime Karakteri
  const playerAvatar = create3DAnimeCharacter(state.selectedChar, isOverdrive);
  playerAvatar.visible = false;
  scene.add(playerAvatar);

  let level = 1, kills = 0, killsNeeded = 10, score = 0, hp = 3;
  let isBossMode = false, bossMesh = null, bossHp = 100, bossMaxHp = 100;
  let isGameOver = false, lastShotTime = 0, shotToggle = false;
  const fireCooldown = isOverdrive ? 110 : (state.selectedChar === 'nova' ? 180 : 250);

  const dinosaurs = [], projectiles = [], bossRocks = [], shards = [];

  if (isOverdrive) setTimeout(() => { isOverdrive = false; }, 10000);

  function spawnBurst(pos, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color }));
      p.position.copy(pos);
      p.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.32, Math.random() * 0.28, (Math.random() - 0.5) * 0.32);
      p.userData.life = 25;
      scene.add(p);
      shards.push(p);
    }
  }

  // Detaylı Anatomik 3D Dinozor Oluşturucu (Bacaklı, Çeneli, Pullu Derili)
  function spawnDinosaur() {
    const dino = new THREE.Group();
    const isRaptor = Math.random() > 0.35;
    const dinoMat = new THREE.MeshStandardMaterial({
      map: textures.scaleTex,
      bumpMap: textures.scaleTex,
      bumpScale: 0.06,
      color: isRaptor ? 0x65a30d : 0xb45309,
      roughness: 0.65
    });

    // Kaslı Gövde & Boyun
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(isRaptor ? 0.45 : 0.72, isRaptor ? 1.1 : 1.4, 8, 12), dinoMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 1.15;
    torso.castShadow = true;

    // Uzun Kuyruk
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.9, 8), dinoMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 1.2, -1.6);

    // Kafa ve Keskin Dişli Çene
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.95), dinoMat);
    skull.position.set(0, 1.65, 1.05);
    skull.castShadow = true;

    const toothMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let t = -1; t <= 1; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(t * 0.18, 1.35, 1.35);
      dino.add(tooth);
    }

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    eyeL.position.set(-0.33, 1.75, 1.1);
    const eyeR = eyeL.clone();
    eyeR.position.set(0.33, 1.75, 1.1);

    // Hareketli Bacaklar
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.3), dinoMat);
    legL.position.set(-0.4, 0.45, 0.1);
    const legR = legL.clone();
    legR.position.set(0.4, 0.45, 0.1);

    dino.add(torso, tail, skull, eyeL, eyeR, legL, legR);

    if (!isRaptor) {
      const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 6), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      horn1.rotation.x = Math.PI / 2;
      horn1.position.set(-0.24, 1.85, 1.75);
      const horn2 = horn1.clone();
      horn2.position.set(0.24, 1.85, 1.75);
      dino.add(horn1, horn2);
    }

    dino.position.set((Math.random() - 0.5) * 18, 0, -34);
    dino.userData = {
      hp: isRaptor ? 1 : 2,
      speed: (isRaptor ? 0.12 : 0.08) * diff.speedMult * (1 + (level - 1) * 0.15),
      legL, legR
    };
    scene.add(dino);
    dinosaurs.push(dino);
  }

  // Dev 3D T-REX BOSS (Detaylı Pullu Deri, Sırt Dikenleri, Dev Çene)
  function startTRexBossFight() {
    isBossMode = true;
    sound.playExplosion();
    dinosaurs.forEach(d => scene.remove(d));
    dinosaurs.length = 0;

    fpWeapons.visible = false;
    playerAvatar.visible = true;
    playerAvatar.position.set(0, 0, 7);

    bossMaxHp = (14 + level * 6) * diff.rewardMult;
    bossHp = bossMaxHp;
    document.getElementById('boss-hud').style.display = 'block';
    document.getElementById('crosshair').style.display = 'none';
    document.getElementById('fps-up').style.display = 'inline-block';
    document.getElementById('fps-down').style.display = 'inline-block';
    updateBossHud();

    bossMesh = new THREE.Group();
    const rexMat = new THREE.MeshStandardMaterial({
      map: textures.scaleTex,
      bumpMap: textures.scaleTex,
      bumpScale: 0.12,
      color: 0xb91c1c,
      roughness: 0.55
    });

    const rexBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.45, 2.8, 10, 14), rexMat);
    rexBody.rotation.x = Math.PI / 2.3;
    rexBody.position.y = 2.6;
    rexBody.castShadow = true;

    const rexHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 2.5), rexMat);
    rexHead.position.set(0, 4.1, 2.2);
    rexHead.castShadow = true;

    // Sırt Dikenleri
    for (let s = 0; s < 5; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 5), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
      spike.position.set(0, 3.8 - s * 0.35, 0.8 - s * 0.9);
      spike.rotation.x = -0.4;
      bossMesh.add(spike);
    }

    const rexTail = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5.2, 8), rexMat);
    rexTail.rotation.x = -Math.PI / 2;
    rexTail.position.set(0, 2.2, -3.8);

    const bEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    bEyeL.position.set(-0.96, 4.4, 2.5);
    const bEyeR = bEyeL.clone();
    bEyeR.position.set(0.96, 4.4, 2.5);

    bossMesh.add(rexBody, rexHead, rexTail, bEyeL, bEyeR);
    bossMesh.position.set(0, 0, -10);
    scene.add(bossMesh);
  }

  function updateBossHud() {
    const pct = Math.max(0, Math.round((bossHp / bossMaxHp) * 100));
    document.getElementById('boss-hp-bar').style.width = `${pct}%`;
    document.getElementById('boss-hp-text').textContent = `${pct}%`;
  }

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

  const raycaster = new THREE.Raycaster();
  function fireWeapon(e) {
    if (isGameOver) return;
    const now = performance.now();
    if (now - lastShotTime < fireCooldown) return;
    lastShotTime = now;

    shotToggle = !shotToggle;
    sound.playLaser();

    if (!isBossMode) {
      if (shotToggle) {
        spearGroup.position.z = -1.3;
        setTimeout(() => { spearGroup.position.z = -0.8; }, 100);
      } else {
        slingGroup.position.z = -1.1;
        setTimeout(() => { slingGroup.position.z = -0.8; }, 100);
      }

      const projMesh = shotToggle
        ? new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.3, 6), new THREE.MeshBasicMaterial({ color: level > 1 ? 0xff4500 : 0xfef08a }))
        : new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
      if (shotToggle) projMesh.rotation.x = -Math.PI / 2;

      projMesh.position.copy(camera.position);
      projMesh.position.y -= 0.2;
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      projMesh.userData = { vel: dir.multiplyScalar(1.0), life: 45 };
      scene.add(projMesh);
      projectiles.push(projMesh);

      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hits = raycaster.intersectObjects(dinosaurs, true);
      if (hits.length > 0) {
        let hitDino = hits[0].object;
        while (hitDino.parent && !dinosaurs.includes(hitDino)) hitDino = hitDino.parent;
        if (dinosaurs.includes(hitDino)) {
          hitDino.userData.hp -= (isOverdrive ? 5 : 1);
          spawnBurst(hits[0].point, 0xffd700, 8);
          if (hitDino.userData.hp <= 0) {
            sound.playExplosion();
            spawnBurst(hitDino.position, 0xef4444, 16);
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
        ? new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.5, 6), new THREE.MeshBasicMaterial({ color: 0xffd700 }))
        : new THREE.Mesh(new THREE.DodecahedronGeometry(0.25), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      if (shotToggle) projMesh.rotation.x = -Math.PI / 2;

      projMesh.position.copy(playerAvatar.position).add(new THREE.Vector3(0, 1.1, 0));
      projMesh.userData = { vel: aimDir.multiplyScalar(0.6), life: 65, dmg: isOverdrive ? 3 : 1, isBossShot: true };
      scene.add(projMesh);
      projectiles.push(projMesh);
    }
  }

  renderer.domElement.addEventListener('pointerdown', fireWeapon);

  const spawnInterval = setInterval(() => {
    if (!isGameOver && !isBossMode) spawnDinosaur();
  }, Math.max(700, 1450 / diff.speedMult));

  const bossAttackInterval = setInterval(() => {
    if (isGameOver || !isBossMode || !bossMesh) return;
    sound.playExplosion();
    for (let k = -1; k <= 1; k++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7), new THREE.MeshBasicMaterial({ color: 0xff4500 }));
      rock.position.copy(bossMesh.position).add(new THREE.Vector3(0, 1.3, 1.6));
      const toPlayer = new THREE.Vector3().subVectors(playerAvatar.position, bossMesh.position).setY(0).normalize();
      toPlayer.x += k * 0.25;
      rock.userData = { vel: toPlayer.normalize().multiplyScalar(0.19 * diff.speedMult), life: 130 };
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

  let animId, tick = 0;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.06;

    torchFlames.forEach((f, idx) => { f.scale.y = 0.85 + Math.sin(tick * 3 + idx) * 0.25; });
    palmCrowns.forEach((c, idx) => { c.rotation.z = Math.sin(tick * 0.8 + idx) * 0.05; });
    embers.position.y = Math.sin(tick * 0.5) * 0.4;

    for (let i = shards.length - 1; i >= 0; i--) {
      shards[i].position.add(shards[i].userData.vel);
      shards[i].userData.life--;
      if (shards[i].userData.life <= 0) { scene.remove(shards[i]); shards.splice(i, 1); }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.position.add(p.userData.vel);
      p.userData.life--;

      if (p.userData.isBossShot && bossMesh && p.position.distanceTo(bossMesh.position.clone().setY(1.2)) < 2.8) {
        bossHp -= p.userData.dmg;
        sound.playHit(4);
        spawnBurst(p.position, 0xffd700, 12);
        scene.remove(p);
        projectiles.splice(i, 1);
        updateBossHud();

        if (bossHp <= 0) {
          sound.playWin();
          spawnBurst(bossMesh.position, 0xff4500, 35);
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

      if (p.userData.life <= 0) { scene.remove(p); projectiles.splice(i, 1); }
    }

    if (!isBossMode) {
      let moveX = 0;
      if (keys['KeyA'] || keys['ArrowLeft'] || touchMove.left) moveX -= 0.16;
      if (keys['KeyD'] || keys['ArrowRight'] || touchMove.right) moveX += 0.16;

      camera.position.x = THREE.MathUtils.clamp(camera.position.x + moveX, -9.5, 9.5);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.75 + Math.sin(tick * 2) * 0.03, 0.15);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, 8, 0.1);

      for (let i = dinosaurs.length - 1; i >= 0; i--) {
        const d = dinosaurs[i];
        d.position.z += d.userData.speed;
        d.userData.legL.rotation.x = Math.sin(tick * 4 + i) * 0.6;
        d.userData.legR.rotation.x = -Math.sin(tick * 4 + i) * 0.6;

        if (d.position.z >= 7.0 && Math.abs(d.position.x - camera.position.x) < 1.4) {
          sound.playExplosion();
          spawnBurst(d.position, 0xff0000, 14);
          scene.remove(d);
          dinosaurs.splice(i, 1);

          if (hasShield) { hasShield = false; updateHud(); }
          else {
            hp--;
            updateHud();
            if (hp <= 0) { endFpsGame(); return; }
          }
          continue;
        }
        if (d.position.z > 10) { scene.remove(d); dinosaurs.splice(i, 1); }
      }
    } else {
      camera.position.lerp(new THREE.Vector3(0, 20, 13), 0.08);
      camera.lookAt(0, 0, -1);

      let vx = 0, vz = 0;
      if (keys['KeyA'] || keys['ArrowLeft'] || touchMove.left) vx -= 0.17;
      if (keys['KeyD'] || keys['ArrowRight'] || touchMove.right) vx += 0.17;
      if (keys['KeyW'] || keys['ArrowUp'] || touchMove.up) vz -= 0.17;
      if (keys['KeyS'] || keys['ArrowDown'] || touchMove.down) vz += 0.17;

      playerAvatar.position.x = THREE.MathUtils.clamp(playerAvatar.position.x + vx, -10.5, 10.5);
      playerAvatar.position.z = THREE.MathUtils.clamp(playerAvatar.position.z + vz, -12, 10.5);

      if (vx !== 0 || vz !== 0) {
        playerAvatar.userData.leftLeg.rotation.x = Math.sin(tick * 3.5) * 0.7;
        playerAvatar.userData.rightLeg.rotation.x = -Math.sin(tick * 3.5) * 0.7;
      }

      if (bossMesh) {
        const chaseDir = new THREE.Vector3().subVectors(playerAvatar.position, bossMesh.position).setY(0).normalize();
        bossMesh.position.add(chaseDir.multiplyScalar(0.048 * diff.speedMult));
        bossMesh.rotation.y = Math.atan2(chaseDir.x, chaseDir.z);
        bossMesh.position.y = Math.abs(Math.sin(tick * 1.8)) * 0.35;

        if (bossMesh.position.distanceTo(playerAvatar.position) < 2.3) {
          bossMesh.position.sub(chaseDir.multiplyScalar(28));
          takeBossDamage();
        }
      }

      for (let i = bossRocks.length - 1; i >= 0; i--) {
        const r = bossRocks[i];
        r.position.add(r.userData.vel);
        r.rotation.x += 0.1;
        r.userData.life--;

        if (r.position.distanceTo(playerAvatar.position.clone().setY(1.0)) < 1.15) {
          scene.remove(r);
          bossRocks.splice(i, 1);
          takeBossDamage();
          continue;
        }
        if (r.userData.life <= 0) { scene.remove(r); bossRocks.splice(i, 1); }
      }
    }

    renderer.render(scene, camera);
  }

  function takeBossDamage() {
    sound.playExplosion();
    spawnBurst(playerAvatar.position, 0xff0000, 14);
    if (hasShield) { hasShield = false; updateHud(); }
    else {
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
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #ffd700; padding:28px 46px; border-radius:14px; text-align:center; color:#ffd700; font-size:22px; font-weight:bold; z-index:20;';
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
