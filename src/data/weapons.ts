export type WeaponClass =
  | 'melee'
  | 'pistol'
  | 'rifle'
  | 'shotgun'
  | 'laser'
  | 'railgun'
  | 'bow'
  | 'staff'
  | 'cannon'
  | 'throwable'
  | 'misc';

export type WeaponRarity = 'common' | 'green' | 'blue' | 'purple' | 'orange' | 'red';

export interface Weapon {
  id: string;
  name: string;
  weaponClass: WeaponClass;
  rarity: WeaponRarity;
  damage: number;
  energy: number;
  rate: number; // seconds per shot
  spread: number;
  bulletSpeed: number;
  critChance: number;
  knockback: number;
  pierce: number;
  range: number;
  price: number;
  tags: string[];

  // Derived & combat properties for engine
  category: 'gun' | 'melee' | 'bow' | 'staff' | 'special';
  subtype: string;
  fireRate: number; // shots per second (1 / rate)
  energyCost: number;
  projectileCount: number;
  recoilShake: number;
  bulletRadius: number;
  bulletColor: string;
  bulletLife: number;
  spriteKey: string;
  meleeRange?: number;
  meleeArc?: number;
  destroysEnemyBullets?: boolean;
  explosiveRadius?: number;
  homing?: number;
  bounces?: number;
  freezeDuration?: number;
  chainLightning?: number;
  chainRange?: number;
  poisonDps?: number;
  poisonDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  stunDuration?: number;
  slowAmount?: number;
  slowDuration?: number;
  lifesteal?: number;
  delayedFuse?: number;
  isLaserBeam?: boolean;
  leavesVoidTrail?: boolean;
  elementCycle?: boolean;
  dualDirectionSlash?: boolean;
  parallelShots?: number;
  description: string;
}

export const RARITY_ORDER: WeaponRarity[] = ['common', 'green', 'blue', 'purple', 'orange', 'red'];

interface RawWeapon {
  id: string;
  name: string;
  weaponClass: WeaponClass;
  rarity: WeaponRarity;
  damage: number;
  energy: number;
  rate: number;
  spread: number;
  bulletSpeed: number;
  critChance: number;
  knockback: number;
  pierce: number;
  range: number;
  price: number;
  tags: string[];
  description: string;
  projectileCount?: number;
  bulletColor: string;
  bulletRadius?: number;
  meleeRange?: number;
  meleeArc?: number;
  explosiveRadius?: number;
  freezeDuration?: number;
  chainLightning?: number;
  poisonDps?: number;
  burnDps?: number;
  stunDuration?: number;
  slowAmount?: number;
  lifesteal?: number;
  delayedFuse?: number;
  isLaserBeam?: boolean;
  leavesVoidTrail?: boolean;
  elementCycle?: boolean;
  dualDirectionSlash?: boolean;
  parallelShots?: number;
  homing?: number;
  bounces?: number;
}

