const BASE_PREFIX = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export function resolveAssetPath(url: string): string {
  if (!url) return url;
  if (!url.startsWith('/src/assets/')) return url;
  return BASE_PREFIX ? `${BASE_PREFIX}${url}` : url;
}

export const STAGE_BG_IMAGE = resolveAssetPath('/src/assets/images/quiz_stage_bg.jpg');

export interface RearPunishAsset {
  image: string;
  cx: number;
  cy: number;
}

export interface ProtagonistRole {
  id: string;
  name: string;
  tagline: string;
  avatar: string;
  awkwardAvatar: string;
  rearPunish: RearPunishAsset;
  specialPunish: RearPunishAsset;
}

export interface GalleryPresetImage {
  label: string;
  url: string;
}

export const PROTAGONIST_ROLES: ProtagonistRole[] = [
  {
    id: 'protag_1',
    name: '星野遙',
    tagline: '精密驗算學霸',
    avatar: '/src/assets/images/haruka.jpg',
    awkwardAvatar: '/src/assets/images/haruka_awkward.jpg',
    rearPunish: {
      image: '/src/assets/images/haruka_punish.jpg',
      cx: 178,
      cy: 324,
    },
    specialPunish: {
      image: '/src/assets/images/haruka_special.jpg',
      cx: 172,
      cy: 318,
    },
  },
  {
    id: 'protag_2',
    name: '水瀨葵',
    tagline: '守護型活力學妹',
    avatar: '/src/assets/images/player2.jpg',
    awkwardAvatar: '/src/assets/images/player2_awkward.jpg',
    rearPunish: {
      image: '/src/assets/images/player2_punish.jpg',
      cx: 158,
      cy: 228,
    },
    specialPunish: {
      image: '/src/assets/images/player2_special.jpg',
      cx: 158,
      cy: 208,
    },
  },
  {
    id: 'protag_3',
    name: '白石雪乃',
    tagline: '冷靜邏輯優等生',
    avatar: '/src/assets/images/protag_3.jpg',
    awkwardAvatar: '/src/assets/images/protag_3_punish.jpg',
    rearPunish: {
      image: '/src/assets/images/protag_3_punish.jpg',
      cx: 152,
      cy: 318,
    },
    specialPunish: {
      image: '/src/assets/images/protag_3_special.png',
      cx: 125,
      cy: 325,
    },
  },
  {
    id: 'protag_4',
    name: '日向陽葵',
    tagline: '連對治癒學姊',
    avatar: '/src/assets/images/protag_4.jpg',
    awkwardAvatar: '/src/assets/images/protag_4_punish.jpg',
    rearPunish: {
      image: '/src/assets/images/protag_4_punish.jpg',
      cx: 150,
      cy: 326,
    },
    specialPunish: {
      image: '/src/assets/images/protag_4_special.png',
      cx: 141,
      cy: 336,
    },
  },
  {
    id: 'protag_5',
    name: '黑崎凜',
    tagline: '疾風速算校隊生',
    avatar: '/src/assets/images/protag_5.jpg',
    awkwardAvatar: '/src/assets/images/protag_5_awkward.jpg',
    rearPunish: {
      image: '/src/assets/images/protag_5_punish.jpg',
      cx: 152,
      cy: 230,
    },
    specialPunish: {
      image: '/src/assets/images/protag_5_special.png',
      cx: 155,
      cy: 200,
    },
  },
  {
    id: 'protag_6',
    name: '水原詩織',
    tagline: '雙倍智囊挑戰生',
    avatar: '/src/assets/images/protag_6.jpg',
    awkwardAvatar: '/src/assets/images/protag_6_awkward.jpg',
    rearPunish: {
      image: '/src/assets/images/protag_6_punish.jpg',
      cx: 152,
      cy: 232,
    },
    specialPunish: {
      image: '/src/assets/images/protag_6_special.jpg',
      cx: 152,
      cy: 232,
    },
  },
];

