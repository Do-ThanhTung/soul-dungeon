import { SeededRandom } from '../core/random';
import type { Direction, DoorMask, RoomKind } from '../core/types';
import type { GameMode } from '../data/modes';
import type { Pickup } from '../entities/pickup';
import {
  createShopInventory,
  type AltarProp,
  type ShopItem,
  type StatueProp,
  type VendingProp
} from './shop';

export const GRID_SIZE = 5;

export interface ChestProp {
  x: number;
  y: number;
  opened: boolean;
  isChoiceChest?: boolean;
}

export interface SecretWallProp {
  dir: Direction;
  targetCol: number;
  targetRow: number;
  broken: boolean;
  hp: number;
}

export interface SpikeTrap {
  x: number;
  y: number;
}

export interface RoomNode {
  col: number;
  row: number;
  kind: RoomKind;
  doors: DoorMask;
  layoutVariant: number;
  visited: boolean;
  revealed: boolean;
  cleared: boolean;
  pickups: Pickup[];
  chest: ChestProp | null;
  vending: VendingProp | null;
  statue: StatueProp | null;
  altar: AltarProp | null;
  traps: SpikeTrap[];
  secretWall: SecretWallProp | null;
  shopItems: ShopItem[];
  hasPortal: boolean;
}

export interface DungeonFloorMap {
  seed: number;
  floor: number;
  grid: (RoomNode | null)[][];
  startCol: number;
  startRow: number;
  bossCol: number;
  bossRow: number;
  totalRooms: number;
}

const DIRS: Array<{ dir: Direction; opp: Direction; dc: number; dr: number }> = [
  { dir: 'n', opp: 's', dc: 0, dr: -1 },
  { dir: 's', opp: 'n', dc: 0, dr: 1 },
  { dir: 'e', opp: 'w', dc: 1, dr: 0 },
  { dir: 'w', opp: 'e', dc: -1, dr: 0 }
];

function makeBaseNode(col: number, row: number, kind: RoomKind, layoutVariant: number): RoomNode {
  return {
    col,
    row,
    kind,
    doors: { n: false, s: false, e: false, w: false },
    layoutVariant,
    visited: false,
    revealed: false,
    cleared:
      kind === 'start' ||
      kind === 'chest' ||
      kind === 'shop' ||
      kind === 'statue' ||
      kind === 'secret',
    pickups: [],
    chest: null,
    vending: null,
    statue: null,
    altar: null,
    traps: [],
    secretWall: null,
    shopItems: [],
    hasPortal: false
  };
}

