import { supabase } from '../supabaseClient.js';

// SHA-256 Şifre Özetleme (PS4 / Eski Tarayıcı Uyumlu)
export async function hashPassword(password) {
  if (window.crypto && window.crypto.subtle) {
    const msgUint8 = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0;
  for (let i = 0; i < password.length; i++) {
    h = ((h << 5) - h) + password.charCodeAt(i);
    h |= 0;
  }
  return 'fallback_' + Math.abs(h).toString(16);
}

// Doğum Tarihinden Tam Yaş Hesaplama (Kritik Yaş Sınırı Kontrolü: Minimum 13 Yaş)
export function calculateAge(birthDateStr) {
  if (!birthDateStr) return 0;
  const today = new Date();
  const dob = new Date(birthDateStr);
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

// Kayıt Ol (Yaş Sınırı + E-posta + Nickname + Şifre)
export async function registerUser({ nickname, email, password, birthDate }) {
  const cleanNick = nickname.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (cleanNick.length < 3) return { ok: false, msg: 'Nickname en az 3 karakter olmalıdır.' };
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) return { ok: false, msg: 'Geçerli bir e-posta adresi girin.' };
  if (password.length < 6) return { ok: false, msg: 'Şifre en az 6 karakter olmalıdır.' };

  const age = calculateAge(birthDate);
  if (isNaN(age) || age < 13) {
    return { ok: false, msg: '⚠️ Yaş Sınırı: Platforma kayıt olabilmek için en az 13 yaşında olmalısınız.' };
  }

  const password_hash = await hashPassword(password);
  const newProfile = {
    nickname: cleanNick,
    email: cleanEmail,
    password_hash,
    birth_date: birthDate,
    gold: 300,
    total_score: 0,
    bb_level: 1,
    rj_level: 1,
    fps_level: 1,
    rpg_stage: 1,
    selected_char: 'akira',
    unlocked_chars: ['akira']
  };

  if (supabase) {
    const { data: existing } = await supabase
      .from('players')
      .select('nickname, email')
      .or(`nickname.eq.${cleanNick},email.eq.${cleanEmail}`);

    if (existing && existing.length > 0) {
      return { ok: false, msg: 'Bu Nickname veya E-posta adresi zaten kayıtlı!' };
    }

    const { data, error } = await supabase.from('players').insert([newProfile]).select().single();
    if (!error && data) {
      localStorage.setItem('animeverse_active_user', JSON.stringify(data));
      return { ok: true, user: data };
    }
  }

  // Yerel Yedek (Supabase bağlantısı yoksa)
  const localUsers = JSON.parse(localStorage.getItem('animeverse_local_users') || '[]');
  if (localUsers.some(u => u.nickname.toLowerCase() === cleanNick.toLowerCase() || u.email === cleanEmail)) {
    return { ok: false, msg: 'Bu Nickname veya E-posta zaten kullanılıyor!' };
  }
  localUsers.push(newProfile);
  localStorage.setItem('animeverse_local_users', JSON.stringify(localUsers));
  localStorage.setItem('animeverse_active_user', JSON.stringify(newProfile));
  return { ok: true, user: newProfile };
}

// Giriş Yap (Nickname veya E-posta + Şifre)
export async function loginUser(loginId, password) {
  const idClean = loginId.trim();
  const password_hash = await hashPassword(password);

  if (supabase) {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .or(`nickname.eq.${idClean},email.eq.${idClean.toLowerCase()}`)
      .eq('password_hash', password_hash)
      .single();

    if (!error && data) {
      localStorage.setItem('animeverse_active_user', JSON.stringify(data));
      return { ok: true, user: data };
    }
  }

  const localUsers = JSON.parse(localStorage.getItem('animeverse_local_users') || '[]');
  const found = localUsers.find(
    u => (u.nickname.toLowerCase() === idClean.toLowerCase() || u.email === idClean.toLowerCase()) && u.password_hash === password_hash
  );
  if (found) {
    localStorage.setItem('animeverse_active_user', JSON.stringify(found));
    return { ok: true, user: found };
  }

  return { ok: false, msg: 'Kullanıcı adı/e-posta veya şifre hatalı!' };
}

// Oyuncu İlerlemesini Buluta & Yerele Kaydet
export async function syncPlayerProgress(user, state) {
  if (!user) return;
  const updated = {
    ...user,
    gold: state.gold,
    selected_char: state.selectedChar,
    unlocked_chars: state.unlockedChars,
    bb_level: parseInt(localStorage.getItem('animeverse_bb_level') || '1', 10),
    rj_level: parseInt(localStorage.getItem('animeverse_rj_level') || '1', 10),
    fps_level: parseInt(localStorage.getItem('animeverse_fps_level') || '1', 10),
    rpg_stage: parseInt(localStorage.getItem('animeverse_rpg_stage') || '1', 10)
  };
  localStorage.setItem('animeverse_active_user', JSON.stringify(updated));

  if (supabase && user.nickname) {
    await supabase.from('players').update({
      gold: updated.gold,
      selected_char: updated.selected_char,
      unlocked_chars: updated.unlocked_chars,
      bb_level: updated.bb_level,
      rj_level: updated.rj_level,
      fps_level: updated.fps_level,
      rpg_stage: updated.rpg_stage
    }).eq('nickname', user.nickname);
  }
  return updated;
}

// Arkadaş Grubu Oluşturma
export async function createFriendGroup(groupName, ownerNickname) {
  const cleanName = groupName.trim();
  if (cleanName.length < 3) return { ok: false, msg: 'Grup adı en az 3 karakter olmalı.' };
  const inviteCode = 'AV-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  const groupObj = {
    group_name: cleanName,
    invite_code: inviteCode,
    owner_nickname: ownerNickname,
    members: [ownerNickname]
  };

  if (supabase) {
    const { data, error } = await supabase.from('friend_groups').insert([groupObj]).select().single();
    if (!error && data) return { ok: true, group: data };
  }

  const localGroups = JSON.parse(localStorage.getItem('animeverse_groups') || '[]');
  localGroups.push(groupObj);
  localStorage.setItem('animeverse_groups', JSON.stringify(localGroups));
  return { ok: true, group: groupObj };
}

