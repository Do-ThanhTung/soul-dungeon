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
  onDotTick?: (boss: Boss, dmg: number, color: string) => void;
}

export class Boss {
  public readonly id = -999;
  public readonly config: BossConfig;

  public x: number;
  public y: number;
  public radius: number;

  public hp: number;
  public maxHp: number;
  public scaledBulletDamage: number;
  public scaledBlastDamage: number;
  public scaledContactDamage: number;
  public phase: 1 | 2 | 3 = 1;
  public facingLeft = false;

  public spawnTimer = 0.85;
  public hurtFlashTimer = 0;
  public contactTimer = 0;
  public freezeTimer = 0;
  public stunTimer = 0;
  public rootTimer = 0;
  public poisonTimer = 0;
  public poisonDps = 0;
  public burnTimer = 0;
  public burnDps = 0;
  private dotAccum = 0;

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

  constructor(
    config: BossConfig,
    x: number,
    y: number,
    floor: number,
    modeHpScale = 1,
    modeDmgScale = 1
  ) {
    this.config = config;
    this.x = x;
    this.y = y;
    this.radius = config.radius;

    const loopBonus = Math.max(0, floor - 1) * 0.14;
    this.maxHp = Math.max(80, Math.round(config.maxHp * (1 + loopBonus) * modeHpScale));
    this.hp = this.maxHp;
    this.scaledBulletDamage = Math.max(1, Math.round(config.bulletDamage * modeDmgScale));
    this.scaledBlastDamage = Math.max(1, Math.round(config.blastDamage * modeDmgScale));
    this.scaledContactDamage = Math.max(1, Math.round(config.contactDamage * modeDmgScale));
  }

  public get isAlive(): boolean {
    return this.hp > 0;
  }

  public get isActive(): boolean {
    return this.spawnTimer <= 0 && this.isAlive;
  }

  public applyFreeze(duration: number): void {
    if (duration <= 0) return;
    this.freezeTimer = Math.max(this.freezeTimer, duration * 0.5);
  }

  public applyStun(duration: number): void {
    if (duration <= 0) return;
    this.stunTimer = Math.max(this.stunTimer, duration * 0.45);
  }

  public applyRoot(duration: number): void {
    if (duration <= 0) return;
    this.rootTimer = Math.max(this.rootTimer, duration * 0.5);
  }

  public applyPoison(dps: number, duration: number): void {
    if (dps <= 0 || duration <= 0) return;
    this.poisonDps = Math.max(this.poisonDps, dps);
    this.poisonTimer = Math.max(this.poisonTimer, duration);
  }

  public applyBurn(dps: number, duration: number): void {
    if (dps <= 0 || duration <= 0) return;
    this.burnDps = Math.max(this.burnDps, dps);
    this.burnTimer = Math.max(this.burnTimer, duration);
  }

  public takeDamage(damage: number, callbacks: BossCallbacks): boolean {
    if (!this.isActive) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.hurtFlashTimer = 0.1;

    const hpRatio = this.hp / Math.max(1, this.maxHp);
    if (this.phase === 1 && this.hp > 0 && hpRatio <= 0.6) {
      this.phase = 2;
      this.attackTimer = 0.5;
      this.pendingPattern = null;
      this.telegraphTimer = 0;
      callbacks.onPhaseChange(this, 2);
    } else if (this.phase === 2 && this.hp > 0 && hpRatio <= 0.3) {
      this.phase = 3;
      this.attackTimer = 0.42;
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
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.rootTimer = Math.max(0, this.rootTimer - dt);

    if (this.spawnTimer > 0) {
      this.spawnTimer = Math.max(0, this.spawnTimer - dt);
      return;
    }

    if (this.poisonTimer > 0 || this.burnTimer > 0) {
      this.dotAccum += dt;
      if (this.poisonTimer > 0) this.poisonTimer = Math.max(0, this.poisonTimer - dt);
      if (this.burnTimer > 0) this.burnTimer = Math.max(0, this.burnTimer - dt);
      if (this.dotAccum >= 0.5) {
        this.dotAccum -= 0.5;
        if (this.poisonTimer > 0 && this.hp > 1) {
          const d = Math.max(1, Math.round(this.poisonDps * 0.5));
          this.hp = Math.max(1, this.hp - d);
          callbacks.onDotTick?.(this, d, '#8ac926');
        }
        if (this.burnTimer > 0 && this.hp > 1) {
          const d = Math.max(1, Math.round(this.burnDps * 0.5));
          this.hp = Math.max(1, this.hp - d);
          callbacks.onDotTick?.(this, d, '#ff6d00');
        }
      }
    }

    if (this.stunTimer > 0) return;

    const slowMult = this.freezeTimer > 0 ? 0.55 : 1;
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    const dir = normalize(dx, dy);
    this.facingLeft = dx < 0;

    if (this.rootTimer <= 0) {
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
    }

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
        this.attackTimer = this.phase === 3 ? 0.92 : this.phase === 2 ? 1.25 : 1.65;
      }
      return;
    }

