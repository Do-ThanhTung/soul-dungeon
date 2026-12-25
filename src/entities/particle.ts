import type { AssetManager } from '../core/assets';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  isDust: boolean;
}

export interface ShellCasing {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface PickupGlow {
  active: boolean;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DeathGhost {
  active: boolean;
  x: number;
  y: number;
  spriteKey: string;
  size: number;
  life: number;
  maxLife: number;
  spinDir: number;
}

export class EffectsPool {
  private particles: Particle[];
  private shells: ShellCasing[];
  private pickupGlows: PickupGlow[];
  private texts: FloatingText[];
  private deathGhosts: DeathGhost[];

  constructor(particleCapacity = 300, textCapacity = 72, ghostCapacity = 32) {
    this.particles = Array.from({ length: particleCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      color: '#ffffff',
      alpha: 1,
      life: 0,
      maxLife: 0.3,
      isDust: false
    }));

    this.shells = Array.from({ length: 48 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      life: 0,
      maxLife: 0.55
    }));

    this.pickupGlows = Array.from({ length: 24 }, () => ({
      active: false,
      x: 0,
      y: 0,
      color: '#ffd166',
      life: 0,
      maxLife: 0.16
    }));

    this.texts = Array.from({ length: textCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -34,
      text: '',
      color: '#ffffff',
      life: 0,
      maxLife: 0.6
    }));

