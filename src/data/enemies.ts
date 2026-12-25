import enemiesJson from './enemies.json';
import type { BossConfig, EnemyConfig } from '../core/types';

export const ENEMIES: EnemyConfig[] = enemiesJson as EnemyConfig[];

export interface ExtendedBossConfig extends BossConfig {
  patternSet: 'goblin_king' | 'obsidian' | 'astral' | 'frost_wyrm' | 'void_reaper';
  description: string;
}

export const BOSSES: ExtendedBossConfig[] = [
  {
    id: 'goblin_king',
    name: 'Vua Yêu Tinh',
    biome: 'Di Tích Cổ Đại',
    biomeFloorTint: '#2b2738',
    biomeWallTint: '#403a54',
    maxHp: 240,
    speed: 44,
    radius: 13,
    contactDamage: 2,
    bulletDamage: 2,
    blastDamage: 3,
    spriteKey: 'boss_goblin_king',
    primaryColor: '#52b788',
    accentColor: '#ffd166',
    gemReward: 24,
    coinReward: 34,
    patternSet: 'goblin_king',
    description: 'Triệu hồi mưa tên, lao chém và ném bom lửa diện rộng.'
  },
  {
    id: 'obsidian_colossus',
    name: 'Người Khổng Lồ Hắc Diện',
    biome: 'Lò Dung Nham',
    biomeFloorTint: '#362226',
    biomeWallTint: '#593338',
    maxHp: 330,
    speed: 38,
    radius: 15,
    contactDamage: 3,
    bulletDamage: 2,
    blastDamage: 4,
    spriteKey: 'boss_obsidian_colossus',
    primaryColor: '#ff6d00',
    accentColor: '#ffbe0b',
    gemReward: 34,
    coinReward: 46,
    patternSet: 'obsidian',
    description: 'Dậm đất gây sóng dung nham và triệu hồi thiên thạch nổ.'
  },
  {
    id: 'frost_wyrm',
    name: 'Băng Long Cổ Đại',
    biome: 'Đỉnh Tuyết Vĩnh Cửu',
    biomeFloorTint: '#1f2e42',
    biomeWallTint: '#385170',
    maxHp: 390,
    speed: 48,
    radius: 14,
    contactDamage: 3,
    bulletDamage: 2,
    blastDamage: 3,
    spriteKey: 'boss_frost_wyrm',
    primaryColor: '#4cc9f0',
    accentColor: '#caf0f8',
    gemReward: 42,
    coinReward: 54,
    patternSet: 'frost_wyrm',
    description: 'Phun bão tinh thể băng xoáy ốc và gọi cột băng rơi.'
  },
  {
    id: 'astral_archon',
    name: 'Chúa Tể Tinh Không',
    biome: 'Thánh Điện Hư Không',
    biomeFloorTint: '#231942',
    biomeWallTint: '#3e2d6e',
    maxHp: 450,
    speed: 52,
    radius: 14,
    contactDamage: 3,
    bulletDamage: 3,
    blastDamage: 4,
    spriteKey: 'boss_astral_archon',
    primaryColor: '#c77dff',
    accentColor: '#00f5d4',
    gemReward: 52,
    coinReward: 64,
    patternSet: 'astral',
    description: 'Bắn chùm sao chữ thập và dịch chuyển ép góc.'
  },
  {
    id: 'void_reaper',
    name: 'Tử Thần Hư Không',
    biome: 'Vực Thẳm Tận Thế',
    biomeFloorTint: '#1d1128',
    biomeWallTint: '#3a1d4f',
    maxHp: 520,
    speed: 58,
    radius: 15,
    contactDamage: 4,
    bulletDamage: 3,
    blastDamage: 5,
    spriteKey: 'boss_void_reaper',
    primaryColor: '#ff006e',
    accentColor: '#c77dff',
    gemReward: 70,
    coinReward: 80,
    patternSet: 'void_reaper',
    description: 'Boss tối thượng 2-3 phase: lưỡi hái bóng tối, vòng đạn đôi và mưa hư không.'
  }
];

