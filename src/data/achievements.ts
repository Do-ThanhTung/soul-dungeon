export type AchievementMetric =
  | 'totalKills'
  | 'bestCombo'
  | 'victories'
  | 'bossKills'
  | 'bestScore'
  | 'bestFloor'
  | 'unlockedHeroes'
  | 'skillsUsed'
  | 'unlockedPets'
  | 'weaponsMerged'
  | 'codexWeapons'
  | 'gardenHarvests'
  | 'totalRuns'
  | 'bossRushBest'
  | 'trialClears';

export interface AchievementConfig {
  id: string;
  name: string;
  description: string;
  metric: AchievementMetric;
  target: number;
  rewardGems: number;
  color: string;
}

export const ACHIEVEMENTS: AchievementConfig[] = [
  {
    id: 'first_blood',
    name: 'Khởi Đầu Hầm Ngục',
    description: 'Tiêu diệt tổng cộng 10 quái vật.',
    metric: 'totalKills',
    target: 10,
    rewardGems: 100,
    color: '#80ed99'
  },
  {
    id: 'slayer_100',
    name: 'Đồ Tể Hầm Ngục',
    description: 'Tiêu diệt tổng cộng 100 quái vật.',
    metric: 'totalKills',
    target: 100,
    rewardGems: 400,
    color: '#ef476f'
  },
  {
    id: 'slayer_500',
    name: 'Huyền Thoại Diệt Quái',
    description: 'Tiêu diệt tổng cộng 500 quái vật.',
    metric: 'totalKills',
    target: 500,
    rewardGems: 1000,
    color: '#ff006e'
  },
  {
    id: 'floor_3',
    name: 'Chinh Phục Tầng 3',
    description: 'Tiến sâu tới tầng 3 trở lên.',
    metric: 'bestFloor',
    target: 3,
    rewardGems: 300,
    color: '#4cc9f0'
  },
  {
    id: 'floor_5',
    name: 'Vượt Chương Đầu Tiên',
    description: 'Đạt tới tầng 5 của hầm ngục.',
    metric: 'bestFloor',
    target: 5,
    rewardGems: 500,
    color: '#ffd166'
  },
  {
    id: 'hero_collector_5',
    name: 'Biệt Đội Anh Hùng',
    description: 'Mở khóa ít nhất 5 nhân vật.',
    metric: 'unlockedHeroes',
    target: 5,
    rewardGems: 600,
    color: '#c77dff'
  },
  {
    id: 'skill_master_20',
    name: 'Bậc Thầy Kỹ Năng',
    description: 'Kích hoạt kỹ năng nhân vật 20 lần.',
    metric: 'skillsUsed',
    target: 20,
    rewardGems: 300,
    color: '#90e0ef'
  },
  {
    id: 'combo_10',
    name: 'Liên Hoàn Sát',
    description: 'Đạt chuỗi Combo x10 trong một trận.',
    metric: 'bestCombo',
    target: 10,
    rewardGems: 250,
    color: '#ffd166'
  },
  {
    id: 'boss_hunter_3',
    name: 'Thợ Săn Boss',
    description: 'Hạ gục tổng cộng 3 con Boss.',
    metric: 'bossKills',
    target: 3,
    rewardGems: 450,
    color: '#c77dff'
  },
  {
    id: 'boss_hunter_10',
    name: 'Khắc Tinh Trùm Cuối',
    description: 'Hạ gục tổng cộng 10 con Boss.',
    metric: 'bossKills',
    target: 10,
    rewardGems: 1200,
    color: '#ff9f1c'
  },
  {
    id: 'score_10k',
    name: 'Thợ Săn Điểm Số',
    description: 'Đạt 10.000 điểm trong một lượt chơi.',
    metric: 'bestScore',
    target: 10000,
    rewardGems: 500,
    color: '#ff9f1c'
  },
  {
    id: 'pet_friend',
    name: 'Bạn Đồng Hành',
    description: 'Sở hữu ít nhất 2 thú cưng (Pet).',
    metric: 'unlockedPets',
    target: 2,
    rewardGems: 300,
    color: '#80ed99'
  },
  {
    id: 'weapon_forge',
    name: 'Thợ Rèn Lão Luyện',
    description: 'Nâng cấp ghép 2 vũ khí cùng loại thành công.',
    metric: 'weaponsMerged',
    target: 1,
    rewardGems: 350,
    color: '#f77f00'
  },
  {
    id: 'codex_10',
    name: 'Nhà Sưu Tầm Vũ Khí',
    description: 'Ghi nhận 10 loại vũ khí trong Codex.',
    metric: 'codexWeapons',
    target: 10,
    rewardGems: 400,
    color: '#4cc9f0'
  },
  {
    id: 'garden_thumb',
    name: 'Người Làm Vườn',
    description: 'Thu hoạch cây trồng trong Vườn Sảnh 1 lần.',
    metric: 'gardenHarvests',
    target: 1,
    rewardGems: 250,
    color: '#52b788'
  },
  {
    id: 'trial_champion',
    name: 'Vượt Qua Thử Thách',
    description: 'Chiến thắng chế độ Thử Thách (Trial).',
    metric: 'trialClears',
    target: 1,
    rewardGems: 700,
    color: '#c77dff'
  }
];
