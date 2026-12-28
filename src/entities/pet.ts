import type { AssetManager } from '../core/assets';
import { drawAtlasFrame, drawAtlasWhiteFlash, pickAtlasAnimFrame } from '../core/atlas';
import { distSq, normalize } from '../core/collision';
import type { Pet } from '../data/pets';
import type { BulletPool } from './bullet';
import type { Pickup } from './pickup';

export interface PetTarget {
  x: number;
  y: number;
  isActive: boolean;
  takeDamage: (dmg: number) => void;
}

export class PetCompanion {
  public readonly config: Pet;
  public readonly skinSpriteKey: string;
  public readonly skinAtlasUrl: string;

  public x: number;
  public y: number;
  public hp: number;
  public maxHp: number;
  public facingLeft = false;

  public shieldCooldown = 0;
  public shieldReady = false;
  public phoenixUsedThisFloor = false;

  private attackTimer = 0.5;
  private hurtFlash = 0;
  private animTime = 0;
  private isMoving = false;

  constructor(config: Pet, skinSpriteKey: string, x: number, y: number, skinAtlasUrl?: string) {
    this.config = config;
    this.skinSpriteKey = skinSpriteKey;
    this.skinAtlasUrl = skinAtlasUrl || config.atlasUrl;
    this.x = x;
    this.y = y;
    this.maxHp = config.hp;
    this.hp = config.hp;
    this.shieldReady = config.passiveId === 'shield_10s';
  }

  public get isAlive(): boolean {
    return this.hp > 0;
  }

  public reviveFull(x: number, y: number): void {
    this.hp = this.maxHp;
    this.x = x;
    this.y = y;
    this.phoenixUsedThisFloor = false;
    if (this.config.passiveId === 'shield_10s') {
      this.shieldReady = true;
      this.shieldCooldown = 0;
    }
  }

  public takeDamage(dmg: number): void {
    if (!this.isAlive) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtFlash = 0.16;
  }

  public tryBlockBullet(): boolean {
    if (!this.isAlive || this.config.passiveId !== 'shield_10s' || !this.shieldReady) {
      return false;
    }
    this.shieldReady = false;
    this.shieldCooldown = 10;
    return true;
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    targets: PetTarget[],
    pickups: Pickup[],
    bullets: BulletPool,
    onCollectPickup: (p: Pickup) => void,
    onAttackSfx?: () => void
  ): void {
    this.animTime += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);

    if (this.config.passiveId === 'shield_10s' && !this.shieldReady) {
      this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
      if (this.shieldCooldown <= 0) {
        this.shieldReady = true;
      }
    }

    if (!this.isAlive) {
      this.isMoving = false;
      return;
    }

    this.attackTimer = Math.max(0, this.attackTimer - dt);

