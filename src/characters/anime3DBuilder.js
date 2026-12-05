import * as THREE from 'three';
import { OUTFITS, WEAPONS } from './animeRoster.js';

export function create3DAnimeCharacter(charId, isOverdrive = false, equippedOutfitId = 'tunic', equippedWeaponId = 'katana', customLook = {}) {
  const group = new THREE.Group();

  const defaultHairColors = { akira: 0xdc2626, kuro: 0x0f172a, nova: 0xc026d3 };
  const hairColor = customLook.hairColor || defaultHairColors[charId] || 0xdc2626;
  const bodyType = customLook.bodyType || 'human';     // human, skeleton, ghost, zombie
  const headShape = customLook.headShape || 'standard'; // standard, triangle, horse, donkey, skull, pumpkin
  const hairStyle = customLook.hairStyle || 'spiky';    // spiky, long, bun, cyber, none

  const outfit = OUTFITS.find(o => o.id === equippedOutfitId) || OUTFITS[0];
  const weapon = WEAPONS.find(w => w.id === equippedWeaponId) || WEAPONS[0];
  const activeWeaponColor = isOverdrive ? 0xffd700 : weapon.color;
  const activeCapeColor = customLook.capeColor || outfit.capeColor;
  const activeBodyColor = customLook.bodyColor || outfit.color;

  const isGhost = bodyType === 'ghost';
  const isSkeleton = bodyType === 'skeleton';
  const isZombie = bodyType === 'zombie';

  const skinColor = isZombie ? 0x4d7c0f : (isSkeleton ? 0xf1f5f9 : (isGhost ? 0xe0f2fe : 0xffedd5));
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.4,
    transparent: isGhost,
    opacity: isGhost ? 0.65 : 1.0,
    emissive: isGhost ? 0x38bdf8 : 0x000000,
    emissiveIntensity: isGhost ? 0.45 : 0
  });

  // =========================================================================
  // 1. VÜCUT YAPISI (İnsan, İskelet, Hayalet, Zombi)
  // =========================================================================
  if (isSkeleton) {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), boneMat);
    spine.position.y = 0.88;
    group.add(spine);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.34), boneMat);
      rib.position.set(0, 0.68 + r * 0.18, 0);
      group.add(rib);
    }
  } else if (isGhost) {
    const ghostBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.56, 1.15, 12),
      skinMat
    );
    ghostBody.position.y = 0.72;
    group.add(ghostBody);
  } else {
    // Normal İnsan veya Zombi Gövdesi
    const torsoColor = isZombie ? 0x0369a1 : activeBodyColor;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.38, 0.95, 12),
      new THREE.MeshStandardMaterial({ color: torsoColor, roughness: 0.35, metalness: outfit.shoulderPads && !isZombie ? 0.65 : 0.2 })
    );
    body.position.y = 0.85;
    group.add(body);

    if (isZombie) {
      const tear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.42), new THREE.MeshStandardMaterial({ color: 0x365314 }));
      tear.position.set(-0.14, 0.95, 0);
      group.add(tear);
    } else if (outfit.shoulderPads) {
      const chestPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.45, 0.48),
        new THREE.MeshStandardMaterial({ color: activeCapeColor, metalness: 0.75, roughness: 0.2 })
      );
      chestPlate.position.set(0, 1.05, 0);
      const padL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: activeCapeColor, metalness: 0.8 }));
      padL.position.set(-0.42, 1.25, 0);
      const padR = padL.clone();
      padR.position.set(0.42, 1.25, 0);
      group.add(chestPlate, padL, padR);
    }
  }

  // Dalgalanan Pelerin
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.78, 0.08),
    new THREE.MeshStandardMaterial({
      color: activeCapeColor,
      emissive: activeCapeColor,
      emissiveIntensity: 0.3,
      transparent: isGhost,
      opacity: isGhost ? 0.5 : 1.0
    })
  );
  cape.position.set(0, 0.85, 0.26);
  cape.rotation.x = 0.25;
  group.add(cape);

  // =========================================================================
  // 2. KAFA ŞEKLİ (Standart, Üçgen, At, Eşek, Kurukafa, Balkabağı)
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.58;

  if (headShape === 'triangle') {
    // Üçgen Piramit Kafa
    const triHead = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.68, 3), skinMat);
    triHead.position.y = 0.05;
    headGroup.add(triHead);
  } else if (headShape === 'horse' || headShape === 'donkey') {
    // At veya Eşek Kafası (Uzun Burun, Kulaklar ve Yele)
    const isDonkey = headShape === 'donkey';
    const animalMat = new THREE.MeshStandardMaterial({ color: isDonkey ? 0x64748b : 0x78350f, roughness: 0.7 });
    const maneMat = new THREE.MeshStandardMaterial({ color: isDonkey ? 0x1e293b : 0x271308 });

    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.52), animalMat);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.48), new THREE.MeshStandardMaterial({ color: isDonkey ? 0xcbd5e1 : 0x92400e }));
    muzzle.position.set(0, -0.06, -0.38);

    const earH = isDonkey ? 0.55 : 0.32;
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.1, earH, 0.12), animalMat);
    earL.position.set(-0.15, 0.32 + earH * 0.3, 0.05);
    earL.rotation.z = isDonkey ? 0.22 : 0.05;
    const earR = earL.clone();
    earR.position.set(0.15, 0.32 + earH * 0.3, 0.05);
    earR.rotation.z = isDonkey ? -0.22 : -0.05;

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.2), maneMat);
    mane.position.set(0, 0.08, 0.28);

    headGroup.add(cranium, muzzle, earL, earR, mane);
  } else if (headShape === 'skull') {
    // Kurukafa
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.54), boneMat);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.42), boneMat);
    jaw.position.set(0, -0.28, -0.04);
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const sL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.06), socketMat); sL.position.set(-0.13, 0.04, -0.26);
    const sR = sL.clone(); sR.position.set(0.13, 0.04, -0.26);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 3), socketMat); nose.position.set(0, -0.08, -0.27);
    headGroup.add(cranium, jaw, sL, sR, nose);
  } else if (headShape === 'pumpkin') {
    // Oyulmuş Parlayan Balkabağı Kafası
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 });
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.56, 0.6), pumpMat);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.12), new THREE.MeshStandardMaterial({ color: 0x15803d }));
    stem.position.set(0, 0.34, 0);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const eL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 3), glowMat); eL.position.set(-0.14, 0.06, -0.3);
    const eR = eL.clone(); eR.position.set(0.14, 0.06, -0.3);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.05), glowMat); mouth.position.set(0, -0.12, -0.3);
    headGroup.add(pump, stem, eL, eR, mouth);
  } else {
    // Standart Anime Kafası
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), skinMat);
    headGroup.add(head);
  }

  // Parlayan Gözler (Kurukafa ve Balkabağı hariç)
  if (headShape !== 'skull' && headShape !== 'pumpkin') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: customLook.eyeColor || activeWeaponColor });
    const eyeZ = (headShape === 'horse' || headShape === 'donkey') ? -0.27 : -0.28;
    const eyeX = (headShape === 'horse' || headShape === 'donkey') ? 0.18 : 0.11;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
    eyeL.position.set(-eyeX, 0.02, eyeZ);
    const eyeR = eyeL.clone();
    eyeR.position.set(eyeX, 0.02, eyeZ);
    headGroup.add(eyeL, eyeR);
  }

  // =========================================================================
  // 3. SAÇ ŞEKLİ (Dikenli, Uzun Dalgalı, Samuray Topuzu, Siber Vizör, Yok)
  // =========================================================================
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.4 });
  if (hairStyle === 'spiky') {
    for (let i = 0; i < 7; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 6), hairMat);
      const angle = (i / 7) * Math.PI * 2;
      spike.position.set(Math.cos(angle) * 0.22, 0.24, Math.sin(angle) * 0.22);
      spike.rotation.z = -Math.cos(angle) * 0.5;
      spike.rotation.x = Math.sin(angle) * 0.5;
      headGroup.add(spike);
    }
  } else if (hairStyle === 'long') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    cap.position.y = 0.04;
    const backFlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.22), hairMat);
    backFlow.position.set(0, -0.25, 0.24);
    headGroup.add(cap, backFlow);
  } else if (hairStyle === 'bun') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), hairMat);
    bun.position.set(0, 0.42, 0.08);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 6), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.42, 0.08);
    headGroup.add(cap, bun, pin);
  } else if (hairStyle === 'cyber') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.36), new THREE.MeshBasicMaterial({ color: 0x00f3ff }));
    visor.position.set(0, 0.04, -0.16);
    const antL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.36, 5), hairMat);
    antL.position.set(-0.28, 0.32, 0);
    const antR = antL.clone();
    antR.position.set(0.28, 0.32, 0);
    headGroup.add(visor, antL, antR);
  }

  group.add(headGroup);

  // =========================================================================
  // 4. HAREKETLİ KOLLAR, BACAKLAR VE SİLAH
  // =========================================================================
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.42, 1.22, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(isSkeleton ? 0.11 : 0.16, 0.52, isSkeleton ? 0.11 : 0.16), skinMat);
  leftArm.position.set(0, -0.22, 0);
  leftArmPivot.add(leftArm);
  group.add(leftArmPivot);

  const legMat = isSkeleton ? skinMat : new THREE.MeshStandardMaterial({ color: isZombie ? 0x312e81 : 0x0f172a, transparent: isGhost, opacity: isGhost ? 0.5 : 1 });
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.5, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(isSkeleton ? 0.12 : 0.18, 0.5, isSkeleton ? 0.12 : 0.2), legMat);
  leftLeg.position.set(0, -0.25, 0);
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.5, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(isSkeleton ? 0.12 : 0.18, 0.5, isSkeleton ? 0.12 : 0.2), legMat);
  rightLeg.position.set(0, -0.25, 0);
  rightLegPivot.add(rightLeg);
  group.add(leftLegPivot, rightLegPivot);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.44, 1.22, 0);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(isSkeleton ? 0.11 : 0.16, 0.48, isSkeleton ? 0.11 : 0.16), skinMat);
  arm.position.set(0, -0.15, -0.15);
  arm.rotation.x = Math.PI / 3;
  weaponPivot.add(arm);

  if (weapon.type === 'staff') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.95, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    rod.position.set(0, 0.3, -0.35);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), new THREE.MeshBasicMaterial({ color: activeWeaponColor }));
    orb.position.set(0, 1.28, -0.35);
    weaponPivot.add(rod, orb);
  } else if (weapon.type === 'great') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    hilt.position.set(0, 0, -0.35);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 0.24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: activeWeaponColor, emissiveIntensity: 0.85 }));
    blade.position.set(0, 1.05, -0.35);
    weaponPivot.add(hilt, blade);
  } else if (weapon.type === 'spear') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    rod.position.set(0, 0.35, -0.35);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), new THREE.MeshBasicMaterial({ color: activeWeaponColor }));
    tip.position.set(0, 1.45, -0.35);
    weaponPivot.add(rod, tip);
  } else {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    hilt.position.set(0, 0, -0.35);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 0.14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: activeWeaponColor, emissiveIntensity: 0.9 }));
    blade.position.set(0, 0.95, -0.35);
    weaponPivot.add(hilt, blade);
  }

  group.add(weaponPivot);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({ color: activeWeaponColor, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.02;
  group.add(auraRing);

  group.userData = {
    weaponPivot,
    leftArmPivot,
    leftLeg: leftLegPivot,
    rightLeg: rightLegPivot,
    cape,
    auraRing,
    weaponColor: activeWeaponColor
  };
  return group;
}
