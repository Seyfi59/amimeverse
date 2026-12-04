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

  let currentLevel = Math.max(1, parseInt(localStorage.getItem('animeverse_rj_level') || '1', 10));
  let lives = 3;
  let invulnTimer = 0;

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:14px 18px; z-index:10; touch-action:none;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.95rem; flex-wrap:wrap; gap:8px;">
      <span id="rj-level-badge" style="background:rgba(0,0,0,0.65); border:1px solid #ffd700; padding:4px 12px; border-radius:20px; color:#ffd700;">SEVİYE ${currentLevel} | ❤️❤️❤️</span>
      <span id="rj-score">Skor: 0 | İlerleme: 0%</span>
      <span id="rj-toast" style="color:#00f3ff;">🕹️ Joystick: İleri-Geri • ▲ Zıpla</span>
    </div>
    <div style="display:flex; justify-content:space-between; align-items:flex-end; pointer-events:auto; padding-bottom:6px;">
      <div id="rj-joy-zone" style="width:132px; height:132px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid #00f3ff; backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none;">
        <div id="rj-joy-knob" style="width:50px; height:50px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none; will-change:transform;"></div>
      </div>
      <button id="rj-jump" style="width:124px; height:86px; border-radius:22px; background:${era.accent}; border:3px solid #fff; color:#fff; font-weight:bold; font-size:1.1rem; box-shadow:0 0 18px rgba(0,0,0,0.6); touch-action:none;">▲ ZIPLA</button>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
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

  const ground = new THREE.Mesh(new THREE.BoxGeometry(36, 1, 6), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
  ground.position.y = -0.5;
  scene.add(ground);

  const trackLine = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 0.15), new THREE.MeshBasicMaterial({ color: era.accent }));
  trackLine.position.set(0, 0.02, 2.2);
  scene.add(trackLine);

  const pillars = [];
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7, 0.8), new THREE.MeshStandardMaterial({ color: era.secondary, emissive: era.secondary, emissiveIntensity: 0.25 }));
    p.position.set(-14 + i * 4.5, 3.5, -3.5);
    scene.add(p);
    pillars.push(p);
  }

  const hero = create3DAnimeCharacter(state.selectedChar, isOverdrive, state.equippedOutfit, state.equippedWeapon);
  hero.rotation.y = -Math.PI / 2;
  hero.position.set(-4.5, 0, 0);
  scene.add(hero);

  const shieldSphere = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 16), new THREE.MeshBasicMaterial({ color: 0x00f3ff, wireframe: true, transparent: true, opacity: 0.45 }));
  shieldSphere.position.y = 1.0;
  shieldSphere.visible = hasShield;
  hero.add(shieldSphere);

  const maxJumps = state.selectedChar === 'kuro' ? 2 : 1;
  let jumpCount = 0;
  let velY = 0;
  const gravity = state.selectedEra === 'postmodern' ? -0.014 : -0.018;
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

  const onKeyDown = (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') triggerJump();
  };
  const onKeyUp = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Yüksek Hassasiyetli Dinamik Joystick
  const joyZone = document.getElementById('rj-joy-zone');
  const joyKnob = document.getElementById('rj-joy-knob');
  let joyTouchId = null;
  let joyX = 0;
  let originX = 0;
  let originY = 0;

  function updateJoy(cx, cy) {
    const rawDx = cx - originX;
    const rawDy = cy - originY;
    const dist = Math.min(Math.hypot(rawDx, rawDy), 44);
    const angle = Math.atan2(rawDy, rawDx);
    joyKnob.style.transform = `translate3d(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px, 0)`;
    joyX = Math.hypot(rawDx, rawDy) < 4 ? 0 : THREE.MathUtils.clamp(rawDx / 44, -1, 1);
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
    if (!active) { joyTouchId = null; joyX = 0; joyKnob.style.transform = 'translate3d(0px, 0px, 0)'; }
  };
  document.addEventListener('touchmove', onDocTouchMove, { passive: false });
  document.addEventListener('touchend', onDocTouchEnd);
  document.addEventListener('touchcancel', onDocTouchEnd);

  document.getElementById('rj-jump').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); triggerJump(); }, { passive: false });
  document.getElementById('rj-jump').addEventListener('mousedown', (e) => { e.stopPropagation(); triggerJump(); });

  if (isOverdrive) setTimeout(() => { isOverdrive = false; }, 10000);

  const entities = [];
  const spawnTimer = setInterval(() => {
    if (isGameOver) return;
    const roll = Math.random();

    if (roll < 0.45) {
      const obs = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 6), new THREE.MeshStandardMaterial({ color: era.secondary, emissive: era.secondary, emissiveIntensity: 0.4 }));
      obs.position.set(11, 0.68, 0);
      obs.userData = { kind: 'obstacle' };
      scene.add(obs);
      entities.push(obs);
    } else if (roll < 0.85) {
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

    if (Math.random() > 0.35) {
      const coin = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 16), new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xffa500, emissiveIntensity: 0.6 }));
      coin.position.set(12.2, 1.5 + Math.random() * 1.8, 0);
      coin.userData = { kind: 'coin' };
      scene.add(coin);
      entities.push(coin);
    }
  }, Math.max(680, (1450 - currentLevel * 35) / diff.speedMult));

  let score = 0, levelProgress = 0, isGameOver = false, animId, runCycle = 0;

  function updateHud() {
    const hearts = '❤️'.repeat(Math.max(0, lives)) + (hasShield ? '🛡️' : '');
    document.getElementById('rj-level-badge').textContent = `SEVİYE ${currentLevel} | ${hearts}`;
    const pct = Math.min(100, Math.floor((levelProgress / 100) * 100));
    document.getElementById('rj-score').textContent = `Skor: ${Math.floor(score)} | Seviye İlerlemesi: %${pct}`;
  }
  updateHud();

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    runCycle += 0.22;
    const worldSpeed = (0.125 + (currentLevel - 1) * 0.012) * diff.speedMult;

    score += 0.25 * diff.rewardMult;
    levelProgress += 0.14;

    // Seviye Atlama ve Kaydetme
    if (levelProgress >= 100) {
      levelProgress = 0;
      currentLevel++;
      localStorage.setItem('animeverse_rj_level', String(currentLevel));
      sound.playWin();
      const lvlColors = [0x1b2e1e, 0x1e1b4b, 0x3b0764, 0x451a03, 0x0f172a];
      scene.background = new THREE.Color(lvlColors[currentLevel % lvlColors.length]);
      scene.fog.color.copy(scene.background);
      document.getElementById('rj-toast').textContent = `🎉 SEVİYE ${currentLevel} AÇILDI!`;
    }

    if (invulnTimer > 0) {
      invulnTimer--;
      hero.visible = Math.floor(invulnTimer / 4) % 2 === 0;
    } else {
      hero.visible = true;
    }

    let vx = joyX * 0.24;
    if (keys['ArrowLeft'] || keys['KeyA']) vx -= 0.2;
    if (keys['ArrowRight'] || keys['KeyD']) vx += 0.2;
    hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -7.2, 5.5);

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
      hero.userData.leftLeg.rotation.x = Math.sin(runCycle) * 0.7;
      hero.userData.rightLeg.rotation.x = -Math.sin(runCycle) * 0.7;
    }

    hero.userData.cape.rotation.x = 0.35 + Math.sin(runCycle) * 0.15;
    hero.userData.auraRing.rotation.z += 0.05;

    pillars.forEach(p => {
      p.position.x -= worldSpeed * 0.6;
      if (p.position.x < -16) p.position.x = 16;
    });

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

        if (ent.userData.kind === 'monster' && velY < 0 && dy > 0.25) {
          sound.playHit(5);
          velY = 0.28;
          score += 50 * diff.rewardMult;
          scene.remove(ent);
          entities.splice(i, 1);
          continue;
        }

        if (invulnTimer > 0) continue;

        if (isOverdrive || hasShield) {
          if (!isOverdrive) { hasShield = false; shieldSphere.visible = false; }
          sound.playExplosion();
          scene.remove(ent);
          entities.splice(i, 1);
          updateHud();
          continue;
        }

        // 3 Can Kontrolü ve Kaldığı Yerden Dirilme
        scene.remove(ent);
        entities.splice(i, 1);
        lives--;
        sound.playExplosion();

        if (lives > 0) {
          invulnTimer = 75;
          document.getElementById('rj-toast').textContent = `💔 1 CAN GİTTİ! KALAN CAN: ${lives}`;
          updateHud();
          continue;
        } else {
          updateHud();
          finish3DRunJump();
          return;
        }
      }

      if (ent.position.x < -12) {
        scene.remove(ent);
        entities.splice(i, 1);
      }
    }

    updateHud();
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
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #00f3ff; padding:25px 40px; border-radius:14px; text-align:center; color:#ffd700; font-size:20px; font-weight:bold; z-index:20; pointer-events:auto;';
    endBox.innerHTML = `
      💀 OYUN BİTTİ! (Seviye ${currentLevel})<br/><br/>
      Skor: ${Math.floor(score)} | Altın: +${earnedGold} 🪙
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
    clearInterval(spawnTimer);
    cancelAnimationFrame(animId);
    document.removeEventListener('touchmove', onDocTouchMove);
    document.removeEventListener('touchend', onDocTouchEnd);
    document.removeEventListener('touchcancel', onDocTouchEnd);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.dispose();
  };
}
