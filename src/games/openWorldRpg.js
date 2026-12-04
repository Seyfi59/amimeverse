import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';
import { getTextures } from '../utils/textureFactory.js';
import { isPS4 } from '../utils/ps4Compat.js';

const WORLD_BIOMES = [
  { name: 'Zümrüt Başlangıç Vadisi', sky: 0x1b2e1e, groundTint: 0xffffff, treeColor: 0x15803d, bossColor: 0xdc2626, monsterColor: 0x7c3aed },
  { name: 'Buzul Kristal Diyarı',    sky: 0x0f2942, groundTint: 0xbae6fd, treeColor: 0x0284c7, bossColor: 0x2563eb, monsterColor: 0x06b6d4 },
  { name: 'Volkanik Gölge Toprakları', sky: 0x3b0d0c, groundTint: 0xfca5a5, treeColor: 0x991b1b, bossColor: 0xf59e0b, monsterColor: 0xe11d48 }
];

export function startOpenWorldRpg(mountId, state, onGameEnd) {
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

  let worldStage = Math.max(1, parseInt(localStorage.getItem('animeverse_rpg_stage') || '1', 10));
  let lives = 3;
  let invulnTimer = 0;

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:12px 16px; z-index:10; font-family:Segoe UI, sans-serif; touch-action:none;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
      <div style="background:rgba(10,12,20,0.85); border:1px solid #ffd700; border-radius:10px; padding:8px 12px; min-width:210px;">
        <div style="display:flex; justify-content:space-between; font-size:0.82rem; font-weight:bold; color:#ffd700;">
          <span id="rpg-lvl">LVL 1 | ❤️❤️❤️</span>
          <span id="rpg-stats">⚔️ 14 | 🛡️ 2</span>
        </div>
        <div style="width:100%; height:10px; background:#222; border-radius:5px; margin-top:5px; overflow:hidden;">
          <div id="rpg-hp-bar" style="width:100%; height:100%; background:linear-gradient(90deg, #ef4444, #22c55e); transition:width 0.2s;"></div>
        </div>
        <div id="rpg-hp-text" style="font-size:0.75rem; color:#cbd5e1; margin-top:2px;">Can: 100 / 100 | Bölge 1</div>
      </div>

      <div style="background:rgba(15,23,42,0.86); border:1px solid #00f3ff; border-radius:10px; padding:8px 14px; max-width:350px;">
        <div id="rpg-biome-title" style="font-size:0.75rem; color:#00f3ff; font-weight:800; letter-spacing:0.5px;">📜 BÖLGE 1 GÖREVİ</div>
        <div id="rpg-quest-text" style="font-size:0.84rem; color:#fff; font-weight:bold; margin-top:2px;">Yaratık avla (0/3)</div>
      </div>

      <div style="pointer-events:auto;">
        <button id="btn-toggle-craft" style="padding:9px 14px; border-radius:10px; background:linear-gradient(135deg, #d97706, #92400e); border:2px solid #ffd700; color:#fff; font-weight:bold; cursor:pointer; font-size:0.85rem; box-shadow:0 4px 12px rgba(0,0,0,0.5);">🎒 Çanta & Craft</button>
      </div>
    </div>

    <div id="rpg-toast" style="align-self:center; background:rgba(0,0,0,0.82); border:1px solid #ffd700; color:#ffd700; padding:6px 16px; border-radius:20px; font-size:0.85rem; font-weight:bold; opacity:0; transition:opacity 0.25s;"></div>

    <div id="craft-modal" style="display:none; pointer-events:auto; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:92%; max-width:460px; background:rgba(12,15,26,0.96); border:2px solid #ffd700; border-radius:16px; padding:18px; z-index:25; box-shadow:0 0 40px rgba(0,0,0,0.9);">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:8px; margin-bottom:12px;">
        <strong style="color:#ffd700; font-size:1.05rem;">⚒️ Envanter & Ekipman Üretimi (Craft)</strong>
        <button id="btn-close-craft" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-weight:bold; cursor:pointer;">✖</button>
      </div>
      <div style="display:flex; gap:10px; justify-content:space-around; background:rgba(255,255,255,0.06); padding:8px; border-radius:8px; margin-bottom:12px; font-size:0.85rem;">
        <span>🪵 Odun: <strong id="mat-wood">0</strong></span>
        <span>💎 Kristal: <strong id="mat-crystal">0</strong></span>
        <span>🌿 Ot: <strong id="mat-herb">0</strong></span>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px; font-size:0.85rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 10px; border-radius:8px;">
          <div><strong>🗡️ Runik Silah Yükselt (+12 Saldırı)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Odun + 1 Kristal</small></div>
          <button id="craft-weapon" style="padding:6px 12px; border-radius:6px; background:#00f3ff; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 10px; border-radius:8px;">
          <div><strong>🛡️ Ejderha Zırhı (+45 Max Can & +4 Zırh)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Kristal + 1 Odun</small></div>
          <button id="craft-armor" style="padding:6px 12px; border-radius:6px; background:#00f3ff; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 10px; border-radius:8px;">
          <div><strong>🧪 Şifa İksiri (+70 Can Yenile)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Şifalı Ot</small></div>
          <button id="craft-potion" style="padding:6px 12px; border-radius:6px; background:#22c55e; color:#000; border:none; font-weight:bold; cursor:pointer;">İç / Üret</button>
        </div>
      </div>
    </div>

    <div style="display:flex; justify-content:space-between; align-items:flex-end;">
      <div id="rpg-joy-zone" style="pointer-events:auto; width:130px; height:130px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid rgba(255,255,255,0.5); backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none;">
        <div id="rpg-joy-knob" style="width:48px; height:48px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none; will-change:transform;"></div>
      </div>

      <div style="display:flex; gap:12px; align-items:center; pointer-events:auto;">
        <button id="btn-rpg-skill" style="width:64px; height:64px; border-radius:50%; background:radial-gradient(circle, #3b82f6, #1d4ed8); border:2px solid #00f3ff; color:#fff; font-size:1.4rem; cursor:pointer; touch-action:none;">⚡</button>
        <button id="btn-rpg-attack" style="width:84px; height:84px; border-radius:50%; background:radial-gradient(circle, #ef4444, #991b1b); border:3px solid #ffd700; color:#fff; font-size:1.8rem; cursor:pointer; box-shadow:0 0 20px rgba(239,68,68,0.7); touch-action:none;">⚔️</button>
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  const textures = getTextures(state.selectedEra);

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 180);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isPS4;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 0.95));
  const dirLight = new THREE.DirectionalLight(0xffe8a3, 1.8);
  dirLight.position.set(18, 32, 18);
  dirLight.castShadow = true;
  scene.add(dirLight);

  const worldGround = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ map: textures.groundTex, bumpMap: textures.groundTex, bumpScale: 0.15, roughness: 0.85 })
  );
  worldGround.rotation.x = -Math.PI / 2;
  worldGround.receiveShadow = true;
  scene.add(worldGround);

  const campFire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.3, 6), new THREE.MeshBasicMaterial({ color: 0xff5400 }));
  campFire.position.set(0, 0.65, 2);
  scene.add(campFire);

  const hero = create3DAnimeCharacter(state.selectedChar, isOverdrive, state.equippedOutfit, state.equippedWeapon);
  hero.position.set(0, 0, 5);
  scene.add(hero);

  const slashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 2.3, 20, 1, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: hero.userData.weaponColor, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  slashRing.rotation.x = -Math.PI / 2;
  slashRing.position.y = 1.0;
  hero.add(slashRing);

  const rpg = {
    level: 1,
    xp: 0,
    hp: 100,
    maxHp: 100,
    atk: isOverdrive ? 26 : 15,
    def: hasShield ? 6 : 2,
    wood: 1,
    crystal: 0,
    herb: 1,
    questStep: 1,
    questKills: 0,
    score: 0
  };

  let mapBoundary = 38;
  const environmentProps = [];
  const lootNodes = [];
  const monsters = [];
  const magicBolts = [];

  function clearGroupList(list) {
    while (list.length > 0) {
      scene.remove(list.pop());
    }
  }

  function showToast(msg) {
    const t = document.getElementById('rpg-toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    setTimeout(() => { if (t) t.style.opacity = '0'; }, 2600);
  }

  function spawnResource(type, x, z) {
    const color = type === 'wood' ? 0xb45309 : (type === 'crystal' ? 0x00f3ff : 0x22c55e);
    const geo = type === 'crystal' ? new THREE.OctahedronGeometry(0.45) : new THREE.DodecahedronGeometry(0.4);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));
    mesh.position.set(x, 0.5, z);
    mesh.userData = { type };
    scene.add(mesh);
    lootNodes.push(mesh);
  }

  // Oyuncu ve Harita Seviyesine Göre Ölçeklenen Canavar Üretici
  function spawnMonster(x, z, isBoss = false) {
    const biome = WORLD_BIOMES[(worldStage - 1) % WORLD_BIOMES.length];
    const group = new THREE.Group();
    const scale = isBoss ? (2.4 + (worldStage - 1) * 0.25) : (0.95 + (worldStage - 1) * 0.1);
    const color = isBoss ? biome.bossColor : biome.monsterColor;

    const body = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75 * scale),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.3, roughness: 0.5 })
    );
    body.position.y = 0.8 * scale;
    body.castShadow = true;

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 0.6 * scale, 5), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    hornL.position.set(-0.4 * scale, 1.45 * scale, 0);
    const hornR = hornL.clone();
    hornR.position.set(0.4 * scale, 1.45 * scale, 0);
    group.add(body, hornL, hornR);

    group.position.set(x, 0, z);
    // Oyuncu seviyesine ve harita aşamasına göre zorlaşan can ve hasar
    const powerScale = 1 + (worldStage - 1) * 0.45 + (rpg.level - 1) * 0.25;
    const maxHp = (isBoss ? 140 : 35) * powerScale * diff.speedMult;

    group.userData = {
      hp: maxHp,
      maxHp,
      isBoss,
      dmg: Math.round((isBoss ? 22 : 10) * powerScale),
      speed: Math.min(0.11, (isBoss ? 0.055 : 0.045) * (1 + (worldStage - 1) * 0.12) * diff.speedMult),
      atkCooldown: 0
    };
    scene.add(group);
    monsters.push(group);
  }

  // YENİ HARİTA / BÖLGE İNŞA EDİCİ (Boss Öldürüldüğünde Daha Büyük Harita & Fazla Canavar Üretir!)
  function buildWorldStage(stage) {
    clearGroupList(environmentProps);
    clearGroupList(lootNodes);
    clearGroupList(monsters);

    const biome = WORLD_BIOMES[(stage - 1) % WORLD_BIOMES.length];
    scene.background = new THREE.Color(biome.sky);
    scene.fog = new THREE.FogExp2(biome.sky, 0.013);
    worldGround.material.color.setHex(biome.groundTint);

    // Her yeni haritada dünya alanı genişler (38 -> 52 -> 68...)
    mapBoundary = Math.min(74, 38 + (stage - 1) * 14);
    hero.position.set(0, 0, 5);
    rpg.questStep = 1;
    rpg.questKills = 0;

    // Yeni Biyom Ağaçları & Kristal Kayalar
    const treeCount = 34 + stage * 10;
    for (let i = 0; i < treeCount; i++) {
      const tx = (Math.random() - 0.5) * (mapBoundary * 1.85);
      const tz = (Math.random() - 0.5) * (mapBoundary * 1.85);
      if (Math.abs(tx) < 6 && Math.abs(tz) < 6) continue;

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
      trunk.position.set(tx, 1.1, tz);
      const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 7), new THREE.MeshStandardMaterial({ color: biome.treeColor }));
      leaves.position.set(tx, 3.2, tz);
      scene.add(trunk, leaves);
      environmentProps.push(trunk, leaves);
    }

    // Haritaya Dağıtılmış Kaynaklar
    const lootCount = 18 + stage * 5;
    for (let i = 0; i < lootCount; i++) {
      const types = ['wood', 'crystal', 'herb'];
      spawnResource(types[i % 3], (Math.random() - 0.5) * (mapBoundary * 1.6), (Math.random() - 0.5) * (mapBoundary * 1.6));
    }

    // Harita Seviyesine Göre Artan Canavar Sayısı
    const monsterCount = 8 + (stage - 1) * 5;
    for (let m = 0; m < monsterCount; m++) {
      const angle = (m / monsterCount) * Math.PI * 2;
      const dist = 14 + Math.random() * (mapBoundary - 16);
      spawnMonster(Math.cos(angle) * dist, Math.sin(angle) * dist, false);
    }

    // Kuzey Tapınağı Bölüm Boss'u
    spawnMonster(0, -(mapBoundary - 8), true);
    updateRpgHud();
    showToast(`🗺️ BÖLGE ${stage}: ${biome.name.toUpperCase()} AÇILDI!`);
  }

  function updateRpgHud() {
    const hearts = '❤️'.repeat(Math.max(0, lives));
    document.getElementById('rpg-lvl').textContent = `LVL ${rpg.level} | ${hearts}`;
    document.getElementById('rpg-stats').textContent = `⚔️ ${rpg.atk} | 🛡️ ${rpg.def}`;
    const hpPct = Math.max(0, Math.min(100, (rpg.hp / rpg.maxHp) * 100));
    document.getElementById('rpg-hp-bar').style.width = `${hpPct}%`;
    document.getElementById('rpg-hp-text').textContent = `Can: ${Math.ceil(rpg.hp)}/${rpg.maxHp} | Harita ${worldStage}`;

    document.getElementById('mat-wood').textContent = rpg.wood;
    document.getElementById('mat-crystal').textContent = rpg.crystal;
    document.getElementById('mat-herb').textContent = rpg.herb;

    const biome = WORLD_BIOMES[(worldStage - 1) % WORLD_BIOMES.length];
    document.getElementById('rpg-biome-title').textContent = `📜 BÖLGE ${worldStage}: ${biome.name}`;

    const qEl = document.getElementById('rpg-quest-text');
    const reqKills = 3 + (worldStage - 1) * 2;
    if (rpg.questStep === 1) qEl.textContent = `1. Görev: Bölge Yaratığı Avla (${rpg.questKills}/${reqKills})`;
    else if (rpg.questStep === 2) qEl.textContent = `2. Görev: Çanta'dan Ekipman Üret (Craft)`;
    else qEl.textContent = `3. Görev: Kuzeydeki Bölge ${worldStage} Boss'unu Yen!`;
  }

  const craftModal = document.getElementById('craft-modal');
  document.getElementById('btn-toggle-craft').onclick = () => {
    craftModal.style.display = craftModal.style.display === 'none' ? 'block' : 'none';
    updateRpgHud();
  };
  document.getElementById('btn-close-craft').onclick = () => { craftModal.style.display = 'none'; };

  document.getElementById('craft-weapon').onclick = () => {
    if (rpg.wood >= 2 && rpg.crystal >= 1) {
      rpg.wood -= 2; rpg.crystal -= 1;
      rpg.atk += 12;
      sound.playWin();
      showToast('🗡️ Runik Silah Yükseltildi! (+12 Saldırı)');
      if (rpg.questStep === 2) { rpg.questStep = 3; rpg.score += 150; }
      updateRpgHud();
    } else showToast('⚠️ Yetersiz malzeme! (2 Odun, 1 Kristal)');
  };

  document.getElementById('craft-armor').onclick = () => {
    if (rpg.crystal >= 2 && rpg.wood >= 1) {
      rpg.crystal -= 2; rpg.wood -= 1;
      rpg.maxHp += 45; rpg.hp = rpg.maxHp; rpg.def += 4;
      sound.playWin();
      showToast('🛡️ Ejderha Zırhı Kuşanıldı! (+45 Can, +4 Zırh)');
      if (rpg.questStep === 2) { rpg.questStep = 3; rpg.score += 150; }
      updateRpgHud();
    } else showToast('⚠️ Yetersiz malzeme! (2 Kristal, 1 Odun)');
  };

  document.getElementById('craft-potion').onclick = () => {
    if (rpg.herb >= 2) {
      rpg.herb -= 2;
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 70);
      sound.playCoin();
      showToast('🧪 Şifa İksiri İçildi! (+70 Can)');
      updateRpgHud();
    } else showToast('⚠️ Yetersiz Şifalı Ot! (2 Ot gerekli)');
  };

  // Yüksek Hassasiyetli Dinamik 360° Joystick
  const keys = {};
  const joyVec = { x: 0, y: 0 };
  const onKeyDown = (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') performAttack();
    if (e.code === 'ShiftLeft' || e.code === 'KeyE') performSpecialSkill();
  };
  const onKeyUp = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const joyZone = document.getElementById('rpg-joy-zone');
  const joyKnob = document.getElementById('rpg-joy-knob');
  let joyTouchId = null;
  let originX = 0, originY = 0;

  function updateJoy(cx, cy) {
    const rawDx = cx - originX;
    const rawDy = cy - originY;
    const dist = Math.min(Math.hypot(rawDx, rawDy), 44);
    const angle = Math.atan2(rawDy, rawDx);
    joyKnob.style.transform = `translate3d(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px, 0)`;
    if (Math.hypot(rawDx, rawDy) < 4) { joyVec.x = 0; joyVec.y = 0; }
    else { joyVec.x = Math.cos(angle) * (dist / 44); joyVec.y = Math.sin(angle) * (dist / 44); }
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      joyTouchId = e.changedTouches[0].identifier;
      originX = e.changedTouches[0].clientX;
      originY = e.changedTouches[0].clientY;
    }
  }, { passive: false });

  const onDocTouchMove = (e) => {
    if (joyTouchId === null) return;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId) { updateJoy(e.touches[i].clientX, e.touches[i].clientY); break; }
    }
  };
  const onDocTouchEnd = (e) => {
    if (joyTouchId === null) return;
    let active = false;
    for (let i = 0; i < e.touches.length; i++) { if (e.touches[i].identifier === joyTouchId) active = true; }
    if (!active) { joyTouchId = null; joyVec.x = 0; joyVec.y = 0; joyKnob.style.transform = 'translate3d(0px, 0px, 0)'; }
  };
  document.addEventListener('touchmove', onDocTouchMove, { passive: false });
  document.addEventListener('touchend', onDocTouchEnd);
  document.addEventListener('touchcancel', onDocTouchEnd);

  let swingTimer = 0;
  let skillCooldown = 0;

  function performAttack() {
    if (isGameOver) return;
    sound.playLaser();
    swingTimer = 12;
    slashRing.material.opacity = 0.9;

    for (let i = monsters.length - 1; i >= 0; i--) {
      const m = monsters[i];
      if (hero.position.distanceTo(m.position) < (m.userData.isBoss ? 4.5 : 3.2)) {
        damageMonster(m, i, rpg.atk);
      }
    }

    if (state.selectedChar === 'akira' || state.selectedChar === 'nova') {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: hero.userData.weaponColor }));
      bolt.position.copy(hero.position).add(new THREE.Vector3(0, 1.1, 0));
      const forward = new THREE.Vector3(-Math.sin(hero.rotation.y), 0, -Math.cos(hero.rotation.y));
      bolt.userData = { vel: forward.multiplyScalar(0.38), life: 45, dmg: Math.round(rpg.atk * 0.85) };
      scene.add(bolt);
      magicBolts.push(bolt);
    }
  }

  function performSpecialSkill() {
    if (isGameOver || skillCooldown > 0) return;
    skillCooldown = 60;
    sound.playJump();

    const forward = new THREE.Vector3(-Math.sin(hero.rotation.y), 0, -Math.cos(hero.rotation.y));
    hero.position.add(forward.multiplyScalar(3.4));
    slashRing.material.opacity = 1;
    swingTimer = 15;

    for (let i = monsters.length - 1; i >= 0; i--) {
      if (hero.position.distanceTo(monsters[i].position) < 4.8) {
        damageMonster(monsters[i], i, Math.round(rpg.atk * 1.6));
      }
    }
    showToast('⚡ Özel Teknik Kullanıldı!');
  }

  function damageMonster(m, idx, dmg) {
    m.userData.hp -= dmg;
    sound.playHit(3);
    if (m.userData.hp <= 0) {
      sound.playExplosion();
      const wasBoss = m.userData.isBoss;
      const dropPos = m.position.clone();
      scene.remove(m);
      monsters.splice(idx, 1);

      rpg.xp += wasBoss ? 120 : 40;
      rpg.score += (wasBoss ? 500 : 60) * worldStage * diff.rewardMult;
      if (rpg.xp >= rpg.level * 100) {
        rpg.level++;
        rpg.maxHp += 25;
        rpg.hp = rpg.maxHp;
        rpg.atk += 5;
        showToast(`🎉 SEVİYE ATLADIN! (LVL ${rpg.level})`);
      }

      const reqKills = 3 + (worldStage - 1) * 2;
      if (rpg.questStep === 1) {
        rpg.questKills++;
        if (rpg.questKills >= reqKills) {
          rpg.questStep = 2;
          rpg.wood += 2;
          rpg.crystal += 1;
          showToast('✅ Görev Tamam! Çanta & Craft Açıldı!');
        }
      }

      spawnResource(Math.random() > 0.5 ? 'crystal' : 'wood', dropPos.x, dropPos.z);
      updateRpgHud();

      // BOSS ÖLDÜRÜLDÜĞÜNDE YENİ HARİTA VE YENİ SEVİYE AÇILIR!
      if (wasBoss) {
        sound.playWin();
        worldStage++;
        localStorage.setItem('animeverse_rpg_stage', String(worldStage));
        rpg.hp = rpg.maxHp;
        setTimeout(() => {
          if (!isGameOver) buildWorldStage(worldStage);
        }, 1200);
      } else {
        setTimeout(() => {
          if (!isGameOver) {
            spawnMonster((Math.random() - 0.5) * (mapBoundary * 1.6), (Math.random() - 0.5) * (mapBoundary * 1.6), false);
          }
        }, 4000);
      }
    }
  }

  document.getElementById('btn-rpg-attack').addEventListener('touchstart', (e) => { e.preventDefault(); performAttack(); }, { passive: false });
  document.getElementById('btn-rpg-attack').addEventListener('mousedown', performAttack);
  document.getElementById('btn-rpg-skill').addEventListener('touchstart', (e) => { e.preventDefault(); performSpecialSkill(); }, { passive: false });
  document.getElementById('btn-rpg-skill').addEventListener('mousedown', performSpecialSkill);

  buildWorldStage(worldStage);

  let animId, tick = 0, isGameOver = false;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.08;
    if (skillCooldown > 0) skillCooldown--;

    if (invulnTimer > 0) {
      invulnTimer--;
      hero.visible = Math.floor(invulnTimer / 4) % 2 === 0;
    } else {
      hero.visible = true;
    }

    campFire.scale.y = 0.9 + Math.sin(tick * 3) * 0.2;

    let vx = joyVec.x;
    let vz = joyVec.y;
    if (keys['KeyA'] || keys['ArrowLeft']) vx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) vx += 1;
    if (keys['KeyW'] || keys['ArrowUp']) vz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) vz += 1;

    const mag = Math.hypot(vx, vz);
    if (mag > 0.05) {
      vx = (vx / Math.max(1, mag)) * 0.16;
      vz = (vz / Math.max(1, mag)) * 0.16;
      hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -mapBoundary, mapBoundary);
      hero.position.z = THREE.MathUtils.clamp(hero.position.z + vz, -mapBoundary, mapBoundary);
      hero.rotation.y = Math.atan2(-vx, -vz);

      hero.userData.leftLeg.rotation.x = Math.sin(tick * 2.5) * 0.7;
      hero.userData.rightLeg.rotation.x = -Math.sin(tick * 2.5) * 0.7;
    }

    if (hero.position.distanceTo(campFire.position) < 3.5 && rpg.hp < rpg.maxHp) {
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 0.15);
      updateRpgHud();
    }

    if (swingTimer > 0) {
      swingTimer--;
      hero.userData.weaponPivot.rotation.y = Math.sin((12 - swingTimer) * 0.5) * 2.4;
      slashRing.material.opacity = swingTimer / 12;
    } else {
      hero.userData.weaponPivot.rotation.y = 0;
      slashRing.material.opacity = 0;
    }

    camera.position.lerp(new THREE.Vector3(hero.position.x, 14.5, hero.position.z + 13.5), 0.12);
    camera.lookAt(hero.position.x, 0.8, hero.position.z - 1);

    for (let i = lootNodes.length - 1; i >= 0; i--) {
      const node = lootNodes[i];
      node.rotation.y += 0.04;
      if (hero.position.distanceTo(node.position) < 1.6) {
        sound.playCoin();
        if (node.userData.type === 'wood') { rpg.wood++; showToast('🪵 +1 Odun Toplandı'); }
        else if (node.userData.type === 'crystal') { rpg.crystal++; showToast('💎 +1 Mana Kristali Toplandı'); }
        else { rpg.herb++; showToast('🌿 +1 Şifalı Ot Toplandı'); }
        scene.remove(node);
        lootNodes.splice(i, 1);
        updateRpgHud();
      }
    }

    for (let i = magicBolts.length - 1; i >= 0; i--) {
      const b = magicBolts[i];
      b.position.add(b.userData.vel);
      b.userData.life--;
      let hit = false;
      for (let j = monsters.length - 1; j >= 0; j--) {
        if (b.position.distanceTo(monsters[j].position.clone().setY(1.0)) < (monsters[j].userData.isBoss ? 2.6 : 1.4)) {
          damageMonster(monsters[j], j, b.userData.dmg);
          hit = true;
          break;
        }
      }
      if (hit || b.userData.life <= 0) { scene.remove(b); magicBolts.splice(i, 1); }
    }

    for (let i = monsters.length - 1; i >= 0; i--) {
      const m = monsters[i];
      const dist = m.position.distanceTo(hero.position);
      const aggroRange = m.userData.isBoss ? 18 : 12;

      if (dist < aggroRange) {
        const dir = new THREE.Vector3().subVectors(hero.position, m.position).setY(0).normalize();
        if (dist > (m.userData.isBoss ? 2.8 : 1.5)) {
          m.position.add(dir.multiplyScalar(m.userData.speed));
          m.rotation.y = Math.atan2(dir.x, dir.z);
        } else if (m.userData.atkCooldown <= 0 && invulnTimer <= 0) {
          m.userData.atkCooldown = 55;
          const finalDmg = Math.max(3, m.userData.dmg - rpg.def);
          rpg.hp -= finalDmg;
          sound.playExplosion();
          updateRpgHud();

          // 3 Can Kontrolü ve Kaldığı Yerden Dirilme
          if (rpg.hp <= 0) {
            lives--;
            if (lives > 0) {
              rpg.hp = rpg.maxHp;
              invulnTimer = 80;
              hero.position.set(0, 0, 5);
              showToast(`💔 1 CAN GİTTİ! KALAN CAN: ${lives} — KAMPTA DİRİLDİN!`);
              updateRpgHud();
            } else {
              updateRpgHud();
              finishRpgGame();
              return;
            }
          }
        }
      }
      if (m.userData.atkCooldown > 0) m.userData.atkCooldown--;
    }

    renderer.render(scene, camera);
  }
  animate();

  function finishRpgGame() {
    isGameOver = true;
    sound.stopMusic();
    sound.playExplosion();
    let earnedGold = Math.floor(rpg.score / 4);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #ffd700; padding:26px 40px; border-radius:16px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:30; pointer-events:auto;';
    endBox.innerHTML = `
      💀 OYUN BİTTİ! (Bölge ${worldStage} • LVL ${rpg.level})<br/><br/>
      Skor: ${rpg.score} | Altın: +${earnedGold} 🪙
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
    cancelAnimationFrame(animId);
    document.removeEventListener('touchmove', onDocTouchMove);
    document.removeEventListener('touchend', onDocTouchEnd);
    document.removeEventListener('touchcancel', onDocTouchEnd);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.dispose();
  };
}