const RAW_WEAPONS: RawWeapon[] = [
  // === COMMON (6) ===
  {
    id: 'wooden_sword',
    name: 'Kiếm Gỗ',
    weaponClass: 'melee',
    rarity: 'common',
    damage: 6,
    energy: 0,
    rate: 0.35,
    spread: 0,
    bulletSpeed: 0,
    critChance: 10,
    knockback: 80,
    pierce: 0,
    range: 28,
    price: 10,
    tags: ['melee', 'starter'],
    description: 'Chém 90° cận chiến, cắt đạn địch.',
    bulletColor: '#d4a373',
    meleeRange: 28,
    meleeArc: 95
  },
  {
    id: 'old_pistol',
    name: 'Súng Lục Cũ',
    weaponClass: 'pistol',
    rarity: 'common',
    damage: 3,
    energy: 1,
    rate: 0.30,
    spread: 3,
    bulletSpeed: 260,
    critChance: 8,
    knockback: 45,
    pierce: 0,
    range: 260,
    price: 10,
    tags: ['pistol', 'starter'],
    description: '1 viên đạn chính xác, tiêu tốn ít năng lượng.',
    bulletColor: '#ffd166'
  },
  {
    id: 'hunting_shotgun',
    name: 'Súng Săn',
    weaponClass: 'shotgun',
    rarity: 'common',
    damage: 3,
    energy: 1,
    rate: 0.60,
    spread: 25,
    bulletSpeed: 220,
    critChance: 6,
    knockback: 70,
    pierce: 0,
    range: 170,
    price: 14,
    tags: ['shotgun', 'spread'],
    description: 'Bắn 4 viên tản 25° ở cự ly gần.',
    projectileCount: 4,
    bulletColor: '#f4a261'
  },
  {
    id: 'wooden_bow',
    name: 'Cung Gỗ',
    weaponClass: 'bow',
    rarity: 'common',
    damage: 5,
    energy: 1,
    rate: 0.45,
    spread: 2,
    bulletSpeed: 290,
    critChance: 15,
    knockback: 60,
    pierce: 1,
    range: 290,
    price: 14,
    tags: ['bow', 'pierce'],
    description: 'Mũi tên xuyên 1 quái, chí mạng tốt.',
    bulletColor: '#e9c46a'
  },
  {
    id: 'iron_spear',
    name: 'Giáo Sắt',
    weaponClass: 'melee',
    rarity: 'common',
    damage: 9,
    energy: 0,
    rate: 0.50,
    spread: 0,
    bulletSpeed: 0,
    critChance: 12,
    knockback: 95,
    pierce: 0,
    range: 40,
    price: 16,
    tags: ['melee', 'reach'],
    description: 'Đâm tầm xa 1.5 ô, giữ khoảng cách an toàn.',
    bulletColor: '#ced4da',
    meleeRange: 40,
    meleeArc: 68
  },
  {
    id: 'smg_rifle',
    name: 'Súng Liên Thanh',
    weaponClass: 'rifle',
    rarity: 'common',
    damage: 2,
    energy: 1,
    rate: 0.12,
    spread: 9,
    bulletSpeed: 265,
    critChance: 5,
    knockback: 28,
    pierce: 0,
    range: 240,
    price: 16,
    tags: ['rifle', 'rapid'],
    description: 'Nhịp bắn siêu nhanh, độ giật nhẹ.',
    bulletColor: '#ffe066'
  },

  // === GREEN (6) ===
  {
    id: 'dagger',
    name: 'Dao Găm',
    weaponClass: 'melee',
    rarity: 'green',
    damage: 8,
    energy: 0,
    rate: 0.22,
    spread: 0,
    bulletSpeed: 0,
    critChance: 28,
    knockback: 45,
    pierce: 0,
    range: 24,
    price: 20,
    tags: ['melee', 'fast', 'crit'],
    description: 'Chém cực nhanh, tỉ lệ chí mạng rất cao.',
    bulletColor: '#80ed99',
    meleeRange: 24,
    meleeArc: 110
  },
  {
    id: 'dual_pistol',
    name: 'Súng Đôi',
    weaponClass: 'pistol',
    rarity: 'green',
    damage: 3,
    energy: 2,
    rate: 0.20,
    spread: 4,
    bulletSpeed: 270,
    critChance: 10,
    knockback: 40,
    pierce: 0,
    range: 250,
    price: 22,
    tags: ['pistol', 'dual'],
    description: 'Bắn 2 viên đạn song song liên tiếp.',
    parallelShots: 2,
    bulletColor: '#ffd166'
  },
  {
    id: 'ancient_crossbow',
    name: 'Nỏ Cổ',
    weaponClass: 'bow',
    rarity: 'green',
    damage: 7,
    energy: 1,
    rate: 0.40,
    spread: 1,
    bulletSpeed: 320,
    critChance: 18,
    knockback: 70,
    pierce: 2,
    range: 310,
    price: 22,
    tags: ['bow', 'pierce'],
    description: 'Tên thép xuyên thủng 2 kẻ địch.',
    bulletColor: '#a7c957'
  },
  {
    id: 'shock_rifle',
    name: 'Súng Điện',
    weaponClass: 'rifle',
    rarity: 'green',
    damage: 4,
    energy: 2,
    rate: 0.25,
    spread: 5,
    bulletSpeed: 280,
    critChance: 12,
    knockback: 40,
    pierce: 0,
    range: 250,
    price: 24,
    tags: ['rifle', 'electric', 'stun'],
    description: 'Đạn tích điện gây choáng 0.3s.',
    stunDuration: 0.3,
    bulletColor: '#00f5d4'
  },
  {
    id: 'war_hammer',
    name: 'Búa Chiến',
    weaponClass: 'melee',
    rarity: 'green',
    damage: 14,
    energy: 1,
    rate: 0.70,
    spread: 0,
    bulletSpeed: 0,
    critChance: 14,
    knockback: 185,
    pierce: 0,
    range: 34,
    price: 24,
    tags: ['melee', 'heavy', 'knockback'],
    description: 'Đập cực mạnh, đẩy văng quái cực xa.',
    bulletColor: '#adb5bd',
    meleeRange: 34,
    meleeArc: 145
  },
  {
    id: 'double_barrel',
    name: 'Súng Ngắn 2 Nòng',
    weaponClass: 'shotgun',
    rarity: 'green',
    damage: 4,
    energy: 2,
    rate: 0.55,
    spread: 40,
    bulletSpeed: 225,
    critChance: 10,
    knockback: 85,
    pierce: 0,
    range: 165,
    price: 24,
    tags: ['shotgun', 'spread'],
    description: 'Bắn 3 viên nặng với góc tản rộng 40°.',
    projectileCount: 3,
    bulletColor: '#ff9f1c'
  },

  // === BLUE (6) ===
  {
    id: 'poison_pistol',
    name: 'Súng Độc',
    weaponClass: 'pistol',
    rarity: 'blue',
    damage: 2,
    energy: 1,
    rate: 0.25,
    spread: 4,
    bulletSpeed: 250,
    critChance: 8,
    knockback: 35,
    pierce: 0,
    range: 250,
    price: 28,
    tags: ['pistol', 'poison'],
    description: 'Gây độc 3 sát thương/giây trong 3 giây.',
    poisonDps: 3,
    bulletColor: '#8ac926'
  },
  {
    id: 'ice_bow',
    name: 'Cung Băng',
    weaponClass: 'bow',
    rarity: 'blue',
    damage: 8,
    energy: 1,
    rate: 0.50,
    spread: 1,
    bulletSpeed: 300,
    critChance: 20,
    knockback: 65,
    pierce: 1,
    range: 300,
    price: 30,
    tags: ['bow', 'ice', 'slow'],
    description: 'Mũi tên băng làm chậm quái 40%.',
    slowAmount: 0.4,
    freezeDuration: 0.8,
    bulletColor: '#4cc9f0'
  },
  {
    id: 'laser_beam',
    name: 'Laze Laser',
    weaponClass: 'laser',
    rarity: 'blue',
    damage: 5,
    energy: 2,
    rate: 0.15,
    spread: 0,
    bulletSpeed: 540,
    critChance: 10,
    knockback: 15,
    pierce: 3,
    range: 280,
    price: 32,
    tags: ['laser', 'beam', 'pierce'],
    description: 'Tia laze liên tục xuyên mục tiêu, ngừng khi hết NL.',
    isLaserBeam: true,
    bulletColor: '#00bbf9'
  },
  {
    id: 'fire_sword',
    name: 'Kiếm Lửa',
    weaponClass: 'melee',
    rarity: 'blue',
    damage: 12,
    energy: 0,
    rate: 0.40,
    spread: 0,
    bulletSpeed: 0,
    critChance: 15,
    knockback: 90,
    pierce: 0,
    range: 32,
    price: 30,
    tags: ['melee', 'fire'],
    description: 'Lưỡi kiếm rực lửa thiêu đốt 2 dmg/s.',
    burnDps: 2,
    bulletColor: '#ff6d00',
    meleeRange: 32,
    meleeArc: 125
  },
  {
    id: 'breach_cannon',
    name: 'Súng Phá',
    weaponClass: 'cannon',
    rarity: 'blue',
    damage: 5,
    energy: 3,
    rate: 0.80,
    spread: 3,
    bulletSpeed: 195,
    critChance: 8,
    knockback: 135,
    pierce: 0,
    range: 240,
    price: 32,
    tags: ['cannon', 'explosive'],
    description: 'Đạn pháo nổ AoE bán kính 2 ô.',
    explosiveRadius: 34,
    bulletRadius: 4,
    bulletColor: '#ff7b00'
  },
  {
    id: 'multi_crossbow',
    name: 'Nỏ Đa Mũi',
    weaponClass: 'bow',
    rarity: 'blue',
    damage: 4,
    energy: 2,
    rate: 0.65,
    spread: 24,
    bulletSpeed: 295,
    critChance: 16,
    knockback: 55,
    pierce: 1,
    range: 270,
    price: 30,
    tags: ['bow', 'spread'],
    description: 'Bắn tán 3 mũi tên cùng lúc.',
    projectileCount: 3,
    bulletColor: '#48cae4'
  },

  // === PURPLE (8) ===
  {
    id: 'rail_sniper',
    name: 'Súng Bắn Tỉa',
    weaponClass: 'railgun',
    rarity: 'purple',
    damage: 12,
    energy: 3,
    rate: 0.80,
    spread: 0,
    bulletSpeed: 480,
    critChance: 35,
    knockback: 110,
    pierce: 99,
    range: 380,
    price: 42,
    tags: ['railgun', 'pierce', 'crit'],
    description: 'Đạn điện từ xuyên toàn bộ hàng quái.',
    bulletRadius: 3.2,
    bulletColor: '#c77dff'
  },
  {
    id: 'twin_rifle',
    name: 'Súng Trường Nòng Kép',
    weaponClass: 'rifle',
    rarity: 'purple',
    damage: 4,
    energy: 2,
    rate: 0.18,
    spread: 5,
    bulletSpeed: 295,
    critChance: 14,
    knockback: 38,
    pierce: 0,
    range: 270,
    price: 40,
    tags: ['rifle', 'dual', 'rapid'],
    description: 'Bắn 2 viên đạn cực nhanh mỗi phát.',
    parallelShots: 2,
    bulletColor: '#b5179e'
  },
  {
    id: 'shadow_sword',
    name: 'Kiếm Bóng Tối',
    weaponClass: 'melee',
    rarity: 'purple',
    damage: 15,
    energy: 1,
    rate: 0.35,
    spread: 0,
    bulletSpeed: 0,
    critChance: 22,
    knockback: 85,
    pierce: 0,
    range: 33,
    price: 44,
    tags: ['melee', 'lifesteal'],
    description: 'Chém bóng tối hút máu 20% khi hạ địch.',
    lifesteal: 0.2,
    bulletColor: '#9d4edd',
    meleeRange: 33,
    meleeArc: 130
  },
  {
    id: 'fire_tome',
    name: 'Sách Phép Lửa',
    weaponClass: 'staff',
    rarity: 'purple',
    damage: 6,
    energy: 2,
    rate: 0.40,
    spread: 6,
    bulletSpeed: 215,
    critChance: 12,
    knockback: 75,
    pierce: 0,
    range: 250,
    price: 40,
    tags: ['staff', 'fire', 'explosive'],
    description: 'Phóng cầu lửa nổ AoE và thiêu đốt.',
    explosiveRadius: 28,
    burnDps: 2,
    bulletRadius: 3.8,
    bulletColor: '#ff595e'
  },
  {
    id: 'ice_tome',
    name: 'Sách Phép Băng',
    weaponClass: 'staff',
    rarity: 'purple',
    damage: 5,
    energy: 2,
    rate: 0.35,
    spread: 5,
    bulletSpeed: 225,
    critChance: 12,
    knockback: 50,
    pierce: 1,
    range: 250,
    price: 40,
    tags: ['staff', 'ice', 'freeze'],
    description: 'Bắn tinh thể đóng băng mục tiêu 1s.',
    freezeDuration: 1.0,
    homing: 3,
    bulletRadius: 3.4,
    bulletColor: '#90e0ef'
  },
  {
    id: 'remote_bomb',
    name: 'Bomb Điều Khiển',
    weaponClass: 'throwable',
    rarity: 'purple',
    damage: 10,
    energy: 2,
    rate: 0.90,
    spread: 4,
    bulletSpeed: 135,
    critChance: 10,
    knockback: 140,
    pierce: 0,
    range: 180,
    price: 38,
    tags: ['throwable', 'explosive', 'delayed'],
    description: 'Ném bom nổ chậm gây sát thương AoE diện rộng.',
    explosiveRadius: 42,
    delayedFuse: 0.75,
    bounces: 1,
    bulletRadius: 4.5,
    bulletColor: '#ff4d6d'
  },
  {
    id: 'tesla_gun',
    name: 'Khẩu Sét',
    weaponClass: 'laser',
    rarity: 'purple',
    damage: 8,
    energy: 3,
    rate: 0.30,
    spread: 2,
    bulletSpeed: 380,
    critChance: 15,
    knockback: 35,
    pierce: 0,
    range: 270,
    price: 44,
    tags: ['laser', 'electric', 'chain'],
    description: 'Phóng tia sét nhảy lan 2 mục tiêu kế cận.',
    chainLightning: 2,
    stunDuration: 0.25,
    bulletColor: '#00f5d4'
  },
  {
    id: 'dragon_spear',
    name: 'Thương Rồng',
    weaponClass: 'melee',
    rarity: 'purple',
    damage: 16,
    energy: 1,
    rate: 0.45,
    spread: 0,
    bulletSpeed: 220,
    critChance: 18,
    knockback: 145,
    pierce: 1,
    range: 42,
    price: 45,
    tags: ['melee', 'wave', 'knockback'],
    description: 'Chém đôi tầm xa kết hợp phóng kình khí đẩy lùi.',
    bulletColor: '#ff9f1c',
    meleeRange: 42,
    meleeArc: 115
  },

  // === ORANGE (6) ===
  {
    id: 'plasma_rifle',
    name: 'Súng Plasma',
    weaponClass: 'rifle',
    rarity: 'orange',
    damage: 7,
    energy: 2,
    rate: 0.22,
    spread: 3,
    bulletSpeed: 330,
    critChance: 28,
    knockback: 55,
    pierce: 1,
    range: 310,
    price: 58,
    tags: ['rifle', 'pierce', 'crit'],
    description: 'Đạn plasma xuyên 1 quái, tỉ lệ chí mạng cao.',
    bulletRadius: 3.3,
    bulletColor: '#ffbe0b'
  },
  {
    id: 'greatsword',
    name: 'Đại Kiếm',
    weaponClass: 'melee',
    rarity: 'orange',
    damage: 20,
    energy: 2,
    rate: 0.65,
    spread: 0,
    bulletSpeed: 0,
    critChance: 22,
    knockback: 170,
    pierce: 0,
    range: 42,
    price: 60,
    tags: ['melee', 'wide', 'heavy'],
    description: 'Chém cực rộng 180° quét sạch cả đạn lẫn quái.',
    bulletColor: '#ffd166',
    meleeRange: 42,
    meleeArc: 180
  },
  {
    id: 'rocket_launcher',
    name: 'Súng Hỏa Tiễn',
    weaponClass: 'cannon',
    rarity: 'orange',
    damage: 8,
    energy: 4,
    rate: 1.10,
    spread: 2,
    bulletSpeed: 185,
    critChance: 12,
    knockback: 180,
    pierce: 0,
    range: 300,
    price: 62,
    tags: ['cannon', 'explosive'],
    description: 'Tên lửa nổ cực lớn bán kính 3 ô.',
    explosiveRadius: 50,
    bulletRadius: 4.5,
    bulletColor: '#ff6d00'
  },
  {
    id: 'infinity_laser',
    name: 'Súng Laze Vô Cực',
    weaponClass: 'laser',
    rarity: 'orange',
    damage: 9,
    energy: 3,
    rate: 0.10,
    spread: 0,
    bulletSpeed: 600,
    critChance: 18,
    knockback: 25,
    pierce: 99,
    range: 340,
    price: 68,
    tags: ['laser', 'beam', 'pierce'],
    description: 'Tia laze siêu dày xuyên toàn bộ kẻ địch.',
    isLaserBeam: true,
    bulletRadius: 4,
    bulletColor: '#ff006e'
  },
  {
    id: 'star_bow',
    name: 'Cung Tinh Tú',
    weaponClass: 'bow',
    rarity: 'orange',
    damage: 10,
    energy: 2,
    rate: 0.35,
    spread: 32,
    bulletSpeed: 330,
    critChance: 25,
    knockback: 65,
    pierce: 2,
    range: 320,
    price: 64,
    tags: ['bow', 'spread', 'homing'],
    description: 'Mưa 5 mũi tên ánh sao truy đuổi nhẹ.',
    projectileCount: 5,
    homing: 2.8,
    bulletColor: '#ffd166'
  },
  {
    id: 'thunder_hammer',
    name: 'Búa Sấm',
    weaponClass: 'melee',
    rarity: 'orange',
    damage: 18,
    energy: 2,
    rate: 0.60,
    spread: 0,
    bulletSpeed: 0,
    critChance: 20,
    knockback: 165,
    pierce: 0,
    range: 38,
    price: 64,
    tags: ['melee', 'electric', 'aoe'],
    description: 'Đập búa phát nổ sấm sét lan quanh người.',
    chainLightning: 3,
    stunDuration: 0.45,
    bulletColor: '#4cc9f0',
    meleeRange: 38,
    meleeArc: 160
  },

  // === RED / MYTHIC (5) ===
  {
    id: 'soul_blade',
    name: 'Kiếm Soul',
    weaponClass: 'melee',
    rarity: 'red',
    damage: 25,
    energy: 2,
    rate: 0.40,
    spread: 0,
    bulletSpeed: 290,
    critChance: 28,
    knockback: 130,
    pierce: 4,
    range: 310,
    price: 85,
    tags: ['melee', 'wave', 'mythic'],
    description: 'Chém cực mạnh đồng thời phóng sóng kiếm xuyên xa.',
    bulletRadius: 4.6,
    bulletColor: '#ff4d6d',
    meleeRange: 40,
    meleeArc: 155
  },
  {
    id: 'annihilator_cannon',
    name: 'Súng Hủy Diệt',
    weaponClass: 'cannon',
    rarity: 'red',
    damage: 12,
    energy: 5,
    rate: 1.20,
    spread: 2,
    bulletSpeed: 175,
    critChance: 20,
    knockback: 210,
    pierce: 0,
    range: 320,
    price: 90,
    tags: ['cannon', 'explosive', 'mythic'],
    description: 'Đại bác hủy diệt nổ cực lớn, rung chuyển cả phòng.',
    explosiveRadius: 64,
    bulletRadius: 5.5,
    bulletColor: '#ff006e'
  },
  {
    id: 'void_railgun',
    name: 'Súng Hư Không',
    weaponClass: 'railgun',
    rarity: 'red',
    damage: 20,
    energy: 4,
    rate: 0.70,
    spread: 0,
    bulletSpeed: 520,
    critChance: 32,
    knockback: 120,
    pierce: 99,
    range: 380,
    price: 92,
    tags: ['railgun', 'pierce', 'void', 'mythic'],
    description: 'Tia hư không xuyên tất cả và để lại vệt sát thương.',
    leavesVoidTrail: true,
    bulletRadius: 4.2,
    bulletColor: '#c77dff'
  },
  {
    id: 'elemental_staff',
    name: 'Quyền Trượng Nguyên Tố',
    weaponClass: 'staff',
    rarity: 'red',
    damage: 9,
    energy: 3,
    rate: 0.30,
    spread: 14,
    bulletSpeed: 245,
    critChance: 18,
    knockback: 65,
    pierce: 1,
    range: 280,
    price: 88,
    tags: ['staff', 'fire', 'ice', 'electric', 'mythic'],
    description: 'Bắn luân phiên 3 nguyên tố Lửa / Băng / Sét.',
    projectileCount: 3,
    elementCycle: true,
    homing: 3.5,
    bulletRadius: 3.8,
    bulletColor: '#00f5d4'
  },
  {
    id: 'infinity_blades',
    name: 'Song Đao Vô Hạn',
    weaponClass: 'melee',
    rarity: 'red',
    damage: 18,
    energy: 1,
    rate: 0.20,
    spread: 0,
    bulletSpeed: 0,
    critChance: 30,
    knockback: 75,
    pierce: 0,
    range: 34,
    price: 90,
    tags: ['melee', 'fast', 'dual', 'mythic'],
    description: 'Chém 2 hướng trước-sau liên tục với tốc độ cực khủng.',
    dualDirectionSlash: true,
    bulletColor: '#ff4d6d',
    meleeRange: 34,
    meleeArc: 135
  }
];