export interface MechConfig {
  id: string;
  name: string;
  price: number;
  hp: number;
  speed: number;
  weaponDamage: number;
  fireRate: number;
  bulletColor: string;
  explosiveRadius: number;
  spriteKey: string;
  description: string;
}

export const MECHS: MechConfig[] = [
  {
    id: 'iron_titan',
    name: 'Giáp Máy Titan',
    price: 1500,
    hp: 18,
    speed: 78,
    weaponDamage: 9,
    fireRate: 4.5,
    bulletColor: '#ff9f1c',
    explosiveRadius: 0,
    spriteKey: 'mech_titan',
    description: 'Giáp 18 HP riêng, súng máy hạng nặng không tốn năng lượng. Hết máu tự nổ!'
  },
  {
    id: 'plasma_walker',
    name: 'Chiến Cơ Plasma',
    price: 3000,
    hp: 24,
    speed: 86,
    weaponDamage: 14,
    fireRate: 2.2,
    bulletColor: '#00f5d4',
    explosiveRadius: 28,
    spriteKey: 'mech_plasma',
    description: 'Giáp 24 HP, đại bác Plasma nổ AoE cực mạnh. Hết máu phát nổ dọn quái!'
  }
];

export interface MountConfig {
  id: string;
  name: string;
  price: number;
  speedBonus: number;
  spriteKey: string;
  description: string;
}

export const MOUNTS: MountConfig[] = [
  {
    id: 'boar',
    name: 'Heo Rừng Chiến',
    price: 800,
    speedBonus: 0.28,
    spriteKey: 'mount_boar',
    description: 'Tăng +28% tốc độ di chuyển. Bị trúng đòn sẽ đỡ 1 hit và hất xuống thú.'
  },
  {
    id: 'horse',
    name: 'Chiến Mã Bạch Long',
    price: 1600,
    speedBonus: 0.42,
    spriteKey: 'mount_horse',
    description: 'Tăng +42% tốc độ phi nước đại. Đỡ 1 đòn chí mạng rồi hạ thú cưỡi.'
  }
];

export interface GardenPlantConfig {
  id: 'gem_tree' | 'hp_flower' | 'damage_herb';
  name: string;
  seedCost: number;
  growDays: number;
  color: string;
  buffLabel: string;
  effect: 'gems' | 'max_hp' | 'damage';
  value: number;
  description: string;
}

export const GARDEN_PLANTS: GardenPlantConfig[] = [
  {
    id: 'hp_flower',
    name: 'Hoa Sinh Mệnh',
    seedCost: 150,
    growDays: 1,
    color: '#ef476f',
    buffLabel: '+2 Máu tối đa cho 1 trận',
    effect: 'max_hp',
    value: 2,
    description: 'Lớn sau 1 ngày thực tế (hoặc tưới phân tốc hành), thu hoạch tặng +2 Max HP.'
  },
  {
    id: 'damage_herb',
    name: 'Thảo Dược Cuồng Chiến',
    seedCost: 200,
    growDays: 1,
    color: '#ff9f1c',
    buffLabel: '+3 Sát thương vũ khí cho 1 trận',
    effect: 'damage',
    value: 3,
    description: 'Thu hoạch nhận +3 Sát thương cho toàn bộ lượt chơi tiếp theo.'
  },
  {
    id: 'gem_tree',
    name: 'Cây Ngọc Bích',
    seedCost: 300,
    growDays: 1,
    color: '#c77dff',
    buffLabel: 'Thu hoạch +450 Gem ngay',
    effect: 'gems',
    value: 450,
    description: 'Nở rộ theo ngày thực tế, thu hoạch tặng ngay 450 Gem.'
  }
];

export function getEnemyById(id: string): EnemyConfig {
  return ENEMIES.find((e) => e.id === id) ?? ENEMIES[0];
}

export function getBossForFloor(floor: number): ExtendedBossConfig {
  return BOSSES[(Math.max(1, floor) - 1) % BOSSES.length];
}

export function getSpawnableEnemies(floor: number): EnemyConfig[] {
  return ENEMIES.filter((e) => (e.minFloor ?? 1) <= floor);
}
