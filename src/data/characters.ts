import { getSkillById, type Skill } from './skills';

export interface Skin {
  id: string;
  name: string;
  price: number;
  unlockBy?: string;
  spriteKey: string;
  accentColor: string;
  paletteSwap?: Record<string, string>;
}

export type HeroRarity = 'common' | 'green' | 'blue' | 'purple' | 'orange' | 'red';

export interface Character {
  id: string;
  name: string;
  title: string;
  unlockedByDefault?: boolean;
  price: number;
  hp: number;
  armor: number;
  energy: number;
  crit: number;
  speed: number;
  skillId: string;
  skins: Skin[];
  portrait: string;
  description: string;
  rarity: HeroRarity;
  startingWeaponId: string;
  // Engine compatibility fields
  maxHp: number;
  maxArmor: number;
  armorRegenDelay: number;
  armorRegenRate: number;
  maxEnergy: number;
  radius: number;
  unlockCost: number;
  spriteKey: string;
  skill: Skill;
}

interface RawCharacterDef {
  id: string;
  name: string;
  title: string;
  unlockedByDefault?: boolean;
  price: number;
  hp: number;
  armor: number;
  energy: number;
  crit: number;
  speed: number;
  skillId: string;
  rarity: HeroRarity;
  startingWeaponId: string;
  description: string;
  skins: Array<{
    id: string;
    name: string;
    price: number;
    unlockBy?: string;
    accentColor: string;
  }>;
}

