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

  // GÖRDÜĞÜN GÖRSELDEKİ GİBİ CANLI PRO-HUD ARAYÜZÜ
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:16px 20px; z-index:10; font-family:Segoe UI, sans-serif;';
  overlay.innerHTML = `
    <!-- ÜST PANEL: Sol Üst Kills Sayacı & Orta Can/İlerleme Barı -->
    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
      <div style="text-shadow:2px 2px 6px rgba(0,0,0,0.85);">
        <div style="font-size:0.85rem; font-weight:800; color:#fef08a; letter-spacing:1px;">DINOSAUR • SEVİYE <span id="lvl-num">1</span></div>
        <div style="font-size:1.45rem; font-weight:900; color:#fff;">KILLS <span id="kills-num" style="color:#ff4d4d;">00/10</span></div>
        <div id="hp-hearts" style="font-size:1rem; margin-top:2px;">❤️❤️❤️</div>
      </div>

      <div style="flex:1; max-width:420px; margin:4px 20px;">
        <div id="bar-label" style="text-align:center; font-size:0.78rem; font-weight:bold; color:#fff; text-shadow:1px 1px 4px #000; margin-bottom:3px;">BÖLÜM İLERLEMESİ</div>
        <div style="width:100%; height:12px; background:rgba(0,0,0,0.65); border:2px solid rgba(255,255,255,0.45); border-radius:10px; overflow:hidden; box-shadow:0 2px 10px rgba(0,0,0,0.5);">
          <div id="top-progress-bar" style="width:0%; height:100%; background:linear-gradient(90deg, #84cc16, #eab308); transition:width 0.2s;"></div>
        </div>
      </div>

      <div style="text-align:right; text-shadow:1px 1px 4px #000;">
        <span id="weapon-badge" style="background:rgba(0,0,0,0.55); border:1px solid #ffd700; padding:5px 12px; border-radius:20px; font-size:0.85rem; font-weight:bold; color:#ffd700;">🗡️ Mızrak & 🪨 Sapan</span>
      </div>
    </div>

    <!-- ORTA NİŞANGAH & TERMAL DÜRBÜN EFEKTİ -->
    <div id="scope-ring" style="display:none; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:230px; height:230px; border-radius:50%; border:6px solid #1e293b; box-shadow:0 0 0 2000px rgba(0,0,0,0.55), inset 0 0 35px rgba(34,197,94,0.65); background:radial-gradient(circle, rgba(34,197,94,0.18) 0%, rgba(20,83,45,0.45) 100%); pointer-events:none;"></div>
    <div id="crosshair" style="align-self:center; font-size:38px; color:#ffffff; text-shadow:0 0 12px #000, 0 0 6px #ffd700; transition:transform 0.08s;">⊕</div>

    <!-- ALT PANEL: Sol Alt Analog Joystick, Orta Silah Seçici, Sağ Alt Aksiyon Butonları -->
    <div style="display:flex; justify-content:space-between; align-items:flex-end;">
      <!-- Sol Alt Sanal Analog Joystick -->
      <div id="joystick-zone" style="pointer-events:auto; width:110px; height:110px; border-radius:50%; background:rgba(255,255,255,0.12); border:2px solid rgba(255,255,255,0.45); backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none;">
        <div id="joystick-knob" style="width:44px; height:44px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none; transition:transform 0.05s;"></div>
      </div>

      <!-- Orta Silah Seçim Kartları -->
      <div style="display:flex; gap:10px; pointer-events:auto; margin-bottom:4px;">
        <button id="btn-w-spear" style="padding:8px 16px; border-radius:8px; background:rgba(180, 83, 9, 0.85); border:2px solid #ffd700; color:#fff; font-weight:bold; cursor:pointer; font-size:0.85rem;">🗡️ MIZRAK</button>
        <button id="btn-w-sling" style="padding:8px 16px; border-radius:8px; background:rgba(30, 41, 59, 0.75); border:1px solid rgba(255,255,255,0.4); color:#fff; font-weight:bold; cursor:pointer; font-size:0.85rem;">🏹 SAPAN</button>
      </div>

      <!-- Sağ Alt Aksiyon Butonları (Dürbün & Büyük Ateş Butonu) -->
      <div style="display:flex; gap:12px; align-items:center; pointer-events:auto;">
        <button id="btn-scope" style="width:58px; height:58px; border-radius:50%; background:rgba(0,0,0,0.55); border:2px solid #22c55e; color:#4ade80; font-size:1.3rem; cursor:pointer; box-shadow:0 4px 12px rgba(0,0,0,0.5);" title="Dürbün Yakınlaştırma">🎯</button>
        <button id="btn-fire" style="width:78px; height:78px; border-radius:50%; background:radial-gradient(circle, #ef4444, #991b1b); border:3px solid #ffffff; color:#fff; font-size:1.7rem; cursor:pointer; box-shadow:0 0 20px rgba(239,68,68,0.7);">🔥</button>
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  const textures = getTextures(state.selectedEra);

  // Gökyüzü Kubbesi (Sky Dome) & Sıcak Atmosfer Sisi
  const skyGeo = new THREE.SphereGeometry(110, 32, 24);
  const skyMat = new THREE.MeshBasicMaterial({ map: textures.skyTex, side: THREE.BackSide });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  const fogColor = state.selectedEra === 'ancient' ? '#d4a373' : era.bgColor;
  scene.fog = new THREE.FogExp2(fogColor, 0.014);

  const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 180);
  camera.position.set(0, 1.75, 9);
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  mount.appendChild(renderer.domElement);

  // Sıcak Gün Işığı + Güneş Halesi (God Ray Glow)
  scene.add(new THREE.HemisphereLight(0xfff3d6, 0x4a2c11, 0.95));

  const sunLight = new THREE.DirectionalLight(0xffdf9e, 2.3);
  sunLight.position.set(-18, 28, -35);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  scene.add(sunLight);

  // Sol Üst Gökyüzünde Parlayan Güneş ve Hale Halkaları
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
  sunDisc.position.set(-22, 24, -75);
  const sunHalo = new THREE.Mesh(new THREE.RingGeometry(4.6, 11, 24), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.32, side: THREE.DoubleSide }));
  sunHalo.position.copy(sunDisc.position);
  sunHalo.lookAt(camera.position);
  scene.add(sunDisc, sunHalo);

  // Savana Zemini
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 110),
    new THREE.MeshStandardMaterial({ map: textures.groundTex, bumpMap: textures.groundTex, bumpScale: 0.18, roughness: 0.88 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ZEMİNDE RÜZGARDA DALGALANAN 2.500 ADET 3D SAVANA OTU (InstancedMesh)
  const grassCount = 2500;
  const bladeGeo = new THREE.ConeGeometry(0.08, 0.85, 3);
  bladeGeo.translate(0, 0.42, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: state.selectedEra === 'ancient' ? 0xb45309 : 0x0284c7,
    emissive: state.selectedEra === 'ancient' ? 0x451a03 : 0x0c4a6e,
    emissiveIntensity: 0.25,
    roughness: 0.8
  });
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < grassCount; i++) {
    dummy.position.set((Math.random() - 0.5) * 44, 0, 11 - Math.random() * 62);
    dummy.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI, (Math.random() - 0.5) * 0.25);
    const s = 0.6 + Math.random() * 1.1;
    dummy.scale.set(s, s * (0.8 + Math.random() * 0.8), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(grassMesh);

  // Uzaktaki Kanyon Kayalıkları ve Antik Tapınak Harabeleri
  for (let c = -3; c <= 3; c++) {
    const cliffH = 8 + Math.random() * 10;
    const cliff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(9, 1),
      new THREE.MeshStandardMaterial({ map: textures.stoneTex, roughness: 0.9 })
    );
    cliff.scale.set(1.6, cliffH / 8, 1.2);
    cliff.position.set(c * 16, cliffH * 0.35, -62 - Math.abs(c) * 3);
    scene.add(cliff);
  }

  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -14 : 14;
    const zPos = 4 - Math.floor(i / 2) * 11;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 6.5, 10),
      new THREE.MeshStandardMaterial({ map: textures.stoneTex, bumpMap: textures.stoneTex, bumpScale: 0.08 })
    );
    pillar.position.set(side, 3.25, zPos);
    pillar.castShadow = true;
    scene.add(pillar);
  }

  // Gökyüzünde Süzülen Pterosaur (Uçan Dinozor) Sürüsü
  const flyers = [];
  for (let f = 0; f < 5; f++) {
    const bird = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), new THREE.MeshStandardMaterial({ color: 0x451a03 }));
    bBody.rotation.x = Math.PI / 2;
    const wL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.35), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    wL.position.x = -0.55;
    const wR = wL.clone();
    wR.position.x = 0.55;
    bird.add(bBody, wL, wR);
    bird.position.set((Math.random() - 0.5) * 35, 12 + Math.random() * 6, -20 - f * 8);
    bird.userData = { wL, wR, speed: 0.08 + Math.random() * 0.05 };
    scene.add(bird);
    flyers.push(bird);
  }

  // 1. Şahıs Silahlar: Detaylı Çakmaktaşı Mızrak & Deri Sapan
  const fpWeapons = new THREE.Group();
  const spearGroup = new THREE.Group();
  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 2.0, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  spearShaft.rotation.x = Math.PI / 2;
  const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
  spearTip.rotation.x = -Math.PI / 2;
  spearTip.position.z = -1.15;
  spearGroup.add(spearShaft, spearTip);
  spearGroup.position.set(0.58, -0.36, -0.8);

  const slingGroup = new THREE.Group();
  const slingHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
  const slingForkL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
  slingForkL.position.set(-0.09, 0.25, 0);
  slingForkL.rotation.z = 0.42;
  const slingForkR = slingForkL.clone();
  slingForkR.position.set(0.09, 0.25, 0);
  slingForkR.rotation.z = -0.42;
  slingGroup.add(slingHandle, slingForkL, slingForkR);
  slingGroup.position.set(-0.58, -0.38, -0.8);

  fpWeapons.add(spearGroup, slingGroup);
  camera.add(fpWeapons);
  scene.add(camera);

  const playerAvatar = create3DAnimeCharacter(state.selectedChar, isOverdrive);
  playerAvatar.visible = false;
  scene.add(playerAvatar);

  let level = 1, kills = 0, killsNeeded = 10, score = 0, hp = 3;
  let isBossMode = false, bossMesh = null, bossHp = 100, bossMaxHp = 100;
  let isGameOver = false, lastShotTime = 0, activeWeapon = 'spear', isScoped = false;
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

  // GÖRSELDEKİ GİBİ AÇILIR ÇENELİ, SIRT DİKENLİ, KASLI DİNOZOR MODELİ
  function spawnDinosaur() {
    const dino = new THREE.Group();
    const isRaptor = Math.random() > 0.35;
    const dinoMat = new THREE.MeshStandardMaterial({
      map: textures.scaleTex,
      bumpMap: textures.scaleTex,
      bumpScale: 0.09,
      color: isRaptor ? 0x8c7355 : 0x6b533b,
      roughness: 0.6
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(isRaptor ? 0.52 : 0.8, isRaptor ? 1.3 : 1.7, 10, 14), dinoMat);
    torso.rotation.x = Math.PI / 2.2;
    torso.position.y = 1.35;
    torso.castShadow = true;

    // Sırt Dikenleri
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 4), new THREE.MeshStandardMaterial({ color: 0x3d2b1f }));
      sp.position.set(0, 1.9 - s * 0.1, 0.4 - s * 0.35);
      sp.rotation.x = -0.3;
      dino.add(sp);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.3, 8), dinoMat);
    tail.rotation.x = -Math.PI / 2.1;
    tail.position.set(0, 1.3, -1.8);

    // Üst Kafa ve Açılıp Kapanan Alt Çene (Kızıl Ağız İçi + Keskin Dişler)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.95, 1.15);

    const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 1.05), dinoMat);
    upperJaw.position.y = 0.15;
    const mouthInner = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.85), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.95), dinoMat);
    lowerJaw.position.y = -0.18;
    lowerJaw.rotation.x = 0.35; // Kükreyen açık çene

    const toothMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    for (let t = -2; t <= 2; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(t * 0.12, -0.06, 0.38);
      headGroup.add(tooth);
    }

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    eyeL.position.set(-0.34, 0.24, 0.15);
    const eyeR = eyeL.clone();
    eyeR.position.set(0.34, 0.24, 0.15);

    headGroup.add(upperJaw, mouthInner, lowerJaw, eyeL, eyeR);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 0.36), dinoMat);
    legL.position.set(-0.45, 0.52, 0.1);
    const legR = legL.clone();
    legR.position.set(0.45, 0.52, 0.1);

    dino.add(torso, tail, headGroup, legL, legR);
    dino.position.set((Math.random() - 0.5) * 18, 0, -36);
    dino.userData = {
      hp: isRaptor ? 1 : 2,
      speed: (isRaptor ? 0.125 : 0.085) * diff.speedMult * (1 + (level - 1) * 0.15),
      legL, legR, lowerJaw
    };
    scene.add(dino);
    dinosaurs.push(dino);
  }

  // DEV T-REX BOSS FIGHT (ÜSTTEN GÖRÜNÜM)
  function startTRexBossFight() {
    isBossMode = true;
    isScoped = false;
    document.getElementById('scope-ring').style.display = 'none';
    camera.fov = 62;
    camera.updateProjectionMatrix();

    sound.playExplosion();
    dinosaurs.forEach(d => scene.remove(d));
    dinosaurs.length = 0;

    fpWeapons.visible = false;
    playerAvatar.visible = true;
    playerAvatar.position.set(0, 0, 8);

    bossMaxHp = (14 + level * 6) * diff.rewardMult;
    bossHp = bossMaxHp;
    document.getElementById('bar-label').textContent = '🦖 DEV T-REX BOSS CANI';
    document.getElementById('top-progress-bar').style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
    document.getElementById('crosshair').style.display = 'none';
    updateTopBar();

    bossMesh = new THREE.Group();
    const rexMat = new THREE.MeshStandardMaterial({
      map: textures.scaleTex, bumpMap: textures.scaleTex, bumpScale: 0.14, color: 0x7c583c, roughness: 0.55
    });

    const rexBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 3.0, 10, 14), rexMat);
    rexBody.rotation.x = Math.PI / 2.3;
    rexBody.position.y = 2.7;
    rexBody.castShadow = true;

    const rexHead = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 2.6), rexMat);
    rexHead.position.set(0, 4.3, 2.3);
    const rexJaw = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 2.3), rexMat);
    rexJaw.position.set(0, 3.3, 2.2);
    rexJaw.rotation.x = 0.4;
    const rexMouth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 2.0), new THREE.MeshBasicMaterial({ color: 0xb91c1c }));
    rexMouth.position.set(0, 3.7, 2.2);

    const rexTail = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.5, 8), rexMat);
    rexTail.rotation.x = -Math.PI / 2;
    rexTail.position.set(0, 2.2, -3.9);

    bossMesh.add(rexBody, rexHead, rexJaw, rexMouth, rexTail);
    bossMesh.position.set(0, 0, -10);
    scene.add(bossMesh);
  }

  function updateTopBar() {
    document.getElementById('lvl-num').textContent = level;
    document.getElementById('kills-num').textContent = `${String(kills).padStart(2, '0')}/${killsNeeded}`;
    document.getElementById('hp-hearts').textContent = '❤️'.repeat(Math.max(0, hp)) + (hasShield ? ' 🛡️' : '');

    if (!isBossMode) {
      const pct = Math.min(100, Math.round((kills / killsNeeded) * 100));
      document.getElementById('top-progress-bar').style.width = `${pct}%`;
    } else {
      const pct = Math.max(0, Math.round((bossHp / bossMaxHp) * 100));
      document.getElementById('top-progress-bar').style.width = `${pct}%`;
    }
  }

  // SANAL ANALOG JOYSTICK VE KLAVYE KONTROLLERİ
  const keys = {};
  const joyVec = { x: 0, y: 0 };
  window.addEventListener('keydown', (e) => { keys[e.code] = true; });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  let joyActive = false;

  const updateJoystick = (clientX, clientY) => {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (clientX - cx) / (rect.width / 2);
    let dy = (clientY - cy) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    joyVec.x = dx;
    joyVec.y = dy;
    joyKnob.style.transform = `translate(${dx * 32}px, ${dy * 32}px)`;
  };

  joyZone.addEventListener('pointerdown', (e) => { joyActive = true; updateJoystick(e.clientX, e.clientY); });
  window.addEventListener('pointermove', (e) => { if (joyActive) updateJoystick(e.clientX, e.clientY); });
  window.addEventListener('pointerup', () => {
    joyActive = false;
    joyVec.x = 0; joyVec.y = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  });

  // Silah Değiştirme & Termal Dürbün Butonları
  document.getElementById('btn-w-spear').onclick = () => {
    activeWeapon = 'spear';
    document.getElementById('btn-w-spear').style.border = '2px solid #ffd700';
    document.getElementById('btn-w-sling').style.border = '1px solid rgba(255,255,255,0.4)';
  };
  document.getElementById('btn-w-sling').onclick = () => {
    activeWeapon = 'sling';
    document.getElementById('btn-w-sling').style.border = '2px solid #ffd700';
    document.getElementById('btn-w-spear').style.border = '1px solid rgba(255,255,255,0.4)';
  };
  document.getElementById('btn-scope').onclick = () => {
    if (isBossMode) return;
    isScoped = !isScoped;
    document.getElementById('scope-ring').style.display = isScoped ? 'block' : 'none';
    camera.fov = isScoped ? 36 : 62;
    camera.updateProjectionMatrix();
  };

  // Nişan Alma & Ateş Etme
  const mouseNdc = new THREE.Vector2(0, 0);
  let lastTouchX = null, lastTouchY = null; renderer.domElement.addEventListener('touchstart', (e) => { if (e.touches.length > 0) { lastTouchX = e.touches[0].clientX; lastTouchY = e.touches[0].clientY; } }, { passive: true }); renderer.domElement.addEventListener('touchmove', (e) => { if (!isBossMode && e.touches.length > 0 && lastTouchX !== null) { const dx = e.touches[0].clientX - lastTouchX; const dy = e.touches[0].clientY - lastTouchY; lastTouchX = e.touches[0].clientX; lastTouchY = e.touches[0].clientY; camera.rotation.y = THREE.MathUtils.clamp(camera.rotation.y - dx * 0.0045, -0.85, 0.85); camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - dy * 0.0035, -0.45, 0.45); } }, { passive: true }); renderer.domElement.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return;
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

    sound.playLaser();
    const isSpear = activeWeapon === 'spear';

    if (!isBossMode) {
      if (isSpear) {
        spearGroup.position.z = -1.35;
        setTimeout(() => { spearGroup.position.z = -0.8; }, 100);
      } else {
        slingGroup.position.z = -1.15;
        setTimeout(() => { slingGroup.position.z = -0.8; }, 100);
      }

      const projMesh = isSpear
        ? new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.35, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }))
        : new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      if (isSpear) projMesh.rotation.x = -Math.PI / 2;

      projMesh.position.copy(camera.position).add(new THREE.Vector3(0, -0.18, 0));
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      projMesh.userData = { vel: dir.multiplyScalar(1.05), life: 45 };
      scene.add(projMesh);
      projectiles.push(projMesh);

      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hits = raycaster.intersectObjects(dinosaurs, true);
      if (hits.length > 0) {
        let hitDino = hits[0].object;
        while (hitDino.parent && !dinosaurs.includes(hitDino)) hitDino = hitDino.parent;
        if (dinosaurs.includes(hitDino)) {
          hitDino.userData.hp -= (isOverdrive ? 5 : (isSpear ? 1 : 1.5));
          spawnBurst(hits[0].point, 0xffd700, 9);
          if (hitDino.userData.hp <= 0) {
            sound.playExplosion();
            spawnBurst(hitDino.position, 0xef4444, 18);
            scene.remove(hitDino);
            dinosaurs.splice(dinosaurs.indexOf(hitDino), 1);
            kills++;
            score += 35 * diff.rewardMult;
            updateTopBar();
            if (kills >= killsNeeded) startTRexBossFight();
          }
        }
      }
    } else {
      const rect = renderer.domElement.getBoundingClientRect();
      if (e && e.clientX) {
        mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }
      raycaster.setFromCamera(mouseNdc, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
      const targetPoint = new THREE.Vector3();
      raycaster.ray.intersectPlane(plane, targetPoint);

      const aimDir = targetPoint ? targetPoint.sub(playerAvatar.position).setY(0).normalize() : new THREE.Vector3(0, 0, -1);
      playerAvatar.rotation.y = Math.atan2(-aimDir.x, -aimDir.z);

      const projMesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 6), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
      projMesh.rotation.x = -Math.PI / 2;
      projMesh.position.copy(playerAvatar.position).add(new THREE.Vector3(0, 1.1, 0));
      projMesh.userData = { vel: aimDir.multiplyScalar(0.65), life: 65, dmg: isOverdrive ? 3 : 1, isBossShot: true };
      scene.add(projMesh);
      projectiles.push(projMesh);
    }
  }

  renderer.domElement.addEventListener('pointerdown', fireWeapon);
  document.getElementById('btn-fire').onpointerdown = () => fireWeapon(null);

  const spawnInterval = setInterval(() => {
    if (!isGameOver && !isBossMode) spawnDinosaur();
  }, Math.max(700, 1450 / diff.speedMult));

  const bossAttackInterval = setInterval(() => {
    if (isGameOver || !isBossMode || !bossMesh) return;
    sound.playExplosion();
    for (let k = -1; k <= 1; k++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72), new THREE.MeshBasicMaterial({ color: 0xff4500 }));
      rock.position.copy(bossMesh.position).add(new THREE.Vector3(0, 1.3, 1.6));
      const toPlayer = new THREE.Vector3().subVectors(playerAvatar.position, bossMesh.position).setY(0).normalize();
      toPlayer.x += k * 0.25;
      rock.userData = { vel: toPlayer.normalize().multiplyScalar(0.19 * diff.speedMult), life: 130 };
      scene.add(rock);
      bossRocks.push(rock);
    }
  }, Math.max(1300, 2400 / diff.speedMult));

  updateTopBar();

  let animId, tick = 0;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.06;

    // Gökyüzündeki Pterosaur kuşlarının kanat çırpması
    flyers.forEach((f, idx) => {
      f.position.x += f.userData.speed;
      if (f.position.x > 28) f.position.x = -28;
      f.userData.wL.rotation.z = Math.sin(tick * 4 + idx) * 0.45;
      f.userData.wR.rotation.z = -Math.sin(tick * 4 + idx) * 0.45;
    });

    for (let i = shards.length - 1; i >= 0; i--) {
      shards[i].position.add(shards[i].userData.vel);
      shards[i].userData.life--;
      if (shards[i].userData.life <= 0) { scene.remove(shards[i]); shards.splice(i, 1); }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.position.add(p.userData.vel);
      p.userData.life--;

      if (p.userData.isBossShot && bossMesh && p.position.distanceTo(bossMesh.position.clone().setY(1.2)) < 2.9) {
        bossHp -= p.userData.dmg;
        sound.playHit(4);
        spawnBurst(p.position, 0xffd700, 12);
        scene.remove(p);
        projectiles.splice(i, 1);
        updateTopBar();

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
          score += 300 * diff.rewardMult;
          hp = Math.min(3, hp + 1);

          playerAvatar.visible = false;
          fpWeapons.visible = true;
          document.getElementById('bar-label').textContent = 'BÖLÜM İLERLEMESİ';
          document.getElementById('top-progress-bar').style.background = 'linear-gradient(90deg, #84cc16, #eab308)';
          document.getElementById('crosshair').style.display = 'block';
          updateTopBar();
        }
        continue;
      }

      if (p.userData.life <= 0) { scene.remove(p); projectiles.splice(i, 1); }
    }

    if (!isBossMode) {
      let moveX = joyVec.x * 0.18;
      if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 0.17;
      if (keys['KeyD'] || keys['ArrowRight']) moveX += 0.17;

      camera.position.x = THREE.MathUtils.clamp(camera.position.x + moveX, -10.5, 10.5);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.75 + Math.sin(tick * 2) * 0.03, 0.15);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, 9, 0.1);

      for (let i = dinosaurs.length - 1; i >= 0; i--) {
        const d = dinosaurs[i];
        d.position.z += d.userData.speed;
        d.userData.legL.rotation.x = Math.sin(tick * 4.5 + i) * 0.65;
        d.userData.legR.rotation.x = -Math.sin(tick * 4.5 + i) * 0.65;
        d.userData.lowerJaw.rotation.x = 0.25 + Math.abs(Math.sin(tick * 3 + i)) * 0.28;

        if (d.position.z >= 7.8 && Math.abs(d.position.x - camera.position.x) < 1.45) {
          sound.playExplosion();
          spawnBurst(d.position, 0xff0000, 15);
          scene.remove(d);
          dinosaurs.splice(i, 1);

          if (hasShield) { hasShield = false; updateTopBar(); }
          else {
            hp--;
            updateTopBar();
            if (hp <= 0) { endFpsGame(); return; }
          }
          continue;
        }
        if (d.position.z > 11) { scene.remove(d); dinosaurs.splice(i, 1); }
      }
    } else {
      camera.position.lerp(new THREE.Vector3(0, 21, 14), 0.08);
      camera.lookAt(0, 0, -1);

      let vx = joyVec.x * 0.19;
      let vz = joyVec.y * 0.19;
      if (keys['KeyA'] || keys['ArrowLeft']) vx -= 0.18;
      if (keys['KeyD'] || keys['ArrowRight']) vx += 0.18;
      if (keys['KeyW'] || keys['ArrowUp']) vz -= 0.18;
      if (keys['KeyS'] || keys['ArrowDown']) vz += 0.18;

      playerAvatar.position.x = THREE.MathUtils.clamp(playerAvatar.position.x + vx, -11.5, 11.5);
      playerAvatar.position.z = THREE.MathUtils.clamp(playerAvatar.position.z + vz, -13, 11.5);

      if (vx !== 0 || vz !== 0) {
        playerAvatar.userData.leftLeg.rotation.x = Math.sin(tick * 3.5) * 0.7;
        playerAvatar.userData.rightLeg.rotation.x = -Math.sin(tick * 3.5) * 0.7;
      }

      if (bossMesh) {
        const chaseDir = new THREE.Vector3().subVectors(playerAvatar.position, bossMesh.position).setY(0).normalize();
        bossMesh.position.add(chaseDir.multiplyScalar(0.05 * diff.speedMult));
        bossMesh.rotation.y = Math.atan2(chaseDir.x, chaseDir.z);
        bossMesh.position.y = Math.abs(Math.sin(tick * 1.8)) * 0.38;

        if (bossMesh.position.distanceTo(playerAvatar.position) < 2.4) {
          bossMesh.position.sub(chaseDir.multiplyScalar(28));
          takeBossDamage();
        }
      }

      for (let i = bossRocks.length - 1; i >= 0; i--) {
        const r = bossRocks[i];
        r.position.add(r.userData.vel);
        r.rotation.x += 0.1;
        r.userData.life--;

        if (r.position.distanceTo(playerAvatar.position.clone().setY(1.0)) < 1.2) {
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
    if (hasShield) { hasShield = false; updateTopBar(); }
    else {
      hp--;
      updateTopBar();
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
    endBox.style.pointerEvents = "auto"; endBox.innerHTML = `🦖 ANTİK AV TAMAMLANDI!<br/><br/>Seviye: ${level} | Skor: ${score} | Altın: +${earnedGold} 🪙<div style="display:flex; gap:10px; justify-content:center; margin-top:16px;"><button onclick="document.getElementById('btn-restart-game').click()" style="padding:10px 18px; border-radius:8px; background:#f59e0b; color:#000; border:none; font-weight:bold; cursor:pointer;">🔄 Tekrar Oyna</button><button onclick="document.getElementById('btn-back-lobby').click()" style="padding:10px 18px; border-radius:8px; background:#ef4444; color:#fff; border:none; font-weight:bold; cursor:pointer;">🚪 Çıkış</button></div>`;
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
