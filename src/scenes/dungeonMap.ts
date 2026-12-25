import type { Direction, DoorMask, RoomKind } from '../core/types';
import type { Pickup } from '../entities/pickup';
import {
  createShopInventory,
  type ShopItem,
  type StatueProp,
  type VendingProp
} from './shop';

export const GRID_SIZE = 5;

export interface ChestProp {
  x: number;
  y: number;
  opened: boolean;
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
  shopItems: ShopItem[];
  hasPortal: boolean;
}

export interface DungeonFloorMap {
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

export function generateDungeonFloor(floor: number): DungeonFloorMap {
  const grid: (RoomNode | null)[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => null)
  );

  const startCol = 2;
  const startRow = 2;
  // ~9 rooms per 5x5 floor: 1 start + ~5 combat + 1 chest + 1 shop + 1 boss (1 boss every ~5 combat rooms)
  const targetCount = 9;

  const createNode = (col: number, row: number, kind: RoomKind): RoomNode => ({
    col,
    row,
    kind,
    doors: { n: false, s: false, e: false, w: false },
    layoutVariant: Math.floor(Math.random() * 4),
    visited: false,
    revealed: false,
    cleared: kind === 'start' || kind === 'chest' || kind === 'shop' || kind === 'statue',
    pickups: [],
    chest: null,
    vending: null,
    statue: null,
    shopItems: [],
    hasPortal: false
  });

  const nodes: RoomNode[] = [];
  const startNode = createNode(startCol, startRow, 'start');
  startNode.visited = true;
  startNode.revealed = true;
  startNode.layoutVariant = 0;
  grid[startRow][startCol] = startNode;
  nodes.push(startNode);

  let safety = 0;
  while (nodes.length < targetCount && safety < 220) {
    safety++;
    const base =
      Math.random() < 0.65
        ? nodes[nodes.length - 1]
        : nodes[Math.floor(Math.random() * nodes.length)];

    const shuffled = [...DIRS].sort(() => Math.random() - 0.5);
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
      if (adjCount > 2 && Math.random() < 0.75) continue;

      const nextNode = createNode(nc, nr, 'combat');
      grid[nr][nc] = nextNode;
      nodes.push(nextNode);
      break;
    }
  }

  // Link doors
  for (const node of nodes) {
    for (const d of DIRS) {
      const nc = node.col + d.dc;
      const nr = node.row + d.dr;
      if (nc >= 0 && nc < GRID_SIZE && nr >= 0 && nr < GRID_SIZE && grid[nr][nc]) {
        node.doors[d.dir] = true;
      }
    }
  }

  // BFS distance from start -> farthest room becomes Biome Boss room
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
  bossNode.kind = 'boss';
  bossNode.cleared = false;
  bossNode.layoutVariant = 0;

  // Assign special rooms: Shop room, Chest room (and Statue room if enough rooms)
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
    shopNode.layoutVariant = -1; // Open shop floor
    shopNode.shopItems = createShopInventory(floor);
  }

  if (specialsPool.length > 0) {
    const chestNode = specialsPool.shift()!;
    chestNode.kind = 'chest';
    chestNode.cleared = true;
    chestNode.layoutVariant = 0;
    chestNode.chest = { x: 152, y: 104, opened: false };
  }

  revealNeighbors(grid, startCol, startRow);

  return {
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
