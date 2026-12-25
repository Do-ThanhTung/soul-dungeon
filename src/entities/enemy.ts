import type { AssetManager } from '../core/assets';
import { normalize } from '../core/collision';
import type { EnemyConfig } from '../core/types';
import { ENEMIES } from '../data/enemies';
import type { BulletPool } from './bullet';

let nextEnemyId = 1;

export interface EnemyUpdateCallbacks {
  onSummon: (enemyId: string, x: number, y: number) => void;
  onExplode: (x: number, y: number, radius: number, damage: number) => void;
  onDotTick?: (enemy: Enemy, dmg: number, color: string) => void;
}

export class Enemy {
  public active = false;
  public id = 0;
  public config: EnemyConfig = ENEMIES[0];

  public x = 0;
  public y = 0;
  public knockVx = 0;
  public knockVy = 0;
  public radius = 6;

  public hp = 1;
  public maxHp = 1;
  public scaledSpeed = 40;
  public scaledDamage = 1;
  public scaledContactDamage = 1;
  public facingLeft = false;

  public spawnTimer = 0.6;
  public attackTimer = 1;
  public contactTimer = 0;
  public hurtFlashTimer = 0;
  public telegraphTimer = 0;

  // Status Effects (Step 4)
  public freezeTimer = 0;
  public stunTimer = 0;
  public rootTimer = 0;
  public slowTimer = 0;
  public slowAmount = 0;
  public poisonTimer = 0;
  public poisonDps = 0;
  public burnTimer = 0;
  public burnDps = 0;
  private dotTickAccum = 0;

  // Charger & Sniper state
  private chargeState: 'idle' | 'windup' | 'charging' = 'idle';
  private chargeTimer = 0;
  private chargeDirX = 0;
  private chargeDirY = 0;
  private sniperAimAngle = 0;
  private radialPhase = 0;
  private summonCount = 0;

  private strafeDir = 1;
  private strafeSwitchTimer = 1.5;
  private animTime = 0;

  constructor(
    config?: EnemyConfig,
    x = 0,
    y = 0,
    floor = 1,
    modeHpScale = 1,
    modeDmgScale = 1,
    modeSpeedScale = 1
  ) {
    if (config) {
      this.reset(config, x, y, floor, modeHpScale, modeDmgScale, modeSpeedScale);
    }
  }

  public reset(
    config: EnemyConfig,
    x: number,
    y: number,
    floor = 1,
    modeHpScale = 1,
    modeDmgScale = 1,
    modeSpeedScale = 1
  ): void {
    this.active = true;
    this.id = nextEnemyId++;
    this.config = config;
    this.x = x;
    this.y = y;
    this.knockVx = 0;
    this.knockVy = 0;
    this.radius = config.radius;

    const hpScale = (1 + (floor - 1) * 0.22) * modeHpScale;
    const dmgBonus = Math.floor((floor - 1) / 3);
    const speedScale = (1 + Math.min(0.4, (floor - 1) * 0.03)) * modeSpeedScale;

    this.maxHp = Math.max(3, Math.round(config.maxHp * hpScale));
    this.hp = this.maxHp;
    this.scaledSpeed = config.speed * speedScale;
    this.scaledDamage = Math.max(1, Math.round((config.attackDamage + dmgBonus) * modeDmgScale));
    this.scaledContactDamage = Math.max(1, Math.round((config.contactDamage + dmgBonus) * modeDmgScale));

    this.spawnTimer = 0.55;
    this.attackTimer = 0.55 + Math.random() * config.attackCooldown * 0.55;
    this.contactTimer = 0;
    this.hurtFlashTimer = 0;
    this.telegraphTimer = 0;
    this.freezeTimer = 0;
    this.stunTimer = 0;
    this.rootTimer = 0;
    this.slowTimer = 0;
    this.slowAmount = 0;
    this.poisonTimer = 0;
    this.poisonDps = 0;
    this.burnTimer = 0;
    this.burnDps = 0;
    this.dotTickAccum = 0;

    this.chargeState = 'idle';
    this.chargeTimer = 0;
    this.summonCount = 0;
    this.radialPhase = 0;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeSwitchTimer = 1.2 + Math.random() * 1.4;
    this.animTime = Math.random() * 10;
  }

  public get isAlive(): boolean {
    return this.active && this.hp > 0;
  }