function mapClassToCategory(cls: WeaponClass): Weapon['category'] {
  if (cls === 'melee') return 'melee';
  if (cls === 'bow') return 'bow';
  if (cls === 'staff') return 'staff';
  if (cls === 'laser' || cls === 'railgun' || cls === 'throwable' || cls === 'misc') return 'special';
  return 'gun';
}

function mapSpriteKey(cls: WeaponClass, rarity: WeaponRarity): string {
  const high = rarity === 'orange' || rarity === 'red';
  const mid = rarity === 'blue' || rarity === 'purple';
  switch (cls) {
    case 'melee':
      return high ? 'weapon_sword_epic' : mid ? 'weapon_sword_rare' : 'weapon_sword';
    case 'pistol':
      return mid || high ? 'weapon_pistol_rare' : 'weapon_pistol';
    case 'shotgun':
      return mid || high ? 'weapon_shotgun_epic' : 'weapon_shotgun';
    case 'rifle':
      return high ? 'weapon_rifle_epic' : mid ? 'weapon_rifle_rare' : 'weapon_rifle';
    case 'cannon':
      return high || rarity === 'purple' ? 'weapon_rocket_epic' : 'weapon_rocket';
    case 'bow':
      return high ? 'weapon_bow_epic' : mid ? 'weapon_bow_rare' : 'weapon_bow';
    case 'staff':
      return high ? 'weapon_staff_epic' : mid ? 'weapon_staff_rare' : 'weapon_staff';
    case 'laser':
    case 'railgun':
    case 'throwable':
    default:
      return high || rarity === 'purple' ? 'weapon_special_epic' : 'weapon_special';
  }
}