export function generateDungeonFloor(
  floor: number,
  seed: number,
  mode?: GameMode,
  shopPriceMult = 1
): DungeonFloorMap {
  const rng = new SeededRandom((seed ^ Math.imul(floor, 2654435761)) >>> 0);
  const grid: (RoomNode | null)[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => null)
  );

  const startCol = 2;
  const startRow = 2;

  // Mode: Trial (1 single 3-wave room)
  if (mode?.id === 'trial') {
    const trialNode = makeBaseNode(startCol, startRow, 'trial', 0);
    trialNode.visited = true;
    trialNode.revealed = true;
    trialNode.cleared = false;
    grid[startRow][startCol] = trialNode;
    return {
      seed,
      floor,
      grid,
      startCol,
      startRow,
      bossCol: startCol,
      bossRow: startRow,
      totalRooms: 1
    };
  }

  // Mode: Boss Rush (Start + Boss directly north)
  if (mode?.bossOnly) {
    const startNode = makeBaseNode(startCol, startRow, 'start', 0);
    startNode.visited = true;
    startNode.revealed = true;
    startNode.doors.n = true;
    startNode.chest = { x: 152, y: 80, opened: false, isChoiceChest: true };
    grid[startRow][startCol] = startNode;

    const bossNode = makeBaseNode(startCol, startRow - 1, 'boss', 0);
    bossNode.doors.s = true;
    bossNode.revealed = true;
    bossNode.cleared = false;
    grid[startRow - 1][startCol] = bossNode;

    return {
      seed,
      floor,
      grid,
      startCol,
      startRow,
      bossCol: bossNode.col,
      bossRow: bossNode.row,
      totalRooms: 2
    };
  }

  // Standard 5x5 generation: 4-6 rooms + 1 Boss/Exit room + optional Secret Room behind Cracked Wall
  const nonBossRooms = Math.min(6, 4 + Math.min(2, floor - 1) + (rng.next() < 0.5 ? 1 : 0));
  const targetCount = Math.min(7, nonBossRooms + 1);

  const nodes: RoomNode[] = [];
  const startNode = makeBaseNode(startCol, startRow, 'start', 0);
  startNode.visited = true;
  startNode.revealed = true;
  grid[startRow][startCol] = startNode;
  nodes.push(startNode);

  let safety = 0;
  while (nodes.length < targetCount && safety < 220) {
    safety++;
    const base =
      rng.next() < 0.65 ? nodes[nodes.length - 1] : nodes[rng.int(0, nodes.length)];

    const shuffled = rng.shuffle(DIRS);
    for (const d of shuffled) {
      const nc = base.col + d.dc;
      const nr = base.row + d.dr;
      if (nc < 0 || nc >= GRID_SIZE || nr < 0 || nr >= GRID_SIZE) continue;
      if (grid[nr][nc] !== null) continue;

      let adjCount = 0;
      for (const check of DIRS) {
        const cc = nc + check.dc;
        const cr = nr + check.dr;
        if (cc >= 0 && cc < GRID_SIZE && cr >= 0 && cr < GRID_SIZE && grid[cr][cc]) {
          adjCount++;
        }
      }
      if (adjCount > 2 && rng.next() < 0.75) continue;

      const nextNode = makeBaseNode(nc, nr, 'combat', rng.int(0, 4));
      grid[nr][nc] = nextNode;
      nodes.push(nextNode);
      break;
    }
  }

  for (const node of nodes) {
    for (const d of DIRS) {
      const nc = node.col + d.dc;
      const nr = node.row + d.dr;
      if (nc >= 0 && nc < GRID_SIZE && nr >= 0 && nr < GRID_SIZE && grid[nr][nc]) {
        node.doors[d.dir] = true;
      }
    }
  }

  // BFS distance -> farthest room becomes Boss room (or End Portal Boss room)
  const distMap = new Map<RoomNode, number>();
  const queue: RoomNode[] = [startNode];
  distMap.set(startNode, 0);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curDist = distMap.get(cur) ?? 0;
    for (const d of DIRS) {
      if (!cur.doors[d.dir]) continue;
      const nb = grid[cur.row + d.dr][cur.col + d.dc];
      if (nb && !distMap.has(nb)) {
        distMap.set(nb, curDist + 1);
        queue.push(nb);
      }
    }
  }

  let bossNode = nodes[nodes.length - 1];
  let maxDist = -1;
  for (const [node, dist] of distMap.entries()) {
    if (node !== startNode && dist > maxDist) {
      maxDist = dist;
      bossNode = node;
    }
  }

  const isBossFloor = !mode || mode.bossEvery <= 1 || floor % mode.bossEvery === 0;
  bossNode.kind = isBossFloor ? 'boss' : 'combat';
  bossNode.cleared = false;
  bossNode.layoutVariant = 0;
  // Mark portal flag to spawn after clearing this final room even on non-boss floors
  bossNode.hasPortal = true;

  // Assign Special Rooms: Shop, Chest (1-of-3), optional Trial/Altar & Spike Traps
  const specialsPool = nodes
    .filter((n) => n !== startNode && n !== bossNode)
    .sort((a, b) => {
      const degA =
        (a.doors.n ? 1 : 0) + (a.doors.s ? 1 : 0) + (a.doors.e ? 1 : 0) + (a.doors.w ? 1 : 0);
      const degB =
        (b.doors.n ? 1 : 0) + (b.doors.s ? 1 : 0) + (b.doors.e ? 1 : 0) + (b.doors.w ? 1 : 0);
      return degA - degB;
    });

  if (specialsPool.length > 0) {
    const shopNode = specialsPool.shift()!;
    shopNode.kind = 'shop';
    shopNode.cleared = true;
    shopNode.layoutVariant = -1;
    shopNode.shopItems = createShopInventory(floor, [], () => rng.next(), shopPriceMult);
  }

  if (specialsPool.length > 0) {
    const chestNode = specialsPool.shift()!;
    chestNode.kind = 'chest';
    chestNode.cleared = true;
    chestNode.layoutVariant = 0;
    chestNode.chest = { x: 152, y: 104, opened: false, isChoiceChest: true };
  }

  // Add Blood Altar + Spike traps to remaining combat rooms
  for (let i = 0; i < specialsPool.length; i++) {
    const n = specialsPool[i];
    if (i === 0 && rng.next() < 0.75) {
      n.altar = { x: 152, y: 64, used: false };
    }
    if (rng.next() < 0.65) {
      n.traps = [
        { x: 104, y: 104 },
        { x: 200, y: 104 }
      ];
    }
  }

  // Try to attach a Secret Room behind a breakable Cracked Wall from a non-boss room
  for (const host of nodes) {
    if (host === bossNode) continue;
    let attached = false;
    for (const d of rng.shuffle(DIRS)) {
      if (host.doors[d.dir]) continue;
      const sc = host.col + d.dc;
      const sr = host.row + d.dr;
      if (sc < 0 || sc >= GRID_SIZE || sr < 0 || sr >= GRID_SIZE) continue;
      if (grid[sr][sc] !== null) continue;

      const secretNode = makeBaseNode(sc, sr, 'secret', -1);
      secretNode.doors[d.opp] = true;
      secretNode.chest = { x: 120, y: 104, opened: false, isChoiceChest: true };
      secretNode.altar = { x: 184, y: 104, used: false };
      grid[sr][sc] = secretNode;
      host.secretWall = {
        dir: d.dir,
        targetCol: sc,
        targetRow: sr,
        broken: false,
        hp: 12
      };
      nodes.push(secretNode);
      attached = true;
      break;
    }
    if (attached) break;
  }

  revealNeighbors(grid, startCol, startRow);

  return {
    seed,
    floor,
    grid,
    startCol,
    startRow,
    bossCol: bossNode.col,
    bossRow: bossNode.row,
    totalRooms: nodes.length
  };
}

export function revealNeighbors(
  grid: (RoomNode | null)[][],
  col: number,
  row: number
): void {
  const cur = grid[row]?.[col];
  if (!cur) return;
  cur.visited = true;
  cur.revealed = true;
  for (const d of DIRS) {
    if (!cur.doors[d.dir]) continue;
    const nb = grid[row + d.dr]?.[col + d.dc];
    if (nb) {
      nb.revealed = true;
    }
  }
}

export function getDirectionDelta(dir: Direction): { dc: number; dr: number; opp: Direction } {
  const found = DIRS.find((d) => d.dir === dir)!;
  return { dc: found.dc, dr: found.dr, opp: found.opp };
}