for (const role of PROTAGONIST_ROLES) {
  role.avatar = resolveAssetPath(role.avatar);
  role.awkwardAvatar = resolveAssetPath(role.awkwardAvatar);
  role.rearPunish.image = resolveAssetPath(role.rearPunish.image);
  role.specialPunish.image = resolveAssetPath(role.specialPunish.image);
}

export const DEFAULT_PROTAGONIST = PROTAGONIST_ROLES[0];

export function getProtagonistById(id?: string | null): ProtagonistRole {
  return PROTAGONIST_ROLES.find((r) => r.id === id) ?? DEFAULT_PROTAGONIST;
}

export const CHALLENGER_AVATAR_IMAGE = DEFAULT_PROTAGONIST.avatar;
export const CHALLENGER_AWKWARD_IMAGE = DEFAULT_PROTAGONIST.awkwardAvatar;
export const CHALLENGER_PUNISH_REAR = DEFAULT_PROTAGONIST.rearPunish;

// 10 Teachers (+ random mirror boss) — 5 image slots per boss:
// 1. AVATAR (角色立繪)
// 2. AWKWARD (苦笑特寫)
// 3. TAUNT (嘲笑樣式)
// 4. PUNISH (打屁股背影)
// 5. SPECIAL_PUNISH (終極打屁股背影)
export const BOSS_AVATAR_MAP: Record<string, string> = {
  boss_mai: '/src/assets/images/boss_mai.jpg',
  boss_student: '/src/assets/images/boss_student.jpg',
  boss_saori: '/src/assets/images/boss_saori.jpg',
  boss_teacher: '/src/assets/images/boss_teacher.jpg',
  boss_mio: '/src/assets/images/boss_mio.jpg',
  boss_anchor: '/src/assets/images/boss_anchor.jpg',
  boss_kotone: '/src/assets/images/boss_kotone.jpg',
  boss_queen: '/src/assets/images/boss_queen.jpg',
  boss_luna: '/src/assets/images/boss_luna.jpg',
  boss_reina: '/src/assets/images/boss_reina.jpg',
  boss_mirror: '/src/assets/images/quiz_stage_bg.jpg',
};

export const BOSS_AWKWARD_MAP: Record<string, string> = {
  boss_mai: '/src/assets/images/boss_mai_awkward.jpg',
  boss_student: '/src/assets/images/boss_student_awkward.jpg',
  boss_saori: '/src/assets/images/boss_saori_awkward.jpg',
  boss_teacher: '/src/assets/images/boss_teacher_awkward.jpg',
  boss_mio: '/src/assets/images/boss_mio_awkward.jpg',
  boss_anchor: '/src/assets/images/boss_anchor_awkward.jpg',
  boss_kotone: '/src/assets/images/boss_kotone_awkward.jpg',
  boss_queen: '/src/assets/images/boss_queen_awkward.jpg',
  boss_luna: '/src/assets/images/boss_luna_awkward.jpg',
  boss_reina: '/src/assets/images/boss_reina_awkward.jpg',
  boss_mirror: '/src/assets/images/quiz_stage_bg.jpg',
};

export const BOSS_TAUNT_MAP: Record<string, string> = {
  boss_mai: '/src/assets/images/boss_mai.jpg',
  boss_student: '/src/assets/images/boss_student.jpg',
  boss_saori: '/src/assets/images/boss_saori.jpg',
  boss_teacher: '/src/assets/images/boss_teacher.jpg',
  boss_mio: '/src/assets/images/boss_mio.jpg',
  boss_anchor: '/src/assets/images/boss_anchor.jpg',
  boss_kotone: '/src/assets/images/boss_kotone.jpg',
  boss_queen: '/src/assets/images/boss_queen.jpg',
  boss_luna: '/src/assets/images/boss_luna.jpg',
  boss_reina: '/src/assets/images/boss_reina.jpg',
  boss_mirror: '/src/assets/images/quiz_stage_bg.jpg',
};

