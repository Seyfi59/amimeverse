export const CHARACTERS = [
  {
    id: 'akira',
    name: 'Akira - Ateş Büyücüsü',
    avatar: '🔥',
    price: 0,
    unlocked: true,
    passive: 'Blok Kırma: Her 5 vuruşta patlayıcı alev topu atar.',
    bonusStat: 'firePower'
  },
  {
    id: 'kuro',
    name: 'Kuro - Siber Ninja',
    avatar: '🥷',
    price: 250,
    unlocked: false,
    passive: 'Run & Jump: Havada ekstra çift zıplama ve hız artışı.',
    bonusStat: 'doubleJump'
  },
  {
    id: 'nova',
    name: 'Nova - Yıldız Nişancısı',
    avatar: '🚀',
    price: 500,
    unlocked: false,
    passive: 'FPS Arena: Lazer silahı %30 daha hızlı ateş eder.',
    bonusStat: 'rapidFire'
  }
];

export const BOOSTS = [
  { id: 'doubleGold', name: '2x Altın Çarpanı', icon: '🪙', price: 100, desc: 'Sonraki oyunda kazanılan altını ikiye katlar.' },
  { id: 'shield',     name: 'Enerji Kalkanı',   icon: '🛡️', price: 150, desc: 'Tek seferlik ölümcül hasarı veya düşüşü engeller.' },
  { id: 'overdrive',  name: 'Anime Overdrive',  icon: '⚡', price: 200, desc: 'Oyun başında 10 saniye süper güç modu açar.' }
];