  public get isActive(): boolean {
    return this.active && this.spawnTimer <= 0 && this.hp > 0;
  }

  public applyFreeze(duration: number): void {
    if (duration <= 0) return;
    this.freezeTimer = Math.max(this.freezeTimer, duration);
  }

  public applyStun(duration: number): void {
    if (duration <= 0) return;
    this.stunTimer = Math.max(this.stunTimer, duration);
  }

  public applyRoot(duration: number): void {
    if (duration <= 0) return;
    this.rootTimer = Math.max(this.rootTimer, duration);
  }

  public applySlow(amount: number, duration: number): void {
    if (duration <= 0 || amount <= 0) return;
    this.slowAmount = Math.max(this.slowAmount, amount);
    this.slowTimer = Math.max(this.slowTimer, duration);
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

  public squashX = 1;
  public squashY = 1;

  public takeDamage(damage: number, knockX: number, knockY: number): boolean {
    if (!this.isActive) return false;
    this.hp -= damage;
    this.hurtFlashTimer = 0.065;
    this.squashX = 1.24;
    this.squashY = 0.78;
    const resist = 1 - this.config.knockbackResist;
    // Guarantee snappy 6-10px knockback feel along projectile direction
    const mag = Math.hypot(knockX, knockY);
    const boosted = mag > 1 && mag < 75 ? 75 / mag : 1;
    this.knockVx += knockX * boosted * resist;
    this.knockVy += knockY * boosted * resist;
    return this.hp <= 0;
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    bullets: BulletPool,
    callbacks: EnemyUpdateCallbacks,
    bulletSpeedMult = 1
  ): void {
    this.animTime += dt * (this.config.flying ? 14 : 8);
    const sLerp = 1 - Math.exp(-16 * dt);
    this.squashX += (1 - this.squashX) * sLerp;
    this.squashY += (1 - this.squashY) * sLerp;
    this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    this.contactTimer = Math.max(0, this.contactTimer - dt);
    this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.slowTimer <= 0) this.slowAmount = 0;

    if (this.spawnTimer > 0) {
      this.spawnTimer = Math.max(0, this.spawnTimer - dt);
      return;
    }

    // DoT ticks (poison / burn) every 0.5s
    if (this.poisonTimer > 0 || this.burnTimer > 0) {
      this.dotTickAccum += dt;
      if (this.poisonTimer > 0) this.poisonTimer = Math.max(0, this.poisonTimer - dt);
      if (this.burnTimer > 0) this.burnTimer = Math.max(0, this.burnTimer - dt);
      if (this.dotTickAccum >= 0.5) {
        this.dotTickAccum -= 0.5;
        if (this.poisonTimer > 0) {
          const d = Math.max(1, Math.round(this.poisonDps * 0.5));
          this.hp -= d;
          callbacks.onDotTick?.(this, d, '#8ac926');
        }
        if (this.burnTimer > 0 && this.hp > 0) {
          const d = Math.max(1, Math.round(this.burnDps * 0.5));
          this.hp -= d;
          callbacks.onDotTick?.(this, d, '#ff6d00');
        }
        if (this.hp <= 0) return;
      }
    }

    // Stunned or deeply frozen enemies pause actions
    if (this.stunTimer > 0) {
      const decay = Math.exp(-10 * dt);
      this.x += this.knockVx * dt;
      this.y += this.knockVy * dt;
      this.knockVx *= decay;
      this.knockVy *= decay;
      return;
    }

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    const dir = normalize(dx, dy);
    this.facingLeft = dx < 0;

    let moveX = 0;
    let moveY = 0;

    switch (this.config.behavior) {
      case 'chaser': {
        moveX = dir.x * this.scaledSpeed;
        moveY = dir.y * this.scaledSpeed;
        break;
      }

      case 'exploder': {
        moveX = dir.x * this.scaledSpeed;
        moveY = dir.y * this.scaledSpeed;
        if (dist <= this.config.attackRange) {
          this.telegraphTimer += dt;
          if (this.telegraphTimer >= 0.35) {
            this.hp = 0;
            callbacks.onExplode(
              this.x,
              this.y,
              this.config.explodeRadius ?? 36,
              this.scaledDamage
            );
            return;
          }
        } else {
          this.telegraphTimer = Math.max(0, this.telegraphTimer - dt * 2);
        }
        break;
      }

      case 'charger': {
        if (this.chargeState === 'idle') {
          moveX = dir.x * this.scaledSpeed;
          moveY = dir.y * this.scaledSpeed;
          this.attackTimer -= dt;
          if (this.attackTimer <= 0 && dist <= this.config.attackRange) {
            this.chargeState = 'windup';
            this.chargeTimer = 0.45;
            this.chargeDirX = dir.x;
            this.chargeDirY = dir.y;
            this.telegraphTimer = 0.45;
          }
        } else if (this.chargeState === 'windup') {
          this.chargeTimer -= dt;
          this.telegraphTimer = Math.max(0, this.chargeTimer);
          if (this.chargeTimer <= 0) {
            this.chargeState = 'charging';
            this.chargeTimer = 0.48;
          }
        } else if (this.chargeState === 'charging') {
          const spd = this.config.chargeSpeed ?? this.scaledSpeed * 3.2;
          moveX = this.chargeDirX * spd;
          moveY = this.chargeDirY * spd;
          this.chargeTimer -= dt;
          if (this.chargeTimer <= 0) {
            this.chargeState = 'idle';
            this.attackTimer = this.config.attackCooldown;
          }
        }
        break;
      }

      case 'ranged':
      case 'spread': {
        const strafe = this.computeRangedMovement(dt, dist, dir);
        moveX = strafe.x;
        moveY = strafe.y;
        this.attackTimer -= dt;
        this.telegraphTimer =
          this.attackTimer <= 0.25 && this.attackTimer > 0 && dist <= this.config.attackRange
            ? this.attackTimer
            : 0;

        if (this.attackTimer <= 0 && dist <= this.config.attackRange) {
          this.attackTimer = this.config.attackCooldown * (0.88 + Math.random() * 0.24);
          this.telegraphTimer = 0;
          const baseAngle = Math.atan2(dy, dx);
          if (this.config.behavior === 'spread') {
            const count = this.config.spreadCount ?? 5;
            const spreadRad = 0.65;
            for (let i = 0; i < count; i++) {
              const offset = ((i / (count - 1)) - 0.5) * spreadRad;
              bullets.spawn({
                x: this.x + Math.cos(baseAngle) * 7,
                y: this.y + Math.sin(baseAngle) * 7,
                angle: baseAngle + offset,
                speed: this.config.bulletSpeed * bulletSpeedMult,
                radius: 2.8,
                damage: this.scaledDamage,
                knockback: 40,
                life: 1.6,
                color: this.config.bulletColor,
                owner: 'enemy'
              });
            }
          } else {
            bullets.spawn({
              x: this.x + Math.cos(baseAngle) * 7,
              y: this.y + Math.sin(baseAngle) * 7,
              angle: baseAngle + (Math.random() - 0.5) * 0.08,
              speed: this.config.bulletSpeed * bulletSpeedMult,
              radius: 3,
              damage: this.scaledDamage,
              knockback: 45,
              life: 2.2,
              color: this.config.bulletColor,
              owner: 'enemy'
            });
          }
        }
        break;
      }

      case 'sniper': {
        const strafe = this.computeRangedMovement(dt, dist, dir);
        this.attackTimer -= dt;
        if (this.attackTimer <= 0.65 && this.attackTimer > 0 && dist <= this.config.attackRange) {
          moveX = 0;
          moveY = 0;
          this.telegraphTimer = this.attackTimer;
          if (this.attackTimer > 0.18) {
            this.sniperAimAngle = Math.atan2(dy, dx);
          }
        } else {
          moveX = strafe.x;
          moveY = strafe.y;
          this.telegraphTimer = 0;
        }

        if (this.attackTimer <= 0 && dist <= this.config.attackRange) {
          this.attackTimer = this.config.attackCooldown;
          this.telegraphTimer = 0;
          bullets.spawn({
            x: this.x + Math.cos(this.sniperAimAngle) * 8,
            y: this.y + Math.sin(this.sniperAimAngle) * 8,
            angle: this.sniperAimAngle,
            speed: this.config.bulletSpeed * bulletSpeedMult,
            radius: 3,
            damage: this.scaledDamage,
            knockback: 65,
            life: 1.8,
            color: this.config.bulletColor,
            owner: 'enemy'
          });
        }
        break;
      }

      case 'radial': {
        moveX = dir.x * this.scaledSpeed * 0.4;
        moveY = dir.y * this.scaledSpeed * 0.4;
        this.attackTimer -= dt;
        this.telegraphTimer = this.attackTimer <= 0.3 && this.attackTimer > 0 ? this.attackTimer : 0;
        if (this.attackTimer <= 0) {
          this.attackTimer = this.config.attackCooldown;
          this.telegraphTimer = 0;
          const count = this.config.radialCount ?? 8;
          this.radialPhase += Math.PI / count;
          for (let i = 0; i < count; i++) {
            const angle = this.radialPhase + (i / count) * Math.PI * 2;
            bullets.spawn({
              x: this.x + Math.cos(angle) * 7,
              y: this.y + Math.sin(angle) * 7,
              angle,
              speed: this.config.bulletSpeed * bulletSpeedMult,
              radius: 3,
              damage: this.scaledDamage,
              knockback: 35,
              life: 2.3,
              color: this.config.bulletColor,
              owner: 'enemy'
            });
          }
        }
        break;
      }

      case 'summoner': {
        const strafe = this.computeRangedMovement(dt, dist, dir);
        moveX = strafe.x;
        moveY = strafe.y;
        this.attackTimer -= dt;
        this.telegraphTimer = this.attackTimer <= 0.4 && this.attackTimer > 0 ? this.attackTimer : 0;

        if (this.attackTimer <= 0) {
          this.attackTimer = this.config.attackCooldown;
          this.telegraphTimer = 0;
          const maxSum = this.config.maxSummons ?? 2;
          if (this.config.summonEnemyId && this.summonCount < maxSum) {
            this.summonCount++;
            const angle = Math.random() * Math.PI * 2;
            callbacks.onSummon(
              this.config.summonEnemyId,
              this.x + Math.cos(angle) * 16,
              this.y + Math.sin(angle) * 16
            );
          } else {
            const angle = Math.atan2(dy, dx);
            bullets.spawn({
              x: this.x + Math.cos(angle) * 7,
              y: this.y + Math.sin(angle) * 7,
              angle,
              speed: (this.config.bulletSpeed || 110) * bulletSpeedMult,
              radius: 3,
              damage: this.scaledDamage,
              knockback: 40,
              life: 2.0,
              color: this.config.bulletColor,
              owner: 'enemy'
            });
          }
        }
        break;
      }
    }

    const moveFactor =
      this.rootTimer > 0
        ? 0
        : this.freezeTimer > 0
          ? 0.28
          : Math.max(0.25, 1 - this.slowAmount);

    this.x += (moveX * moveFactor + this.knockVx) * dt;
    this.y += (moveY * moveFactor + this.knockVy) * dt;

    const decay = Math.exp(-10 * dt);
    this.knockVx *= decay;
    this.knockVy *= decay;
  }

