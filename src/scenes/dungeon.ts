import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import type { Camera } from '../core/camera';
import { circleOverlap, distSq, normalize } from '../core/collision';
import type { InputManager } from '../core/input';
import type { AchievementConfig, SaveManager } from '../core/save';
import type { BuffConfig, Direction, Scene, Vec2 } from '../core/types';
import {
  getBossForFloor,
  getCharacterById,
  getEnemyById,
  getRandomBuffChoices,
  getRandomWeapon,
  getSpawnableEnemies,
  getWeaponById
} from '../data';
import { Boss, type BossCallbacks, type HazardTelegraph } from '../entities/boss';
import { BulletPool, type Bullet, type BulletTarget } from '../entities/bullet';
import { Enemy } from '../entities/enemy';
import { EffectsPool } from '../entities/particle';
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
import { ArenaRoom } from './room';
import { purchaseShopItem, renderShopRoom } from './shop';
import { generateRandomSeed } from '../core/random';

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
}

const VICTORY_FLOOR = 3;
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

  private selectedHeroId = 'knight';
  private runSeed = generateRandomSeed();
  private floorMap!: DungeonFloorMap;
  private currentCol = 2;
  private currentRow = 2;
  private currentNode!: RoomNode;
  private room!: ArenaRoom;

  private player!: Player;
  private enemies: Enemy[] = [];
  private boss: Boss | null = null;
  private turrets: AutoTurret[] = [];
  private hazards: HazardTelegraph[] = [];
  private bullets = new BulletPool(360);
  private effects = new EffectsPool(260, 60, 24);
  private blastRings: BlastRing[] = [];
  private lightningArcs: LightningArc[] = [];

  private floor = 1;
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

  private paused = false;
  private runEnded = false;
  private doorCooldown = 0;
  private portalAnimTime = 0;
  private pendingBuffChoices: BuffConfig[] | null = null;

  constructor(
    assets: AssetManager,
    audio: AudioManager,
    camera: Camera,
    input: InputManager,
    hud: Hud,
    save: SaveManager,
    getFps: () => number,
    onRunEnd: (summary: RunSummary) => void,
    onActiveChanged?: (active: boolean) => void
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
  }

  public setRunConfig(heroId: string, seed: number): void {
    this.selectedHeroId = heroId;
    this.runSeed = seed;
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
    this.bullets.clear();
    this.effects.clear();
    this.blastRings.length = 0;
    this.lightningArcs.length = 0;
    this.hazards.length = 0;
    this.turrets.length = 0;
    this.boss = null;
  }

  public resume(): void {
    this.paused = false;
    this.audio.play('ui_click');
  }

  public selectWeaponSlot(index: number): void {
    if (!this.player || !this.player.isAlive || this.paused || this.pendingBuffChoices) return;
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

  public resetRun(): void {
    this.input.clearAll();
    this.paused = false;
    this.runEnded = false;
    this.pendingBuffChoices = null;
    this.floor = 1;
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

    const heroCfg = getCharacterById(this.selectedHeroId);
    const startWeapon = getWeaponById(heroCfg.startingWeaponId);
    this.player = new Player(heroCfg, startWeapon, 152, 104);

    // Apply permanent Gem meta-upgrades from SaveManager
    const bonusHp = this.save.getBonus('max_hp');
    const bonusArmor = this.save.getBonus('max_armor');
    const bonusEnergy = this.save.getBonus('max_energy');
    const startCoins = this.save.getBonus('start_coins');

    this.player.maxHp += bonusHp;
    this.player.hp = this.player.maxHp;
    this.player.maxArmor += bonusArmor;
    this.player.armor = this.player.maxArmor;
    this.player.maxEnergy += bonusEnergy;
    this.player.energy = this.player.maxEnergy;
    this.player.coins = 12 + startCoins;

    this.enterFloor(1);
  }

  private pushPickup(p: Pickup): void {
    const list = this.currentNode.pickups;
    if (list.length >= MAX_ROOM_PICKUPS) {
      const idx = list.findIndex((item) => item.kind !== 'weapon');
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.shift();
      }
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
    if (unlocked.length > 0) {
      this.unlockedAchievementsThisRun.push(...unlocked);
      this.audio.play('achievement');
      const first = unlocked[0];
      this.hud.showBanner(`THÀNH TỰU: ${first.name.toUpperCase()} (+${first.rewardGems} GEM)`, 2.8, false);
    }
  }

  private addKillScore(basePoints: number): void {
    this.combo++;
    this.comboTimer = COMBO_DURATION;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }
    const mult = 1 + Math.min(20, this.combo - 1) * 0.15;
    this.score += Math.round(basePoints * this.floor * mult);
  }

  private finishRun(victory: boolean): void {
    if (this.runEnded) return;
    this.runEnded = true;
    const bonusVictoryGems = victory ? 50 : 0;
    if (victory) {
      this.score += 3000;
    }
    const totalGems = this.player.gems + bonusVictoryGems;
    const unbankedGems = Math.max(0, totalGems - this.bankedGems);
    const unbankedKills = Math.max(0, this.kills - this.bankedKills);
    const unbankedBossKills = Math.max(0, this.bossKillsThisRun - this.bankedBossKills);

    const record = this.save.recordRun({
      unbankedGems,
      unbankedKills,
      unbankedBossKills,
      heroName: this.player.config.name,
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
      floor: this.floor,
      roomsCleared: this.roomsClearedTotal,
      kills: this.kills,
      gemsEarned: totalGems,
      score: this.score,
      maxCombo: this.maxCombo,
      leaderboardRank: record.rank,
      unlockedAchievements: allUnlocked.map((a) => `${a.name} (+${a.rewardGems} GEM)`)
    });
  }

  private enterFloor(floorNum: number): void {
    this.floor = floorNum;
    this.floorMap = generateDungeonFloor(floorNum, this.runSeed);
    this.currentCol = this.floorMap.startCol;
    this.currentRow = this.floorMap.startRow;

    const startNode = this.floorMap.grid[this.currentRow][this.currentCol]!;
    if (floorNum === 1) {
      startNode.chest = { x: 118, y: 74, opened: false };
      startNode.statue = { x: 186, y: 74, used: false };
    }

    const bossCfg = getBossForFloor(floorNum);
    this.loadRoom(this.currentCol, this.currentRow);
    this.hud.showBanner(`TẦNG ${floorNum}: ${bossCfg.biome.toUpperCase()} (SEED #${this.runSeed})`, 2.4, false);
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
      node.kind === 'start' || node.kind === 'chest' || node.kind === 'boss'
        ? 0
        : node.kind === 'shop'
          ? -1
          : node.layoutVariant;

    this.room = new ArenaRoom(node.doors, layoutVar, 19, 13);
    this.room.cleared = node.cleared;
    this.room.locked = !node.cleared;

    this.bullets.clear();
    this.blastRings.length = 0;
    this.lightningArcs.length = 0;
    this.hazards.length = 0;
    this.turrets.length = 0;
    this.enemies = [];
    this.boss = null;
    this.doorCooldown = 0.45;

    const entry = this.room.getEntryPosition(enteredFrom);
    this.player.x = entry.x;
    this.player.y = entry.y;
    this.camera.snapTo(this.player.x, this.player.y);

    if (!node.cleared) {
      if (node.kind === 'boss') {
        this.spawnBiomeBoss();
      } else {
        this.audio.setBgm('dungeon');
        this.spawnRoomEnemies();
      }
    } else {
      this.audio.setBgm('dungeon');
    }
  }

  private spawnBiomeBoss(): void {
    const bossCfg = getBossForFloor(this.floor);
    const c = this.room.getCenter();
    this.boss = new Boss(bossCfg, c.x, c.y, this.floor);
    this.audio.setBgm('boss');
    this.audio.play('boss_roar');
    this.camera.shake(4.0, 0.25);
    this.hud.showBanner(`BOSS XUẤT HIỆN: ${bossCfg.name.toUpperCase()}!`, 2.4, true);
  }

  private spawnRoomEnemies(): void {
    const pool = getSpawnableEnemies(this.floor);
    const spawnPoints = this.room.getEnemySpawnPoints(this.player.x, this.player.y);
    const count = Math.min(
      spawnPoints.length,
      4 + Math.floor(Math.random() * 2) + Math.min(3, this.floor - 1)
    );

    for (let i = 0; i < count && i < spawnPoints.length; i++) {
      const cfg = pool[Math.floor(Math.random() * pool.length)];
      const pt = spawnPoints[i];
      this.enemies.push(new Enemy(cfg, pt.x, pt.y, this.floor));
    }

    this.hud.showBanner('QUÁI XUẤT HIỆN — CỬA ĐÃ KHÓA!', 1.8, true);
  }

  private spawnRoomClearReward(node: RoomNode): void {
    const cx = this.room.width / 2;
    const cy = this.room.height / 2;
    const roll = Math.random();
    if (roll < 0.4) {
      node.chest = { x: cx, y: cy, opened: false };
      this.hud.showBanner('PHÒNG CLEAR (+2 GEM)! THƯỞNG: RƯƠNG VŨ KHÍ [E]', 2.5, false);
    } else if (roll < 0.72) {
      node.vending = { x: cx, y: cy, cost: 12, used: false };
      this.hud.showBanner('PHÒNG CLEAR (+2 GEM)! THƯỞNG: MÁY BÁN NƯỚC [E]', 2.5, false);
    } else {
      node.statue = { x: cx, y: cy, used: false };
      this.hud.showBanner('PHÒNG CLEAR (+2 GEM)! THƯỞNG: TƯỢNG BUFF [E]', 2.5, false);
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
      default:
        return node.cleared ? 'ĐÃ CLEAR' : 'CHIẾN ĐẤU';
    }
  }

  private getBossCallbacks(): BossCallbacks {
    return {
      onPhaseChange: (boss, newPhase) => {
        this.audio.play('boss_roar');
        this.camera.shake(newPhase === 3 ? 6.5 : 5.0, 0.35);
        this.effects.burst(boss.x, boss.y, newPhase === 3 ? '#ff006e' : '#ff4d6d', 26, 105);
        const label =
          newPhase === 3
            ? `${boss.config.name.toUpperCase()} — PHASE 3 TUYỆT DIỆT!`
            : `${boss.config.name.toUpperCase()} — PHASE 2 CUỒNG NỘ!`;
        this.hud.showBanner(label, 2.5, true);
      },
      onSpawnHazard: (hazard) => {
        this.hazards.push(hazard);
      },
      onShake: (intensity, duration) => {
        this.camera.shake(intensity, duration);
      }
    };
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
        this.lightningArcs.push({
          x1: curX,
          y1: curY,
          x2: this.boss.x,
          y2: this.boss.y,
          life: 0.16,
          maxLife: 0.16
        });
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
        this.lightningArcs.push({
          x1: curX,
          y1: curY,
          x2: e.x,
          y2: e.y,
          life: 0.16,
          maxLife: 0.16
        });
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

    if (harmEnemies) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.isActive) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= radius + e.radius) {
          const dir = normalize(e.x - x, e.y - y);
          const killed = e.takeDamage(damage, dir.x * 130, dir.y * 130);
          this.effects.spawnDamageText(e.x, e.y, `${damage}`, color);
          if (killed) {
            this.handleEnemyKilled(i);
          }
        }
      }

      if (this.boss && this.boss.isActive) {
        const d = Math.hypot(this.boss.x - x, this.boss.y - y);
        if (d <= radius + this.boss.radius) {
          const killed = this.boss.takeDamage(damage, this.getBossCallbacks());
          this.effects.spawnDamageText(this.boss.x, this.boss.y, `${damage}`, color);
          if (killed) {
            this.handleBossKilled();
          }
        }
      }
    }

    if (harmPlayer) {
      const d = Math.hypot(this.player.x - x, this.player.y - y);
      if (d <= radius + this.player.radius) {
        const dir = normalize(this.player.x - x, this.player.y - y);
        if (this.player.takeDamage(damage, dir.x * 140, dir.y * 140)) {
          this.audio.play('player_hurt');
          this.effects.spawnDamageText(this.player.x, this.player.y, `-${damage}`, '#ff6b6b');
        }
      }
    }
  }

  private handleMeleeSlash(slash: MeleeSlash): void {
    if (slash.destroysEnemyBullets) {
      for (let i = 0; i < this.bullets.items.length; i++) {
        const b = this.bullets.items[i];
        if (!b.active || b.owner !== 'enemy') continue;
        const dx = b.x - slash.x;
        const dy = b.y - slash.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= slash.range + b.radius) {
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
      const dist = Math.hypot(dx, dy);
      if (dist <= slash.range + e.radius) {
        let diff = Math.atan2(dy, dx) - slash.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= slash.arcRad / 2 + 0.25) {
          const dir = normalize(dx, dy);
          if (slash.freezeDuration > 0) {
            e.applyFreeze(slash.freezeDuration);
          }
          const killed = e.takeDamage(slash.damage, dir.x * slash.knockback, dir.y * slash.knockback);
          this.effects.burst(e.x, e.y, slash.color, 6, 60);
          this.effects.spawnDamageText(e.x, e.y, `${slash.damage}`, slash.color);
          if (slash.chainLightning > 0) {
            this.triggerChainLightning(e.x, e.y, slash.chainLightning, slash.chainRange, slash.damage, e.id);
          }
          if (killed) {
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
      const dist = Math.hypot(dx, dy);
      if (dist <= slash.range + this.boss.radius) {
        let diff = Math.atan2(dy, dx) - slash.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= slash.arcRad / 2 + 0.25) {
          if (slash.freezeDuration > 0) {
            this.boss.applyFreeze(slash.freezeDuration);
          }
          const killed = this.boss.takeDamage(slash.damage, this.getBossCallbacks());
          this.effects.burst(this.boss.x, this.boss.y, slash.color, 6, 60);
          this.effects.spawnDamageText(this.boss.x, this.boss.y, `${slash.damage}`, slash.color);
          if (slash.chainLightning > 0) {
            this.triggerChainLightning(
              this.boss.x,
              this.boss.y,
              slash.chainLightning,
              slash.chainRange,
              slash.damage,
              this.boss.id
            );
          }
          if (killed) {
            this.handleBossKilled();
          } else {
            this.audio.play('hit');
          }
        }
      }
    }
  }

  private handleEnemyKilled(index: number): void {
    const e = this.enemies[index];
    if (!e) return;
    this.enemies.splice(index, 1);
    this.kills++;
    this.addKillScore(100);
    if (this.player.onEnemyKilled()) {
      this.effects.spawnDamageText(this.player.x, this.player.y - 8, '+1 HP', '#80ed99');
    }
    this.audio.play('enemy_die');
    this.camera.shake(2.0, 0.11);
    this.effects.spawnDeathGhost(e.x, e.y, e.config.spriteKey, 16);
    this.effects.burst(e.x, e.y, '#52b788', 12, 72);

    const coins = Math.max(1, e.config.coinDrop);
    for (let c = 0; c < coins; c++) {
      this.pushPickup(createPickup('coin', e.x, e.y, 1));
    }
    this.pushPickup(createPickup('energy', e.x, e.y, e.config.energyDrop));

    if (e.config.behavior === 'exploder') {
      this.triggerExplosion(
        e.x,
        e.y,
        e.config.explodeRadius ?? 36,
        e.scaledDamage,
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

    this.pushPickup(createPickup('gem', bx - 10, by, cfg.gemReward));
    for (let i = 0; i < 8; i++) {
      this.pushPickup(createPickup('coin', bx, by, Math.ceil(cfg.coinReward / 8)));
    }
    const luckBonus = this.save.getBonus('chest_luck');
    const bossWeapon = getRandomWeapon(0.28 + luckBonus, this.player.weapons.map((w) => w.id));
    this.pushPickup(createPickup('weapon', bx + 16, by + 12, 1, bossWeapon));
  }

  private tryInteract(): boolean {
    const node = this.currentNode;

    // 1. Portal to next floor OR Victory completion on Floor 3
    if (node.hasPortal && node.cleared) {
      const center = this.room.getCenter();
      if (distSq(this.player.x, this.player.y, center.x, center.y) <= 28 * 28) {
        this.audio.play('portal');
        if (this.floor >= VICTORY_FLOOR) {
          this.finishRun(true);
        } else {
          this.enterFloor(this.floor + 1);
        }
        return true;
      }
    }

    // 2. Shop room pedestals
    if (node.kind === 'shop' && node.shopItems.length > 0) {
      for (const item of node.shopItems) {
        if (item.sold) continue;
        if (distSq(this.player.x, this.player.y, item.x, item.y) <= 26 * 26) {
          const res = purchaseShopItem(item, this.player);
          if (res.ok) {
            this.audio.play('buy');
            this.effects.burst(item.x, item.y, '#ffd166', 12, 65);
            if (res.droppedWeapon) {
              node.pickups.push(
                createPickup('weapon', this.player.x, this.player.y + 8, 1, res.droppedWeapon)
              );
            }
          } else {
            this.audio.play('ui_click');
          }
          this.hud.showBanner(res.message, 1.8, !res.ok);
          return true;
        }
      }
    }

    // 3. Buff Statue
    if (node.statue && !node.statue.used) {
      if (distSq(this.player.x, this.player.y, node.statue.x, node.statue.y) <= 28 * 28) {
        node.statue.used = true;
        this.audio.play('skill');
        const ownedIds = this.player.buffs.map((b) => b.id);
        this.pendingBuffChoices = getRandomBuffChoices(3, ownedIds);
        return true;
      }
    }

    // 4. Vending Machine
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
        if (drinkRoll < 0.4) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 3);
          this.player.hpPotions += 1;
          this.hud.showBanner('MÁY BÁN NƯỚC: NƯỚC TĂNG LỰC (+3 HP & +1 BÌNH HP)', 2.2, false);
        } else if (drinkRoll < 0.75) {
          this.player.maxArmor += 1;
          this.player.armor = this.player.maxArmor;
          this.player.energy = this.player.maxEnergy;
          this.hud.showBanner('MÁY BÁN NƯỚC: SỮA GIÁP (+1 MAX ARM & FULL ENG)', 2.2, false);
        } else {
          this.player.fireRateMult += 0.12;
          this.hud.showBanner('MÁY BÁN NƯỚC: CÀ PHÊ (+12% TỐC ĐỘ BẮN)', 2.2, false);
        }
        return true;
      }
    }

    // 5. Weapon Chest (uses chest_luck meta-upgrade bonus!)
    if (node.chest && !node.chest.opened) {
      if (distSq(this.player.x, this.player.y, node.chest.x, node.chest.y) <= 28 * 28) {
        node.chest.opened = true;
        this.audio.play('chest_open');
        this.effects.burst(node.chest.x, node.chest.y, '#ffd166', 16, 70);
        const ownedIds = this.player.weapons.map((w) => w.id);
        const luckBonus = this.save.getBonus('chest_luck');
        const droppedWeapon = getRandomWeapon(0.05 * this.floor + luckBonus, ownedIds);
        node.pickups.push(
          createPickup('weapon', node.chest.x, node.chest.y + 14, 1, droppedWeapon)
        );
        this.hud.showBanner(`MỞ RƯƠNG: ${droppedWeapon.name.toUpperCase()}`, 2.0, false);
        return true;
      }
    }

    // 6. Nearest Floor Weapon Pickup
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
      const dropped = this.player.pickupWeapon(newWeapon);
      if (dropped) {
        node.pickups.push(createPickup('weapon', this.player.x, this.player.y + 6, 1, dropped));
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
      if (this.input.consumePress('Digit1') && this.pendingBuffChoices[0]) {
        this.pickBuff(this.pendingBuffChoices[0]);
      } else if (this.input.consumePress('Digit2') && this.pendingBuffChoices[1]) {
        this.pickBuff(this.pendingBuffChoices[1]);
      } else if (this.input.consumePress('Digit3') && this.pendingBuffChoices[2]) {
        this.pickBuff(this.pendingBuffChoices[2]);
      }
      this.updateHud(dt);
      this.input.endFrame();
      return;
    }

    if (this.input.consumePress('Escape') && this.player.isAlive) {
      this.paused = !this.paused;
      this.audio.play('ui_click');
    }

    if (!this.player.isAlive) {
      this.finishRun(false);
      this.input.endFrame();
      return;
    }

    if (this.paused) {
      this.updateHud(dt);
      this.input.endFrame();
      return;
    }

    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this.roomFadeAlpha = Math.max(0, this.roomFadeAlpha - dt * 3.4);
    this.hurtVignetteTimer = Math.max(0, this.hurtVignetteTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.combo = 0;
      }
    }

    const moveVec = this.input.getMoveVector();
    let aimWorld: Vec2 | null = null;
    if (this.input.usingTouch) {
      aimWorld = this.findNearestTargetFrom(this.player.x, this.player.y, 210);
    } else {
      aimWorld = this.camera.screenToWorld(this.input.mouseScreen.x, this.input.mouseScreen.y);
    }

    this.player.update(dt, moveVec, aimWorld);
    this.room.resolveCircleCollision(this.player, this.player.radius);

    // Hero Skill (Space)
    if (this.input.consumePress('Space')) {
      const res = this.player.tryUseSkill(moveVec, this.bullets);
      if (res.used) {
        this.audio.play('skill');
        this.camera.shake(2.2, 0.14);
        this.effects.burst(this.player.x, this.player.y, res.color, 14, 70);
        this.effects.spawnDamageText(this.player.x, this.player.y - 5, res.label, res.color);
        if (res.spawnTurret) {
          this.turrets.push({
            x: this.player.x,
            y: this.player.y,
            life: this.player.config.skill.duration,
            maxLife: this.player.config.skill.duration,
            fireTimer: 0.15
          });
        }
      }
    }

    if (this.input.consumePress('Digit1')) {
      if (this.player.useHpPotion()) {
        this.audio.play('pickup');
        this.effects.spawnDamageText(this.player.x, this.player.y - 4, '+3 HP', '#ef476f');
      }
    }
    if (this.input.consumePress('Digit2')) {
      if (this.player.useEnergyPotion()) {
        this.audio.play('pickup');
        this.effects.spawnDamageText(this.player.x, this.player.y - 4, '+60 ENG', '#4cc9f0');
      }
    }

    if (this.input.consumePress('WheelSwap')) {
      if (this.player.swapWeapon()) {
        this.audio.play('ui_click');
        this.effects.spawnDamageText(
          this.player.x,
          this.player.y - 6,
          this.player.activeWeapon.name,
          '#ffd166'
        );
      }
    }

    if (this.input.consumePress('KeyE')) {
      if (!this.tryInteract()) {
        if (this.player.swapWeapon()) {
          this.audio.play('ui_click');
          this.effects.spawnDamageText(
            this.player.x,
            this.player.y - 6,
            this.player.activeWeapon.name,
            '#ffd166'
          );
        }
      }
    }

    if (this.input.isFiring()) {
      const result = this.player.tryFire(this.bullets);
      if (result.fired) {
        this.audio.play(result.isMelee ? 'melee' : 'shoot');
        if (result.shake > 0) {
          this.camera.shake(result.shake, 0.08);
        }
        if (result.slash) {
          this.handleMeleeSlash(result.slash);
        }
      }
    }

    // Update Engineer Auto-Turrets
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.effects.burst(t.x, t.y, '#ff9f1c', 8, 50);
        this.turrets.splice(i, 1);
        continue;
      }
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        const target = this.findNearestTargetFrom(t.x, t.y, 195);
        if (target) {
          t.fireTimer = 0.34;
          const ang = Math.atan2(target.y - t.y, target.x - t.x);
          this.bullets.spawn({
            x: t.x + Math.cos(ang) * 7,
            y: t.y + Math.sin(ang) * 7,
            angle: ang,
            speed: 245,
            radius: 2.3,
            damage: 4 + Math.floor(this.player.damageBonus / 2),
            knockback: 35,
            life: 1.0,
            color: '#ff9f1c',
            owner: 'player'
          });
          this.audio.play('shoot');
        }
      }
    }

    // Target coordinates for enemies (disrupted when Assassin is stealthed)
    const enemyTargetX = this.player.isStealthed ? this.room.width / 2 : this.player.x;
    const enemyTargetY = this.player.isStealthed ? this.room.height / 2 : this.player.y;

    // Update Boss
    if (this.boss && this.boss.isAlive) {
      this.boss.update(dt, enemyTargetX, enemyTargetY, this.bullets, this.getBossCallbacks());
      this.room.resolveCircleCollision(this.boss, this.boss.radius);

      if (
        this.boss.isActive &&
        this.boss.contactTimer <= 0 &&
        circleOverlap(
          this.boss.x,
          this.boss.y,
          this.boss.radius,
          this.player.x,
          this.player.y,
          this.player.radius
        )
      ) {
        const dir = normalize(this.player.x - this.boss.x, this.player.y - this.boss.y);
        if (this.player.takeDamage(this.boss.config.contactDamage, dir.x * 140, dir.y * 140)) {
          this.boss.contactTimer = 0.8;
          this.audio.play('player_hurt');
          this.camera.shake(4.0, 0.18);
          this.effects.spawnDamageText(
            this.player.x,
            this.player.y,
            `-${this.boss.config.contactDamage}`,
            '#ff6b6b'
          );
        }
      }
    }

    // Update Boss AoE Telegraph Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.timer -= dt;
      if (hz.timer <= 0) {
        this.hazards.splice(i, 1);
        this.triggerExplosion(hz.x, hz.y, hz.radius, hz.damage, false, true, hz.color);
      }
    }

    // Update Enemies
    const spawnedQueue: Array<{ id: string; x: number; y: number }> = [];
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.update(dt, enemyTargetX, enemyTargetY, this.bullets, {
        onSummon: (enemyId, x, y) => {
          if (this.enemies.length + spawnedQueue.length < 12) {
            spawnedQueue.push({ id: enemyId, x, y });
          }
        },
        onExplode: (x, y, radius, damage) => {
          this.triggerExplosion(x, y, radius, damage, true, true, '#ff6d00');
        }
      });

      if (!enemy.isAlive) {
        this.enemies.splice(i, 1);
        this.kills++;
        continue;
      }

      this.room.resolveCircleCollision(enemy, enemy.radius, Boolean(enemy.config.flying));
    }

    for (const s of spawnedQueue) {
      const cfg = getEnemyById(s.id);
      const summoned = new Enemy(cfg, s.x, s.y, this.floor);
      this.room.resolveCircleCollision(summoned, summoned.radius, Boolean(cfg.flying));
      this.enemies.push(summoned);
      this.effects.burst(s.x, s.y, '#c77dff', 8, 50);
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
        if (this.player.takeDamage(a.scaledContactDamage, dir.x * 110, dir.y * 110)) {
          a.contactTimer = a.config.attackCooldown;
          this.audio.play('player_hurt');
          this.camera.shake(3.4, 0.16);
          this.effects.burst(this.player.x, this.player.y, '#ef476f', 8, 70);
          this.effects.spawnDamageText(
            this.player.x,
            this.player.y,
            `-${a.scaledContactDamage}`,
            '#ff6b6b'
          );
        }
      }
    }

    const bulletTargets: BulletTarget[] = this.boss ? [...this.enemies, this.boss] : this.enemies;
    this.bullets.update(
      dt,
      (x, y, r) => this.room.isBulletBlocked(x, y, r),
      bulletTargets,
      (b: Bullet) => {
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
      }
    );

    for (let i = 0; i < this.bullets.items.length; i++) {
      const b = this.bullets.items[i];
      if (!b.active) continue;

      if (b.owner === 'player') {
        if (
          this.boss &&
          this.boss.isActive &&
          !b.hitIds.has(this.boss.id) &&
          circleOverlap(b.x, b.y, b.radius, this.boss.x, this.boss.y, this.boss.radius)
        ) {
          b.hitIds.add(this.boss.id);
          if (b.freezeDuration > 0) {
            this.boss.applyFreeze(b.freezeDuration);
            this.effects.burst(this.boss.x, this.boss.y, '#90e0ef', 5, 50);
          }
          if (b.explosiveRadius > 0) {
            b.active = false;
            this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage, true, false, b.color);
          } else {
            const killed = this.boss.takeDamage(b.damage, this.getBossCallbacks());
            this.effects.burst(b.x, b.y, b.color, 6, 55);
            this.effects.spawnDamageText(this.boss.x, this.boss.y, `${b.damage}`, '#ffd166');
            if (b.chainLightning > 0) {
              this.triggerChainLightning(
                this.boss.x,
                this.boss.y,
                b.chainLightning,
                b.chainRange,
                b.damage,
                this.boss.id
              );
            }
            if (killed) {
              this.handleBossKilled();
            } else {
              this.audio.play('hit');
            }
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

              if (b.freezeDuration > 0) {
                e.applyFreeze(b.freezeDuration);
                this.effects.burst(e.x, e.y, '#90e0ef', 5, 48);
              }

              if (b.explosiveRadius > 0) {
                b.active = false;
                this.triggerExplosion(b.x, b.y, b.explosiveRadius, b.damage, true, false, b.color);
                break;
              }

              const dir = normalize(b.vx, b.vy);
              const killed = e.takeDamage(b.damage, dir.x * b.knockback, dir.y * b.knockback);
              this.effects.burst(b.x, b.y, b.color, 5, 52);
              this.effects.spawnDamageText(e.x, e.y, `${b.damage}`, '#ffd166');

              if (b.chainLightning > 0) {
                this.triggerChainLightning(
                  e.x,
                  e.y,
                  b.chainLightning,
                  b.chainRange,
                  b.damage,
                  e.id
                );
              }

              if (killed) {
                this.handleEnemyKilled(j);
              } else {
                this.audio.play('hit');
              }

              if (b.pierceLeft > 0) {
                b.pierceLeft--;
              } else {
                b.active = false;
                break;
              }
            }
          }
        }
      } else {
        if (circleOverlap(b.x, b.y, b.radius, this.player.x, this.player.y, this.player.radius)) {
          b.active = false;
          const dir = normalize(b.vx, b.vy);
          if (this.player.takeDamage(b.damage, dir.x * b.knockback, dir.y * b.knockback)) {
            this.hurtVignetteTimer = 0.22;
            this.audio.play('player_hurt');
            this.camera.shake(3.4, 0.16);
            this.effects.burst(this.player.x, this.player.y, '#ef476f', 8, 70);
            this.effects.spawnDamageText(this.player.x, this.player.y, `-${b.damage}`, '#ff6b6b');
          }
        }
      }
    }

    updatePickups(
      this.currentNode.pickups,
      dt,
      this.player.x,
      this.player.y,
      (p: Pickup) => {
        if (p.kind === 'coin') {
          this.player.coins += p.value;
          this.score += 10 * p.value;
          this.audio.play('pickup');
        } else if (p.kind === 'energy') {
          this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + p.value);
          this.audio.play('pickup');
        } else if (p.kind === 'gem') {
          this.player.gems += p.value;
          this.score += 50 * p.value;
          this.audio.play('pickup');
        }
      }
    );

    const activeHostiles = this.enemies.length + (this.boss && this.boss.isAlive ? 1 : 0);
    if (!this.room.cleared && activeHostiles === 0) {
      this.room.cleared = true;
      this.room.locked = false;
      this.currentNode.cleared = true;
      this.roomsClearedTotal++;
      this.player.gems += 2;
      this.score += 250 * this.floor;
      this.audio.play('room_clear');

      if (this.currentNode.kind === 'boss') {
        this.currentNode.hasPortal = true;
        const msg =
          this.floor >= VICTORY_FLOOR
            ? 'ĐÃ HẠ BOSS CUỐI! VÀO CỔNG [E] ĐỂ CHIẾN THẮNG (+50 GEM)'
            : 'ĐÃ HẠ BOSS! BƯỚC VÀO CỔNG [E] ĐỂ SANG BIOME TIẾP THEO';
        this.hud.showBanner(msg, 3.6, false);
      } else {
        this.spawnRoomClearReward(this.currentNode);
      }
      // Auto-save progress after every cleared room / boss
      this.bankMidRunProgress();
    }

    if (this.room.cleared && this.doorCooldown <= 0) {
      const dir = this.room.getTouchedDoorDirection(
        this.player.x,
        this.player.y,
        this.player.radius
      );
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
      if (this.blastRings[i].life <= 0) {
        this.blastRings.splice(i, 1);
      }
    }

    if (this.lightningArcs.length > MAX_LIGHTNING_ARCS) {
      this.lightningArcs.splice(0, this.lightningArcs.length - MAX_LIGHTNING_ARCS);
    }
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }

    let camTargetX = this.player.x;
    let camTargetY = this.player.y;
    if (aimWorld && !this.input.usingTouch) {
      const lookX = Math.max(-24, Math.min(24, (aimWorld.x - this.player.x) * 0.16));
      const lookY = Math.max(-18, Math.min(18, (aimWorld.y - this.player.y) * 0.16));
      camTargetX += lookX;
      camTargetY += lookY;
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
      boss: this.boss,
      seed: this.runSeed,
      floor: this.floor,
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

    if (this.floor % 3 === 2) {
      ctx.fillStyle = 'rgba(180, 45, 20, 0.09)';
      ctx.fillRect(0, 0, this.room.width, this.room.height);
    } else if (this.floor % 3 === 0) {
      ctx.fillStyle = 'rgba(90, 24, 154, 0.11)';
      ctx.fillRect(0, 0, this.room.width, this.room.height);
    }

    if (this.currentNode.kind === 'shop') {
      renderShopRoom(ctx, this.currentNode.shopItems, this.assets, this.player.x, this.player.y);
    }

    if (this.currentNode.hasPortal && this.currentNode.cleared) {
      const c = this.room.getCenter();
      const pulse = Math.sin(this.portalAnimTime * 5) * 2;
      ctx.fillStyle = 'rgba(114, 9, 183, 0.35)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 16 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.floor >= VICTORY_FLOOR ? '#80ed99' : '#c77dff';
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
        const label =
          this.floor >= VICTORY_FLOOR ? '[E] CHIẾN THẮNG!' : `[E] SANG TẦNG ${this.floor + 1}`;
        ctx.fillText(label, Math.round(c.x), Math.round(c.y) - 18);
      }
    }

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
        ctx.fillText('[E] MỞ RƯƠNG', cx, cy - 11);
      }
    }

    if (this.currentNode.vending) {
      const vm = this.currentNode.vending;
      const sprite = this.assets.get('prop_vending');
      const vx = Math.round(vm.x);
      const vy = Math.round(vm.y);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(vx - 6, vy + 5, 12, 3);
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
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(sx - 6, sy + 5, 12, 3);
      if (sprite) ctx.drawImage(sprite, sx - 8, sy - 8, 16, 16);
      if (!st.used && distSq(this.player.x, this.player.y, st.x, st.y) <= 32 * 32) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#c77dff';
        ctx.fillText('[E] TƯỢNG BUFF (1/3)', sx, sy - 11);
      }
    }

    // Engineer Auto-Turrets
    const turretSprite = this.assets.get('prop_turret');
    for (const t of this.turrets) {
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(tx - 5, ty + 5, 10, 3);
      if (turretSprite) ctx.drawImage(turretSprite, tx - 8, ty - 8, 16, 16);
      const barW = Math.max(1, Math.round((t.life / t.maxLife) * 12));
      ctx.fillStyle = '#14111c';
      ctx.fillRect(tx - 6, ty - 10, 12, 2);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(tx - 6, ty - 10, barW, 2);
    }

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

    const drawables: Array<{ y: number; draw: () => void }> = [];
    drawables.push({
      y: this.player.y,
      draw: () => this.player.render(ctx, this.assets)
    });
    if (this.boss && this.boss.isAlive) {
      const b = this.boss;
      drawables.push({
        y: b.y,
        draw: () => b.render(ctx, this.assets)
      });
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      drawables.push({
        y: enemy.y,
        draw: () => enemy.render(ctx, this.assets)
      });
    }
    drawables.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawables.length; i++) {
      drawables[i].draw();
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    this.effects.render(ctx, this.assets);

    if (!this.input.usingTouch && !this.paused && !this.pendingBuffChoices && this.player.isAlive) {
      const aim = this.camera.screenToWorld(this.input.mouseScreen.x, this.input.mouseScreen.y);
      const ax = Math.round(aim.x);
      const ay = Math.round(aim.y);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(ax - 4, ay, 3, 1);
      ctx.fillRect(ax + 2, ay, 3, 1);
      ctx.fillRect(ax, ay - 4, 1, 3);
      ctx.fillRect(ax, ay + 2, 1, 3);
    }

    if (this.roomFadeAlpha > 0.01) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(8, 7, 13, ${this.roomFadeAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    }
  }
}
