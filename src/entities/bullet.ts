import { distSq } from '../core/collision';

export type BulletOwner = 'player' | 'enemy';

export interface BulletTarget {
  id: number;
  x: number;
  y: number;
  isActive: boolean;
}

export interface Bullet {
  active: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  speed: number;
  radius: number;
  damage: number;
  knockback: number;
  life: number;
  maxLife: number;
  color: string;
  owner: BulletOwner;
  pierceLeft: number;
  bouncesLeft: number;
  homing: number;
  explosiveRadius: number;
  freezeDuration: number;
  chainLightning: number;
  chainRange: number;
  hitIds: Set<number>;
}

export interface BulletSpawnParams {
  x: number;
  y: number;
  angle: number;
  speed: number;
  radius: number;
  damage: number;
  knockback: number;
  life: number;
  color: string;
  owner: BulletOwner;
  pierce?: number;
  bounces?: number;
  homing?: number;
  explosiveRadius?: number;
  freezeDuration?: number;
  chainLightning?: number;
  chainRange?: number;
}

export class BulletPool {
  public readonly items: Bullet[];
  public activeCount = 0;

  constructor(capacity = 320) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      speed: 0,
      radius: 2.5,
      damage: 1,
      knockback: 0,
      life: 0,
      maxLife: 1,
      color: '#ffd166',
      owner: 'player',
      pierceLeft: 0,
      bouncesLeft: 0,
      homing: 0,
      explosiveRadius: 0,
      freezeDuration: 0,
      chainLightning: 0,
      chainRange: 0,
      hitIds: new Set<number>()
    }));
  }

  public spawn(params: BulletSpawnParams): Bullet | null {
    for (let i = 0; i < this.items.length; i++) {
      const b = this.items[i];
      if (!b.active) {
        b.active = true;
        b.x = params.x;
        b.y = params.y;
        b.prevX = params.x;
        b.prevY = params.y;
        b.speed = params.speed;
        b.vx = Math.cos(params.angle) * params.speed;
        b.vy = Math.sin(params.angle) * params.speed;
        b.radius = params.radius;
        b.damage = params.damage;
        b.knockback = params.knockback;
        b.life = params.life;
        b.maxLife = params.life;
        b.color = params.color;
        b.owner = params.owner;
        b.pierceLeft = params.pierce ?? 0;
        b.bouncesLeft = params.bounces ?? 0;
        b.homing = params.homing ?? 0;
        b.explosiveRadius = params.explosiveRadius ?? 0;
        b.freezeDuration = params.freezeDuration ?? 0;
        b.chainLightning = params.chainLightning ?? 0;
        b.chainRange = params.chainRange ?? 60;
        b.hitIds.clear();
        return b;
      }
    }
    return null;
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
      this.items[i].hitIds.clear();
    }
    this.activeCount = 0;
  }

  public update(
    dt: number,
    isSolidAt: (x: number, y: number, r: number) => boolean,
    targets: BulletTarget[],
    onWallHit?: (b: Bullet) => void
  ): void {
    let count = 0;
    for (let i = 0; i < this.items.length; i++) {
      const b = this.items[i];
      if (!b.active) continue;

      // Homing steering for player magic projectiles
      if (b.homing > 0 && b.owner === 'player' && targets.length > 0) {
        let bestDist = 170 * 170;
        let target: BulletTarget | null = null;
        for (let t = 0; t < targets.length; t++) {
          const cand = targets[t];
          if (!cand.isActive || b.hitIds.has(cand.id)) continue;
          const d = distSq(b.x, b.y, cand.x, cand.y);
          if (d < bestDist) {
            bestDist = d;
            target = cand;
          }
        }
        if (target) {
          const curAngle = Math.atan2(b.vy, b.vx);
          const wantAngle = Math.atan2(target.y - b.y, target.x - b.x);
          let diff = wantAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = b.homing * dt;
          const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
          const nextAngle = curAngle + turn;
          b.vx = Math.cos(nextAngle) * b.speed;
          b.vy = Math.sin(nextAngle) * b.speed;
        }
      }

      b.prevX = b.x;
      b.prevY = b.y;
      const nextX = b.x + b.vx * dt;
      const nextY = b.y + b.vy * dt;
      b.life -= dt;

      if (b.life <= 0) {
        b.active = false;
        if (b.explosiveRadius > 0) {
          onWallHit?.(b);
        }
        continue;
      }

      if (isSolidAt(nextX, nextY, b.radius)) {
        if (b.bouncesLeft > 0) {
          const hitX = isSolidAt(nextX, b.y, b.radius);
          const hitY = isSolidAt(b.x, nextY, b.radius);
          if (hitX) b.vx = -b.vx;
          if (hitY) b.vy = -b.vy;
          if (!hitX && !hitY) {
            b.vx = -b.vx;
            b.vy = -b.vy;
          }
          b.bouncesLeft--;
          b.hitIds.clear();
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        } else {
          b.active = false;
          onWallHit?.(b);
          continue;
        }
      } else {
        b.x = nextX;
        b.y = nextY;
      }

      count++;
    }
    this.activeCount = count;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.items.length; i++) {
      const b = this.items[i];
      if (!b.active) continue;

      const rx = Math.round(b.x);
      const ry = Math.round(b.y);
      const size = Math.max(2, Math.round(b.radius * 2));
      const half = Math.floor(size / 2);

      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - half - 1, ry - half - 1, size + 2, size + 2);

      ctx.fillStyle = b.color;
      ctx.fillRect(rx - half, ry - half, size, size);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    }
  }
}
