import charactersRaw from './characters.json';
import weaponsRaw from './weapons.json';
import enemiesRaw from './enemies.json';
import bossesRaw from './bosses.json';
import buffsRaw from './buffs.json';
import type {
  BossConfig,
  BuffConfig,
  CharacterConfig,
  EnemyConfig,
  Rarity,
  WeaponConfig
} from '../core/types';

export const CHARACTERS: CharacterConfig[] = charactersRaw as CharacterConfig[];
export const WEAPONS: WeaponConfig[] = weaponsRaw as WeaponConfig[];
export const ENEMIES: EnemyConfig[] = enemiesRaw as EnemyConfig[];
export const BOSSES: BossConfig[] = bossesRaw as BossConfig[];
export const BUFFS: BuffConfig[] = buffsRaw as BuffConfig[];

export function getCharacterById(id: string): CharacterConfig {
  const found = CHARACTERS.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Character not found in characters.json: ${id}`);
  }
  return found;
}

export function getWeaponById(id: string): WeaponConfig {
  const found = WEAPONS.find((w) => w.id === id);
  if (!found) {
    throw new Error(`Weapon not found in weapons.json: ${id}`);
  }
  return found;
}

export function getEnemyById(id: string): EnemyConfig {
  const found = ENEMIES.find((e) => e.id === id);
  if (!found) {
    throw new Error(`Enemy not found in enemies.json: ${id}`);
  }
  return found;
}

export function getBossForFloor(floor: number): BossConfig {
  return BOSSES[(Math.max(1, floor) - 1) % BOSSES.length];
}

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
  rng: () => number = Math.random
): WeaponConfig {
  const roll = rng();
  const legendaryChance = Math.min(0.24, 0.06 + rareBonus * 0.45);
  const epicChance = Math.min(0.55, legendaryChance + 0.16 + rareBonus * 0.55);
  const rareChance = Math.min(0.88, epicChance + 0.34);

  let targetRarity: Rarity = 'common';
  if (roll < legendaryChance) {
    targetRarity = 'legendary';
  } else if (roll < epicChance) {
    targetRarity = 'epic';
  } else if (roll < rareChance) {
    targetRarity = 'rare';
  }

  let pool = WEAPONS.filter(
    (w) => w.rarity === targetRarity && !excludeIds.includes(w.id)
  );
  if (pool.length === 0) {
    pool = WEAPONS.filter((w) => !excludeIds.includes(w.id));
  }
  if (pool.length === 0) {
    pool = WEAPONS;
  }
  return pool[Math.floor(rng() * pool.length)];
}

export function getSpawnableEnemies(floor: number): EnemyConfig[] {
  return ENEMIES.filter((e) => (e.minFloor ?? 1) <= floor);
}

export function getRarityColor(rarity: Rarity): string {
  switch (rarity) {
    case 'legendary':
      return '#ff9f1c';
    case 'epic':
      return '#c77dff';
    case 'rare':
      return '#4cc9f0';
    default:
      return '#f4f1de';
  }
}

export function getRarityLabelVi(rarity: Rarity): string {
  switch (rarity) {
    case 'legendary':
      return 'HUYỀN THOẠI';
    case 'epic':
      return 'SỬ THI';
    case 'rare':
      return 'HIẾM';
    default:
      return 'THƯỜNG';
  }
}
