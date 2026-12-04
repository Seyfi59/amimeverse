import { ERAS, DIFFICULTIES } from './themes/eras.js';
import { CHARACTERS, OUTFITS, WEAPONS, BOOSTS } from './characters/animeRoster.js';
import { sound } from './audio/soundEngine.js';
import { initGamepadBridge } from './utils/ps4Compat.js';
import { startBlockBreaker } from './games/blockBreaker.js';
import { startRunJump } from './games/runJump.js';
import { startFpsArena } from './games/fpsArena.js';
import { startOpenWorldRpg } from './games/openWorldRpg.js';
import { startRblocksCraft } from './games/rblocksCraft.js';
import { supabase, submitOnlineScore, fetchTopScores } from './supabaseClient.js';
import {
  registerUser, loginUser, syncPlayerProgress,
  createFriendGroup, joinFriendGroup, fetchUserGroups,
  sendChatMessage, fetchChatMessages
} from './social/authAndSocial.js';

let currentUser = JSON.parse(localStorage.getItem('animeverse_active_user') || 'null');

const state = JSON.parse(localStorage.getItem('animeverse_save')) || {
  playerName: currentUser ? currentUser.nickname : 'Kitsune_01',
  gold: currentUser ? currentUser.gold : 300,
  selectedEra: 'ancient',
  selectedDifficulty: 'normal',
  selectedChar: currentUser ? currentUser.selected_char : 'akira',
  equippedOutfit: 'tunic',
  equippedWeapon: 'katana',
  unlockedChars: currentUser ? currentUser.unlocked_chars : ['akira'],
  activeBoosts: []
};

if (!ERAS[state.selectedEra]) state.selectedEra = 'ancient';
if (!state.equippedOutfit) state.equippedOutfit = 'tunic';
if (!state.equippedWeapon) state.equippedWeapon = 'katana';

let activeGameDestroyer = null;
let currentGameId = null;
let chatPollTimer = null;

async function saveState() {
  localStorage.setItem('animeverse_save', JSON.stringify(state));
  if (currentUser) {
    currentUser = await syncPlayerProgress(currentUser, state);
  }
  renderUI();
}

// =========================================================================
// GİRİŞ / KAYIT VE YAŞ DOĞRULAMA EKRANI MANTIĞI
// =========================================================================
const authScreen = document.getElementById('auth-screen');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authError = document.getElementById('auth-error');

document.getElementById('tab-login').onclick = () => {
  document.getElementById('tab-login').classList.add('active');
  document.getElementById('tab-register').classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
  authError.textContent = '';
};

document.getElementById('tab-register').onclick = () => {
  document.getElementById('tab-register').classList.add('active');
  document.getElementById('tab-login').classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
  authError.textContent = '';
};

function applyAuthenticatedUser(user) {
  currentUser = user;
  state.playerName = user.nickname;
  state.gold = user.gold ?? state.gold;
  state.selectedChar = user.selected_char || state.selectedChar;
  if (Array.isArray(user.unlocked_chars)) state.unlockedChars = user.unlocked_chars;

  if (user.bb_level) localStorage.setItem('animeverse_bb_level', String(user.bb_level));
  if (user.rj_level) localStorage.setItem('animeverse_rj_level', String(user.rj_level));
  if (user.fps_level) localStorage.setItem('animeverse_fps_level', String(user.fps_level));
  if (user.rpg_stage) localStorage.setItem('animeverse_rpg_stage', String(user.rpg_stage));

  authScreen.classList.add('hidden');
  document.getElementById('in-app-chat').classList.remove('hidden');
  document.getElementById('logged-user-badge').textContent = `👤 ${user.nickname}`;

  renderUI();
  renderLeaderboard();
  renderGroups();
  startChatSystem();
}

loginForm.onsubmit = async (e) => {
  e.preventDefault();
  authError.textContent = 'Giriş yapılıyor...';
  const res = await loginUser(
    document.getElementById('login-id').value,
    document.getElementById('login-pass').value
  );
  if (!res.ok) {
    authError.textContent = res.msg;
    return;
  }
  sound.playWin();
  applyAuthenticatedUser(res.user);
};

registerForm.onsubmit = async (e) => {
  e.preventDefault();
  authError.textContent = 'Kayıt oluşturuluyor...';
  const res = await registerUser({
    nickname: document.getElementById('reg-nick').value,
    email: document.getElementById('reg-email').value,
    birthDate: document.getElementById('reg-dob').value,
    password: document.getElementById('reg-pass').value
  });
  if (!res.ok) {
    authError.textContent = res.msg;
    return;
  }
  sound.playWin();
  applyAuthenticatedUser(res.user);
};

document.getElementById('btn-logout').onclick = () => {
  localStorage.removeItem('animeverse_active_user');
  currentUser = null;
  if (chatPollTimer) clearInterval(chatPollTimer);
  document.getElementById('in-app-chat').classList.add('hidden');
  authScreen.classList.remove('hidden');
};

