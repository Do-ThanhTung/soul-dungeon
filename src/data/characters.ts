import { getLang, loc, type GameLang, type LocalizedText } from '../core/i18n';
import rawCharactersPack from './characters.json';
import { createCharacterSkill, registerCharacterSkills, type Skill } from './skills';
import { getWeaponById } from './weapons';

export interface Skin {
  index: number;
  id: string;
  nameI18n: LocalizedText;
  readonly name: string;
  price: number;
  unlockBy?: string;
  spriteKey: string;
  atlasUrl: string;
  sheets: string[];
  accentColor: string;
}

export type HeroRarity = 'common' | 'green' | 'blue' | 'purple' | 'orange' | 'red';

export interface Character {
  index: number;
  id: string; // "c00" .. "c41"
  dir: string; // "knight", "ranger", ...
  nameI18n: LocalizedText;
  readonly name: string;
  readonly title: string;
  readonly description: string;
  unlockedByDefault?: boolean;
  price: number;
  hp: number;
  armor: number;
  energy: number;
  crit: number;
  speed: number;
  skillId: string;
  skills: Skill[];
  skins: Skin[];
  portrait: string;
  atlasUrl: string; // skin 0 atlas URL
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

interface RawPackSkill {
  index: number;
  name: LocalizedText;
  info: LocalizedText;
}

interface RawPackSkin {
  index: number;
  name: LocalizedText;
  sheets: string[];
  meta: string;
}

interface RawPackCharacter {
  index: number;
  id: string;
  dir: string;
  name: LocalizedText;
  skills: RawPackSkill[];
  skins: RawPackSkin[];
}

// Authentic Soul Knight base stats (HP, Shield/Armor, Energy, Crit, Speed) by character dir
const HERO_BASE_STATS: Record<
  string,
  { hp: number; armor: number; energy: number; crit: number; speed: number; rarity: HeroRarity; legacyKey: string }
> = {
  knight: { hp: 7, armor: 6, energy: 200, crit: 5, speed: 98, rarity: 'common', legacyKey: 'char_knight' },
  ranger: { hp: 6, armor: 4, energy: 200, crit: 15, speed: 112, rarity: 'green', legacyKey: 'char_rogue' },
  mage: { hp: 4, armor: 6, energy: 260, crit: 5, speed: 95, rarity: 'green', legacyKey: 'char_wizard' },
  assassin: { hp: 5, armor: 5, energy: 200, crit: 20, speed: 110, rarity: 'purple', legacyKey: 'char_assassin' },
  alchemist: { hp: 6, armor: 6, energy: 200, crit: 5, speed: 96, rarity: 'blue', legacyKey: 'char_alchemist' },
  engineer: { hp: 6, armor: 6, energy: 200, crit: 5, speed: 96, rarity: 'blue', legacyKey: 'char_engineer' },
  vampire: { hp: 4, armor: 5, energy: 160, crit: 10, speed: 100, rarity: 'purple', legacyKey: 'char_vampire' },
  paladin: { hp: 2, armor: 9, energy: 160, crit: 5, speed: 92, rarity: 'orange', legacyKey: 'char_paladin' },
  elves: { hp: 6, armor: 5, energy: 200, crit: 15, speed: 102, rarity: 'blue', legacyKey: 'char_elf' },
  werewolf: { hp: 12, armor: 2, energy: 160, crit: 12, speed: 105, rarity: 'orange', legacyKey: 'char_werewolf' },
  priest: { hp: 4, armor: 6, energy: 240, crit: 5, speed: 96, rarity: 'purple', legacyKey: 'char_priest' },
  druid: { hp: 7, armor: 4, energy: 170, crit: 5, speed: 98, rarity: 'orange', legacyKey: 'char_druid' },
  robot: { hp: 4, armor: 7, energy: 220, crit: 5, speed: 96, rarity: 'blue', legacyKey: 'char_engineer' },
  viking: { hp: 10, armor: 4, energy: 180, crit: 10, speed: 104, rarity: 'orange', legacyKey: 'char_berserker' },
  necromancer: { hp: 4, armor: 6, energy: 240, crit: 5, speed: 96, rarity: 'orange', legacyKey: 'char_necromancer' },
  officer: { hp: 6, armor: 6, energy: 200, crit: 10, speed: 100, rarity: 'purple', legacyKey: 'char_knight' },
  taoist: { hp: 5, armor: 5, energy: 220, crit: 10, speed: 104, rarity: 'orange', legacyKey: 'char_taoist' },
  transcendent: { hp: 3, armor: 4, energy: 240, crit: 15, speed: 108, rarity: 'red', legacyKey: 'char_assassin' },
  envoy: { hp: 4, armor: 4, energy: 300, crit: 10, speed: 98, rarity: 'red', legacyKey: 'char_wizard' },
  beheaded: { hp: 7, armor: 4, energy: 180, crit: 15, speed: 108, rarity: 'red', legacyKey: 'char_rogue' },
  ninja: { hp: 5, armor: 5, energy: 200, crit: 22, speed: 114, rarity: 'red', legacyKey: 'char_assassin' },
  specialforces: { hp: 6, armor: 7, energy: 200, crit: 10, speed: 102, rarity: 'red', legacyKey: 'char_knight' },
  airbender: { hp: 6, armor: 6, energy: 180, crit: 15, speed: 108, rarity: 'orange', legacyKey: 'char_taoist' },
  warlock: { hp: 5, armor: 6, energy: 220, crit: 5, speed: 96, rarity: 'purple', legacyKey: 'char_necromancer' },
  miner: { hp: 6, armor: 6, energy: 190, crit: 10, speed: 102, rarity: 'purple', legacyKey: 'char_engineer' },
  trapmaster: { hp: 5, armor: 6, energy: 210, crit: 10, speed: 100, rarity: 'purple', legacyKey: 'char_alchemist' },
  costumeprince: { hp: 6, armor: 5, energy: 200, crit: 8, speed: 98, rarity: 'purple', legacyKey: 'char_knight' },
  doctor: { hp: 5, armor: 7, energy: 230, crit: 10, speed: 98, rarity: 'orange', legacyKey: 'char_wizard' },
  swordmaster: { hp: 6, armor: 5, energy: 190, crit: 20, speed: 108, rarity: 'red', legacyKey: 'char_swordmaster' },
  lancer: { hp: 7, armor: 5, energy: 180, crit: 15, speed: 106, rarity: 'orange', legacyKey: 'char_berserker' },
  warliege: { hp: 8, armor: 6, energy: 180, crit: 10, speed: 98, rarity: 'orange', legacyKey: 'char_paladin' },
  arcaneknight: { hp: 5, armor: 6, energy: 240, crit: 12, speed: 100, rarity: 'purple', legacyKey: 'char_knight' },
  astrologist: { hp: 5, armor: 6, energy: 250, crit: 10, speed: 98, rarity: 'orange', legacyKey: 'char_wizard' },
  fighter: { hp: 7, armor: 5, energy: 180, crit: 18, speed: 110, rarity: 'orange', legacyKey: 'char_berserker' },
  joker: { hp: 5, armor: 5, energy: 210, crit: 18, speed: 108, rarity: 'purple', legacyKey: 'char_rogue' },
  bard: { hp: 5, armor: 6, energy: 230, crit: 8, speed: 100, rarity: 'purple', legacyKey: 'char_priest' },
  shooter: { hp: 6, armor: 5, energy: 210, crit: 16, speed: 102, rarity: 'purple', legacyKey: 'char_rogue' },
  aigirl: { hp: 5, armor: 7, energy: 240, crit: 10, speed: 100, rarity: 'red', legacyKey: 'char_engineer' },
  captain: { hp: 7, armor: 6, energy: 200, crit: 12, speed: 100, rarity: 'orange', legacyKey: 'char_knight' },
  yinyang: { hp: 5, armor: 6, energy: 240, crit: 12, speed: 102, rarity: 'orange', legacyKey: 'char_taoist' },
  gunsexpert: { hp: 6, armor: 6, energy: 220, crit: 14, speed: 100, rarity: 'orange', legacyKey: 'char_knight' },
  ladychef: { hp: 7, armor: 5, energy: 200, crit: 10, speed: 102, rarity: 'purple', legacyKey: 'char_priest' }
};

const SKIN_ACCENTS = ['#4cc9f0', '#ffd166', '#80ed99', '#c77dff', '#ff8fa3', '#ff9f1c', '#00f5d4'];

const rawList = (rawCharactersPack as { characters: RawPackCharacter[] }).characters;

export const CHARACTERS: Character[] = rawList.map((raw) => {
  const base = HERO_BASE_STATS[raw.dir] ?? {
    hp: 6,
    armor: 5,
    energy: 200,
    crit: 10,
    speed: 100,
    rarity: 'blue' as HeroRarity,
    legacyKey: 'char_knight'
  };

  const skills: Skill[] = (raw.skills ?? []).map((sk) =>
    createCharacterSkill(raw.dir, sk.index, sk.name, sk.info)
  );
  if (skills.length === 0) {
    skills.push(
      createCharacterSkill(raw.dir, 0, { en: 'Attack', vi: 'Đột Kích' }, { en: 'Combat skill', vi: 'Kỹ năng chiến đấu' })
    );
  }
  registerCharacterSkills(skills);

  const skins: Skin[] = (raw.skins ?? []).map((sk) => {
    const skinId = `skin_${sk.index}`;
    const exactPrefixDot = `character/${raw.dir}/skin_${sk.index}.`;
    const exactPrefixAux = `character/${raw.dir}/skin_${sk.index}__`;
    const filteredSheets = (sk.sheets ?? []).filter(
      (p) => p.startsWith(exactPrefixDot) || p.startsWith(exactPrefixAux)
    );
    const atlasUrl = sk.meta || `character/${raw.dir}/skin_${sk.index}.json`;
    return {
      index: sk.index,
      id: skinId,
      nameI18n: sk.name,
      get name(): string {
        return loc(this.nameI18n, getLang(), `${loc(raw.name)} #${sk.index}`);
      },
      price: 0, // Skin selectable immediately once hero detail is opened
      spriteKey: base.legacyKey,
      atlasUrl,
      sheets: filteredSheets,
      accentColor: SKIN_ACCENTS[sk.index % SKIN_ACCENTS.length]
    };
  });

  const candidateWeaponId = raw.dir === 'knight' ? 'weapon_000' : `weapon_init_${raw.dir}`;
  const startWeapon = getWeaponById(candidateWeaponId);
  const price = raw.index === 0 ? 0 : Math.min(2500, 400 + raw.index * 50);
  const skin0Atlas = skins[0]?.atlasUrl ?? `character/${raw.dir}/skin_0.json`;

  return {
    index: raw.index,
    id: raw.id,
    dir: raw.dir,
    nameI18n: raw.name,
    get name(): string {
      return loc(this.nameI18n, getLang(), raw.dir);
    },
    get title(): string {
      return `${raw.id.toUpperCase()} · ${this.skins.length} Skins · ${this.skills.length} Skills`;
    },
    get description(): string {
      return this.skills[0]?.description ?? '';
    },
    unlockedByDefault: raw.index === 0,
    price,
    hp: base.hp,
    armor: base.armor,
    energy: base.energy,
    crit: base.crit,
    speed: base.speed,
    skillId: skills[0].id,
    skills,
    skins,
    portrait: base.legacyKey,
    atlasUrl: skin0Atlas,
    rarity: base.rarity,
    startingWeaponId: startWeapon.id,

    maxHp: base.hp,
    maxArmor: base.armor,
    armorRegenDelay: 3.4,
    armorRegenRate: 1.4,
    maxEnergy: base.energy,
    radius: 6,
    unlockCost: price,
    spriteKey: base.legacyKey,
    skill: skills[0]
  };
});

export const TOTAL_CHARACTER_COUNT = CHARACTERS.length; // 42
export const TOTAL_SKIN_COUNT = CHARACTERS.reduce((sum, c) => sum + c.skins.length, 0); // 815

const LEGACY_HERO_ALIASES: Record<string, string> = {
  knight: 'c00',
  rogue: 'c01',
  ranger: 'c01',
  wizard: 'c02',
  mage: 'c02',
  assassin: 'c03',
  alchemist: 'c04',
  engineer: 'c05',
  vampire: 'c06',
  paladin: 'c07',
  elf: 'c08',
  elves: 'c08',
  werewolf: 'c09',
  priest: 'c10',
  druid: 'c11',
  robot: 'c12',
  berserker: 'c13',
  viking: 'c13',
  necromancer: 'c14',
  officer: 'c15',
  taoist: 'c16',
  swordmaster: 'c28'
};

const HERO_BY_ID = new Map<string, Character>();
for (const ch of CHARACTERS) {
  HERO_BY_ID.set(ch.id, ch);
  HERO_BY_ID.set(ch.dir, ch);
}

export function normalizeHeroId(id: string): string {
  if (HERO_BY_ID.has(id)) return HERO_BY_ID.get(id)!.id;
  const alias = LEGACY_HERO_ALIASES[id];
  if (alias && HERO_BY_ID.has(alias)) return alias;
  return CHARACTERS[0].id;
}

export function getCharacterById(id: string): Character {
  return HERO_BY_ID.get(id) ?? HERO_BY_ID.get(LEGACY_HERO_ALIASES[id] ?? '') ?? CHARACTERS[0];
}

export function getCharacterDisplayName(hero: Character, lang: GameLang = getLang()): string {
  return loc(hero.nameI18n, lang, hero.dir);
}

export function getHeroSkin(hero: Character, skinId?: string): Skin {
  if (!skinId || skinId === 'default') return hero.skins[0];
  return hero.skins.find((s) => s.id === skinId || String(s.index) === skinId) ?? hero.skins[0];
}

export function getHeroSkill(hero: Character, skillIndex = 0): Skill {
  return hero.skills.find((s) => s.skillIndex === skillIndex) ?? hero.skills[0];
}

export function withSelectedHeroSkill(hero: Character, skillIndex = 0): Character {
  const chosen = getHeroSkill(hero, skillIndex);
  if (hero.skill.id === chosen.id) return hero;
  return Object.assign(Object.create(Object.getPrototypeOf(hero)), hero, {
    skill: chosen,
    skillId: chosen.id
  });
}