  private computeRangedMovement(dt: number, dist: number, dir: { x: number; y: number }) {
    this.strafeSwitchTimer -= dt;
    if (this.strafeSwitchTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeSwitchTimer = 1.4 + Math.random() * 1.5;
    }
    const pref = this.config.preferredDistance;
    if (dist > pref + 18) {
      return { x: dir.x * this.scaledSpeed, y: dir.y * this.scaledSpeed };
    }
    if (dist < pref - 16) {
      return { x: -dir.x * this.scaledSpeed * 0.85, y: -dir.y * this.scaledSpeed * 0.85 };
    }
    return {
      x: -dir.y * this.strafeDir * this.scaledSpeed * 0.65,
      y: dir.x * this.strafeDir * this.scaledSpeed * 0.65
    };
  }

  public render(ctx: CanvasRenderingContext2D, assets: AssetManager): void {
    if (!this.active) return;
    const px = Math.round(this.x);
    const py = Math.round(this.y);

    if (this.spawnTimer > 0) {
      const progress = 1 - this.spawnTimer / 0.55;
      const r = Math.max(2, Math.round((1 - progress) * 10 + 3));
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py + 2, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 77, 109, 0.3)';
      ctx.fillRect(px - 2, py - 2, 4, 4);
      return;
    }

    if (this.config.behavior === 'sniper' && this.telegraphTimer > 0) {
      ctx.save();
      ctx.strokeStyle = this.telegraphTimer < 0.2 ? '#ffffff' : 'rgba(255, 0, 110, 0.7)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(
        px + Math.cos(this.sniperAimAngle) * 200,
        py + Math.sin(this.sniperAimAngle) * 200
      );
      ctx.stroke();
      ctx.restore();
    }

    if (this.config.behavior === 'charger' && this.chargeState === 'windup') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 159, 28, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + this.chargeDirX * 52, py + this.chargeDirY * 52);
      ctx.stroke();
      ctx.restore();
    }

    if (this.config.behavior === 'exploder' && this.telegraphTimer > 0) {
      const r = this.config.explodeRadius ?? 36;
      ctx.strokeStyle = '#ff6d00';
      ctx.fillStyle = 'rgba(255, 109, 0, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const bob = this.config.flying
      ? Math.round(3 + Math.sin(this.animTime) * 2.5)
      : Math.round(Math.abs(Math.sin(this.animTime)) * 1.2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 6, 5.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const enemySheet = assets.animBank.get(`enemy_${this.config.id}`);
    if (enemySheet) {
      enemySheet.play(this.hp <= 0 ? 'dead' : 'run');
      const scale = Math.min(0.6, Math.max(0.45, 20 / enemySheet.atlas.frameWidth));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, py + 7);
      ctx.scale(this.squashX, this.squashY);
      enemySheet.draw(ctx, 0, 0, this.facingLeft, scale);
      if (this.hurtFlashTimer > 0) {
        assets.drawSheetWhiteFlash(ctx, enemySheet, 0, 0, this.facingLeft, scale, 0.88);
      }
      ctx.restore();
    } else {
      const sprite = assets.get(this.config.spriteKey);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, py - bob);
      ctx.scale((this.facingLeft ? -1 : 1) * this.squashX, this.squashY);
      if (sprite) {
        ctx.drawImage(sprite, -8, -8, 16, 16);
      } else {
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(-6, -6, 12, 12);
      }

      if (this.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(144, 224, 239, 0.45)';
        ctx.fillRect(-6, -7, 12, 14);
      } else if (this.poisonTimer > 0) {
        ctx.fillStyle = 'rgba(138, 201, 38, 0.35)';
        ctx.fillRect(-6, -7, 12, 14);
      } else if (this.burnTimer > 0) {
        ctx.fillStyle = 'rgba(255, 109, 0, 0.35)';
        ctx.fillRect(-6, -7, 12, 14);
      }

      if (
        this.hurtFlashTimer > 0 ||
        (this.chargeState === 'windup' && Math.floor(this.chargeTimer * 24) % 2 === 0)
      ) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(-6, -7, 12, 14);
      }
      ctx.restore();
    }

    // Druid vine snare visual
    if (this.rootTimer > 0) {
      ctx.strokeStyle = '#52b788';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px - 6, py + 2, 12, 4);
    }

    if (this.stunTimer > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(px - 4, py - 14, 2, 2);
      ctx.fillRect(px + 2, py - 14, 2, 2);
    } else if (this.telegraphTimer > 0 && this.config.behavior !== 'sniper') {
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(px - 1, py - 14, 2, 4);
      ctx.fillRect(px - 1, py - 9, 2, 1);
    }

    if (this.hp < this.maxHp) {
      const barW = 14;
      const fillW = Math.max(1, Math.round((this.hp / this.maxHp) * barW));
      ctx.fillStyle = '#14111c';
      ctx.fillRect(px - 7, py - 12, barW + 2, 4);
      ctx.fillStyle = '#ef476f';
      ctx.fillRect(px - 6, py - 11, fillW, 2);
    }
  }
}

/** Pre-allocated Enemy object pool to prevent GC spikes with 30+ simultaneous enemies. */
export class EnemyPool {
  private readonly pool: Enemy[];

  constructor(capacity = 64) {
    this.pool = Array.from({ length: capacity }, () => new Enemy());
  }

  public acquire(
    config: EnemyConfig,
    x: number,
    y: number,
    floor = 1,
    modeHpScale = 1,
    modeDmgScale = 1,
    modeSpeedScale = 1
  ): Enemy | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) {
        this.pool[i].reset(config, x, y, floor, modeHpScale, modeDmgScale, modeSpeedScale);
        return this.pool[i];
      }
    }
    return null;
  }

  public release(enemy: Enemy): void {
    enemy.active = false;
  }

  public releaseAll(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }
}
