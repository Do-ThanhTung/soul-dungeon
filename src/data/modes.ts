import { tr } from '../core/i18n';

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

export type GameModeId =
  | 'classic'
  | 'badass'
  | 'boss_rush'
  | 'trial'
  | 'origin'
  | 'season'
  | 'endless'
  | 'daily'
  | 'hardcore'
  | 'multiplayer';

export interface GameMode {
  id: GameModeId;
  readonly name: string;
  floors: number; // 0 = endless
  enemyHpScale: number;
  enemyDamageScale: number;
  bossEvery: number;
  modifiers: string[];
  readonly unlockBy?: string;
  rewardMul: number;
  readonly rules: string;
  color: string;
  noHpPotions?: boolean;
  bossOnly?: boolean;
  trialWaves?: number;
  healBetweenBosses?: number;
  isPlaceholder?: boolean;
}

export const GAME_MODES: GameMode[] = [
  {
    id: 'classic',
    get name() {
      return tr('Normal (Classic)', 'Normal (Classic)');
    },
    floors: 15,
    enemyHpScale: 1.0,
    enemyDamageScale: 1.0,
    bossEvery: 5,
    modifiers: [],
    rewardMul: 1.0,
    get rules() {
      return tr(
        '3 chương × 5 tầng (1-1 → 3-5), Boss ở cuối mỗi chương, quái scale chuẩn Soul Knight.',
        '3 chapters × 5 floors (1-1 → 3-5), chapter Boss every 5 floors.'
      );
    },
    color: '#80ed99'
  },
  {
    id: 'badass',
    get name() {
      return tr('Badass Mode', 'Badass Mode');
    },
    floors: 15,
    enemyHpScale: 1.5,
    enemyDamageScale: 1.5,
    bossEvery: 5,
    modifiers: ['pick_modifier'],
    get unlockBy() {
      return tr('Hoàn thành 1 lượt chơi hoặc đạt tầng 3', 'Complete 1 run or reach Floor 3');
    },
    rewardMul: 1.6,
    get rules() {
      return tr(
        'Quái +50% HP, +50% sát thương, chọn thêm 1 Biến thể thử thách trước khi xuất chiến.',
        'Enemies +50% HP & DMG, pick 1 extra Challenge Modifier before entering.'
      );
    },
    color: '#ef476f'
  },
  {
    id: 'boss_rush',
    get name() {
      return tr('Boss Rush (Thử Thách Boss)', 'Boss Rush');
    },
    floors: 8,
    enemyHpScale: 1.15,
    enemyDamageScale: 1.1,
    bossEvery: 1,
    modifiers: [],
    rewardMul: 1.8,
    get rules() {
      return tr(
        '8 Boss liên tiếp không có quái nhỏ, giữa mỗi tầng hồi 30% máu.',
        '8 consecutive Boss fights without regular rooms; heal 30% HP between bosses.'
      );
    },
    color: '#ff9f1c',
    bossOnly: true,
    healBetweenBosses: 0.3
  },
  {
    id: 'trial',
    get name() {
      return tr('Thử Thách (Trial Arena)', 'Trial Arena');
    },
    floors: 1,
    enemyHpScale: 1.2,
    enemyDamageScale: 1.15,
    bossEvery: 0,
    modifiers: [],
    rewardMul: 2.2,
    get rules() {
      return tr(
        '1 đấu trường duy nhất, 3 đợt quái tăng dần độ khó, cấm dùng bình máu, thưởng Gem lớn.',
        'Single arena, 3 escalating enemy waves, no HP potions, massive Gem reward.'
      );
    },
    color: '#c77dff',
    noHpPotions: true,
    trialWaves: 3
  },
  {
    id: 'origin',
    get name() {
      return tr('Origin (Cội Nguồn Cổ Đại)', 'The Origin');
    },
    floors: 12,
    enemyHpScale: 1.25,
    enemyDamageScale: 1.15,
    bossEvery: 4,
    modifiers: ['double_swarm', 'half_energy'],
    get unlockBy() {
      return tr('Đạt tầng 3 trở lên để mở Cổng Cổ Đại', 'Reach Floor 3+ to unlock Ancient Portal');
    },
    rewardMul: 1.9,
    get rules() {
      return tr(
        '12 tầng di tích mật độ quái cao (+35% quân số), giảm 40% tiêu hao năng lượng vũ khí & kỹ năng, Boss mỗi 4 tầng.',
        '12 high-density relic floors (+35% swarm), -40% energy cost, Boss every 4 floors.'
      );
    },
    color: '#00f5d4'
  },
  {
    id: 'season',
    get name() {
      return tr('Season (Đảo Mùa Giải)', 'Season Mode (Rosemary)');
    },
    floors: 10,
    enemyHpScale: 1.3,
    enemyDamageScale: 1.2,
    bossEvery: 5,
    modifiers: ['piercing_shots'],
    rewardMul: 1.9,
    get rules() {
      return tr(
        'Chế độ Mùa Giải 10 tầng: đạn người chơi +1 xuyên phá, tỉ lệ rương rơi Vũ Khí Thần Thoại cao hơn.',
        '10-floor Seasonal Expedition: +1 bullet pierce and boosted Mythic weapon drops.'
      );
    },
    color: '#ff8fa3'
  },
  {
    id: 'endless',
    get name() {
      return tr('Vô Tận (Matrix Endless)', 'Matrix Endless');
    },
    floors: 0,
    enemyHpScale: 1.0,
    enemyDamageScale: 1.0,
    bossEvery: 5,
    modifiers: [],
    rewardMul: 1.4,
    get rules() {
      return tr(
        'Hầm ngục vô tận không giới hạn tầng, mỗi 5 tầng tăng mạnh áp lực ma trận.',
        'Infinite dungeon floors; enemy pressure scales sharply every 5 floors.'
      );
    },
    color: '#4cc9f0'
  },
  {
    id: 'daily',
    get name() {
      return tr('Daily Challenge', 'Daily Challenge');
    },
    floors: 5,
    enemyHpScale: 1.2,
    enemyDamageScale: 1.2,
    bossEvery: 5,
    modifiers: ['daily_3'],
    rewardMul: 2.0,
    get rules() {
      return tr(
        'Seed cố định theo ngày, nhân vật chỉ định, 3 Biến thể ngẫu nhiên.',
        'Fixed daily seed, designated character, 3 random Modifiers.'
      );
    },
    color: '#ffd166'
  },
  {
    id: 'hardcore',
    get name() {
      return tr('Hardcore (1 Mạng)', 'Hardcore');
    },
    floors: 15,
    enemyHpScale: 1.35,
    enemyDamageScale: 1.4,
    bossEvery: 5,
    modifiers: ['glass_cannon'],
    rewardMul: 2.0,
    get rules() {
      return tr(
        '1 mạng duy nhất (vô hiệu hồi sinh Pet), sát thương +35%, thưởng Gem x2.',
        'Permadeath (pet revive disabled), +35% weapon DMG, 2x Gem rewards.'
      );
    },
    color: '#ff006e'
  },
  {
    id: 'multiplayer',
    get name() {
      return tr('Multiplayer Co-op (Placeholder)', 'Multiplayer Co-op (Placeholder)');
    },
    floors: 15,
    enemyHpScale: 1.5,
    enemyDamageScale: 1.2,
    bossEvery: 5,
    modifiers: [],
    rewardMul: 1.5,
    get rules() {
      return tr(
        'Phòng chờ Co-op LAN / Online 2–4 người chơi (Nhẫn Liên Kết Ring). Đang ở trạng thái Placeholder.',
        '2–4 Player LAN / Online Co-op Lobby (Co-op Rings). Currently a UI placeholder.'
      );
    },
    color: '#9d4edd',
    isPlaceholder: true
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
  const seed = (Math.abs(h >>> 0) % 899999) + 100000;
  const heroId = heroIds[seed % heroIds.length] ?? 'c00';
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
