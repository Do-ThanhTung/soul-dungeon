import type { AssetManager } from '../core/assets';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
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
  private texts: FloatingText[];
  private deathGhosts: DeathGhost[];

  constructor(particleCapacity = 260, textCapacity = 60, ghostCapacity = 24) {
    this.particles = Array.from({ length: particleCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      color: '#ffffff',
      life: 0,
      maxLife: 0.3
    }));

    this.texts = Array.from({ length: textCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -24,
      text: '',
      color: '#ffffff',
      life: 0,
      maxLife: 0.55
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
      p.maxLife = 0.18 + Math.random() * 0.24;
      p.life = p.maxLife;
      spawned++;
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
    slot.vy = -24;
    slot.text = text;
    slot.color = color;
    slot.life = 0.55;
    slot.maxLife = 0.55;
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
    slot.maxLife = 0.3;
    slot.life = slot.maxLife;
    slot.spinDir = Math.random() < 0.5 ? -1 : 1;
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.texts.length; i++) {
      this.texts[i].active = false;
    }
    for (let i = 0; i < this.deathGhosts.length; i++) {
      this.deathGhosts[i].active = false;
    }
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
      if (p.life <= 0) {
        p.active = false;
      }
    }

    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
      }
    }

    for (let i = 0; i < this.deathGhosts.length; i++) {
      const g = this.deathGhosts[i];
      if (!g.active) continue;
      g.y -= 14 * dt;
      g.life -= dt;
      if (g.life <= 0) {
        g.active = false;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets?: AssetManager): void {
    if (assets) {
      for (let i = 0; i < this.deathGhosts.length; i++) {
        const g = this.deathGhosts[i];
        if (!g.active) continue;
        const t = Math.max(0, g.life / g.maxLife);
        const sprite = assets.get(g.spriteKey);
        ctx.save();
        ctx.globalAlpha = t;
        ctx.translate(Math.round(g.x), Math.round(g.y));
        ctx.rotate((1 - t) * 1.4 * g.spinDir);
        const scale = 0.4 + t * 0.75;
        ctx.scale(scale, scale);
        const half = g.size / 2;
        if (sprite) {
          ctx.drawImage(sprite, -half, -half, g.size, g.size);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(-half * 0.7, -half * 0.7, g.size * 0.7, g.size * 0.7);
        ctx.restore();
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.4);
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
