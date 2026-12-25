import type { Rect, Vec2 } from './types';

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function normalize(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len <= 1e-6) {
    return { x: 0, y: 0 };
  }
  return { x: x / len, y: y / len };
}

export function aabbOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function circleOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const rSum = ar + br;
  return distSq(ax, ay, bx, by) <= rSum * rSum;
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect
): boolean {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

/**
 * Resolves a circle overlapping an axis-aligned rectangle by pushing it out along the minimum penetration axis.
 */
export function resolveCircleRect(
  pos: Vec2,
  radius: number,
  rect: Rect
): boolean {
  const closestX = clamp(pos.x, rect.x, rect.x + rect.w);
  const closestY = clamp(pos.y, rect.y, rect.y + rect.h);
  const dx = pos.x - closestX;
  const dy = pos.y - closestY;
  const dSq = dx * dx + dy * dy;

  if (dSq >= radius * radius) {
    return false;
  }

  if (dSq > 1e-6) {
    const dist = Math.sqrt(dSq);
    const push = radius - dist;
    pos.x += (dx / dist) * push;
    pos.y += (dy / dist) * push;
    return true;
  }

  // Circle center is inside the rectangle: push to nearest edge
  const leftPen = pos.x - rect.x;
  const rightPen = rect.x + rect.w - pos.x;
  const topPen = pos.y - rect.y;
  const bottomPen = rect.y + rect.h - pos.y;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) {
    pos.x = rect.x - radius;
  } else if (minPen === rightPen) {
    pos.x = rect.x + rect.w + radius;
  } else if (minPen === topPen) {
    pos.y = rect.y - radius;
  } else {
    pos.y = rect.y + rect.h + radius;
  }
  return true;
}
