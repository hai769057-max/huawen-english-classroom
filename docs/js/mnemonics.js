// Visual Mnemonic SVG Generator & Custom Image Helper
// Provides bespoke, projector-crisp illustrations for high school vocabulary
// plus automatic visual badges for newly added teacher words.

export const MNEMONIC_SVGS = {
  integrity: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#ECFDF5"/>
    <circle cx="110" cy="70" r="52" fill="#D1FAE5"/>
    <!-- Balance scale representing uprightness & honesty -->
    <line x1="110" y1="30" x2="110" y2="108" stroke="#0F766E" stroke-width="5" stroke-linecap="round"/>
    <line x1="78" y1="108" x2="142" y2="108" stroke="#0F766E" stroke-width="6" stroke-linecap="round"/>
    <line x1="60" y1="48" x2="160" y2="48" stroke="#0D9488" stroke-width="4" stroke-linecap="round"/>
    <polygon points="60,48 46,80 74,80" fill="none" stroke="#0F766E" stroke-width="2.5"/>
    <path d="M44 80 Q60 94 76 80 Z" fill="#14B8A6"/>
    <polygon points="160,48 146,80 174,80" fill="none" stroke="#0F766E" stroke-width="2.5"/>
    <path d="M144 80 Q160 94 176 80 Z" fill="#14B8A6"/>
    <circle cx="110" cy="48" r="6" fill="#F59E0B"/>
    <text x="110" y="129" text-anchor="middle" font-size="11" font-weight="700" fill="#0F766E">天平不偏 · 正直诚实</text>
  </svg>`,

  virtue: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FEF3C7"/>
    <polygon points="110,22 123,50 154,54 131,75 137,106 110,90 83,106 89,75 66,54 97,50" fill="#F59E0B" stroke="#B45309" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="110" cy="66" r="14" fill="#FFFBEB"/>
    <path d="M104 66 L108 71 L117 61" fill="none" stroke="#0F766E" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#92400E">闪光徽章 · 高尚美德</text>
  </svg>`,

  licence: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#EFF6FF"/>
    <rect x="40" y="26" width="140" height="84" rx="10" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/>
    <rect x="40" y="26" width="140" height="22" rx="8" fill="#2563EB"/>
    <text x="110" y="41" text-anchor="middle" font-size="10" font-weight="700" fill="#FFFFFF">OFFICIAL LICENCE</text>
    <circle cx="68" cy="76" r="14" fill="#DBEAFE" stroke="#3B82F6" stroke-width="2"/>
    <circle cx="68" cy="72" r="5" fill="#2563EB"/>
    <path d="M58 86 Q68 78 78 86" fill="#2563EB"/>
    <line x1="92" y1="67" x2="162" y2="67" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
    <line x1="92" y1="80" x2="148" y2="80" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
    <circle cx="158" cy="94" r="10" fill="#10B981"/>
    <path d="M153 94 L156.5 97.5 L163 91" fill="none" stroke="#FFF" stroke-width="2.5" stroke-linecap="round"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#1E40AF">官方证件 · 执照/许可证</text>
  </svg>`,

  election: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#EEF2FF"/>
    <rect x="56" y="64" width="108" height="48" rx="6" fill="#4F46E5"/>
    <rect x="78" y="69" width="64" height="6" rx="3" fill="#1E1B4B"/>
    <rect x="88" y="24" width="44" height="48" rx="4" fill="#FFFFFF" stroke="#4F46E5" stroke-width="2.5"/>
    <path d="M100 45 L108 53 L122 37" fill="none" stroke="#10B981" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="110" y="129" text-anchor="middle" font-size="11" font-weight="700" fill="#3730A3">投票箱 · 选举</text>
  </svg>`,

  wage: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#ECFDF5"/>
    <rect x="46" y="38" width="128" height="64" rx="10" fill="#10B981" stroke="#047857" stroke-width="3"/>
    <circle cx="110" cy="70" r="20" fill="#D1FAE5"/>
    <text x="110" y="77" text-anchor="middle" font-size="22" font-weight="800" fill="#047857">¥</text>
    <circle cx="64" cy="54" r="5" fill="#A7F3D0"/>
    <circle cx="156" cy="86" r="5" fill="#A7F3D0"/>
    <text x="110" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#065F46">按周/日计酬 · 工资</text>
  </svg>`,

  mature: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#F0FDF4"/>
    <!-- Sprout growing into fruit tree -->
    <path d="M52 104 L52 84" stroke="#15803D" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="44" cy="84" rx="9" ry="5" fill="#4ADE80" transform="rotate(-25 44 84)"/>
    <ellipse cx="60" cy="84" rx="9" ry="5" fill="#22C55E" transform="rotate(25 60 84)"/>
    <path d="M78 78 L104 78" stroke="#64748B" stroke-width="2.5" stroke-dasharray="4 3"/>
    <polygon points="104,73 114,78 104,83" fill="#64748B"/>
    <rect x="148" y="74" width="12" height="32" rx="3" fill="#92400E"/>
    <circle cx="154" cy="54" r="28" fill="#16A34A"/>
    <circle cx="143" cy="50" r="5" fill="#EF4444"/>
    <circle cx="164" cy="46" r="5" fill="#EF4444"/>
    <circle cx="156" cy="64" r="5" fill="#F59E0B"/>
    <text x="110" y="127" text-anchor="middle" font-size="11" font-weight="700" fill="#166534">幼苗结硕果 · 成熟的</text>
  </svg>`,

  commitment: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FFF1F2"/>
    <path d="M54 68 C54 44, 92 38, 110 56 C128 38, 166 44, 166 68 C166 94, 110 112, 110 112 C110 112, 54 94, 54 68 Z" fill="#FB7185" stroke="#BE123C" stroke-width="3"/>
    <path d="M84 72 L103 88 L138 56" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="110" y="129" text-anchor="middle" font-size="11" font-weight="700" fill="#9F1239">倾心投入 · 承诺/奉献</text>
  </svg>`,

  consequence: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FFF7ED"/>
    <!-- Domino chain reaction -->
    <rect x="44" y="46" width="16" height="58" rx="3" fill="#FB923C" transform="rotate(24 52 104)"/>
    <rect x="82" y="46" width="16" height="58" rx="3" fill="#F97316" transform="rotate(14 90 104)"/>
    <rect x="120" y="46" width="16" height="58" rx="3" fill="#EA580C" transform="rotate(5 128 104)"/>
    <rect x="158" y="46" width="16" height="58" rx="3" fill="#C2410C"/>
    <text x="110" y="127" text-anchor="middle" font-size="11" font-weight="700" fill="#9A3412">多米诺连锁 · 后果/结果</text>
  </svg>`,

  gradual: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#F0F9FF"/>
    <rect x="42" y="90" width="28" height="20" rx="3" fill="#BAE6FD"/>
    <rect x="74" y="74" width="28" height="36" rx="3" fill="#7DD3FC"/>
    <rect x="106" y="56" width="28" height="54" rx="3" fill="#38BDF8"/>
    <rect x="138" y="34" width="28" height="76" rx="3" fill="#0284C7"/>
    <path d="M46 80 L152 24" stroke="#0F766E" stroke-width="3" stroke-dasharray="5 3"/>
    <polygon points="150,19 162,21 154,30" fill="#0F766E"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#0369A1">拾级而上 · 逐渐的</text>
  </svg>`,

  selfish: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FEF2F2"/>
    <circle cx="110" cy="64" r="34" fill="#FCA5A5" stroke="#DC2626" stroke-width="3"/>
    <text x="110" y="72" text-anchor="middle" font-size="22" font-weight="800" fill="#7F1D1D">ME!</text>
    <path d="M48 64 L70 64 M150 64 L172 64" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>
    <polygon points="70,58 78,64 70,70" fill="#EF4444"/>
    <polygon points="150,58 142,64 150,70" fill="#EF4444"/>
    <text x="110" y="125" text-anchor="middle" font-size="11" font-weight="700" fill="#991B1B">一切归自己 · 自私的</text>
  </svg>`,

  approve: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#ECFDF5"/>
    <circle cx="110" cy="64" r="38" fill="#10B981"/>
    <path d="M88 64 L103 79 L134 48" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="110" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#065F46">绿灯通过 · 赞成/批准</text>
  </svg>`,

  steady: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#F0FDFA"/>
    <polygon points="110,24 166,104 54,104" fill="#0D9488"/>
    <polygon points="110,24 132,56 118,52 110,60 102,52 88,56" fill="#FFFFFF"/>
    <line x1="36" y1="104" x2="184" y2="104" stroke="#115E59" stroke-width="4" stroke-linecap="round"/>
    <text x="110" y="127" text-anchor="middle" font-size="11" font-weight="700" fill="#115E59">稳如泰山 · 稳固/持续的</text>
  </svg>`,

  tempt: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FAF5FF"/>
    <path d="M84 36 C84 22, 136 22, 136 36 L136 72 C136 96, 84 96, 84 72 Z" fill="#A855F7"/>
    <rect x="84" y="34" width="16" height="16" fill="#E9D5FF"/>
    <rect x="120" y="34" width="16" height="16" fill="#E9D5FF"/>
    <circle cx="110" cy="100" r="10" fill="#F59E0B"/>
    <path d="M110 86 L110 92" stroke="#7E22CE" stroke-width="3" stroke-dasharray="2 2"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#6B21A8">磁铁吸引 · 诱惑/吸引</text>
  </svg>`,

  routine: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#EFF6FF"/>
    <circle cx="110" cy="64" r="36" fill="#FFFFFF" stroke="#2563EB" stroke-width="4"/>
    <line x1="110" y1="64" x2="110" y2="42" stroke="#1E40AF" stroke-width="4" stroke-linecap="round"/>
    <line x1="110" y1="64" x2="130" y2="70" stroke="#3B82F6" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="110" cy="64" r="4" fill="#EF4444"/>
    <path d="M156 46 A48 48 0 0 1 156 84" fill="none" stroke="#10B981" stroke-width="3" stroke-linecap="round"/>
    <polygon points="152,84 161,88 159,78" fill="#10B981"/>
    <text x="110" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#1D4ED8">每日循环 · 惯例/日常</text>
  </svg>`,

  digest: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FEFCE8"/>
    <rect x="46" y="34" width="56" height="68" rx="6" fill="#FDE047" stroke="#CA8A04" stroke-width="2.5"/>
    <line x1="56" y1="50" x2="92" y2="50" stroke="#A16207" stroke-width="3"/>
    <line x1="56" y1="64" x2="92" y2="64" stroke="#A16207" stroke-width="3"/>
    <line x1="56" y1="78" x2="80" y2="78" stroke="#A16207" stroke-width="3"/>
    <path d="M110 68 L130 68" stroke="#0F766E" stroke-width="3.5"/>
    <polygon points="130,62 140,68 130,74" fill="#0F766E"/>
    <circle cx="162" cy="68" r="22" fill="#14B8A6"/>
    <text x="162" y="73" text-anchor="middle" font-size="12" font-weight="800" fill="#FFF">懂!</text>
    <text x="110" y="127" text-anchor="middle" font-size="11" font-weight="700" fill="#854D0E">吸收消化 · 领会/摘要(熟词生义)</text>
  </svg>`,

  evidence: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#F0F9FF"/>
    <rect x="52" y="28" width="76" height="82" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="2.5"/>
    <line x1="64" y1="46" x2="114" y2="46" stroke="#CBD5E1" stroke-width="4"/>
    <line x1="64" y1="62" x2="114" y2="62" stroke="#FEF08A" stroke-width="7"/>
    <line x1="64" y1="78" x2="104" y2="78" stroke="#CBD5E1" stroke-width="4"/>
    <circle cx="136" cy="68" r="22" fill="#E0F2FE" fill-opacity="0.7" stroke="#0284C7" stroke-width="4"/>
    <line x1="152" y1="84" x2="172" y2="104" stroke="#0284C7" stroke-width="6" stroke-linecap="round"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#0369A1">放大镜找线索 · 证据</text>
  </svg>`,

  crucial: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FEF2F2"/>
    <circle cx="84" cy="64" r="24" fill="none" stroke="#DC2626" stroke-width="6"/>
    <line x1="108" y1="64" x2="168" y2="64" stroke="#DC2626" stroke-width="6" stroke-linecap="round"/>
    <line x1="146" y1="64" x2="146" y2="80" stroke="#DC2626" stroke-width="6" stroke-linecap="round"/>
    <line x1="162" y1="64" x2="162" y2="76" stroke="#DC2626" stroke-width="6" stroke-linecap="round"/>
    <text x="110" y="125" text-anchor="middle" font-size="11" font-weight="700" fill="#991B1B">关键钥匙 · 至关重要的</text>
  </svg>`,

  vital: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FFF1F2"/>
    <polyline points="34,68 74,68 88,36 104,96 120,48 134,68 186,68" fill="none" stroke="#E11D48" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="110" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#9F1239">生命心电图 · 必不可少的</text>
  </svg>`,

  botanical: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#ECFDF5"/>
    <path d="M110 104 C62 96, 58 44, 110 24 C162 44, 158 96, 110 104 Z" fill="#10B981" stroke="#047857" stroke-width="3"/>
    <line x1="110" y1="30" x2="110" y2="108" stroke="#ECFDF5" stroke-width="3"/>
    <line x1="110" y1="56" x2="88" y2="46" stroke="#ECFDF5" stroke-width="2.5"/>
    <line x1="110" y1="74" x2="134" y2="62" stroke="#ECFDF5" stroke-width="2.5"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#065F46">草本叶片 · 植物学的</text>
  </svg>`,

  objective: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#EFF6FF"/>
    <circle cx="110" cy="64" r="38" fill="#FFFFFF" stroke="#2563EB" stroke-width="4"/>
    <circle cx="110" cy="64" r="24" fill="#DBEAFE" stroke="#3B82F6" stroke-width="3"/>
    <circle cx="110" cy="64" r="10" fill="#EF4444"/>
    <text x="110" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#1E40AF">靶心目标 · 目标 / 客观的</text>
  </svg>`,

  extract: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#F0FDFA"/>
    <path d="M92 26 L128 26 L122 52 L148 98 C152 104 148 110 140 110 L80 110 C72 110 68 104 72 98 L98 52 Z" fill="#CCFBF1" stroke="#0F766E" stroke-width="3"/>
    <path d="M84 88 L136 88 L143 102 C144 105 142 107 139 107 L81 107 C78 107 76 105 77 102 Z" fill="#14B8A6"/>
    <circle cx="104" cy="76" r="4" fill="#0D9488"/>
    <circle cx="118" cy="68" r="3" fill="#0D9488"/>
    <text x="110" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="#115E59">实验烧瓶萃取 · 提取/精华</text>
  </svg>`,

  evaluate: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#FEF3C7"/>
    <rect x="64" y="24" width="92" height="84" rx="8" fill="#FFF" stroke="#D97706" stroke-width="3"/>
    <text x="82" y="54" font-size="16" font-weight="800" fill="#0F766E">A+</text>
    <line x1="112" y1="48" x2="144" y2="48" stroke="#CBD5E1" stroke-width="4"/>
    <line x1="80" y1="72" x2="144" y2="72" stroke="#FCD34D" stroke-width="5"/>
    <line x1="80" y1="88" x2="132" y2="88" stroke="#CBD5E1" stroke-width="4"/>
    <text x="110" y="127" text-anchor="middle" font-size="11" font-weight="700" fill="#92400E">e(出)+val(价值) · 评价/评估</text>
  </svg>`,

  distinct: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#EEF2FF"/>
    <circle cx="62" cy="64" r="16" fill="#CBD5E1"/>
    <circle cx="110" cy="64" r="22" fill="#F59E0B" stroke="#B45309" stroke-width="3"/>
    <circle cx="158" cy="64" r="16" fill="#CBD5E1"/>
    <text x="110" y="125" text-anchor="middle" font-size="11" font-weight="700" fill="#3730A3">鹤立鸡群 · 清晰的/截然不同的</text>
  </svg>`,

  acknowledge: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="#ECFDF5"/>
    <rect x="52" y="34" width="116" height="68" rx="12" fill="#0F766E"/>
    <text x="110" y="64" text-anchor="middle" font-size="15" font-weight="800" fill="#FFFFFF">THANK YOU</text>
    <text x="110" y="84" text-anchor="middle" font-size="12" fill="#A7F3D0">认可 · 承认 · 致谢</text>
    <text x="110" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#065F46">ac(加强)+knowledge · 承认/感谢</text>
  </svg>`
};

