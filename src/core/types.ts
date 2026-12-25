import type { Character } from '../data/characters';
import type { ExtendedBossConfig } from '../data/enemies';
import type { Skill } from '../data/skills';
import type { Weapon, WeaponRarity } from '../data/weapons';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type WeaponCategory = 'gun' | 'melee' | 'bow' | 'staff' | 'special';
export type Rarity = WeaponRarity;
export type EnemyBehavior =
  | 'chaser'
  | 'ranged'
  | 'charger'
  | 'summoner'
  | 'exploder'
  | 'radial'
  | 'sniper'
  | 'spread';

export type RoomKind =
  | 'start'
  | 'combat'
  | 'chest'
  | 'shop'
  | 'statue'
  | 'vending'
  | 'boss'
  | 'trial'
  | 'secret';

export type Direction = 'n' | 's' | 'e' | 'w';

export interface DoorMask {
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
}

export type SkillConfig = Skill;
export type CharacterConfig = Character;
export type WeaponConfig = Weapon;

export interface EnemyConfig {
  id: string;
  name: string;
  behavior: EnemyBehavior;
  flying?: boolean;
  maxHp: number;
  speed: number;
  chargeSpeed?: number;
  radius: number;
  contactDamage: number;
  attackDamage: number;
  attackCooldown: number;
  attackRange: number;
  preferredDistance: number;
  bulletSpeed: number;
  bulletColor: string;
  spriteKey: string;
  coinDrop: number;
  energyDrop: number;
  knockbackResist: number;
  minFloor?: number;
  summonEnemyId?: string;
  maxSummons?: number;
  explodeRadius?: number;
  radialCount?: number;
  spreadCount?: number;
}

export interface BossConfig {
  id: string;
  name: string;
  biome: string;
  biomeFloorTint: string;
  biomeWallTint: string;
  maxHp: number;
  speed: number;
  radius: number;
  contactDamage: number;
  bulletDamage: number;
  blastDamage: number;
  spriteKey: string;
  primaryColor: string;
  accentColor: string;
  gemReward: number;
  coinReward: number;
  patternSet?: ExtendedBossConfig['patternSet'];
  description?: string;
}

export interface BuffConfig {
  id: string;
  name: string;
  description: string;
  color: string;
  effect:
    | 'max_hp'
    | 'max_armor'
    | 'fire_rate'
    | 'damage'
    | 'speed'
    | 'max_energy'
    | 'energy_regen'
    | 'armor_regen'
    | 'vampiric'
    | 'potions';
  value: number;
}

export interface Scene {
  enter(): void;
  exit(): void;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void;
}
