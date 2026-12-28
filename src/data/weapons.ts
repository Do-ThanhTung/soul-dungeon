import { getLang, loc, tr, type GameLang, type LocalizedText } from '../core/i18n';
import spriteIndexRaw from './spriteIndex.json';
import rawWeaponsPack from './weapons.json';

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

export interface WeaponSpriteRef {
  atlas: string;
  frame: string;
  w: number;
  h: number;
}

export interface Weapon {
  id: string;
  nameI18n: LocalizedText;
  introI18n: LocalizedText | null;
  rawConfig: string[];
  readonly name: string;
  readonly description: string;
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
  isDroppable: boolean;

  // Real Soul Knight 8.9.0 sprite atlas reference + legacy fallback spriteKey
  atlasUrl: string;
  atlasFrame: string;
  hasExactSprite: boolean;
  mergeTargets?: string[];

  // Derived & combat properties for engine
  category: 'gun' | 'melee' | 'bow' | 'staff' | 'special';
  subtype: string;
  fireRate: number;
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
}

export const RARITY_ORDER: WeaponRarity[] = ['common', 'green', 'blue', 'purple', 'orange', 'red'];

interface RawPackWeapon {
  id: string;
  name: LocalizedText;
  intro: LocalizedText | null;
  config: string[];
}

const spriteIndex = spriteIndexRaw as {
  weaponSprites: Record<string, WeaponSpriteRef>;
};

const EXACT_WEAPON_SPRITES = spriteIndex.weaponSprites;
const ALL_REAL_SPRITE_LIST: Array<[string, WeaponSpriteRef]> = Object.entries(EXACT_WEAPON_SPRITES);

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mapFallbackProceduralKey(cls: WeaponClass, rarity: WeaponRarity): string {
  const high = rarity === 'orange' || rarity === 'red' || rarity === 'purple';
  switch (cls) {
    case 'melee':
      return rarity === 'red' ? 'wpn_soul_blade' : high ? 'wpn_fire_sword' : 'wpn_sword';
    case 'pistol':
      return high ? 'wpn_dual_pistol' : 'wpn_pistol';
    case 'rifle':
      return high ? 'wpn_plasma' : 'wpn_smg';
    case 'shotgun':
      return 'wpn_shotgun';
    case 'laser':
    case 'railgun':
      return 'wpn_laser';
    case 'bow':
      return high ? 'wpn_star_bow' : 'wpn_bow';
    case 'staff':
      return high ? 'wpn_elem_staff' : 'wpn_staff_fire';
    case 'cannon':
      return 'wpn_rocket';
    case 'throwable':
      return 'wpn_bomb';
    default:
      return 'wpn_void_gun';
  }
}

