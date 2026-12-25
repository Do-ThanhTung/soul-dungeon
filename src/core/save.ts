import achievementsRaw from '../data/achievements.json';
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

export interface AchievementConfig {
  id: string;
  name: string;
  description: string;
  metric: 'totalKills' | 'bestCombo' | 'victories' | 'bossKills' | 'bestScore';
  target: number;
  rewardGems: number;
  color: string;
}

export interface LeaderboardEntry {
  score: number;
  heroName: string;
  floor: number;
  kills: number;
  maxCombo: number;
  victory: boolean;
  date: string;
}

export const UPGRADES: UpgradeConfig[] = upgradesRaw as UpgradeConfig[];
export const ACHIEVEMENTS: AchievementConfig[] = achievementsRaw as AchievementConfig[];

export interface SaveData {
  gems: number;
  upgradeLevels: Record<string, number>;
  unlockedHeroes: string[];
  bestFloor: number;
  bestScore: number;
  bestCombo: number;
  totalKills: number;
  bossKills: number;
  victories: number;
  totalRuns: number;
  selectedHeroId: string;
  audioVolume: number;
  audioMuted: boolean;
  leaderboard: LeaderboardEntry[];
  unlockedAchievements: string[];
}

const STORAGE_KEY = 'soul_dungeon_save_v1';

function defaultSave(): SaveData {
  return {
    gems: 30,
    upgradeLevels: {
      max_hp: 0,
      max_armor: 0,
      max_energy: 0,
      chest_luck: 0,
      start_coins: 0
    },
    unlockedHeroes: ['knight', 'rogue'],
    bestFloor: 0,
    bestScore: 0,
    bestCombo: 0,
    totalKills: 0,
    bossKills: 0,
    victories: 0,
    totalRuns: 0,
    selectedHeroId: 'knight',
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
  }

  private load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const base = defaultSave();
      const unlocked = Array.isArray(parsed.unlockedHeroes)
        ? Array.from(new Set([...base.unlockedHeroes, ...parsed.unlockedHeroes]))
        : base.unlockedHeroes;
      const selected =
        typeof parsed.selectedHeroId === 'string' && unlocked.includes(parsed.selectedHeroId)
          ? parsed.selectedHeroId
          : 'knight';
      const leaderboard = Array.isArray(parsed.leaderboard)
        ? parsed.leaderboard.slice(0, 5)
        : [];
      const unlockedAchievements = Array.isArray(parsed.unlockedAchievements)
        ? Array.from(new Set(parsed.unlockedAchievements))
        : [];

      return {
        gems: typeof parsed.gems === 'number' ? parsed.gems : base.gems,
        upgradeLevels: { ...base.upgradeLevels, ...(parsed.upgradeLevels ?? {}) },
        unlockedHeroes: unlocked,
        bestFloor: typeof parsed.bestFloor === 'number' ? parsed.bestFloor : 0,
        bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
        bestCombo: typeof parsed.bestCombo === 'number' ? parsed.bestCombo : 0,
        totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
        bossKills: typeof parsed.bossKills === 'number' ? parsed.bossKills : 0,
        victories: typeof parsed.victories === 'number' ? parsed.victories : 0,
        totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
        selectedHeroId: selected,
        audioVolume:
          typeof parsed.audioVolume === 'number'
            ? Math.max(0, Math.min(1, parsed.audioVolume))
            : base.audioVolume,
        audioMuted: typeof parsed.audioMuted === 'boolean' ? parsed.audioMuted : false,
        leaderboard,
        unlockedAchievements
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

  public resetSave(): void {
    this.data = defaultSave();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    this.save();
  }

  public setAudioSettings(volume: number, muted: boolean): void {
    this.data.audioVolume = Math.max(0, Math.min(1, volume));
    this.data.audioMuted = muted;
    this.save();
  }

  public isHeroUnlocked(heroId: string, unlockCost: number): boolean {
    return unlockCost <= 0 || this.data.unlockedHeroes.includes(heroId);
  }

  public unlockHero(heroId: string, unlockCost: number): boolean {
    if (this.isHeroUnlocked(heroId, unlockCost)) return true;
    if (this.data.gems < unlockCost) return false;
    this.data.gems -= unlockCost;
    this.data.unlockedHeroes.push(heroId);
    this.data.selectedHeroId = heroId;
    this.save();
    return true;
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

  /**
   * Auto-save progress mid-run (after clearing a room or floor) without double-counting later.
   */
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
    floorReached: number;
    totalRunKills: number;
    score: number;
    maxCombo: number;
    victory: boolean;
  }): { rank: number; unlockedAchievements: AchievementConfig[] } {
    this.data.gems += Math.max(0, params.unbankedGems);
    this.data.totalKills += Math.max(0, params.unbankedKills);
    this.data.bossKills += Math.max(0, params.unbankedBossKills);
    if (params.victory) this.data.victories += 1;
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
