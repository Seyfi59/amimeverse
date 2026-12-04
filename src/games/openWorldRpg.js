import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';
import { getTextures } from '../utils/textureFactory.js';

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

  // RPG HUD: Can, Seviye, Görev Takibi, Çanta/Craft Paneli ve Mobil Kontroller
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:12px 16px; z-index:10; font-family:Segoe UI, sans-serif; touch-action:none;';
  overlay.innerHTML = `
    <!-- ÜST RPG BAR: Statlar & Aktif Görev -->
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
      <div style="background:rgba(10,12,20,0.82); border:1px solid #ffd700; border-radius:10px; padding:8px 12px; min-width:190px;">
        <div style="display:flex; justify-content:space-between; font-size:0.82rem; font-weight:bold; color:#ffd700;">
          <span id="rpg-lvl">LVL 1 Kahraman</span>
          <span id="rpg-stats">⚔️ 12 | 🛡️ 2</span>
        </div>
        <div style="width:100%; height:10px; background:#222; border-radius:5px; margin-top:5px; overflow:hidden;">
          <div id="rpg-hp-bar" style="width:100%; height:100%; background:linear-gradient(90deg, #ef4444, #22c55e); transition:width 0.2s;"></div>
        </div>
        <div id="rpg-hp-text" style="font-size:0.75rem; color:#cbd5e1; margin-top:2px;">Can: 100 / 100</div>
      </div>

      <!-- Aktif Görev Kutusu -->
      <div style="background:rgba(15,23,42,0.86); border:1px solid #00f3ff; border-radius:10px; padding:8px 14px; max-width:340px;">
        <div style="font-size:0.75rem; color:#00f3ff; font-weight:800; letter-spacing:0.5px;">📜 AKTİF GÖREV</div>
        <div id="rpg-quest-text" style="font-size:0.85rem; color:#fff; font-weight:bold; margin-top:2px;">Bilge ile konuş veya yaratık avla (0/3)</div>
      </div>

      <!-- Sağ Üst Çanta & Craft Açma Butonu -->
      <div style="pointer-events:auto;">
        <button id="btn-toggle-craft" style="padding:9px 14px; border-radius:10px; background:linear-gradient(135deg, #d97706, #92400e); border:2px solid #ffd700; color:#fff; font-weight:bold; cursor:pointer; font-size:0.85rem; box-shadow:0 4px 12px rgba(0,0,0,0.5);">🎒 Çanta & Craft</button>
      </div>
    </div>

    <!-- ORTA BİLDİRİM & CRAFT / ENVANTER PENCERESİ -->
    <div id="rpg-toast" style="align-self:center; background:rgba(0,0,0,0.75); border:1px solid #ffd700; color:#ffd700; padding:6px 16px; border-radius:20px; font-size:0.85rem; font-weight:bold; opacity:0; transition:opacity 0.25s;"></div>

    <div id="craft-modal" style="display:none; pointer-events:auto; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:92%; max-width:460px; background:rgba(12,15,26,0.96); border:2px solid #ffd700; border-radius:16px; padding:18px; z-index:25; box-shadow:0 0 40px rgba(0,0,0,0.9);">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:8px; margin-bottom:12px;">
        <strong style="color:#ffd700; font-size:1.05rem;">⚒️ Envanter & Ekipman Üretimi (Craft)</strong>
        <button id="btn-close-craft" style="background:#ef4444; color:#fff; border:none; border-radius:6px; padding:4px 10px; font-weight:bold; cursor:pointer;">✖</button>
      </div>
      <div id="inv-materials" style="display:flex; gap:10px; justify-content:space-around; background:rgba(255,255,255,0.06); padding:8px; border-radius:8px; margin-bottom:12px; font-size:0.85rem;">
        <span>🪵 Odun: <strong id="mat-wood">0</strong></span>
        <span>💎 Kristal: <strong id="mat-crystal">0</strong></span>
        <span>🌿 Ot: <strong id="mat-herb">0</strong></span>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px; font-size:0.85rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 10px; border-radius:8px;">
          <div><strong>🗡️ Runik Silah Yükselt (+10 Saldırı)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Odun + 1 Kristal</small></div>
          <button id="craft-weapon" style="padding:6px 12px; border-radius:6px; background:#00f3ff; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 10px; border-radius:8px;">
          <div><strong>🛡️ Ejderha Zırhı (+40 Max Can & +4 Zırh)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Kristal + 1 Odun</small></div>
          <button id="craft-armor" style="padding:6px 12px; border-radius:6px; background:#00f3ff; color:#000; border:none; font-weight:bold; cursor:pointer;">Üret</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 10px; border-radius:8px;">
          <div><strong>🧪 Şifa İksiri (+60 Can Yenile)</strong><br/><small style="color:#94a3b8;">Gereken: 2 Şifalı Ot</small></div>
          <button id="craft-potion" style="padding:6px 12px; border-radius:6px; background:#22c55e; color:#000; border:none; font-weight:bold; cursor:pointer;">İç / Üret</button>
        </div>
      </div>
    </div>

    <!-- ALT PANEL: Sol Alt 360° Joystick, Sağ Alt Saldırı & Özel Yetenek Butonları -->
    <div style="display:flex; justify-content:space-between; align-items:flex-end;">
      <div id="rpg-joy-zone" style="pointer-events:auto; width:115px; height:115px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid rgba(255,255,255,0.5); backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none;">
        <div id="rpg-joy-knob" style="width:46px; height:46px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none;"></div>
      </div>

      <div style="display:flex; gap:12px; align-items:center; pointer-events:auto;">
        <button id="btn-rpg-skill" style="width:62px; height:62px; border-radius:50%; background:radial-gradient(circle, #3b82f6, #1d4ed8); border:2px solid #00f3ff; color:#fff; font-size:1.35rem; cursor:pointer; touch-action:none;" title="Özel Yetenek / Dash">⚡</button>
        <button id="btn-rpg-attack" style="width:82px; height:82px; border-radius:50%; background:radial-gradient(circle, #ef4444, #991b1b); border:3px solid #ffd700; color:#fff; font-size:1.75rem; cursor:pointer; box-shadow:0 0 20px rgba(239,68,68,0.7); touch-action:none;">⚔️</button>
      </div>
    </div>
  `;
  mount.appendChild(overlay);

  // Sahne ve Yarı-Üstten (Zelda Tarzı) Kamera Kurulumu
  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  const textures = getTextures(state.selectedEra);

  scene.background = new THREE.Color(state.selectedEra === 'ancient' ? '#1b2e1e' : era.bgColor);
  scene.fog = new THREE.FogExp2(scene.background.getHex(), 0.015);

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 150);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 0.95));
  const dirLight = new THREE.DirectionalLight(0xffe8a3, 1.8);
  dirLight.position.set(18, 32, 18);
  dirLight.castShadow = true;
  scene.add(dirLight);

  // Açık Dünya Haritası (80x80 Geniş Vadi)
  const worldGround = new THREE.Mesh(
    new THREE.PlaneGeometry(84, 84),
    new THREE.MeshStandardMaterial({ map: textures.groundTex, bumpMap: textures.groundTex, bumpScale: 0.15, roughness: 0.85 })
  );
  worldGround.rotation.x = -Math.PI / 2;
  worldGround.receiveShadow = true;
  scene.add(worldGround);

  // Başlangıç Köyü Kamp Ateşi & Bilge NPC
  const campFire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.3, 6), new THREE.MeshBasicMaterial({ color: 0xff5400 }));
  campFire.position.set(0, 0.65, 2);
  scene.add(campFire);

  const npcSage = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
  robe.position.y = 0.75;
  const npcHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), new THREE.MeshStandardMaterial({ color: 0xffedd5 }));
  npcHead.position.y = 1.75;
  const questMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
  questMark.position.y = 2.45;
  npcSage.add(robe, npcHead, questMark);
  npcSage.position.set(-2.5, 0, 0);
  scene.add(npcSage);

  // Çevre Ağaçları ve Kayalıklar
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const dist = 12 + (i % 4) * 7.5;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    if (Math.abs(tx) < 5 && Math.abs(tz) < 5) continue;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a2e16 }));
    trunk.position.set(tx, 1.1, tz);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 7), new THREE.MeshStandardMaterial({ color: state.selectedEra === 'ancient' ? 0x15803d : 0x0369a1 }));
    leaves.position.set(tx, 3.2, tz);
    leaves.castShadow = true;
    scene.add(trunk, leaves);
  }

  // Oyuncu 3D Anime Karakteri
  const hero = create3DAnimeCharacter(state.selectedChar, isOverdrive, state.equippedOutfit, state.equippedWeapon);
  hero.position.set(0, 0, 5);
  scene.add(hero);

  // Kılıç / Büyü Savurma Efekti
  const slashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 2.3, 20, 1, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: hero.userData.weaponColor, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  slashRing.rotation.x = -Math.PI / 2;
  slashRing.position.y = 1.0;
  hero.add(slashRing);

  // RPG Karakter Statları, Envanter & Görev Durumu
  const rpg = {
    level: 1,
    xp: 0,
    hp: 100,
    maxHp: 100,
    atk: isOverdrive ? 25 : 14,
    def: hasShield ? 6 : 2,
    wood: 1,
    crystal: 0,
    herb: 1,
    questStep: 1, // 1: 3 Yaratık Avla, 2: 1 Ekipman Craft Et, 3: Karanlık Boss'u Yen
    questKills: 0,
    score: 0
  };

  function showToast(msg) {
    const t = document.getElementById('rpg-toast');
    if (!t) return;
    t.textContent = msg;
    t.style.opacity = '1';
    setTimeout(() => { if (t) t.style.opacity = '0'; }, 2400);
  }

  function updateRpgHud() {
    document.getElementById('rpg-lvl').textContent = `LVL ${rpg.level} ${state.selectedChar.toUpperCase()}`;
    document.getElementById('rpg-stats').textContent = `⚔️ ${rpg.atk} | 🛡️ ${rpg.def}`;
    const hpPct = Math.max(0, Math.min(100, (rpg.hp / rpg.maxHp) * 100));
    document.getElementById('rpg-hp-bar').style.width = `${hpPct}%`;
    document.getElementById('rpg-hp-text').textContent = `Can: ${Math.ceil(rpg.hp)} / ${rpg.maxHp}`;

    document.getElementById('mat-wood').textContent = rpg.wood;
    document.getElementById('mat-crystal').textContent = rpg.crystal;
    document.getElementById('mat-herb').textContent = rpg.herb;

    const qEl = document.getElementById('rpg-quest-text');
    if (rpg.questStep === 1) qEl.textContent = `1. Görev: Vahşi Yaratık Avla (${rpg.questKills}/3)`;
    else if (rpg.questStep === 2) qEl.textContent = `2. Görev: Çanta'dan Silah veya Zırh Üret (Craft)`;
    else qEl.textContent = `3. Görev: Kuzeydeki Dev Ejderha Boss'u Yen!`;
  }

  // Haritada Toplanabilir Kaynaklar (Odun, Kristal, Şifalı Ot)
  const lootNodes = [];
  function spawnResource(type, x, z) {
    const color = type === 'wood' ? 0xb45309 : (type === 'crystal' ? 0x00f3ff : 0x22c55e);
    const geo = type === 'crystal' ? new THREE.OctahedronGeometry(0.45) : new THREE.DodecahedronGeometry(0.4);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));
    mesh.position.set(x, 0.5, z);
    mesh.userData = { type };
    scene.add(mesh);
    lootNodes.push(mesh);
  }

  for (let i = 0; i < 18; i++) {
    const types = ['wood', 'crystal', 'herb'];
    const t = types[i % 3];
    spawnResource(t, (Math.random() - 0.5) * 46, (Math.random() - 0.5) * 46);
  }

  // Açık Dünya Yaratıkları ve Dev Boss
  const monsters = [];
  let bossDragon = null;

  function spawnMonster(x, z, isBoss = false) {
    const group = new THREE.Group();
    const scale = isBoss ? 2.5 : 1.0;
    const color = isBoss ? 0xdc2626 : 0x7c3aed;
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
    const maxHp = (isBoss ? 140 : 35) * diff.speedMult;
    group.userData = {
      hp: maxHp,
      maxHp,
      isBoss,
      speed: (isBoss ? 0.055 : 0.045) * diff.speedMult,
      atkCooldown: 0
    };
    scene.add(group);
    monsters.push(group);
    if (isBoss) bossDragon = group;
  }

  // Başlangıç Yaratıkları ve Kuzey Tapınağı Boss'u
  for (let m = 0; m < 8; m++) {
    const angle = (m / 8) * Math.PI * 2;
    spawnMonster(Math.cos(angle) * 16, Math.sin(angle) * 16, false);
  }
  spawnMonster(0, -26, true); // Kuzey Tapınağı Boss'u

  // Craft & Envanter Penceresi Kontrolleri
  const craftModal = document.getElementById('craft-modal');
  document.getElementById('btn-toggle-craft').onclick = () => {
    craftModal.style.display = craftModal.style.display === 'none' ? 'block' : 'none';
    updateRpgHud();
  };
  document.getElementById('btn-close-craft').onclick = () => { craftModal.style.display = 'none'; };

  document.getElementById('craft-weapon').onclick = () => {
    if (rpg.wood >= 2 && rpg.crystal >= 1) {
      rpg.wood -= 2; rpg.crystal -= 1;
      rpg.atk += 10;
      sound.playWin();
      showToast('🗡️ Runik Silah Üretildi! (+10 Saldırı)');
      if (rpg.questStep === 2) { rpg.questStep = 3; rpg.score += 150; }
      updateRpgHud();
    } else showToast('⚠️ Yetersiz malzeme! (2 Odun, 1 Kristal)');
  };

  document.getElementById('craft-armor').onclick = () => {
    if (rpg.crystal >= 2 && rpg.wood >= 1) {
      rpg.crystal -= 2; rpg.wood -= 1;
      rpg.maxHp += 40; rpg.hp = rpg.maxHp; rpg.def += 4;
      sound.playWin();
      showToast('🛡️ Ejderha Zırhı Kuşanıldı! (+40 Can, +4 Zırh)');
      if (rpg.questStep === 2) { rpg.questStep = 3; rpg.score += 150; }
      updateRpgHud();
    } else showToast('⚠️ Yetersiz malzeme! (2 Kristal, 1 Odun)');
  };

  document.getElementById('craft-potion').onclick = () => {
    if (rpg.herb >= 2) {
      rpg.herb -= 2;
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 60);
      sound.playCoin();
      showToast('🧪 Şifa İksiri İçildi! (+60 Can)');
      updateRpgHud();
    } else showToast('⚠️ Yetersiz Şifalı Ot! (2 Ot gerekli)');
  };

  // Multi-Touch 360° Joystick ve Klavye Hareketi
  const keys = {};
  const joyVec = { x: 0, y: 0 };
  window.addEventListener('keydown', (e) => { keys[e.code] = true; });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const joyZone = document.getElementById('rpg-joy-zone');
  const joyKnob = document.getElementById('rpg-joy-knob');
  let joyTouchId = null;

  function updateJoy(cx, cy) {
    const rect = joyZone.getBoundingClientRect();
    let dx = (cx - (rect.left + rect.width / 2)) / (rect.width / 2);
    let dy = (cy - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    joyVec.x = dx; joyVec.y = dy;
    joyKnob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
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
        joyTouchId = null; joyVec.x = 0; joyVec.y = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      }
    }
  };
  window.addEventListener('touchend', endJoy);
  window.addEventListener('touchcancel', endJoy);

  // Saldırı & Sınıfa Özel Yetenek (Büyü Küresi / Yıldız Oku / Ninja Dash)
  const magicBolts = [];
  let swingTimer = 0;
  let skillCooldown = 0;

  function performAttack() {
    if (isGameOver) return;
    sound.playLaser();
    swingTimer = 12;
    slashRing.material.opacity = 0.9;

    // Yakındaki yaratıklara kılıç/asa darbesi
    for (let i = monsters.length - 1; i >= 0; i--) {
      const m = monsters[i];
      const dist = hero.position.distanceTo(m.position);
      if (dist < (m.userData.isBoss ? 4.2 : 3.0)) {
        damageMonster(m, i, rpg.atk);
      }
    }

    // Akira ve Nova menzilli büyü/yıldız oku da fırlatır
    if (state.selectedChar === 'akira' || state.selectedChar === 'nova') {
      const bolt = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: hero.userData.weaponColor })
      );
      bolt.position.copy(hero.position).add(new THREE.Vector3(0, 1.1, 0));
      const forward = new THREE.Vector3(-Math.sin(hero.rotation.y), 0, -Math.cos(hero.rotation.y));
      bolt.userData = { vel: forward.multiplyScalar(0.38), life: 45, dmg: Math.round(rpg.atk * 0.8) };
      scene.add(bolt);
      magicBolts.push(bolt);
    }
  }

  function performSpecialSkill() {
    if (isGameOver || skillCooldown > 0) return;
    skillCooldown = 60;
    sound.playJump();

    // İleri doğru hızlı atılma (Dash) + Alan Hasarı
    const forward = new THREE.Vector3(-Math.sin(hero.rotation.y), 0, -Math.cos(hero.rotation.y));
    hero.position.add(forward.multiplyScalar(3.2));
    slashRing.material.opacity = 1;
    swingTimer = 15;

    for (let i = monsters.length - 1; i >= 0; i--) {
      const m = monsters[i];
      if (hero.position.distanceTo(m.position) < 4.5) {
        damageMonster(m, i, Math.round(rpg.atk * 1.5));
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

      rpg.xp += wasBoss ? 100 : 35;
      rpg.score += (wasBoss ? 500 : 50) * diff.rewardMult;
      if (rpg.xp >= rpg.level * 100) {
        rpg.level++;
        rpg.maxHp += 20;
        rpg.hp = rpg.maxHp;
        rpg.atk += 4;
        showToast(`🎉 SEVİYE ATLADIN! (LVL ${rpg.level})`);
      }

      if (rpg.questStep === 1) {
        rpg.questKills++;
        if (rpg.questKills >= 3) {
          rpg.questStep = 2;
          rpg.wood += 2;
          rpg.crystal += 1;
          showToast('✅ 1. Görev Tamam! Çanta & Craft açıldı!');
        }
      }

      // Ganimet düşür
      spawnResource(Math.random() > 0.5 ? 'crystal' : 'wood', dropPos.x, dropPos.z);
      updateRpgHud();

      if (wasBoss) {
        finishRpgGame(true);
      } else {
        // Yeni yaratık doğur
        setTimeout(() => {
          if (!isGameOver) spawnMonster((Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, false);
        }, 4000);
      }
    }
  }

  document.getElementById('btn-rpg-attack').addEventListener('touchstart', (e) => { e.preventDefault(); performAttack(); }, { passive: false });
  document.getElementById('btn-rpg-attack').addEventListener('mousedown', performAttack);
  document.getElementById('btn-rpg-skill').addEventListener('touchstart', (e) => { e.preventDefault(); performSpecialSkill(); }, { passive: false });
  document.getElementById('btn-rpg-skill').addEventListener('mousedown', performSpecialSkill);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') performAttack();
    if (e.code === 'ShiftLeft' || e.code === 'KeyE') performSpecialSkill();
  });

  updateRpgHud();
  showToast('🌍 Açık Dünyaya Hoş Geldin! Malzeme topla, yaratık avla ve Craft yap!');

  let animId, tick = 0, isGameOver = false;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.08;
    if (skillCooldown > 0) skillCooldown--;

    questMark.rotation.y += 0.05;
    campFire.scale.y = 0.9 + Math.sin(tick * 3) * 0.2;

    // 360 Derece Hareket (WASD / Oklar / Joystick)
    let vx = joyVec.x;
    let vz = joyVec.y;
    if (keys['KeyA'] || keys['ArrowLeft']) vx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) vx += 1;
    if (keys['KeyW'] || keys['ArrowUp']) vz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) vz += 1;

    const mag = Math.hypot(vx, vz);
    if (mag > 0.05) {
      vx = (vx / Math.max(1, mag)) * 0.14;
      vz = (vz / Math.max(1, mag)) * 0.14;
      hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -38, 38);
      hero.position.z = THREE.MathUtils.clamp(hero.position.z + vz, -38, 38);
      hero.rotation.y = Math.atan2(-vx, -vz);

      hero.userData.leftLeg.rotation.x = Math.sin(tick * 2.5) * 0.7;
      hero.userData.rightLeg.rotation.x = -Math.sin(tick * 2.5) * 0.7;
    }

    // Kamp ateşi yakınında can yenileme
    if (hero.position.distanceTo(campFire.position) < 3.5 && rpg.hp < rpg.maxHp) {
      rpg.hp = Math.min(rpg.maxHp, rpg.hp + 0.12);
      updateRpgHud();
    }

    // Kılıç savurma animasyonu
    if (swingTimer > 0) {
      swingTimer--;
      hero.userData.weaponPivot.rotation.y = Math.sin((12 - swingTimer) * 0.5) * 2.4;
      slashRing.material.opacity = swingTimer / 12;
    } else {
      hero.userData.weaponPivot.rotation.y = 0;
      slashRing.material.opacity = 0;
    }

    // Yarı-Üstten (Zelda Tarzı) Takip Kamerası
    camera.position.lerp(new THREE.Vector3(hero.position.x, 14.5, hero.position.z + 13.5), 0.1);
    camera.lookAt(hero.position.x, 0.8, hero.position.z - 1);

    // Kaynak Toplama Kontrolü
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

    // Menzilli Büyü Mermileri
    for (let i = magicBolts.length - 1; i >= 0; i--) {
      const b = magicBolts[i];
      b.position.add(b.userData.vel);
      b.userData.life--;
      let hit = false;
      for (let j = monsters.length - 1; j >= 0; j--) {
        if (b.position.distanceTo(monsters[j].position.clone().setY(1.0)) < (monsters[j].userData.isBoss ? 2.4 : 1.3)) {
          damageMonster(monsters[j], j, b.userData.dmg);
          hit = true;
          break;
        }
      }
      if (hit || b.userData.life <= 0) {
        scene.remove(b);
        magicBolts.splice(i, 1);
      }
    }

    // Yaratık Yapay Zekası (Yaklaşınca takip eder ve saldırır)
    for (let i = monsters.length - 1; i >= 0; i--) {
      const m = monsters[i];
      const dist = m.position.distanceTo(hero.position);
      const aggroRange = m.userData.isBoss ? 16 : 11;

      if (dist < aggroRange) {
        const dir = new THREE.Vector3().subVectors(hero.position, m.position).setY(0).normalize();
        if (dist > (m.userData.isBoss ? 2.6 : 1.5)) {
          m.position.add(dir.multiplyScalar(m.userData.speed));
          m.rotation.y = Math.atan2(dir.x, dir.z);
        } else if (m.userData.atkCooldown <= 0) {
          m.userData.atkCooldown = 55;
          const rawDmg = m.userData.isBoss ? 22 : 10;
          const finalDmg = Math.max(2, rawDmg - rpg.def);
          rpg.hp -= finalDmg;
          sound.playExplosion();
          updateRpgHud();
          if (rpg.hp <= 0) { finishRpgGame(false); return; }
        }
      }
      if (m.userData.atkCooldown > 0) m.userData.atkCooldown--;
    }

    renderer.render(scene, camera);
  }
  animate();

  function finishRpgGame(isWin) {
    isGameOver = true;
    sound.stopMusic();
    isWin ? sound.playWin() : sound.playExplosion();
    let earnedGold = Math.floor(rpg.score / 4) + (isWin ? 120 * diff.rewardMult : 0);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #ffd700; padding:26px 40px; border-radius:16px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:30; pointer-events:auto;';
    endBox.innerHTML = `
      ${isWin ? '👑 EJDERHA BOSS YENİLDİ!' : '💀 KAHRAMAN DÜŞTÜ!'}<br/><br/>
      Seviye: ${rpg.level} | Skor: ${rpg.score} | Altın: +${earnedGold} 🪙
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