function classifyWeapon(raw: RawPackWeapon): {
  weaponClass: WeaponClass;
  category: Weapon['category'];
  talents: Set<string>;
  materials: string[];
  mergeTargets: string[];
} {
  const id = raw.id.toLowerCase();
  const en = (raw.name?.en ?? '').toLowerCase();
  const vi = (raw.name?.vi ?? '').toLowerCase();
  const c12 = raw.config?.[12] ?? '[]';
  const c9 = raw.config?.[9] ?? '[]';
  const c10 = raw.config?.[10] ?? '[]';

  const talents = new Set<string>();
  try {
    const arr = JSON.parse(c12) as Array<{ talentName?: string }>;
    for (const t of arr) {
      if (t.talentName) talents.add(t.talentName);
    }
  } catch {
    // Ignore malformed talent json
  }

  const materials: string[] = [];
  try {
    const arr = JSON.parse(c9) as Array<{ item?: string }>;
    for (const m of arr) {
      if (m.item) materials.push(m.item);
    }
  } catch {
    // Ignore
  }

  const mergeTargets: string[] = [];
  try {
    const arr = JSON.parse(c10) as Array<{ targetWeapon?: { weapon?: string } }>;
    for (const rec of arr) {
      if (rec?.targetWeapon?.weapon) mergeTargets.push(rec.targetWeapon.weapon);
    }
  } catch {
    // Ignore
  }

  if (id.startsWith('ring_') || id.startsWith('transform_')) {
    return { weaponClass: 'misc', category: 'special', talents, materials, mergeTargets };
  }

  let weaponClass: WeaponClass = 'rifle';

  if (
    talents.has('MasterSwordRange') ||
    talents.has('MasterSwordRebound') ||
    /\b(sword|blade|katana|spear|lance|halberd|axe|hammer|mace|club|dagger|knife|scythe|claws?|fist|gloves?|punch|shovel|rapier|saber|bat|racket|stick|fork|broom|meat|fish|scissors|chainsaw|shield)\b/.test(
      en
    ) ||
    /(kiếm|đao|giáo|thương|rìu|búa|dao|gậy|trượng cận|găng|quyền|xẻng|vợt|cào|khiên)/.test(vi)
  ) {
    weaponClass = 'melee';
  } else if (
    talents.has('MasterStaff') ||
    talents.has('ElementalStaff') ||
    /\b(staff|wand|scepter|tome|book|orb|scroll|codex|grimoire)\b/.test(en) ||
    /(trượng|sách|quyền trượng|pháp điển|cầu phép)/.test(vi)
  ) {
    weaponClass = 'staff';
  } else if (
    /\b(railgun)\b/.test(en) ||
    /(pháo từ|railgun)/.test(vi)
  ) {
    weaponClass = 'railgun';
  } else if (
    talents.has('MasterLaser') ||
    /\b(laser|beam|therapy|phaser|prism|ray)\b/.test(en) ||
    /(laser|laze|tia)/.test(vi)
  ) {
    weaponClass = 'laser';
  } else if (
    /\b(bow|crossbow|ballista|slingshot)\b/.test(en) ||
    /(cung|nỏ)/.test(vi) ||
    (talents.has('MasterHold') && !talents.has('MasterShotgun'))
  ) {
    weaponClass = 'bow';
  } else if (
    /\b(rocket|missile|bazooka|cannon|launcher|mortar|howitzer|bomber)\b/.test(en) ||
    /(pháo|tên lửa|hỏa tiễn|cối)/.test(vi)
  ) {
    weaponClass = 'cannon';
  } else if (
    /\b(grenade|bomb|molotov|javelin|shuriken|kunai|spike|throwing|cards?|potion|flask|pill|banana)\b/.test(
      en
    ) ||
    /(bom|lựu đạn|phi tiêu|bình|thuốc)/.test(vi)
  ) {
    weaponClass = 'throwable';
  } else if (
    talents.has('MasterShotgun') ||
    /\b(shotgun|blunderbuss|scatter)\b/.test(en) ||
    /(shotgun|hoa cải|súng săn)/.test(vi)
  ) {
    weaponClass = 'shotgun';
  } else if (
    /\b(pistol|revolver|handgun|deagle|magnum|uzi)\b/.test(en) ||
    /(súng ngắn|súng lục)/.test(vi)
  ) {
    weaponClass = 'pistol';
  } else if (
    talents.has('MasterContinuous') ||
    talents.has('MasterAccurate') ||
    /\b(rifle|smg|ak|m4|m14|sniper|gatling|machine|gun|blaster)\b/.test(en)
  ) {
    weaponClass = 'rifle';
  }

  const category: Weapon['category'] =
    weaponClass === 'melee'
      ? 'melee'
      : weaponClass === 'bow'
        ? 'bow'
        : weaponClass === 'staff'
          ? 'staff'
          : weaponClass === 'cannon' || weaponClass === 'throwable'
            ? 'special'
            : 'gun';

  return { weaponClass, category, talents, materials, mergeTargets };
}

