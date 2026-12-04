import { ERAS, DIFFICULTIES } from './themes/eras.js';
import { CHARACTERS, OUTFITS, WEAPONS, BOOSTS } from './characters/animeRoster.js';
import { sound } from './audio/soundEngine.js';
import { initGamepadBridge } from './utils/ps4Compat.js';
import { startBlockBreaker } from './games/blockBreaker.js';
import { startRunJump } from './games/runJump.js';
import { startFpsArena } from './games/fpsArena.js';
import { startOpenWorldRpg } from './games/openWorldRpg.js';
import { submitOnlineScore, fetchTopScores } from './supabaseClient.js';

const state = JSON.parse(localStorage.getItem('animeverse_save')) || {
  playerName: 'Kitsune_01',
  gold: 300,
  selectedEra: 'ancient',
  selectedDifficulty: 'normal',
  selectedChar: 'akira',
  equippedOutfit: 'tunic',
  equippedWeapon: 'katana',
  unlockedChars: ['akira'],
  activeBoosts: []
};

if (!ERAS[state.selectedEra]) state.selectedEra = 'ancient';
if (!state.equippedOutfit) state.equippedOutfit = 'tunic';
if (!state.equippedWeapon) state.equippedWeapon = 'katana';

let activeGameDestroyer = null;
let currentGameId = null;

function saveState() {
  localStorage.setItem('animeverse_save', JSON.stringify(state));
  initGamepadBridge();
renderUI();
}

const nameInput = document.getElementById('player-name-input');
nameInput.value = state.playerName || 'Kitsune_01';
nameInput.onchange = (e) => { state.playerName = e.target.value.trim() || 'Kitsune_01'; saveState(); };

async function renderLeaderboard() {
  const box = document.getElementById('leaderboard-box');
  const scores = await fetchTopScores();
  if (scores === null) {
    box.innerHTML = '<small style="color:#f1c40f;">⚠️ Online tablo için .env dosyasına Supabase bilgilerini ekleyin.</small>';
    return;
  }
  if (scores.length === 0) {
    box.innerHTML = '<small style="color:#aaa;">Henüz kayıtlı online skor yok. İlk skoru sen yap!</small>';
    return;
  }
  box.innerHTML = scores.map((row, i) => `
    <div class="item-row" style="padding:8px 12px;">
      <span><strong>#${i + 1} ${row.player_name}</strong> — <small style="color:#00f3ff">${row.game_mode}</small> (${row.era})</span>
      <span style="color:#ffd700; font-weight:bold;">${row.score} Puan</span>
    </div>
  `).join('');
}

function renderUI() {
  const currentEra = ERAS[state.selectedEra];
  document.getElementById('gold-count').textContent = state.gold;

  const activeChar = CHARACTERS.find(c => c.id === state.selectedChar) || CHARACTERS[0];
  const topBadge = document.getElementById('active-char-badge');
  topBadge.style.borderColor = activeChar.auraColor;
  topBadge.innerHTML = `
    <div class="portrait-wrap-sm" style="--char-aura:${activeChar.auraColor}">${activeChar.svg}</div>
    <strong style="font-size:0.85rem;">${activeChar.name.split(' - ')[0]}</strong>
  `;

  document.body.style.background = currentEra.bgGradient;
  document.documentElement.style.setProperty('--accent', currentEra.accent);
  document.documentElement.style.setProperty('--cyan', currentEra.secondary);

  document.querySelectorAll('.game-card, .selectors').forEach(el => {
    el.style.boxShadow = currentEra.borderGlow;
  });

  const charList = document.getElementById('character-list');
  charList.innerHTML = '';
  CHARACTERS.forEach(char => {
    const isUnlocked = state.unlockedChars.includes(char.id);
    const isSelected = state.selectedChar === char.id;
    const row = document.createElement('div');
    row.className = 'item-row';
    if (isSelected) row.style.borderColor = char.auraColor;

    row.innerHTML = `
      <div class="char-card-left">
        <div class="portrait-wrap" style="--char-aura:${char.auraColor}">${char.svg}</div>
        <div>
          <strong style="color:${char.auraColor}">${char.name}</strong><br/>
          <small style="color:#cbd5e1">${char.passive}</small>
        </div>
      </div>
      <button class="btn-buy" ${isSelected ? 'disabled' : ''}>
        ${isSelected ? 'Seçili' : isUnlocked ? 'Seç' : `🪙 ${char.price}`}
      </button>
    `;
    row.querySelector('button').onclick = () => {
      if (isUnlocked) { state.selectedChar = char.id; saveState(); }
      else if (state.gold >= char.price) {
        state.gold -= char.price;
        state.unlockedChars.push(char.id);
        state.selectedChar = char.id;
        saveState();
      } else { alert('Yetersiz altın!'); }
    };
    charList.appendChild(row);
  });

  const boostList = document.getElementById('boost-list');
  boostList.innerHTML = '';
  BOOSTS.forEach(boost => {
    const ownedCount = state.activeBoosts.filter(b => b === boost.id).length;
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `
      <div>
        <strong>${boost.icon} ${boost.name} (Stok: ${ownedCount})</strong><br/>
        <small style="color:#cbd5e1">${boost.desc}</small>
      </div>
      <button class="btn-buy">🪙 ${boost.price}</button>
    `;
    row.querySelector('button').onclick = () => {
      if (state.gold >= boost.price) {
        state.gold -= boost.price;
        state.activeBoosts.push(boost.id);
        saveState();
      } else { alert('Yetersiz altın!'); }
    };
    boostList.appendChild(row);
  });
}

