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
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type EnemyBehavior =
  | 'chaser'
  | 'ranged'
  | 'charger'
  | 'summoner'
  | 'exploder'
  | 'radial'
  | 'sniper'
  | 'spread';

export type RoomKind = 'start' | 'combat' | 'chest' | 'shop' | 'statue' | 'vending' | 'boss';

export type Direction = 'n' | 's' | 'e' | 'w';

export interface DoorMask {
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
}

export interface SkillConfig {
  id: string;
  name: string;
  description: string;
  cooldown: number;
  energyCost: number;
  duration: number;
  bonusArmor?: number;
  dashSpeed?: number;
  fireRateMult?: number;
  damageMult?: number;
}

export interface CharacterConfig {
  id: string;
  name: string;
  title: string;
  unlockCost: number;
  maxHp: number;
  maxArmor: number;
  armorRegenDelay: number;
  armorRegenRate: number;
  maxEnergy: number;
  speed: number;
  radius: number;
  startingWeaponId: string;
  spriteKey: string;
  skill: SkillConfig;
}

export interface WeaponConfig {
  id: string;
  name: string;
  category: WeaponCategory;
  subtype: string;
  rarity: Rarity;
  damage: number;
  fireRate: number;
  energyCost: number;
  spread: number;
  bulletSpeed: number;
  projectileCount: number;
  knockback: number;
  recoilShake: number;
  bulletRadius: number;
  bulletColor: string;
  bulletLife: number;
  spriteKey: string;
  meleeRange?: number;
  meleeArc?: number;
  destroysEnemyBullets?: boolean;
  explosiveRadius?: number;
  pierce?: number;
  homing?: number;
  bounces?: number;
  freezeDuration?: number;
  chainLightning?: number;
  chainRange?: number;
}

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