export const WEAPONS: Weapon[] = RAW_WEAPONS.map((w) => ({
  id: w.id,
  name: w.name,
  weaponClass: w.weaponClass,
  rarity: w.rarity,
  damage: w.damage,
  energy: w.energy,
  rate: w.rate,
  spread: w.spread,
  bulletSpeed: w.bulletSpeed,
  critChance: w.critChance,
  knockback: w.knockback,
  pierce: w.pierce,
  range: w.range,
  price: w.price,
  tags: w.tags,
  description: w.description,
  category: mapClassToCategory(w.weaponClass),
  subtype: w.weaponClass,
  fireRate: Number((1 / Math.max(0.05, w.rate)).toFixed(2)),
  energyCost: w.energy,
  projectileCount: w.projectileCount ?? 1,
  recoilShake:
    w.weaponClass === 'cannon'
      ? 4.2
      : w.weaponClass === 'railgun'
        ? 3.2
        : w.weaponClass === 'shotgun'
          ? 2.2
          : w.weaponClass === 'melee'
            ? 0.9
            : 0.7,
  bulletRadius: w.bulletRadius ?? (w.weaponClass === 'laser' ? 2.6 : 2.8),
  bulletColor: w.bulletColor,
  bulletLife:
    w.delayedFuse ??
    (w.bulletSpeed > 0 ? Math.max(0.35, w.range / w.bulletSpeed) : Math.min(0.2, w.rate * 0.6)),
  spriteKey: mapSpriteKey(w.weaponClass, w.rarity),
  meleeRange: w.meleeRange,
  meleeArc: w.meleeArc,
  destroysEnemyBullets: w.weaponClass === 'melee',
  explosiveRadius: w.explosiveRadius,
  homing: w.homing,
  bounces: w.bounces,
  freezeDuration: w.freezeDuration,
  chainLightning: w.chainLightning,
  chainRange: w.chainLightning ? 78 : undefined,
  poisonDps: w.poisonDps,
  poisonDuration: w.poisonDps ? 3.0 : undefined,
  burnDps: w.burnDps,
  burnDuration: w.burnDps ? 3.0 : undefined,
  stunDuration: w.stunDuration,
  slowAmount: w.slowAmount,
  slowDuration: w.slowAmount ? 2.5 : undefined,
  lifesteal: w.lifesteal,
  delayedFuse: w.delayedFuse,
  isLaserBeam: w.isLaserBeam,
  leavesVoidTrail: w.leavesVoidTrail,
  elementCycle: w.elementCycle,
  dualDirectionSlash: w.dualDirectionSlash,
  parallelShots: w.parallelShots
}));

