import * as THREE from 'three';

export function create3DAnimeCharacter(charId, isOverdrive = false) {
  const group = new THREE.Group();

  // Karaktere özel renk paleti
  const palettes = {
    akira: { hair: 0xdc2626, outfit: 0x1e1b4b, weapon: 0xff4500, aura: 0xff6b00, weaponType: 'staff' },
    kuro:  { hair: 0x0f172a, outfit: 0x0284c7, weapon: 0x00f3ff, aura: 0x00f3ff, weaponType: 'katana' },
    nova:  { hair: 0xc026d3, outfit: 0x4c1d95, weapon: 0xe879f9, aura: 0xf0abfc, weaponType: 'blade' }
  };
  const pal = palettes[charId] || palettes.akira;
  const activeWeaponColor = isOverdrive ? 0xffd700 : pal.weapon;

  // Gövde (Anime Zırhı / Pelerin)
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 0.95, 12),
    new THREE.MeshStandardMaterial({ color: pal.outfit, roughness: 0.3, metalness: 0.4 })
  );
  body.position.y = 0.85;
  group.add(body);

  // Dalgalanan Enerji Atkısı / Pelerini
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.75, 0.08),
    new THREE.MeshStandardMaterial({ color: activeWeaponColor, emissive: activeWeaponColor, emissiveIntensity: 0.35 })
  );
  cape.position.set(0, 0.85, 0.25);
  cape.rotation.x = 0.25;
  group.add(cape);

  // Kafa ve Anime Dikenli Saçlar
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffedd5 })
  );
  head.position.y = 1.58;
  group.add(head);

  const hairGroup = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.48, 6),
      new THREE.MeshStandardMaterial({ color: pal.hair })
    );
    const angle = (i / 7) * Math.PI * 2;
    spike.position.set(Math.cos(angle) * 0.22, 1.78, Math.sin(angle) * 0.22);
    spike.rotation.z = -Math.cos(angle) * 0.5;
    spike.rotation.x = Math.sin(angle) * 0.5;
    hairGroup.add(spike);
  }
  group.add(hairGroup);

  // Parlayan Anime Gözleri
  const eyeMat = new THREE.MeshBasicMaterial({ color: activeWeaponColor });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeL.position.set(-0.11, 1.58, -0.28);
  const eyeR = eyeL.clone();
  eyeR.position.set(0.11, 1.58, -0.28);
  group.add(eyeL, eyeR);

  // Bacaklar (Koşu animasyonu için ayrı gruplar)
  const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.2), legMat);
  leftLeg.position.set(-0.14, 0.25, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.set(0.14, 0.25, 0);
  group.add(leftLeg, rightLeg);

  // Sağ Kol ve Kılıç / Büyü Asası Pivotu (Savurma Animasyonu İçin)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.42, 1.15, 0);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.45, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xffedd5 })
  );
  arm.position.set(0, -0.15, -0.15);
  arm.rotation.x = Math.PI / 3;
  weaponPivot.add(arm);

  if (pal.weaponType === 'staff') {
    // Akira: Ateş Kristalli Büyü Asası
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.6 })
    );
    rod.position.set(0, 0.3, -0.35);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22),
      new THREE.MeshBasicMaterial({ color: activeWeaponColor })
    );
    orb.position.set(0, 1.25, -0.35);
    weaponPivot.add(rod, orb);
  } else {
    // Kuro & Nova: Parlayan Enerji Katanası / Işın Kılıcı
    const hilt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    hilt.position.set(0, 0, -0.35);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.65, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: activeWeaponColor, emissiveIntensity: 0.9 })
    );
    blade.position.set(0, 0.95, -0.35);
    weaponPivot.add(hilt, blade);
  }

  group.add(weaponPivot);

  // Zemin Aura Halkası
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({ color: activeWeaponColor, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.02;
  group.add(auraRing);

  group.userData = { weaponPivot, leftLeg, rightLeg, cape, auraRing, weaponColor: activeWeaponColor };
  return group;
}
