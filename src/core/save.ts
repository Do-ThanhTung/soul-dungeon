import { ACHIEVEMENTS, type AchievementConfig } from '../data/achievements';
import { CHARACTERS } from '../data/characters';
import { GARDEN_PLANTS, MECHS, MOUNTS, type GardenPlantConfig } from '../data/enemies';
import { getTodayDateKey } from '../data/modes';
import { PETS } from '../data/pets';
import upgradesRaw from '../data/upgrades.json';

export type { AchievementConfig };

export interface UpgradeConfig {
  id: 'max_hp' | 'max_armor' | 'max_energy' | 'chest_luck' | 'start_coins';
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  valuePerLevel: number;
  color: string;
}

export interface LeaderboardEntry {
  score: number;
  heroName: string;
  modeName?: string;
  floor: number;
  kills: number;
  maxCombo: number;
  victory: boolean;
  date: string;
}

export interface GardenPlotState {
  plantId: GardenPlantConfig['id'] | null;
  plantedDay: string | null; // YYYY-MM-DD
  ready: boolean;
}

export interface GardenRunBuff {
  effect: 'max_hp' | 'damage';
  value: number;
  label: string;
}

export interface ModeRecord {
  bestFloor: number;
  bestScore: number;
  clears: number;
}

export interface CodexData {
  enemies: string[];
  bosses: string[];
  weapons: string[];
  pets: string[];
}

export const UPGRADES: UpgradeConfig[] = upgradesRaw as UpgradeConfig[];
export { ACHIEVEMENTS };

export const SAVE_VERSION = 2;

export interface SaveData {
  version: number;
  gems: number;
  upgradeLevels: Record<string, number>;
  unlockedHeroes: string[];
  unlockedSkins: Record<string, string[]>;
  selectedHeroId: string;
  selectedSkins: Record<string, string>;
  seenHeroes: string[];

  unlockedPets: string[];
  unlockedPetSkins: Record<string, string[]>;
  selectedPetId: string;
  selectedPetSkins: Record<string, string>;

  unlockedMechs: string[];
  selectedMechId: string | null;
  unlockedMounts: string[];
  selectedMountId: string | null;

  gardenPlots: GardenPlotState[];
  pendingGardenBuffs: GardenRunBuff[];
  gardenHarvests: number;

  codex: CodexData;
  modeRecords: Record<string, ModeRecord>;
  dailyChallengeDate: string;

  bestFloor: number;
  bestScore: number;
  bestCombo: number;
  totalKills: number;
  bossKills: number;
  victories: number;
  totalRuns: number;
  skillsUsed: number;
  weaponsMerged: number;
  trialClears: number;

  audioVolume: number;
  audioMuted: boolean;
  leaderboard: LeaderboardEntry[];
  unlockedAchievements: string[];
}

const STORAGE_KEY_V2 = 'soul_dungeon_save_v2';
const STORAGE_KEY_V1 = 'soul_dungeon_save_v1';

function defaultSave(): SaveData {
  const defaultSkins: Record<string, string[]> = {};
  const defaultSelectedSkins: Record<string, string> = {};
  for (const ch of CHARACTERS) {
    defaultSkins[ch.id] = ['default'];
    defaultSelectedSkins[ch.id] = 'default';
  }
  const defaultPetSkins: Record<string, string[]> = {};
  const defaultSelectedPetSkins: Record<string, string> = {};
  for (const p of PETS) {
    defaultPetSkins[p.id] = ['default'];
    defaultSelectedPetSkins[p.id] = 'default';
  }

  return {
    version: SAVE_VERSION,
    gems: 1000,
    upgradeLevels: {
      max_hp: 0,
      max_armor: 0,
      max_energy: 0,
      chest_luck: 0,
      start_coins: 0
    },
    unlockedHeroes: ['knight'],
    unlockedSkins: defaultSkins,
    selectedHeroId: 'knight',
    selectedSkins: defaultSelectedSkins,
    seenHeroes: ['knight'],

    unlockedPets: ['cat'],
    unlockedPetSkins: defaultPetSkins,
    selectedPetId: 'cat',
    selectedPetSkins: defaultSelectedPetSkins,

    unlockedMechs: [],
    selectedMechId: null,
    unlockedMounts: [],
    selectedMountId: null,

    gardenPlots: [
      { plantId: null, plantedDay: null, ready: false },
      { plantId: null, plantedDay: null, ready: false },
      { plantId: null, plantedDay: null, ready: false }
    ],
    pendingGardenBuffs: [],
    gardenHarvests: 0,

    codex: {
      enemies: [],
      bosses: [],
      weapons: ['old_pistol'],
      pets: ['cat']
    },
    modeRecords: {},
    dailyChallengeDate: '',

    bestFloor: 0,
    bestScore: 0,
    bestCombo: 0,
    totalKills: 0,
    bossKills: 0,
    victories: 0,
    totalRuns: 0,
    skillsUsed: 0,
    weaponsMerged: 0,
    trialClears: 0,

    audioVolume: 0.7,
    audioMuted: false,
    leaderboard: [],
    unlockedAchievements: []
  };
}