    // 1. Pickup-seeking behavior
    let pickupGoal: Pickup | null = null;
    if (
      this.config.behavior === 'pickup' ||
      this.config.behavior === 'looter' ||
      this.config.passiveId === 'gem_magnet'
    ) {
      let bestD = 125 * 125;
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        if (p.kind === 'weapon') continue;
        if (this.config.passiveId === 'gem_magnet' && p.kind !== 'gem') continue;
        const d = distSq(this.x, this.y, p.x, p.y);
        if (d < 14 * 14) {
          pickups.splice(i, 1);
          onCollectPickup(p);
          continue;
        }
        if (d < bestD) {
          bestD = d;
          pickupGoal = p;
        }
      }
    }

    // 2. Find nearest active enemy
    let nearestEnemy: PetTarget | null = null;
    let enemyDistSq = 145 * 145;
    if (this.config.damage > 0 && this.config.attackRate > 0) {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (!t.isActive) continue;
        const d = distSq(this.x, this.y, t.x, t.y);
        if (d < enemyDistSq) {
          enemyDistSq = d;
          nearestEnemy = t;
        }
      }
    }

    const moveSpeed = 104;
    let goalX = playerX - 16;
    let goalY = playerY + 8;

    if (pickupGoal) {
      goalX = pickupGoal.x;
      goalY = pickupGoal.y;
    } else if (nearestEnemy && this.config.behavior !== 'follow') {
      if (this.config.passiveId === 'fireball' || this.config.passiveId === 'shield_10s') {
        if (enemyDistSq > 72 * 72) {
          goalX = nearestEnemy.x;
          goalY = nearestEnemy.y;
        }
      } else {
        goalX = nearestEnemy.x;
        goalY = nearestEnemy.y;
      }
    }

    const dx = goalX - this.x;
    const dy = goalY - this.y;
    const dist = Math.hypot(dx, dy);
    this.isMoving = dist > 10;
    if (this.isMoving) {
      const dir = normalize(dx, dy);
      this.x += dir.x * moveSpeed * dt;
      this.y += dir.y * moveSpeed * dt;
      this.facingLeft = dir.x < 0;
    }

    // Teleport back if stuck too far from player
    if (distSq(this.x, this.y, playerX, playerY) > 220 * 220) {
      this.x = playerX - 12;
      this.y = playerY + 6;
    }

    // 3. Pet Attack (ranged bolt or close bite)
    if (nearestEnemy && this.attackTimer <= 0 && this.config.attackRate > 0) {
      if (
        this.config.passiveId === 'fireball' ||
        this.config.passiveId === 'revive_once' ||
        this.config.passiveId === 'shield_10s'
      ) {
        this.attackTimer = this.config.attackRate;
        const ang = Math.atan2(nearestEnemy.y - this.y, nearestEnemy.x - this.x);
        bullets.spawn({
          x: this.x + Math.cos(ang) * 6,
          y: this.y + Math.sin(ang) * 6,
          angle: ang,
          speed: 220,
          radius: 2.6,
          damage: this.config.damage,
          knockback: 35,
          life: 0.9,
          color: this.config.passiveId === 'shield_10s' ? '#4cc9f0' : '#ff6d00',
          owner: 'player',
          burnDps: this.config.passiveId === 'fireball' ? 2 : 0,
          burnDuration: this.config.passiveId === 'fireball' ? 2 : 0
        });
        onAttackSfx?.();
      } else if (enemyDistSq <= 24 * 24) {
        this.attackTimer = this.config.attackRate;
        nearestEnemy.takeDamage(this.config.damage);
        onAttackSfx?.();
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets: AssetManager): void {
    const px = Math.round(this.x);
    const py = Math.round(this.y);

    if (!this.isAlive) {
      const deadAtlas = assets.getAtlas(this.skinAtlasUrl);
      const deadFrame = deadAtlas ? pickAtlasAnimFrame(deadAtlas, 'dead', 0.5) : null;
      if (deadAtlas && deadFrame) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        const sc = Math.min(0.55, 16 / Math.max(20, deadAtlas.cellWidth));
        drawAtlasFrame(ctx, deadAtlas, deadFrame, px, py + 5, sc, this.facingLeft);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = 'bold 5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ZZZ', px, py - 8);
      return;
    }

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 5, 4.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.shieldReady && this.config.passiveId === 'shield_10s') {
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    const petAtlas = assets.getAtlas(this.skinAtlasUrl);
    const state = this.isMoving ? 'run' : 'idle';
    const frameName = petAtlas ? pickAtlasAnimFrame(petAtlas, state, this.animTime) : null;

    if (petAtlas && frameName) {
      const sc = Math.min(0.56, Math.max(0.38, 17 / Math.max(20, petAtlas.cellWidth)));
      drawAtlasFrame(ctx, petAtlas, frameName, px, py + 6, sc, this.facingLeft);
      if (this.hurtFlash > 0) {
        drawAtlasWhiteFlash(ctx, petAtlas, frameName, px, py + 6, sc, this.facingLeft, 0.85);
      }
    } else {
      const bob = Math.round(Math.abs(Math.sin(this.animTime * 10)) * 1.4);
      const sp = assets.get(this.skinSpriteKey);
      ctx.save();
      ctx.translate(px, py - bob);
      if (this.facingLeft) ctx.scale(-1, 1);
      if (sp) {
        ctx.drawImage(sp, -7, -7, 14, 14);
      }
      if (this.hurtFlash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(-5, -5, 10, 10);
      }
      ctx.restore();
    }

    if (this.hp < this.maxHp) {
      const w = 10;
      const fw = Math.max(1, Math.round((this.hp / this.maxHp) * w));
      ctx.fillStyle = '#14111c';
      ctx.fillRect(px - 5, py - 11, w, 2);
      ctx.fillStyle = '#80ed99';
      ctx.fillRect(px - 5, py - 11, fw, 2);
    }
  }
}