function determineRarity(raw: RawPackWeapon, materials: string[], h: number): WeaponRarity {
  const id = raw.id.toLowerCase();
  const blueprintVal = parseInt(raw.config?.[5] || '0', 10) || 0;

  if (
    id.startsWith('weapon_mythic') ||
    id.includes('boss') ||
    materials.some((m) => m.includes('magic_red')) ||
    blueprintVal >= 800
  ) {
    return 'red';
  }
  if (
    materials.some((m) => m.includes('magic_orange') || m.includes('magic_yellow')) ||
    blueprintVal >= 400
  ) {
    return 'orange';
  }
  if (materials.some((m) => m.includes('magic_purple')) || blueprintVal >= 200) {
    return 'purple';
  }
  if (
    materials.some((m) => m.includes('magic_blue') || m.includes('magic_cyan')) ||
    blueprintVal >= 100
  ) {
    return 'blue';
  }
  if (id === 'weapon_000' || /^weapon_init_[a-z]+$/.test(id)) {
    return 'common';
  }
  if (materials.some((m) => m.includes('magic_green')) || materials.length >= 3) {
    return 'green';
  }

  // Distribute remaining classic weapons authentically across Soul Knight tiers
  const roll = h % 100;
  if (roll < 22) return 'common';
  if (roll < 46) return 'green';
  if (roll < 70) return 'blue';
  if (roll < 86) return 'purple';
  if (roll < 95) return 'orange';
  return 'red';
}

// Group real weapon sprites by classified WeaponClass so fallback sprites always match category (sword -> real sword, bow -> real bow, etc.)
const CLASS_SPRITE_POOLS: Record<WeaponClass, WeaponSpriteRef[]> = {
  melee: [],
  pistol: [],
  rifle: [],
  shotgun: [],
  laser: [],
  railgun: [],
  bow: [],
  staff: [],
  cannon: [],
  throwable: [],
  misc: []
};

const rawWeaponsList = (rawWeaponsPack as { weapons: RawPackWeapon[] }).weapons;
const rawById = new Map<string, RawPackWeapon>(rawWeaponsList.map((w) => [w.id, w]));

for (const [wid, ref] of ALL_REAL_SPRITE_LIST) {
  const rw = rawById.get(wid);
  if (rw) {
    const { weaponClass } = classifyWeapon(rw);
    CLASS_SPRITE_POOLS[weaponClass].push(ref);
  }
  CLASS_SPRITE_POOLS.misc.push(ref);
}

function resolveRealWeaponSprite(raw: RawPackWeapon, cls: WeaponClass, h: number): {
  ref: WeaponSpriteRef;
  exact: boolean;
} {
  // 1. Exact ID match
  if (EXACT_WEAPON_SPRITES[raw.id]) {
    return { ref: EXACT_WEAPON_SPRITES[raw.id], exact: true };
  }
  // 2. Upgraded / skin init weapon variant (strip trailing x / xxN)
  const baseId = raw.id.replace(/xx?\d*$/i, '');
  if (baseId !== raw.id && EXACT_WEAPON_SPRITES[baseId]) {
    return { ref: EXACT_WEAPON_SPRITES[baseId], exact: true };
  }
  // 3. Same-class real Soul Knight sprite from the extracted 8.9.0 pack (no ugly placeholder boxes!)
  const pool =
    CLASS_SPRITE_POOLS[cls].length > 0 ? CLASS_SPRITE_POOLS[cls] : CLASS_SPRITE_POOLS.misc;
  const picked = pool[h % pool.length];
  return { ref: picked, exact: false };
}

function checkIsDroppable(raw: RawPackWeapon): boolean {
  const id = raw.id.toLowerCase();
  // Explicitly skip non-regular weapon IDs per Requirement 5
  if (
    id.startsWith('transform_') ||
    id.startsWith('mount_') ||
    id.startsWith('ring_') ||
    id.startsWith('weapon_pet') ||
    id.startsWith('weapon_skill') ||
    id.startsWith('weapon_mount') ||
    id === 'weapon_room' ||
    id === 'weapon_wall' ||
    id === 'weapon_road' ||
    id.startsWith('weapon_box') ||
    id === 'weapon_trap'
  ) {
    return false;
  }
  const hasName = Boolean(raw.name?.vi?.trim() || raw.name?.en?.trim() || raw.name?.zh?.trim());
  return hasName;
}

