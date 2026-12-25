import type { AssetManager } from '../core/assets';
import { normalize } from '../core/collision';
import type { BossConfig } from '../core/types';
import type { BulletPool } from './bullet';

export interface HazardTelegraph {
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
  color: string;
}

export interface BossCallbacks {
  onPhaseChange: (boss: Boss, newPhase: 2 | 3) => void;
  onSpawnHazard: (hazard: HazardTelegraph) => void;
  onShake: (intensity: number, duration: number) => void;
}

export class Boss {
  public readonly id = -999;
  public readonly config: BossConfig;

  public x: number;
  public y: number;
  public radius: number;

  public hp: number;
  public maxHp: number;
  public phase: 1 | 2 | 3 = 1;
  public facingLeft = false;

  public spawnTimer = 0.85;
  public hurtFlashTimer = 0;
  public contactTimer = 0;
  public freezeTimer = 0;

  // Explicit pre-attack telegraph state before EVERY boss attack!
  public telegraphTimer = 0;
  public telegraphMax = 0.55;
  private telegraphAimAngle = 0;
  private pendingPattern: number | null = null;

  private patternIndex = 0;
  private attackTimer = 1.1;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirY = 0;
  private spiralAngle = 0;
  private animTime = 0;

  constructor(config: BossConfig, x: number, y: number, floor: number) {
    this.config = config;
    this.x = x;
    this.y = y;
    this.radius = config.radius;

    const loopBonus = Math.max(0, floor - 3) * 0.25;
    this.maxHp = Math.round(config.maxHp * (1 + loopBonus));
    this.hp = this.maxHp;
  }

  public get isAlive(): boolean {
    return this.hp > 0;
  }

  public get isActive(): boolean {
    return this.spawnTimer <= 0 && this.isAlive;
  }

  public applyFreeze(duration: number): void {
    if (duration <= 0) return;
    // Bosses resist freeze slightly (50% duration)
    this.freezeTimer = Math.max(this.freezeTimer, duration * 0.5);
  }

  public takeDamage(damage: number, callbacks: BossCallbacks): boolean {
    if (!this.isActive) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.hurtFlashTimer = 0.1;

    const hpRatio = this.hp / Math.max(1, this.maxHp);
    if (this.phase === 1 && this.hp > 0 && hpRatio <= 0.66) {
      this.phase = 2;
      this.attackTimer = 0.55;
      this.pendingPattern = null;
      this.telegraphTimer = 0;
      callbacks.onPhaseChange(this, 2);
    } else if (this.phase === 2 && this.hp > 0 && hpRatio <= 0.33) {
      this.phase = 3;
      this.attackTimer = 0.45;
      this.pendingPattern = null;
      this.telegraphTimer = 0;
      callbacks.onPhaseChange(this, 3);
    }
    return this.hp <= 0;
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    bullets: BulletPool,
    callbacks: BossCallbacks
  ): void {
    this.animTime += dt * (this.phase === 3 ? 13 : this.phase === 2 ? 9 : 6);
    this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    this.contactTimer = Math.max(0, this.contactTimer - dt);
    this.freezeTimer = Math.max(0, this.freezeTimer - dt);

    if (this.spawnTimer > 0) {
      this.spawnTimer = Math.max(0, this.spawnTimer - dt);
      return;
    }

    const slowMult = this.freezeTimer > 0 ? 0.55 : 1;
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    const dir = normalize(dx, dy);
    this.facingLeft = dx < 0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpd =
        this.config.speed * (this.phase === 3 ? 3.8 : this.phase === 2 ? 3.2 : 2.6) * slowMult;
      this.x += this.dashDirX * dashSpd * dt;
      this.y += this.dashDirY * dashSpd * dt;
    } else if (this.telegraphTimer <= 0) {
      const moveSpd =
        this.config.speed * (this.phase === 3 ? 1.38 : this.phase === 2 ? 1.18 : 1.0) * slowMult;
      if (dist > 64) {
        this.x += dir.x * moveSpd * dt;
        this.y += dir.y * moveSpd * dt;
      } else {
        this.x += -dir.y * moveSpd * 0.55 * dt;
        this.y += dir.x * moveSpd * 0.55 * dt;
      }
    }