// =========================================================================
// ARKADAŞ GRUPLARI & IN-APP CANLI SOHBET SİSTEMİ
// =========================================================================
async function renderGroups() {
  if (!currentUser) return;
  const listEl = document.getElementById('my-groups-list');
  const channelSel = document.getElementById('chat-channel-select');
  const groups = await fetchUserGroups(currentUser.nickname);

  channelSel.innerHTML = '<option value="global">🌍 Genel Sohbet Kanalı</option>';
  groups.forEach(g => {
    const opt = document.createElement('option');
    opt.value = `group_${g.invite_code}`;
    opt.textContent = `👥 ${g.group_name} (${g.invite_code})`;
    channelSel.appendChild(opt);
  });

  if (groups.length === 0) {
    listEl.innerHTML = '<small style="color:#94a3b8;">Henüz bir arkadaş grubuna katılmadın.</small>';
    return;
  }

  listEl.innerHTML = groups.map(g => `
    <div class="item-row" style="padding:8px 10px;">
      <div>
        <strong style="color:#ffd700;">👥 ${g.group_name}</strong> — <code style="color:#00f3ff;">${g.invite_code}</code><br/>
        <small style="color:#cbd5e1;">Üyeler: ${(g.members || []).join(', ')}</small>
      </div>
    </div>
  `).join('');
}

document.getElementById('btn-create-group').onclick = async () => {
  if (!currentUser) return;
  const input = document.getElementById('new-group-name');
  const res = await createFriendGroup(input.value, currentUser.nickname);
  if (!res.ok) return alert(res.msg);
  input.value = '';
  sound.playCoin();
  renderGroups();
};

document.getElementById('btn-join-group').onclick = async () => {
  if (!currentUser) return;
  const input = document.getElementById('join-group-code');
  const res = await joinFriendGroup(input.value, currentUser.nickname);
  if (!res.ok) return alert(res.msg);
  input.value = '';
  sound.playWin();
  renderGroups();
};

async function refreshChat() {
  const channel = document.getElementById('chat-channel-select').value;
  const msgs = await fetchChatMessages(channel);
  const box = document.getElementById('chat-messages');
  box.innerHTML = msgs.map(m => `
    <div class="chat-msg">
      <strong>${m.sender_nickname}:</strong> <span>${m.message}</span>
    </div>
  `).join('');
  box.scrollTop = box.scrollHeight;
}

function startChatSystem() {
  refreshChat();
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(refreshChat, 3500);

  if (supabase) {
    supabase.channel('public:chat_messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, () => refreshChat())
      .subscribe();
  }
}

document.getElementById('chat-toggle-bar').onclick = () => {
  const body = document.getElementById('chat-body');
  const icon = document.getElementById('chat-min-icon');
  body.classList.toggle('minimized');
  icon.textContent = body.classList.contains('minimized') ? '▲' : '▼';
};

document.getElementById('chat-channel-select').onchange = refreshChat;

document.getElementById('chat-form').onsubmit = async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const input = document.getElementById('chat-input');
  const channel = document.getElementById('chat-channel-select').value;
  await sendChatMessage(channel, currentUser.nickname, input.value);
  input.value = '';
  refreshChat();
};