export const BOSS_PUNISH_MAP: Record<string, RearPunishAsset> = {
  boss_mai: {
    image: '/src/assets/images/boss_mai_punish.jpg',
    cx: 153,
    cy: 220,
  },
  boss_student: {
    image: '/src/assets/images/boss_student_punish.jpg',
    cx: 150,
    cy: 220,
  },
  boss_saori: {
    image: '/src/assets/images/boss_saori_punish.jpg',
    cx: 141,
    cy: 208,
  },
  boss_teacher: {
    image: '/src/assets/images/boss_teacher_punish.jpg',
    cx: 141,
    cy: 208,
  },
  boss_mio: {
    image: '/src/assets/images/boss_mio_punish.jpg',
    cx: 116,
    cy: 252,
  },
  boss_anchor: {
    image: '/src/assets/images/boss_anchor_punish.jpg',
    cx: 150,
    cy: 220,
  },
  boss_kotone: {
    image: '/src/assets/images/boss_kotone_punish.jpg',
    cx: 153,
    cy: 208,
  },
  boss_queen: {
    image: '/src/assets/images/boss_queen_punish.jpg',
    cx: 165,
    cy: 280,
  },
  boss_luna: {
    image: '/src/assets/images/boss_luna_punish.jpg',
    cx: 147,
    cy: 220,
  },
  boss_reina: {
    image: '/src/assets/images/boss_reina_punish.jpg',
    cx: 156,
    cy: 300,
  },
};

export const BOSS_SPECIAL_PUNISH_MAP: Record<string, RearPunishAsset> = {
  boss_mai: {
    image: '/src/assets/images/boss_mai_special.png',
    cx: 153,
    cy: 208,
  },
  boss_student: {
    image: '/src/assets/images/boss_student_special.jpg',
    cx: 150,
    cy: 220,
  },
  boss_saori: {
    image: '/src/assets/images/boss_saori_special.jpg',
    cx: 141,
    cy: 200,
  },
  boss_teacher: {
    image: '/src/assets/images/boss_teacher_special.jpg',
    cx: 153,
    cy: 200,
  },
  boss_mio: {
    image: '/src/assets/images/boss_mio_special.webp',
    cx: 147,
    cy: 220,
  },
  boss_anchor: {
    image: '/src/assets/images/boss_anchor_special.jpg',
    cx: 147,
    cy: 200,
  },
  boss_kotone: {
    image: '/src/assets/images/boss_kotone_special.jpg',
    cx: 153,
    cy: 200,
  },
  boss_queen: {
    image: '/src/assets/images/boss_queen_punish.jpg',
    cx: 165,
    cy: 280,
  },
  boss_luna: {
    image: '/src/assets/images/boss_luna_special.jpg',
    cx: 150,
    cy: 296,
  },
  boss_reina: {
    image: '/src/assets/images/boss_reina_special.jpg',
    cx: 153,
    cy: 208,
  },
};

