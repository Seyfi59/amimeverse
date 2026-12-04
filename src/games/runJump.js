import Phaser from 'phaser';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';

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

  const maxJumps = state.selectedChar === 'kuro' ? 2 : 1;
  let jumpCount = 0;
  let score = 0;
  let isGameOver = false;
  let gameInstance = null;
  let moveDir = 0; // -1 sol, 1 sağ, 0 durgun
  const gravityY = state.selectedEra === 'postmodern' ? 980 : 1300;

  const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 450,
    parent: mountId,
    backgroundColor: era.bgColor,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { y: gravityY }, debug: false } },
    scene: {
      create() {
        const scene = this;
        const accentColor = Phaser.Display.Color.HexStringToColor(era.accent).color;
        const secColor = Phaser.Display.Color.HexStringToColor(era.secondary).color;

        const bgStars = [];
        for (let i = 0; i < 25; i++) {
          bgStars.push(scene.add.rectangle(Phaser.Math.Between(0, 800), Phaser.Math.Between(20, 360), 4, 4, secColor, 0.4));
        }

        const ground = scene.add.rectangle(400, 420, 800, 60, 0x0b0d14);
        ground.setStrokeStyle(3, accentColor);
        scene.physics.add.existing(ground, true);

        const playerColor = isOverdrive ? 0xffd700 : (state.selectedChar === 'kuro' ? 0x00f3ff : accentColor);
        const player = scene.add.rectangle(160, 350, 36, 48, playerColor);
        player.setStrokeStyle(2, 0xffffff);
        scene.physics.add.existing(player);
        player.body.setCollideWorldBounds(true);

        const shieldAura = scene.add.circle(160, 350, 35).setStrokeStyle(2, 0x00f3ff).setVisible(hasShield);

        const obstacles = scene.physics.add.group();
        const monsters = scene.physics.add.group();
        const coins = scene.physics.add.group();
        const infoText = scene.add.text(16, 14, '', { fontSize: '14px', fill: '#fff', fontFamily: 'Segoe UI', fontStyle: 'bold' });

        function spawnJumpRing(x, y) {
          const ring = scene.add.ellipse(x, y + 20, 40, 12, 0xffffff, 0.6);
          scene.tweens.add({ targets: ring, scaleX: 2, alpha: 0, duration: 250, onComplete: () => ring.destroy() });
        }

        const triggerJump = () => {
          if (isGameOver) return;
          if (player.body.touching.down) jumpCount = 0;
          if (jumpCount < maxJumps) {
            player.body.setVelocityY(-575);
            jumpCount++;
            sound.playJump();
            spawnJumpRing(player.x, player.y);
            scene.tweens.add({ targets: player, angle: player.angle + 180, duration: 260 });
          }
        };

        // Klavye Kontrolleri (A/D veya Sol/Sağ Ok + Space/Yukarı Ok)
        const cursors = scene.input.keyboard.createCursorKeys();
        const keyA = scene.input.keyboard.addKey('A');
        const keyD = scene.input.keyboard.addKey('D');
        const keyW = scene.input.keyboard.addKey('W');

        scene.input.keyboard.on('keydown-SPACE', triggerJump);
        scene.input.keyboard.on('keydown-UP', triggerJump);
        scene.input.keyboard.on('keydown-W', triggerJump);

        // Mobil & Fare Dokunmatik Kontrol Butonları (Sol Alt: Geri/İleri, Sağ Alt: Zıpla)
        const btnLeft = scene.add.rectangle(65, 415, 70, 38, 0xffffff, 0.2).setInteractive().setStrokeStyle(1, 0xffffff);
        scene.add.text(65, 415, '◀ GERİ', { fontSize: '12px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        btnLeft.on('pointerdown', () => { moveDir = -1; });
        btnLeft.on('pointerup', () => { if (moveDir === -1) moveDir = 0; });
        btnLeft.on('pointerout', () => { if (moveDir === -1) moveDir = 0; });

        const btnRight = scene.add.rectangle(150, 415, 70, 38, 0xffffff, 0.2).setInteractive().setStrokeStyle(1, 0xffffff);
        scene.add.text(150, 415, 'İLERİ ▶', { fontSize: '12px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        btnRight.on('pointerdown', () => { moveDir = 1; });
        btnRight.on('pointerup', () => { if (moveDir === 1) moveDir = 0; });
        btnRight.on('pointerout', () => { if (moveDir === 1) moveDir = 0; });

        const btnJump = scene.add.rectangle(725, 415, 95, 38, accentColor, 0.5).setInteractive().setStrokeStyle(1, 0xffffff);
        scene.add.text(725, 415, '▲ ZIPLA', { fontSize: '13px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        btnJump.on('pointerdown', triggerJump);

        if (isOverdrive) {
          scene.time.delayedCall(10000, () => { isOverdrive = false; player.setFillStyle(playerColor); });
        }

        // Engel, Yaratık ve Altın Üretici
        scene.time.addEvent({
          delay: Math.max(750, 1450 / diff.speedMult),
          loop: true,
          callback: () => {
            if (isGameOver) return;
            const speedX = -320 * diff.speedMult;
            const spawnType = Phaser.Math.Between(1, 10);

            if (spawnType <= 5) {
              // Sabit Tuzak / Engel
              const obsHeight = Phaser.Math.Between(35, 68);
              const obs = scene.add.rectangle(830, 390 - obsHeight / 2, 26, obsHeight, secColor);
              obs.setStrokeStyle(2, 0xffffff, 0.5);
              scene.physics.add.existing(obs);
              obs.body.setAllowGravity(false);
              obs.body.setVelocityX(speedX);
              obstacles.add(obs);
            } else {
              // Hareketli Yaratık (Zıplayan veya Uçan Canavar - Üstüne zıplayınca ezilir!)
              const isFlying = spawnType >= 8;
              const startY = isFlying ? 275 : 368;
              const monster = scene.add.circle(830, startY, 20, 0xff2a55);
              monster.setStrokeStyle(3, 0xffd700);
              scene.physics.add.existing(monster);
              monster.body.setAllowGravity(!isFlying);
              monster.body.setBounce(1, 1);
              monster.body.setVelocityX(speedX * 1.15);
              if (!isFlying) monster.body.setVelocityY(-240);
              monsters.add(monster);
            }

            if (Phaser.Math.Between(0, 10) > 4) {
              const coin = scene.add.circle(860, Phaser.Math.Between(190, 300), 10, 0xffd700);
              coin.setStrokeStyle(2, 0xffffff);
              scene.physics.add.existing(coin);
              coin.body.setAllowGravity(false);
              coin.body.setVelocityX(speedX);
              coins.add(coin);
            }
          }
        });

        scene.physics.add.collider(player, ground, () => { jumpCount = 0; player.angle = 0; });
        scene.physics.add.collider(monsters, ground);

        scene.physics.add.overlap(player, coins, (p, coin) => {
          coin.destroy();
          sound.playCoin();
          score += 25 * diff.rewardMult;
        });

        // Yaratık Çarpışması: Üstüne zıplarsan yaratığı ezersin!
        scene.physics.add.overlap(player, monsters, (p, monster) => {
          const isStomp = player.body.velocity.y > 0 && player.y < monster.y - 10;
          if (isStomp || isOverdrive) {
            sound.playHit(4);
            spawnJumpRing(monster.x, monster.y);
            monster.destroy();
            if (!isOverdrive) player.body.setVelocityY(-440);
            score += 40 * diff.rewardMult;
            return;
          }
          if (hasShield) {
            hasShield = false;
            shieldAura.setVisible(false);
            sound.playExplosion();
            monster.destroy();
            return;
          }
          finishGame();
        });

        // Sabit Engel Çarpışması
        scene.physics.add.overlap(player, obstacles, (p, obs) => {
          if (isOverdrive || hasShield) {
            if (!isOverdrive) { hasShield = false; shieldAura.setVisible(false); }
            sound.playExplosion();
            scene.cameras.main.shake(140, 0.008);
            obs.destroy();
            score += 20;
            return;
          }
          finishGame();
        });

        this.events.on('update', () => {
          if (isGameOver) return;
          score += 0.22 * diff.rewardMult;

          // İleri / Geri Hareket Uygulaması
          let vx = 0;
          if (cursors.left.isDown || keyA.isDown || moveDir === -1) vx = -280;
          else if (cursors.right.isDown || keyD.isDown || moveDir === 1) vx = 280;
          player.body.setVelocityX(vx);

          shieldAura.setPosition(player.x, player.y);

          const ghost = scene.add.rectangle(player.x, player.y, 30, 42, playerColor, 0.22);
          scene.tweens.add({ targets: ghost, x: player.x - 25, alpha: 0, duration: 150, onComplete: () => ghost.destroy() });

          bgStars.forEach(s => {
            s.x -= 2 * diff.speedMult;
            if (s.x < 0) s.x = 800;
          });

          const jumpBadge = maxJumps === 2 ? '🥷 Çift Zıplama' : 'A/D: İleri-Geri | Space: Zıpla';
          infoText.setText(`Skor: ${Math.floor(score)} | ${jumpBadge} (Yaratıkların üstüne zıpla!)`);

          obstacles.getChildren().forEach(o => { if (o.x < -50) o.destroy(); });
          monsters.getChildren().forEach(m => { if (m.x < -50) m.destroy(); });
          coins.getChildren().forEach(c => { if (c.x < -50) c.destroy(); });
        });

        function finishGame() {
          isGameOver = true;
          sound.stopMusic();
          sound.playExplosion();
          scene.cameras.main.shake(250, 0.015);
          scene.physics.pause();
          let earnedGold = Math.floor(score / 4);
          if (hasDoubleGold) earnedGold *= 2;

          scene.add.rectangle(400, 225, 460, 170, 0x000000, 0.88).setStrokeStyle(2, 0x00f3ff);
          scene.add.text(400, 225, `🏃‍♂️ KOŞU TAMAMLANDI!\nSkor: ${Math.floor(score)} | Kazanılan: +${earnedGold} 🪙`, {
            fontSize: '22px', fill: '#ffd700', align: 'center', fontFamily: 'Segoe UI'
          }).setOrigin(0.5);

          onGameEnd(earnedGold);
        }
      }
    }
  };

  gameInstance = new Phaser.Game(config);
  return () => { sound.stopMusic(); if (gameInstance) gameInstance.destroy(true); };
}
