import { TILE_SIZE, type AssetManager } from '../core/assets';
import { circleIntersectsRect, resolveCircleRect } from '../core/collision';
import type { Direction, DoorMask, Rect, Vec2 } from '../core/types';

export const enum TileType {
  Floor = 0,
  FloorAlt = 1,
  Wall = 2,
  WallTop = 3,
  Pillar = 4,
  Door = 5
}

interface DoorZone {
  dir: Direction;
  rect: Rect;
}

interface FloorDecal {
  x: number;
  y: number;
  kind: 'crack' | 'moss' | 'bone' | 'candle' | 'vine';
  seed: number;
}

interface WallTorch {
  x: number;
  y: number;
  seed: number;
}

const PILLAR_PATTERNS: string[][] = [
  ['5,4', '13,4', '5,8', '13,8'],
  ['9,4', '9,8', '6,6', '12,6'],
  ['5,5', '5,7', '13,5', '13,7', '9,3', '9,9'],
  ['4,3', '14,3', '4,9', '14,9', '9,6']
];

function tileHash(c: number, r: number, salt = 0): number {
  let h = Math.imul(c + 37, 374761393) + Math.imul(r + 17, 668265263) + Math.imul(salt + 1, 1442695041);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) % 1000;
}

export class ArenaRoom {
  public readonly cols: number;
  public readonly rows: number;
  public readonly width: number;
  public readonly height: number;
  public readonly tiles: TileType[][];
  public readonly tileVariants: number[][];
  public readonly doors: DoorMask;

  public locked = false;
  public cleared = true;

  private wallSolids: Rect[] = [];
  private pillarSolids: Rect[] = [];
  private doorZones: DoorZone[] = [];
  private decals: FloorDecal[] = [];
  private torches: WallTorch[] = [];

  private envTime = 0;
  private doorOpenProgress = 1; // 0 = locked, 1 = open (0.25s smooth slide/scale)

  constructor(doors: DoorMask, layoutVariant = 0, cols = 19, rows = 13) {
    this.cols = cols;
    this.rows = rows;
    this.width = cols * TILE_SIZE;
    this.height = rows * TILE_SIZE;
    this.doors = doors;
    this.tiles = [];
    this.tileVariants = [];
    this.buildLayout(layoutVariant);
  }

