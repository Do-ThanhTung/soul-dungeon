import { GRID_SIZE, type DungeonFloorMap } from '../scenes/dungeonMap';

export class MinimapRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not get 2D context for minimap');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
  }

  public render(map: DungeonFloorMap, currentCol: number, currentRow: number): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cellSize = 16;
    const gap = 6;
    const step = cellSize + gap;
    const total = GRID_SIZE * cellSize + (GRID_SIZE - 1) * gap;
    const offsetX = Math.floor((w - total) / 2);
    const offsetY = Math.floor((h - total) / 2);

    // First draw corridor links between revealed rooms
    ctx.fillStyle = '#6c6486';
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const node = map.grid[r][c];
        if (!node || !node.revealed) continue;
        const x = offsetX + c * step;
        const y = offsetY + r * step;

        if (node.doors.e && map.grid[r][c + 1]?.revealed) {
          ctx.fillRect(x + cellSize, y + cellSize / 2 - 2, gap, 4);
        }
        if (node.doors.s && map.grid[r + 1]?.[c]?.revealed) {
          ctx.fillRect(x + cellSize / 2 - 2, y + cellSize, 4, gap);
        }
      }
    }

    // Draw room cells
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const node = map.grid[r][c];
        if (!node || !node.revealed) continue;
        const x = offsetX + c * step;
        const y = offsetY + r * step;
        const isCurrent = c === currentCol && r === currentRow;

        let fill = '#3b354f';
        if (isCurrent) {
          fill = '#ffd166';
        } else if (node.kind === 'boss') {
          fill = node.cleared ? '#80ed99' : '#ef476f';
        } else if (node.kind === 'chest') {
          fill = '#f4a261';
        } else if (node.kind === 'shop') {
          fill = '#4cc9f0';
        } else if (node.kind === 'statue') {
          fill = '#c77dff';
        } else if (node.kind === 'secret') {
          fill = '#ffbe0b';
        } else if (node.kind === 'trial') {
          fill = '#ff006e';
        } else if (node.visited && node.cleared) {
          fill = '#52b788';
        } else if (node.visited) {
          fill = '#8a7fb0';
        }

        ctx.fillStyle = '#14111c';
        ctx.fillRect(x - 1, y - 1, cellSize + 2, cellSize + 2);
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, cellSize, cellSize);

        // Room icon marker
        ctx.fillStyle = isCurrent ? '#14111c' : '#ffffff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (node.kind === 'boss') {
          ctx.fillText('B', x + cellSize / 2, y + cellSize / 2 + 1);
        } else if (node.kind === 'chest') {
          ctx.fillText('$', x + cellSize / 2, y + cellSize / 2 + 1);
        } else if (node.kind === 'shop') {
          ctx.fillText('S', x + cellSize / 2, y + cellSize / 2 + 1);
        } else if (node.kind === 'secret') {
          ctx.fillText('?', x + cellSize / 2, y + cellSize / 2 + 1);
        } else if (node.kind === 'trial') {
          ctx.fillText('!', x + cellSize / 2, y + cellSize / 2 + 1);
        } else if (node.kind === 'start') {
          ctx.fillText('H', x + cellSize / 2, y + cellSize / 2 + 1);
        } else if (isCurrent) {
          ctx.fillRect(x + cellSize / 2 - 2, y + cellSize / 2 - 2, 4, 4);
        }
      }
    }
  }
}
