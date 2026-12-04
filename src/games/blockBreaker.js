import Phaser from 'phaser';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';
import { sound } from '../audio/soundEngine.js';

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

  let score = 0;
  let hitCounter = 0;
  let gameInstance = null;

  const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 520,
    parent: mountId,
    backgroundColor: era.bgColor,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
    scene: {
      create() {
        const scene = this;
        scene.add.grid(400, 260, 800, 520, 40, 40, 0x000000, 0, Phaser.Display.Color.HexStringToColor(era.accent).color, 0.08);

        const paddleWidth = hasOverdrive ? 210 : 130;
        const paddle = scene.add.rectangle(400, 485, paddleWidth, 16, 0xffffff);
        paddle.setStrokeStyle(3, Phaser.Display.Color.HexStringToColor(era.secondary).color);
        scene.physics.add.existing(paddle, true);

        const ballColor = Phaser.Display.Color.HexStringToColor(era.accent).color;
        const ball = scene.add.circle(400, 450, 10, ballColor);
        ball.setStrokeStyle(2, 0xffffff);
        scene.physics.add.existing(ball);
        ball.body.setCollideWorldBounds(true, 1, 1);
        ball.body.setBounce(1, 1);
        ball.body.onWorldBounds = true;

        const baseSpeed = 290 * diff.speedMult;
        ball.body.setVelocity(baseSpeed * 0.7, -baseSpeed);

        let shieldLine = hasShield ? scene.add.rectangle(400, 515, 800, 6, 0x00f3ff) : null;

        function spawnExplosion(x, y, color) {
          for (let i = 0; i < 10; i++) {
            const p = scene.add.rectangle(x, y, 6, 6, color);
            scene.tweens.add({
              targets: p, x: x + Phaser.Math.Between(-55, 55), y: y + Phaser.Math.Between(-55, 55),
              alpha: 0, scale: 0.2, duration: 380, onComplete: () => p.destroy()
            });
          }
        }

        const blocks = scene.physics.add.staticGroup();
        const colors = era.particleColors;
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 9; col++) {
            const bx = 85 + col * 78;
            const by = 68 + row * 36;
            const block = scene.add.rectangle(bx, by, 68, 24, colors[row % colors.length]);
            block.setStrokeStyle(2, 0xffffff, 0.45);
            blocks.add(block);
          }
        }

        const infoText = scene.add.text(16, 14, `Skor: 0 | ${state.selectedChar.toUpperCase()}`, {
          fontSize: '16px', fill: '#fff', fontFamily: 'Segoe UI', fontStyle: 'bold'
        });

        const movePaddle = (pointer) => {
          paddle.x = Phaser.Math.Clamp(pointer.x, paddleWidth / 2, 800 - paddleWidth / 2);
          paddle.body.updateFromGameObject();
        };
        scene.input.on('pointermove', movePaddle);
        scene.input.on('pointerdown', movePaddle);

        scene.physics.add.collider(ball, paddle, () => {
          const diffX = ball.x - paddle.x;
          ball.body.setVelocityX(diffX * 4.2);
          sound.playJump();
          spawnExplosion(ball.x, ball.y, 0xffffff);
        });

        scene.physics.add.collider(ball, blocks, (b, block) => {
          hitCounter++;
          const bx = block.x, by = block.y, bColor = block.fillColor;
          block.destroy();
          sound.playHit(hitCounter % 8);
          spawnExplosion(bx, by, bColor);
          scene.cameras.main.shake(90, 0.004);
          score += 10 * diff.rewardMult;

          if (state.selectedChar === 'akira' && hitCounter % 5 === 0) {
            const remaining = blocks.getChildren();
            if (remaining.length > 0) {
              const target = remaining[0];
              sound.playExplosion();
              spawnExplosion(target.x, target.y, 0xff4500);
              target.destroy();
              score += 15 * diff.rewardMult;
              infoText.setText(`🔥 AKIRA ALEV PATLAMASI! | Skor: ${score}`);
            }
          } else {
            infoText.setText(`Skor: ${score} | Kalan Blok: ${blocks.countActive()}`);
          }

          if (blocks.countActive() === 0) finishGame(true);
        });

        this.events.on('update', () => {
          const trail = scene.add.circle(ball.x, ball.y, 6, ballColor, 0.35);
          scene.tweens.add({ targets: trail, alpha: 0, scale: 0.1, duration: 180, onComplete: () => trail.destroy() });
        });

        scene.physics.world.on('worldbounds', (body, up, down) => {
          if (down) {
            if (hasShield) {
              hasShield = false;
              if (shieldLine) shieldLine.destroy();
              ball.body.setVelocityY(-baseSpeed);
              sound.playCoin();
              scene.cameras.main.shake(150, 0.008);
              infoText.setText('🛡️ ENERJİ KALKANI DEVREYE GİRDİ!');
            } else {
              finishGame(false);
            }
          }
        });

        function finishGame(isWin) {
          sound.stopMusic();
          isWin ? sound.playWin() : sound.playExplosion();
          scene.physics.pause();
          let earnedGold = Math.floor(score / 2) + (isWin ? 50 * diff.rewardMult : 0);
          if (hasDoubleGold) earnedGold *= 2;

          scene.add.rectangle(400, 260, 460, 180, 0x000000, 0.88).setStrokeStyle(2, 0x00f3ff);
          scene.add.text(400, 260, `${isWin ? '🎉 BÖLÜM TEMİZLENDİ!' : '💀 OYUN BİTTİ!'}\nKazanılan Altın: +${earnedGold} 🪙`, {
            fontSize: '24px', fill: '#ffd700', align: 'center', fontFamily: 'Segoe UI'
          }).setOrigin(0.5);

          onGameEnd(earnedGold);
        }
      }
    }
  };

  gameInstance = new Phaser.Game(config);
  return () => { sound.stopMusic(); if (gameInstance) gameInstance.destroy(true); };
}
