export const ERAS = {
  ancient: {
    id: 'ancient',
    name: 'Antik Çağ (Tapınak Harabeleri)',
    bgColor: '#2c1e16',
    accent: '#e67e22',
    description: 'Mistik rünler, antik taş bloklar ve büyülü tuzaklar.',
    bgGradient: 'linear-gradient(135deg, #2c1e16 0%, #5a3825 100%)'
  },
  medieval: {
    id: 'medieval',
    name: 'Orta Çağ (Steampunk Kalesi)',
    bgColor: '#1e272e',
    accent: '#f1c40f',
    description: 'Buharlı dişliler, demir zırhlı engeller ve saat kuleleri.',
    bgGradient: 'linear-gradient(135deg, #1e272e 0%, #485460 100%)'
  },
  space: {
    id: 'space',
    name: 'Uzay Çağı (Neon Galaksi)',
    bgColor: '#0b0c10',
    accent: '#00f3ff',
    description: 'Lazer kalkanları, düşük yerçekimi ve siber droidler.',
    bgGradient: 'linear-gradient(135deg, #0b0c10 0%, #1f2833 100%)'
  }
};

export const DIFFICULTIES = {
  normal: { id: 'normal', name: 'Çaylak (Normal)', speedMult: 1.0, rewardMult: 1 },
  hard:   { id: 'hard',   name: 'Usta (Zor)',      speedMult: 1.35, rewardMult: 2 },
  chaos:  { id: 'chaos',  name: 'Kabus (Kaos)',    speedMult: 1.75, rewardMult: 4 }
};
