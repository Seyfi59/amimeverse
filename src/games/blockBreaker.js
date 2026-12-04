import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';

export function startBlockBreaker(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];
  sound.startMusic(state.selectedEra);

  const hasDoubleGold = state.activeBoosts.includes('doubleGold');
  let hasShield = state.activeBoosts.includes('shield');
  const hasOverdrive = state.activeBoosts.includes('overdrive');

  ['doubleGold', 'shield', 'overdrive'].forEach(bId => {
    const idx = state.activeBoosts.indexOf(bId);
    if (idx !== -1) state.activeBoosts.splice(idx, 1);
  });

  const mount = document.getElementById(mountId);
  mount.style.position = 'relative';

  // HUD ve Sol El Hareket / Sağ El Savurma Düzeni
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:14px 18px; z-index:10; touch-action:none;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.95rem;">
      <span id="bb-score">Skor: 0 | Kalan Blok: 28</span>
      <span style="color:#ffd700;">👈 Sol El: Hareket • 👉 Sağ El: Kılıç Savur</span>
    </div>
    <div style="display:flex; justify-content:space-between; align-items:flex-end; pointer-events:auto; padding-bottom:6px;">
      <!-- SOL EL: Sadece Sağa-Sola Hareket Pedleri -->
      <div style="display:flex; gap:10px;">
        <button id="bb-left" style="width:92px; height:68px; border-radius:16px; background:rgba(255,255,255,0.18); border:2px solid #00f3ff; color:#fff; font-weight:bold; font-size:1.15rem; touch-action:none;">◀ SOL</button>
        <button id="bb-right" style="width:92px; height:68px; border-radius:16px; background:rgba(255,255,255,0.18); border:2px solid #00f3ff; color:#fff; font-weight:bold; font-size:1.15rem; touch-action:none;">SAĞ ▶</button>
      </div>

      <!-- SAĞ EL: Sadece Kılıç / Asa Savurma Butonu -->
      <button id="bb-swing" style="width:124px; height:76px; border-radius:20px; background:radial-gradient(circle, #ef4444, #991b1b); border:3px solid #ffd700; color:#fff; font-weight:bold; font-size:1.05rem; box-shadow:0 0 18px rgba(239,68,68,0.65); touch-action:none;">⚔️ SAVUR</button>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.022);

  const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
  camera.position.set(0, 12.5, 13.5);
  camera.lookAt(0, 0, -1.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'none';
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
  dirLight.position.set(6, 16, 10);
  scene.add(dirLight);

  const grid = new THREE.GridHelper(22, 22, era.accent, era.secondary);
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: era.accent, emissive: era.accent, emissiveIntensity: 0.4 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 20), wallMat);
  leftWall.position.set(-8.2, 0.6, -1);
  const rightWall = leftWall.clone();
  rightWall.position.set(8.2, 0.6, -1);
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.2, 0.4), wallMat);
  topWall.position.set(0, 0.6, -11);
  scene.add(leftWall, rightWall, topWall);

  let shieldBar = null;
  if (hasShield) {
    shieldBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.75 }));
    shieldBar.position.set(0, 0.2, 8.6);
    scene.add(shieldBar);
  }

  const hero = create3DAnimeCharacter(state.selectedChar, hasOverdrive);
  hero.position.set(0, 0, 7.6);
  scene.add(hero);

  const slashArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.12, 8, 20, Math.PI),
    new THREE.MeshBasicMaterial({ color: hero.userData.weaponColor, transparent: true, opacity: 0 })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.1, -0.7);
  hero.add(slashArc);

  let swingTimer = 0;
  function triggerSwordSwing() {
    swingTimer = 14;
    slashArc.material.opacity = 0.95;
  }

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: era.accent, emissiveIntensity: 0.9 })
  );
  ball.position.set(0, 0.5, 5.5);
  scene.add(ball);

  const baseSpeed = 0.145 * diff.speedMult;
  let ballVel = new THREE.Vector3(baseSpeed * 0.75, 0, -baseSpeed);

  const blocks = [];
  const colors = era.particleColors;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 7; col++) {
      const bx = -6.3 + col * 2.1;
      const bz = -8.8 + row * 1.35;
      const blockGeo = state.selectedEra === 'ancient' ? new THREE.BoxGeometry(1.75, 0.9, 0.95) : new THREE.CylinderGeometry(0.75, 0.85, 0.9, 6);
      const blockMat = new THREE.MeshStandardMaterial({ color: colors[row % colors.length], emissive: colors[row % colors.length], emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.5 });
      const block = new THREE.Mesh(blockGeo, blockMat);
      block.position.set(bx, 0.55, bz);
      scene.add(block);
      blocks.push(block);
    }
  }

  const shards = [];
  function spawn3DShards(pos, color) {
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color }));
      s.position.copy(pos);
      s.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.25, Math.random() * 0.22, (Math.random() - 0.5) * 0.25);
      s.userData.life = 22;
      scene.add(s);
      shards.push(s);
    }
  }

  // =========================================================================
  // SOL EL HAREKET / SAĞ EL SAVURMA (BAĞIMSIZ MULTI-TOUCH KONTROLÜ)
  // =========================================================================
  const hitRange = hasOverdrive ? 2.5 : 1.75;
  let moveDir = 0;
  let leftTouchId = null;
  let lastLeftX = 0;
  const keys = {};

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') { sound.playLaser(); triggerSwordSwing(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const btnLeft = document.getElementById('bb-left');
  const btnRight = document.getElementById('bb-right');
  const btnSwing = document.getElementById('bb-swing');

  // Sol & Sağ Yön Butonları (Touch + Mouse)
  btnLeft.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); moveDir = -1; }, { passive: false });
  btnLeft.addEventListener('touchend', (e) => { e.preventDefault(); if (moveDir === -1) moveDir = 0; });
  btnLeft.addEventListener('mousedown', (e) => { e.stopPropagation(); moveDir = -1; });
  btnLeft.addEventListener('mouseup', () => { if (moveDir === -1) moveDir = 0; });
  btnLeft.addEventListener('mouseleave', () => { if (moveDir === -1) moveDir = 0; });

  btnRight.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); moveDir = 1; }, { passive: false });
  btnRight.addEventListener('touchend', (e) => { e.preventDefault(); if (moveDir === 1) moveDir = 0; });
  btnRight.addEventListener('mousedown', (e) => { e.stopPropagation(); moveDir = 1; });
  btnRight.addEventListener('mouseup', () => { if (moveDir === 1) moveDir = 0; });
  btnRight.addEventListener('mouseleave', () => { if (moveDir === 1) moveDir = 0; });

  // Sağ El Savur Butonu (Sadece kılıç savurur, karakterin yerini değiştirmez!)
  btnSwing.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sound.playLaser();
    triggerSwordSwing();
  }, { passive: false });
  btnSwing.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    sound.playLaser();
    triggerSwordSwing();
  });

  // Ekranın Sol Yarısına Dokunma -> Sadece Sağa-Sola Kaydırır
  // Ekranın Sağ Yarısına Dokunma -> Sadece Kılıç Savurur!
  renderer.domElement.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const rect = renderer.domElement.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.clientX < midX) {
        // Sol ekran dokunuşu: hareket parmağı olarak kilitle
        if (leftTouchId === null) {
          leftTouchId = t.identifier;
          lastLeftX = t.clientX;
        }
      } else {
        // Sağ ekran dokunuşu: sadece kılıç savur
        sound.playLaser();
        triggerSwordSwing();
      }
    }
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (leftTouchId === null) return;
    const rect = renderer.domElement.getBoundingClientRect();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === leftTouchId) {
        const dx = t.clientX - lastLeftX;
        lastLeftX = t.clientX;
        const worldDelta = (dx / rect.width) * 16;
        hero.position.x = THREE.MathUtils.clamp(hero.position.x + worldDelta, -6.8, 6.8);
      }
    }
  }, { passive: false });

  const endLeftTouch = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === leftTouchId) {
        leftTouchId = null;
      }
    }
  };
  window.addEventListener('touchend', endLeftTouch);
  window.addEventListener('touchcancel', endLeftTouch);

  // Masaüstü Fare Desteği: Fare hareketi karakteri yürütür, sol tık kılıç savurur
  renderer.domElement.addEventListener('mousemove', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    hero.position.x = THREE.MathUtils.clamp(nx * 7.2, -6.8, 6.8);
  });
  renderer.domElement.addEventListener('mousedown', () => {
    sound.playLaser();
    triggerSwordSwing();
  });

  let score = 0, hitCounter = 0, isGameOver = false, animId, tick = 0;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.08;

    let vx = moveDir * 0.24;
    if (keys['ArrowLeft'] || keys['KeyA']) vx -= 0.24;
    if (keys['ArrowRight'] || keys['KeyD']) vx += 0.24;
    hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -6.8, 6.8);

    hero.userData.auraRing.rotation.z += 0.04;
    hero.userData.cape.rotation.x = 0.25 + Math.sin(tick) * 0.12;

    if (swingTimer > 0) {
      swingTimer--;
      hero.userData.weaponPivot.rotation.y = Math.sin((14 - swingTimer) * 0.45) * 2.2;
      hero.userData.weaponPivot.rotation.x = 0.8;
      slashArc.material.opacity = swingTimer / 14;
    } else {
      hero.userData.weaponPivot.rotation.y = Math.sin(tick * 0.5) * 0.15;
      hero.userData.weaponPivot.rotation.x = 0;
      slashArc.material.opacity = 0;
    }

    for (let i = shards.length - 1; i >= 0; i--) {
      shards[i].position.add(shards[i].userData.vel);
      shards[i].userData.life--;
      if (shards[i].userData.life <= 0) { scene.remove(shards[i]); shards.splice(i, 1); }
    }

    ball.position.add(ballVel);
    ball.rotation.x += 0.1;
    ball.rotation.z += 0.1;

    if (ball.position.x <= -7.6 || ball.position.x >= 7.6) { ballVel.x *= -1; sound.playHit(1); }
    if (ball.position.z <= -10.3) { ballVel.z *= -1; sound.playHit(2); }

    if (ballVel.z > 0 && Math.abs(ball.position.z - (hero.position.z - 0.7)) < 0.7) {
      const distX = ball.position.x - hero.position.x;
      if (Math.abs(distX) <= hitRange) {
        triggerSwordSwing();
        sound.playLaser();
        ballVel.z = -Math.abs(ballVel.z);
        ballVel.x = distX * 0.12;
        spawn3DShards(ball.position, hero.userData.weaponColor);
      }
    }

    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      b.rotation.y += 0.015;
      if (Math.abs(ball.position.x - b.position.x) < 1.15 && Math.abs(ball.position.z - b.position.z) < 0.75) {
        hitCounter++;
        spawn3DShards(b.position, b.material.color.getHex());
        scene.remove(b);
        blocks.splice(i, 1);
        ballVel.z *= -1;
        sound.playHit(hitCounter % 8);
        score += 15 * diff.rewardMult;

        if (state.selectedChar === 'akira' && hitCounter % 5 === 0 && blocks.length > 0) {
          const extra = blocks.pop();
          spawn3DShards(extra.position, 0xff4500);
          scene.remove(extra);
          sound.playExplosion();
          score += 20 * diff.rewardMult;
        }

        document.getElementById('bb-score').textContent = `Skor: ${score} | Kalan Blok: ${blocks.length}`;
        if (blocks.length === 0) { finish3DBlockBreaker(true); return; }
        break;
      }
    }

    if (ball.position.z > 9.0) {
      if (hasShield) {
        hasShield = false;
        if (shieldBar) scene.remove(shieldBar);
        ballVel.z = -Math.abs(ballVel.z);
        sound.playCoin();
      } else {
        finish3DBlockBreaker(false);
        return;
      }
    }

    renderer.render(scene, camera);
  }
  animate();

  function finish3DBlockBreaker(isWin) {
    isGameOver = true;
    sound.stopMusic();
    isWin ? sound.playWin() : sound.playExplosion();
    let earnedGold = Math.floor(score / 2) + (isWin ? 60 * diff.rewardMult : 0);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #00f3ff; padding:24px 36px; border-radius:16px; text-align:center; color:#ffd700; font-size:19px; font-weight:bold; z-index:30; pointer-events:auto;';
    endBox.innerHTML = `
      ${isWin ? '⚔️ ARENA TEMİZLENDİ!' : '💀 TOP KAÇTI!'}<br/><br/>
      Skor: ${score} | Altın: +${earnedGold} 🪙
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
