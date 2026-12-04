import { ERAS, DIFFICULTIES } from './themes/eras.js';
import { CHARACTERS, BOOSTS } from './characters/animeRoster.js';
import { sound } from './audio/soundEngine.js';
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
  unlockedChars: ['akira'],
  activeBoosts: []
};

if (!ERAS[state.selectedEra]) state.selectedEra = 'ancient';

let activeGameDestroyer = null;
let currentGameId = null;

function saveState() {
  localStorage.setItem('animeverse_save', JSON.stringify(state));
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

// OYUNU TAM EKRAN BAŞLATMA VE YENİDEN BAŞLATMA FONKSİYONU
function launchGame(gameId) {
  currentGameId = gameId;
  const activeChar = CHARACTERS.find(c => c.id === state.selectedChar) || CHARACTERS[0];

  document.body.classList.add('in-game-lock');
  document.getElementById('main-header').classList.add('hidden');
  document.getElementById('lobby-screen').classList.add('hidden');
  const container = document.getElementById('game-container');
  container.classList.remove('hidden');

  // Destekleyen tarayıcılarda (Android Chrome, PC vb.) otomatik gerçek tam ekran iste
  if (!document.fullscreenElement && container.requestFullscreen) {
    container.requestFullscreen().catch(() => {});
  }

  const hudChar = document.getElementById('hud-char-display');
  hudChar.style.borderColor = activeChar.auraColor;
  hudChar.innerHTML = `
    <div class="portrait-wrap-sm" style="--char-aura:${activeChar.auraColor}">${activeChar.svg}</div>
    <strong style="font-size:0.8rem; color:${activeChar.auraColor}">${activeChar.name.split(' - ')[0]}</strong>
  `;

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
  } else if (gameId === 'openWorldRpg') { activeGameDestroyer = startOpenWorldRpg('canvas-mount', state, handleReward); } else if (gameId === 'fpsArena') {
    activeGameDestroyer = startFpsArena('canvas-mount', state, handleReward);
  }
}

document.querySelectorAll('.game-card').forEach(card => {
  card.querySelector('.btn-play').onclick = () => launchGame(card.dataset.game);
});

// Yeniden Başlat Butonu
document.getElementById('btn-restart-game').onclick = () => {
  if (currentGameId) launchGame(currentGameId);
};

// Manuel Tam Ekran Aç/Kapat Butonu
document.getElementById('btn-fullscreen').onclick = () => {
  const container = document.getElementById('game-container');
  if (!document.fullscreenElement && container.requestFullscreen) {
    container.requestFullscreen().catch(() => {});
  } else if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
};

// Oyundan Çıkış (Lobiye Dön) Butonu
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
  renderUI();
  renderLeaderboard();
};

document.getElementById('btn-sound-toggle').onclick = (e) => {
  const isMuted = sound.toggleMute();
  e.target.textContent = isMuted ? '🔇 Kapalı' : '🔊 Ses';
};

renderUI();
renderLeaderboard();
