import type { AssetManager } from '../core/assets';
import type { BuffConfig, CharacterConfig, Vec2, WeaponConfig } from '../core/types';
import type { BulletPool } from './bullet';

export interface MeleeSlash {
  x: number;
  y: number;
  angle: number;
  range: number;
  arcRad: number;
  damage: number;
  knockback: number;
  destroysEnemyBullets: boolean;
  freezeDuration: number;
  chainLightning: number;
  chainRange: number;
  color: string;
  life: number;
  maxLife: number;
}

export class Player {
  public readonly config: CharacterConfig;

  public x: number;
  public y: number;
  public vx = 0;
  public vy = 0;
  public knockVx = 0;
  public knockVy = 0;
  public radius: number;

  public hp: number;
  public maxHp: number;
  public armor: number;
  public maxArmor: number;
  public tempArmor = 0;
  public energy: number;
  public maxEnergy: number;

  public coins = 0;
  public gems = 0;
  public hpPotions = 1;
  public energyPotions = 1;

  public weapons: WeaponConfig[];
  public activeWeaponIndex = 0;
  public buffs: BuffConfig[] = [];

  public aimAngle = 0;
  public facingLeft = false;

  public fireCooldown = 0;
  public recoilOffset = 0;
  public muzzleFlashTimer = 0;
  public activeSlash: MeleeSlash | null = null;
  private swingFlip = 1;

  public skillCooldown = 0;
  public skillActiveTimer = 0;

  public invulnTimer = 0;
  public hurtFlashTimer = 0;
  public timeSinceDamaged = 99;
  private armorRegenAccum = 0;

  // Stat multipliers for Step 3 buffs & Step 4 hero skills
  public damageBonus = 0;
  public fireRateMult = 1;
  public speedMult = 1;
  public armorRegenMult = 1;
  public energyRegenRate = 0;
  public vampiricLevel = 0;
  public vampiricKillCounter = 0;

  private walkAnimTime = 0;
  private isMoving = false;

  constructor(
    config: CharacterConfig,
    startingWeapon: WeaponConfig,
    x: number,
    y: number
  ) {
    this.config = config;
    this.x = x;
    this.y = y;
    this.radius = config.radius;

    this.maxHp = config.maxHp;
    this.hp = config.maxHp;
    this.maxArmor = config.maxArmor;
    this.armor = config.maxArmor;
    this.maxEnergy = config.maxEnergy;
    this.energy = config.maxEnergy;

    this.weapons = [startingWeapon];
  }

  public get activeWeapon(): WeaponConfig {
    return this.weapons[this.activeWeaponIndex];
  }

  public get isAlive(): boolean {
    return this.hp > 0;
  }

  public swapWeapon(): boolean {
    if (this.weapons.length < 2) return false;
    this.activeWeaponIndex = (this.activeWeaponIndex + 1) % this.weapons.length;
    this.fireCooldown = 0.08;
    return true;
  }

  public selectWeaponSlot(index: number): boolean {
    if (index < 0 || index >= this.weapons.length || index === this.activeWeaponIndex) {
      return false;
    }
    this.activeWeaponIndex = index;
    this.fireCooldown = 0.08;
    return true;
  }

  /**
   * Equips a picked-up weapon into an empty slot (up to 2 weapons),
   * or swaps it with the currently active weapon and returns the dropped weapon.
   */
  public pickupWeapon(newWeapon: WeaponConfig): WeaponConfig | null {
    if (this.weapons.length < 2) {
      this.weapons.push(newWeapon);
      this.activeWeaponIndex = this.weapons.length - 1;
      return null;
    }
    const dropped = this.weapons[this.activeWeaponIndex];
    this.weapons[this.activeWeaponIndex] = newWeapon;
    return dropped;
  }

  public useHpPotion(): boolean {
    if (this.hpPotions <= 0 || this.hp >= this.maxHp) return false;
    this.hpPotions--;
    this.hp = Math.min(this.maxHp, this.hp + 3);
    return true;
  }

  public useEnergyPotion(): boolean {
    if (this.energyPotions <= 0 || this.energy >= this.maxEnergy) return false;
    this.energyPotions--;
    this.energy = Math.min(this.maxEnergy, this.energy + 60);
    return true;
  }

  public isStealthed = false;
  public isRaging = false;
  public dashTimer = 0;
  public dashVx = 0;
  public dashVy = 0;