// =========================================================================
// LİDERLİK TABLOSU VE İLERLEME ARAYÜZÜ
// =========================================================================
async function renderLeaderboard() {
  const box = document.getElementById('leaderboard-box');
  const scores = await fetchTopScores();
  if (scores === null) {
    box.innerHTML = '<small style="color:#f1c40f;">⚠️ Online tablo için Supabase ayarlarını kontrol edin.</small>';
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

  // İlerleme Kartlarını Güncelle
  document.getElementById('prog-bb').textContent = `Seviye ${localStorage.getItem('animeverse_bb_level') || 1} / 250`;
  document.getElementById('prog-rj').textContent = `Seviye ${localStorage.getItem('animeverse_rj_level') || 1}`;
  document.getElementById('prog-rpg').textContent = `Bölge ${localStorage.getItem('animeverse_rpg_stage') || 1}`;
  document.getElementById('prog-fps').textContent = `Seviye ${localStorage.getItem('animeverse_fps_level') || 1}`;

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

// OYUN ÖNCESİ KARAKTER & EKİPMAN SEÇİM EKRANI
function showPreGameSetup(gameId) {
  currentGameId = gameId;
  document.body.classList.add('in-game-lock');
  document.getElementById('main-header').classList.add('hidden');
  document.getElementById('lobby-screen').classList.add('hidden');
  document.getElementById('in-app-chat').classList.add('hidden');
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
    rblocksCraft: '⛏️ Rblocks Craft (Gece/Gündüz Hayatta Kalma)',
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
          <div style="background:rgba(15,23,42,0.85); border:2px solid ${activeChar.auraColor}; border-radius:16px; padding:16px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center;">
            <div style="width:92px; height:92px; margin-bottom:8px; --char-aura:${activeChar.auraColor}" class="portrait-wrap">${activeChar.svg}</div>
            <strong style="font-size:1.1rem; color:${activeChar.auraColor};">${activeChar.name}</strong>
            <small style="color:#cbd5e1; margin:4px 0 10px;">${activeChar.passive}</small>
            <div style="width:100%; background:rgba(0,0,0,0.45); padding:8px; border-radius:10px; font-size:0.85rem; text-align:left;">
              <div>🛡️ <strong>Zırh:</strong> ${activeOutfit.name}</div>
              <div style="margin-top:4px;">⚔️ <strong>Silah:</strong> ${activeWeapon.name}</div>
            </div>
          </div>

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
                ${OUTFITS.map(o => `<button data-pick-outfit="${o.id}" style="padding:7px; border-radius:8px; border:2px solid ${state.equippedOutfit === o.id ? '#00f3ff' : 'rgba(255,255,255,0.15)'}; background:${state.equippedOutfit === o.id ? '#164e63' : '#0f172a'}; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem; text-align:left;">${o.name}</button>`).join('')}
              </div>
            </div>
            <div>
              <label style="font-size:0.8rem; color:#00f3ff; font-weight:bold;">⚔️ SİLAH KUŞAN:</label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:5px;">
                ${WEAPONS.map(w => `<button data-pick-weapon="${w.id}" style="padding:7px; border-radius:8px; border:2px solid ${state.equippedWeapon === w.id ? '#ff007f' : 'rgba(255,255,255,0.15)'}; background:${state.equippedWeapon === w.id ? '#701a75' : '#0f172a'}; color:#fff; font-weight:bold; cursor:pointer; font-size:0.78rem; text-align:left;">${w.name}</button>`).join('')}
              </div>
            </div>
          </div>
        </div>
        <button id="btn-start-now" style="margin-top:16px; width:100%; max-width:440px; padding:14px 24px; border-radius:14px; background:linear-gradient(90deg, #22c55e, #16a34a); border:2px solid #bbf7d0; color:#fff; font-size:1.15rem; font-weight:900; letter-spacing:1px; cursor:pointer; box-shadow:0 0 24px rgba(34,197,94,0.6);">🚀 OYUNA BAŞLA</button>
      </div>
    `;

    mount.querySelectorAll('[data-pick-char]').forEach(btn => {
      btn.onclick = () => {
        const cid = btn.dataset.pickChar;
        const charObj = CHARACTERS.find(c => c.id === cid);
        if (state.unlockedChars.includes(cid)) { state.selectedChar = cid; sound.playCoin(); saveState(); renderSetupScreen(); }
        else if (state.gold >= charObj.price) { state.gold -= charObj.price; state.unlockedChars.push(cid); state.selectedChar = cid; sound.playWin(); saveState(); renderSetupScreen(); }
        else { alert(`Bu karakter için ${charObj.price} Altın gerekiyor!`); }
      };
    });
    mount.querySelectorAll('[data-pick-outfit]').forEach(btn => { btn.onclick = () => { state.equippedOutfit = btn.dataset.pickOutfit; sound.playHit(2); saveState(); renderSetupScreen(); }; });
    mount.querySelectorAll('[data-pick-weapon]').forEach(btn => { btn.onclick = () => { state.equippedWeapon = btn.dataset.pickWeapon; sound.playLaser(); saveState(); renderSetupScreen(); }; });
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
    await saveState();
    await submitOnlineScore(state.playerName, gameId, ERAS[state.selectedEra].name, earnedGold * 10);
    renderLeaderboard();
  };

  if (gameId === 'blockBreaker') activeGameDestroyer = startBlockBreaker('canvas-mount', state, handleReward);
  else if (gameId === 'runJump') activeGameDestroyer = startRunJump('canvas-mount', state, handleReward);
  else if (gameId === 'openWorldRpg') activeGameDestroyer = startOpenWorldRpg('canvas-mount', state, handleReward);
  else if (gameId === 'rblocksCraft') activeGameDestroyer = startRblocksCraft('canvas-mount', state, handleReward);
  else if (gameId === 'fpsArena') activeGameDestroyer = startFpsArena('canvas-mount', state, handleReward);
}

document.querySelectorAll('.game-card').forEach(card => {
  card.querySelector('.btn-play').onclick = () => showPreGameSetup(card.dataset.game);
});

document.getElementById('btn-restart-game').onclick = () => { if (currentGameId) showPreGameSetup(currentGameId); };
document.getElementById('btn-fullscreen').onclick = () => {
  const container = document.getElementById('game-container');
  if (!document.fullscreenElement && container.requestFullscreen) container.requestFullscreen().catch(() => {});
  else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
};

document.getElementById('btn-back-lobby').onclick = async () => {
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  if (activeGameDestroyer) { activeGameDestroyer(); activeGameDestroyer = null; }
  currentGameId = null;

  document.body.classList.remove('in-game-lock');
  document.getElementById('game-container').classList.add('hidden');
  document.getElementById('main-header').classList.remove('hidden');
  document.getElementById('lobby-screen').classList.remove('hidden');
  if (currentUser) document.getElementById('in-app-chat').classList.remove('hidden');
  await saveState();
  renderLeaderboard();
};

document.getElementById('btn-sound-toggle').onclick = (e) => {
  const isMuted = sound.toggleMute();
  e.target.textContent = isMuted ? '🔇 Kapalı' : '🔊 Ses';
};

initGamepadBridge();
if (currentUser) {
  applyAuthenticatedUser(currentUser);
} else {
  renderUI();
}

