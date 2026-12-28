import type { AssetManager } from '../core/assets';
import {
  drawAtlasFrame,
  drawAtlasFrameCentered,
  pickAtlasAnimFrame,
  pickAtlasEffectFrame
} from '../core/atlas';
import type { AudioManager } from '../core/audio';
import type { Camera } from '../core/camera';
import { circleOverlap, distSq, normalize } from '../core/collision';
import type { InputManager } from '../core/input';
import { generateRandomSeed } from '../core/random';
import type { AchievementConfig, SaveManager } from '../core/save';
import type { BuffConfig, Direction, Scene, Vec2 } from '../core/types';
import {
  MECHS,
  MOUNTS,
  getBossForFloor,
  getCharacterById,
  getChestWeaponChoices,
  getEnemyById,
  getHeroSkin,
  getModeById,
  getPetById,
  getPetSkin,
  getRandomBuffChoices,
  getRandomWeaponWeighted,
  getSpawnableEnemies,
  getWeaponById,
  withSelectedHeroSkill,
  type GameMode,
  type Weapon
} from '../data';
import { Boss, type BossCallbacks, type HazardTelegraph } from '../entities/boss';
import { BulletPool, type Bullet, type BulletTarget } from '../entities/bullet';
import { Enemy, EnemyPool } from '../entities/enemy';
import { EffectsPool } from '../entities/particle';
import { PetCompanion, type PetTarget } from '../entities/pet';
import {
  createPickup,
  renderPickups,
  updatePickups,
  type Pickup
} from '../entities/pickup';
import { Player, type MeleeSlash } from '../entities/player';
import type { Hud } from '../ui/hud';
import {
  generateDungeonFloor,
  getDirectionDelta,
  revealNeighbors,
  type DungeonFloorMap,
  type RoomNode
} from './dungeonMap';
import type { RunSummary } from './gameover';
import type { RunConfig } from './hub';
import { ArenaRoom } from './room';
import { purchaseShopItem, renderShopRoom } from './shop';

interface BlastRing {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

interface AutoTurret {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  fireTimer: number;
  mobile: boolean;
  spriteKey: string;
}

interface OrbitOrb {
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  fireTimer: number;
  deflectBullets: boolean;
  color: string;
}

interface GroundZone {
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  maxLife: number;
  tickAccum: number;
  color: string;
}

const MAX_ROOM_PICKUPS = 48;
const MAX_BLAST_RINGS = 16;
const MAX_LIGHTNING_ARCS = 24;
const COMBO_DURATION = 4.0;

export class DungeonScene implements Scene {
  private readonly assets: AssetManager;
  private readonly audio: AudioManager;
  private readonly camera: Camera;
  private readonly input: InputManager;
  private readonly hud: Hud;
  private readonly save: SaveManager;
  private readonly getFps: () => number;
  private readonly onRunEnd: (summary: RunSummary) => void;
  private readonly onActiveChanged?: (active: boolean) => void;
  private readonly onSkillCooldownChanged?: (ratio: number, secLeft: number) => void;

  private runConfig: RunConfig = {
    heroId: 'c00',
    skinId: 'skin_0',
    skillIndex: 0,
    petId: 'pet_name_0',
    petSkinId: 'default',
    mechId: null,
    mountId: null,
    modeId: 'classic',
    seed: generateRandomSeed(),
    modifiers: []
  };
  private mode: GameMode = getModeById('classic');

  private floorMap!: DungeonFloorMap;
  private currentCol = 2;
  private currentRow = 2;
  private currentNode!: RoomNode;
  private room!: ArenaRoom;

  private player!: Player;
  private pet: PetCompanion | null = null;
  private enemyPool = new EnemyPool(64);
  private enemies: Enemy[] = [];
  private boss: Boss | null = null;
  private turrets: AutoTurret[] = [];
  private orbs: OrbitOrb[] = [];
  private groundZones: GroundZone[] = [];
  private hazards: HazardTelegraph[] = [];
  private bullets = new BulletPool(420);
  private effects = new EffectsPool(260, 60, 24);
  private blastRings: BlastRing[] = [];
  private lightningArcs: LightningArc[] = [];

  private floor = 1;
  private trialWave = 1;
  private roomsClearedTotal = 0;
  private kills = 0;
  private bossKillsThisRun = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private bankedGems = 0;
  private bankedKills = 0;
  private bankedBossKills = 0;
  private unlockedAchievementsThisRun: AchievementConfig[] = [];
  private hurtVignetteTimer = 0;
  private roomFadeAlpha = 0;
  private trapCycleTime = 0;
  private trapHurtCooldown = 0;

  private paused = false;
  private runEnded = false;
  private doorCooldown = 0;
  private portalAnimTime = 0;
  private pendingBuffChoices: BuffConfig[] | null = null;
  private pendingWeaponChoices: Weapon[] | null = null;
  private batHealAccum = 0;
  private hitStopTimer = 0;
  private hitStopCooldown = 0;
  private playerDyingTimer = 0;

  constructor(
    assets: AssetManager,
    audio: AudioManager,
    camera: Camera,
    input: InputManager,
    hud: Hud,
    save: SaveManager,
    getFps: () => number,
    onRunEnd: (summary: RunSummary) => void,
    onActiveChanged?: (active: boolean) => void,
    onSkillCooldownChanged?: (ratio: number, secLeft: number) => void
  ) {
    this.assets = assets;
    this.audio = audio;
    this.camera = camera;
    this.input = input;
    this.hud = hud;
    this.save = save;
    this.getFps = getFps;
    this.onRunEnd = onRunEnd;
    this.onActiveChanged = onActiveChanged;
    this.onSkillCooldownChanged = onSkillCooldownChanged;

    // Lightweight QA inspection / stress-test hook (no overhead during normal play)
    (window as unknown as Record<string, unknown>).__soulQa = {
      getStats: () => ({
        fps: this.getFps(),
        enemies: this.enemies.length,
        bullets: this.bullets.activeCount,
        heroId: this.player?.config.id ?? '',
        skinAtlasUrl: this.player?.skinAtlasUrl ?? '',
        sheetLoaded: Boolean(this.player && this.assets.getAtlas(this.player.skinAtlasUrl)),
        weaponId: this.player?.activeWeapon.id ?? ''
      }),
      spawnStressTest: (enemyCount = 60, bulletCount = 320) => {
        if (!this.room || !this.player) return;
        const pool = getSpawnableEnemies(this.floor);
        const scales = this.getEffectiveScales();
        while (this.enemies.length < enemyCount) {
          const cfg = pool[this.enemies.length % pool.length];
          const rx = 28 + Math.random() * (this.room.width - 56);
          const ry = 28 + Math.random() * (this.room.height - 56);
          const e = this.enemyPool.acquire(cfg, rx, ry, this.floor, scales.hpScale, scales.dmgScale, scales.speedScale);
          if (!e) break;
          e.spawnTimer = 0;
          this.enemies.push(e);
        }
        for (let i = 0; i < bulletCount; i++) {
          const ang = (i / bulletCount) * Math.PI * 2;
          this.bullets.spawn({
            x: this.room.width / 2,
            y: this.room.height / 2,
            angle: ang,
            speed: 50 + (i % 5) * 14,
            radius: 2.5,
            damage: 1,
            knockback: 20,
            life: 2.5,
            color: i % 2 === 0 ? '#ffd166' : '#4cc9f0',
            owner: 'player',
            bounces: 2
          });
        }
      }
    };
  }

  private triggerHitStop(duration = 0.05): void {
    if (this.hitStopCooldown > 0) return;
    this.hitStopTimer = duration;
    this.hitStopCooldown = 0.1;
  }

  public setRunConfig(config: RunConfig): void {
    this.runConfig = config;
    this.mode = getModeById(config.modeId);
  }

  private hasModifier(id: string): boolean {
    return this.runConfig.modifiers.includes(id);
  }

  public enter(): void {
    this.input.clearAll();
    this.hud.setVisible(true);
    this.onActiveChanged?.(true);
    this.audio.setBgm('dungeon');
    this.resetRun();
  }

  public exit(): void {
    this.paused = false;
    this.input.clearAll();
    this.hud.setVisible(false);
    this.onActiveChanged?.(false);
    this.onSkillCooldownChanged?.(0, 0);
    this.bullets.clear();
    this.effects.clear();
    this.enemyPool.releaseAll();
    this.enemies.length = 0;
    this.blastRings.length = 0;
    this.lightningArcs.length = 0;
    this.hazards.length = 0;
    this.turrets.length = 0;
    this.orbs.length = 0;
    this.groundZones.length = 0;
    this.boss = null;
  }

  public resume(): void {
    this.paused = false;
    this.audio.play('ui_click');
  }

  public selectWeaponSlot(index: number): void {
    if (!this.player || !this.player.isAlive || this.paused || this.pendingBuffChoices || this.pendingWeaponChoices) return;
    if (this.player.selectWeaponSlot(index)) {
      this.audio.play('ui_click');
    }
  }

  public pickBuff(buff: BuffConfig): void {
    if (!this.pendingBuffChoices) return;
    this.player.applyBuff(buff);
    this.pendingBuffChoices = null;
    this.audio.play('skill');
    this.effects.burst(this.player.x, this.player.y, buff.color, 16, 75);
    this.hud.showBanner(`NHẬN BUFF: ${buff.name.toUpperCase()}`, 2.2, false);
  }

  public pickChestWeapon(weapon: Weapon): void {
    if (!this.pendingWeaponChoices) return;
    this.pendingWeaponChoices = null;
    this.save.recordCodex('weapons', weapon.id);
    const dropped = this.player.pickupWeapon(weapon);
    if (dropped) {
      this.pushPickup(createPickup('weapon', this.player.x, this.player.y + 8, 1, dropped));
    }
    this.audio.play('pickup');
    this.effects.burst(this.player.x, this.player.y, '#ffd166', 14, 70);
    this.hud.showBanner(`TRANG BỊ: ${weapon.name.toUpperCase()}`, 2.2, false);
  }

  public tryMergeWeapons(): void {
    if (!this.player || !this.player.canMergeHeldWeapons()) return;
    const upgraded = this.player.mergeHeldWeapons();
    if (!upgraded) return;
    this.save.recordCodex('weapons', upgraded.id);
    const unlocked = this.save.recordWeaponMerged();
    this.handleUnlockedAchievements(unlocked);
    this.audio.play('weapon_merge');
    this.camera.shake(3.4, 0.2);
    this.effects.burst(this.player.x, this.player.y, '#ffbe0b', 22, 95);
    this.hud.showBanner(`GHÉP THÀNH CÔNG: ${upgraded.name.toUpperCase()}!`, 2.8, false);
  }

  private handleUnlockedAchievements(list: AchievementConfig[]): void {
    if (list.length === 0) return;
    this.unlockedAchievementsThisRun.push(...list);
    this.audio.play('achievement');
    const first = list[0];
    this.hud.showBanner(`THÀNH TỰU: ${first.name.toUpperCase()} (+${first.rewardGems} GEM)`, 2.8, false);
  }

