import { supabase } from '../supabaseClient.js';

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

export function calculateAge(birthDateStr) {
  if (!birthDateStr) return 0;
  const today = new Date();
  const dob = new Date(birthDateStr);
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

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

  if (!supabase) {
    return { ok: false, msg: '⚠️ Bulut veritabanı bağlantısı kurulamadı.' };
  }

  const { data: nickCheck } = await supabase.from('players').select('id').eq('nickname', cleanNick).maybeSingle();
  if (nickCheck) return { ok: false, msg: 'Bu Nickname zaten alınmış!' };

  const { data: mailCheck } = await supabase.from('players').select('id').eq('email', cleanEmail).maybeSingle();
  if (mailCheck) return { ok: false, msg: 'Bu E-posta adresi zaten kayıtlı!' };

  const { data, error } = await supabase.from('players').insert([newProfile]).select().single();
  if (error) {
    return { ok: false, msg: `⚠️ Kayıt hatası: ${error.message}` };
  }

  localStorage.setItem('animeverse_active_user', JSON.stringify(data));
  return { ok: true, user: data };
}

export async function loginUser(loginId, password) {
  const idClean = loginId.trim();
  if (!idClean || !password) return { ok: false, msg: 'Lütfen kullanıcı adı ve şifrenizi girin.' };
  const password_hash = await hashPassword(password);

  if (!supabase) {
    return { ok: false, msg: '⚠️ Bulut veritabanı bağlantısı kurulamadı.' };
  }

  // Önce Nickname ile bulutta ara, bulunamazsa E-posta ile ara
  let { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('nickname', idClean)
    .eq('password_hash', password_hash)
    .maybeSingle();

  if (!data && !error) {
    const mailRes = await supabase
      .from('players')
      .select('*')
      .eq('email', idClean.toLowerCase())
      .eq('password_hash', password_hash)
      .maybeSingle();
    data = mailRes.data;
    error = mailRes.error;
  }

  if (error) {
    return { ok: false, msg: `⚠️ Sunucu hatası: ${error.message}` };
  }

  if (data) {
    localStorage.setItem('animeverse_active_user', JSON.stringify(data));
    return { ok: true, user: data };
  }

  // Eğer hesap bağlantı kurulmadan önce eski bilgisayarda yerel kaldıysa otomatik buluta taşı
  const localUsers = JSON.parse(localStorage.getItem('animeverse_local_users') || '[]');
  const localFound = localUsers.find(
    u => (u.nickname.toLowerCase() === idClean.toLowerCase() || u.email === idClean.toLowerCase()) && u.password_hash === password_hash
  );

  if (localFound) {
    const { data: migrated } = await supabase.from('players').insert([localFound]).select().single();
    const finalUser = migrated || localFound;
    localStorage.setItem('animeverse_active_user', JSON.stringify(finalUser));
    return { ok: true, user: finalUser };
  }

  return { ok: false, msg: 'Kullanıcı bulunamadı veya şifre hatalı! (Eski hesap bağlantı öncesi açıldıysa yeni kayıt oluşturun.)' };
}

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
    if (error) return { ok: false, msg: `Grup oluşturulamadı: ${error.message}` };
  }
  return { ok: false, msg: 'Sunucu bağlantısı yok.' };
}

export async function joinFriendGroup(inviteCode, nickname) {
  const code = inviteCode.trim().toUpperCase();
  if (supabase) {
    const { data: grp } = await supabase.from('friend_groups').select('*').eq('invite_code', code).maybeSingle();
    if (grp) {
      const members = Array.isArray(grp.members) ? grp.members : [];
      if (!members.includes(nickname)) {
        members.push(nickname);
        await supabase.from('friend_groups').update({ members }).eq('id', grp.id);
      }
      return { ok: true, group: { ...grp, members } };
    }
  }
  return { ok: false, msg: 'Geçersiz grup davet kodu!' };
}

export async function fetchUserGroups(nickname) {
  if (supabase) {
    const { data } = await supabase.from('friend_groups').select('*');
    if (data) return data.filter(g => Array.isArray(g.members) && g.members.includes(nickname));
  }
  return [];
}

export async function sendChatMessage(channel, senderNickname, text) {
  const clean = text.trim();
  if (!clean) return { ok: false, msg: 'Boş mesaj gönderilemez.' };
  if (!supabase) return { ok: false, msg: '⚠️ Sunucu bağlantısı eksik!' };

  const { error } = await supabase
    .from('chat_messages')
    .insert([{ channel, sender_nickname: senderNickname, message: clean }]);

  if (error) return { ok: false, msg: `⚠️ Mesaj iletilemedi: ${error.message}` };
  return { ok: true };
}

export async function fetchChatMessages(channel) {
  if (!supabase) return [{ sender_nickname: 'Sistem', message: '⚠️ Online sohbet için Supabase bağlantısı bekleniyor.' }];

  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('channel', channel)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) return [{ sender_nickname: 'Sistem', message: `⚠️ Sohbet yüklenemedi: ${error.message}` }];
  return (data || []).reverse();
}