export function getMnemonicVisual(wordObj) {
  if (wordObj.customImage) {
    return `<img src="${wordObj.customImage}" alt="${wordObj.word} 助记图" class="mnemonic-custom-img" />`;
  }
  const key = (wordObj.word || '').trim().toLowerCase();
  if (MNEMONIC_SVGS[key]) {
    return MNEMONIC_SVGS[key];
  }
  // Generate a crisp, color-coded etymology / visual memory card for any custom word
  const palettes = [
    { bg: '#ECFDF5', ring: '#A7F3D0', fg: '#0F766E' },
    { bg: '#EFF6FF', ring: '#BFDBFE', fg: '#1D4ED8' },
    { bg: '#FEF3C7', ring: '#FDE68A', fg: '#B45309' },
    { bg: '#F5F3FF', ring: '#DDD6FE', fg: '#6D28D9' }
  ];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 997;
  const p = palettes[hash % palettes.length];
  const initial = (wordObj.word || '?').slice(0, 2).toUpperCase();
  const shortTip = (wordObj.mnemonic || wordObj.meaning || '点击更换专属助记图').slice(0, 16);
  return `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg">
    <rect width="220" height="140" rx="14" fill="${p.bg}"/>
    <circle cx="110" cy="58" r="34" fill="${p.ring}"/>
    <text x="110" y="68" text-anchor="middle" font-size="28" font-weight="800" fill="${p.fg}">${escapeXml(initial)}</text>
    <text x="110" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="${p.fg}">${escapeXml(shortTip)}</text>
  </svg>`;
}

function escapeXml(str) {
  return String(str || '').replace(/[<>&'"]/g, c => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;'
  }[c]));
}

// Resize uploaded mnemonic image to compact JPEG/PNG DataURL so localStorage stays nimble
export function compressImageFile(file, maxWidth = 480) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const ratio = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
