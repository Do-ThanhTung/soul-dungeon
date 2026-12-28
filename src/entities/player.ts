import type { AssetManager } from '../core/assets';
import {
  drawAtlasFrame,
  drawAtlasFrameCentered,
  drawAtlasWhiteFlash,
  pickAtlasAnimFrame,
  pickAtlasEffectFrame,
  type EffectGroupKey
} from '../core/atlas';
import type { BuffConfig, CharacterConfig, Vec2, WeaponConfig } from '../core/types';
import {
  canMergeWeapons,
  mergeWeapons,
  type MechConfig,
  type MountConfig
} from '../data';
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
  poisonDps: number;
  poisonDuration: number;
  burnDps: number;
  burnDuration: number;
  stunDuration: number;
  lifesteal: number;
  isCrit: boolean;
  color: string;
  life: number;
  maxLife: number;
}

export interface SkillUseResult {
  used: boolean;
  label: string;
  color: string;
  behavior: string;
  spawnTurrets?: number;
  spawnSkeletons?: number;
  spawnFlasks?: number;
  spawnOrbs?: { count: number; deflectBullets: boolean; color: string; duration: number };
  spawnBats?: number;
  rootEnemies?: { radius: number; duration: number; damage: number };
  clearBulletsRadius?: number;
  vSlashWaves?: number;
}

export class Player {
  public readonly config: CharacterConfig;
  public readonly skinSpriteKey: string;
  public readonly skinAtlasUrl: string;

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
  public keys = 1;
  public hpPotions = 1;
  public energyPotions = 1;

  public weapons: WeaponConfig[];
  public activeWeaponIndex = 0;
  public buffs: BuffConfig[] = [];

  // Mech & Mount support
  public mech: MechConfig | null = null;
  public mechHp = 0;
  public mechMaxHp = 0;
  public mount: MountConfig | null = null;
  public mountHp = 0;
  public mountMaxHp = 0;

  public aimAngle = 0;
  public facingLeft = false;

  public fireCooldown = 0;
  public recoilOffset = 0;
  public muzzleFlashTimer = 0;
  public activeSlash: MeleeSlash | null = null;
  private swingFlip = 1;
  private elementIndex = 0;

  public skillCooldown = 0;
  public skillMaxCooldown = 1;
  public skillActiveTimer = 0;
  public skillFxTimer = 0;

  public invulnTimer = 0;
  public hurtFlashTimer = 0;
  public timeSinceDamaged = 99;
  private armorRegenAccum = 0;

  // Multipliers & Modifiers
  public damageBonus = 0;
  public damagePercentBonus = 0;
  public meleeDamageMult = 1;
  public fireRateMult = 1;
  public speedMult = 1;
  public energyCostMult = 1;
  public armorRegenMult = 1;
  public energyRegenRate = 0;
  public bonusPierce = 0;
  public extraDamageTaken = 0;
  public vampiricLevel = 0;
  public vampiricKillCounter = 0;

  // Active Skill States (supports all 42 characters & 1..3 skills each)
  public isDualWield = false;
  public isSuperiorFire = false;
  public isChaoticStrike = false;
  public isStealthed = false;
  public isRaging = false;
  public isFocusSlow = false;
  public isHolyShield = false;
  public isWolfForm = false;
  public dashTimer = 0;
  public dashVx = 0;
  public dashVy = 0;

  private walkAnimTime = 0;
  private idleTime = 0;
  private isMoving = false;
  public squashX = 1;
  public squashY = 1;
  private stepDustTimer = 0;
  public emittedDust = false;
  public emittedShell = false;
  public deathFadeTimer = 0;

  public triggerSquash(sx: number, sy: number): void {
    this.squashX = sx;
    this.squashY = sy;
  }

  constructor(
    config: CharacterConfig,
    startingWeapon: WeaponConfig,
    x: number,
    y: number,
    skinSpriteKey?: string,
    skinAtlasUrl?: string
  ) {
    this.config = config;
    this.skinSpriteKey = skinSpriteKey || config.spriteKey;
    this.skinAtlasUrl = skinAtlasUrl || config.atlasUrl;
    this.x = x;
    this.y = y;
    this.radius = config.radius;

    this.maxHp = config.maxHp;
    this.hp = config.maxHp;
    this.maxArmor = config.maxArmor;
    this.armor = config.maxArmor;
    this.maxEnergy = config.maxEnergy;
    this.energy = config.maxEnergy;
    this.skillMaxCooldown = config.skill.cooldown;

    this.weapons = [startingWeapon];
  }