// Davet Kodu ile Arkadaş Grubuna Katılma
export async function joinFriendGroup(inviteCode, nickname) {
  const code = inviteCode.trim().toUpperCase();
  if (supabase) {
    const { data: grp } = await supabase.from('friend_groups').select('*').eq('invite_code', code).single();
    if (grp) {
      const members = Array.isArray(grp.members) ? grp.members : [];
      if (!members.includes(nickname)) {
        members.push(nickname);
        await supabase.from('friend_groups').update({ members }).eq('id', grp.id);
      }
      return { ok: true, group: { ...grp, members } };
    }
  }

  const localGroups = JSON.parse(localStorage.getItem('animeverse_groups') || '[]');
  const found = localGroups.find(g => g.invite_code === code);
  if (found) {
    if (!found.members.includes(nickname)) found.members.push(nickname);
    localStorage.setItem('animeverse_groups', JSON.stringify(localGroups));
    return { ok: true, group: found };
  }
  return { ok: false, msg: 'Geçersiz grup davet kodu!' };
}

export async function fetchUserGroups(nickname) {
  if (supabase) {
    const { data } = await supabase.from('friend_groups').select('*');
    if (data) return data.filter(g => Array.isArray(g.members) && g.members.includes(nickname));
  }
  const localGroups = JSON.parse(localStorage.getItem('animeverse_groups') || '[]');
  return localGroups.filter(g => g.members.includes(nickname));
}

// In-App Chat Mesaj Gönderme & Çekme
export async function sendChatMessage(channel, senderNickname, text) {
  const clean = text.trim();
  if (!clean) return;
  const msgObj = { channel, sender_nickname: senderNickname, message: clean, created_at: new Date().toISOString() };

  if (supabase) {
    await supabase.from('chat_messages').insert([{ channel, sender_nickname: senderNickname, message: clean }]);
  }
  const localChat = JSON.parse(localStorage.getItem('animeverse_chat') || '[]');
  localChat.push(msgObj);
  if (localChat.length > 60) localChat.shift();
  localStorage.setItem('animeverse_chat', JSON.stringify(localChat));
}

export async function fetchChatMessages(channel) {
  if (supabase) {
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('channel', channel)
      .order('created_at', { ascending: false })
      .limit(25);
    if (data) return data.reverse();
  }
  const localChat = JSON.parse(localStorage.getItem('animeverse_chat') || '[]');
  return localChat.filter(m => m.channel === channel).slice(-25);
}
