import type { BuffConfig } from '../core/types';
import { ACHIEVEMENTS, type AchievementConfig, type AchievementMetric } from './achievements';
import buffsRaw from './buffs.json';
import {
  CHARACTERS,
  TOTAL_CHARACTER_COUNT,
  TOTAL_SKIN_COUNT,
  getCharacterById,
  getCharacterDisplayName,
  getHeroSkill,
  getHeroSkin,
  normalizeHeroId,
  withSelectedHeroSkill,
  type Character,
  type HeroRarity,
  type Skin
} from './characters';
import {
  BOSSES,
  ENEMIES,
  GARDEN_PLANTS,
  MECHS,
  MOUNTS,
  getBossForFloor,
  getEnemyById,
  getSpawnableEnemies,
  type ExtendedBossConfig,
  type GardenPlantConfig,
  type MechConfig,
  type MountConfig
} from './enemies';
import {
  GAME_MODES,
  MODIFIERS,
  getDailyChallengeSetup,
  getModeById,
  getModifierById,
  getTodayDateKey,
  type GameMode,
  type GameModeId,
  type ModifierConfig
} from './modes';
import {
  PETS,
  getPetById,
  getPetSkin,
  normalizePetId,
  type Pet,
  type PetBehavior
} from './pets';
import { SKILLS, getSkillById, type Skill, type SkillBehavior } from './skills';
import {
  DROPPABLE_WEAPONS,
  RARITY_ORDER,
  TOTAL_WEAPON_COUNT,
  WEAPONS,
  canMergeWeapons,
  getChestWeaponChoices,
  getRandomWeaponWeighted,
  getWeaponById,
  getWeaponDisplayName,
  getWeaponIntroText,
  getWeaponRarityColor,
  getWeaponRarityLabelVi,
  mergeWeapons,
  type Weapon,
  type WeaponClass,
  type WeaponRarity
} from './weapons';

export {
  ACHIEVEMENTS,
  BOSSES,
  CHARACTERS,
  DROPPABLE_WEAPONS,
  ENEMIES,
  GAME_MODES,
  GARDEN_PLANTS,
  MECHS,
  MODIFIERS,
  MOUNTS,
  PETS,
  RARITY_ORDER,
  SKILLS,
  TOTAL_CHARACTER_COUNT,
  TOTAL_SKIN_COUNT,
  TOTAL_WEAPON_COUNT,
  WEAPONS,
  canMergeWeapons,
  getBossForFloor,
  getCharacterById,
  getCharacterDisplayName,
  getChestWeaponChoices,
  getDailyChallengeSetup,
  getEnemyById,
  getHeroSkill,
  getHeroSkin,
  getModeById,
  getModifierById,
  getPetById,
  getPetSkin,
  getRandomWeaponWeighted,
  getSkillById,
  getSpawnableEnemies,
  getTodayDateKey,
  getWeaponById,
  getWeaponDisplayName,
  getWeaponIntroText,
  mergeWeapons,
  normalizeHeroId,
  normalizePetId,
  withSelectedHeroSkill
};

export type {
  AchievementConfig,
  AchievementMetric,
  Character,
  ExtendedBossConfig,
  GameMode,
  GameModeId,
  GardenPlantConfig,
  HeroRarity,
  MechConfig,
  ModifierConfig,
  MountConfig,
  Pet,
  PetBehavior,
  Skill,
  SkillBehavior,
  Skin,
  Weapon,
  WeaponClass,
  WeaponRarity
};

export const BUFFS: BuffConfig[] = buffsRaw as BuffConfig[];

export function getRandomBuffChoices(count = 3, excludeIds: string[] = []): BuffConfig[] {
  let pool = BUFFS.filter((b) => !excludeIds.includes(b.id));
  if (pool.length < count) {
    pool = [...BUFFS];
  }
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export function getRandomWeapon(
  rareBonus = 0,
  excludeIds: string[] = [],
  rng: () => number = Math.random,
  floor = 1
): Weapon {
  return getRandomWeaponWeighted(floor, rareBonus, excludeIds, rng);
}

export function getRarityColor(rarity: WeaponRarity): string {
  return getWeaponRarityColor(rarity);
}

export function getRarityLabelVi(rarity: WeaponRarity): string {
  return getWeaponRarityLabelVi(rarity);
}