  private buildLayout(layoutVariant: number): void {
    const midCol = Math.floor(this.cols / 2);
    const midRow = Math.floor(this.rows / 2);

    const pillars = new Set<string>(
      layoutVariant >= 0
        ? PILLAR_PATTERNS[layoutVariant % PILLAR_PATTERNS.length]
        : []
    );

    for (let r = 0; r < this.rows; r++) {
      const row: TileType[] = [];
      const varRow: number[] = [];
      for (let c = 0; c < this.cols; c++) {
        const isBorder = r === 0 || r === this.rows - 1 || c === 0 || c === this.cols - 1;
        const isNorthDoor = this.doors.n && r === 0 && Math.abs(c - midCol) <= 1;
        const isSouthDoor = this.doors.s && r === this.rows - 1 && Math.abs(c - midCol) <= 1;
        const isWestDoor = this.doors.w && c === 0 && Math.abs(r - midRow) <= 1;
        const isEastDoor = this.doors.e && c === this.cols - 1 && Math.abs(r - midRow) <= 1;

        let doorDir: Direction | null = null;
        if (isNorthDoor) doorDir = 'n';
        else if (isSouthDoor) doorDir = 's';
        else if (isWestDoor) doorDir = 'w';
        else if (isEastDoor) doorDir = 'e';

        const h = tileHash(c, r, layoutVariant + 3);
        varRow.push(h % 4); // 4 deterministic floor tile variants

        if (doorDir) {
          row.push(TileType.Door);
          this.doorZones.push({
            dir: doorDir,
            rect: { x: c * TILE_SIZE, y: r * TILE_SIZE, w: TILE_SIZE, h: TILE_SIZE }
          });
        } else if (isBorder) {
          row.push(r === 0 ? TileType.Wall : TileType.WallTop);
          this.wallSolids.push({
            x: c * TILE_SIZE,
            y: r * TILE_SIZE,
            w: TILE_SIZE,
            h: TILE_SIZE
          });
        } else if (pillars.has(`${c},${r}`)) {
          row.push(TileType.Pillar);
          this.pillarSolids.push({
            x: c * TILE_SIZE + 1,
            y: r * TILE_SIZE + 1,
            w: TILE_SIZE - 2,
            h: TILE_SIZE - 2
          });
        } else {
          row.push(h % 5 === 0 ? TileType.FloorAlt : TileType.Floor);
          // Occasional decorative decals (non-colliding)
          const decRoll = tileHash(c, r, layoutVariant + 19);
          if (r === 1 && decRoll < 160) {
            this.decals.push({ x: c * TILE_SIZE + 8, y: r * TILE_SIZE + 4, kind: 'vine', seed: decRoll });
          } else if (decRoll < 28) {
            this.decals.push({ x: c * TILE_SIZE + 8, y: r * TILE_SIZE + 8, kind: 'crack', seed: decRoll });
          } else if (decRoll >= 28 && decRoll < 52) {
            this.decals.push({ x: c * TILE_SIZE + 8, y: r * TILE_SIZE + 8, kind: 'moss', seed: decRoll });
          } else if (decRoll >= 52 && decRoll < 66) {
            this.decals.push({ x: c * TILE_SIZE + 8, y: r * TILE_SIZE + 8, kind: 'bone', seed: decRoll });
          } else if (decRoll >= 66 && decRoll < 78 && (c <= 2 || c >= this.cols - 3)) {
            this.decals.push({ x: c * TILE_SIZE + 8, y: r * TILE_SIZE + 8, kind: 'candle', seed: decRoll });
          }
        }
      }
      this.tiles.push(row);
      this.tileVariants.push(varRow);
    }

    // Place wall torches along north & side walls (avoiding door openings)
    const torchCols = [3, 6, 12, 15];
    for (let i = 0; i < torchCols.length; i++) {
      const tc = torchCols[i];
      if (this.tiles[0][tc] === TileType.Wall) {
        this.torches.push({ x: tc * TILE_SIZE + 8, y: 12, seed: i * 1.9 + layoutVariant });
      }
    }
    if (this.tiles[3][0] === TileType.WallTop) {
      this.torches.push({ x: 13, y: 3 * TILE_SIZE + 8, seed: 4.3 + layoutVariant });
    }
    if (this.tiles[3][this.cols - 1] === TileType.WallTop) {
      this.torches.push({ x: (this.cols - 1) * TILE_SIZE + 3, y: 3 * TILE_SIZE + 8, seed: 6.1 + layoutVariant });
    }
  }

  public update(dt: number): void {
    this.envTime += dt;
    const target = this.locked ? 0 : 1;
    // 0.25s smooth door open/close transition
    const rate = dt / 0.25;
    if (this.doorOpenProgress < target) {
      this.doorOpenProgress = Math.min(1, this.doorOpenProgress + rate);
    } else if (this.doorOpenProgress > target) {
      this.doorOpenProgress = Math.max(0, this.doorOpenProgress - rate);
    }
  }

  public snapDoorState(): void {
    this.doorOpenProgress = this.locked ? 0 : 1;
  }

  public getCenter(): Vec2 {
    return { x: this.width / 2, y: this.height / 2 };
  }

  public getEntryPosition(enteredFrom?: Direction): Vec2 {
    const cx = this.width / 2;
    const cy = this.height / 2;
    switch (enteredFrom) {
      case 'n':
        return { x: cx, y: TILE_SIZE * 1.85 };
      case 's':
        return { x: cx, y: this.height - TILE_SIZE * 1.85 };
      case 'w':
        return { x: TILE_SIZE * 1.85, y: cy };
      case 'e':
        return { x: this.width - TILE_SIZE * 1.85, y: cy };
      default:
        return { x: cx, y: cy + TILE_SIZE * 2 };
    }
  }

  public getEnemySpawnPoints(avoidX: number, avoidY: number): Vec2[] {
    const candidates: Vec2[] = [
      { x: TILE_SIZE * 3.5, y: TILE_SIZE * 2.5 },
      { x: this.width - TILE_SIZE * 3.5, y: TILE_SIZE * 2.5 },
      { x: this.width / 2, y: TILE_SIZE * 2.5 },
      { x: TILE_SIZE * 3.5, y: this.height - TILE_SIZE * 2.5 },
      { x: this.width - TILE_SIZE * 3.5, y: this.height - TILE_SIZE * 2.5 },
      { x: TILE_SIZE * 3.5, y: this.height / 2 },
      { x: this.width - TILE_SIZE * 3.5, y: this.height / 2 },
      { x: this.width / 2 - TILE_SIZE * 2.5, y: this.height / 2 - TILE_SIZE },
      { x: this.width / 2 + TILE_SIZE * 2.5, y: this.height / 2 + TILE_SIZE }
    ];

    return candidates
      .filter((pt) => Math.hypot(pt.x - avoidX, pt.y - avoidY) > 64)
      .sort(() => Math.random() - 0.5);
  }

