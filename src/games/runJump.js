import Phaser from 'phaser';
import { ERAS, DIFFICULTIES } from '../themes/eras.js';

export function startRunJump(mountId, state, onGameEnd) {
  const era = ERAS[state.selectedEra];
  const diff = DIFFICULTIES[state.selectedDifficulty];

  // Aktif boostları kontrol et ve stoktan düş
  const hasDoubleGold = state.activeBoosts.includes('doubleGold');
  let hasShield = state.activeBoosts.includes('shield');
  let isOverdrive = state.activeBoosts.includes('overdrive');

  ['doubleGold', 'shield', 'overdrive'].forEach(bId => {
    const idx = state.activeBoosts.indexOf(bId);
    if (idx !== -1) state.activeBoosts.splice(idx, 1);
  });

  // Kuro karakteri seçiliyse havada çift zıplama aktif olur
  const maxJumps = state.selectedChar === 'kuro' ? 2 : 1;
  let jumpCount = 0;
  let score = 0;
  let isGameOver = false;
  let gameInstance = null;

  // Uzay çağında daha hafif yerçekimi
  const gravityY = state.selectedEra === 'space' ? 950 : 1300;

  const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 450,
    parent: mountId,
    backgroundColor: era.bgColor,
    physics: {
      default: 'arcade',
      arcade: { gravity: { y: gravityY }, debug: false }
    },
    scene: {
      create() {
        const scene = this;

        // Zemin Platformu
        const ground = scene.add.rectangle(400, 420, 800, 60, 0x111111);
        ground.setStrokeStyle(3, Phaser.Display.Color.HexStringToColor(era.accent).color);
        scene.physics.add.existing(ground, true);

        // Anime Koşucu Karakteri
        const playerColor = isOverdrive ? 0xffd700 : (state.selectedChar === 'kuro' ? 0x00f3ff : 0xff2a85);
        const player = scene.add.rectangle(130, 350, 36, 48, playerColor);
        player.setStrokeStyle(2, 0xffffff);
        scene.physics.add.existing(player);
        player.body.setCollideWorldBounds(true);

        // Kalkan Görsel Halkası
        const shieldAura = scene.add.circle(130, 350, 34);
        shieldAura.setStrokeStyle(2, 0x00f3ff);
        shieldAura.setVisible(hasShield);

        // Engeller ve Altın Küreleri Grupları
        const obstacles = scene.physics.add.group();
        const coins = scene.physics.add.group();

        // Bilgi Ekranı
        const infoText = scene.add.text(16, 14, '', {
          fontSize: '16px', fill: '#fff', fontFamily: 'Segoe UI'
        });

        // Zıplama Kontrolü (Boşluk Tuşu veya Fare Tıklaması)
        const triggerJump = () => {
          if (isGameOver) return;
          if (player.body.touching.down) {
            jumpCount = 0;
          }
          if (jumpCount < maxJumps) {
            player.body.setVelocityY(-560);
            jumpCount++;
          }
        };

        scene.input.keyboard.on('keydown-SPACE', triggerJump);
        scene.input.keyboard.on('keydown-UP', triggerJump);
        scene.input.on('pointerdown', triggerJump);

        // Overdrive 10 saniye sonra biter
        if (isOverdrive) {
          scene.time.delayedCall(10000, () => {
            isOverdrive = false;
            player.setFillStyle(state.selectedChar === 'kuro' ? 0x00f3ff : 0xff2a85);
          });
        }

        // Engel ve Altın Üretici Zamanlayıcı
        const spawnDelay = Math.max(700, 1450 / diff.speedMult);
        scene.time.addEvent({
          delay: spawnDelay,
          loop: true,
          callback: () => {
            if (isGameOver) return;
            const speedX = -340 * diff.speedMult;

            // Engel Oluştur
            const obsHeight = Phaser.Math.Between(35, 70);
            const obs = scene.add.rectangle(830, 390 - obsHeight / 2, 28, obsHeight, Phaser.Display.Color.HexStringToColor(era.accent).color);
            scene.physics.add.existing(obs);
            obs.body.setAllowGravity(false);
            obs.body.setVelocityX(speedX);
            obstacles.add(obs);

            // Havada Toplanabilir Enerji Küresi
            if (Phaser.Math.Between(0, 10) > 4) {
              const coin = scene.add.circle(860, Phaser.Math.Between(210, 310), 10, 0xffd700);
              scene.physics.add.existing(coin);
              coin.body.setAllowGravity(false);
              coin.body.setVelocityX(speedX);
              coins.add(coin);
            }
          }
        });

        // Zemin Çarpışması
        scene.physics.add.collider(player, ground, () => {
          jumpCount = 0;
        });

        // Altın Toplama
        scene.physics.add.overlap(player, coins, (p, coin) => {
          coin.destroy();
          score += 25 * diff.rewardMult;
        });

        // Engel Çarpışması
        scene.physics.add.overlap(player, obstacles, (p, obs) => {
          if (isOverdrive) {
            obs.destroy();
            score += 20;
            return;
          }
          if (hasShield) {
            hasShield = false;
            shieldAura.setVisible(false);
            obs.destroy();
            return;
          }
          finishGame();
        });

        // Her karede skor ve aura güncellemesi
        this.events.on('update', () => {
          if (isGameOver) return;
          score += 0.2 * diff.rewardMult;
          shieldAura.setPosition(player.x, player.y);

          const jumpBadge = maxJumps === 2 ? '🥷 Çift Zıplama Aktif' : 'Tek Zıplama (Zıplamak için Tıkla / Space)';
          const statusTag = isOverdrive ? '⚡ OVERDRIVE!' : (hasShield ? '🛡️ Kalkan Aktif' : '');
          infoText.setText(`Mesafe Skoru: ${Math.floor(score)} | ${jumpBadge} ${statusTag}`);

          // Ekrandan çıkan objeleri temizle
          obstacles.getChildren().forEach(o => { if (o.x < -50) o.destroy(); });
          coins.getChildren().forEach(c => { if (c.x < -50) c.destroy(); });
        });

        function finishGame() {
          isGameOver = true;
          scene.physics.pause();
          let earnedGold = Math.floor(score / 4);
          if (hasDoubleGold) earnedGold *= 2;

          scene.add.rectangle(400, 225, 460, 170, 0x000000, 0.85);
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
