export const CHARACTERS = [
  {
    id: 'akira',
    name: 'Akira - Ateş Büyücüsü',
    auraColor: '#ff4500',
    glowColor: 'rgba(255, 69, 0, 0.55)',
    price: 0,
    unlocked: true,
    passive: 'Blok Kırma: Her 5 vuruşta patlayıcı alev topu atar.',
    bonusStat: 'firePower',
    svg: `
      <svg viewBox="0 0 100 100" class="anime-portrait">
        <defs>
          <radialGradient id="akiraBg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ff6b00"/>
            <stop offset="100%" stop-color="#2b0900"/>
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="url(#akiraBg)" stroke="#ff4500" stroke-width="3"/>
        <!-- Alev Saçlar -->
        <path d="M20 55 L14 30 L30 38 L38 14 L50 32 L62 14 L70 38 L86 30 L80 55 Z" fill="#dc2626"/>
        <!-- Yüz -->
        <path d="M30 45 Q30 78 50 84 Q70 78 70 45 Z" fill="#ffedd5"/>
        <!-- Kahküller -->
        <path d="M28 45 L38 58 L46 44 L54 60 L62 44 L72 56 L70 38 L30 38 Z" fill="#ef4444"/>
        <!-- Alın Ateş Rünü -->
        <polygon points="50,36 53,42 50,46 47,42" fill="#ffd700"/>
        <!-- Anime Gözler -->
        <ellipse cx="40" cy="58" rx="5" ry="3.5" fill="#1e1b4b"/>
        <ellipse cx="60" cy="58" rx="5" ry="3.5" fill="#1e1b4b"/>
        <circle cx="41" cy="57" r="1.8" fill="#fbbf24"/>
        <circle cx="61" cy="57" r="1.8" fill="#fbbf24"/>
        <!-- Kaşlar ve Gülümseme -->
        <path d="M33 52 L45 55 M67 52 L55 55" stroke="#7f1d1d" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M44 71 Q50 75 56 71" stroke="#991b1b" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'kuro',
    name: 'Kuro - Siber Ninja',
    auraColor: '#00f3ff',
    glowColor: 'rgba(0, 243, 255, 0.55)',
    price: 250,
    unlocked: false,
    passive: 'Run & Jump: Havada ekstra çift zıplama ve hız artışı.',
    bonusStat: 'doubleJump',
    svg: `
      <svg viewBox="0 0 100 100" class="anime-portrait">
        <defs>
          <radialGradient id="kuroBg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#0284c7"/>
            <stop offset="100%" stop-color="#090d16"/>
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="url(#kuroBg)" stroke="#00f3ff" stroke-width="3"/>
        <!-- Siber Kapüşon & Saçlar -->
        <path d="M22 60 Q20 20 50 18 Q80 20 78 60 L72 78 L28 78 Z" fill="#1e293b"/>
        <path d="M24 44 L15 26 L34 32 L50 16 L66 32 L85 26 L76 44 Z" fill="#0f172a"/>
        <!-- Üst Yüz -->
        <path d="M31 44 L69 44 L67 62 L33 62 Z" fill="#fde68a"/>
        <!-- Siber Ninja Maskesi -->
        <path d="M31 60 L69 60 L64 82 L50 87 L36 82 Z" fill="#0f172a" stroke="#00f3ff" stroke-width="1.5"/>
        <path d="M42 70 L58 70 M45 75 L55 75" stroke="#00f3ff" stroke-width="1.5"/>
        <!-- Neon Vizör & Göz -->
        <rect x="33" y="49" width="15" height="7" rx="2" fill="#00f3ff" opacity="0.85"/>
        <ellipse cx="60" cy="53" rx="4.5" ry="3" fill="#020617"/>
        <circle cx="61" cy="52" r="1.5" fill="#00f3ff"/>
      </svg>`
  },
  {
    id: 'nova',
    name: 'Nova - Yıldız Nişancısı',
    auraColor: '#e879f9',
    glowColor: 'rgba(232, 121, 249, 0.6)',
    price: 500,
    unlocked: false,
    passive: 'FPS Arena: Lazer silahı %30 daha hızlı ateş eder.',
    bonusStat: 'rapidFire',
    svg: `
      <svg viewBox="0 0 100 100" class="anime-portrait">
        <defs>
          <radialGradient id="novaBg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#a21caf"/>
            <stop offset="100%" stop-color="#170529"/>
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="url(#novaBg)" stroke="#e879f9" stroke-width="3"/>
        <!-- Kozmik Uzun Saçlar -->
        <path d="M22 82 Q18 22 50 20 Q82 22 78 82 Z" fill="#c026d3"/>
        <!-- Uzay Kulaklıkları -->
        <rect x="21" y="45" width="8" height="18" rx="4" fill="#38bdf8"/>
        <rect x="71" y="45" width="8" height="18" rx="4" fill="#38bdf8"/>
        <!-- Yüz -->
        <path d="M31 44 Q31 76 50 82 Q69 76 69 44 Z" fill="#fff1f2"/>
        <!-- Yıldız Kahküller -->
        <path d="M29 46 Q40 34 50 48 Q60 34 71 46 Q65 26 50 26 Q35 26 29 46 Z" fill="#f0abfc"/>
        <!-- Galaksi Gözler -->
        <ellipse cx="40" cy="57" rx="5.5" ry="4.5" fill="#4c1d95"/>
        <ellipse cx="60" cy="57" rx="5.5" ry="4.5" fill="#4c1d95"/>
        <circle cx="41.5" cy="55.5" r="2" fill="#ffffff"/>
        <circle cx="61.5" cy="55.5" r="2" fill="#ffffff"/>
        <circle cx="39" cy="58.5" r="1" fill="#38bdf8"/>
        <circle cx="59" cy="58.5" r="1" fill="#38bdf8"/>
        <!-- Sevimli Gülümseme & Yanak Parıltısı -->
        <circle cx="34" cy="64" r="3" fill="#fda4af" opacity="0.6"/>
        <circle cx="66" cy="64" r="3" fill="#fda4af" opacity="0.6"/>
        <path d="M46 70 Q50 74 54 70" stroke="#be185d" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>`
  }
];

export const BOOSTS = [
  { id: 'doubleGold', name: '2x Altın Çarpanı', icon: '🪙', price: 100, desc: 'Sonraki oyunda kazanılan altını ikiye katlar.' },
  { id: 'shield',     name: 'Enerji Kalkanı',   icon: '🛡️', price: 150, desc: 'Tek seferlik ölümcül hasarı veya düşüşü engeller.' },
  { id: 'overdrive',  name: 'Anime Overdrive',  icon: '⚡', price: 200, desc: 'Oyun başında 10 saniye süper güç modu açar.' }
];
