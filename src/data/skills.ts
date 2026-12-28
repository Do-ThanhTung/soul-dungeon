import { getLang, loc, type LocalizedText } from '../core/i18n';

export type SkillBehavior =
  | 'dual'
  | 'dash'
  | 'orb'
  | 'stealth'
  | 'turret'
  | 'throw'
  | 'summon'
  | 'shield'
  | 'heal'
  | 'root'
  | 'rage'
  | 'shout'
  | 'quake'
  | 'storm';

export interface Skill {
  id: string;
  skillIndex: number;
  nameI18n: LocalizedText;
  infoI18n: LocalizedText;
  readonly name: string;
  readonly description: string;
  cooldown: number;
  duration: number;
  energyCost: number;
  behavior: SkillBehavior;
  color: string;
  combatArchetype:
    | 'dual_wield'
    | 'superior_fire'
    | 'chaotic_strike'
    | 'dodge_roll'
    | 'arcane_orbs'
    | 'elf_focus'
    | 'gas_grenade'
    | 'twin_turret'
    | 'dark_blade'
    | 'pray_heal'
    | 'bat_swarm'
    | 'holy_shield'
    | 'blood_rage'
    | 'vine_snare'
    | 'skeleton_army'
    | 'sword_fly'
    | 'wolf_transform'
    | 'v_slash_wave';
  params?: {
    bonusArmor?: number;
    dashSpeed?: number;
    fireRateMult?: number;
    damageMult?: number;
    critMult?: number;
    timeScale?: number;
    orbCount?: number;
    turretCount?: number;
    summonCount?: number;
    healAmount?: number;
    hpCost?: number;
    rootDuration?: number;
    flaskCount?: number;
    waveCount?: number;
  };
}

interface ArchetypeTemplate {
  archetype: Skill['combatArchetype'];
  behavior: SkillBehavior;
  cooldown: number;
  duration: number;
  energyCost: number;
  color: string;
  params?: Skill['params'];
}

const ARCHETYPES: Record<Skill['combatArchetype'], ArchetypeTemplate> = {
  dual_wield: {
    archetype: 'dual_wield',
    behavior: 'dual',
    cooldown: 16,
    duration: 7,
    energyCost: 18,
    color: '#ffd166'
  },
  superior_fire: {
    archetype: 'superior_fire',
    behavior: 'dual',
    cooldown: 17,
    duration: 7,
    energyCost: 20,
    color: '#ff9f1c'
  },
  chaotic_strike: {
    archetype: 'chaotic_strike',
    behavior: 'rage',
    cooldown: 15,
    duration: 6.5,
    energyCost: 18,
    color: '#c77dff',
    params: { damageMult: 1.35, fireRateMult: 1.25 }
  },
  dodge_roll: {
    archetype: 'dodge_roll',
    behavior: 'dash',
    cooldown: 8,
    duration: 0.5,
    energyCost: 10,
    color: '#80ed99',
    params: { dashSpeed: 315, critMult: 1.6 }
  },
  arcane_orbs: {
    archetype: 'arcane_orbs',
    behavior: 'orb',
    cooldown: 16,
    duration: 9,
    energyCost: 20,
    color: '#c77dff',
    params: { orbCount: 3 }
  },
  elf_focus: {
    archetype: 'elf_focus',
    behavior: 'shout',
    cooldown: 18,
    duration: 4.5,
    energyCost: 18,
    color: '#90e0ef',
    params: { timeScale: 0.5, critMult: 2 }
  },
  gas_grenade: {
    archetype: 'gas_grenade',
    behavior: 'throw',
    cooldown: 14,
    duration: 4,
    energyCost: 18,
    color: '#8ac926',
    params: { flaskCount: 3 }
  },
  twin_turret: {
    archetype: 'twin_turret',
    behavior: 'turret',
    cooldown: 22,
    duration: 18,
    energyCost: 22,
    color: '#ff9f1c',
    params: { turretCount: 2 }
  },
  dark_blade: {
    archetype: 'dark_blade',
    behavior: 'stealth',
    cooldown: 13,
    duration: 3.5,
    energyCost: 16,
    color: '#ef476f',
    params: { damageMult: 2.1, dashSpeed: 255 }
  },
  pray_heal: {
    archetype: 'pray_heal',
    behavior: 'heal',
    cooldown: 18,
    duration: 1.8,
    energyCost: 22,
    color: '#80ed99',
    params: { healAmount: 3 }
  },
  bat_swarm: {
    archetype: 'bat_swarm',
    behavior: 'storm',
    cooldown: 16,
    duration: 3,
    energyCost: 18,
    color: '#e63946',
    params: { waveCount: 8 }
  },
  holy_shield: {
    archetype: 'holy_shield',
    behavior: 'shield',
    cooldown: 24,
    duration: 3.2,
    energyCost: 20,
    color: '#4cc9f0',
    params: { bonusArmor: 6 }
  },
  blood_rage: {
    archetype: 'blood_rage',
    behavior: 'rage',
    cooldown: 20,
    duration: 4,
    energyCost: 16,
    color: '#ef476f',
    params: { hpCost: 0, damageMult: 1.85, fireRateMult: 1.45 }
  },
  vine_snare: {
    archetype: 'vine_snare',
    behavior: 'root',
    cooldown: 16,
    duration: 3.2,
    energyCost: 18,
    color: '#52b788',
    params: { rootDuration: 3.2 }
  },
  skeleton_army: {
    archetype: 'skeleton_army',
    behavior: 'summon',
    cooldown: 22,
    duration: 15,
    energyCost: 22,
    color: '#b8f2e6',
    params: { summonCount: 2 }
  },
  sword_fly: {
    archetype: 'sword_fly',
    behavior: 'orb',
    cooldown: 18,
    duration: 8,
    energyCost: 20,
    color: '#4cc9f0',
    params: { orbCount: 4 }
  },
  wolf_transform: {
    archetype: 'wolf_transform',
    behavior: 'rage',
    cooldown: 22,
    duration: 7.5,
    energyCost: 20,
    color: '#f77f00',
    params: { damageMult: 1.6, fireRateMult: 1.85 }
  },
  v_slash_wave: {
    archetype: 'v_slash_wave',
    behavior: 'quake',
    cooldown: 13,
    duration: 0.7,
    energyCost: 16,
    color: '#ffbe0b',
    params: { waveCount: 3 }
  }
};