  public tryUseSkill(
    moveInput: Vec2,
    bullets: BulletPool
  ): { used: boolean; label: string; color: string; spawnTurret?: boolean } {
    const skill = this.config.skill;
    if (this.skillCooldown > 0) return { used: false, label: '', color: '' };
    if (this.energy < skill.energyCost) return { used: false, label: '', color: '' };

    this.energy -= skill.energyCost;
    this.skillCooldown = skill.cooldown;
    this.skillActiveTimer = skill.duration;

    switch (skill.id) {
      case 'temp_shield': {
        this.tempArmor = skill.bonusArmor ?? 4;
        return { used: true, label: `+${this.tempArmor} GIÁP`, color: '#ffd166' };
      }
      case 'dash': {
        const len = Math.hypot(moveInput.x, moveInput.y);
        const dx = len > 0.1 ? moveInput.x / len : Math.cos(this.aimAngle);
        const dy = len > 0.1 ? moveInput.y / len : Math.sin(this.aimAngle);
        const spd = skill.dashSpeed ?? 290;
        this.dashVx = dx * spd;
        this.dashVy = dy * spd;
        this.dashTimer = skill.duration;
        this.invulnTimer = Math.max(this.invulnTimer, skill.duration + 0.2);
        return { used: true, label: 'DASH!', color: '#80ed99' };
      }
      case 'arcane_nova': {
        const count = 10;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2;
          bullets.spawn({
            x: this.x + Math.cos(angle) * 8,
            y: this.y + Math.sin(angle) * 8,
            angle,
            speed: 190,
            radius: 3,
            damage: 7 + this.damageBonus,
            knockback: 55,
            life: 1.5,
            color: '#c77dff',
            owner: 'player',
            homing: 7.5
          });
        }
        return { used: true, label: 'ARCANE STORM!', color: '#c77dff' };
      }
      case 'stealth': {
        this.isStealthed = true;
        return { used: true, label: 'TÀNG HÌNH!', color: '#a2d2ff' };
      }
      case 'turret': {
        return { used: true, label: 'ĐẶT TURRET!', color: '#ff9f1c', spawnTurret: true };
      }
      case 'rage': {
        this.isRaging = true;
        return { used: true, label: 'CUỒNG NỘ!', color: '#ef476f' };
      }
      default:
        return { used: true, label: skill.name, color: '#ffd166' };
    }
  }

  public tryFire(
    bullets: BulletPool
  ): { fired: boolean; isMelee: boolean; shake: number; slash: MeleeSlash | null } {
    const weapon = this.activeWeapon;
    if (this.fireCooldown > 0) {
      return { fired: false, isMelee: false, shake: 0, slash: null };
    }
    if (this.energy < weapon.energyCost) {
      return { fired: false, isMelee: false, shake: 0, slash: null };
    }

    const rageRate = this.isRaging ? this.config.skill.fireRateMult ?? 1.85 : 1;
    const rageDmg = this.isRaging ? 2 : 0;
    const stealthMult = this.isStealthed ? this.config.skill.damageMult ?? 2.0 : 1;
    if (this.isStealthed) {
      this.isStealthed = false;
      this.skillActiveTimer = 0;
    }

    const finalDamage = Math.round((weapon.damage + this.damageBonus + rageDmg) * stealthMult);

    this.energy -= weapon.energyCost;
    this.fireCooldown = 1 / (weapon.fireRate * this.fireRateMult * rageRate);
    this.recoilOffset = weapon.category === 'melee' ? 0 : 3;
    this.muzzleFlashTimer = weapon.category === 'melee' ? 0 : 0.05;

    let slash: MeleeSlash | null = null;

    if (weapon.category === 'melee' || weapon.meleeRange) {
      const arcRad = ((weapon.meleeArc ?? 120) * Math.PI) / 180;
      slash = {
        x: this.x,
        y: this.y,
        angle: this.aimAngle,
        range: weapon.meleeRange ?? 28,
        arcRad,
        damage: finalDamage,
        knockback: weapon.knockback,
        destroysEnemyBullets: weapon.destroysEnemyBullets ?? true,
        freezeDuration: weapon.freezeDuration ?? 0,
        chainLightning: weapon.chainLightning ?? 0,
        chainRange: weapon.chainRange ?? 60,
        color: stealthMult > 1 ? '#ff4d6d' : weapon.bulletColor,
        life: weapon.bulletLife || 0.16,
        maxLife: weapon.bulletLife || 0.16
      };
      this.activeSlash = slash;
      this.swingFlip *= -1;
    }

    if (weapon.bulletSpeed > 0) {
      const muzzleDist = 10;
      const spawnX = this.x + Math.cos(this.aimAngle) * muzzleDist;
      const spawnY = this.y + Math.sin(this.aimAngle) * muzzleDist;

      const spreadRad = (weapon.spread * Math.PI) / 180;
      const count = Math.max(1, weapon.projectileCount);

      for (let i = 0; i < count; i++) {
        const randomOffset = (Math.random() - 0.5) * spreadRad * 0.45;
        const fanOffset =
          count > 1 ? ((i / (count - 1)) - 0.5) * spreadRad : 0;
        bullets.spawn({
          x: spawnX,
          y: spawnY,
          angle: this.aimAngle + fanOffset + randomOffset,
          speed: weapon.bulletSpeed,
          radius: weapon.bulletRadius,
          damage: finalDamage,
          knockback: weapon.knockback,
          life: weapon.bulletLife,
          color: stealthMult > 1 ? '#ff4d6d' : weapon.bulletColor,
          owner: 'player',
          pierce: weapon.pierce ?? 0,
          bounces: weapon.bounces ?? 0,
          homing: weapon.homing ?? 0,
          explosiveRadius: weapon.explosiveRadius ?? 0,
          freezeDuration: weapon.freezeDuration ?? 0,
          chainLightning: weapon.chainLightning ?? 0,
          chainRange: weapon.chainRange ?? 60
        });
      }
    }

    return {
      fired: true,
      isMelee: weapon.category === 'melee',
      shake: weapon.recoilShake,
      slash
    };
  }

  public takeDamage(amount: number, knockX = 0, knockY = 0): boolean {
    if (this.invulnTimer > 0 || !this.isAlive) return false;

    let remaining = amount;
    this.timeSinceDamaged = 0;
    this.armorRegenAccum = 0;
    this.invulnTimer = 0.65;
    this.hurtFlashTimer = 0.16;

    if (this.tempArmor > 0) {
      const absorbed = Math.min(this.tempArmor, remaining);
      this.tempArmor -= absorbed;
      remaining -= absorbed;
    }

    if (remaining > 0 && this.armor > 0) {
      const absorbed = Math.min(this.armor, remaining);
      this.armor -= absorbed;
      remaining -= absorbed;
    }

    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
    }

    this.knockVx += knockX;
    this.knockVy += knockY;
    return true;
  }

  public applyBuff(buff: BuffConfig): void {
    this.buffs.push(buff);
    switch (buff.effect) {
      case 'max_hp':
        this.maxHp += buff.value;
        this.hp = Math.min(this.maxHp, this.hp + buff.value);
        break;
      case 'max_armor':
        this.maxArmor += buff.value;
        this.armor = this.maxArmor;
        break;
      case 'fire_rate':
        this.fireRateMult += buff.value;
        break;
      case 'damage':
        this.damageBonus += buff.value;
        break;
      case 'speed':
        this.speedMult += buff.value;
        break;
      case 'max_energy':
        this.maxEnergy += buff.value;
        this.energy = Math.min(this.maxEnergy, this.energy + buff.value + 20);
        break;
      case 'energy_regen':
        this.energyRegenRate += buff.value;
        this.energy = Math.min(this.maxEnergy, this.energy + 35);
        break;
      case 'armor_regen':
        this.armorRegenMult += buff.value;
        break;
      case 'vampiric':
        this.vampiricLevel += buff.value;
        break;
      case 'potions':
        this.hpPotions += buff.value;
        this.energyPotions += buff.value;
        break;
    }
  }

  public onEnemyKilled(): boolean {
    if (this.vampiricLevel <= 0) return false;
    this.vampiricKillCounter++;
    const threshold = Math.max(4, 9 - this.vampiricLevel);
    if (this.vampiricKillCounter >= threshold) {
      this.vampiricKillCounter = 0;
      if (this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 1);
        return true;
      }
    }
    return false;
  }

  public update(dt: number, moveInput: Vec2, aimTarget: Vec2 | null): void {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 22);

    if (this.activeSlash) {
      this.activeSlash.life -= dt;
      this.activeSlash.x = this.x;
      this.activeSlash.y = this.y;
      if (this.activeSlash.life <= 0) {
        this.activeSlash = null;
      }
    }

    if (this.skillActiveTimer > 0) {
      this.skillActiveTimer = Math.max(0, this.skillActiveTimer - dt);
      if (this.skillActiveTimer === 0) {
        this.tempArmor = 0;
        this.isStealthed = false;
        this.isRaging = false;
      }
    }

    this.timeSinceDamaged += dt;
    const regenDelay = this.config.armorRegenDelay / Math.max(1, this.armorRegenMult * 0.85);
    if (this.timeSinceDamaged >= regenDelay && this.armor < this.maxArmor) {
      this.armorRegenAccum += this.config.armorRegenRate * this.armorRegenMult * dt;
      if (this.armorRegenAccum >= 1) {
        const gain = Math.floor(this.armorRegenAccum);
        this.armor = Math.min(this.maxArmor, this.armor + gain);
        this.armorRegenAccum -= gain;
      }
    }

    if (this.energyRegenRate > 0 && this.energy < this.maxEnergy) {
      this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegenRate * dt);
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.x += this.dashVx * dt;
      this.y += this.dashVy * dt;
    } else {
      const stealthSpeed = this.isStealthed ? 1.35 : 1;
      const moveSpeed = this.config.speed * this.speedMult * stealthSpeed;
      this.vx = moveInput.x * moveSpeed;
      this.vy = moveInput.y * moveSpeed;

      this.x += (this.vx + this.knockVx) * dt;
      this.y += (this.vy + this.knockVy) * dt;
    }

    const decay = Math.exp(-12 * dt);
    this.knockVx *= decay;
    this.knockVy *= decay;

    this.isMoving = Math.hypot(moveInput.x, moveInput.y) > 0.05;
    if (this.isMoving) {
      this.walkAnimTime += dt * 12;
    } else {
      this.walkAnimTime = 0;
    }

    if (aimTarget) {
      this.aimAngle = Math.atan2(aimTarget.y - this.y, aimTarget.x - this.x);
      this.facingLeft = Math.cos(this.aimAngle) < 0;
    } else if (this.isMoving) {
      this.aimAngle = Math.atan2(moveInput.y, moveInput.x);
      this.facingLeft = Math.cos(this.aimAngle) < 0;
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets: AssetManager): void {
    const px = Math.round(this.x);
    const py = Math.round(this.y);
    const bob = this.isMoving ? Math.round(Math.abs(Math.sin(this.walkAnimTime)) * 1.5) : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(px - 5, py + 5, 10, 3);

    if (this.skillActiveTimer > 0 && this.tempArmor > 0) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.isRaging) {
      ctx.strokeStyle = '#ef476f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.dashTimer > 0) {
      ctx.strokeStyle = '#80ed99';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    const blinkSkip = this.invulnTimer > 0 && this.dashTimer <= 0 && Math.floor(this.invulnTimer * 18) % 2 === 0;
    if (!blinkSkip) {
      const sprite = assets.get(this.config.spriteKey);
      ctx.save();
      if (this.isStealthed) {
        ctx.globalAlpha = 0.38;
      }
      ctx.translate(px, py - bob);
      if (this.facingLeft) {
        ctx.scale(-1, 1);
      }
      if (sprite) {
        ctx.drawImage(sprite, -8, -8, 16, 16);
      } else {
        ctx.fillStyle = '#4cc9f0';
        ctx.fillRect(-6, -6, 12, 12);
      }

      if (this.hurtFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillRect(-6, -7, 12, 14);
      }
      ctx.restore();
    }

    // Draw equipped weapon
    const weaponSprite = assets.get(this.activeWeapon.spriteKey);
    ctx.save();
    ctx.translate(px, py + 1 - bob);
    const swingAngle =
      this.activeSlash && this.activeWeapon.category === 'melee'
        ? this.aimAngle +
          this.swingFlip * (this.activeSlash.life / this.activeSlash.maxLife - 0.5) * 1.4
        : this.aimAngle;
    ctx.rotate(swingAngle);
    if (this.facingLeft) {
      ctx.scale(1, -1);
    }
    const offsetX = 4 - this.recoilOffset;
    if (weaponSprite) {
      ctx.drawImage(weaponSprite, offsetX - 4, -8, 16, 16);
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(offsetX, -2, 8, 4);
    }

    if (this.muzzleFlashTimer > 0) {
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(offsetX + 9, -2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(offsetX + 10, -1, 2, 2);
    }
    ctx.restore();

    // Render melee slash arc
    if (this.activeSlash) {
      const s = this.activeSlash;
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py, s.range * 0.85, s.angle - s.arcRad / 2, s.angle + s.arcRad / 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, s.range * 0.92, s.angle - s.arcRad / 2, s.angle + s.arcRad / 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
