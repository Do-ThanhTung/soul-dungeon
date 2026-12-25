export interface ModifierConfig {
  id: string;
  name: string;
  description: string;
  color: string;
  isPositive?: boolean;
}

export const MODIFIERS: ModifierConfig[] = [
  {
    id: 'fast_enemies',
    name: 'Quái Cuồng Tốc',
    description: 'Quái di chuyển và tấn công nhanh hơn 25%.',
    color: '#ff6d00'
  },
  {
    id: 'piercing_shots',
    name: 'Đạn Xuyên Phá',
    description: 'Đạn người chơi +1 xuyên nhưng đạn quái nhanh hơn 20%.',
    color: '#c77dff',
    isPositive: true
  },
  {
    id: 'fog_of_war',
    name: 'Sương Mù Hầm Ngục',
    description: 'Tầm nhìn bị thu hẹp trong vòng sáng quanh nhân vật.',
    color: '#8d99ae'
  },
  {
    id: 'inflated_shop',
    name: 'Thuế Thương Nhân',
    description: 'Giá vật phẩm tại shop tăng 40%.',
    color: '#ffd166'
  },
  {
    id: 'double_swarm',
    name: 'Triều Quái Vật',
    description: 'Số lượng quái mỗi phòng tăng thêm 35%, rơi nhiều coin hơn.',
    color: '#ef476f'
  },
  {
    id: 'glass_cannon',
    name: 'Pháo Thủy Tinh',
    description: 'Sát thương vũ khí +35%, nhưng nhận sát thương tăng +1.',
    color: '#ff006e'
  },
  {
    id: 'half_energy',
    name: 'Suối Nguồn Năng Lượng',
    description: 'Vũ khí và kỹ năng giảm 40% tiêu hao năng lượng.',
    color: '#4cc9f0',
    isPositive: true
  },
  {
    id: 'explosive_foes',
    name: 'Quái Cảm Tử',
    description: 'Quái khi chết phát nổ nhẹ xung quanh.',
    color: '#f77f00'
  }
];

export interface GameMode {
  id: 'classic' | 'badass' | 'boss_rush' | 'trial' | 'endless' | 'daily' | 'hardcore';
  name: string;
  floors: number; // 0 = endless
  enemyHpScale: number;
  enemyDamageScale: number;
  bossEvery: number;
  modifiers: string[];
  unlockBy?: string;
  rewardMul: number;
  rules: string;
  color: string;
  noHpPotions?: boolean;
  bossOnly?: boolean;
  trialWaves?: number;
  healBetweenBosses?: number;
}

export const GAME_MODES: GameMode[] = [
  {
    id: 'classic',
    name: 'Classic',
    floors: 15, // 3 chương x 5 tầng
    enemyHpScale: 1.0,
    enemyDamageScale: 1.0,
    bossEvery: 5,
    modifiers: [],
    rewardMul: 1.0,
    rules: '3 chương × 5 tầng (1-1 → 3-5), Boss ở cuối mỗi chương, quái scale theo tầng.',
    color: '#80ed99'
  },
  {
    id: 'badass',
    name: 'Badass',
    floors: 15,
    enemyHpScale: 1.5,
    enemyDamageScale: 1.5,
    bossEvery: 5,
    modifiers: ['pick_modifier'],
    unlockBy: 'Hoàn thành 1 lượt Classic hoặc đạt tầng 3',
    rewardMul: 1.6,
    rules: 'Như Classic nhưng quái +50% HP, +50% sát thương, chọn thêm 1 Biến thể trước khi vào tầng.',
    color: '#ef476f'
  },
  {
    id: 'boss_rush',
    name: 'Boss Rush',
    floors: 8,
    enemyHpScale: 1.15,
    enemyDamageScale: 1.1,
    bossEvery: 1,
    modifiers: [],
    rewardMul: 1.8,
    rules: '8 Boss liên tiếp không có quái nhỏ, giữa mỗi trận hồi 30% máu.',
    color: '#ff9f1c',
    bossOnly: true,
    healBetweenBosses: 0.3
  },
  {
    id: 'trial',
    name: 'Thử Thách (Trial)',
    floors: 1,
    enemyHpScale: 1.2,
    enemyDamageScale: 1.15,
    bossEvery: 0,
    modifiers: [],
    rewardMul: 2.2,
    rules: '1 phòng duy nhất, 3 đợt quái tăng dần độ khó, cấm dùng bình máu, thưởng Gem cực cao.',
    color: '#c77dff',
    noHpPotions: true,
    trialWaves: 3
  },
  {
    id: 'endless',
    name: 'Vô Tận (Endless)',
    floors: 0,
    enemyHpScale: 1.0,
    enemyDamageScale: 1.0,
    bossEvery: 5,
    modifiers: [],
    rewardMul: 1.4,
    rules: 'Hầm ngục vô tận, mỗi 5 tầng tăng độ khó mạnh, ghi nhận điểm và tầng cao nhất.',
    color: '#4cc9f0'
  },
  {
    id: 'daily',
    name: 'Daily Challenge',
    floors: 5,
    enemyHpScale: 1.2,
    enemyDamageScale: 1.2,
    bossEvery: 5,
    modifiers: ['daily_3'],
    rewardMul: 2.0,
    rules: 'Seed cố định theo ngày, nhân vật chỉ định, 3 Biến thể ngẫu nhiên (1 lượt thưởng lớn/ngày).',
    color: '#ffd166'
  },
  {
    id: 'hardcore',
    name: 'Hardcore',
    floors: 15,
    enemyHpScale: 1.35,
    enemyDamageScale: 1.4,
    bossEvery: 5,
    modifiers: ['glass_cannon'],
    unlockBy: 'Mở sẵn cho chiến binh dũng cảm',
    rewardMul: 2.0,
    rules: '1 mạng duy nhất (không hồi sinh Phượng Hoàng), thưởng Gem x2 khi sống sót.',
    color: '#ff006e'
  }
];

export function getModeById(id: string): GameMode {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}

export function getModifierById(id: string): ModifierConfig | undefined {
  return MODIFIERS.find((m) => m.id === id);
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyChallengeSetup(heroIds: string[]): {
  dateKey: string;
  seed: number;
  heroId: string;
  modifiers: string[];
} {
  const dateKey = getTodayDateKey();
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const seed = Math.abs(h >>> 0) % 899999 + 100000;
  const heroId = heroIds[seed % heroIds.length] ?? 'knight';
  const pool = [...MODIFIERS];
  const picked: string[] = [];
  let s = seed;
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const idx = s % pool.length;
    picked.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return { dateKey, seed, heroId, modifiers: picked };
}
