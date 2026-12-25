import upgradesRaw from '../data/upgrades.json';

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

export const UPGRADES: UpgradeConfig[] = upgradesRaw as UpgradeConfig[];

export interface SaveData {
  gems: number;
  upgradeLevels: Record<string, number>;
  bestFloor: number;
  totalKills: number;
  totalRuns: number;
  selectedHeroId: string;
}

const STORAGE_KEY = 'soul_dungeon_save_v1';

function defaultSave(): SaveData {
  return {
    gems: 30, // Starter gems so players can test meta-upgrades immediately
    upgradeLevels: {
      max_hp: 0,
      max_armor: 0,
      max_energy: 0,
      chest_luck: 0,
      start_coins: 0
    },
    bestFloor: 0,
    totalKills: 0,
    totalRuns: 0,
    selectedHeroId: 'knight'
  };
}

export class SaveManager {
  public data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const base = defaultSave();
      return {
        gems: typeof parsed.gems === 'number' ? parsed.gems : base.gems,
        upgradeLevels: { ...base.upgradeLevels, ...(parsed.upgradeLevels ?? {}) },
        bestFloor: typeof parsed.bestFloor === 'number' ? parsed.bestFloor : 0,
        totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
        totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
        selectedHeroId:
          typeof parsed.selectedHeroId === 'string' ? parsed.selectedHeroId : 'knight'
      };
    } catch {
      return defaultSave();
    }
  }

  public save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / sandbox restrictions
    }
  }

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

  public recordRun(gemsEarned: number, floorReached: number, kills: number): void {
    this.data.gems += Math.max(0, gemsEarned);
    this.data.bestFloor = Math.max(this.data.bestFloor, floorReached);
    this.data.totalKills += Math.max(0, kills);
    this.data.totalRuns += 1;
    this.save();
  }
}