const RARITY_MULT: Record<WeaponRarity, number> = {
  common: 1.0,
  green: 1.22,
  blue: 1.48,
  purple: 1.78,
  orange: 2.15,
  red: 2.55
};

const RARITY_PRICE: Record<WeaponRarity, number> = {
  common: 14,
  green: 24,
  blue: 36,
  purple: 52,
  orange: 74,
  red: 98
};

function buildWeaponFromPack(raw: RawPackWeapon): Weapon {
  const h = hashId(raw.id);
  const { weaponClass, category, talents, materials, mergeTargets } = classifyWeapon(raw);
  const rarity = determineRarity(raw, materials, h);
  const mult = RARITY_MULT[rarity];
  const { ref: spriteRef, exact: hasExactSprite } = resolveRealWeaponSprite(raw, weaponClass, h);

  const enLow = (raw.name?.en ?? '').toLowerCase();
  const viLow = (raw.name?.vi ?? '').toLowerCase();

  // Elemental traits detected from real name & crafting crystals
  const isIce =
    /\b(ice|frost|snow|glacier|polar|freeze|cold)\b/.test(enLow) ||
    /(băng|tuyết|hàn)/.test(viLow) ||
    materials.some((m) => m.includes('magic_blue'));
  const isFire =
    /\b(fire|flame|blaze|inferno|lava|dragon|phoenix|molotov|lighter)\b/.test(enLow) ||
    /(lửa|hỏa|viêm|dung nham)/.test(viLow) ||
    materials.some((m) => m.includes('magic_red'));
  const isPoison =
    /\b(poison|venom|toxic|viper|gas|acid|plague|alchemist)\b/.test(enLow) ||
    /(độc|mãng xà|axit)/.test(viLow) ||
    materials.some((m) => m.includes('magic_green'));
  const isElectric =
    /\b(thunder|lightning|electric|shock|tesla|volt|storm|plasma)\b/.test(enLow) ||
    /(sét|điện|lôi|chớp)/.test(viLow);

  let damage = Math.max(2, Math.round((3 + (h % 4)) * mult));
  let energy = 1;
  let rate = 0.26;
  let spread = 4;
  let bulletSpeed = 275;
  let critChance = 8 + (h % 12);
  let knockback = 48;
  let pierce = talents.has('MasterLaser') ? 3 : 0;
  let range = 260;
  let projectileCount = 1;
  let meleeRange: number | undefined;
  let meleeArc: number | undefined;
  let explosiveRadius: number | undefined;
  let isLaserBeam: boolean | undefined;
  let bounces: number | undefined = talents.has('MasterReflection') && rarity !== 'common' ? 1 : undefined;
  let homing: number | undefined;
  let parallelShots: number | undefined;

  switch (weaponClass) {
    case 'melee':
      damage = Math.round((6 + (h % 6)) * mult);
      energy = rarity === 'orange' || rarity === 'red' ? 1 : 0;
      rate = Number((0.24 + (h % 5) * 0.06).toFixed(2));
      spread = 0;
      bulletSpeed = rarity === 'orange' || rarity === 'red' ? 255 : 0;
      critChance = 14 + (h % 18);
      knockback = 95 + (h % 50);
      meleeRange = 28 + (h % 16);
      meleeArc = 95 + (h % 55);
      range = bulletSpeed > 0 ? 210 : meleeRange;
      break;
    case 'pistol':
      damage = Math.round((3 + (h % 3)) * mult);
      energy = 1;
      rate = Number((0.22 + (h % 4) * 0.04).toFixed(2));
      spread = 3;
      bulletSpeed = 275;
      if (/\b(dual|twin|double)\b/.test(enLow) || /(đôi|song)/.test(viLow)) {
        parallelShots = 2;
        energy = 2;
      }
      break;
    case 'rifle':
      damage = Math.max(2, Math.round((2.4 + (h % 3)) * mult));
      energy = rarity === 'purple' || rarity === 'orange' || rarity === 'red' ? 2 : 1;
      rate = Number((0.11 + (h % 4) * 0.03).toFixed(2));
      spread = talents.has('MasterAccurate') ? 3 : 7;
      bulletSpeed = 290;
      range = 270;
      break;
    case 'shotgun':
      damage = Math.max(2, Math.round((2.5 + (h % 2)) * mult));
      energy = 2 + (rarity === 'orange' || rarity === 'red' ? 1 : 0);
      rate = Number((0.52 + (h % 3) * 0.07).toFixed(2));
      spread = 24 + (h % 16);
      projectileCount = 4 + (h % 3);
      bulletSpeed = 235;
      knockback = 72;
      range = 185;
      break;
    case 'laser':
    case 'railgun':
      damage = Math.round((weaponClass === 'railgun' ? 10 : 5.5) * mult);
      energy = weaponClass === 'railgun' ? 4 : 2;
      rate = weaponClass === 'railgun' ? 0.68 : 0.34;
      spread = 0;
      bulletSpeed = weaponClass === 'railgun' ? 340 : 410;
      pierce = weaponClass === 'railgun' ? 5 : 99;
      isLaserBeam = weaponClass === 'laser';
      explosiveRadius = weaponClass === 'railgun' ? 28 : undefined;
      range = 330;
      break;
    case 'bow':
      damage = Math.round((7 + (h % 4)) * mult);
      energy = 2;
      rate = Number((0.42 + (h % 3) * 0.06).toFixed(2));
      spread = 1.5;
      bulletSpeed = 330;
      critChance = 22 + (h % 20);
      pierce = 1 + (rarity === 'orange' || rarity === 'red' ? 1 : 0);
      range = 320;
      break;
    case 'staff':
      damage = Math.round((4.5 + (h % 4)) * mult);
      energy = 2 + (rarity === 'red' ? 1 : 0);
      rate = 0.42;
      spread = 12;
      projectileCount = 1 + (h % 3);
      bulletSpeed = 235;
      homing = 4.2;
      range = 270;
      break;
    case 'cannon':
      damage = Math.round((11 + (h % 5)) * mult);
      energy = 4;
      rate = 0.78;
      spread = 3;
      bulletSpeed = 235;
      explosiveRadius = 38 + (h % 14);
      knockback = 130;
      range = 290;
      break;
    case 'throwable':
      damage = Math.round((5.5 + (h % 4)) * mult);
      energy = 1;
      rate = 0.34;
      spread = 8;
      bulletSpeed = 250;
      projectileCount = 1 + (h % 2);
      explosiveRadius = /bomb|grenade|molotov|bom|lựu/.test(enLow + ' ' + viLow) ? 32 : undefined;
      range = 230;
      break;
    default:
      damage = Math.round(5 * mult);
      energy = 2;
      rate = 0.35;
      break;
  }

  const bulletColor = isIce
    ? '#4cc9f0'
    : isPoison
      ? '#8ac926'
      : isElectric
        ? '#00f5d4'
        : isFire
          ? '#ff595e'
          : rarity === 'red'
            ? '#ff4d6d'
            : rarity === 'orange'
              ? '#ff9f1c'
              : rarity === 'purple'
                ? '#c77dff'
                : '#ffd166';

  const tags: string[] = [weaponClass];
  if (isIce) tags.push('ice');
  if (isFire) tags.push('fire');
  if (isPoison) tags.push('poison');
  if (isElectric) tags.push('electric');
  if (mergeTargets.length > 0) tags.push('fusion');

  const price = RARITY_PRICE[rarity] + (h % 12);
  const isDroppable = checkIsDroppable(raw);
  const nameI18n: LocalizedText = {
    en: raw.name?.en || raw.id,
    zh: raw.name?.zh || '',
    vi: raw.name?.vi || raw.name?.en || raw.id
  };

  return {
    id: raw.id,
    nameI18n,
    introI18n: raw.intro,
    rawConfig: raw.config ?? [],
    get name(): string {
      return loc(this.nameI18n, getLang(), this.id);
    },
    get description(): string {
      const introStr = loc(this.introI18n, getLang(), '');
      if (introStr) return introStr;
      return tr(
        `DMG ${damage} · NL ${energy} · Crit ${critChance}%`,
        `DMG ${damage} · ENG ${energy} · Crit ${critChance}%`
      );
    },
    weaponClass,
    rarity,
    damage,
    energy,
    rate,
    spread,
    bulletSpeed,
    critChance,
    knockback,
    pierce,
    range,
    price,
    tags,
    isDroppable,
    atlasUrl: spriteRef.atlas,
    atlasFrame: spriteRef.frame,
    hasExactSprite,
    mergeTargets: mergeTargets.length > 0 ? mergeTargets : undefined,

    category,
    subtype: weaponClass,
    fireRate: Number((1 / Math.max(0.06, rate)).toFixed(2)),
    energyCost: energy,
    projectileCount,
    recoilShake:
      weaponClass === 'cannon'
        ? 4.0
        : weaponClass === 'railgun'
          ? 3.0
          : weaponClass === 'shotgun'
            ? 2.1
            : weaponClass === 'melee'
              ? 0.9
              : 0.7,
    bulletRadius: weaponClass === 'laser' ? 2.6 : weaponClass === 'cannon' ? 4.0 : 2.8,
    bulletColor,
    bulletLife: bulletSpeed > 0 ? Math.max(0.35, range / bulletSpeed) : Math.min(0.2, rate * 0.6),
    spriteKey: mapFallbackProceduralKey(weaponClass, rarity),
    meleeRange,
    meleeArc,
    destroysEnemyBullets: weaponClass === 'melee',
    explosiveRadius,
    homing,
    bounces,
    freezeDuration: isIce ? 0.9 : undefined,
    chainLightning: isElectric ? 2 : undefined,
    chainRange: isElectric ? 78 : undefined,
    poisonDps: isPoison ? Math.max(2, Math.round(2 * mult)) : undefined,
    poisonDuration: isPoison ? 3.0 : undefined,
    burnDps: isFire ? Math.max(2, Math.round(2 * mult)) : undefined,
    burnDuration: isFire ? 3.0 : undefined,
    stunDuration: isElectric ? 0.25 : undefined,
    slowAmount: isIce ? 0.35 : undefined,
    slowDuration: isIce ? 2.2 : undefined,
    isLaserBeam,
    parallelShots
  };
}