    this.deathGhosts = Array.from({ length: ghostCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      spriteKey: '',
      size: 16,
      life: 0,
      maxLife: 0.28,
      spinDir: 1
    }));
  }

  public burst(x: number, y: number, color: string, count = 6, speed = 55): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const mag = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag;
      p.size = Math.random() < 0.5 ? 2 : 3;
      p.color = color;
      p.alpha = 1;
      p.isDust = false;
      p.maxLife = 0.18 + Math.random() * 0.24;
      p.life = p.maxLife;
      spawned++;
    }
  }

  /** Pooled translucent grey footstep/dash dust fading over ~0.2s. */
  public spawnDust(x: number, y: number, count = 3): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x + (Math.random() * 6 - 3);
      p.y = y + (Math.random() * 2 - 1);
      p.vx = (Math.random() - 0.5) * 22;
      p.vy = -8 - Math.random() * 14;
      p.size = Math.random() < 0.5 ? 2 : 3;
      p.color = '#d8d4e0';
      p.alpha = 0.48;
      p.isDust = true;
      p.maxLife = 0.2;
      p.life = 0.2;
      spawned++;
    }
  }

  /** Pooled falling brass bullet shell casing. */
  public spawnShell(x: number, y: number, aimAngle: number): void {
    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (s.active) continue;
      const ejectAngle = aimAngle + (Math.random() < 0.5 ? 1.65 : -1.65) + (Math.random() - 0.5) * 0.4;
      const spd = 24 + Math.random() * 22;
      s.active = true;
      s.x = x;
      s.y = y;
      s.vx = Math.cos(ejectAngle) * spd;
      s.vy = Math.sin(ejectAngle) * spd * 0.6;
      s.z = 5;
      s.vz = 44 + Math.random() * 24;
      s.maxLife = 0.55;
      s.life = s.maxLife;
      return;
    }
  }

  /** Pooled pop glow ring on item pickup (1 -> 1.3 -> 1 feel in 0.15s). */
  public spawnPickupGlow(x: number, y: number, color = '#ffd166'): void {
    for (let i = 0; i < this.pickupGlows.length; i++) {
      const g = this.pickupGlows[i];
      if (g.active) continue;
      g.active = true;
      g.x = x;
      g.y = y;
      g.color = color;
      g.maxLife = 0.16;
      g.life = 0.16;
      return;
    }
  }

  public spawnDamageText(x: number, y: number, text: string, color = '#ffffff'): void {
    let slot: FloatingText | null = null;
    for (let i = 0; i < this.texts.length; i++) {
      if (!this.texts[i].active) {
        slot = this.texts[i];
        break;
      }
    }
    if (!slot) {
      slot = this.texts[0];
    }
    slot.active = true;
    slot.x = x + (Math.random() * 6 - 3);
    slot.y = y - 6;
    // Rises ~20px over 0.6s then fades out cleanly
    slot.vy = -34;
    slot.text = text;
    slot.color = color;
    slot.life = 0.6;
    slot.maxLife = 0.6;
  }

  public spawnDeathGhost(x: number, y: number, spriteKey: string, size = 16): void {
    let slot: DeathGhost | null = null;
    for (let i = 0; i < this.deathGhosts.length; i++) {
      if (!this.deathGhosts[i].active) {
        slot = this.deathGhosts[i];
        break;
      }
    }
    if (!slot) slot = this.deathGhosts[0];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.spriteKey = spriteKey;
    slot.size = size;
    slot.maxLife = 0.28;
    slot.life = slot.maxLife;
    slot.spinDir = Math.random() < 0.5 ? -1 : 1;
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    for (let i = 0; i < this.shells.length; i++) this.shells[i].active = false;
    for (let i = 0; i < this.pickupGlows.length; i++) this.pickupGlows[i].active = false;
    for (let i = 0; i < this.texts.length; i++) this.texts[i].active = false;
    for (let i = 0; i < this.deathGhosts.length; i++) this.deathGhosts[i].active = false;
  }

  public update(dt: number): void {
    const damp = Math.exp(-8 * dt);
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= damp;
      p.vy *= damp;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= damp;
      s.vy *= damp;
      s.z += s.vz * dt;
      s.vz -= 240 * dt;
      if (s.z <= 0) {
        s.z = 0;
        if (Math.abs(s.vz) > 16) s.vz = -s.vz * 0.35;
        else s.vz = 0;
      }
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }

    for (let i = 0; i < this.pickupGlows.length; i++) {
      const g = this.pickupGlows[i];
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) g.active = false;
    }

    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.2 * dt);
      t.life -= dt;
      if (t.life <= 0) t.active = false;
    }

    for (let i = 0; i < this.deathGhosts.length; i++) {
      const g = this.deathGhosts[i];
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) g.active = false;
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets?: AssetManager): void {
    // 1. Pooled brass bullet shell casings
    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      ctx.globalAlpha = Math.min(1, (s.life / s.maxLife) * 1.5);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(s.x), Math.round(s.y - s.z), 2, 1);
    }
    ctx.globalAlpha = 1;

    // 2. Enemy death squash-out animation
    if (assets) {
      for (let i = 0; i < this.deathGhosts.length; i++) {
        const g = this.deathGhosts[i];
        if (!g.active) continue;
        const t = Math.max(0, g.life / g.maxLife);
        const sprite = assets.get(g.spriteKey);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = t;
        ctx.translate(Math.round(g.x), Math.round(g.y + 4));
        // Squash flat horizontally as enemy dies
        const sx = 1 + (1 - t) * 0.45;
        const sy = Math.max(0.15, t * 0.9);
        ctx.scale(sx, sy);
        const half = g.size / 2;
        if (sprite) {
          ctx.drawImage(sprite, -half, -g.size + 4, g.size, g.size);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(-half * 0.65, -g.size + 6, g.size * 0.65, g.size * 0.65);
        ctx.restore();
      }
    }

    // 3. Pickup pop glow rings (1 -> 1.3 -> 1)
    for (let i = 0; i < this.pickupGlows.length; i++) {
      const g = this.pickupGlows[i];
      if (!g.active) continue;
      const prog = 1 - g.life / g.maxLife;
      const pop = prog < 0.5 ? 1 + prog * 0.6 : 1.3 - (prog - 0.5) * 0.6;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(Math.round(g.x), Math.round(g.y), 7 * pop, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Particles & translucent grey footstep dust
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 5. Floating damage numbers
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.5);
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      ctx.fillStyle = '#0d0c14';
      ctx.fillText(t.text, tx + 1, ty + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, tx, ty);
    }
    ctx.globalAlpha = 1;
  }
}
