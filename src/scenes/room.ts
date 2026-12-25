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

const PILLAR_PATTERNS: string[][] = [
  // Variant 0: Classic 4 corner pillars
  ['5,4', '13,4', '5,8', '13,8'],
  // Variant 1: Center diamond cover
  ['9,4', '9,8', '6,6', '12,6'],
  // Variant 2: Twin bunker walls
  ['5,5', '5,7', '13,5', '13,7', '9,3', '9,9'],
  // Variant 3: Wide open with side pillars
  ['4,3', '14,3', '4,9', '14,9', '9,6']
];

export class ArenaRoom {
  public readonly cols: number;
  public readonly rows: number;
  public readonly width: number;
  public readonly height: number;
  public readonly tiles: TileType[][];
  public readonly doors: DoorMask;

  public locked = false;
  public cleared = true;

  private wallSolids: Rect[] = [];
  private pillarSolids: Rect[] = [];
  private doorZones: DoorZone[] = [];

  constructor(doors: DoorMask, layoutVariant = 0, cols = 19, rows = 13) {
    this.cols = cols;
    this.rows = rows;
    this.width = cols * TILE_SIZE;
    this.height = rows * TILE_SIZE;
    this.doors = doors;
    this.tiles = [];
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
          const isAlt = (c * 7 + r * 13) % 5 === 0;
          row.push(isAlt ? TileType.FloorAlt : TileType.Floor);
        }
      }
      this.tiles.push(row);
    }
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
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        if (floor) {
          ctx.drawImage(
            tile === TileType.FloorAlt && floorAlt ? floorAlt : floor,
            x,
            y,
            TILE_SIZE,
            TILE_SIZE
          );
        }

        if (tile === TileType.Wall && wall) {
          ctx.drawImage(wall, x, y, TILE_SIZE, TILE_SIZE);
        } else if (tile === TileType.WallTop && wallTop) {
          ctx.drawImage(wallTop, x, y, TILE_SIZE, TILE_SIZE);
        } else if (tile === TileType.Pillar && pillar) {
          ctx.drawImage(pillar, x, y, TILE_SIZE, TILE_SIZE);
        } else if (tile === TileType.Door) {
          const doorSprite = this.locked ? doorLocked : doorOpen;
          if (doorSprite) {
            ctx.drawImage(doorSprite, x, y, TILE_SIZE, TILE_SIZE);
          }
          if (!this.locked) {
            ctx.fillStyle = 'rgba(128, 237, 153, 0.24)';
            ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }
        }
      }
    }
  }
}
