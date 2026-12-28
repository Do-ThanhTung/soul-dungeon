import { getLang, loc, tr, type LocalizedText } from '../core/i18n';
import type { Skin } from './characters';
import rawPetsPack from './pets.json';
import spriteIndexRaw from './spriteIndex.json';

export type PetBehavior = 'follow' | 'assist' | 'pickup' | 'shield' | 'looter';

export type PetPassiveId =
  | 'gem_magnet'
  | 'speed_10'
  | 'auto_pickup'
  | 'fireball'
  | 'melee_15'
  | 'revive_once'
  | 'shield_10s'
  | 'gem_bonus_20';

export interface Pet {
  id: string;
  key: string;
  nameI18n: LocalizedText;
  readonly name: string;
  price: number;
  unlockBy?: string;
  hp: number;
  damage: number;
  attackRate: number;
  behavior: PetBehavior;
  readonly passive: string;
  passiveId: PetPassiveId;
  atlasUrl: string;
  skins: Skin[];
}

interface RawPetEntry {
  key: string;
  name: LocalizedText;
}

const spriteIndex = spriteIndexRaw as {
  petAtlases: Array<{ id: string; atlas: string; framesCount: number }>;
};

// Prioritize high-quality mobile pet body atlases (fox, wolf skins, scarabs, snowman, vcmech, skeletons, vine)
const CURATED_PET_ATLASES: string[] = [
  'pet/snowfoxgolden.json',
  'pet_skin/wolf_1/skin_0.json',
  'pet_skin/wolf_2/skin_0.json',
  'pet/relic_scarab_fire.json',
  'pet/vcmech.json',
  'pet/snowman.json',
  'pet/relic_scarab_ice.json',
  'pet/relic_scarab_poison.json',
  'pet/snowfoxgolden_s1.json',
  'pet/snowman_s1.json',
  'pet/vcmech_s1.json',
  'pet/skeleton_03.json',
  'pet/skeleton_04.json',
  'pet/skeleton_05.json',
  'pet/necromancy.json',
  'pet/vine.json',
  ...spriteIndex.petAtlases
    .map((p) => p.atlas)
    .filter((a) => a.startsWith('pet_skin/wolf_1/') || a.startsWith('pet_skin/wolf_2/'))
];

const UNIQUE_PET_ATLASES = Array.from(
  new Set([...CURATED_PET_ATLASES, ...spriteIndex.petAtlases.map((p) => p.atlas)])
);

const PASSIVE_CYCLE: Array<{
  passiveId: PetPassiveId;
  behavior: PetBehavior;
  vi: string;
  en: string;
}> = [
  { passiveId: 'gem_magnet', behavior: 'follow', vi: 'Hút gem rơi gần nhân vật', en: 'Attracts nearby gems' },
  { passiveId: 'speed_10', behavior: 'assist', vi: 'Tăng +10% tốc độ di chuyển', en: '+10% movement speed' },
  { passiveId: 'auto_pickup', behavior: 'pickup', vi: 'Tự nhặt coin và năng lượng', en: 'Auto-collects coins & energy' },
  { passiveId: 'fireball', behavior: 'assist', vi: 'Bắn đạn nguyên tố tấn công quái', en: 'Fires elemental bolts at foes' },
  { passiveId: 'melee_15', behavior: 'assist', vi: 'Tăng +15% sát thương cận chiến', en: '+15% melee weapon damage' },
  { passiveId: 'revive_once', behavior: 'assist', vi: 'Hồi sinh 1 HP (1 lần/tầng)', en: 'Revives 1 HP once per floor' },
  { passiveId: 'shield_10s', behavior: 'shield', vi: 'Chắn 1 viên đạn địch mỗi 10s', en: 'Blocks 1 enemy bullet every 10s' },
  { passiveId: 'gem_bonus_20', behavior: 'looter', vi: 'Nhặt gem tự động, +20% gem', en: 'Loots gems, +20% gem bonus' }
];

const FALLBACK_SPRITE_KEYS = [
  'pet_cat',
  'pet_dog',
  'pet_rabbit',
  'pet_baby_dragon',
  'pet_wolf_pup',
  'pet_phoenix',
  'pet_robot_pet',
  'pet_imp'
];

const rawPets = (rawPetsPack as { pet_names: RawPetEntry[] }).pet_names;

export const PETS: Pet[] = rawPets.map((entry, idx) => {
  const id = entry.key.toLowerCase(); // "pet_name_0" .. "pet_name_58"
  const trait = PASSIVE_CYCLE[idx % PASSIVE_CYCLE.length];
  const primaryAtlas = UNIQUE_PET_ATLASES[idx % UNIQUE_PET_ATLASES.length] ?? 'pet/snowfoxgolden.json';
  const altAtlas = UNIQUE_PET_ATLASES[(idx + 7) % UNIQUE_PET_ATLASES.length] ?? primaryAtlas;
  const fallbackKey = FALLBACK_SPRITE_KEYS[idx % FALLBACK_SPRITE_KEYS.length];

  const hp = 5 + (idx % 6);
  const damage = 2 + (idx % 5);
  const attackRate = Number((0.6 + (idx % 5) * 0.12).toFixed(2));
  const price = idx === 0 ? 0 : 300 + (idx % 12) * 150;

  const skin0: Skin = {
    index: 0,
    id: 'default',
    nameI18n: entry.name,
    get name(): string {
      return loc(this.nameI18n, getLang(), entry.key);
    },
    price: 0,
    spriteKey: fallbackKey,
    atlasUrl: primaryAtlas,
    sheets: [],
    accentColor: '#f4a261'
  };

  const skin1: Skin = {
    index: 1,
    id: 'skin_1',
    nameI18n: {
      en: `${entry.name.en || entry.key} (Elite)`,
      zh: entry.name.zh || '',
      vi: `${entry.name.vi || entry.name.en || entry.key} (Tinh Anh)`
    },
    get name(): string {
      return loc(this.nameI18n, getLang(), `${entry.key} #2`);
    },
    price: 0,
    spriteKey: fallbackKey,
    atlasUrl: altAtlas,
    sheets: [],
    accentColor: '#4cc9f0'
  };

  return {
    id,
    key: entry.key,
    nameI18n: entry.name,
    get name(): string {
      return loc(this.nameI18n, getLang(), entry.key);
    },
    price,
    hp,
    damage,
    attackRate,
    behavior: trait.behavior,
    get passive(): string {
      return tr(trait.vi, trait.en);
    },
    passiveId: trait.passiveId,
    atlasUrl: primaryAtlas,
    skins: [skin0, skin1]
  };
});

const LEGACY_PET_ALIASES: Record<string, string> = {
  cat: 'pet_name_0',
  dog: 'pet_name_1',
  rabbit: 'pet_name_6',
  baby_dragon: 'pet_name_33',
  wolf_pup: 'pet_name_19',
  phoenix: 'pet_name_27',
  robot_pet: 'pet_name_4',
  imp: 'pet_name_13'
};

export function normalizePetId(id: string): string {
  if (PETS.some((p) => p.id === id)) return id;
  return LEGACY_PET_ALIASES[id] ?? PETS[0].id;
}

export function getPetById(id: string): Pet {
  const norm = normalizePetId(id);
  return PETS.find((p) => p.id === norm) ?? PETS[0];
}

export function getPetSkin(pet: Pet, skinId?: string): Skin {
  return pet.skins.find((s) => s.id === skinId) ?? pet.skins[0];
}