    // Telegraph countdown -> execute attack cleanly
    if (this.pendingPattern !== null) {
      this.telegraphTimer -= dt;
      if (this.telegraphTimer > 0.14) {
        this.telegraphAimAngle = Math.atan2(dy, dx);
      }
      if (this.telegraphTimer <= 0) {
        const pat = this.pendingPattern;
        this.pendingPattern = null;
        this.executePattern(pat, playerX, playerY, bullets, callbacks);
        this.patternIndex = (this.patternIndex + 1) % (this.phase === 3 ? 4 : 3);
        this.attackTimer = this.phase === 3 ? 0.95 : this.phase === 2 ? 1.3 : 1.75;
      }
      return;
    }

    this.attackTimer -= dt * slowMult;
    if (this.attackTimer <= 0) {
      this.pendingPattern = this.patternIndex;
      this.telegraphMax = this.phase === 3 ? 0.42 : this.phase === 2 ? 0.52 : 0.62;
      this.telegraphTimer = this.telegraphMax;
      this.telegraphAimAngle = Math.atan2(dy, dx);
    }
  }

  private executePattern(
    pattern: number,
    playerX: number,
    playerY: number,
    bullets: BulletPool,
    callbacks: BossCallbacks
  ): void {
    const p = this.phase;
    const baseAngle = this.telegraphAimAngle;

    if (pattern === 0) {
      // Pattern 1: Clear Radial / Dual-Spiral Ring Barrage
      const count = p === 3 ? 18 : p === 2 ? 14 : 10;
      this.spiralAngle += 0.32;
      for (let i = 0; i < count; i++) {
        const angle = this.spiralAngle + (i / count) * Math.PI * 2;
        bullets.spawn({
          x: this.x + Math.cos(angle) * 12,
          y: this.y + Math.sin(angle) * 12,
          angle,
          speed: p === 3 ? 136 : p === 2 ? 120 : 102,
          radius: 3.2,
          damage: this.config.bulletDamage,
          knockback: 45,
          life: 2.7,
          color: this.config.primaryColor,
          owner: 'enemy'
        });
      }
      if (p >= 2) {
        const inner = p === 3 ? 12 : 8;
        for (let i = 0; i < inner; i++) {
          const angle = this.spiralAngle + Math.PI / inner + (i / inner) * Math.PI * 2;
          bullets.spawn({
            x: this.x + Math.cos(angle) * 10,
            y: this.y + Math.sin(angle) * 10,
            angle,
            speed: 84,
            radius: 3.5,
            damage: this.config.bulletDamage,
            knockback: 45,
            life: 2.9,
            color: this.config.accentColor,
            owner: 'enemy'
          });
        }
      }
      callbacks.onShake(2.6, 0.14);
    } else if (pattern === 1) {
      // Pattern 2: Telegraphed Dash + Aimed Fan Volley
      this.dashTimer = 0.42;
      this.dashDirX = Math.cos(baseAngle);
      this.dashDirY = Math.sin(baseAngle);

      const shots = p === 3 ? 9 : p === 2 ? 7 : 5;
      const spread = p === 3 ? 1.25 : p === 2 ? 1.0 : 0.76;
      for (let i = 0; i < shots; i++) {
        const offset = ((i / (shots - 1)) - 0.5) * spread;
        bullets.spawn({
          x: this.x + Math.cos(baseAngle) * 12,
          y: this.y + Math.sin(baseAngle) * 12,
          angle: baseAngle + offset,
          speed: p === 3 ? 168 : p === 2 ? 148 : 130,
          radius: 3,
          damage: this.config.bulletDamage,
          knockback: 55,
          life: 2.2,
          color: this.config.accentColor,
          owner: 'enemy'
        });
      }
      callbacks.onShake(3.2, 0.16);
    } else if (pattern === 2) {
      // Pattern 3: Telegraphed Explosive AoE Zones (red warning circles before detonation)
      const zoneCount = p === 3 ? 6 : p === 2 ? 4 : 3;
      const fuseTime = p === 3 ? 0.85 : p === 2 ? 1.0 : 1.15;
      for (let i = 0; i < zoneCount; i++) {
        const offsetX = i === 0 ? 0 : (Math.random() - 0.5) * 120;
        const offsetY = i === 0 ? 0 : (Math.random() - 0.5) * 86;
        const tx = Math.max(36, Math.min(268, playerX + offsetX));
        const ty = Math.max(36, Math.min(172, playerY + offsetY));
        callbacks.onSpawnHazard({
          x: tx,
          y: ty,
          radius: p === 3 ? 28 : 24,
          timer: fuseTime,
          maxTimer: fuseTime,
          damage: this.config.blastDamage,
          color: this.config.primaryColor
        });
      }
    } else {
      // Pattern 4 (Phase 3 Ultimate): Cross Laser-Spread + Ring Combo
      for (let k = 0; k < 4; k++) {
        const armAngle = this.spiralAngle + (k * Math.PI) / 2;
        for (let s = 0; s < 3; s++) {
          bullets.spawn({
            x: this.x + Math.cos(armAngle) * 12,
            y: this.y + Math.sin(armAngle) * 12,
            angle: armAngle + (s - 1) * 0.12,
            speed: 115 + s * 22,
            radius: 3.3,
            damage: this.config.bulletDamage,
            knockback: 50,
            life: 2.4,
            color: '#ff006e',
            owner: 'enemy'
          });
        }
      }
      this.spiralAngle += 0.45;
      callbacks.onShake(3.8, 0.2);
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets: AssetManager): void {
    const px = Math.round(this.x);
    const py = Math.round(this.y);

    if (this.spawnTimer > 0) {
      const progress = 1 - this.spawnTimer / 0.85;
      const r = Math.max(4, Math.round((1 - progress) * 24 + 6));
      ctx.strokeStyle = this.config.primaryColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    // Clear pre-attack telegraph indicator!
    if (this.pendingPattern !== null && this.telegraphTimer > 0) {
      const ratio = 1 - this.telegraphTimer / Math.max(0.01, this.telegraphMax);
      ctx.save();
      if (this.pendingPattern === 1) {
        // Aimed dash / fan warning cone
        ctx.strokeStyle = this.telegraphTimer < 0.15 ? '#ffffff' : 'rgba(255, 77, 109, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(
          px + Math.cos(this.telegraphAimAngle) * 95,
          py + Math.sin(this.telegraphAimAngle) * 95
        );
        ctx.stroke();
      } else {
        // Expanding danger ring before radial/ultimate/hazard burst
        ctx.strokeStyle = this.telegraphTimer < 0.15 ? '#ffffff' : '#ff4d6d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 14 + ratio * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Warning '!' above boss head
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(px - 1, py - 24, 3, 6);
      ctx.fillRect(px - 1, py - 16, 3, 2);
      ctx.restore();
    }

    const bob = Math.round(Math.abs(Math.sin(this.animTime)) * 2);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(px - 12, py + 10, 24, 5);

    if (this.phase >= 2) {
      ctx.strokeStyle = this.phase === 3 ? '#ff006e' : '#ff4d6d';
      ctx.lineWidth = this.phase === 3 ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 17 + Math.sin(this.animTime * 2) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    const sprite = assets.get(this.config.spriteKey);
    ctx.save();
    ctx.translate(px, py - bob);
    if (this.facingLeft) {
      ctx.scale(-1, 1);
    }
    if (sprite) {
      ctx.drawImage(sprite, -16, -16, 32, 32);
    } else {
      ctx.fillStyle = this.config.primaryColor;
      ctx.fillRect(-12, -12, 24, 24);
    }

    if (this.freezeTimer > 0) {
      ctx.fillStyle = 'rgba(144, 224, 239, 0.35)';
      ctx.fillRect(-12, -12, 24, 24);
    }

    if (this.hurtFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(-12, -12, 24, 24);
    }
    ctx.restore();
  }
}
