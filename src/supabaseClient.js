import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const isConfigured = supabaseUrl && supabaseUrl.startsWith('http') && supabaseKey && supabaseKey.length > 20;
export const supabase = isConfigured ? createClient(supabaseUrl, supabaseKey) : null;

export async function submitOnlineScore(playerName, gameMode, era, score) {
  if (!supabase || score <= 0) return;
  await supabase.from('leaderboard').insert([
    { player_name: playerName || 'Adsız Kahraman', game_mode: gameMode, era: era, score: Math.floor(score) }
  ]);
}

export async function fetchTopScores() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('leaderboard')
    .select('*')
    .order('score', { ascending: false })
    .limit(8);
  return error ? [] : data;
}