const RAW_CHARACTERS: RawCharacterDef[] = [
  {
    id: 'knight',
    name: 'Hiệp Sĩ',
    title: 'Chiến Binh Cân Bằng',
    unlockedByDefault: true,
    price: 0,
    hp: 6,
    armor: 4,
    energy: 180,
    crit: 5,
    speed: 96,
    skillId: 'dual_wield',
    rarity: 'common',
    startingWeaponId: 'old_pistol',
    description: 'Bậc thầy vũ khí với kỹ năng Song Súng nhân đôi luồng đạn.',
    skins: [
      { id: 'default', name: 'Hiệp Sĩ Hoàng Gia', price: 0, accentColor: '#457b9d' },
      { id: 'crimson', name: 'Kỵ Sĩ Huyết Long', price: 500, accentColor: '#e63946' }
    ]
  },
  {
    id: 'rogue',
    name: 'Sát Thủ Bóng Tối',
    title: 'Bậc Thầy Lộn Né',
    price: 800,
    hp: 5,
    armor: 3,
    energy: 170,
    crit: 15,
    speed: 112,
    skillId: 'dodge_roll',
    rarity: 'green',
    startingWeaponId: 'dagger',
    description: 'Cơ động cực cao, lộn né xuyên đạn và chí mạng liên hoàn.',
    skins: [
      { id: 'default', name: 'Bóng Đêm', price: 0, accentColor: '#2b2d42' },
      { id: 'neon', name: 'Đạo Tặc Cyber', price: 600, accentColor: '#00f5d4' }
    ]
  },
  {
    id: 'wizard',
    name: 'Pháp Sư',
    title: 'Nguyên Tố Sư',
    price: 1200,
    hp: 4,
    armor: 3,
    energy: 260,
    crit: 5,
    speed: 94,
    skillId: 'arcane_orbs',
    rarity: 'green',
    startingWeaponId: 'fire_tome',
    description: 'Năng lượng dồi dào, triệu hồi 3 cầu phép tự động bắn quái.',
    skins: [
      { id: 'default', name: 'Học Giả Tím', price: 0, accentColor: '#7209b7' },
      { id: 'frost', name: 'Pháp Sư Băng Giá', price: 700, accentColor: '#4cc9f0' }
    ]
  },
  {
    id: 'elf',
    name: 'Tiên Tộc',
    title: 'Cung Thủ Rừng Xanh',
    price: 1500,
    hp: 5,
    armor: 3,
    energy: 200,
    crit: 20,
    speed: 102,
    skillId: 'elf_focus',
    rarity: 'blue',
    startingWeaponId: 'wooden_bow',
    description: 'Chí mạng cao, Tập Trung làm chậm thời gian và nhân đôi tỉ lệ crit.',
    skins: [
      { id: 'default', name: 'Xạ Thủ Lá Xanh', price: 0, accentColor: '#52b788' },
      { id: 'autumn', name: 'Tiên Mùa Thu', price: 800, accentColor: '#f77f00' }
    ]
  },
  {
    id: 'alchemist',
    name: 'Luyện Đan Sư',
    title: 'Bậc Thầy Độc Dược',
    price: 2000,
    hp: 5,
    armor: 4,
    energy: 200,
    crit: 5,
    speed: 95,
    skillId: 'gas_grenade',
    rarity: 'blue',
    startingWeaponId: 'poison_pistol',
    description: 'Ném 3 bình độc nổ lan, kiểm soát khu vực cực mạnh.',
    skins: [
      { id: 'default', name: 'Dược Sư Xanh', price: 0, accentColor: '#8ac926' },
      { id: 'plague', name: 'Bác Sĩ Dịch Hạch', price: 900, accentColor: '#c77dff' }
    ]
  },
  {
    id: 'engineer',
    name: 'Kỹ Sư',
    title: 'Thợ Máy Hầm Ngục',
    price: 2500,
    hp: 6,
    armor: 5,
    energy: 200,
    crit: 5,
    speed: 94,
    skillId: 'twin_turret',
    rarity: 'blue',
    startingWeaponId: 'smg_rifle',
    description: 'Đặt 2 tháp súng tự động chiến đấu liên tục trong 20 giây.',
    skins: [
      { id: 'default', name: 'Kỹ Sư Hơi Nước', price: 0, accentColor: '#f77f00' },
      { id: 'cyber', name: 'Kỹ Sư Lượng Tử', price: 1000, accentColor: '#3a86ff' }
    ]
  },
  {
    id: 'assassin',
    name: 'Thích Khách',
    title: 'Lưỡi Dao Vô Ảnh',
    price: 3000,
    hp: 5,
    armor: 4,
    energy: 180,
    crit: 25,
    speed: 110,
    skillId: 'dark_blade',
    rarity: 'purple',
    startingWeaponId: 'shadow_sword',
    description: 'Tỉ lệ chí mạng cao nhất game, ẩn thân lao tới kết liễu x2 sát thương.',
    skins: [
      { id: 'default', name: 'Thích Khách Đỏ', price: 0, accentColor: '#d62828' },
      { id: 'phantom', name: 'Bóng Ma Bạch Y', price: 1100, accentColor: '#edf2f4' }
    ]
  },
  {
    id: 'priest',
    name: 'Tu Sĩ',
    title: 'Ánh Sáng Cứu Rỗi',
    price: 3500,
    hp: 5,
    armor: 4,
    energy: 240,
    crit: 5,
    speed: 95,
    skillId: 'pray_heal',
    rarity: 'purple',
    startingWeaponId: 'wooden_sword',
    description: 'Hồi phục trực tiếp 3 máu và thanh tẩy toàn bộ đạn độc xung quanh.',
    skins: [
      { id: 'default', name: 'Thánh Nữ', price: 0, accentColor: '#ffd166' },
      { id: 'moon', name: 'Tư Tế Nguyệt Quang', price: 1200, accentColor: '#90e0ef' }
    ]
  },
  {
    id: 'vampire',
    name: 'Ma Cà Rồng',
    title: 'Chúa Tể Huyết Tộc',
    price: 4000,
    hp: 6,
    armor: 4,
    energy: 200,
    crit: 10,
    speed: 98,
    skillId: 'bat_swarm',
    rarity: 'purple',
    startingWeaponId: 'dual_pistol',
    description: 'Triệu hồi đàn dơi tấn công và chuyển hóa sát thương thành máu.',
    skins: [
      { id: 'default', name: 'Bá Tước Đêm', price: 0, accentColor: '#9b2226' },
      { id: 'royal', name: 'Huyết Vương Hoàng Kim', price: 1300, accentColor: '#ffbe0b' }
    ]
  },
  {
    id: 'paladin',
    name: 'Thánh Kỵ Sĩ',
    title: 'Bức Tường Bất Khả Xâm Phạm',
    price: 4500,
    hp: 8,
    armor: 6,
    energy: 180,
    crit: 5,
    speed: 90,
    skillId: 'holy_shield',
    rarity: 'purple',
    startingWeaponId: 'war_hammer',
    description: 'Máu và giáp cao nhất, Khiên Thánh chặn tuyệt đối mọi làn đạn.',
    skins: [
      { id: 'default', name: 'Kỵ Sĩ Ánh Sáng', price: 0, accentColor: '#ffd166' },
      { id: 'silver', name: 'Thánh Giáp Bạch Ngân', price: 1400, accentColor: '#4cc9f0' }
    ]
  },
  {
    id: 'berserker',
    name: 'Cuồng Chiến',
    title: 'Chiến Thần Điên Loạn',
    price: 5000,
    hp: 7,
    armor: 3,
    energy: 160,
    crit: 10,
    speed: 104,
    skillId: 'blood_rage',
    rarity: 'orange',
    startingWeaponId: 'iron_spear',
    description: 'Hy sinh 1 máu để bộc phát sát thương x2 và bất tử trong 3 giây.',
    skins: [
      { id: 'default', name: 'Chiến Binh Nộ Hỏa', price: 0, accentColor: '#ef476f' },
      { id: 'inferno', name: 'Ma Thần Dung Nham', price: 1500, accentColor: '#ff6d00' }
    ]
  },
  {
    id: 'druid',
    name: 'Druid',
    title: 'Người Gác Rừng Cổ Đại',
    price: 5500,
    hp: 6,
    armor: 4,
    energy: 220,
    crit: 5,
    speed: 98,
    skillId: 'vine_snare',
    rarity: 'orange',
    startingWeaponId: 'ice_bow',
    description: 'Khống chế đám đông với Dây Leo trói cứng toàn bộ quái trong 3s.',
    skins: [
      { id: 'default', name: 'Mộc Sư Rừng Già', price: 0, accentColor: '#40916c' },
      { id: 'sakura', name: 'Druid Hoa Anh Đào', price: 1500, accentColor: '#ff8fa3' }
    ]
  },
  {
    id: 'necromancer',
    name: 'Tử Linh Sư',
    title: 'Chủ Nhân Cõi Chết',
    price: 6000,
    hp: 5,
    armor: 4,
    energy: 240,
    crit: 5,
    speed: 96,
    skillId: 'skeleton_army',
    rarity: 'orange',
    startingWeaponId: 'ice_tome',
    description: 'Triệu hồi 2 lính xương xạ thủ chiến đấu độc lập trong 15s.',
    skins: [
      { id: 'default', name: 'Pháp Sư Xương', price: 0, accentColor: '#9d4edd' },
      { id: 'lich', name: 'Vu Yêu Xanh Lục', price: 1600, accentColor: '#00f5d4' }
    ]
  },
  {
    id: 'taoist',
    name: 'Đạo Sĩ',
    title: 'Kiếm Tiên Ngự Không',
    price: 6500,
    hp: 6,
    armor: 4,
    energy: 220,
    crit: 10,
    speed: 102,
    skillId: 'sword_fly',
    rarity: 'orange',
    startingWeaponId: 'fire_sword',
    description: 'Triệu hồi kiếm khí hộ thể xoay quanh người, tự phản đạn địch.',
    skins: [
      { id: 'default', name: 'Thanh Vân Đạo Sĩ', price: 0, accentColor: '#4cc9f0' },
      { id: 'gold', name: 'Kim Tiên Thượng Cổ', price: 1800, accentColor: '#ffd166' }
    ]
  },
  {
    id: 'werewolf',
    name: 'Người Sói',
    title: 'Dã Thú Trăng Tròn',
    price: 7000,
    hp: 7,
    armor: 4,
    energy: 200,
    crit: 15,
    speed: 106,
    skillId: 'wolf_transform',
    rarity: 'red',
    startingWeaponId: 'dragon_spear',
    description: 'Hóa sói 8 giây càn quét cận chiến tốc độ cực nhanh.',
    skins: [
      { id: 'default', name: 'Sói Xám Hoang Dã', price: 0, accentColor: '#b08968' },
      { id: 'bloodmoon', name: 'Huyết Lang Trăng Đỏ', price: 2000, accentColor: '#d90429' }
    ]
  },
  {
    id: 'swordmaster',
    name: 'Kiếm Khách',
    title: 'Đệ Nhất Kiếm Thánh',
    price: 7500,
    hp: 6,
    armor: 5,
    energy: 200,
    crit: 20,
    speed: 108,
    skillId: 'v_slash_wave',
    rarity: 'red',
    startingWeaponId: 'soul_blade',
    description: 'Vung 3 luồng kiếm khí hình chữ V chém nát đạn và xuyên thấu kẻ thù.',
    skins: [
      { id: 'default', name: 'Kiếm Thánh Thanh Lam', price: 0, accentColor: '#ffbe0b' },
      { id: 'oni', name: 'Quỷ Kiếm Đỏ', price: 2200, accentColor: '#ff006e' }
    ]
  }
];