// Map each of the 42 Soul Knight character directories + skill index (0, 1, 2) to an authentic combat archetype
const CHAR_SKILL_MAP: Record<string, Array<Skill['combatArchetype']>> = {
  knight: ['dual_wield', 'superior_fire', 'chaotic_strike'],
  ranger: ['dodge_roll', 'dark_blade', 'v_slash_wave'],
  mage: ['arcane_orbs', 'vine_snare', 'sword_fly'],
  assassin: ['dark_blade', 'skeleton_army', 'dodge_roll'],
  alchemist: ['gas_grenade', 'gas_grenade', 'chaotic_strike'],
  engineer: ['twin_turret', 'wolf_transform', 'twin_turret'],
  vampire: ['bat_swarm', 'vine_snare', 'holy_shield'],
  paladin: ['holy_shield', 'wolf_transform', 'holy_shield'],
  elves: ['elf_focus', 'bat_swarm', 'pray_heal'],
  werewolf: ['wolf_transform', 'blood_rage', 'pray_heal'],
  priest: ['pray_heal', 'pray_heal', 'arcane_orbs'],
  druid: ['skeleton_army', 'vine_snare', 'wolf_transform'],
  robot: ['arcane_orbs', 'twin_turret', 'holy_shield'],
  viking: ['blood_rage', 'dual_wield', 'dodge_roll'],
  necromancer: ['skeleton_army', 'gas_grenade', 'skeleton_army'],
  officer: ['dual_wield', 'bat_swarm', 'gas_grenade'],
  taoist: ['sword_fly', 'holy_shield', 'dodge_roll'],
  transcendent: ['dark_blade', 'arcane_orbs'],
  envoy: ['twin_turret'],
  beheaded: ['dodge_roll'],
  ninja: ['dark_blade', 'v_slash_wave'],
  specialforces: ['skeleton_army'],
  airbender: ['v_slash_wave', 'sword_fly', 'blood_rage'],
  warlock: ['sword_fly', 'skeleton_army', 'holy_shield'],
  miner: ['dodge_roll', 'v_slash_wave', 'gas_grenade'],
  trapmaster: ['gas_grenade', 'vine_snare', 'twin_turret'],
  costumeprince: ['wolf_transform', 'wolf_transform', 'sword_fly'],
  doctor: ['holy_shield', 'arcane_orbs', 'sword_fly'], // Physicist: shield, energy ball, thunder field
  swordmaster: ['v_slash_wave', 'sword_fly', 'dark_blade'],
  lancer: ['dodge_roll', 'v_slash_wave', 'blood_rage'],
  warliege: ['sword_fly', 'blood_rage', 'holy_shield'],
  arcaneknight: ['v_slash_wave', 'holy_shield', 'chaotic_strike'],
  astrologist: ['arcane_orbs', 'holy_shield', 'bat_swarm'],
  fighter: ['blood_rage', 'v_slash_wave'],
  joker: ['dark_blade', 'v_slash_wave'],
  bard: ['pray_heal', 'chaotic_strike'],
  shooter: ['dual_wield', 'elf_focus'],
  aigirl: ['arcane_orbs', 'twin_turret'],
  captain: ['gas_grenade', 'v_slash_wave'],
  yinyang: ['sword_fly'],
  gunsexpert: ['superior_fire'],
  ladychef: ['pray_heal']
};

export function createCharacterSkill(
  charDir: string,
  skillIndex: number,
  nameI18n: LocalizedText,
  infoI18n: LocalizedText
): Skill {
  const list = CHAR_SKILL_MAP[charDir.toLowerCase()] ?? ['dual_wield', 'v_slash_wave', 'holy_shield'];
  const archKey = list[skillIndex % list.length];
  const tpl = ARCHETYPES[archKey];
  const id = `${charDir}_skill_${skillIndex}`;

  return {
    id,
    skillIndex,
    nameI18n,
    infoI18n,
    get name(): string {
      return loc(this.nameI18n, getLang(), id);
    },
    get description(): string {
      return loc(this.infoI18n, getLang(), '');
    },
    cooldown: tpl.cooldown,
    duration: tpl.duration,
    energyCost: tpl.energyCost,
    behavior: tpl.behavior,
    color: tpl.color,
    combatArchetype: tpl.archetype,
    params: tpl.params ? { ...tpl.params } : undefined
  };
}

export const SKILLS: Skill[] = [];

export function registerCharacterSkills(skills: Skill[]): void {
  for (const sk of skills) {
    SKILLS.push(sk);
  }
}

export function getSkillById(id: string): Skill {
  return SKILLS.find((s) => s.id === id) ?? SKILLS[0];
}
