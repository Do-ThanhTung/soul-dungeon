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
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export class EffectsPool {
  private particles: Particle[];
  private texts: FloatingText[] = [];

  constructor(particleCapacity = 200) {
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
      p.maxLife = 0.18 + Math.random() * 0.22;
      p.life = p.maxLife;
      spawned++;
    }
  }

  public spawnDamageText(x: number, y: number, text: string, color = '#ffffff'): void {
    this.texts.push({
      x: x + (Math.random() * 6 - 3),
      y: y - 6,
      vy: -24,
      text,
      color,
      life: 0.55,
      maxLife: 0.55
    });
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    this.texts.length = 0;
  }

  public update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-8 * dt);
      p.vy *= Math.exp(-8 * dt);
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
      }
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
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