export const CHARACTERS: Character[] = RAW_CHARACTERS.map((raw) => {
  const skill = getSkillById(raw.skillId);
  const skins: Skin[] = raw.skins.map((s) => ({
    ...s,
    spriteKey: s.id === 'default' ? `char_${raw.id}` : `char_${raw.id}_${s.id}`
  }));
  return {
    id: raw.id,
    name: raw.name,
    title: raw.title,
    unlockedByDefault: raw.unlockedByDefault,
    price: raw.price,
    hp: raw.hp,
    armor: raw.armor,
    energy: raw.energy,
    crit: raw.crit,
    speed: raw.speed,
    skillId: raw.skillId,
    skins,
    portrait: `char_${raw.id}`,
    description: raw.description,
    rarity: raw.rarity,
    startingWeaponId: raw.startingWeaponId,
    maxHp: raw.hp,
    maxArmor: raw.armor,
    armorRegenDelay: 3.4,
    armorRegenRate: 1.0,
    maxEnergy: raw.energy,
    radius: 6,
    unlockCost: raw.price,
    spriteKey: `char_${raw.id}`,
    skill
  };
});

export function getCharacterById(id: string): Character {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function getHeroSkin(hero: Character, skinId?: string): Skin {
  return hero.skins.find((s) => s.id === skinId) ?? hero.skins[0];
}
