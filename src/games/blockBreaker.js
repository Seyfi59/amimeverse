import * as THREE from 'three';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';
import { create3DAnimeCharacter } from '../characters/anime3DBuilder.js';

const POWERUP_TYPES = [
  { id: 'steel',       label: '⚙️ ÇELİK TOP',      color: 0x94a3b8 },
  { id: 'double',      label: '♊ ÇİFT TOP',       color: 0x00f3ff },
  { id: 'doubleSteel', label: '⚙️♊ ÇİFT ÇELİK',   color: 0xe2e8f0 },
  { id: 'fire',        label: '🔥 ATEŞ TOPU',      color: 0xff4500 },
  { id: 'bomb',        label: '💣 PATLAYAN TOP',   color: 0xfacc15 },
  { id: 'penta',       label: '🖐️ 5\'Lİ TOP',      color: 0xe879f9 }
];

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

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:14px 18px; z-index:10; touch-action:none;';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; font-weight:bold; text-shadow:1px 1px 4px #000; font-size:0.95rem; flex-wrap:wrap; gap:8px;">
      <span id="bb-level-badge" style="background:rgba(0,0,0,0.65); border:1px solid #ffd700; padding:4px 12px; border-radius:20px; color:#ffd700;">SEVİYE 1 / 250 | ❤️❤️❤️</span>
      <span id="bb-score">Skor: 0 | Blok: 0 | Top: 1</span>
      <span id="bb-boost-toast" style="color:#00f3ff; font-size:0.9rem;">🕹️ Joystick: Hareket • ⚔️ Sağ El: Savur</span>
    </div>
    <div style="display:flex; justify-content:space-between; align-items:flex-end; pointer-events:auto; padding-bottom:6px;">
      <div id="bb-joy-zone" style="width:132px; height:132px; border-radius:50%; background:rgba(255,255,255,0.14); border:2px solid #00f3ff; backdrop-filter:blur(4px); position:relative; display:flex; justify-content:center; align-items:center; touch-action:none;">
        <div id="bb-joy-knob" style="width:50px; height:50px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #ffffff, #94a3b8); box-shadow:0 4px 12px rgba(0,0,0,0.6); pointer-events:none; will-change:transform;"></div>
      </div>
      <button id="bb-swing" style="width:124px; height:86px; border-radius:22px; background:radial-gradient(circle, #ef4444, #991b1b); border:3px solid #ffd700; color:#fff; font-weight:bold; font-size:1.05rem; box-shadow:0 0 18px rgba(239,68,68,0.65); touch-action:none;">⚔️ SAVUR</button>
    </div>
  `;
  mount.appendChild(overlay);

  const width = 1280;
  const height = 720;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(era.bgColor);
  scene.fog = new THREE.FogExp2(era.bgColor, 0.02);

  const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
  camera.position.set(0, 13.0, 14.2);
  camera.lookAt(0, 0, -1.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.domElement.style.touchAction = 'none';
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.45);
  dirLight.position.set(6, 16, 10);
  scene.add(dirLight);

  const grid = new THREE.GridHelper(22, 22, era.accent, era.secondary);
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: era.accent, emissive: era.accent, emissiveIntensity: 0.4 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 21), wallMat);
  leftWall.position.set(-8.2, 0.6, -1.2);
  const rightWall = leftWall.clone();
  rightWall.position.set(8.2, 0.6, -1.2);
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.2, 0.4), wallMat);
  topWall.position.set(0, 0.6, -11.6);
  scene.add(leftWall, rightWall, topWall);

  let shieldBar = null;
  if (hasShield) {
    shieldBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.75 }));
    shieldBar.position.set(0, 0.2, 8.8);
    scene.add(shieldBar);
  }

  const hero = create3DAnimeCharacter(state.selectedChar, hasOverdrive, state.equippedOutfit, state.equippedWeapon);
  hero.position.set(0, 0, 7.8);
  scene.add(hero);

  const slashArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.12, 8, 20, Math.PI),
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

  let currentLevel = Math.min(250, Math.max(1, parseInt(localStorage.getItem('animeverse_bb_level') || '1', 10)));
  let lives = 3;
  let invulnTimer = 0;
  let score = 0;
  let hitCounter = 0;
  let isGameOver = false;
  let levelTransitioning = false;

  const balls = [];
  const blocks = [];
  const powerupDrops = [];
  const shards = [];

  function getTargetSpeed(lvl) {
    return Math.min(0.22, (0.105 + (lvl - 1) * 0.0005) * diff.speedMult);
  }

  function normalizeBallVelocity(bObj, targetSpd) {
    const len = Math.hypot(bObj.vel.x, bObj.vel.z);
    if (len > 0.0001) {
      bObj.vel.x = (bObj.vel.x / len) * targetSpd;
      bObj.vel.z = (bObj.vel.z / len) * targetSpd;
    } else {
      bObj.vel.set(targetSpd * 0.5, 0, -targetSpd * 0.866);
    }
  }

  function spawnBall(x, z, vx, vz, type = 'normal') {
    const typeColors = { normal: 0xffffff, steel: 0x94a3b8, fire: 0xff4500, bomb: 0xfacc15 };
    const emissiveColors = { normal: era.accent, steel: 0x38bdf8, fire: 0xff2200, bomb: 0xf59e0b };
    const radius = type === 'bomb' ? 0.48 : (type === 'steel' ? 0.44 : 0.4);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 16, 16),
      new THREE.MeshStandardMaterial({
        color: typeColors[type] || 0xffffff,
        emissive: emissiveColors[type] || era.accent,
        emissiveIntensity: type === 'normal' ? 0.85 : 1.1,
        metalness: type === 'steel' ? 0.9 : 0.2,
        roughness: 0.2
      })
    );
    mesh.position.set(x, 0.5, z);
    scene.add(mesh);
    const bObj = { mesh, vel: new THREE.Vector3(vx, 0, vz), type };
    normalizeBallVelocity(bObj, getTargetSpeed(currentLevel));
    balls.push(bObj);
  }

  function clearArray(arr) {
    while (arr.length > 0) {
      const item = arr.pop();
      scene.remove(item.mesh || item);
    }
  }

  function buildLevel(lvl) {
    levelTransitioning = false;
    clearArray(balls);
    clearArray(blocks);
    clearArray(powerupDrops);

    const spd = getTargetSpeed(lvl);
    spawnBall(hero.position.x, 5.5, spd * 0.5, -spd * 0.866, hasOverdrive ? 'fire' : 'normal');

    const pattern = (lvl - 1) % 10;
    const maxRows = Math.min(7, 3 + Math.floor((lvl + 1) / 3));
    const cols = 8;

    let seed = lvl * 9301 + 49297;
    const seededRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let r = 0; r < maxRows; r++) {
      for (let c = 0; c < cols; c++) {
        let place = false;
        let offsetX = 0;
        let offsetZ = 0;

        if (lvl === 1) {
          place = r < 3;
        } else if (lvl === 2) {
          place = seededRand() > 0.22;
          offsetX = (seededRand() - 0.5) * 0.65;
          offsetZ = (seededRand() - 0.5) * 0.45;
        } else {
          switch (pattern) {
            case 0: place = seededRand() > 0.24; offsetX = (seededRand() - 0.5) * 0.8; offsetZ = (seededRand() - 0.5) * 0.55; break;
            case 1: place = (r + c) % 2 === 0 || seededRand() > 0.55; break;
            case 2: place = Math.abs(c - 3.5) <= r + 1.2; break;
            case 3: place = Math.abs(c - 3.5) + Math.abs(r - maxRows / 2) <= 4.2; break;
            case 4: place = r === 0 || r === maxRows - 1 || c === 0 || c === cols - 1 || (c >= 2 && c <= 5 && r % 2 === 1); break;
            case 5: place = true; offsetZ = Math.sin(c * 0.9 + lvl) * 0.55; break;
            case 6: place = c <= 2 || c >= 5 || r === 0; break;
            case 7: place = (c + r) % 3 !== 0; offsetX = (r % 2 === 0 ? 0.35 : -0.35); break;
            case 8: place = Math.abs(c - r) <= 1 || Math.abs((cols - 1 - c) - r) <= 1 || seededRand() > 0.65; break;
            default: place = seededRand() > 0.2; offsetX = (seededRand() - 0.5) * 0.7; offsetZ = (seededRand() - 0.5) * 0.5; break;
          }
        }

        if (!place) continue;

        const bx = THREE.MathUtils.clamp(-6.4 + c * 1.83 + offsetX, -7.0, 7.0);
        const bz = -10.2 + r * 1.25 + offsetZ;

        let maxHp = 1;
        if (lvl >= 2) {
          const armorRoll = seededRand();
          if (lvl >= 15 && armorRoll > 0.82) maxHp = 4;
          else if (lvl >= 5 && armorRoll > 0.68) maxHp = 3;
          else if (armorRoll > 0.55) maxHp = 2;
        }

        const blockGeo = maxHp >= 3
          ? new THREE.OctahedronGeometry(0.68)
          : (maxHp === 2 ? new THREE.CylinderGeometry(0.68, 0.75, 0.85, 6) : new THREE.BoxGeometry(1.48, 0.82, 0.85));

        const blockMat = new THREE.MeshStandardMaterial({
          color: getBlockColorByHp(maxHp, r),
          emissive: getBlockColorByHp(maxHp, r),
          emissiveIntensity: maxHp > 1 ? 0.35 : 0.2,
          metalness: maxHp > 1 ? 0.75 : 0.3,
          roughness: 0.25
        });

        const mesh = new THREE.Mesh(blockGeo, blockMat);
        mesh.position.set(bx, 0.52, bz);
        scene.add(mesh);
        blocks.push({ mesh, hp: maxHp, maxHp, row: r });
      }
    }

    updateTopHud();
  }

  function getBlockColorByHp(hp, row) {
    if (hp === 4) return 0xa855f7;
    if (hp === 3) return 0xffd700;
    if (hp === 2) return 0x94a3b8;
    return era.particleColors[row % era.particleColors.length];
  }

  function showToast(msg) {
    const el = document.getElementById('bb-boost-toast');
    if (el) el.textContent = msg;
  }

  function updateTopHud() {
    const hearts = '❤️'.repeat(Math.max(0, lives)) + (hasShield ? '🛡️' : '');
    document.getElementById('bb-level-badge').textContent = `SEVİYE ${currentLevel}/250 | ${hearts}`;
    document.getElementById('bb-score').textContent = `Skor: ${score} | Blok: ${blocks.length} | Top: ${balls.length}`;
  }

  function spawn3DShards(pos, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color }));
      s.position.copy(pos);
      s.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 0.28, Math.random() * 0.24, (Math.random() - 0.5) * 0.28);
      s.userData.life = 22;
      scene.add(s);
      shards.push(s);
    }
  }

  function maybeSpawnPowerup(pos) {
    if (Math.random() > 0.28) return;
    const pType = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    const capsule = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.14, 8, 16),
      new THREE.MeshStandardMaterial({ color: pType.color, emissive: pType.color, emissiveIntensity: 0.7 })
    );
    capsule.rotation.x = Math.PI / 2;
    capsule.position.set(pos.x, 0.55, pos.z);
    scene.add(capsule);
    powerupDrops.push({ mesh: capsule, type: pType });
  }

  function applyPowerup(pType) {
    sound.playCoin();
    score += 40 * diff.rewardMult;
    showToast(`✨ BOOST: ${pType.label}`);

    const refBall = balls[0] || { mesh: { position: new THREE.Vector3(hero.position.x, 0.5, 6.0) }, vel: new THREE.Vector3(0.06, 0, -0.1) };
    const spd = getTargetSpeed(currentLevel);
    const pos = refBall.mesh.position;

    if (pType.id === 'steel') {
      balls.forEach(b => { b.type = 'steel'; b.mesh.material.color.setHex(0x94a3b8); b.mesh.material.emissive.setHex(0x38bdf8); });
    } else if (pType.id === 'double') {
      spawnBall(pos.x, pos.z, -refBall.vel.x || spd * 0.5, -Math.abs(refBall.vel.z), refBall.type);
    } else if (pType.id === 'doubleSteel') {
      balls.forEach(b => { b.type = 'steel'; b.mesh.material.color.setHex(0x94a3b8); b.mesh.material.emissive.setHex(0x38bdf8); });
      spawnBall(pos.x, pos.z, -refBall.vel.x || spd * 0.5, -Math.abs(refBall.vel.z), 'steel');
    } else if (pType.id === 'fire') {
      balls.forEach(b => { b.type = 'fire'; b.mesh.material.color.setHex(0xff4500); b.mesh.material.emissive.setHex(0xff2200); });
    } else if (pType.id === 'bomb') {
      balls.forEach(b => { b.type = 'bomb'; b.mesh.material.color.setHex(0xfacc15); b.mesh.material.emissive.setHex(0xf59e0b); });
    } else if (pType.id === 'penta') {
      [-0.65, -0.32, 0, 0.32, 0.65].forEach(ang => {
        if (balls.length < 8) spawnBall(pos.x, pos.z, Math.sin(ang) * spd, -Math.cos(ang) * spd, refBall.type);
      });
    }
    updateTopHud();
  }

  function damageBlock(index, dmg, ballType, impactPos) {
    const b = blocks[index];
    if (!b) return;

    b.hp -= dmg;
    hitCounter++;

    if (b.hp <= 0) {
      const bPos = b.mesh.position.clone();
      const bColor = b.mesh.material.color.getHex();
      spawn3DShards(bPos, bColor, 12);
      maybeSpawnPowerup(bPos);
      scene.remove(b.mesh);
      blocks.splice(index, 1);
      score += 15 * b.maxHp * diff.rewardMult;
      sound.playHit(hitCounter % 8);

      if (ballType === 'fire' || ballType === 'bomb') {
        const blastRadius = ballType === 'bomb' ? 3.4 : 2.3;
        sound.playExplosion();
        spawn3DShards(impactPos, ballType === 'bomb' ? 0xfacc15 : 0xff4500, 16);
        for (let k = blocks.length - 1; k >= 0; k--) {
          if (blocks[k].mesh.position.distanceTo(bPos) <= blastRadius) {
            const nb = blocks[k];
            spawn3DShards(nb.mesh.position, nb.mesh.material.color.getHex(), 8);
            scene.remove(nb.mesh);
            blocks.splice(k, 1);
            score += 15 * diff.rewardMult;
          }
        }
      }

      if (state.selectedChar === 'akira' && hitCounter % 6 === 0 && blocks.length > 0) {
        const extra = blocks.pop();
        spawn3DShards(extra.mesh.position, 0xff4500, 10);
        scene.remove(extra.mesh);
        score += 20 * diff.rewardMult;
      }
    } else {
      sound.playHit(2);
      spawn3DShards(b.mesh.position, 0xffffff, 5);
      const newCol = getBlockColorByHp(b.hp, b.row);
      b.mesh.material.color.setHex(newCol);
      b.mesh.material.emissive.setHex(newCol);
      b.mesh.scale.multiplyScalar(0.92);
    }
  }

  // =========================================================================
  // YÜKSEK HASSASİYETLİ, SIFIR GECİKMELİ DİNAMİK JOYSTICK KONTROLÜ
  // =========================================================================
  const hitRange = hasOverdrive ? 2.6 : 1.95;
  const joyZone = document.getElementById('bb-joy-zone');
  const joyKnob = document.getElementById('bb-joy-knob');
  const btnSwing = document.getElementById('bb-swing');
  let joyTouchId = null;
  let joyX = 0;
  let originX = 0;
  let originY = 0;
  const maxDeflect = 44;
  const keys = {};

  function updateJoy(cx, cy) {
    const rawDx = cx - originX;
    const rawDy = cy - originY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, maxDeflect);
    const angle = Math.atan2(rawDy, rawDx);

    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    joyKnob.style.transform = `translate3d(${knobX}px, ${knobY}px, 0)`;

    // Küçük ölü bölge (4px) sonrası doğrusal ve yüksek hassasiyetli hız (-1 ile +1 arası)
    if (dist < 4) {
      joyX = 0;
    } else {
      joyX = THREE.MathUtils.clamp(rawDx / maxDeflect, -1, 1);
    }
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      // Parmağın dokunduğu ilk noktayı merkez al -> 0 gecikme ile anında sağa/sola tepki verir
      originX = t.clientX;
      originY = t.clientY;
      joyX = 0;
    }
  }, { passive: false });

  const onDocTouchMove = (e) => {
    if (joyTouchId === null) return;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId) {
        updateJoy(e.touches[i].clientX, e.touches[i].clientY);
        break;
      }
    }
  };

  const onDocTouchEnd = (e) => {
    if (joyTouchId === null) return;
    let found = false;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId) found = true;
    }
    if (!found) {
      joyTouchId = null;
      joyX = 0;
      joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  document.addEventListener('touchmove', onDocTouchMove, { passive: false });
  document.addEventListener('touchend', onDocTouchEnd);
  document.addEventListener('touchcancel', onDocTouchEnd);

  let mouseJoy = false;
  joyZone.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    mouseJoy = true;
    originX = e.clientX;
    originY = e.clientY;
  });
  const onWinMouseMove = (e) => {
    if (mouseJoy) updateJoy(e.clientX, e.clientY);
  };
  const onWinMouseUp = () => {
    if (mouseJoy) {
      mouseJoy = false;
      joyX = 0;
      joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };
  window.addEventListener('mousemove', onWinMouseMove);
  window.addEventListener('mouseup', onWinMouseUp);

  btnSwing.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); sound.playLaser(); triggerSwordSwing(); }, { passive: false });
  btnSwing.addEventListener('mousedown', (e) => { e.stopPropagation(); sound.playLaser(); triggerSwordSwing(); });
  renderer.domElement.addEventListener('touchstart', (e) => { e.preventDefault(); sound.playLaser(); triggerSwordSwing(); }, { passive: false });

  const onKeyDown = (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') { sound.playLaser(); triggerSwordSwing(); }
  };
  const onKeyUp = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  buildLevel(currentLevel);

  let animId, tick = 0;

  function animate() {
    if (isGameOver) return;
    animId = requestAnimationFrame(animate);
    tick += 0.08;

    if (invulnTimer > 0) {
      invulnTimer--;
      hero.visible = Math.floor(invulnTimer / 4) % 2 === 0;
    } else {
      hero.visible = true;
    }

    // Optimize edilmiş yüksek hassasiyetli hareket (0.42 max hız)
    let vx = joyX * 0.42;
    if (keys['ArrowLeft'] || keys['KeyA']) vx -= 0.36;
    if (keys['ArrowRight'] || keys['KeyD']) vx += 0.36;
    hero.position.x = THREE.MathUtils.clamp(hero.position.x + vx, -6.9, 6.9);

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

    for (let i = powerupDrops.length - 1; i >= 0; i--) {
      const drop = powerupDrops[i];
      drop.mesh.position.z += 0.075;
      drop.mesh.rotation.z += 0.08;

      if (Math.abs(drop.mesh.position.z - hero.position.z) < 1.15 && Math.abs(drop.mesh.position.x - hero.position.x) < 1.65) {
        applyPowerup(drop.type);
        scene.remove(drop.mesh);
        powerupDrops.splice(i, 1);
        continue;
      }
      if (drop.mesh.position.z > 9.5) {
        scene.remove(drop.mesh);
        powerupDrops.splice(i, 1);
      }
    }

    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].maxHp > 1) blocks[i].mesh.rotation.y += 0.02;
    }

    const targetSpd = getTargetSpeed(currentLevel);

    for (let bIdx = balls.length - 1; bIdx >= 0; bIdx--) {
      const bObj = balls[bIdx];
      const bMesh = bObj.mesh;
      bMesh.position.add(bObj.vel);
      bMesh.rotation.x += 0.1;
      bMesh.rotation.z += 0.1;

      if (bMesh.position.x <= -7.6) { bMesh.position.x = -7.58; bObj.vel.x = Math.abs(bObj.vel.x); sound.playHit(1); }
      if (bMesh.position.x >= 7.6)  { bMesh.position.x = 7.58;  bObj.vel.x = -Math.abs(bObj.vel.x); sound.playHit(1); }
      if (bMesh.position.z <= -10.8) { bMesh.position.z = -10.78; bObj.vel.z = Math.abs(bObj.vel.z); sound.playHit(2); }

      if (bObj.vel.z > 0 && Math.abs(bMesh.position.z - (hero.position.z - 0.7)) < 0.78) {
        const distX = bMesh.position.x - hero.position.x;
        if (Math.abs(distX) <= hitRange) {
          triggerSwordSwing();
          sound.playLaser();
          const bounceAngle = THREE.MathUtils.clamp((distX / hitRange) * 0.95, -1.05, 1.05);
          bObj.vel.x = Math.sin(bounceAngle) * targetSpd;
          bObj.vel.z = -Math.cos(bounceAngle) * targetSpd;
          spawn3DShards(bMesh.position, hero.userData.weaponColor, 8);
        }
      }

      for (let i = blocks.length - 1; i >= 0; i--) {
        const blk = blocks[i];
        if (Math.abs(bMesh.position.x - blk.mesh.position.x) < 1.1 && Math.abs(bMesh.position.z - blk.mesh.position.z) < 0.72) {
          const isSteel = bObj.type === 'steel';
          const dmg = isSteel ? 99 : (bObj.type === 'fire' || bObj.type === 'bomb' ? 3 : 1);

          if (!isSteel) {
            bObj.vel.z *= -1;
            normalizeBallVelocity(bObj, targetSpd);
          }

          damageBlock(i, dmg, bObj.type, bMesh.position.clone());
          updateTopHud();
          if (!isSteel) break;
        }
      }

      // Son top kaçtığında: Kalkan varsa kurtar, yoksa 3 candan 1 eksilt ve kaldığı yerden dirilt!
      if (bMesh.position.z > 9.2) {
        scene.remove(bMesh);
        balls.splice(bIdx, 1);
        updateTopHud();

        if (balls.length === 0 && !levelTransitioning) {
          if (hasShield) {
            hasShield = false;
            if (shieldBar) scene.remove(shieldBar);
            spawnBall(hero.position.x, 5.5, targetSpd * 0.5, -targetSpd * 0.866, 'normal');
            sound.playCoin();
            showToast('🛡️ ENERJİ KALKANI SON TOPU KURTARDI!');
            updateTopHud();
          } else {
            lives--;
            sound.playExplosion();
            if (lives > 0) {
              invulnTimer = 60;
              spawnBall(hero.position.x, 5.5, targetSpd * 0.5, -targetSpd * 0.866, 'normal');
              showToast(`💔 1 CAN GİTTİ! KALAN CAN: ${lives} — DEVAM ET!`);
              updateTopHud();
            } else {
              updateTopHud();
              finish3DBlockBreaker(false);
              return;
            }
          }
        }
      }
    }

    if (blocks.length === 0 && !levelTransitioning) {
      levelTransitioning = true;
      sound.playWin();
      score += 100 * diff.rewardMult;

      if (currentLevel >= 250) {
        finish3DBlockBreaker(true);
        return;
      }

      currentLevel++;
      localStorage.setItem('animeverse_bb_level', String(currentLevel));
      showToast(`🎉 SEVİYE ${currentLevel} BAŞLIYOR!`);

      setTimeout(() => {
        if (!isGameOver) buildLevel(currentLevel);
      }, 900);
    }

    renderer.render(scene, camera);
  }
  animate();

  function finish3DBlockBreaker(isAllCompleted) {
    isGameOver = true;
    sound.stopMusic();
    isAllCompleted ? sound.playWin() : sound.playExplosion();
    let earnedGold = Math.floor(score / 2) + (isAllCompleted ? 500 * diff.rewardMult : 0);
    if (hasDoubleGold) earnedGold *= 2;

    const endBox = document.createElement('div');
    endBox.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.92); border:2px solid #00f3ff; padding:24px 36px; border-radius:16px; text-align:center; color:#ffd700; font-size:19px; font-weight:bold; z-index:30; pointer-events:auto;';
    endBox.innerHTML = `
      ${isAllCompleted ? '👑 250 SEVİYENİN TAMAMI TAMAMLANDI!' : `💀 OYUN BİTTİ! (Seviye ${currentLevel})`}<br/><br/>
      Skor: ${score} | Altın: +${earnedGold} 🪙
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
    window.removeEventListener('mousemove', onWinMouseMove);
    window.removeEventListener('mouseup', onWinMouseUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.dispose();
  };
}