  public resetRun(): void {
    this.input.clearAll();
    this.paused = false;
    this.runEnded = false;
    this.pendingBuffChoices = null;
    this.pendingWeaponChoices = null;
    this.floor = 1;
    this.trialWave = 1;
    this.roomsClearedTotal = 0;
    this.kills = 0;
    this.bossKillsThisRun = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.bankedGems = 0;
    this.bankedKills = 0;
    this.bankedBossKills = 0;
    this.unlockedAchievementsThisRun = [];
    this.hurtVignetteTimer = 0;
    this.trapCycleTime = 0;
    this.trapHurtCooldown = 0;
    this.batHealAccum = 0;
    this.hitStopTimer = 0;
    this.hitStopCooldown = 0;
    this.playerDyingTimer = 0;

    const baseHeroCfg = getCharacterById(this.runConfig.heroId);
    const skillIdx =
      this.runConfig.skillIndex ?? this.save.getSelectedSkillIndex(baseHeroCfg.id);
    const heroCfg = withSelectedHeroSkill(baseHeroCfg, skillIdx);
    const heroSkin = getHeroSkin(heroCfg, this.runConfig.skinId);
    void this.assets.preloadAtlas(heroSkin.atlasUrl, true);

    const startWeapon = getWeaponById(heroCfg.startingWeaponId);
    this.save.recordCodex('weapons', startWeapon.id);
    this.player = new Player(
      heroCfg,
      startWeapon,
      152,
      104,
      heroSkin.spriteKey,
      heroSkin.atlasUrl
    );

    if (this.runConfig.bonusStartWeapon) {
      this.player.pickupWeapon(this.runConfig.bonusStartWeapon);
      this.player.selectWeaponSlot(0);
    }

    // Apply permanent Gem upgrades
    this.player.maxHp += this.save.getBonus('max_hp');
    this.player.hp = this.player.maxHp;
    this.player.maxArmor += this.save.getBonus('max_armor');
    this.player.armor = this.player.maxArmor;
    this.player.maxEnergy += this.save.getBonus('max_energy');
    this.player.energy = this.player.maxEnergy;
    this.player.coins = 14 + this.save.getBonus('start_coins');
    this.player.hpPotions += this.runConfig.bonusPotions ?? 0;
    this.player.energyPotions += this.runConfig.bonusPotions ?? 0;

    // Apply Garden harvested 1-run buffs
    const gardenBuffs = this.save.consumePendingGardenBuffs();
    for (const gb of gardenBuffs) {
      if (gb.effect === 'max_hp') {
        this.player.maxHp += gb.value;
        this.player.hp = this.player.maxHp;
      } else if (gb.effect === 'damage') {
        this.player.damageBonus += gb.value;
      }
    }

    // Equip Mech or Mount from Garage
    if (this.runConfig.mechId) {
      const m = MECHS.find((x) => x.id === this.runConfig.mechId);
      if (m) this.player.equipMech(m);
    } else if (this.runConfig.mountId) {
      const mt = MOUNTS.find((x) => x.id === this.runConfig.mountId);
      if (mt) this.player.equipMount(mt);
    }

    // Spawn Pet Companion (with real Soul Knight 8.9.0 pet atlas!)
    const petCfg = getPetById(this.runConfig.petId);
    const petSkin = getPetSkin(petCfg, this.runConfig.petSkinId);
    void this.assets.preloadAtlas(petSkin.atlasUrl, false);
    this.save.recordCodex('pets', petCfg.id);
    this.pet = new PetCompanion(petCfg, petSkin.spriteKey, 136, 112, petSkin.atlasUrl);

    // Apply Pet Passives
    if (petCfg.passiveId === 'speed_10') {
      this.player.speedMult += 0.1;
    } else if (petCfg.passiveId === 'melee_15') {
      this.player.meleeDamageMult += 0.15;
    }

    // Apply Mode Modifiers
    if (this.hasModifier('piercing_shots')) this.player.bonusPierce += 1;
    if (this.hasModifier('glass_cannon')) {
      this.player.damagePercentBonus += 0.35;
      this.player.extraDamageTaken += 1;
    }
    if (this.hasModifier('half_energy')) {
      this.player.energyCostMult = 0.6;
    }
    if (this.mode.noHpPotions) {
      this.player.hpPotions = 0;
    }

    this.enterFloor(1);
  }

  private getStageLabel(): string {
    if (this.mode.id === 'boss_rush') {
      return `BOSS ${this.floor}/${this.mode.floors}`;
    }
    if (this.mode.id === 'trial') {
      return `ĐỢT ${this.trialWave}/${this.mode.trialWaves ?? 3}`;
    }
    if (this.mode.id === 'endless') {
      return `VÔ TẬN ${this.floor}`;
    }
    const chapter = Math.floor((this.floor - 1) / 5) + 1;
    const sub = ((this.floor - 1) % 5) + 1;
    return `${chapter}-${sub}`;
  }

  private pushPickup(p: Pickup): void {
    const list = this.currentNode.pickups;
    if (list.length >= MAX_ROOM_PICKUPS) {
      const idx = list.findIndex((item) => item.kind !== 'weapon');
      if (idx >= 0) list.splice(idx, 1);
      else list.shift();
    }
    list.push(p);
  }

  private bankMidRunProgress(): void {
    const deltaGems = Math.max(0, this.player.gems - this.bankedGems);
    const deltaKills = Math.max(0, this.kills - this.bankedKills);
    const deltaBoss = Math.max(0, this.bossKillsThisRun - this.bankedBossKills);
    this.bankedGems += deltaGems;
    this.bankedKills += deltaKills;
    this.bankedBossKills += deltaBoss;

    const unlocked = this.save.bankProgress(
      deltaGems,
      deltaKills,
      deltaBoss,
      this.floor,
      this.score,
      this.maxCombo
    );
    this.handleUnlockedAchievements(unlocked);
  }

  private addKillScore(basePoints: number): void {
    this.combo++;
    this.comboTimer = COMBO_DURATION;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const mult = 1 + Math.min(20, this.combo - 1) * 0.15;
    this.score += Math.round(basePoints * this.floor * mult * this.mode.rewardMul);
  }

  private finishRun(victory: boolean): void {
    if (this.runEnded) return;
    this.runEnded = true;
    const baseVictoryGems = victory ? Math.round(120 * this.mode.rewardMul) : 0;
    if (victory) {
      this.score += Math.round(3500 * this.mode.rewardMul);
    }
    const totalGems = this.player.gems + baseVictoryGems;
    const unbankedGems = Math.max(0, totalGems - this.bankedGems);
    const unbankedKills = Math.max(0, this.kills - this.bankedKills);
    const unbankedBossKills = Math.max(0, this.bossKillsThisRun - this.bankedBossKills);

    const record = this.save.recordRun({
      unbankedGems,
      unbankedKills,
      unbankedBossKills,
      heroName: this.player.config.name,
      modeId: this.mode.id,
      modeName: this.mode.name,
      floorReached: this.floor,
      totalRunKills: this.kills,
      score: this.score,
      maxCombo: this.maxCombo,
      victory
    });
    const allUnlocked = [...this.unlockedAchievementsThisRun, ...record.unlockedAchievements];
    this.onRunEnd({
      victory,
      heroId: this.player.config.id,
      heroName: this.player.config.name,
      modeId: this.mode.id,
      modeName: this.mode.name,
      floor: this.floor,
      roomsCleared: this.roomsClearedTotal,
      kills: this.kills,
      gemsEarned: totalGems,
      score: this.score,
      maxCombo: this.maxCombo,
      leaderboardRank: record.rank,
      unlockedAchievements: allUnlocked.map((a) => `${a.name} (+${a.rewardGems} GEM)`),
      lastRunConfig: this.runConfig
    });
  }

  private enterFloor(floorNum: number): void {
    this.floor = floorNum;
    const shopPriceMult = this.hasModifier('inflated_shop') ? 1.4 : 1;
    this.floorMap = generateDungeonFloor(floorNum, this.runConfig.seed, this.mode, shopPriceMult);
    this.currentCol = this.floorMap.startCol;
    this.currentRow = this.floorMap.startRow;

    if (this.pet) {
      this.pet.reviveFull(136, 112);
    }

    const startNode = this.floorMap.grid[this.currentRow][this.currentCol]!;
    if (floorNum === 1 && this.mode.id !== 'trial' && !this.mode.bossOnly) {
      startNode.chest = { x: 116, y: 74, opened: false, isChoiceChest: true };
      startNode.statue = { x: 188, y: 74, used: false };
    }

    const bossCfg = getBossForFloor(floorNum);
    this.loadRoom(this.currentCol, this.currentRow);
    this.hud.showBanner(
      `${this.mode.name.toUpperCase()} ${this.getStageLabel()}: ${bossCfg.biome.toUpperCase()}`,
      2.4,
      false
    );
  }

  private loadRoom(col: number, row: number, enteredFrom?: Direction): void {
    const node = this.floorMap.grid[row]?.[col];
    if (!node) return;

    this.currentCol = col;
    this.currentRow = row;
    this.currentNode = node;
    this.roomFadeAlpha = 0.85;
    revealNeighbors(this.floorMap.grid, col, row);

    const layoutVar =
      node.kind === 'start' || node.kind === 'chest' || node.kind === 'boss' || node.kind === 'trial'
        ? 0
        : node.kind === 'shop' || node.kind === 'secret'
          ? -1
          : node.layoutVariant;

    this.room = new ArenaRoom(node.doors, layoutVar, 19, 13);
    this.room.cleared = node.cleared;
    this.room.locked = !node.cleared;
    this.room.snapDoorState();

    this.bullets.clear();
    this.blastRings.length = 0;
    this.lightningArcs.length = 0;
    this.hazards.length = 0;
    this.turrets.length = 0;
    this.orbs.length = 0;
    this.groundZones.length = 0;
    this.enemyPool.releaseAll();
    this.enemies = [];
    this.boss = null;
    this.doorCooldown = 0.45;

    const entry = this.room.getEntryPosition(enteredFrom);
    this.player.x = entry.x;
    this.player.y = entry.y;
    if (this.pet) {
      this.pet.x = entry.x - 12;
      this.pet.y = entry.y + 4;
    }
    this.camera.snapTo(this.player.x, this.player.y);

    if (!node.cleared) {
      if (node.kind === 'boss') {
        this.spawnBiomeBoss();
      } else if (node.kind === 'trial') {
        this.trialWave = 1;
        this.spawnRoomEnemies(5);
        this.hud.showBanner('THỬ THÁCH — ĐỢT 1/3! CẤM BÌNH MÁU!', 2.2, true);
      } else {
        this.audio.setBgm('dungeon');
        this.spawnRoomEnemies();
      }
    } else {
      this.audio.setBgm('dungeon');
      if (node.kind === 'secret') {
        this.hud.showBanner('PHÒNG ẨN! KHO BÁU BÍ MẬT!', 2.2, false);
      }
    }
  }

  private getEffectiveScales(): { hpScale: number; dmgScale: number; speedScale: number } {
    const endlessBoost =
      this.mode.id === 'endless' ? 1 + Math.floor((this.floor - 1) / 5) * 0.35 : 1;
    return {
      hpScale: this.mode.enemyHpScale * endlessBoost,
      dmgScale: this.mode.enemyDamageScale * (1 + Math.floor((this.floor - 1) / 5) * 0.18),
      speedScale: this.hasModifier('fast_enemies') ? 1.25 : 1
    };
  }