export class SaveManager {
  public data: SaveData;

  constructor() {
    this.data = this.load();
    this.refreshGardenGrowth();
  }

  private migrateAndNormalize(parsed: Partial<SaveData>): SaveData {
    const base = defaultSave();
    const validHeroIds = new Set(CHARACTERS.map((c) => c.id));
    const unlockedHeroes = Array.isArray(parsed.unlockedHeroes)
      ? Array.from(new Set(['knight', ...parsed.unlockedHeroes.filter((id) => validHeroIds.has(id))]))
      : base.unlockedHeroes;

    const selectedHeroId =
      typeof parsed.selectedHeroId === 'string' && unlockedHeroes.includes(parsed.selectedHeroId)
        ? parsed.selectedHeroId
        : 'knight';

    const unlockedSkins: Record<string, string[]> = { ...base.unlockedSkins };
    if (parsed.unlockedSkins && typeof parsed.unlockedSkins === 'object') {
      for (const [hid, list] of Object.entries(parsed.unlockedSkins)) {
        if (Array.isArray(list)) {
          unlockedSkins[hid] = Array.from(new Set(['default', ...list]));
        }
      }
    }

    const selectedSkins: Record<string, string> = { ...base.selectedSkins };
    if (parsed.selectedSkins && typeof parsed.selectedSkins === 'object') {
      for (const [hid, sid] of Object.entries(parsed.selectedSkins)) {
        if (typeof sid === 'string' && (unlockedSkins[hid]?.includes(sid) ?? false)) {
          selectedSkins[hid] = sid;
        }
      }
    }

    const validPetIds = new Set(PETS.map((p) => p.id));
    const unlockedPets = Array.isArray(parsed.unlockedPets)
      ? Array.from(new Set(['cat', ...parsed.unlockedPets.filter((id) => validPetIds.has(id))]))
      : base.unlockedPets;

    const selectedPetId =
      typeof parsed.selectedPetId === 'string' && unlockedPets.includes(parsed.selectedPetId)
        ? parsed.selectedPetId
        : 'cat';

    const unlockedPetSkins: Record<string, string[]> = { ...base.unlockedPetSkins };
    if (parsed.unlockedPetSkins && typeof parsed.unlockedPetSkins === 'object') {
      for (const [pid, list] of Object.entries(parsed.unlockedPetSkins)) {
        if (Array.isArray(list)) {
          unlockedPetSkins[pid] = Array.from(new Set(['default', ...list]));
        }
      }
    }

    const selectedPetSkins: Record<string, string> = { ...base.selectedPetSkins };
    if (parsed.selectedPetSkins && typeof parsed.selectedPetSkins === 'object') {
      for (const [pid, sid] of Object.entries(parsed.selectedPetSkins)) {
        if (typeof sid === 'string' && (unlockedPetSkins[pid]?.includes(sid) ?? false)) {
          selectedPetSkins[pid] = sid;
        }
      }
    }

    const gardenPlots: GardenPlotState[] =
      Array.isArray(parsed.gardenPlots) && parsed.gardenPlots.length === 3
        ? parsed.gardenPlots.map((pl) => ({
            plantId: pl?.plantId ?? null,
            plantedDay: typeof pl?.plantedDay === 'string' ? pl.plantedDay : null,
            ready: Boolean(pl?.ready)
          }))
        : base.gardenPlots;

    const codex: CodexData = {
      enemies: Array.isArray(parsed.codex?.enemies) ? Array.from(new Set(parsed.codex!.enemies)) : [],
      bosses: Array.isArray(parsed.codex?.bosses) ? Array.from(new Set(parsed.codex!.bosses)) : [],
      weapons: Array.isArray(parsed.codex?.weapons)
        ? Array.from(new Set(['old_pistol', ...parsed.codex!.weapons]))
        : base.codex.weapons,
      pets: Array.isArray(parsed.codex?.pets)
        ? Array.from(new Set(['cat', ...parsed.codex!.pets]))
        : base.codex.pets
    };

    const isMigratingFromV1 = !parsed.version || parsed.version < SAVE_VERSION;
    const migratedGems =
      typeof parsed.gems === 'number'
        ? isMigratingFromV1 && parsed.gems < 1000
          ? parsed.gems + 1000
          : parsed.gems
        : base.gems;

    return {
      version: SAVE_VERSION,
      gems: migratedGems,
      upgradeLevels: { ...base.upgradeLevels, ...(parsed.upgradeLevels ?? {}) },
      unlockedHeroes,
      unlockedSkins,
      selectedHeroId,
      selectedSkins,
      seenHeroes: Array.isArray(parsed.seenHeroes)
        ? Array.from(new Set(['knight', ...parsed.seenHeroes]))
        : [...unlockedHeroes],

      unlockedPets,
      unlockedPetSkins,
      selectedPetId,
      selectedPetSkins,

      unlockedMechs: Array.isArray(parsed.unlockedMechs) ? Array.from(new Set(parsed.unlockedMechs)) : [],
      selectedMechId: typeof parsed.selectedMechId === 'string' ? parsed.selectedMechId : null,
      unlockedMounts: Array.isArray(parsed.unlockedMounts) ? Array.from(new Set(parsed.unlockedMounts)) : [],
      selectedMountId: typeof parsed.selectedMountId === 'string' ? parsed.selectedMountId : null,

      gardenPlots,
      pendingGardenBuffs: Array.isArray(parsed.pendingGardenBuffs) ? parsed.pendingGardenBuffs : [],
      gardenHarvests: typeof parsed.gardenHarvests === 'number' ? parsed.gardenHarvests : 0,

      codex,
      modeRecords:
        parsed.modeRecords && typeof parsed.modeRecords === 'object' ? { ...parsed.modeRecords } : {},
      dailyChallengeDate: typeof parsed.dailyChallengeDate === 'string' ? parsed.dailyChallengeDate : '',

      bestFloor: typeof parsed.bestFloor === 'number' ? parsed.bestFloor : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestCombo: typeof parsed.bestCombo === 'number' ? parsed.bestCombo : 0,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
      bossKills: typeof parsed.bossKills === 'number' ? parsed.bossKills : 0,
      victories: typeof parsed.victories === 'number' ? parsed.victories : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      skillsUsed: typeof parsed.skillsUsed === 'number' ? parsed.skillsUsed : 0,
      weaponsMerged: typeof parsed.weaponsMerged === 'number' ? parsed.weaponsMerged : 0,
      trialClears: typeof parsed.trialClears === 'number' ? parsed.trialClears : 0,

      audioVolume:
        typeof parsed.audioVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.audioVolume))
          : base.audioVolume,
      audioMuted: typeof parsed.audioMuted === 'boolean' ? parsed.audioMuted : false,
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 5) : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? Array.from(new Set(parsed.unlockedAchievements))
        : []
    };
  }

  private load(): SaveData {
    try {
      const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
      if (rawV2) {
        return this.migrateAndNormalize(JSON.parse(rawV2) as Partial<SaveData>);
      }
      // Automatic version migration from v1 save without losing player progress!
      const rawV1 = window.localStorage.getItem(STORAGE_KEY_V1);
      if (rawV1) {
        const migrated = this.migrateAndNormalize(JSON.parse(rawV1) as Partial<SaveData>);
        window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated));
        return migrated;
      }
      return defaultSave();
    } catch {
      return defaultSave();
    }
  }

  public save(): void {
    try {
      this.data.version = SAVE_VERSION;
      window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(this.data));
    } catch {
      // Ignore quota / sandbox restrictions
    }
  }

  public resetSave(): void {
    this.data = defaultSave();
    try {
      window.localStorage.removeItem(STORAGE_KEY_V2);
      window.localStorage.removeItem(STORAGE_KEY_V1);
    } catch {
      // Ignore
    }
    this.save();
  }

  public resetToDefaults(): void {
    this.data.selectedHeroId = 'knight';
    this.data.selectedSkins.knight = 'default';
    this.data.selectedPetId = 'cat';
    this.data.selectedPetSkins.cat = 'default';
    this.data.selectedMechId = null;
    this.data.selectedMountId = null;
    this.data.audioVolume = 0.7;
    this.data.audioMuted = false;
    this.save();
  }

  public setAudioSettings(volume: number, muted: boolean): void {
    this.data.audioVolume = Math.max(0, Math.min(1, volume));
    this.data.audioMuted = muted;
    this.save();
  }

  // === HEROES & SKINS ===
  public isHeroUnlocked(heroId: string, unlockCost: number): boolean {
    return unlockCost <= 0 || this.data.unlockedHeroes.includes(heroId);
  }

  public isHeroNew(heroId: string): boolean {
    return this.data.unlockedHeroes.includes(heroId) && !this.data.seenHeroes.includes(heroId);
  }

  public markHeroSeen(heroId: string): void {
    if (!this.data.seenHeroes.includes(heroId)) {
      this.data.seenHeroes.push(heroId);
      this.save();
    }
  }

  public unlockHero(heroId: string, unlockCost: number): boolean {
    if (this.isHeroUnlocked(heroId, unlockCost)) return true;
    if (this.data.gems < unlockCost) return false;
    this.data.gems -= unlockCost;
    this.data.unlockedHeroes.push(heroId);
    this.data.selectedHeroId = heroId;
    this.checkAchievements();
    this.save();
    return true;
  }

  public selectHero(heroId: string): void {
    this.data.selectedHeroId = heroId;
    this.markHeroSeen(heroId);
    this.save();
  }

  public isSkinUnlocked(heroId: string, skinId: string, price: number): boolean {
    return price <= 0 || (this.data.unlockedSkins[heroId]?.includes(skinId) ?? false);
  }

  public getSelectedSkinId(heroId: string): string {
    return this.data.selectedSkins[heroId] ?? 'default';
  }

  public unlockSkin(heroId: string, skinId: string, price: number): boolean {
    if (this.isSkinUnlocked(heroId, skinId, price)) return true;
    if (this.data.gems < price) return false;
    this.data.gems -= price;
    if (!this.data.unlockedSkins[heroId]) {
      this.data.unlockedSkins[heroId] = ['default'];
    }
    this.data.unlockedSkins[heroId].push(skinId);
    this.data.selectedSkins[heroId] = skinId;
    this.save();
    return true;
  }

  public selectSkin(heroId: string, skinId: string): void {
    this.data.selectedSkins[heroId] = skinId;
    this.save();
  }

  // === PETS & SKINS ===
  public isPetUnlocked(petId: string): boolean {
    return this.data.unlockedPets.includes(petId);
  }

  public unlockPet(petId: string, price: number): boolean {
    if (this.isPetUnlocked(petId)) return true;
    if (this.data.gems < price) return false;
    this.data.gems -= price;
    this.data.unlockedPets.push(petId);
    this.data.selectedPetId = petId;
    this.recordCodex('pets', petId);
    this.checkAchievements();
    this.save();
    return true;
  }

  public selectPet(petId: string): void {
    if (!this.isPetUnlocked(petId)) return;
    this.data.selectedPetId = petId;
    this.recordCodex('pets', petId);
    this.save();
  }

  public isPetSkinUnlocked(petId: string, skinId: string, price: number): boolean {
    return price <= 0 || (this.data.unlockedPetSkins[petId]?.includes(skinId) ?? false);
  }

  public getSelectedPetSkinId(petId: string): string {
    return this.data.selectedPetSkins[petId] ?? 'default';
  }

  public unlockPetSkin(petId: string, skinId: string, price: number): boolean {
    if (this.isPetSkinUnlocked(petId, skinId, price)) return true;
    if (this.data.gems < price) return false;
    this.data.gems -= price;
    if (!this.data.unlockedPetSkins[petId]) {
      this.data.unlockedPetSkins[petId] = ['default'];
    }
    this.data.unlockedPetSkins[petId].push(skinId);
    this.data.selectedPetSkins[petId] = skinId;
    this.save();
    return true;
  }

  public selectPetSkin(petId: string, skinId: string): void {
    this.data.selectedPetSkins[petId] = skinId;
    this.save();
  }

  // === MECHS & MOUNTS ===
  public unlockMech(mechId: string): boolean {
    const cfg = MECHS.find((m) => m.id === mechId);
    if (!cfg) return false;
    if (this.data.unlockedMechs.includes(mechId)) return true;
    if (this.data.gems < cfg.price) return false;
    this.data.gems -= cfg.price;
    this.data.unlockedMechs.push(mechId);
    this.data.selectedMechId = mechId;
    this.data.selectedMountId = null;
    this.save();
    return true;
  }

  public toggleEquipMech(mechId: string): void {
    if (!this.data.unlockedMechs.includes(mechId)) return;
    this.data.selectedMechId = this.data.selectedMechId === mechId ? null : mechId;
    if (this.data.selectedMechId) this.data.selectedMountId = null;
    this.save();
  }

  public unlockMount(mountId: string): boolean {
    const cfg = MOUNTS.find((m) => m.id === mountId);
    if (!cfg) return false;
    if (this.data.unlockedMounts.includes(mountId)) return true;
    if (this.data.gems < cfg.price) return false;
    this.data.gems -= cfg.price;
    this.data.unlockedMounts.push(mountId);
    this.data.selectedMountId = mountId;
    this.data.selectedMechId = null;
    this.save();
    return true;
  }

  public toggleEquipMount(mountId: string): void {
    if (!this.data.unlockedMounts.includes(mountId)) return;
    this.data.selectedMountId = this.data.selectedMountId === mountId ? null : mountId;
    if (this.data.selectedMountId) this.data.selectedMechId = null;
    this.save();
  }

  // === GARDEN (REAL-TIME DAILY GROWTH) ===
  public refreshGardenGrowth(): void {
    const today = getTodayDateKey();
    let changed = false;
    for (const plot of this.data.gardenPlots) {
      if (plot.plantId && !plot.ready && plot.plantedDay && plot.plantedDay < today) {
        plot.ready = true;
        changed = true;
      }
    }
    if (changed) this.save();
  }

  public plantGardenSeed(plotIdx: number, plantId: GardenPlantConfig['id']): { ok: boolean; msg: string } {
    const plot = this.data.gardenPlots[plotIdx];
    const plant = GARDEN_PLANTS.find((p) => p.id === plantId);
    if (!plot || !plant) return { ok: false, msg: 'Ô vườn không hợp lệ' };
    if (plot.plantId) return { ok: false, msg: 'Ô này đã có cây' };
    if (this.data.gems < plant.seedCost) return { ok: false, msg: `Không đủ ${plant.seedCost} Gem` };

    this.data.gems -= plant.seedCost;
    plot.plantId = plantId;
    plot.plantedDay = getTodayDateKey();
    plot.ready = false;
    this.save();
    return { ok: true, msg: `Đã trồng ${plant.name}! Lớn sau 1 ngày (hoặc dùng phân bón).` };
  }

  public fertilizePlot(plotIdx: number): { ok: boolean; msg: string } {
    const plot = this.data.gardenPlots[plotIdx];
    if (!plot || !plot.plantId || plot.ready) return { ok: false, msg: 'Không cần tưới phân' };
    const cost = 50;
    if (this.data.gems < cost) return { ok: false, msg: `Cần ${cost} Gem để tưới phân tốc hành` };
    this.data.gems -= cost;
    plot.ready = true;
    this.save();
    return { ok: true, msg: 'Cây đã trưởng thành, có thể thu hoạch ngay!' };
  }

  public harvestGardenPlot(plotIdx: number): { ok: boolean; msg: string } {
    this.refreshGardenGrowth();
    const plot = this.data.gardenPlots[plotIdx];
    if (!plot || !plot.plantId || !plot.ready) return { ok: false, msg: 'Cây chưa trưởng thành!' };
    const plant = GARDEN_PLANTS.find((p) => p.id === plot.plantId);
    if (!plant) return { ok: false, msg: 'Không tìm thấy giống cây' };

    plot.plantId = null;
    plot.plantedDay = null;
    plot.ready = false;
    this.data.gardenHarvests++;

    if (plant.effect === 'gems') {
      this.data.gems += plant.value;
    } else {
      this.data.pendingGardenBuffs.push({
        effect: plant.effect,
        value: plant.value,
        label: plant.buffLabel
      });
    }
    this.checkAchievements();
    this.save();
    return { ok: true, msg: `Thu hoạch ${plant.name}: ${plant.buffLabel}!` };
  }

  public consumePendingGardenBuffs(): GardenRunBuff[] {
    if (this.data.pendingGardenBuffs.length === 0) return [];
    const buffs = [...this.data.pendingGardenBuffs];
    this.data.pendingGardenBuffs = [];
    this.save();
    return buffs;
  }

  // === CODEX & STATS ===
  public recordCodex(kind: keyof CodexData, id: string): void {
    if (!id) return;
    if (!this.data.codex[kind].includes(id)) {
      this.data.codex[kind].push(id);
      this.checkAchievements();
      this.save();
    }
  }

  public recordSkillUsed(): AchievementConfig[] {
    this.data.skillsUsed++;
    const unlocked = this.checkAchievements();
    this.save();
    return unlocked;
  }

  public recordWeaponMerged(): AchievementConfig[] {
    this.data.weaponsMerged++;
    const unlocked = this.checkAchievements();
    this.save();
    return unlocked;
  }

  // === PERMANENT UPGRADES ===
  public getLevel(id: UpgradeConfig['id']): number {
    return this.data.upgradeLevels[id] ?? 0;
  }

  public getBonus(id: UpgradeConfig['id']): number {
    const cfg = UPGRADES.find((u) => u.id === id);
    if (!cfg) return 0;
    return this.getLevel(id) * cfg.valuePerLevel;
  }

  public getUpgradeCost(cfg: UpgradeConfig): number {
    return cfg.baseCost + this.getLevel(cfg.id) * cfg.costStep;
  }

  public buyUpgrade(id: UpgradeConfig['id']): boolean {
    const cfg = UPGRADES.find((u) => u.id === id);
    if (!cfg) return false;
    const lv = this.getLevel(id);
    if (lv >= cfg.maxLevel) return false;
    const cost = this.getUpgradeCost(cfg);
    if (this.data.gems < cost) return false;

    this.data.gems -= cost;
    this.data.upgradeLevels[id] = lv + 1;
    this.save();
    return true;
  }

  // === ACHIEVEMENTS ===
  public getMetricValue(metric: AchievementConfig['metric']): number {
    switch (metric) {
      case 'totalKills':
        return this.data.totalKills;
      case 'bestCombo':
        return this.data.bestCombo;
      case 'victories':
        return this.data.victories;
      case 'bossKills':
        return this.data.bossKills;
      case 'bestScore':
        return this.data.bestScore;
      case 'bestFloor':
        return this.data.bestFloor;
      case 'unlockedHeroes':
        return this.data.unlockedHeroes.length;
      case 'skillsUsed':
        return this.data.skillsUsed;
      case 'unlockedPets':
        return this.data.unlockedPets.length;
      case 'weaponsMerged':
        return this.data.weaponsMerged;
      case 'codexWeapons':
        return this.data.codex.weapons.length;
      case 'gardenHarvests':
        return this.data.gardenHarvests;
      case 'totalRuns':
        return this.data.totalRuns;
      case 'bossRushBest':
        return this.data.modeRecords.boss_rush?.bestFloor ?? 0;
      case 'trialClears':
        return this.data.trialClears;
    }
  }

  public checkAchievements(): AchievementConfig[] {
    const newlyUnlocked: AchievementConfig[] = [];
    for (const ach of ACHIEVEMENTS) {
      if (this.data.unlockedAchievements.includes(ach.id)) continue;
      if (this.getMetricValue(ach.metric) >= ach.target) {
        this.data.unlockedAchievements.push(ach.id);
        this.data.gems += ach.rewardGems;
        newlyUnlocked.push(ach);
      }
    }
    if (newlyUnlocked.length > 0) {
      this.save();
    }
    return newlyUnlocked;
  }

  public bankProgress(
    deltaGems: number,
    deltaKills: number,
    deltaBossKills: number,
    floorReached: number,
    currentScore: number,
    maxCombo: number
  ): AchievementConfig[] {
    if (deltaGems > 0) this.data.gems += deltaGems;
    if (deltaKills > 0) this.data.totalKills += deltaKills;
    if (deltaBossKills > 0) this.data.bossKills += deltaBossKills;
    this.data.bestFloor = Math.max(this.data.bestFloor, floorReached);
    this.data.bestScore = Math.max(this.data.bestScore, currentScore);
    this.data.bestCombo = Math.max(this.data.bestCombo, maxCombo);
    const unlocked = this.checkAchievements();
    this.save();
    return unlocked;
  }

  public recordRun(params: {
    unbankedGems: number;
    unbankedKills: number;
    unbankedBossKills: number;
    heroName: string;
    modeId: string;
    modeName: string;
    floorReached: number;
    totalRunKills: number;
    score: number;
    maxCombo: number;
    victory: boolean;
  }): { rank: number; unlockedAchievements: AchievementConfig[] } {
    this.data.gems += Math.max(0, params.unbankedGems);
    this.data.totalKills += Math.max(0, params.unbankedKills);
    this.data.bossKills += Math.max(0, params.unbankedBossKills);
    if (params.victory) {
      this.data.victories += 1;
      if (params.modeId === 'trial') {
        this.data.trialClears += 1;
      }
    }
    if (params.modeId === 'daily') {
      this.data.dailyChallengeDate = getTodayDateKey();
    }

    const prevMode = this.data.modeRecords[params.modeId] ?? {
      bestFloor: 0,
      bestScore: 0,
      clears: 0
    };
    this.data.modeRecords[params.modeId] = {
      bestFloor: Math.max(prevMode.bestFloor, params.floorReached),
      bestScore: Math.max(prevMode.bestScore, params.score),
      clears: prevMode.clears + (params.victory ? 1 : 0)
    };

    this.data.bestFloor = Math.max(this.data.bestFloor, params.floorReached);
    this.data.bestScore = Math.max(this.data.bestScore, params.score);
    this.data.bestCombo = Math.max(this.data.bestCombo, params.maxCombo);
    this.data.totalRuns += 1;

    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}`;
    const entry: LeaderboardEntry = {
      score: params.score,
      heroName: params.heroName,
      modeName: params.modeName,
      floor: params.floorReached,
      kills: params.totalRunKills,
      maxCombo: params.maxCombo,
      victory: params.victory,
      date: dateStr
    };

    const nextBoard = [...this.data.leaderboard, entry].sort((a, b) => b.score - a.score);
    const rankIdx = nextBoard.indexOf(entry);
    this.data.leaderboard = nextBoard.slice(0, 5);

    const unlockedAchievements = this.checkAchievements();
    this.save();

    return {
      rank: rankIdx >= 0 && rankIdx < 5 ? rankIdx + 1 : 0,
      unlockedAchievements
    };
  }
}