const eraSelect = document.getElementById('era-select');
Object.values(ERAS).forEach(era => {
  const opt = document.createElement('option');
  opt.value = era.id;
  opt.textContent = `${era.name} — ${era.description}`;
  if (era.id === state.selectedEra) opt.selected = true;
  eraSelect.appendChild(opt);
});
eraSelect.onchange = (e) => { state.selectedEra = e.target.value; saveState(); };

const diffSelect = document.getElementById('difficulty-select');
Object.values(DIFFICULTIES).forEach(diff => {
  const opt = document.createElement('option');
  opt.value = diff.id;
  opt.textContent = `${diff.name} (Ödül: ${diff.rewardMult}x Altın)`;
  if (diff.id === state.selectedDifficulty) opt.selected = true;
  diffSelect.appendChild(opt);
});
diffSelect.onchange = (e) => { state.selectedDifficulty = e.target.value; saveState(); };

// OYUN ÖNCESİ: KARAKTER SEÇİMİ, AVATAR GİYDİRME (ZIRH & SİLAH) VE OYUNA BAŞLA EKRANI
function showPreGameSetup(gameId) {
  currentGameId = gameId;
  document.body.classList.add('in-game-lock');
  document.getElementById('main-header').classList.add('hidden');
  document.getElementById('lobby-screen').classList.add('hidden');
  const container = document.getElementById('game-container');
  container.classList.remove('hidden');

  if (!document.fullscreenElement && container.requestFullscreen) {
    container.requestFullscreen().catch(() => {});
  }

  const mount = document.getElementById('canvas-mount');
  if (activeGameDestroyer) { activeGameDestroyer(); activeGameDestroyer = null; }

  const gameTitles = {
    blockBreaker: '🧱 Rün & Blok Kırma Arenası',
    runJump: '🏃‍♂️ Boyut Koşucusu (Run & Jump)',
    openWorldRpg: '🗺️ Boyut Efsaneleri (Açık Dünya RPG)',
    fpsArena: '🦖 3D Dinozor & T-Rex Arenası'
  };

  function renderSetupScreen() {
    const activeChar = CHARACTERS.find(c => c.id === state.selectedChar) || CHARACTERS[0];
    const activeOutfit = OUTFITS.find(o => o.id === state.equippedOutfit) || OUTFITS[0];
    const activeWeapon = WEAPONS.find(w => w.id === state.equippedWeapon) || WEAPONS[0];

    const hudChar = document.getElementById('hud-char-display');
    hudChar.style.borderColor = activeChar.auraColor;
    hudChar.innerHTML = `<div class="portrait-wrap-sm" style="--char-aura:${activeChar.auraColor}">${activeChar.svg}</div><strong style="font-size:0.8rem; color:${activeChar.auraColor}">${activeChar.name.split(' - ')[0]}</strong>`;

    mount.innerHTML = `
      <div style="width:100%; height:100%; overflow-y:auto; background:radial-gradient(circle at center, #1e1b4b 0%, #090d16 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:16px; color:#fff;">
        <h2 style="color:#ffd700; text-align:center; margin-bottom:12px; font-size:1.3rem;">${gameTitles[gameId] || 'Oyun Hazırlığı'}</h2>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:14px; width:100%; max-width:960px;">
          <!-- 1. Sütun: Seçili Avatar Önizleme -->
          <div style="background:rgba(15,23,42,0.85); border:2px solid ${activeChar.auraColor}; border-radius:16px; padding:16px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center;">
            <div style="width:92px; height:92px; margin-bottom:8px; --char-aura:${activeChar.auraColor}" class="portrait-wrap">${activeChar.svg}</div>
            <strong style="font-size:1.1rem; color:${activeChar.auraColor};">${activeChar.name}</strong>
            <small style="color:#cbd5e1; margin:4px 0 10px;">${activeChar.passive}</small>
            <div style="width:100%; background:rgba(0,0,0,0.45); padding:8px; border-radius:10px; font-size:0.85rem; text-align:left;">
              <div>🛡️ <strong>Zırh:</strong> ${activeOutfit.name}</div>
              <div style="margin-top:4px;">⚔️ <strong>Silah:</strong> ${activeWeapon.name}</div>
            </div>
          </div>

          <!-- 2. Sütun: Karakter, Kıyafet/Zırh ve Silah Seçimleri -->
          <div style="background:rgba(15,23,42,0.85); border:1px solid rgba(255,255,255,0.15); border-radius:16px; padding:14px; display:flex; flex-direction:column; gap:10px;">
            <div>
              <label style="font-size:0.8rem; color:#00f3ff; font-weight:bold;">🦸 KAHRAMAN SEÇİMİ:</label>
              <div style="display:flex; gap:6px; margin-top:5px; flex-wrap:wrap;">
                ${CHARACTERS.map(c => {
                  const unlocked = state.unlockedChars.includes(c.id);
                  const sel = state.selectedChar === c.id;
                  return `<button data-pick-char="${c.id}" style="flex:1; padding:7px 8px; border-radius:8px; border:2px solid ${sel ? '#ffd700' : 'rgba(255,255,255,0.2)'}; background:${sel ? '#312e81' : '#0f172a'}; color:#fff; font-weight:bold; cursor:pointer; font-size:0.8rem;">
                    ${c.name.split(' - ')[0]} ${unlocked ? '' : `(🪙${c.price})`}
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div>
              <label style="font-size:0.8rem; color:#00f3ff; font-weight:bold;">🛡️ KIYAFET & ZIRH GİYDİR:</label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:5px;">
                ${OUTFITS.map(o => {
                  const sel = state.equippedOutfit === o.id;
                  return `<button data-pick-outfit="${o.id}" style="padding:7px; border-radius:8px; border:2px solid ${sel ? '#00f3ff' : 'rgba(255,255,255,0.15)'}; background:${sel ? '#164e63' : '#0f172a'}; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem; text-align:left;">
                    ${o.name}
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div>
              <label style="font-size:0.8rem; color:#00f3ff; font-weight:bold;">⚔️ SİLAH KUŞAN:</label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:5px;">
                ${WEAPONS.map(w => {
                  const sel = state.equippedWeapon === w.id;
                  return `<button data-pick-weapon="${w.id}" style="padding:7px; border-radius:8px; border:2px solid ${sel ? '#ff007f' : 'rgba(255,255,255,0.15)'}; background:${sel ? '#701a75' : '#0f172a'}; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem; text-align:left;">
                    ${w.name}
                  </button>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>

        <button id="btn-start-now" style="margin-top:16px; width:100%; max-width:440px; padding:14px 24px; border-radius:14px; background:linear-gradient(90deg, #22c55e, #16a34a); border:2px solid #bbf7d0; color:#fff; font-size:1.15rem; font-weight:900; letter-spacing:1px; cursor:pointer; box-shadow:0 0 24px rgba(34,197,94,0.6);">
          🚀 OYUNA BAŞLA
        </button>
      </div>
    `;

    mount.querySelectorAll('[data-pick-char]').forEach(btn => {
      btn.onclick = () => {
        const cid = btn.dataset.pickChar;
        const charObj = CHARACTERS.find(c => c.id === cid);
        if (state.unlockedChars.includes(cid)) {
          state.selectedChar = cid;
          sound.playCoin();
          saveState();
          renderSetupScreen();
        } else if (state.gold >= charObj.price) {
          state.gold -= charObj.price;
          state.unlockedChars.push(cid);
          state.selectedChar = cid;
          sound.playWin();
          saveState();
          renderSetupScreen();
        } else {
          alert(`Bu karakter için ${charObj.price} Altın gerekiyor!`);
        }
      };
    });

    mount.querySelectorAll('[data-pick-outfit]').forEach(btn => {
      btn.onclick = () => {
        state.equippedOutfit = btn.dataset.pickOutfit;
        sound.playHit(2);
        saveState();
        renderSetupScreen();
      };
    });

    mount.querySelectorAll('[data-pick-weapon]').forEach(btn => {
      btn.onclick = () => {
        state.equippedWeapon = btn.dataset.pickWeapon;
        sound.playLaser();
        saveState();
        renderSetupScreen();
      };
    });

    document.getElementById('btn-start-now').onclick = () => startActualGame(gameId);
  }

  renderSetupScreen();
}

function startActualGame(gameId) {
  document.getElementById('hud-info').textContent = `${ERAS[state.selectedEra].name} | ${DIFFICULTIES[state.selectedDifficulty].name}`;
  document.getElementById('hud-boosts').textContent = `Boost: ${state.activeBoosts.length}`;

  const mount = document.getElementById('canvas-mount');
  mount.innerHTML = '';
  if (activeGameDestroyer) activeGameDestroyer();

  const handleReward = async (earnedGold) => {
    state.gold += earnedGold;
    saveState();
    await submitOnlineScore(state.playerName, gameId, ERAS[state.selectedEra].name, earnedGold * 10);
    renderLeaderboard();
  };

  if (gameId === 'blockBreaker') {
    activeGameDestroyer = startBlockBreaker('canvas-mount', state, handleReward);
  } else if (gameId === 'runJump') {
    activeGameDestroyer = startRunJump('canvas-mount', state, handleReward);
  } else if (gameId === 'openWorldRpg') {
    activeGameDestroyer = startOpenWorldRpg('canvas-mount', state, handleReward);
  } else if (gameId === 'fpsArena') {
    activeGameDestroyer = startFpsArena('canvas-mount', state, handleReward);
  }
}

document.querySelectorAll('.game-card').forEach(card => {
  card.querySelector('.btn-play').onclick = () => showPreGameSetup(card.dataset.game);
});

document.getElementById('btn-restart-game').onclick = () => {
  if (currentGameId) showPreGameSetup(currentGameId);
};

document.getElementById('btn-fullscreen').onclick = () => {
  const container = document.getElementById('game-container');
  if (!document.fullscreenElement && container.requestFullscreen) {
    container.requestFullscreen().catch(() => {});
  } else if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
};

document.getElementById('btn-back-lobby').onclick = () => {
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
  if (activeGameDestroyer) { activeGameDestroyer(); activeGameDestroyer = null; }
  currentGameId = null;

  document.body.classList.remove('in-game-lock');
  document.getElementById('game-container').classList.add('hidden');
  document.getElementById('main-header').classList.remove('hidden');
  document.getElementById('lobby-screen').classList.remove('hidden');
  initGamepadBridge();
renderUI();
  renderLeaderboard();
};

document.getElementById('btn-sound-toggle').onclick = (e) => {
  const isMuted = sound.toggleMute();
  e.target.textContent = isMuted ? '🔇 Kapalı' : '🔊 Ses';
};

initGamepadBridge();
renderUI();
renderLeaderboard();
