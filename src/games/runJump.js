import Phaser from 'phaser';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';

export function startRunJump(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];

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

        // Hareketli Arka Plan Yıldızları / Partikülleri
        const bgStars = [];
        for (let i = 0; i < 25; i++) {
          const star = scene.add.rectangle(Phaser.Math.Between(0, 800), Phaser.Math.Between(20, 360), 4, 4, secColor, 0.4);
          bgStars.push(star);
        }

        const ground = scene.add.rectangle(400, 420, 800, 60, 0x0b0d14);
        ground.setStrokeStyle(3, accentColor);
        scene.physics.add.existing(ground, true);

        const playerColor = isOverdrive ? 0xffd700 : (state.selectedChar === 'kuro' ? 0x00f3ff : accentColor);
        const player = scene.add.rectangle(130, 350, 36, 48, playerColor);
        player.setStrokeStyle(2, 0xffffff);
        scene.physics.add.existing(player);
        player.body.setCollideWorldBounds(true);

        const shieldAura = scene.add.circle(130, 350, 35).setStrokeStyle(2, 0x00f3ff).setVisible(hasShield);

        const obstacles = scene.physics.add.group();
        const coins = scene.physics.add.group();
        const infoText = scene.add.text(16, 14, '', { fontSize: '15px', fill: '#fff', fontFamily: 'Segoe UI', fontStyle: 'bold' });

        // Zıplama Şok Dalgası Efekti
        function spawnJumpRing(x, y) {
          const ring = scene.add.ellipse(x, y + 20, 40, 12, 0xffffff, 0.6);
          scene.tweens.add({ targets: ring, scaleX: 2, alpha: 0, duration: 250, onComplete: () => ring.destroy() });
        }

        const triggerJump = () => {
          if (isGameOver) return;
          if (player.body.touching.down) jumpCount = 0;
          if (jumpCount < maxJumps) {
            player.body.setVelocityY(-570);
            jumpCount++;
            spawnJumpRing(player.x, player.y);
            scene.tweens.add({ targets: player, angle: player.angle + 180, duration: 260 });
          }
        };

        scene.input.keyboard.on('keydown-SPACE', triggerJump);
        scene.input.keyboard.on('keydown-UP', triggerJump);
        scene.input.on('pointerdown', triggerJump);

        if (isOverdrive) {
          scene.time.delayedCall(10000, () => { isOverdrive = false; player.setFillStyle(playerColor); });
        }

        scene.time.addEvent({
          delay: Math.max(700, 1420 / diff.speedMult),
          loop: true,
          callback: () => {
            if (isGameOver) return;
            const speedX = -350 * diff.speedMult;
            const obsHeight = Phaser.Math.Between(35, 72);
            const obs = scene.add.rectangle(830, 390 - obsHeight / 2, 28, obsHeight, secColor);
            obs.setStrokeStyle(2, 0xffffff, 0.5);
            scene.physics.add.existing(obs);
            obs.body.setAllowGravity(false);
            obs.body.setVelocityX(speedX);
            obstacles.add(obs);

            if (Phaser.Math.Between(0, 10) > 4) {
              const coin = scene.add.circle(860, Phaser.Math.Between(200, 310), 10, 0xffd700);
              coin.setStrokeStyle(2, 0xffffff);
              scene.physics.add.existing(coin);
              coin.body.setAllowGravity(false);
              coin.body.setVelocityX(speedX);
              coins.add(coin);
            }
          }
        });

        scene.physics.add.collider(player, ground, () => { jumpCount = 0; player.angle = 0; });

        scene.physics.add.overlap(player, coins, (p, coin) => {
          coin.destroy();
          score += 25 * diff.rewardMult;
        });

        scene.physics.add.overlap(player, obstacles, (p, obs) => {
          if (isOverdrive || hasShield) {
            if (!isOverdrive) { hasShield = false; shieldAura.setVisible(false); }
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
          shieldAura.setPosition(player.x, player.y);

          // Hız İzi (Motion Trail)
          const ghost = scene.add.rectangle(player.x, player.y, 30, 42, playerColor, 0.25);
          scene.tweens.add({ targets: ghost, x: player.x - 30, alpha: 0, duration: 160, onComplete: () => ghost.destroy() });

          bgStars.forEach(s => {
            s.x -= 2 * diff.speedMult;
            if (s.x < 0) s.x = 800;
          });

          const jumpBadge = maxJumps === 2 ? '🥷 Çift Zıplama' : 'Dokun / Space ile Zıpla';
          infoText.setText(`Skor: ${Math.floor(score)} | ${jumpBadge} ${isOverdrive ? '⚡ OVERDRIVE' : ''}`);

          obstacles.getChildren().forEach(o => { if (o.x < -50) o.destroy(); });
          coins.getChildren().forEach(c => { if (c.x < -50) c.destroy(); });
        });

        function finishGame() {
          isGameOver = true;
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
  return () => { if (gameInstance) gameInstance.destroy(true); };
}