  public equipMech(mech: MechConfig): void {
    this.mech = mech;
    this.mechMaxHp = mech.hp;
    this.mechHp = mech.hp;
    this.mount = null;
    this.mountHp = 0;
  }

  public equipMount(mount: MountConfig): void {
    this.mount = mount;
    this.mountMaxHp = mount.hp || 6;
    this.mountHp = this.mountMaxHp;
    this.mech = null;
    this.mechHp = 0;
  }

  public get activeWeapon(): WeaponConfig {
    return this.weapons[this.activeWeaponIndex];
  }

  public get isAlive(): boolean {
    return this.hp > 0;
  }

  public canMergeHeldWeapons(): boolean {
    return this.weapons.length === 2 && canMergeWeapons(this.weapons[0], this.weapons[1]);
  }

  public mergeHeldWeapons(): WeaponConfig | null {
    if (!this.canMergeHeldWeapons()) return null;
    const upgraded = mergeWeapons(this.weapons[0], this.weapons[1]);
    if (!upgraded) return null;
    this.weapons = [upgraded];
    this.activeWeaponIndex = 0;
    return upgraded;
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

  public tryUseSkill(moveInput: Vec2, bullets: BulletPool): SkillUseResult {
    const skill = this.config.skill;
    const cost = Math.max(1, Math.round(skill.energyCost * this.energyCostMult));
    if (this.skillCooldown > 0 || this.energy < cost) {
      return { used: false, label: '', color: '', behavior: skill.behavior };
    }

    this.energy -= cost;
    this.skillCooldown = skill.cooldown;
    this.skillMaxCooldown = skill.cooldown;
    this.skillActiveTimer = skill.duration;
    this.skillFxTimer = Math.max(0.85, skill.duration);
    this.triggerSquash(1.24, 0.78);

    const skillTitle = `${skill.name.toUpperCase()}!`;

    switch (skill.combatArchetype) {
      case 'dual_wield': {
        this.isDualWield = true;
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'superior_fire': {
        this.isSuperiorFire = true;
        if (this.weapons.length < 2) this.isDualWield = true;
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'chaotic_strike': {
        this.isChaoticStrike = true;
        this.isRaging = true;
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'dodge_roll': {
        const len = Math.hypot(moveInput.x, moveInput.y);
        const dx = len > 0.1 ? moveInput.x / len : Math.cos(this.aimAngle);
        const dy = len > 0.1 ? moveInput.y / len : Math.sin(this.aimAngle);
        const spd = skill.params?.dashSpeed ?? 315;
        this.dashVx = dx * spd;
        this.dashVy = dy * spd;
        this.dashTimer = skill.duration;
        this.invulnTimer = Math.max(this.invulnTimer, skill.duration + 0.15);
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'arcane_orbs': {
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          spawnOrbs: {
            count: skill.params?.orbCount ?? 3,
            deflectBullets: false,
            color: skill.color,
            duration: skill.duration
          }
        };
      }
      case 'elf_focus': {
        this.isFocusSlow = true;
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'gas_grenade': {
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          spawnFlasks: skill.params?.flaskCount ?? 3
        };
      }
      case 'twin_turret': {
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          spawnTurrets: skill.params?.turretCount ?? 2
        };
      }
      case 'dark_blade': {
        this.isStealthed = true;
        const dx = Math.cos(this.aimAngle);
        const dy = Math.sin(this.aimAngle);
        this.dashVx = dx * (skill.params?.dashSpeed ?? 245);
        this.dashVy = dy * (skill.params?.dashSpeed ?? 245);
        this.dashTimer = 0.25;
        this.invulnTimer = Math.max(this.invulnTimer, 0.45);
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'pray_heal': {
        const heal = skill.params?.healAmount ?? 3;
        this.hp = Math.min(this.maxHp, this.hp + heal);
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          clearBulletsRadius: 110
        };
      }
      case 'bat_swarm': {
        const count = skill.params?.waveCount ?? 8;
        for (let i = 0; i < count; i++) {
          const ang = this.aimAngle + (i / (count - 1) - 0.5) * 1.4;
          bullets.spawn({
            x: this.x + Math.cos(ang) * 8,
            y: this.y + Math.sin(ang) * 8,
            angle: ang,
            speed: 195,
            radius: 3.2,
            damage: 6 + this.damageBonus,
            knockback: 35,
            life: 1.9,
            color: '#e63946',
            owner: 'player',
            homing: 8.5,
            isBatHeal: true
          });
        }
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior, spawnBats: count };
      }
      case 'holy_shield': {
        this.isHolyShield = true;
        this.invulnTimer = Math.max(this.invulnTimer, skill.duration);
        this.tempArmor = Math.max(this.tempArmor, skill.params?.bonusArmor ?? 6);
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          clearBulletsRadius: 54
        };
      }
      case 'blood_rage': {
        if ((skill.params?.hpCost ?? 0) > 0 && this.hp > 1) {
          this.hp -= skill.params!.hpCost!;
        }
        this.isRaging = true;
        this.invulnTimer = Math.max(this.invulnTimer, Math.min(2.5, skill.duration));
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'vine_snare': {
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          rootEnemies: { radius: 135, duration: skill.params?.rootDuration ?? 3, damage: 6 + this.damageBonus }
        };
      }
      case 'skeleton_army': {
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          spawnSkeletons: skill.params?.summonCount ?? 2
        };
      }
      case 'sword_fly': {
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          spawnOrbs: { count: 4, deflectBullets: true, color: skill.color, duration: skill.duration }
        };
      }
      case 'wolf_transform': {
        this.isWolfForm = true;
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
      }
      case 'v_slash_wave': {
        const angles = [-0.38, 0, 0.38];
        for (const off of angles) {
          const ang = this.aimAngle + off;
          bullets.spawn({
            x: this.x + Math.cos(ang) * 10,
            y: this.y + Math.sin(ang) * 10,
            angle: ang,
            speed: 275,
            radius: 5.5,
            damage: 16 + this.damageBonus * 2,
            knockback: 115,
            life: 0.95,
            color: skill.color,
            owner: 'player',
            pierce: 99,
            destroysEnemyBullets: true,
            isCrit: true
          });
        }
        return {
          used: true,
          label: skillTitle,
          color: skill.color,
          behavior: skill.behavior,
          vSlashWaves: 3
        };
      }
      default:
        return { used: true, label: skillTitle, color: skill.color, behavior: skill.behavior };
    }
  }

  private fireSingleWeaponInstance(
    weapon: WeaponConfig,
    bullets: BulletPool,
    slashes: MeleeSlash[],
    laneBias = 0
  ): boolean {
    const rageDmgMult = this.isRaging ? this.config.skill.params?.damageMult ?? 1.6 : 1;
    const stealthMult = this.isStealthed ? this.config.skill.params?.damageMult ?? 2.0 : 1;

    const totalCritPct =
      (this.config.crit + weapon.critChance) * (this.isFocusSlow ? 2 : 1) * (stealthMult > 1 ? 2 : 1);
    const isCrit = Math.random() * 100 < totalCritPct;
    const critMult = isCrit ? 1.8 : 1;
    const meleeMult = weapon.weaponClass === 'melee' ? this.meleeDamageMult : 1;

    const finalDamage = Math.max(
      1,
      Math.round(
        (weapon.damage + this.damageBonus) *
          (1 + this.damagePercentBonus) *
          meleeMult *
          rageDmgMult *
          stealthMult *
          critMult
      )
    );

    // Chaotic Strike random elemental infusion!
    let chaoticBurn = 0;
    let chaoticFreeze = 0;
    let chaoticPoison = 0;
    let chaoticChain = 0;
    let chaoticColor: string | null = null;
    if (this.isChaoticStrike) {
      const roll = Math.floor(Math.random() * 4);
      if (roll === 0) {
        chaoticBurn = 4;
        chaoticColor = '#ff595e';
      } else if (roll === 1) {
        chaoticFreeze = 1.0;
        chaoticColor = '#4cc9f0';
      } else if (roll === 2) {
        chaoticPoison = 4;
        chaoticColor = '#8ac926';
      } else {
        chaoticChain = 2;
        chaoticColor = '#00f5d4';
      }
    }

    if (weapon.weaponClass === 'melee' || weapon.meleeRange) {
      const arcRad = ((weapon.meleeArc ?? 120) * Math.PI) / 180;
      const makeSlash = (ang: number): MeleeSlash => ({
        x: this.x,
        y: this.y,
        angle: ang,
        range: weapon.meleeRange ?? 30,
        arcRad,
        damage: finalDamage,
        knockback: weapon.knockback,
        destroysEnemyBullets: weapon.destroysEnemyBullets ?? true,
        freezeDuration: Math.max(weapon.freezeDuration ?? 0, chaoticFreeze),
        chainLightning: Math.max(weapon.chainLightning ?? 0, chaoticChain),
        chainRange: weapon.chainRange ?? 72,
        poisonDps: Math.max(weapon.poisonDps ?? 0, chaoticPoison),
        poisonDuration: chaoticPoison > 0 ? 3.0 : weapon.poisonDuration ?? 0,
        burnDps: Math.max(weapon.burnDps ?? 0, chaoticBurn),
        burnDuration: chaoticBurn > 0 ? 3.0 : weapon.burnDuration ?? 0,
        stunDuration: weapon.stunDuration ?? 0,
        lifesteal: weapon.lifesteal ?? 0,
        isCrit,
        color: chaoticColor ?? (isCrit ? '#ffbe0b' : weapon.bulletColor),
        life: Math.min(0.18, weapon.rate * 0.65),
        maxLife: Math.min(0.18, weapon.rate * 0.65)
      });

      const primarySlash = makeSlash(this.aimAngle);
      slashes.push(primarySlash);
      if (weapon.dualDirectionSlash) {
        slashes.push(makeSlash(this.aimAngle + Math.PI));
      }
      this.activeSlash = primarySlash;
      this.swingFlip *= -1;
    }

    if (weapon.bulletSpeed > 0) {
      const muzzleDist = 10;
      const spreadRad = (weapon.spread * Math.PI) / 180;
      const count = Math.max(1, weapon.projectileCount);
      const lanes = (weapon.parallelShots ?? 1) * (this.isDualWield ? 2 : 1);
      const perpX = -Math.sin(this.aimAngle);
      const perpY = Math.cos(this.aimAngle);

      let elemFire = Math.max(weapon.burnDps ?? 0, chaoticBurn);
      let elemFreeze = Math.max(weapon.freezeDuration ?? 0, chaoticFreeze);
      let elemChain = Math.max(weapon.chainLightning ?? 0, chaoticChain);
      let elemPoison = Math.max(weapon.poisonDps ?? 0, chaoticPoison);
      let elemColor = chaoticColor ?? weapon.bulletColor;

      if (weapon.elementCycle) {
        const mode = this.elementIndex % 3;
        this.elementIndex++;
        if (mode === 0) {
          elemFire = 3;
          elemColor = '#ff595e';
        } else if (mode === 1) {
          elemFreeze = 1.0;
          elemColor = '#4cc9f0';
        } else {
          elemChain = 2;
          elemColor = '#00f5d4';
        }
      }

      for (let lane = 0; lane < lanes; lane++) {
        const laneOff = (lanes > 1 ? (lane / (lanes - 1) - 0.5) * 9 : 0) + laneBias;
        const spawnX = this.x + Math.cos(this.aimAngle) * muzzleDist + perpX * laneOff;
        const spawnY = this.y + Math.sin(this.aimAngle) * muzzleDist + perpY * laneOff;

        for (let i = 0; i < count; i++) {
          const randomOffset = (Math.random() - 0.5) * spreadRad * 0.4;
          const fanOffset = count > 1 ? (i / (count - 1) - 0.5) * spreadRad : 0;
          bullets.spawn({
            x: spawnX,
            y: spawnY,
            angle: this.aimAngle + fanOffset + randomOffset,
            speed: weapon.bulletSpeed,
            radius: weapon.bulletRadius,
            damage: finalDamage,
            knockback: weapon.knockback,
            life: weapon.bulletLife,
            color: isCrit ? '#ffbe0b' : elemColor,
            owner: 'player',
            pierce: (weapon.pierce ?? 0) + this.bonusPierce,
            bounces: weapon.bounces ?? 0,
            homing: weapon.homing ?? 0,
            explosiveRadius: weapon.explosiveRadius ?? 0,
            freezeDuration: elemFreeze,
            chainLightning: elemChain,
            chainRange: weapon.chainRange ?? 76,
            poisonDps: elemPoison,
            poisonDuration: elemPoison > 0 ? 3.0 : 0,
            burnDps: elemFire,
            burnDuration: elemFire > 0 ? 3.0 : 0,
            stunDuration: weapon.stunDuration ?? 0,
            slowAmount: weapon.slowAmount ?? 0,
            slowDuration: weapon.slowDuration ?? 0,
            lifesteal: weapon.lifesteal ?? 0,
            isCrit,
            isLaserBeam: weapon.isLaserBeam,
            leavesVoidTrail: weapon.leavesVoidTrail
          });
        }
      }
    }

    return true;
  }

  public tryFire(
    bullets: BulletPool
  ): { fired: boolean; isMelee: boolean; shake: number; slashes: MeleeSlash[] } {
    if (this.fireCooldown > 0) {
      return { fired: false, isMelee: false, shake: 0, slashes: [] };
    }

    // 1. Mech built-in heavy cannon (no energy cost!)
    if (this.mech && this.mechHp > 0) {
      this.fireCooldown = 1 / (this.mech.fireRate * this.fireRateMult);
      this.recoilOffset = 3.5;
      this.muzzleFlashTimer = 0.06;
      const dmg = Math.round((this.mech.weaponDamage + this.damageBonus) * (1 + this.damagePercentBonus));
      const perpX = -Math.sin(this.aimAngle) * 5;
      const perpY = Math.cos(this.aimAngle) * 5;
      const shots = this.isDualWield ? [-1, 1] : [0];
      for (const side of shots) {
        bullets.spawn({
          x: this.x + Math.cos(this.aimAngle) * 12 + perpX * side,
          y: this.y + Math.sin(this.aimAngle) * 12 + perpY * side,
          angle: this.aimAngle,
          speed: 280,
          radius: this.mech.explosiveRadius > 0 ? 4.2 : 3.2,
          damage: dmg,
          knockback: 90,
          life: 1.1,
          color: this.mech.bulletColor,
          owner: 'player',
          explosiveRadius: this.mech.explosiveRadius,
          pierce: this.bonusPierce
        });
      }
      return { fired: true, isMelee: false, shake: 2.2, slashes: [] };
    }

    // 2. Transform / Werewolf rapid melee claw slashes
    if (this.isWolfForm) {
      this.fireCooldown = 0.16 / this.fireRateMult;
      const dmg = Math.round((12 + this.damageBonus) * this.meleeDamageMult * (1 + this.damagePercentBonus));
      const slash: MeleeSlash = {
        x: this.x,
        y: this.y,
        angle: this.aimAngle,
        range: 34,
        arcRad: 2.2,
        damage: dmg,
        knockback: 95,
        destroysEnemyBullets: true,
        freezeDuration: 0,
        chainLightning: 0,
        chainRange: 0,
        poisonDps: 0,
        poisonDuration: 0,
        burnDps: 0,
        burnDuration: 0,
        stunDuration: 0,
        lifesteal: 0.1,
        isCrit: Math.random() < 0.35,
        color: '#ff9f1c',
        life: 0.14,
        maxLife: 0.14
      };
      this.activeSlash = slash;
      this.swingFlip *= -1;
      return { fired: true, isMelee: true, shake: 1.3, slashes: [slash] };
    }

    const weapon = this.activeWeapon;
    const energyCost = Math.max(0, Math.round(weapon.energyCost * this.energyCostMult));
    if (this.energy < energyCost) {
      return { fired: false, isMelee: false, shake: 0, slashes: [] };
    }

    const rageRate = this.isRaging ? this.config.skill.params?.fireRateMult ?? 1.35 : 1;
    this.energy -= energyCost;
    this.fireCooldown = 1 / (weapon.fireRate * this.fireRateMult * rageRate);
    this.recoilOffset = weapon.weaponClass === 'melee' ? 0 : 3.2;
    this.muzzleFlashTimer = weapon.weaponClass === 'melee' ? 0 : 0.08;
    this.emittedShell =
      weapon.weaponClass === 'pistol' ||
      weapon.weaponClass === 'rifle' ||
      weapon.weaponClass === 'shotgun' ||
      weapon.weaponClass === 'cannon';

    const slashes: MeleeSlash[] = [];

    if (this.isSuperiorFire && this.weapons.length > 1) {
      for (let i = 0; i < this.weapons.length; i++) {
        this.fireSingleWeaponInstance(this.weapons[i], bullets, slashes, (i - 0.5) * 8);
      }
    } else {
      this.fireSingleWeaponInstance(weapon, bullets, slashes, 0);
    }

    if (this.isStealthed) {
      this.isStealthed = false;
      this.skillActiveTimer = 0;
    }

    return {
      fired: true,
      isMelee: weapon.weaponClass === 'melee',
      shake: weapon.recoilShake,
      slashes
    };
  }

  public takeDamage(
    amount: number,
    knockX = 0,
    knockY = 0
  ): { hit: boolean; mechDestroyed?: boolean; mountLost?: boolean } {
    if (this.invulnTimer > 0 || !this.isAlive) return { hit: false };

    if (this.isHolyShield) {
      this.energy = Math.min(this.maxEnergy, this.energy + 8);
      return { hit: false };
    }

    const finalDmg = Math.max(1, amount + this.extraDamageTaken);

    // Mount absorbs damage with its own mountHp pool!
    if (this.mount && this.mountHp > 0) {
      this.mountHp = Math.max(0, this.mountHp - finalDmg);
      this.invulnTimer = 0.55;
      this.hurtFlashTimer = 0.065;
      this.triggerSquash(1.2, 0.82);
      if (this.mountHp <= 0) {
        this.mount = null;
        this.invulnTimer = 0.9;
        return { hit: true, mountLost: true };
      }
      return { hit: true };
    }

    // Mech takes damage into its own HP bar; explodes on 0 HP!
    if (this.mech && this.mechHp > 0) {
      this.mechHp = Math.max(0, this.mechHp - finalDmg);
      this.invulnTimer = 0.35;
      this.hurtFlashTimer = 0.065;
      this.triggerSquash(1.16, 0.86);
      if (this.mechHp <= 0) {
        this.mech = null;
        this.invulnTimer = 1.2;
        return { hit: true, mechDestroyed: true };
      }
      return { hit: true };
    }

    let remaining = this.isWolfForm ? Math.max(1, Math.floor(finalDmg * 0.6)) : finalDmg;
    this.timeSinceDamaged = 0;
    this.armorRegenAccum = 0;
    this.invulnTimer = 0.65;
    this.hurtFlashTimer = 0.065;
    this.triggerSquash(1.24, 0.8);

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
    return { hit: true };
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
    this.idleTime += dt;
    this.emittedDust = false;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.skillFxTimer = Math.max(0, this.skillFxTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 22);

    const squashLerp = 1 - Math.exp(-16 * dt);
    this.squashX += (1 - this.squashX) * squashLerp;
    this.squashY += (1 - this.squashY) * squashLerp;

    if (this.hp <= 0) {
      this.deathFadeTimer += dt;
      return;
    }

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
        this.isDualWield = false;
        this.isSuperiorFire = false;
        this.isChaoticStrike = false;
        this.isStealthed = false;
        this.isRaging = false;
        this.isFocusSlow = false;
        this.isHolyShield = false;
        this.isWolfForm = false;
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
      const baseSpeed = this.mech ? this.mech.speed : this.config.speed;
      const mountBonus = this.mount ? 1 + this.mount.speedBonus : 1;
      const skillBonus = this.isStealthed ? 1.32 : this.isWolfForm ? 1.25 : 1;
      const moveSpeed = baseSpeed * this.speedMult * mountBonus * skillBonus;
      this.vx = moveInput.x * moveSpeed;
      this.vy = moveInput.y * moveSpeed;

      this.x += (this.vx + this.knockVx) * dt;
      this.y += (this.vy + this.knockVy) * dt;
    }

    const decay = Math.exp(-12 * dt);
    this.knockVx *= decay;
    this.knockVy *= decay;

    this.isMoving = Math.hypot(moveInput.x, moveInput.y) > 0.05;
    if (this.isMoving || this.dashTimer > 0) {
      this.walkAnimTime += dt * 12;
      this.stepDustTimer -= dt;
      if (this.stepDustTimer <= 0) {
        this.emittedDust = true;
        this.stepDustTimer = this.dashTimer > 0 ? 0.045 : 0.14;
      }
    } else {
      this.walkAnimTime = 0;
      this.stepDustTimer = 0.04;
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
    const skinAtlas = !this.mech
      ? assets.getAtlas(this.skinAtlasUrl, true)
      : this.mech.atlasUrl
        ? assets.getAtlas(this.mech.atlasUrl, false)
        : undefined;

    const bob = !skinAtlas && this.isMoving ? Math.round(Math.abs(Math.sin(this.walkAnimTime)) * 1.5) : 0;
    const deathAlpha = this.hp <= 0 ? Math.max(0, 1 - this.deathFadeTimer / 0.4) : 1;

    // Ellipse ground shadow
    const shadowScale = (this.dashTimer > 0 ? 0.82 : 1) * (0.9 + 0.1 * this.squashX);
    ctx.save();
    ctx.globalAlpha = deathAlpha;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 6, 6.4 * shadowScale, 2.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw real Mount sprite underneath player if mounted
    if (this.mount && this.hp > 0) {
      const mountAtlas = assets.getAtlas(this.mount.atlasUrl);
      const mountState = this.isMoving || this.dashTimer > 0 ? 'run' : 'idle';
      const mountFrame = mountAtlas ? pickAtlasAnimFrame(mountAtlas, mountState, this.idleTime) : null;
      if (mountAtlas && mountFrame) {
        const mScale = Math.min(0.66, Math.max(0.45, 22 / Math.max(24, mountAtlas.cellWidth)));
        drawAtlasFrame(ctx, mountAtlas, mountFrame, px, py + 8, mScale, this.facingLeft);
      } else {
        const mSp = assets.get(this.mount.spriteKey);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(px, py + 2 - bob);
        if (this.facingLeft) ctx.scale(-1, 1);
        if (mSp) ctx.drawImage(mSp, -9, -8, 18, 18);
        ctx.restore();
      }
    }

    const blinkSkip =
      this.hp > 0 &&
      this.invulnTimer > 0 &&
      this.hurtFlashTimer <= 0 &&
      this.dashTimer <= 0 &&
      !this.isHolyShield &&
      !this.isRaging &&
      Math.floor(this.invulnTimer * 18) % 2 === 0;

    if (!blinkSkip && deathAlpha > 0.01) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = (this.isStealthed ? 0.38 : 1) * deathAlpha;

      const animState: 'dead' | 'skill' | 'run' | 'idle' =
        this.hp <= 0
          ? 'dead'
          : this.skillActiveTimer > 0 && skinAtlas && skinAtlas.skillFrames.length > 0
            ? 'skill'
            : this.isMoving || this.dashTimer > 0
              ? 'run'
              : 'idle';
      const animClock = this.hp <= 0 ? this.deathFadeTimer : this.idleTime;
      const frameName = skinAtlas ? pickAtlasAnimFrame(skinAtlas, animState, animClock) : null;

      if (skinAtlas && frameName) {
        // Real Soul Knight 8.9.0 skin sprite centered in Unity cell [x0..x0+wx], feet at bottom [y0..y0+wy]
        const targetSpan = this.mech ? 26 : 21;
        const scale = Math.min(0.64, Math.max(0.45, targetSpan / Math.max(24, skinAtlas.cellWidth)));
        const footY = py + 7 - (this.mount ? 4 : 0);
        ctx.translate(px, footY);
        ctx.scale(this.squashX, this.squashY);
        drawAtlasFrame(ctx, skinAtlas, frameName, 0, 0, scale, this.facingLeft);
        if (this.hurtFlashTimer > 0) {
          drawAtlasWhiteFlash(ctx, skinAtlas, frameName, 0, 0, scale, this.facingLeft, 0.88);
        }
      } else {
        // Fallback procedural sprite only when atlas is missing/loading
        const idleSuffix = !this.isMoving && Math.floor(this.idleTime * 2.4) % 2 === 1 ? '_f2' : '';
        const sprite = this.mech
          ? assets.get(this.mech.spriteKey)
          : assets.get(`${this.skinSpriteKey}${idleSuffix}`) ?? assets.get(this.skinSpriteKey);

        ctx.translate(px, py - bob - (this.mount ? 3 : 0));
        ctx.scale((this.facingLeft ? -1 : 1) * this.squashX, this.squashY);
        if (sprite) {
          const sz = this.mech ? 22 : 16;
          ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
        }
        if (this.hurtFlashTimer > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.fillRect(-6, -7, 12, 14);
        }
      }
      ctx.restore();
    }

    // Skill VFX: render real skin `__*` effect sprite (e.g. skin_6__doctor_6_shield.png, skill_0..2_effect) if available!
    if (this.hp > 0 && (this.skillActiveTimer > 0 || this.skillFxTimer > 0)) {
      let drewRealEffect = false;
      if (skinAtlas) {
        const skIdx = this.config.skill.skillIndex ?? 0;
        const skillGroupKey: EffectGroupKey =
          skIdx === 1 ? 'skill1' : skIdx === 2 ? 'skill2' : 'skill0';
        const preferred: EffectGroupKey[] = this.isHolyShield
          ? ['shield', skillGroupKey, 'generic']
          : [skillGroupKey, 'generic', 'shield'];
        const fxFrame = pickAtlasEffectFrame(skinAtlas, preferred, this.idleTime, 14);
        if (fxFrame) {
          ctx.save();
          ctx.globalAlpha = this.isHolyShield ? 0.9 : 0.78;
          drewRealEffect = drawAtlasFrameCentered(
            ctx,
            skinAtlas,
            fxFrame,
            px,
            py - 1,
            34,
            34,
            this.facingLeft
          );
          ctx.restore();
        }
      }

      if (!drewRealEffect) {
        if (this.isHolyShield) {
          ctx.fillStyle = 'rgba(76, 201, 240, 0.22)';
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (this.isDualWield || this.isSuperiorFire) {
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, 11, 0, Math.PI * 2);
          ctx.stroke();
        } else if (this.isRaging || this.isWolfForm) {
          ctx.strokeStyle = this.isChaoticStrike ? '#c77dff' : this.isWolfForm ? '#ff9f1c' : '#ef476f';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 11, 0, Math.PI * 2);
          ctx.stroke();
        } else if (this.isFocusSlow) {
          ctx.strokeStyle = '#90e0ef';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, 12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Draw equipped real Soul Knight weapon(s) + 2-frame muzzle flash
    if (this.hp > 0 && !this.mech && !this.isWolfForm) {
      const renderHandWeapon = (wpn: WeaponConfig, yShift: number) => {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(px, py + 1 + yShift - bob - (this.mount ? 4 : 0));
        const swingAngle =
          this.activeSlash && wpn.weaponClass === 'melee'
            ? this.aimAngle +
              this.swingFlip * (this.activeSlash.life / this.activeSlash.maxLife - 0.5) * 1.4
            : this.aimAngle;
        ctx.rotate(swingAngle);
        if (this.facingLeft) {
          ctx.scale(1, -1);
        }
        const offsetX = 5 - this.recoilOffset;
        assets.drawHeldWeapon(ctx, wpn, offsetX);

        if (this.muzzleFlashTimer > 0 && wpn.weaponClass !== 'melee') {
          const frame1 = this.muzzleFlashTimer > 0.04;
          ctx.fillStyle = frame1 ? 'rgba(255, 218, 120, 0.34)' : 'rgba(255, 168, 76, 0.2)';
          ctx.beginPath();
          ctx.arc(offsetX + 12, 0, frame1 ? 9 : 6, 0, Math.PI * 2);
          ctx.fill();

          if (frame1) {
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(offsetX + 9, -3, 6, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(offsetX + 10, -2, 4, 4);
          } else {
            ctx.fillStyle = '#ff9f1c';
            ctx.fillRect(offsetX + 10, -2, 4, 4);
          }
        }
        ctx.restore();
      };

      if (this.isSuperiorFire && this.weapons.length > 1) {
        renderHandWeapon(this.weapons[1], -3);
        renderHandWeapon(this.weapons[0], 2);
      } else if (this.isDualWield) {
        renderHandWeapon(this.activeWeapon, -3);
        renderHandWeapon(this.activeWeapon, 2);
      } else {
        renderHandWeapon(this.activeWeapon, 0);
      }
    }

    // Render melee slash arc
    if (this.activeSlash && this.hp > 0) {
      const s = this.activeSlash;
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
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