    this.attackTimer -= dt * slowMult;
    if (this.attackTimer <= 0) {
      this.pendingPattern = this.patternIndex;
      this.telegraphMax = this.phase === 3 ? 0.4 : this.phase === 2 ? 0.5 : 0.6;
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
    const style = this.config.patternSet ?? 'goblin_king';

    if (pattern === 0) {
      // Unique signature spiral/radial per boss archetype
      const count =
        style === 'frost_wyrm' ? (p === 3 ? 20 : 14) : style === 'void_reaper' ? (p === 3 ? 22 : 16) : p === 3 ? 18 : p === 2 ? 14 : 10;
      this.spiralAngle += style === 'frost_wyrm' ? 0.55 : 0.32;
      for (let i = 0; i < count; i++) {
        const angle = this.spiralAngle + (i / count) * Math.PI * 2;
        bullets.spawn({
          x: this.x + Math.cos(angle) * 12,
          y: this.y + Math.sin(angle) * 12,
          angle,
          speed: (p === 3 ? 136 : p === 2 ? 118 : 100) + (style === 'frost_wyrm' && i % 2 === 0 ? 22 : 0),
          radius: style === 'obsidian' ? 3.8 : 3.1,
          damage: this.scaledBulletDamage,
          knockback: 45,
          life: 2.7,
          color: i % 2 === 0 ? this.config.primaryColor : this.config.accentColor,
          owner: 'enemy',
          bounces: style === 'frost_wyrm' && p >= 2 ? 1 : 0
        });
      }
      callbacks.onShake(2.6, 0.14);
    } else if (pattern === 1) {
      // Dash + Aimed Volley (Void Reaper teleports closer; Obsidian launches heavy boulders)
      if (style === 'void_reaper' && p >= 2) {
        this.x = Math.max(40, Math.min(260, playerX + (Math.random() < 0.5 ? -56 : 56)));
        this.y = Math.max(40, Math.min(168, playerY + (Math.random() - 0.5) * 44));
      } else {
        this.dashTimer = 0.42;
        this.dashDirX = Math.cos(baseAngle);
        this.dashDirY = Math.sin(baseAngle);
      }

      const shots = p === 3 ? 9 : p === 2 ? 7 : 5;
      const spread = p === 3 ? 1.25 : p === 2 ? 1.0 : 0.76;
      for (let i = 0; i < shots; i++) {
        const offset = ((i / (shots - 1)) - 0.5) * spread;
        bullets.spawn({
          x: this.x + Math.cos(baseAngle) * 12,
          y: this.y + Math.sin(baseAngle) * 12,
          angle: baseAngle + offset,
          speed: p === 3 ? 164 : p === 2 ? 146 : 128,
          radius: 3.1,
          damage: this.scaledBulletDamage,
          knockback: 55,
          life: 2.2,
          color: this.config.accentColor,
          owner: 'enemy'
        });
      }
      callbacks.onShake(3.2, 0.16);
    } else if (pattern === 2) {
      // Telegraphed Explosive AoE Zones
      const zoneCount = (style === 'obsidian' ? 2 : 0) + (p === 3 ? 6 : p === 2 ? 4 : 3);
      const fuseTime = p === 3 ? 0.85 : p === 2 ? 1.0 : 1.15;
      for (let i = 0; i < zoneCount; i++) {
        const offsetX = i === 0 ? 0 : (Math.random() - 0.5) * 126;
        const offsetY = i === 0 ? 0 : (Math.random() - 0.5) * 86;
        const tx = Math.max(36, Math.min(268, playerX + offsetX));
        const ty = Math.max(36, Math.min(172, playerY + offsetY));
        callbacks.onSpawnHazard({
          x: tx,
          y: ty,
          radius: p === 3 ? 28 : 24,
          timer: fuseTime,
          maxTimer: fuseTime,
          damage: this.scaledBlastDamage,
          color: this.config.primaryColor
        });
      }
    } else {
      // Phase 3 Ultimate Cross Barrage
      const arms = style === 'astral' || style === 'void_reaper' ? 6 : 4;
      for (let k = 0; k < arms; k++) {
        const armAngle = this.spiralAngle + (k * Math.PI * 2) / arms;
        for (let s = 0; s < 3; s++) {
          bullets.spawn({
            x: this.x + Math.cos(armAngle) * 12,
            y: this.y + Math.sin(armAngle) * 12,
            angle: armAngle + (s - 1) * 0.11,
            speed: 112 + s * 22,
            radius: 3.3,
            damage: this.scaledBulletDamage,
            knockback: 50,
            life: 2.4,
            color: this.config.primaryColor,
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

    if (this.pendingPattern !== null && this.telegraphTimer > 0) {
      const ratio = 1 - this.telegraphTimer / Math.max(0.01, this.telegraphMax);
      ctx.save();
      if (this.pendingPattern === 1) {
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
        ctx.strokeStyle = this.telegraphTimer < 0.15 ? '#ffffff' : '#ff4d6d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 14 + ratio * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(px - 1, py - 24, 3, 6);
      ctx.fillRect(px - 1, py - 16, 3, 2);
      ctx.restore();
    }

    const bob = Math.round(Math.abs(Math.sin(this.animTime)) * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 12, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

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
    if (this.facingLeft) ctx.scale(-1, 1);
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