  private spawnBiomeBoss(): void {
    const bossCfg = getBossForFloor(this.floor);
    this.save.recordCodex('bosses', bossCfg.id);
    const c = this.room.getCenter();
    const scales = this.getEffectiveScales();
    this.boss = new Boss(bossCfg, c.x, c.y, this.floor, scales.hpScale, scales.dmgScale);
    this.audio.setBgm('boss');
    this.audio.play('boss_roar');
    this.camera.shake(4.0, 0.25);
    this.hud.showBanner(`BOSS XUẤT HIỆN: ${bossCfg.name.toUpperCase()}!`, 2.4, true);
  }

  private spawnRoomEnemies(overrideCount?: number): void {
    const pool = getSpawnableEnemies(this.floor);
    const spawnPoints = this.room.getEnemySpawnPoints(this.player.x, this.player.y);
    const swarmMult = this.hasModifier('double_swarm') ? 1.35 : 1;
    const baseCount =
      overrideCount ?? Math.round((4 + Math.floor(Math.random() * 2) + Math.min(4, this.floor - 1)) * swarmMult);
    const count = Math.min(24, baseCount);
    const scales = this.getEffectiveScales();

    for (let i = 0; i < count; i++) {
      const cfg = pool[Math.floor(Math.random() * pool.length)];
      this.save.recordCodex('enemies', cfg.id);
      const pt = spawnPoints[i % spawnPoints.length];
      const jitterX = i >= spawnPoints.length ? (Math.random() - 0.5) * 24 : 0;
      const jitterY = i >= spawnPoints.length ? (Math.random() - 0.5) * 20 : 0;
      const e = this.enemyPool.acquire(
        cfg,
        pt.x + jitterX,
        pt.y + jitterY,
        this.floor,
        scales.hpScale,
        scales.dmgScale,
        scales.speedScale
      );
      if (e) this.enemies.push(e);
    }

    if (!overrideCount) {
      this.hud.showBanner('QUÁI XUẤT HIỆN — CỬA ĐÃ KHÓA!', 1.8, true);
    }
  }

  private spawnRoomClearReward(node: RoomNode): void {
    const cx = this.room.width / 2;
    const cy = this.room.height / 2;
    const roll = Math.random();
    if (roll < 0.44) {
      node.chest = { x: cx, y: cy, opened: false, isChoiceChest: true };
      this.hud.showBanner('PHÒNG CLEAR! THƯỞNG: RƯƠNG CHỌN 1/3 VŨ KHÍ [E]', 2.5, false);
    } else if (roll < 0.74) {
      node.vending = { x: cx, y: cy, cost: 12, used: false };
      this.hud.showBanner('PHÒNG CLEAR! THƯỞNG: MÁY BÁN NƯỚC [E]', 2.5, false);
    } else {
      node.statue = { x: cx, y: cy, used: false };
      this.hud.showBanner('PHÒNG CLEAR! THƯỞNG: TƯỢNG BUFF [E]', 2.5, false);
    }
  }

  private getRoomLabel(node: RoomNode): string {
    switch (node.kind) {
      case 'start':
        return 'XUẤT PHÁT';
      case 'chest':
        return 'PHÒNG RƯƠNG';
      case 'boss':
        return node.cleared ? 'CỔNG KẾT THÚC' : 'PHÒNG BOSS';
      case 'shop':
        return 'CỬA HÀNG';
      case 'statue':
        return 'TƯỢNG BUFF';
      case 'vending':
        return 'MÁY BÁN NƯỚC';
      case 'trial':
        return 'PHÒNG THỬ THÁCH';
      case 'secret':
        return 'PHÒNG ẨN';
      default:
        return node.cleared ? 'ĐÃ CLEAR' : 'CHIẾN ĐẤU';
    }
  }

  private getSecretWallPos(dir: Direction): Vec2 {
    const cx = this.room.width / 2;
    const cy = this.room.height / 2;
    switch (dir) {
      case 'n':
        return { x: cx, y: 14 };
      case 's':
        return { x: cx, y: this.room.height - 14 };
      case 'w':
        return { x: 14, y: cy };
      case 'e':
        return { x: this.room.width - 14, y: cy };
    }
  }

  private damageSecretWall(x: number, y: number, dmg: number): void {
    const sw = this.currentNode.secretWall;
    if (!sw || sw.broken) return;
    const pos = this.getSecretWallPos(sw.dir);
    if (distSq(x, y, pos.x, pos.y) <= 28 * 28) {
      sw.hp -= dmg;
      this.effects.burst(pos.x, pos.y, '#ffbe0b', 6, 55);
      if (sw.hp <= 0) {
        sw.broken = true;
        this.currentNode.doors[sw.dir] = true;
        const secretNode = this.floorMap.grid[sw.targetRow]?.[sw.targetCol];
        if (secretNode) secretNode.revealed = true;
        this.room = new ArenaRoom(this.currentNode.doors, this.currentNode.layoutVariant, 19, 13);
        this.room.cleared = this.currentNode.cleared;
        this.room.locked = !this.currentNode.cleared;
        this.audio.play('explode');
        this.camera.shake(4.5, 0.25);
        this.hud.showBanner('TƯỜNG VỠ! ĐÃ MỞ LỐI VÀO PHÒNG ẨN!', 2.6, false);
      }
    }
  }

  private getBossCallbacks(): BossCallbacks {
    return {
      onPhaseChange: (boss, newPhase) => {
        this.audio.play('boss_roar');
        this.camera.shake(newPhase === 3 ? 6.5 : 5.0, 0.35);
        this.effects.burst(boss.x, boss.y, newPhase === 3 ? '#ff006e' : '#ff4d6d', 26, 105);
        this.hud.showBanner(
          `${boss.config.name.toUpperCase()} — PHASE ${newPhase}!`,
          2.5,
          true
        );
      },
      onSpawnHazard: (hazard) => {
        this.hazards.push(hazard);
      },
      onShake: (intensity, duration) => {
        this.camera.shake(intensity, duration);
      },
      onDotTick: (boss, dmg, color) => {
        this.effects.spawnDamageText(boss.x, boss.y - 8, `${dmg}`, color);
      }
    };
  }

  private damagePlayer(amount: number, knockX: number, knockY: number): void {
    const res = this.player.takeDamage(amount, knockX, knockY);
    if (!res.hit) return;

    if (res.mechDestroyed) {
      this.audio.play('mech_boom');
      this.triggerExplosion(this.player.x, this.player.y, 58, 22, true, false, '#ff9f1c');
      this.hud.showBanner('MECH PHÁT NỔ! THOÁT HIỂM AN TOÀN!', 2.2, true);
      return;
    }
    if (res.mountLost) {
      this.audio.play('player_hurt');
      this.effects.burst(this.player.x, this.player.y, '#ffd166', 12, 70);
      this.hud.showBanner('BỊ HẤT XUỐNG THÚ CƯỠI!', 1.8, true);
      return;
    }

    // Phoenix Pet passive: revive once per floor with 1 HP (disabled in Hardcore!)
    if (
      this.player.hp <= 0 &&
      this.mode.id !== 'hardcore' &&
      this.pet &&
      this.pet.config.passiveId === 'revive_once' &&
      !this.pet.phoenixUsedThisFloor
    ) {
      this.pet.phoenixUsedThisFloor = true;
      this.player.hp = 1;
      this.player.invulnTimer = 2.0;
      this.player.triggerSquash(0.8, 1.26);
      this.bullets.clearEnemyBulletsAround(this.player.x, this.player.y, 90);
      this.audio.play('unlock');
      this.effects.burst(this.player.x, this.player.y, '#ff6d00', 26, 100);
      this.hud.showBanner('PHƯỢNG HOÀNG TÁI SINH (+1 HP)!', 2.4, false);
      return;
    }

    this.hurtVignetteTimer = 0.24;
    this.triggerHitStop(0.05);
    this.audio.play('player_hurt');
    this.camera.shake(6.5, 0.22);
    this.effects.burst(this.player.x, this.player.y, '#ef476f', 10, 80);
    this.effects.spawnDamageText(this.player.x, this.player.y, `-${amount}`, '#ff4d6d');
    if (!this.player.isAlive && this.playerDyingTimer <= 0) {
      this.playerDyingTimer = 0.42;
      this.player.deathFadeTimer = 0;
      this.effects.burst(this.player.x, this.player.y, '#ff4d6d', 24, 95);
    }
  }

  private triggerChainLightning(
    originX: number,
    originY: number,
    jumps: number,
    range: number,
    baseDamage: number,
    initialHitId: number
  ): void {
    if (jumps <= 0) return;
    const visited = new Set<number>([initialHitId]);
    let curX = originX;
    let curY = originY;
    const shockDmg = Math.max(2, Math.round(baseDamage * 0.65));

    for (let step = 0; step < jumps; step++) {
      let bestDistSq = range * range;
      let targetEnemyIdx = -1;
      let targetBoss = false;

      if (this.boss && this.boss.isActive && !visited.has(this.boss.id)) {
        const d = distSq(curX, curY, this.boss.x, this.boss.y);
        if (d < bestDistSq) {
          bestDistSq = d;
          targetBoss = true;
        }
      }

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.isActive || visited.has(e.id)) continue;
        const d = distSq(curX, curY, e.x, e.y);
        if (d < bestDistSq) {
          bestDistSq = d;
          targetEnemyIdx = i;
          targetBoss = false;
        }
      }