  public resolveCircleCollision(pos: Vec2, radius: number, ignorePillars = false): void {
    for (let i = 0; i < this.wallSolids.length; i++) {
      resolveCircleRect(pos, radius, this.wallSolids[i]);
    }
    if (!ignorePillars) {
      for (let i = 0; i < this.pillarSolids.length; i++) {
        resolveCircleRect(pos, radius, this.pillarSolids[i]);
      }
    }
    if (this.locked) {
      for (let i = 0; i < this.doorZones.length; i++) {
        resolveCircleRect(pos, radius, this.doorZones[i].rect);
      }
    } else {
      if (pos.x < radius) pos.x = radius;
      if (pos.x > this.width - radius) pos.x = this.width - radius;
      if (pos.y < radius) pos.y = radius;
      if (pos.y > this.height - radius) pos.y = this.height - radius;
    }
  }

  public isBulletBlocked(x: number, y: number, radius: number): boolean {
    if (x < 0 || x > this.width || y < 0 || y > this.height) {
      return true;
    }
    for (let i = 0; i < this.wallSolids.length; i++) {
      if (circleIntersectsRect(x, y, radius, this.wallSolids[i])) {
        return true;
      }
    }
    for (let i = 0; i < this.pillarSolids.length; i++) {
      if (circleIntersectsRect(x, y, radius, this.pillarSolids[i])) {
        return true;
      }
    }
    if (this.locked) {
      for (let i = 0; i < this.doorZones.length; i++) {
        if (circleIntersectsRect(x, y, radius, this.doorZones[i].rect)) {
          return true;
        }
      }
    }
    return false;
  }

  public getTouchedDoorDirection(x: number, y: number, radius: number): Direction | null {
    if (this.locked) return null;
    for (let i = 0; i < this.doorZones.length; i++) {
      const dz = this.doorZones[i];
      if (circleIntersectsRect(x, y, radius, dz.rect)) {
        return dz.dir;
      }
    }
    return null;
  }

  public render(ctx: CanvasRenderingContext2D, assets: AssetManager): void {
    ctx.imageSmoothingEnabled = false;
    const floor = assets.get('tile_floor');
    const floorAlt = assets.get('tile_floor_alt');
    const wall = assets.get('tile_wall');
    const wallTop = assets.get('tile_wall_top');
    const pillar = assets.get('tile_pillar');
    const doorOpen = assets.get('tile_door_open');
    const doorLocked = assets.get('tile_door_locked');

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const tile = this.tiles[r][c];
        const variant = this.tileVariants[r][c];
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        // 1. Floor base + 4 hash-selected tile variations
        if (floor) {
          ctx.drawImage(
            tile === TileType.FloorAlt && floorAlt ? floorAlt : floor,
            x,
            y,
            TILE_SIZE,
            TILE_SIZE
          );
        }

        const isInterior = r > 0 && r < this.rows - 1 && c > 0 && c < this.cols - 1;
        if (isInterior) {
          // Subtle 10% darker interior room depth + tile variant shading
          if (variant === 1) {
            ctx.fillStyle = 'rgba(10, 8, 18, 0.14)';
            ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          } else if (variant === 2) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
            ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            ctx.fillStyle = 'rgba(10, 8, 18, 0.1)';
            ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          } else if (variant === 3) {
            ctx.fillStyle = 'rgba(10, 8, 18, 0.12)';
            ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = 'rgba(76, 68, 102, 0.18)';
            ctx.fillRect(x + 3, y + 3, 4, 2);
            ctx.fillRect(x + 10, y + 11, 3, 2);
          } else {
            ctx.fillStyle = 'rgba(10, 8, 18, 0.09)';
            ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          }
        }