export const WEAPONS: Weapon[] = rawWeaponsList.map(buildWeaponFromPack);
export const TOTAL_WEAPON_COUNT = WEAPONS.length; // 1073
export const DROPPABLE_WEAPONS: Weapon[] = WEAPONS.filter((w) => w.isDroppable);

const WEAPON_BY_ID = new Map<string, Weapon>(WEAPONS.map((w) => [w.id, w]));

const LEGACY_WEAPON_ALIASES: Record<string, string> = {
  old_pistol: 'weapon_000',
  wooden_sword: 'weapon_015',
  dagger: 'weapon_init_ranger',
  fire_tome: 'weapon_init_mage',
  wooden_bow: 'weapon_init_elves',
  poison_pistol: 'weapon_init_alchemist',
  smg_rifle: 'weapon_init_engineer',
  shadow_sword: 'weapon_init_assassin',
  dual_pistol: 'weapon_001',
  war_hammer: 'weapon_init_paladin',
  iron_spear: 'weapon_init_viking',
  ice_bow: 'weapon_init_druid',
  ice_tome: 'weapon_init_necromancer',
  fire_sword: 'weapon_init_taoist',
  dragon_spear: 'weapon_init_werewolf',
  soul_blade: 'weapon_init_swordmaster'
};

export function getWeaponById(id: string): Weapon {
  const direct = WEAPON_BY_ID.get(id);
  if (direct) return direct;
  const alias = LEGACY_WEAPON_ALIASES[id];
  if (alias && WEAPON_BY_ID.has(alias)) return WEAPON_BY_ID.get(alias)!;
  return WEAPONS[0];
}