export const CHARACTER_IMAGE_PRESETS: Record<string, GalleryPresetImage[]> = {
  protag_1: [
    { label: '運動場短裙立繪', url: '/src/assets/images/haruka.jpg' },
    { label: '運動場苦笑特寫', url: '/src/assets/images/haruka_awkward.jpg' },
    { label: '運動場懲罰背影', url: '/src/assets/images/haruka_punish.jpg' },
    { label: '泳池比基尼終極懲罰', url: '/src/assets/images/haruka_special.jpg' },
  ],
  protag_2: [
    { label: '學生制服立繪', url: '/src/assets/images/player2.jpg' },
    { label: '學生制服苦笑特寫', url: '/src/assets/images/player2_awkward.jpg' },
    { label: '學生制服懲罰背影', url: '/src/assets/images/player2_punish.jpg' },
    { label: '海邊比基尼終極懲罰', url: '/src/assets/images/player2_special.jpg' },
  ],
  protag_3: [
    { label: '櫻花中庭立繪', url: '/src/assets/images/protag_3.jpg' },
    { label: '中庭懲罰背影', url: '/src/assets/images/protag_3_punish.jpg' },
    { label: '藝廊更新終極懲罰', url: '/src/assets/images/protag_3_special.png' },
  ],
  protag_4: [
    { label: '頂樓露台立繪', url: '/src/assets/images/protag_4.jpg' },
    { label: '露台懲罰背影', url: '/src/assets/images/protag_4_punish.jpg' },
    { label: '藝廊更新終極懲罰', url: '/src/assets/images/protag_4_special.png' },
  ],
  protag_5: [
    { label: '田徑短褲立繪', url: '/src/assets/images/protag_5.jpg' },
    { label: '田徑場苦笑特寫', url: '/src/assets/images/protag_5_awkward.jpg' },
    { label: '田徑懲罰背影', url: '/src/assets/images/protag_5_punish.jpg' },
    { label: '藝廊更新終極懲罰', url: '/src/assets/images/protag_5_special.png' },
  ],
  protag_6: [
    { label: '雙倍智囊立繪', url: '/src/assets/images/protag_6.jpg' },
    { label: '苦笑特寫', url: '/src/assets/images/protag_6_awkward.jpg' },
    { label: '教室制服打屁股背影', url: '/src/assets/images/protag_6_punish.jpg' },
    { label: '雙倍智囊終極懲罰背影', url: '/src/assets/images/protag_6_special.jpg' },
  ],
  boss_mai: [
    { label: '體育股長立繪', url: '/src/assets/images/boss_mai.jpg' },
    { label: '走廊苦笑特寫', url: '/src/assets/images/boss_mai_awkward.jpg' },
    { label: '體育股長打屁股背影', url: '/src/assets/images/boss_mai_punish.jpg' },
    { label: '終極打屁股（PNG）', url: '/src/assets/images/boss_mai_special.png' },
    { label: '泳池終極打屁股（備用）', url: '/src/assets/images/boss_mai_special_bikini.jpg' },
  ],
  boss_student: [
    { label: '資優生立繪', url: '/src/assets/images/boss_student.jpg' },
    { label: '資優生苦笑特寫', url: '/src/assets/images/boss_student_awkward.jpg' },
    { label: '資優生打屁股背影', url: '/src/assets/images/boss_student_punish.jpg' },
    { label: '資優生終極打屁股', url: '/src/assets/images/boss_student_special.jpg' },
  ],
  boss_saori: [
    { label: '數學老師立繪', url: '/src/assets/images/boss_saori.jpg' },
    { label: '教職員室苦笑特寫', url: '/src/assets/images/boss_saori_awkward.jpg' },
    { label: '教室打屁股背影', url: '/src/assets/images/boss_saori_punish.jpg' },
    { label: '教職員室終極打屁股', url: '/src/assets/images/boss_saori_special.jpg' },
  ],
  boss_teacher: [
    { label: '幾何老師立繪', url: '/src/assets/images/boss_teacher.jpg' },
    { label: '幾何老師苦笑特寫', url: '/src/assets/images/boss_teacher_awkward.jpg' },
    { label: '教室打屁股背影', url: '/src/assets/images/boss_teacher_punish.jpg' },
    { label: '泳池終極打屁股', url: '/src/assets/images/boss_teacher_special.jpg' },
  ],
  boss_mio: [
    { label: '電競實況主立繪', url: '/src/assets/images/boss_mio.jpg' },
    { label: '攝影棚苦笑特寫', url: '/src/assets/images/boss_mio_awkward.jpg' },
    { label: '電競舞台打屁股背影', url: '/src/assets/images/boss_mio_punish.jpg' },
    { label: '電競舞台打屁股背影（備用）', url: '/src/assets/images/boss_mio_punish_alt.webp' },
    { label: '電競舞台終極打屁股', url: '/src/assets/images/boss_mio_special.webp' },
  ],
  boss_anchor: [
    { label: '新聞主播立繪', url: '/src/assets/images/boss_anchor.jpg' },
    { label: '主播苦笑特寫', url: '/src/assets/images/boss_anchor_awkward.jpg' },
    { label: '主播打屁股背影', url: '/src/assets/images/boss_anchor_punish.jpg' },
    { label: '攝影棚終極打屁股', url: '/src/assets/images/boss_anchor_special.jpg' },
  ],
  boss_kotone: [
    { label: '學生會長立繪', url: '/src/assets/images/boss_kotone.jpg' },
    { label: '會長室苦笑特寫', url: '/src/assets/images/boss_kotone_awkward.jpg' },
    { label: '會長室打屁股背影', url: '/src/assets/images/boss_kotone_punish.jpg' },
    { label: '會長室終極打屁股', url: '/src/assets/images/boss_kotone_special.jpg' },
  ],
  boss_queen: [
    { label: '競賽冠軍女王立繪', url: '/src/assets/images/boss_queen.jpg' },
    { label: '冠軍女王苦笑特寫', url: '/src/assets/images/boss_queen_awkward.jpg' },
    { label: '冠軍女王打屁股背影', url: '/src/assets/images/boss_queen_punish.jpg' },
  ],
  boss_luna: [
    { label: '天文社社長立繪', url: '/src/assets/images/boss_luna.jpg' },
    { label: '天文台苦笑特寫', url: '/src/assets/images/boss_luna_awkward.jpg' },
    { label: '天文台打屁股背影', url: '/src/assets/images/boss_luna_punish.jpg' },
    { label: '星象舞台終極打屁股', url: '/src/assets/images/boss_luna_special.jpg' },
  ],
  boss_reina: [
    { label: '數理研究員立繪', url: '/src/assets/images/boss_reina.jpg' },
    { label: '實驗室苦笑特寫', url: '/src/assets/images/boss_reina_awkward.jpg' },
    { label: '實驗室打屁股背影', url: '/src/assets/images/boss_reina_punish.jpg' },
    { label: '賽博舞台終極打屁股', url: '/src/assets/images/boss_reina_special.jpg' },
  ],
};

