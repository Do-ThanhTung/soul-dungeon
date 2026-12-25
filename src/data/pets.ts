import type { Skin } from './characters';

export type PetBehavior = 'follow' | 'assist' | 'pickup' | 'shield' | 'looter';

export interface Pet {
  id: string;
  name: string;
  price: number;
  unlockBy?: string;
  hp: number;
  damage: number;
  attackRate: number; // seconds per attack (0 = passive)
  behavior: PetBehavior;
  passive: string;
  passiveId:
    | 'gem_magnet'
    | 'speed_10'
    | 'auto_pickup'
    | 'fireball'
    | 'melee_15'
    | 'revive_once'
    | 'shield_10s'
    | 'gem_bonus_20';
  skins: Skin[];
}

export const PETS: Pet[] = [
  {
    id: 'cat',
    name: 'Mèo',
    price: 500,
    hp: 4,
    damage: 2,
    attackRate: 0.8,
    behavior: 'follow',
    passive: 'Nhặt gem rơi gần người chơi',
    passiveId: 'gem_magnet',
    skins: [
      { id: 'default', name: 'Mèo Mướp', price: 0, spriteKey: 'pet_cat', accentColor: '#f4a261' },
      { id: 'black', name: 'Mèo Mun Thần Bí', price: 400, spriteKey: 'pet_cat_black', accentColor: '#c77dff' }
    ]
  },
  {
    id: 'dog',
    name: 'Chó',
    price: 800,
    hp: 5,
    damage: 3,
    attackRate: 0.7,
    behavior: 'assist',
    passive: 'Tăng 10% tốc độ chạy',
    passiveId: 'speed_10',
    skins: [
      { id: 'default', name: 'Chó Shiba', price: 0, spriteKey: 'pet_dog', accentColor: '#e9c46a' },
      { id: 'husky', name: 'Husky Tuyết', price: 500, spriteKey: 'pet_dog_husky', accentColor: '#4cc9f0' }
    ]
  },
  {
    id: 'rabbit',
    name: 'Thỏ',
    price: 600,
    hp: 3,
    damage: 0,
    attackRate: 0,
    behavior: 'pickup',
    passive: 'Tự chạy đi nhặt coin và vật phẩm',
    passiveId: 'auto_pickup',
    skins: [
      { id: 'default', name: 'Thỏ Trắng', price: 0, spriteKey: 'pet_rabbit', accentColor: '#edf2f4' },
      { id: 'moon', name: 'Thỏ Ngọc Trăng', price: 450, spriteKey: 'pet_rabbit_moon', accentColor: '#ffd166' }
    ]
  },
  {
    id: 'baby_dragon',
    name: 'Rồng Con',
    price: 2000,
    hp: 6,
    damage: 5,
    attackRate: 0.9,
    behavior: 'assist',
    passive: 'Bắn cầu lửa nhỏ về phía quái',
    passiveId: 'fireball',
    skins: [
      { id: 'default', name: 'Rồng Đỏ', price: 0, spriteKey: 'pet_baby_dragon', accentColor: '#ef476f' },
      { id: 'frost', name: 'Rồng Băng Lam', price: 800, spriteKey: 'pet_baby_dragon_frost', accentColor: '#4cc9f0' }
    ]
  },
  {
    id: 'wolf_pup',
    name: 'Sói Con',
    price: 1500,
    hp: 5,
    damage: 4,
    attackRate: 0.6,
    behavior: 'assist',
    passive: 'Tăng 15% sát thương cận chiến',
    passiveId: 'melee_15',
    skins: [
      { id: 'default', name: 'Sói Xám', price: 0, spriteKey: 'pet_wolf_pup', accentColor: '#8d99ae' },
      { id: 'gold', name: 'Sói Hoàng Kim', price: 700, spriteKey: 'pet_wolf_pup_gold', accentColor: '#ffd166' }
    ]
  },
  {
    id: 'phoenix',
    name: 'Phượng Hoàng',
    price: 3000,
    hp: 4,
    damage: 3,
    attackRate: 1.0,
    behavior: 'assist',
    passive: 'Hồi sinh 1 máu khi chết (1 lần/tầng)',
    passiveId: 'revive_once',
    skins: [
      { id: 'default', name: 'Phượng Lửa', price: 0, spriteKey: 'pet_phoenix', accentColor: '#ff6d00' },
      { id: 'azure', name: 'Thanh Phượng', price: 1000, spriteKey: 'pet_phoenix_azure', accentColor: '#00f5d4' }
    ]
  },
  {
    id: 'robot_pet',
    name: 'Người Máy',
    price: 2500,
    hp: 6,
    damage: 2,
    attackRate: 0.5,
    behavior: 'shield',
    passive: 'Chắn 1 viên đạn địch mỗi 10s',
    passiveId: 'shield_10s',
    skins: [
      { id: 'default', name: 'Mini Bot', price: 0, spriteKey: 'pet_robot_pet', accentColor: '#4cc9f0' },
      { id: 'gold', name: 'Bot Vàng', price: 900, spriteKey: 'pet_robot_pet_gold', accentColor: '#ffd166' }
    ]
  },
  {
    id: 'imp',
    name: 'Quỷ Nhỏ',
    price: 3500,
    hp: 5,
    damage: 6,
    attackRate: 1.2,
    behavior: 'looter',
    passive: 'Nhặt gem tự động, +20% gem nhận được',
    passiveId: 'gem_bonus_20',
    skins: [
      { id: 'default', name: 'Tiểu Quỷ Đỏ', price: 0, spriteKey: 'pet_imp', accentColor: '#d90429' },
      { id: 'void', name: 'Tiểu Quỷ Hư Không', price: 1200, spriteKey: 'pet_imp_void', accentColor: '#9d4edd' }
    ]
  }
];

export function getPetById(id: string): Pet {
  return PETS.find((p) => p.id === id) ?? PETS[0];
}

export function getPetSkin(pet: Pet, skinId?: string): Skin {
  return pet.skins.find((s) => s.id === skinId) ?? pet.skins[0];
}