        // 2. Walls (dark top rim, bright bottom lip, 4px drop shadow onto floor!)
        if (tile === TileType.Wall && wall) {
          ctx.drawImage(wall, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = 'rgba(10, 8, 18, 0.45)';
          ctx.fillRect(x, y, TILE_SIZE, 2);
          ctx.fillStyle = 'rgba(164, 152, 200, 0.25)';
          ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 1);
          // 4px shadow cast onto floor tile directly below
          ctx.fillStyle = 'rgba(8, 6, 15, 0.42)';
          ctx.fillRect(x, y + TILE_SIZE, TILE_SIZE, 4);
        } else if (tile === TileType.WallTop && wallTop) {
          ctx.drawImage(wallTop, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = 'rgba(10, 8, 18, 0.35)';
          ctx.fillRect(x, y, TILE_SIZE, 2);
          ctx.fillStyle = 'rgba(164, 152, 200, 0.2)';
          ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 1);
        } else if (tile === TileType.Pillar && pillar) {
          // 4px drop shadow under pillar
          ctx.fillStyle = 'rgba(8, 6, 15, 0.42)';
          ctx.fillRect(x + 1, y + TILE_SIZE - 1, TILE_SIZE - 2, 4);
          ctx.drawImage(pillar, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = 'rgba(190, 178, 224, 0.22)';
          ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, 1);
        } else if (tile === TileType.Door) {
          if (doorOpen) {
            ctx.drawImage(doorOpen, x, y, TILE_SIZE, TILE_SIZE);
          }
          if (this.doorOpenProgress > 0.05) {
            ctx.fillStyle = `rgba(128, 237, 153, ${(0.22 * this.doorOpenProgress).toFixed(2)})`;
            ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }
          // Smooth 0.25s door slide/scale bar animation
          const closedFrac = 1 - this.doorOpenProgress;
          if (closedFrac > 0.02 && doorLocked) {
            const barH = Math.max(2, Math.round(TILE_SIZE * closedFrac));
            ctx.drawImage(doorLocked, 0, 0, TILE_SIZE, barH, x, y, TILE_SIZE, barH);
          }
        }
      }
    }

    // 3. Decorative floor/wall decals (cracks, moss, bones, candles, vines)
    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      const dx = Math.round(d.x);
      const dy = Math.round(d.y);
      if (d.kind === 'crack') {
        ctx.fillStyle = '#15121f';
        ctx.fillRect(dx - 3, dy - 1, 3, 1);
        ctx.fillRect(dx, dy, 2, 1);
        ctx.fillRect(dx + 1, dy + 1, 3, 1);
      } else if (d.kind === 'moss') {
        ctx.fillStyle = 'rgba(64, 145, 108, 0.35)';
        ctx.fillRect(dx - 4, dy - 2, 5, 3);
        ctx.fillStyle = 'rgba(82, 183, 136, 0.32)';
        ctx.fillRect(dx - 2, dy, 4, 2);
      } else if (d.kind === 'bone') {
        ctx.fillStyle = '#d8d4e0';
        ctx.fillRect(dx - 3, dy, 5, 1);
        ctx.fillRect(dx - 4, dy - 1, 1, 3);
        ctx.fillRect(dx + 2, dy - 1, 1, 3);
      } else if (d.kind === 'vine') {
        ctx.fillStyle = '#2d6a4f';
        ctx.fillRect(dx - 2, dy - 4, 2, 6);
        ctx.fillStyle = '#52b788';
        ctx.fillRect(dx, dy - 2, 2, 4);
      } else if (d.kind === 'candle') {
        ctx.fillStyle = '#edf2f4';
        ctx.fillRect(dx - 1, dy - 1, 2, 3);
        const flick = Math.sin(this.envTime * 9 + d.seed) > 0 ? 0 : 1;
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(dx - 1, dy - 3 - flick, 2, 2);
      }
    }

    // 4. Flickering wall torches + warm radial light pools
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const flicker = Math.sin(this.envTime * 7 + t.seed);
      const alpha = 0.2 + flicker * 0.045; // 0.155 .. 0.245
      const radius = 34 + flicker * 3;

      const grad = ctx.createRadialGradient(t.x, t.y + 4, 2, t.x, t.y + 4, radius);
      grad.addColorStop(0, `rgba(255, 190, 75, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(255, 120, 30, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(t.x, t.y + 4, radius, 0, Math.PI * 2);
      ctx.fill();

      // Torch bracket & pixel flame
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(tx - 1, ty, 2, 4);
      ctx.fillStyle = '#ff6d00';
      ctx.fillRect(tx - 2, ty - 3, 4, 3);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(tx - 1, ty - 4 + (flicker > 0 ? 0 : 1), 2, 3);
    }
  }
}