export const SHARED_ARCHIVE_IMAGES: GalleryPresetImage[] = [
  { label: '數學挑戰王主考場背景', url: '/src/assets/images/quiz_stage_bg.jpg' },
];

for (const key of Object.keys(BOSS_AVATAR_MAP)) {
  BOSS_AVATAR_MAP[key] = resolveAssetPath(BOSS_AVATAR_MAP[key]);
}
for (const key of Object.keys(BOSS_AWKWARD_MAP)) {
  BOSS_AWKWARD_MAP[key] = resolveAssetPath(BOSS_AWKWARD_MAP[key]);
}
for (const key of Object.keys(BOSS_TAUNT_MAP)) {
  BOSS_TAUNT_MAP[key] = resolveAssetPath(BOSS_TAUNT_MAP[key]);
}
for (const key of Object.keys(BOSS_PUNISH_MAP)) {
  BOSS_PUNISH_MAP[key].image = resolveAssetPath(BOSS_PUNISH_MAP[key].image);
}
for (const key of Object.keys(BOSS_SPECIAL_PUNISH_MAP)) {
  BOSS_SPECIAL_PUNISH_MAP[key].image = resolveAssetPath(BOSS_SPECIAL_PUNISH_MAP[key].image);
}
for (const list of Object.values(CHARACTER_IMAGE_PRESETS)) {
  for (const item of list) {
    item.url = resolveAssetPath(item.url);
  }
}
for (const item of SHARED_ARCHIVE_IMAGES) {
  item.url = resolveAssetPath(item.url);
}
