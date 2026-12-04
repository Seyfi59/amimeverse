export const ERAS = {
  ancient: {
    id: 'ancient',
    name: '🏛️ Antik Çağ (Mistik Tapınak)',
    bgColor: '#1f1610',
    accent: '#f39c12',
    secondary: '#2ecc71',
    particleColors: [0xf39c12, 0xe67e22, 0x2ecc71, 0xffd700],
    description: 'Altın rünler, zümrüt tılsımlar ve kadim tapınak enerjisi.',
    bgGradient: 'radial-gradient(circle at top, #4a2c18 0%, #1a110b 100%)',
    borderGlow: '0 0 20px rgba(243, 156, 18, 0.4)'
  },
  modern: {
    id: 'modern',
    name: '🏙️ Modern Çağ (Neo-Metropol)',
    bgColor: '#0f172a',
    accent: '#38bdf8',
    secondary: '#f43f5e',
    particleColors: [0x38bdf8, 0xf43f5e, 0xe2e8f0, 0x0ea5e9],
    description: 'Çelik gökdelenler, lazer sensörleri ve yüksek hız teknolojisi.',
    bgGradient: 'radial-gradient(circle at top, #1e293b 0%, #090d16 100%)',
    borderGlow: '0 0 20px rgba(56, 189, 248, 0.4)'
  },
  postmodern: {
    id: 'postmodern',
    name: '🌌 Postmodern Çağ (Hiper-Evren)',
    bgColor: '#130722',
    accent: '#ff007f',
    secondary: '#00f3ff',
    particleColors: [0xff007f, 0x00f3ff, 0x9d4edd, 0xffe600],
    description: 'Synthwave boyut kırılmaları, hologramlar ve kuantum kaosu.',
    bgGradient: 'radial-gradient(circle at top, #2e1065 0%, #090314 100%)',
    borderGlow: '0 0 25px rgba(255, 0, 127, 0.5)'
  }
};

export const DIFFICULTIES = {
  normal: { id: 'normal', name: 'Çaylak (Normal)', speedMult: 1.0, rewardMult: 1 },
  hard:   { id: 'hard',   name: 'Usta (Zor)',      speedMult: 1.35, rewardMult: 2 },
  chaos:  { id: 'chaos',  name: 'Kabus (Kaos)',    speedMult: 1.75, rewardMult: 4 }
};