export function getWeaponById(id: string): Weapon {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export function getWeaponRarityColor(rarity: WeaponRarity): string {
  switch (rarity) {
    case 'red':
      return '#ff4d6d';
    case 'orange':
      return '#ff9f1c';
    case 'purple':
      return '#c77dff';
    case 'blue':
      return '#4cc9f0';
    case 'green':
      return '#80ed99';
    default:
      return '#f4f1de';
  }
}

export function getWeaponRarityLabelVi(rarity: WeaponRarity): string {
  switch (rarity) {
    case 'red':
      return 'THẦN THOẠI';
    case 'orange':
      return 'HUYỀN THOẠI';
    case 'purple':
      return 'SỬ THI';
    case 'blue':
      return 'HIẾM';
    case 'green':
      return 'KHÁ';
    default:
      return 'THƯỜNG';
  }
}

export function getRandomWeaponWeighted(
  floor = 1,
  rareBonus = 0,
  excludeIds: string[] = [],
  rng: () => number = Math.random
): Weapon {
  const f = Math.max(1, floor);
  const weights: Record<WeaponRarity, number> = {
    common: Math.max(6, 42 - f * 4 - rareBonus * 40),
    green: Math.max(10, 32 - f * 1.8 - rareBonus * 20),
    blue: 22 + f * 1.6,
    purple: 10 + f * 2.4 + rareBonus * 30,
    orange: 4 + f * 1.8 + rareBonus * 26,
    red: 1 + f * 1.1 + rareBonus * 18
  };

  const total = RARITY_ORDER.reduce((sum, r) => sum + weights[r], 0);
  let roll = rng() * total;
  let pickedRarity: WeaponRarity = 'common';
  for (const r of RARITY_ORDER) {
    roll -= weights[r];
    if (roll <= 0) {
      pickedRarity = r;
      break;
    }
  }

  let pool = WEAPONS.filter((w) => w.rarity === pickedRarity && !excludeIds.includes(w.id));
  if (pool.length === 0) {
    pool = WEAPONS.filter((w) => w.rarity === pickedRarity);
  }
  if (pool.length === 0) {
    pool = WEAPONS;
  }
  return pool[Math.floor(rng() * pool.length)];
}

export function getChestWeaponChoices(
  count = 3,
  floor = 1,
  rareBonus = 0,
  excludeIds: string[] = [],
  rng: () => number = Math.random
): Weapon[] {
  const result: Weapon[] = [];
  const used = new Set(excludeIds);
  for (let i = 0; i < count; i++) {
    const w = getRandomWeaponWeighted(floor, rareBonus, Array.from(used), rng);
    used.add(w.id);
    result.push(w);
  }
  return result;
}

/**
 * Checks whether 2 weapons share the same class and rarity and can merge 100% into a higher rarity weapon.
 */
export function canMergeWeapons(a?: Weapon, b?: Weapon): boolean {
  if (!a || !b) return false;
  if (a.weaponClass !== b.weaponClass || a.rarity !== b.rarity) return false;
  const idx = RARITY_ORDER.indexOf(a.rarity);
  return idx >= 0 && idx < RARITY_ORDER.length - 1;
}

export function mergeWeapons(a: Weapon, b: Weapon, rng: () => number = Math.random): Weapon | null {
  if (!canMergeWeapons(a, b)) return null;
  const nextIdx = RARITY_ORDER.indexOf(a.rarity) + 1;
  // Find same class at next rarity or higher; fallback to any weapon at next rarity
  for (let r = nextIdx; r < RARITY_ORDER.length; r++) {
    const sameClass = WEAPONS.filter(
      (w) => w.weaponClass === a.weaponClass && w.rarity === RARITY_ORDER[r]
    );
    if (sameClass.length > 0) {
      return sameClass[Math.floor(rng() * sameClass.length)];
    }
  }
  const nextRarity = RARITY_ORDER[nextIdx];
  const anyNext = WEAPONS.filter((w) => w.rarity === nextRarity);
  if (anyNext.length > 0) {
    return anyNext[Math.floor(rng() * anyNext.length)];
  }
  return null;
}
