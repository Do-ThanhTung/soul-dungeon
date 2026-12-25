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
  onPhaseTwo: (boss: Boss) => void;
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
  public phase: 1 | 2 = 1;
  public facingLeft = false;

  public spawnTimer = 0.85;
  public hurtFlashTimer = 0;
  public contactTimer = 0;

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

    // Gentle scaling for endless loops past floor 3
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

  public takeDamage(damage: number, callbacks: BossCallbacks): boolean {
    if (!this.isActive) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.hurtFlashTimer = 0.1;

    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.attackTimer = 0.65;
      callbacks.onPhaseTwo(this);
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
    this.animTime += dt * (this.phase === 2 ? 10 : 6);
    this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    this.contactTimer = Math.max(0, this.contactTimer - dt);

    if (this.spawnTimer > 0) {
      this.spawnTimer = Math.max(0, this.spawnTimer - dt);
      return;
    }

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    const dir = normalize(dx, dy);
    this.facingLeft = dx < 0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpd = this.config.speed * (this.phase === 2 ? 3.5 : 2.8);
      this.x += this.dashDirX * dashSpd * dt;
      this.y += this.dashDirY * dashSpd * dt;
    } else {
      const moveSpd = this.config.speed * (this.phase === 2 ? 1.25 : 1.0);
      if (dist > 64) {
        this.x += dir.x * moveSpd * dt;
        this.y += dir.y * moveSpd * dt;
      } else {
        // Circle around player slightly
        this.x += -dir.y * moveSpd * 0.55 * dt;
        this.y += dir.x * moveSpd * 0.55 * dt;
      }
    }

    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      this.executePattern(playerX, playerY, dir, bullets, callbacks);
      this.patternIndex = (this.patternIndex + 1) % 3;
      this.attackTimer = this.phase === 2 ? 1.35 : 1.95;
    }
  }

  private executePattern(
    playerX: number,
    playerY: number,
    dirToPlayer: { x: number; y: number },
    bullets: BulletPool,
    callbacks: BossCallbacks
  ): void {
    const isP2 = this.phase === 2;
    const baseAngle = Math.atan2(dirToPlayer.y, dirToPlayer.x);

    if (this.patternIndex === 0) {
      // Pattern 1: Radial / Dual-ring bullet barrage
      const count = isP2 ? 16 : 10;
      this.spiralAngle += 0.35;
      for (let i = 0; i < count; i++) {
        const angle = this.spiralAngle + (i / count) * Math.PI * 2;
        bullets.spawn({
          x: this.x + Math.cos(angle) * 12,
          y: this.y + Math.sin(angle) * 12,
          angle,
          speed: isP2 ? 128 : 105,
          radius: 3.2,
          damage: this.config.bulletDamage,
          knockback: 45,
          life: 2.6,
          color: this.config.primaryColor,
          owner: 'enemy'
        });
      }
      if (isP2) {
        for (let i = 0; i < 8; i++) {
          const angle = this.spiralAngle + Math.PI / 8 + (i / 8) * Math.PI * 2;
          bullets.spawn({
            x: this.x + Math.cos(angle) * 10,
            y: this.y + Math.sin(angle) * 10,
            angle,
            speed: 82,
            radius: 3.5,
            damage: this.config.bulletDamage,
            knockback: 45,
            life: 2.9,
            color: this.config.accentColor,
            owner: 'enemy'
          });
        }
      }
      callbacks.onShake(2.4, 0.14);
    } else if (this.patternIndex === 1) {
      // Pattern 2: Dash + aimed shotgun fan
      this.dashTimer = 0.42;
      this.dashDirX = dirToPlayer.x;
      this.dashDirY = dirToPlayer.y;

      const shots = isP2 ? 7 : 5;
      const spread = isP2 ? 1.05 : 0.78;
      for (let i = 0; i < shots; i++) {
        const offset = ((i / (shots - 1)) - 0.5) * spread;
        bullets.spawn({
          x: this.x + Math.cos(baseAngle) * 12,
          y: this.y + Math.sin(baseAngle) * 12,
          angle: baseAngle + offset,
          speed: isP2 ? 155 : 132,
          radius: 3,
          damage: this.config.bulletDamage,
          knockback: 55,
          life: 2.2,
          color: this.config.accentColor,
          owner: 'enemy'
        });
      }
      callbacks.onShake(3.0, 0.16);
    } else {
      // Pattern 3: Telegraphed Explosive AoE Barrage (clear red warning zones before explosion!)
      const zoneCount = isP2 ? 5 : 3;
      const fuseTime = isP2 ? 0.95 : 1.15;
      for (let i = 0; i < zoneCount; i++) {
        const offsetX = i === 0 ? 0 : (Math.random() - 0.5) * 110;
        const offsetY = i === 0 ? 0 : (Math.random() - 0.5) * 84;
        const tx = Math.max(36, Math.min(268, playerX + offsetX));
        const ty = Math.max(36, Math.min(172, playerY + offsetY));
        callbacks.onSpawnHazard({
          x: tx,
          y: ty,
          radius: isP2 ? 28 : 24,
          timer: fuseTime,
          maxTimer: fuseTime,
          damage: this.config.blastDamage,
          color: this.config.primaryColor
        });
      }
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

    const bob = Math.round(Math.abs(Math.sin(this.animTime)) * 2);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(px - 12, py + 10, 24, 5);

    // Phase 2 enraged aura
    if (this.phase === 2) {
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 1.5;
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

    if (this.hurtFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(-12, -12, 24, 24);
    }
    ctx.restore();
  }
}
