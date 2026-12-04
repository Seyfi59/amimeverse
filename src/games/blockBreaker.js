import Phaser from 'phaser';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';

export function startBlockBreaker(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];

  // Aktif boostları kontrol et ve tüket
  const hasDoubleGold = state.activeBoosts.includes('doubleGold');
  let hasShield = state.activeBoosts.includes('shield');
  const hasOverdrive = state.activeBoosts.includes('overdrive');

  // Kullanılan boostları stoktan düş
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
    physics: {
      default: 'arcade',
      arcade: { gravity: { y: 0 }, debug: false }
    },
    scene: {
      create() {
        const scene = this;

        // Raket (Overdrive varsa daha geniş başlar)
        const paddleWidth = hasOverdrive ? 200 : 120;
        const paddle = scene.add.rectangle(400, 485, paddleWidth, 16, 0xffffff);
        scene.physics.add.existing(paddle, true);

        // Top
        const ball = scene.add.circle(400, 450, 9, Phaser.Display.Color.HexStringToColor(era.accent).color);
        scene.physics.add.existing(ball);
        ball.body.setCollideWorldBounds(true, 1, 1);
        ball.body.setBounce(1, 1);
        ball.body.onWorldBounds = true;

        const baseSpeed = 280 * diff.speedMult;
        ball.body.setVelocity(baseSpeed * 0.7, -baseSpeed);

        // Alt Kalkan Çizgisi (Shield boostu varsa)
        let shieldLine = null;
        if (hasShield) {
          shieldLine = scene.add.rectangle(400, 515, 800, 6, 0x00f3ff);
        }

        // Çağ Temalı Bloklar
        const blocks = scene.physics.add.staticGroup();
        const colors = state.selectedEra === 'space'
          ? [0x00f3ff, 0xff2a85, 0x9b59b6, 0x2ecc71]
          : state.selectedEra === 'medieval'
          ? [0xf1c40f, 0x95a5a6, 0xe67e22, 0xd35400]
          : [0xe67e22, 0xd35400, 0xc0392b, 0xf39c12];

        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 9; col++) {
            const bx = 85 + col * 78;
            const by = 65 + row * 36;
            const block = scene.add.rectangle(bx, by, 68, 24, colors[row % colors.length]);
            block.setStrokeStyle(2, 0xffffff, 0.3);
            blocks.add(block);
          }
        }

        // Üst Bilgi Metni
        const infoText = scene.add.text(16, 14, `Skor: 0 | Karakter: ${state.selectedChar.toUpperCase()}`, {
          fontSize: '16px', fill: '#fff', fontFamily: 'Segoe UI'
        });

        // Fare ile Raket Kontrolü
        scene.input.on('pointermove', (pointer) => {
          paddle.x = Phaser.Math.Clamp(pointer.x, paddleWidth / 2, 800 - paddleWidth / 2);
          paddle.body.updateFromGameObject();
        });

        // Raket - Top Çarpışması
        scene.physics.add.collider(ball, paddle, () => {
          const diffX = ball.x - paddle.x;
          ball.body.setVelocityX(diffX * 4);
        });

        // Blok - Top Çarpışması + Anime Karakter Yeteneği
        scene.physics.add.collider(ball, blocks, (b, block) => {
          hitCounter++;
          block.destroy();
          score += 10 * diff.rewardMult;

          // Akira Pasif Yeteneği: Her 5 vuruşta yakındaki 1 bloğu daha alevle patlatır
          if (state.selectedChar === 'akira' && hitCounter % 5 === 0) {
            const remaining = blocks.getChildren();
            if (remaining.length > 0) {
              remaining[0].destroy();
              score += 15 * diff.rewardMult;
              infoText.setText(`🔥 AKIRA ALEV PATLAMASI! | Skor: ${score}`);
            }
          } else {
            infoText.setText(`Skor: ${score} | Kalan Blok: ${blocks.countActive()}`);
          }

          // Tüm bloklar bittiyse Zafer!
          if (blocks.countActive() === 0) {
            finishGame(true);
          }
        });

        // Alt duvara düşme kontrolü
        scene.physics.world.on('worldbounds', (body, up, down) => {
          if (down) {
            if (hasShield) {
              hasShield = false;
              if (shieldLine) shieldLine.destroy();
              ball.body.setVelocityY(-baseSpeed);
              infoText.setText('🛡️ ENERJİ KALKANI SENİ KURTARDI!');
            } else {
              finishGame(false);
            }
          }
        });

        function finishGame(isWin) {
          scene.physics.pause();
          let earnedGold = Math.floor(score / 2) + (isWin ? 50 * diff.rewardMult : 0);
          if (hasDoubleGold) earnedGold *= 2;

          const msg = isWin
            ? `🎉 BÖLÜM TEMİZLENDİ!\nKazanılan Altın: +${earnedGold} 🪙`
            : `💀 OYUN BİTTİ!\nKazanılan Altın: +${earnedGold} 🪙`;

          scene.add.rectangle(400, 260, 460, 180, 0x000000, 0.85);
          scene.add.text(400, 260, msg, {
            fontSize: '24px', fill: '#ffd700', align: 'center', fontFamily: 'Segoe UI'
          }).setOrigin(0.5);

          onGameEnd(earnedGold);
        }
      }
    }
  };

  gameInstance = new Phaser.Game(config);
  return () => { if (gameInstance) gameInstance.destroy(true); };
}
