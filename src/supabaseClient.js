import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://bxjjmwokbsxfcinmzdhw.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_PpneX6ItuQwBtX1TeC8XqA_rI2PSIFP';

export const supabase = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export async function submitOnlineScore(playerName, gameMode, era, score) {
  if (!supabase) return null;
  const { error } = await supabase
    .from('leaderboard')
    .insert([{ player_name: playerName, game_mode: gameMode, era, score }]);
  if (error) console.error('Skor gönderme hatası:', error.message);
}

export async function fetchTopScores() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('leaderboard')
    .select('*')
    .order('score', { ascending: false })
    .limit(8);
  if (error) {
    console.error('Skor çekme hatası:', error.message);
    return [];
  }
  return data || [];
}
