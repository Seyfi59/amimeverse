import * as THREE from 'three';
import { OUTFITS, WEAPONS } from './animeRoster.js';

export function create3DAnimeCharacter(charId, isOverdrive = false, equippedOutfitId = 'tunic', equippedWeaponId = 'katana', customLook = {}) {
  const group = new THREE.Group();

  const defaultHairColors = { akira: 0xdc2626, kuro: 0x0f172a, nova: 0xc026d3 };
  const hairColor = customLook.hairColor || defaultHairColors[charId] || 0xdc2626;

  const outfit = OUTFITS.find(o => o.id === equippedOutfitId) || OUTFITS[0];
  const weapon = WEAPONS.find(w => w.id === equippedWeaponId) || WEAPONS[0];
  const activeWeaponColor = isOverdrive ? 0xffd700 : weapon.color;
  const activeCapeColor = customLook.capeColor || outfit.capeColor;
  const activeBodyColor = customLook.bodyColor || outfit.color;

  // Gövde
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 0.95, 12),
    new THREE.MeshStandardMaterial({ color: activeBodyColor, roughness: 0.3, metalness: outfit.shoulderPads ? 0.65 : 0.25 })
  );
  body.position.y = 0.85;
  group.add(body);

  // Zırh Göğüs Plakası & Omuzluklar
  if (outfit.shoulderPads) {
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

  // Dalgalanan Pelerin
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.78, 0.08),
    new THREE.MeshStandardMaterial({ color: activeCapeColor, emissive: activeCapeColor, emissiveIntensity: 0.3 })
  );
  cape.position.set(0, 0.85, 0.26);
  cape.rotation.x = 0.25;
  group.add(cape);

  // Kafa ve Anime Saçları
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffedd5 }));
  head.position.y = 1.58;
  group.add(head);

  const hairGroup = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 6), new THREE.MeshStandardMaterial({ color: hairColor }));
    const angle = (i / 7) * Math.PI * 2;
    spike.position.set(Math.cos(angle) * 0.22, 1.78, Math.sin(angle) * 0.22);
    spike.rotation.z = -Math.cos(angle) * 0.5;
    spike.rotation.x = Math.sin(angle) * 0.5;
    hairGroup.add(spike);
  }
  group.add(hairGroup);

  // Parlayan Gözler
  const eyeMat = new THREE.MeshBasicMaterial({ color: customLook.eyeColor || activeWeaponColor });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeL.position.set(-0.11, 1.58, -0.28);
  const eyeR = eyeL.clone();
  eyeR.position.set(0.11, 1.58, -0.28);
  group.add(eyeL, eyeR);

  // Hareketli Sol Kol
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.42, 1.22, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), new THREE.MeshStandardMaterial({ color: 0xffedd5 }));
  leftArm.position.set(0, -0.22, 0);
  leftArmPivot.add(leftArm);
  group.add(leftArmPivot);

  // Bacak Pivotları (Gerçekçi Yürüme Salınımı İçin)
  const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.5, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.2), legMat);
  leftLeg.position.set(0, -0.25, 0);
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.5, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.2), legMat);
  rightLeg.position.set(0, -0.25, 0);
  rightLegPivot.add(rightLeg);
  group.add(leftLegPivot, rightLegPivot);

  // Sağ Kol & Kuşanılan Silah Pivotu
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.44, 1.22, 0);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), new THREE.MeshStandardMaterial({ color: 0xffedd5 }));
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