export function getWeaponDisplayName(w: Weapon, lang: GameLang = getLang()): string {
  return loc(w.nameI18n, lang, w.id);
}

export function getWeaponIntroText(w: Weapon, lang: GameLang = getLang()): string {
  const intro = loc(w.introI18n, lang, '');
  return intro;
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
  const isVi = getLang() === 'vi';
  switch (rarity) {
    case 'red':
      return isVi ? 'THẦN THOẠI' : 'MYTHIC';
    case 'orange':
      return isVi ? 'HUYỀN THOẠI' : 'LEGENDARY';
    case 'purple':
      return isVi ? 'SỬ THI' : 'EPIC';
    case 'blue':
      return isVi ? 'HIẾM' : 'RARE';
    case 'green':
      return isVi ? 'KHÁ' : 'UNCOMMON';
    default:
      return isVi ? 'THƯỜNG' : 'COMMON';
  }
}

const DROPPABLE_BY_RARITY: Record<WeaponRarity, Weapon[]> = {
  common: DROPPABLE_WEAPONS.filter((w) => w.rarity === 'common'),
  green: DROPPABLE_WEAPONS.filter((w) => w.rarity === 'green'),
  blue: DROPPABLE_WEAPONS.filter((w) => w.rarity === 'blue'),
  purple: DROPPABLE_WEAPONS.filter((w) => w.rarity === 'purple'),
  orange: DROPPABLE_WEAPONS.filter((w) => w.rarity === 'orange'),
  red: DROPPABLE_WEAPONS.filter((w) => w.rarity === 'red')
};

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

  const excluded = excludeIds.length > 0 ? new Set(excludeIds) : null;
  let pool = DROPPABLE_BY_RARITY[pickedRarity];
  if (excluded) {
    const filtered = pool.filter((w) => !excluded.has(w.id));
    if (filtered.length > 0) pool = filtered;
  }
  if (pool.length === 0) {
    pool = DROPPABLE_WEAPONS;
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

export function canMergeWeapons(a?: Weapon, b?: Weapon): boolean {
  if (!a || !b) return false;
  if (a.mergeTargets && a.id === b.id && a.mergeTargets.length > 0) return true;
  if (a.weaponClass !== b.weaponClass || a.rarity !== b.rarity) return false;
  const idx = RARITY_ORDER.indexOf(a.rarity);
  return idx >= 0 && idx < RARITY_ORDER.length - 1;
}

export function mergeWeapons(a: Weapon, b: Weapon, rng: () => number = Math.random): Weapon | null {
  if (!canMergeWeapons(a, b)) return null;
  // Support real Soul Knight fusion recipes from weapons.json config[10] when merging identical weapons!
  if (a.id === b.id && a.mergeTargets && a.mergeTargets.length > 0) {
    const target = WEAPON_BY_ID.get(a.mergeTargets[0]);
    if (target) return target;
  }
  const nextIdx = RARITY_ORDER.indexOf(a.rarity) + 1;
  for (let r = nextIdx; r < RARITY_ORDER.length; r++) {
    const sameClass = DROPPABLE_BY_RARITY[RARITY_ORDER[r]].filter(
      (w) => w.weaponClass === a.weaponClass
    );
    if (sameClass.length > 0) {
      return sameClass[Math.floor(rng() * sameClass.length)];
    }
  }
  const anyNext = DROPPABLE_BY_RARITY[RARITY_ORDER[nextIdx]];
  if (anyNext && anyNext.length > 0) {
    return anyNext[Math.floor(rng() * anyNext.length)];
  }
  return null;
}