      if (targetBoss && this.boss) {
        visited.add(this.boss.id);
        this.lightningArcs.push({ x1: curX, y1: curY, x2: this.boss.x, y2: this.boss.y, life: 0.16, maxLife: 0.16 });
        curX = this.boss.x;
        curY = this.boss.y;
        this.effects.burst(curX, curY, '#00f5d4', 5, 55);
        this.effects.spawnDamageText(curX, curY - 4, `${shockDmg}⚡`, '#00f5d4');
        if (this.boss.takeDamage(shockDmg, this.getBossCallbacks())) {
          this.handleBossKilled();
          break;
        }
      } else if (targetEnemyIdx >= 0) {
        const e = this.enemies[targetEnemyIdx];
        visited.add(e.id);
        this.lightningArcs.push({ x1: curX, y1: curY, x2: e.x, y2: e.y, life: 0.16, maxLife: 0.16 });
        curX = e.x;
        curY = e.y;
        this.effects.burst(curX, curY, '#00f5d4', 5, 55);
        this.effects.spawnDamageText(curX, curY - 4, `${shockDmg}⚡`, '#00f5d4');
        if (e.takeDamage(shockDmg, 0, 0)) {
          this.handleEnemyKilled(targetEnemyIdx);
        }
      } else {
        break;
      }
    }
  }

  private findNearestTargetFrom(ox: number, oy: number, maxRange = 220): Vec2 | null {
    let bestDistSq = maxRange * maxRange;
    let best: Vec2 | null = null;
    if (this.boss && this.boss.isActive) {
      const d = distSq(ox, oy, this.boss.x, this.boss.y);
      if (d < bestDistSq) {
        bestDistSq = d;
        best = { x: this.boss.x, y: this.boss.y };
      }
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.isActive) continue;
      const d = distSq(ox, oy, e.x, e.y);
      if (d < bestDistSq) {
        bestDistSq = d;
        best = { x: e.x, y: e.y };
      }
    }
    return best;
  }

  private triggerExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    harmEnemies: boolean,
    harmPlayer: boolean,
    color = '#ff9f1c'
  ): void {
    this.audio.play('explode');
    this.camera.shake(4.5, 0.22);
    this.effects.burst(x, y, color, 18, 95);
    this.blastRings.push({ x, y, radius, color, life: 0.25, maxLife: 0.25 });
    this.damageSecretWall(x, y, damage);

    if (harmEnemies) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.isActive) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= radius + e.radius) {
          const dir = normalize(e.x - x, e.y - y);
          const killed = e.takeDamage(damage, dir.x * 130, dir.y * 130);
          this.effects.spawnDamageText(e.x, e.y, `${damage}`, color);
          if (killed) this.handleEnemyKilled(i);
        }
      }

      if (this.boss && this.boss.isActive) {
        const d = Math.hypot(this.boss.x - x, this.boss.y - y);
        if (d <= radius + this.boss.radius) {
          const killed = this.boss.takeDamage(damage, this.getBossCallbacks());
          this.effects.spawnDamageText(this.boss.x, this.boss.y, `${damage}`, color);
          if (killed) this.handleBossKilled();
        }
      }
    }

    if (harmPlayer) {
      const d = Math.hypot(this.player.x - x, this.player.y - y);
      if (d <= radius + this.player.radius) {
        const dir = normalize(this.player.x - x, this.player.y - y);
        this.damagePlayer(damage, dir.x * 140, dir.y * 140);
      }
    }
  }

  private handleMeleeSlash(slash: MeleeSlash): void {
    this.damageSecretWall(
      slash.x + Math.cos(slash.angle) * slash.range * 0.7,
      slash.y + Math.sin(slash.angle) * slash.range * 0.7,
      slash.damage
    );

    if (slash.destroysEnemyBullets) {
      for (let i = 0; i < this.bullets.items.length; i++) {
        const b = this.bullets.items[i];
        if (!b.active || b.owner !== 'enemy') continue;
        const dx = b.x - slash.x;
        const dy = b.y - slash.y;
        if (Math.hypot(dx, dy) <= slash.range + b.radius) {
          let diff = Math.atan2(dy, dx) - slash.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= slash.arcRad / 2 + 0.15) {
            b.active = false;
            this.effects.burst(b.x, b.y, '#caf0f8', 4, 45);
          }
        }
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.isActive) continue;
      const dx = e.x - slash.x;
      const dy = e.y - slash.y;
      if (Math.hypot(dx, dy) <= slash.range + e.radius) {
        let diff = Math.atan2(dy, dx) - slash.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= slash.arcRad / 2 + 0.25) {
          const dir = normalize(dx, dy);
          if (slash.freezeDuration > 0) e.applyFreeze(slash.freezeDuration);
          if (slash.stunDuration > 0) e.applyStun(slash.stunDuration);
          if (slash.poisonDps > 0) e.applyPoison(slash.poisonDps, slash.poisonDuration);
          if (slash.burnDps > 0) e.applyBurn(slash.burnDps, slash.burnDuration);

          const killed = e.takeDamage(slash.damage, dir.x * slash.knockback, dir.y * slash.knockback);
          this.effects.burst(e.x, e.y, slash.color, 6, 60);
          this.effects.spawnDamageText(
            e.x,
            e.y,
            slash.isCrit ? `${slash.damage}!` : `${slash.damage}`,
            slash.color
          );
          if (slash.chainLightning > 0) {
            this.triggerChainLightning(e.x, e.y, slash.chainLightning, slash.chainRange, slash.damage, e.id);
          }
          if (killed) {
            if (slash.lifesteal > 0 && Math.random() < slash.lifesteal && this.player.hp < this.player.maxHp) {
              this.player.hp++;
              this.effects.spawnDamageText(this.player.x, this.player.y - 8, '+1 HP', '#80ed99');
            }
            this.handleEnemyKilled(i);
          } else {
            this.audio.play('hit');
          }
        }
      }
    }

    if (this.boss && this.boss.isActive) {
      const dx = this.boss.x - slash.x;
      const dy = this.boss.y - slash.y;
      if (Math.hypot(dx, dy) <= slash.range + this.boss.radius) {
        let diff = Math.atan2(dy, dx) - slash.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= slash.arcRad / 2 + 0.25) {
          if (slash.freezeDuration > 0) this.boss.applyFreeze(slash.freezeDuration);
          if (slash.stunDuration > 0) this.boss.applyStun(slash.stunDuration);
          if (slash.poisonDps > 0) this.boss.applyPoison(slash.poisonDps, slash.poisonDuration);
          if (slash.burnDps > 0) this.boss.applyBurn(slash.burnDps, slash.burnDuration);
          const killed = this.boss.takeDamage(slash.damage, this.getBossCallbacks());
          this.effects.burst(this.boss.x, this.boss.y, slash.color, 6, 60);
          this.effects.spawnDamageText(
            this.boss.x,
            this.boss.y,
            slash.isCrit ? `${slash.damage}!` : `${slash.damage}`,
            slash.color
          );
          if (slash.chainLightning > 0) {
            this.triggerChainLightning(this.boss.x, this.boss.y, slash.chainLightning, slash.chainRange, slash.damage, this.boss.id);
          }
          if (killed) this.handleBossKilled();
          else this.audio.play('hit');
        }
      }
    }
  }

  private handleEnemyKilled(index: number): void {
    const e = this.enemies[index];
    if (!e) return;
    this.enemies.splice(index, 1);
    const ex = e.x;
    const ey = e.y;
    const cfg = e.config;
    const scaledDmg = e.scaledDamage;
    this.enemyPool.release(e);

    this.kills++;
    this.addKillScore(100);
    if (this.player.onEnemyKilled()) {
      this.effects.spawnDamageText(this.player.x, this.player.y - 8, '+1 HP', '#80ed99');
    }
    this.audio.play('enemy_die');
    this.camera.shake(2.4, 0.12);
    this.effects.spawnDeathGhost(ex, ey, cfg.spriteKey, 16);
    this.effects.spawnDust(ex, ey + 4, 5);
    this.effects.burst(ex, ey, '#52b788', 12, 72);

    const coins = Math.max(1, cfg.coinDrop + (this.hasModifier('double_swarm') ? 1 : 0));
    for (let c = 0; c < coins; c++) {
      this.pushPickup(createPickup('coin', ex, ey, 1));
    }
    this.pushPickup(createPickup('energy', ex, ey, cfg.energyDrop));

    const dropRoll = Math.random();
    if (dropRoll < 0.05) {
      this.pushPickup(createPickup('key', ex, ey, 1));
    } else if (dropRoll < 0.09 && !this.mode.noHpPotions) {
      this.pushPickup(createPickup('hp_potion', ex, ey, 1));
    } else if (dropRoll < 0.12) {
      this.pushPickup(createPickup('energy_potion', ex, ey, 1));
    } else if (dropRoll < 0.17) {
      const rw = getRandomWeaponWeighted(this.floor, this.save.getBonus('chest_luck'));
      this.pushPickup(createPickup('weapon', ex, ey, 1, rw));
    }

    if (cfg.behavior === 'exploder' || this.hasModifier('explosive_foes')) {
      this.triggerExplosion(
        ex,
        ey,
        cfg.explodeRadius ?? 30,
        cfg.behavior === 'exploder' ? scaledDmg : 1,
        true,
        true,
        '#ff6d00'
      );
    }
  }

  private handleBossKilled(): void {
    if (!this.boss) return;
    const bx = this.boss.x;
    const by = this.boss.y;
    const cfg = this.boss.config;
    this.boss = null;
    this.hazards.length = 0;
    this.bullets.clear();
    this.kills++;
    this.bossKillsThisRun++;
    this.addKillScore(1500);
    this.audio.setBgm('dungeon');

    this.audio.play('explode');
    this.camera.shake(6.0, 0.4);
    this.effects.spawnDeathGhost(bx, by, cfg.spriteKey, 32);
    this.effects.burst(bx, by, cfg.accentColor, 34, 115);

    const gemAmt = Math.round(cfg.gemReward * this.mode.rewardMul);
    this.pushPickup(createPickup('gem', bx - 10, by, gemAmt));
    for (let i = 0; i < 8; i++) {
      this.pushPickup(createPickup('coin', bx, by, Math.ceil(cfg.coinReward / 8)));
    }
    const luckBonus = this.save.getBonus('chest_luck');
    const bossWeapon = getRandomWeaponWeighted(this.floor + 2, 0.25 + luckBonus, this.player.weapons.map((w) => w.id));
    this.pushPickup(createPickup('weapon', bx + 16, by + 12, 1, bossWeapon));
  }

  private collectPickup(p: Pickup): void {
    const glowColor =
      p.kind === 'gem'
        ? '#c77dff'
        : p.kind === 'energy' || p.kind === 'energy_potion'
          ? '#4cc9f0'
          : p.kind === 'hp_potion'
            ? '#ef476f'
            : '#ffd166';
    this.effects.spawnPickupGlow(p.x, p.y, glowColor);
    this.player.triggerSquash(1.08, 0.93);

    if (p.kind === 'coin') {
      this.player.coins += p.value;
      this.score += 10 * p.value;
      this.audio.play('pickup');
    } else if (p.kind === 'energy') {
      this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + p.value);
      this.audio.play('pickup');
    } else if (p.kind === 'gem') {
      const impBonus = this.pet?.config.passiveId === 'gem_bonus_20' ? 1.2 : 1;
      const gained = Math.max(1, Math.round(p.value * impBonus * this.mode.rewardMul));
      this.player.gems += gained;
      this.score += 50 * gained;
      this.audio.play('pickup');
    } else if (p.kind === 'key') {
      this.player.keys += p.value;
      this.audio.play('pickup');
      this.effects.spawnDamageText(this.player.x, this.player.y - 6, '+1 CHÌA KHÓA', '#ffbe0b');
    } else if (p.kind === 'hp_potion') {
      if (!this.mode.noHpPotions) {
        this.player.hpPotions += 1;
        this.audio.play('pickup');
        this.effects.spawnDamageText(this.player.x, this.player.y - 6, '+1 BÌNH HP', '#ef476f');
      }
    } else if (p.kind === 'energy_potion') {
      this.player.energyPotions += 1;
      this.audio.play('pickup');
      this.effects.spawnDamageText(this.player.x, this.player.y - 6, '+1 BÌNH NL', '#4cc9f0');
    }
  }

  private tryInteract(): boolean {
    const node = this.currentNode;

    // 1. Portal to next floor OR Victory
    if (node.hasPortal && node.cleared) {
      const center = this.room.getCenter();
      if (distSq(this.player.x, this.player.y, center.x, center.y) <= 28 * 28) {
        this.audio.play('portal');
        if (this.mode.floors > 0 && this.floor >= this.mode.floors) {
          this.finishRun(true);
        } else {
          if (this.mode.healBetweenBosses) {
            const heal = Math.max(1, Math.round(this.player.maxHp * this.mode.healBetweenBosses));
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
            this.hud.showBanner(`HỒI +${heal} HP TRƯỚC BOSS TIẾP THEO!`, 1.8, false);
          }
          this.enterFloor(this.floor + 1);
        }
        return true;
      }
    }

    // 2. Shop room items
    if (node.kind === 'shop' && node.shopItems.length > 0) {
      for (const item of node.shopItems) {
        if (item.sold) continue;
        if (distSq(this.player.x, this.player.y, item.x, item.y) <= 26 * 26) {
          const res = purchaseShopItem(item, this.player);
          if (res.ok) {
            this.audio.play('buy');
            this.effects.burst(item.x, item.y, '#ffd166', 12, 65);
            if (item.weapon) this.save.recordCodex('weapons', item.weapon.id);
            if (res.droppedWeapon) {
              this.pushPickup(createPickup('weapon', this.player.x, this.player.y + 8, 1, res.droppedWeapon));
            }
          } else {
            this.audio.play('ui_click');
          }
          this.hud.showBanner(res.message, 1.8, !res.ok);
          return true;
        }
      }
    }

    // 3. Blood Altar (trade 2 HP -> +40 GEM)
    if (node.altar && !node.altar.used) {
      if (distSq(this.player.x, this.player.y, node.altar.x, node.altar.y) <= 28 * 28) {
        if (this.player.hp <= 2) {
          this.hud.showBanner('CẦN TRÊN 2 HP ĐỂ HIẾN TẾ BÀN THỜ!', 1.8, true);
          return true;
        }
        this.player.hp -= 2;
        const gemGain = Math.round(45 * this.mode.rewardMul);
        this.player.gems += gemGain;
        node.altar.used = true;
        this.audio.play('altar');
        this.effects.burst(node.altar.x, node.altar.y, '#d90429', 18, 75);
        this.hud.showBanner(`BÀN THỜ HUYẾT TẾ: -2 HP → +${gemGain} GEM!`, 2.2, false);
        return true;
      }
    }

    // 4. Buff Statue
    if (node.statue && !node.statue.used) {
      if (distSq(this.player.x, this.player.y, node.statue.x, node.statue.y) <= 28 * 28) {
        node.statue.used = true;
        this.audio.play('skill');
        const ownedIds = this.player.buffs.map((b) => b.id);
        this.pendingBuffChoices = getRandomBuffChoices(3, ownedIds);
        return true;
      }
    }

    // 5. Vending Machine
    if (node.vending && !node.vending.used) {
      if (distSq(this.player.x, this.player.y, node.vending.x, node.vending.y) <= 28 * 28) {
        if (this.player.coins < node.vending.cost) {
          this.audio.play('ui_click');
          this.hud.showBanner(`CẦN ${node.vending.cost} COIN ĐỂ MUA NƯỚC!`, 1.6, true);
          return true;
        }
        this.player.coins -= node.vending.cost;
        node.vending.used = true;
        this.audio.play('buy');
        this.effects.burst(node.vending.x, node.vending.y, '#4cc9f0', 14, 70);

        const drinkRoll = Math.random();
        if (drinkRoll < 0.4 && !this.mode.noHpPotions) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 3);
          this.player.hpPotions += 1;
          this.hud.showBanner('MÁY BÁN NƯỚC: +3 HP & +1 BÌNH HP', 2.2, false);
        } else if (drinkRoll < 0.75) {
          this.player.maxArmor += 1;
          this.player.armor = this.player.maxArmor;
          this.player.energy = this.player.maxEnergy;
          this.hud.showBanner('MÁY BÁN NƯỚC: +1 MAX ARM & FULL NL', 2.2, false);
        } else {
          this.player.fireRateMult += 0.12;
          this.hud.showBanner('MÁY BÁN NƯỚC: CÀ PHÊ (+12% TỐC ĐỘ BẮN)', 2.2, false);
        }
        return true;
      }
    }

    // 6. Weapon Chest (1-of-3 choice!)
    if (node.chest && !node.chest.opened) {
      if (distSq(this.player.x, this.player.y, node.chest.x, node.chest.y) <= 28 * 28) {
        node.chest.opened = true;
        this.audio.play('chest_open');
        this.effects.burst(node.chest.x, node.chest.y, '#ffd166', 16, 70);
        const ownedIds = this.player.weapons.map((w) => w.id);
        const seasonBonus = this.mode.id === 'season' ? 0.28 : 0;
        const luckBonus = this.save.getBonus('chest_luck') + seasonBonus;
        this.pendingWeaponChoices = getChestWeaponChoices(3, this.floor, luckBonus, ownedIds);
        return true;
      }
    }

    // 7. Nearest Floor Weapon Pickup
    let nearestIdx = -1;
    let bestDistSq = 28 * 28;
    for (let i = 0; i < node.pickups.length; i++) {
      const p = node.pickups[i];
      if (p.kind !== 'weapon' || !p.weapon) continue;
      const d = distSq(this.player.x, this.player.y, p.x, p.y);
      if (d < bestDistSq) {
        bestDistSq = d;
        nearestIdx = i;
      }
    }

    if (nearestIdx >= 0) {
      const picked = node.pickups[nearestIdx];
      const newWeapon = picked.weapon!;
      node.pickups.splice(nearestIdx, 1);
      this.save.recordCodex('weapons', newWeapon.id);
      const dropped = this.player.pickupWeapon(newWeapon);
      if (dropped) {
        this.pushPickup(createPickup('weapon', this.player.x, this.player.y + 6, 1, dropped));
      }
      this.audio.play('pickup');
      this.effects.spawnDamageText(this.player.x, this.player.y - 6, newWeapon.name, '#ffd166');
      return true;
    }

    return false;
  }

  public update(dt: number): void {
    this.portalAnimTime += dt;

    if (this.pendingBuffChoices) {
      if (this.input.consumePress('Digit1') && this.pendingBuffChoices[0]) this.pickBuff(this.pendingBuffChoices[0]);
      else if (this.input.consumePress('Digit2') && this.pendingBuffChoices[1]) this.pickBuff(this.pendingBuffChoices[1]);
      else if (this.input.consumePress('Digit3') && this.pendingBuffChoices[2]) this.pickBuff(this.pendingBuffChoices[2]);
      this.updateHud(dt);
      this.input.endFrame();
      return;
    }

    if (this.pendingWeaponChoices) {
      if (this.input.consumePress('Digit1') && this.pendingWeaponChoices[0]) this.pickChestWeapon(this.pendingWeaponChoices[0]);
      else if (this.input.consumePress('Digit2') && this.pendingWeaponChoices[1]) this.pickChestWeapon(this.pendingWeaponChoices[1]);
      else if (this.input.consumePress('Digit3') && this.pendingWeaponChoices[2]) this.pickChestWeapon(this.pendingWeaponChoices[2]);
      this.updateHud(dt);
      this.input.endFrame();
      return;
    }

    if (this.input.consumePress('Escape') && this.player.isAlive) {
      this.paused = !this.paused;
      this.audio.play('ui_click');
    }

    // Player death animation: play('dead') + 0.4s fade + burst particles before GameOver
    if (!this.player.isAlive) {
      if (this.playerDyingTimer <= 0 && !this.runEnded) {
        this.playerDyingTimer = 0.42;
        this.player.deathFadeTimer = 0;
        this.effects.burst(this.player.x, this.player.y, '#ff4d6d', 24, 95);
      }
      this.playerDyingTimer -= dt;
      this.room.update(dt);
      this.player.update(dt, { x: 0, y: 0 }, null);
      this.effects.update(dt);
      this.camera.update(dt, this.player.x, this.player.y);
      this.updateHud(dt);
      if (this.playerDyingTimer <= 0) {
        this.finishRun(false);
      }
      this.input.endFrame();
      return;
    }

    if (this.paused) {
      this.updateHud(dt);
      this.input.endFrame();
      return;
    }

    this.room.update(dt);
    this.hitStopCooldown = Math.max(0, this.hitStopCooldown - dt);
    if (this.hitStopTimer > 0) {
      // Freeze combat simulation for 0.05s hit-stop while camera shake & render stay 60 FPS!
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.camera.update(dt, this.player.x, this.player.y);
      this.updateHud(dt);
      this.input.endFrame();
      return;
    }

    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this.roomFadeAlpha = Math.max(0, this.roomFadeAlpha - dt * 3.4);
    this.hurtVignetteTimer = Math.max(0, this.hurtVignetteTimer - dt);
    this.trapCycleTime += dt;
    this.trapHurtCooldown = Math.max(0, this.trapHurtCooldown - dt);

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 0;
    }

    const moveVec = this.input.getMoveVector();
    const aimWorld: Vec2 | null = this.input.usingTouch
      ? this.findNearestTargetFrom(this.player.x, this.player.y, 210)
      : this.camera.screenToWorld(this.input.mouseScreen.x, this.input.mouseScreen.y);

    this.player.update(dt, moveVec, aimWorld);
    if (this.player.emittedDust) {
      this.effects.spawnDust(this.player.x, this.player.y + 5, this.player.dashTimer > 0 ? 4 : 2);
    }
    this.room.resolveCircleCollision(this.player, this.player.radius);

    // Sync Mobile Skill Cooldown Ring
    const cdRatio =
      this.player.skillCooldown > 0
        ? this.player.skillCooldown / Math.max(0.1, this.player.skillMaxCooldown)
        : 0;
    this.onSkillCooldownChanged?.(cdRatio, this.player.skillCooldown);

    // Hero Skill (Space)
    if (this.input.consumePress('Space')) {
      const res = this.player.tryUseSkill(moveVec, this.bullets);
      if (res.used) {
        this.audio.playSkillBehavior(res.behavior);
        this.camera.shake(2.4, 0.14);
        this.effects.burst(this.player.x, this.player.y, res.color, 16, 75);
        this.effects.spawnDamageText(this.player.x, this.player.y - 6, res.label, res.color);
        this.handleUnlockedAchievements(this.save.recordSkillUsed());

        if (res.clearBulletsRadius) {
          this.bullets.clearEnemyBulletsAround(this.player.x, this.player.y, res.clearBulletsRadius);
        }

        if (res.spawnTurrets) {
          for (let i = 0; i < res.spawnTurrets; i++) {
            const off = (i === 0 ? -12 : 12);
            this.turrets.push({
              x: this.player.x + off,
              y: this.player.y,
              life: this.player.config.skill.duration,
              maxLife: this.player.config.skill.duration,
              fireTimer: 0.15,
              mobile: false,
              spriteKey: 'prop_turret'
            });
          }
        }

        if (res.spawnSkeletons) {
          for (let i = 0; i < res.spawnSkeletons; i++) {
            this.turrets.push({
              x: this.player.x + (i === 0 ? -14 : 14),
              y: this.player.y + 4,
              life: this.player.config.skill.duration,
              maxLife: this.player.config.skill.duration,
              fireTimer: 0.2,
              mobile: true,
              spriteKey: 'prop_skeleton_ally'
            });
          }
        }

        if (res.spawnFlasks) {
          for (let i = 0; i < res.spawnFlasks; i++) {
            const ang = this.player.aimAngle + (i - 1) * 0.35;
            const tx = Math.max(24, Math.min(this.room.width - 24, this.player.x + Math.cos(ang) * 58));
            const ty = Math.max(24, Math.min(this.room.height - 24, this.player.y + Math.sin(ang) * 58));
            this.triggerExplosion(tx, ty, 28, 8 + this.player.damageBonus, true, false, '#8ac926');
            this.groundZones.push({
              x: tx,
              y: ty,
              radius: 26,
              dps: 6 + this.player.damageBonus,
              life: 4.0,
              maxLife: 4.0,
              tickAccum: 0,
              color: '#8ac926'
            });
          }
        }

        if (res.spawnOrbs) {
          this.orbs.length = 0;
          for (let i = 0; i < res.spawnOrbs.count; i++) {
            this.orbs.push({
              angle: (i / res.spawnOrbs.count) * Math.PI * 2,
              radius: 22,
              life: res.spawnOrbs.duration,
              maxLife: res.spawnOrbs.duration,
              fireTimer: 0.25 + i * 0.12,
              deflectBullets: res.spawnOrbs.deflectBullets,
              color: res.spawnOrbs.color
            });
          }
        }

        if (res.rootEnemies) {
          const r = res.rootEnemies.radius;
          this.blastRings.push({ x: this.player.x, y: this.player.y, radius: r, color: '#52b788', life: 0.35, maxLife: 0.35 });
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (!e.isActive) continue;
            if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= r) {
              e.applyRoot(res.rootEnemies.duration);
              if (e.takeDamage(res.rootEnemies.damage, 0, 0)) {
                this.handleEnemyKilled(i);
              }
            }
          }
          if (this.boss && this.boss.isActive && Math.hypot(this.boss.x - this.player.x, this.boss.y - this.player.y) <= r) {
            this.boss.applyRoot(res.rootEnemies.duration);
            if (this.boss.takeDamage(res.rootEnemies.damage, this.getBossCallbacks())) {
              this.handleBossKilled();
            }
          }
        }
      }
    }

    // Potions (1/2) & Weapon Merge (F)
    if (this.input.consumePress('Digit1')) {
      if (this.mode.noHpPotions) {
        this.hud.showBanner('CHẾ ĐỘ THỬ THÁCH CẤM DÙNG BÌNH MÁU!', 1.5, true);
      } else if (this.player.useHpPotion()) {
        this.audio.play('pickup');
        this.effects.spawnDamageText(this.player.x, this.player.y - 4, '+3 HP', '#ef476f');
      }
    }
    if (this.input.consumePress('Digit2')) {
      if (this.player.useEnergyPotion()) {
        this.audio.play('pickup');
        this.effects.spawnDamageText(this.player.x, this.player.y - 4, '+60 NL', '#4cc9f0');
      }
    }
    if (this.input.consumePress('KeyF')) {
      this.tryMergeWeapons();
    }

    // Mouse Wheel weapon swap
    if (this.input.consumePress('WheelSwap')) {
      if (this.player.swapWeapon()) {
        this.audio.play('ui_click');
        this.effects.spawnDamageText(this.player.x, this.player.y - 6, this.player.activeWeapon.name, '#ffd166');
      }
    }

    if (this.input.consumePress('KeyE')) {
      if (!this.tryInteract()) {
        if (this.player.swapWeapon()) {
          this.audio.play('ui_click');
          this.effects.spawnDamageText(this.player.x, this.player.y - 6, this.player.activeWeapon.name, '#ffd166');
        }
      }
    }

    if (this.input.isFiring()) {
      const result = this.player.tryFire(this.bullets);
      if (result.fired) {
        this.audio.play(result.isMelee ? 'melee' : 'shoot');
        if (this.player.emittedShell) {
          this.effects.spawnShell(this.player.x, this.player.y, this.player.aimAngle);
          this.player.emittedShell = false;
        }
        if (result.shake > 0) this.camera.shake(result.shake, 0.1);
        for (const sl of result.slashes) {
          this.handleMeleeSlash(sl);
        }
      }
    }

    // Update Orbiting Orbs (Wizard Arcane Orbs & Taoist Deflecting Spirit Swords)
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.life -= dt;
      if (orb.life <= 0) {
        this.orbs.splice(i, 1);
        continue;
      }
      orb.angle += dt * (orb.deflectBullets ? 4.8 : 3.2);
      const ox = this.player.x + Math.cos(orb.angle) * orb.radius;
      const oy = this.player.y + Math.sin(orb.angle) * orb.radius;

      if (orb.deflectBullets) {
        // Taoist sword reflects enemy bullets & damages nearby foes
        for (let bIdx = 0; bIdx < this.bullets.items.length; bIdx++) {
          const b = this.bullets.items[bIdx];
          if (!b.active || b.owner !== 'enemy') continue;
          if (distSq(ox, oy, b.x, b.y) <= 12 * 12) {
            b.owner = 'player';
            b.vx = -b.vx * 1.4;
            b.vy = -b.vy * 1.4;
            b.color = '#4cc9f0';
            b.damage = Math.max(4, b.damage * 2);
            this.effects.burst(ox, oy, '#4cc9f0', 4, 45);
          }
        }
      }

      orb.fireTimer -= dt;
      if (orb.fireTimer <= 0) {
        const target = this.findNearestTargetFrom(ox, oy, orb.deflectBullets ? 40 : 185);
        if (target) {
          orb.fireTimer = orb.deflectBullets ? 0.35 : 0.65;
          const ang = Math.atan2(target.y - oy, target.x - ox);
          this.bullets.spawn({
            x: ox,
            y: oy,
            angle: ang,
            speed: 245,
            radius: 2.6,
            damage: 5 + Math.floor(this.player.damageBonus / 2),
            knockback: 35,
            life: orb.deflectBullets ? 0.25 : 0.9,
            color: orb.color,
            owner: 'player'
          });
        }
      }
    }

    // Update Auto-Turrets & Necromancer Skeletons
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.effects.burst(t.x, t.y, '#ff9f1c', 8, 50);
        this.turrets.splice(i, 1);
        continue;
      }
      if (t.mobile) {
        const dx = this.player.x - t.x;
        const dy = this.player.y - t.y;
        if (Math.hypot(dx, dy) > 36) {
          const d = normalize(dx, dy);
          t.x += d.x * 76 * dt;
          t.y += d.y * 76 * dt;
          this.room.resolveCircleCollision(t, 5);
        }
      }
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        const target = this.findNearestTargetFrom(t.x, t.y, 195);
        if (target) {
          t.fireTimer = t.mobile ? 0.45 : 0.34;
          const ang = Math.atan2(target.y - t.y, target.x - t.x);
          this.bullets.spawn({
            x: t.x + Math.cos(ang) * 7,
            y: t.y + Math.sin(ang) * 7,
            angle: ang,
            speed: 245,
            radius: 2.4,
            damage: 4 + Math.floor(this.player.damageBonus / 2),
            knockback: 35,
            life: 1.0,
            color: t.mobile ? '#00f5d4' : '#ff9f1c',
            owner: 'player'
          });
          this.audio.play('shoot');
        }
      }
    }

    // Update Ground DoT Zones (Alchemist Acid Puddles & Void Railgun Trail)
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const gz = this.groundZones[i];
      gz.life -= dt;
      if (gz.life <= 0) {
        this.groundZones.splice(i, 1);
        continue;
      }
      gz.tickAccum += dt;
      if (gz.tickAccum >= 0.45) {
        gz.tickAccum -= 0.45;
        const dmg = Math.max(1, Math.round(gz.dps * 0.45));
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (!e.isActive) continue;
          if (Math.hypot(e.x - gz.x, e.y - gz.y) <= gz.radius + e.radius) {
            this.effects.spawnDamageText(e.x, e.y - 4, `${dmg}`, gz.color);
            if (e.takeDamage(dmg, 0, 0)) this.handleEnemyKilled(j);
          }
        }
        if (this.boss && this.boss.isActive && Math.hypot(this.boss.x - gz.x, this.boss.y - gz.y) <= gz.radius + this.boss.radius) {
          this.effects.spawnDamageText(this.boss.x, this.boss.y - 4, `${dmg}`, gz.color);
          if (this.boss.takeDamage(dmg, this.getBossCallbacks())) this.handleBossKilled();
        }
      }
    }

    // Update Spike Traps (active 0.9s out of every 2.4s)
    const spikesActive = (this.trapCycleTime % 2.4) > 1.5;
    if (spikesActive && this.trapHurtCooldown <= 0 && this.currentNode.traps.length > 0) {
      for (const tr of this.currentNode.traps) {
        if (distSq(this.player.x, this.player.y, tr.x, tr.y) <= 10 * 10) {
          this.trapHurtCooldown = 0.85;
          this.audio.play('trap');
          this.damagePlayer(1, 0, 0);
          break;
        }
      }
    }

    // Update Pet Companion
    if (this.pet) {
      const petTargets: PetTarget[] = this.enemies.map((e, idx) => ({
        x: e.x,
        y: e.y,
        isActive: e.isActive,
        takeDamage: (dmg: number) => {
          this.effects.spawnDamageText(e.x, e.y - 4, `${dmg}`, '#f4a261');
          if (e.takeDamage(dmg, 0, 0)) this.handleEnemyKilled(idx);
        }
      }));
      if (this.boss && this.boss.isActive) {
        const bRef = this.boss;
        petTargets.push({
          x: bRef.x,
          y: bRef.y,
          isActive: bRef.isActive,
          takeDamage: (dmg: number) => {
            this.effects.spawnDamageText(bRef.x, bRef.y - 4, `${dmg}`, '#f4a261');
            if (bRef.takeDamage(dmg, this.getBossCallbacks())) this.handleBossKilled();
          }
        });
      }
      this.pet.update(
        dt,
        this.player.x,
        this.player.y,
        petTargets,
        this.currentNode.pickups,
        this.bullets,
        (p) => this.collectPickup(p),
        () => this.audio.play('pet_bark')
      );
      this.room.resolveCircleCollision(this.pet, 5);
    }

    // Enemy Time Scale (Elf Focus bullet-time!)
    const enemyTimeScale = this.player.isFocusSlow ? 0.48 : 1;
    const enemyDt = dt * enemyTimeScale;
    const enemyTargetX = this.player.isStealthed ? this.room.width / 2 : this.player.x;
    const enemyTargetY = this.player.isStealthed ? this.room.height / 2 : this.player.y;
    const enemyBulletSpeedMult = this.hasModifier('piercing_shots') ? 1.2 : 1;

    // Update Boss
    if (this.boss && this.boss.isAlive) {
      this.boss.update(enemyDt, enemyTargetX, enemyTargetY, this.bullets, this.getBossCallbacks());
      this.room.resolveCircleCollision(this.boss, this.boss.radius);

      if (
        this.boss.isActive &&
        this.boss.contactTimer <= 0 &&
        circleOverlap(this.boss.x, this.boss.y, this.boss.radius, this.player.x, this.player.y, this.player.radius)
      ) {
        const dir = normalize(this.player.x - this.boss.x, this.player.y - this.boss.y);
        this.boss.contactTimer = 0.8;
        this.damagePlayer(this.boss.scaledContactDamage, dir.x * 140, dir.y * 140);
      }
    }

    // Boss AoE Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.timer -= enemyDt;
      if (hz.timer <= 0) {
        this.hazards.splice(i, 1);
        this.triggerExplosion(hz.x, hz.y, hz.radius, hz.damage, false, true, hz.color);
      }
    }

    // Update Enemies
    const spawnedQueue: Array<{ id: string; x: number; y: number }> = [];
    const scales = this.getEffectiveScales();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.update(
        enemyDt,
        enemyTargetX,
        enemyTargetY,
        this.bullets,
        {
          onSummon: (enemyId, x, y) => {
            if (this.enemies.length + spawnedQueue.length < 36) {
              spawnedQueue.push({ id: enemyId, x, y });
            }
          },
          onExplode: (x, y, radius, damage) => {
            this.triggerExplosion(x, y, radius, damage, true, true, '#ff6d00');
          },
          onDotTick: (eRef, dmg, col) => {
            this.effects.spawnDamageText(eRef.x, eRef.y - 4, `${dmg}`, col);
          }
        },
        enemyBulletSpeedMult
      );

      if (!enemy.isAlive) {
        this.handleEnemyKilled(i);
        continue;
      }

      this.room.resolveCircleCollision(enemy, enemy.radius, Boolean(enemy.config.flying));
    }

    for (const s of spawnedQueue) {
      const cfg = getEnemyById(s.id);
      const summoned = this.enemyPool.acquire(
        cfg,
        s.x,
        s.y,
        this.floor,
        scales.hpScale,
        scales.dmgScale,
        scales.speedScale
      );
      if (summoned) {
        this.room.resolveCircleCollision(summoned, summoned.radius, Boolean(cfg.flying));
        this.enemies.push(summoned);
        this.effects.burst(s.x, s.y, '#c77dff', 8, 50);
      }
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (!a.isActive) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (!b.isActive) continue;
        if (circleOverlap(a.x, a.y, a.radius, b.x, b.y, b.radius)) {
          const push = normalize(b.x - a.x || 0.1, b.y - a.y || 0.1);
          const sep = 26 * dt;
          a.x -= push.x * sep;
          a.y -= push.y * sep;
          b.x += push.x * sep;
          b.y += push.y * sep;
        }
      }

      if (
        a.contactTimer <= 0 &&
        circleOverlap(a.x, a.y, a.radius, this.player.x, this.player.y, this.player.radius)
      ) {
        const dir = normalize(this.player.x - a.x, this.player.y - a.y);
        a.contactTimer = a.config.attackCooldown;
        this.damagePlayer(a.scaledContactDamage, dir.x * 110, dir.y * 110);
      }
    }

    // Update Bullets
    const bulletTargets: BulletTarget[] = this.boss ? [...this.enemies, this.boss] : this.enemies;
    this.bullets.update(
      dt,
      (x, y, r) => this.room.isBulletBlocked(x, y, r),
      bulletTargets,
      (b: Bullet) => {
        if (b.owner === 'player') {
          this.damageSecretWall(b.prevX, b.prevY, b.damage);
        }
        if (b.explosiveRadius > 0) {
          this.triggerExplosion(
            b.prevX,
            b.prevY,
            b.explosiveRadius,
            b.damage,
            b.owner === 'player',
            b.owner === 'enemy',
            b.color
          );
        } else {
          this.effects.burst(b.prevX, b.prevY, b.color, 4, 42);
        }
      },
      enemyTimeScale
    );

    // Bullet collisions + Void Trail + Swordmaster V-wave bullet clearing
    for (let i = 0; i < this.bullets.items.length; i++) {
      const b = this.bullets.items[i];
      if (!b.active) continue;

      if (b.owner === 'player' && b.leavesVoidTrail && Math.random() < 0.25 && this.groundZones.length < 18) {
        this.groundZones.push({
          x: b.x,
          y: b.y,
          radius: 12,
          dps: 5,
          life: 1.4,
          maxLife: 1.4,
          tickAccum: 0,
          color: '#c77dff'
        });
      }

      if (b.owner === 'player' && b.destroysEnemyBullets) {
        this.bullets.clearEnemyBulletsAround(b.x, b.y, b.radius + 7);
      }

      if (b.owner === 'player') {
        if (
          this.boss &&
          this.boss.isActive &&
          !b.hitIds.has(this.boss.id) &&
          circleOverlap(b.x, b.y, b.radius, this.boss.x, this.boss.y, this.boss.radius)
        ) {
          b.hitIds.add(this.boss.id);
          if (b.freezeDuration > 0) this.boss.applyFreeze(b.freezeDuration);
          if (b.stunDuration > 0) this.boss.applyStun(b.stunDuration);
          if (b.poisonDps > 0) this.boss.applyPoison(b.poisonDps, b.poisonDuration);
          if (b.burnDps > 0) this.boss.applyBurn(b.burnDps, b.burnDuration);

          if (b.isBatHeal) {
            this.batHealAccum += b.damage;
            if (this.batHealAccum >= 12 && this.player.hp < this.player.maxHp) {
              this.batHealAccum -= 12;
              this.player.hp++;
              this.effects.spawnDamageText(this.player.x, this.player.y - 8, '+1 HP', '#80ed99');
            }
          }

          if (b.explosiveRadius > 0) {
            b.active = false;
            this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage, true, false, b.color);
          } else {
            const killed = this.boss.takeDamage(b.damage, this.getBossCallbacks());
            this.triggerHitStop(0.05);
            this.effects.burst(b.x, b.y, b.color, 6, 55);
            this.effects.spawnDamageText(
              this.boss.x,
              this.boss.y,
              b.isCrit ? `${b.damage}!` : `${b.damage}`,
              b.isCrit ? '#ffbe0b' : '#ffffff'
            );
            if (b.chainLightning > 0) {
              this.triggerChainLightning(this.boss.x, this.boss.y, b.chainLightning, b.chainRange, b.damage, this.boss.id);
            }
            if (killed) this.handleBossKilled();
            else this.audio.play('hit');
            if (b.pierceLeft > 0) b.pierceLeft--;
            else b.active = false;
          }
        }

        if (b.active) {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (!e.isActive || b.hitIds.has(e.id)) continue;
            if (circleOverlap(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
              b.hitIds.add(e.id);
              if (b.freezeDuration > 0) e.applyFreeze(b.freezeDuration);
              if (b.stunDuration > 0) e.applyStun(b.stunDuration);
              if (b.slowAmount > 0) e.applySlow(b.slowAmount, b.slowDuration);
              if (b.poisonDps > 0) e.applyPoison(b.poisonDps, b.poisonDuration);
              if (b.burnDps > 0) e.applyBurn(b.burnDps, b.burnDuration);

              if (b.isBatHeal) {
                this.batHealAccum += b.damage;
                if (this.batHealAccum >= 12 && this.player.hp < this.player.maxHp) {
                  this.batHealAccum -= 12;
                  this.player.hp++;
                  this.effects.spawnDamageText(this.player.x, this.player.y - 8, '+1 HP', '#80ed99');
                }
              }

              if (b.explosiveRadius > 0) {
                b.active = false;
                this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage, true, false, b.color);
                break;
              }

              const dir = normalize(b.vx, b.vy);
              const killed = e.takeDamage(b.damage, dir.x * b.knockback, dir.y * b.knockback);
              this.triggerHitStop(0.05);
              this.effects.burst(b.x, b.y, b.color, 5, 52);
              this.effects.spawnDamageText(
                e.x,
                e.y,
                b.isCrit ? `${b.damage}!` : `${b.damage}`,
                b.isCrit ? '#ffbe0b' : '#ffffff'
              );
              if (b.chainLightning > 0) {
                this.triggerChainLightning(e.x, e.y, b.chainLightning, b.chainRange, b.damage, e.id);
              }
              if (killed) this.handleEnemyKilled(j);
              else this.audio.play('hit');

              if (b.pierceLeft > 0) b.pierceLeft--;
              else {
                b.active = false;
                break;
              }
            }
          }
        }
      } else {
        // Enemy bullet hits Pet
        if (this.pet && this.pet.isAlive && circleOverlap(b.x, b.y, b.radius, this.pet.x, this.pet.y, 6)) {
          b.active = false;
          if (!this.pet.tryBlockBullet()) {
            this.pet.takeDamage(1);
          } else {
            this.effects.burst(this.pet.x, this.pet.y, '#4cc9f0', 8, 55);
          }
          continue;
        }
        // Enemy bullet hits Player (check Robot Pet shield passive first!)
        if (circleOverlap(b.x, b.y, b.radius, this.player.x, this.player.y, this.player.radius)) {
          b.active = false;
          if (this.pet && this.pet.tryBlockBullet()) {
            this.effects.burst(this.player.x, this.player.y, '#4cc9f0', 10, 65);
            this.effects.spawnDamageText(this.player.x, this.player.y - 6, 'CHẮN ĐẠN!', '#4cc9f0');
            continue;
          }
          const dir = normalize(b.vx, b.vy);
          this.damagePlayer(b.damage, dir.x * b.knockback, dir.y * b.knockback);
        }
      }
    }

    updatePickups(
      this.currentNode.pickups,
      dt,
      this.player.x,
      this.player.y,
      (p) => this.collectPickup(p),
      this.pet?.config.passiveId === 'gem_magnet'
    );

    // Check Room Clear / Trial Wave Progression
    const activeHostiles = this.enemies.length + (this.boss && this.boss.isAlive ? 1 : 0);
    if (!this.room.cleared && activeHostiles === 0) {
      if (this.currentNode.kind === 'trial' && this.trialWave < (this.mode.trialWaves ?? 3)) {
        this.trialWave++;
        this.audio.play('room_clear');
        this.spawnRoomEnemies(5 + this.trialWave * 2);
        this.hud.showBanner(`THỬ THÁCH — ĐỢT ${this.trialWave}/${this.mode.trialWaves ?? 3}!`, 2.2, true);
      } else {
        this.room.cleared = true;
        this.room.locked = false;
        this.currentNode.cleared = true;
        this.roomsClearedTotal++;
        const clearGems = Math.round(12 * this.mode.rewardMul);
        this.player.gems += clearGems;
        this.score += Math.round(250 * this.floor * this.mode.rewardMul);
        this.audio.play('room_clear');

        if (this.currentNode.kind === 'trial') {
          this.currentNode.hasPortal = true;
          this.hud.showBanner('HOÀN THÀNH 3 ĐỢT THỬ THÁCH! VÀO CỔNG [E] NHẬN THƯỞNG LỚN!', 3.6, false);
        } else if (this.currentNode.hasPortal || this.currentNode.kind === 'boss') {
          this.currentNode.hasPortal = true;
          const isFinal = this.mode.floors > 0 && this.floor >= this.mode.floors;
          const msg = isFinal
            ? 'CHIẾN THẮNG! BƯỚC VÀO CỔNG [E] ĐỂ KẾT THÚC!'
            : `ĐÃ MỞ CỔNG [E] — SANG TẦNG ${this.floor + 1}!`;
          this.hud.showBanner(msg, 3.4, false);
        } else {
          this.spawnRoomClearReward(this.currentNode);
        }
        this.bankMidRunProgress();
      }
    }

    if (this.room.cleared && this.doorCooldown <= 0) {
      const dir = this.room.getTouchedDoorDirection(this.player.x, this.player.y, this.player.radius);
      if (dir) {
        const { dc, dr, opp } = getDirectionDelta(dir);
        const nextCol = this.currentCol + dc;
        const nextRow = this.currentRow + dr;
        if (this.floorMap.grid[nextRow]?.[nextCol]) {
          this.loadRoom(nextCol, nextRow, opp);
        }
      }
    }

    if (this.blastRings.length > MAX_BLAST_RINGS) {
      this.blastRings.splice(0, this.blastRings.length - MAX_BLAST_RINGS);
    }
    for (let i = this.blastRings.length - 1; i >= 0; i--) {
      this.blastRings[i].life -= dt;
      if (this.blastRings[i].life <= 0) this.blastRings.splice(i, 1);
    }

    if (this.lightningArcs.length > MAX_LIGHTNING_ARCS) {
      this.lightningArcs.splice(0, this.lightningArcs.length - MAX_LIGHTNING_ARCS);
    }
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    let camTargetX = this.player.x;
    let camTargetY = this.player.y;
    if (aimWorld && !this.input.usingTouch) {
      camTargetX += Math.max(-24, Math.min(24, (aimWorld.x - this.player.x) * 0.16));
      camTargetY += Math.max(-18, Math.min(18, (aimWorld.y - this.player.y) * 0.16));
    }
    this.camera.update(dt, camTargetX, camTargetY);

    this.effects.update(dt);
    this.updateHud(dt);
    this.input.endFrame();
  }

  private updateHud(dt: number): void {
    const bossCfg = getBossForFloor(this.floor);
    this.hud.update(dt, {
      player: this.player,
      pet: this.pet,
      boss: this.boss,
      seed: this.runConfig.seed,
      floor: this.floor,
      stageLabel: this.getStageLabel(),
      modeName: this.mode.name,
      modifiers: this.runConfig.modifiers,
      biomeName: bossCfg.biome,
      roomLabel: this.getRoomLabel(this.currentNode),
      enemiesAlive: this.enemies.length + (this.boss && this.boss.isAlive ? 1 : 0),
      roomCleared: this.room.cleared,
      roomsClearedTotal: this.roomsClearedTotal,
      fps: this.getFps(),
      bulletCount: this.bullets.activeCount,
      kills: this.kills,
      score: this.score,
      combo: this.combo,
      hurtVignette: this.hurtVignetteTimer > 0,
      paused: this.paused,
      dead: false,
      buffChoices: this.pendingBuffChoices,
      weaponChoices: this.pendingWeaponChoices,
      map: this.floorMap,
      currentCol: this.currentCol,
      currentRow: this.currentRow
    });
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0c14';
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    this.camera.applyTransform(ctx);
    this.room.render(ctx, this.assets);

    // Biome tint
    if (this.floor % 5 === 2) {
      ctx.fillStyle = 'rgba(180, 45, 20, 0.08)';
      ctx.fillRect(0, 0, this.room.width, this.room.height);
    } else if (this.floor % 5 === 3) {
      ctx.fillStyle = 'rgba(40, 140, 210, 0.08)';
      ctx.fillRect(0, 0, this.room.width, this.room.height);
    } else if (this.floor % 5 === 4 || this.floor % 5 === 0) {
      ctx.fillStyle = 'rgba(90, 24, 154, 0.1)';
      ctx.fillRect(0, 0, this.room.width, this.room.height);
    }

    // Cracked Secret Wall hint
    if (this.currentNode.secretWall && !this.currentNode.secretWall.broken) {
      const pos = this.getSecretWallPos(this.currentNode.secretWall.dir);
      ctx.strokeStyle = '#ffbe0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pos.x - 5, pos.y - 4);
      ctx.lineTo(pos.x, pos.y);
      ctx.lineTo(pos.x + 4, pos.y + 5);
      ctx.moveTo(pos.x + 3, pos.y - 4);
      ctx.lineTo(pos.x - 2, pos.y + 3);
      ctx.stroke();
    }

    // Spike Traps
    const spikesActive = (this.trapCycleTime % 2.4) > 1.5;
    for (const tr of this.currentNode.traps) {
      ctx.fillStyle = '#252136';
      ctx.fillRect(tr.x - 7, tr.y - 7, 14, 14);
      ctx.strokeStyle = spikesActive ? '#ef476f' : '#4a4e69';
      ctx.strokeRect(tr.x - 7, tr.y - 7, 14, 14);
      ctx.fillStyle = spikesActive ? '#edf2f4' : '#3b354f';
      const sz = spikesActive ? 3 : 1;
      ctx.fillRect(tr.x - 4, tr.y - 4, sz, sz);
      ctx.fillRect(tr.x + 2, tr.y - 4, sz, sz);
      ctx.fillRect(tr.x - 4, tr.y + 2, sz, sz);
      ctx.fillRect(tr.x + 2, tr.y + 2, sz, sz);
    }

    // Ground DoT Zones (Acid / Void)
    for (const gz of this.groundZones) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, (gz.life / gz.maxLife) * 0.45);
      ctx.fillStyle = gz.color;
      ctx.beginPath();
      ctx.arc(gz.x, gz.y, gz.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.currentNode.kind === 'shop') {
      renderShopRoom(ctx, this.currentNode.shopItems, this.assets, this.player.x, this.player.y);
    }

    // Portal
    if (this.currentNode.hasPortal && this.currentNode.cleared) {
      const c = this.room.getCenter();
      const pulse = Math.sin(this.portalAnimTime * 5) * 2;
      const isFinal = this.mode.floors > 0 && this.floor >= this.mode.floors;
      ctx.fillStyle = 'rgba(114, 9, 183, 0.35)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 16 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isFinal ? '#80ed99' : '#c77dff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 12 + pulse * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#4cc9f0';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      ctx.fill();

      if (distSq(this.player.x, this.player.y, c.x, c.y) <= 34 * 34) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(isFinal ? '[E] CHIẾN THẮNG!' : `[E] SANG TẦNG ${this.floor + 1}`, Math.round(c.x), Math.round(c.y) - 18);
      }
    }

    // Chest
    if (this.currentNode.chest) {
      const ch = this.currentNode.chest;
      const sprite = this.assets.get(ch.opened ? 'prop_chest_open' : 'prop_chest_closed');
      const cx = Math.round(ch.x);
      const cy = Math.round(ch.y);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(cx - 6, cy + 5, 12, 3);
      if (sprite) ctx.drawImage(sprite, cx - 8, cy - 8, 16, 16);
      if (!ch.opened && distSq(this.player.x, this.player.y, ch.x, ch.y) <= 32 * 32) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('[E] RƯƠNG CHỌN 1/3', cx, cy - 11);
      }
    }

    // Blood Altar
    if (this.currentNode.altar) {
      const al = this.currentNode.altar;
      const sp = this.assets.get('prop_altar');
      const ax = Math.round(al.x);
      const ay = Math.round(al.y);
      if (sp) ctx.drawImage(sp, ax - 8, ay - 8, 16, 16);
      if (!al.used && distSq(this.player.x, this.player.y, al.x, al.y) <= 32 * 32) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff4d6d';
        ctx.fillText('[E] BÀN THỜ (-2 HP → +GEM)', ax, ay - 11);
      }
    }

    if (this.currentNode.vending) {
      const vm = this.currentNode.vending;
      const sprite = this.assets.get('prop_vending');
      const vx = Math.round(vm.x);
      const vy = Math.round(vm.y);
      if (sprite) ctx.drawImage(sprite, vx - 8, vy - 8, 16, 16);
      if (!vm.used && distSq(this.player.x, this.player.y, vm.x, vm.y) <= 32 * 32) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4cc9f0';
        ctx.fillText(`[E] MÁY BÁN NƯỚC (${vm.cost}C)`, vx, vy - 11);
      }
    }

    if (this.currentNode.statue) {
      const st = this.currentNode.statue;
      const sprite = this.assets.get('prop_statue');
      const sx = Math.round(st.x);
      const sy = Math.round(st.y);
      if (sprite) ctx.drawImage(sprite, sx - 8, sy - 8, 16, 16);
      if (!st.used && distSq(this.player.x, this.player.y, st.x, st.y) <= 32 * 32) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#c77dff';
        ctx.fillText('[E] TƯỢNG BUFF (1/3)', sx, sy - 11);
      }
    }

    // Turrets & Summoned Skeletons (render real 8.9.0 sprite when available!)
    for (const t of this.turrets) {
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(tx - 5, ty + 5, 10, 3);
      const allyAtlas = this.assets.getAtlas(t.mobile ? 'pet/skeleton_04.json' : 'pet/vcmech.json');
      const allyFrame = allyAtlas ? pickAtlasAnimFrame(allyAtlas, t.mobile ? 'run' : 'idle', this.portalAnimTime) : null;
      if (allyAtlas && allyFrame) {
        const sc = Math.min(0.55, 17 / Math.max(20, allyAtlas.cellWidth));
        drawAtlasFrame(ctx, allyAtlas, allyFrame, tx, ty + 6, sc, false);
      } else {
        const sp = this.assets.get(t.spriteKey);
        if (sp) ctx.drawImage(sp, tx - 8, ty - 8, 16, 16);
      }
      const barW = Math.max(1, Math.round((t.life / t.maxLife) * 12));
      ctx.fillStyle = '#14111c';
      ctx.fillRect(tx - 6, ty - 10, 12, 2);
      ctx.fillStyle = t.mobile ? '#00f5d4' : '#ff9f1c';
      ctx.fillRect(tx - 6, ty - 10, barW, 2);
    }

    // Boss Hazards
    for (let i = 0; i < this.hazards.length; i++) {
      const hz = this.hazards[i];
      const progress = 1 - hz.timer / hz.maxTimer;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 40, 70, 0.18)';
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 77, 109, 0.38)';
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius * progress, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hz.timer < 0.2 ? '#ffffff' : '#ff4d6d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    renderPickups(ctx, this.currentNode.pickups, this.assets, this.player.x, this.player.y);

    // Depth-sorted entities (Player, Pet, Boss, Enemies)
    const drawables: Array<{ y: number; draw: () => void }> = [
      { y: this.player.y, draw: () => this.player.render(ctx, this.assets) }
    ];
    if (this.pet) {
      const pRef = this.pet;
      drawables.push({ y: pRef.y, draw: () => pRef.render(ctx, this.assets) });
    }
    if (this.boss && this.boss.isAlive) {
      const bRef = this.boss;
      drawables.push({ y: bRef.y, draw: () => bRef.render(ctx, this.assets) });
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      drawables.push({ y: enemy.y, draw: () => enemy.render(ctx, this.assets) });
    }
    drawables.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawables.length; i++) drawables[i].draw();

    // Orbiting Orbs / Energy Balls / Spirit Swords (uses real skin `__*ball*` / skill effect sprites if available!)
    const heroSkinAtlas = this.assets.getAtlas(this.player.skinAtlasUrl);
    for (const orb of this.orbs) {
      const ox = Math.round(this.player.x + Math.cos(orb.angle) * orb.radius);
      const oy = Math.round(this.player.y + Math.sin(orb.angle) * orb.radius);
      const ballFrame = heroSkinAtlas
        ? pickAtlasEffectFrame(heroSkinAtlas, ['ball', 'skill1', 'skill2', 'generic'], this.portalAnimTime + orb.angle, 14)
        : null;
      if (heroSkinAtlas && ballFrame && drawAtlasFrameCentered(ctx, heroSkinAtlas, ballFrame, ox, oy, 16, 16)) {
        continue;
      }
      ctx.fillStyle = orb.color;
      ctx.beginPath();
      ctx.arc(ox, oy, orb.deflectBullets ? 4 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 1, oy - 1, 2, 2);
    }

    this.bullets.render(ctx);

    for (let i = 0; i < this.blastRings.length; i++) {
      const r = this.blastRings[i];
      const t = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.lightningArcs.length; i++) {
      const arc = this.lightningArcs[i];
      const midX = (arc.x1 + arc.x2) / 2 + (Math.random() * 8 - 4);
      const midY = (arc.y1 + arc.y2) / 2 + (Math.random() * 8 - 4);
      ctx.save();
      ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo(midX, midY);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    this.effects.render(ctx, this.assets);

    // Fog of War modifier overlay
    if (this.hasModifier('fog_of_war')) {
      const grad = ctx.createRadialGradient(
        this.player.x,
        this.player.y,
        36,
        this.player.x,
        this.player.y,
        118
      );
      grad.addColorStop(0, 'rgba(10, 8, 18, 0)');
      grad.addColorStop(1, 'rgba(10, 8, 18, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.room.width, this.room.height);
    }

    // Room transition fade
    if (this.roomFadeAlpha > 0.01) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(13, 12, 20, ${this.roomFadeAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    }
  }
}
