import type { AssetManager } from '../core/assets';
import { distSq, normalize } from '../core/collision';
import type { WeaponConfig } from '../core/types';
import { getRarityColor } from '../data';

export type PickupKind = 'coin' | 'energy' | 'gem' | 'weapon';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  weapon?: WeaponConfig;
  age: number;
  collected: boolean;
}

let nextPickupId = 1;

export function createPickup(
  kind: PickupKind,
  x: number,
  y: number,
  value = 1,
  weapon?: WeaponConfig
): Pickup {
  const angle = Math.random() * Math.PI * 2;
  const speed = kind === 'weapon' ? 18 : 35 + Math.random() * 30;
  return {
    id: nextPickupId++,
    kind,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    value,
    weapon,
    age: 0,
    collected: false
  };
}

export function updatePickups(
  pickups: Pickup[],
  dt: number,
  playerX: number,
  playerY: number,
  onCollectAuto: (p: Pickup) => void
): void {
  const magnetRangeSq = 56 * 56;
  const collectRangeSq = 11 * 11;

  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const damp = Math.exp(-7 * dt);
    p.vx *= damp;
    p.vy *= damp;

    if (p.kind === 'coin' || p.kind === 'energy' || p.kind === 'gem') {
      const dSq = distSq(p.x, p.y, playerX, playerY);
      if (dSq < collectRangeSq && p.age > 0.15) {
        p.collected = true;
        onCollectAuto(p);
        pickups.splice(i, 1);
        continue;
      }
      if (dSq < magnetRangeSq && p.age > 0.2) {
        const dir = normalize(playerX - p.x, playerY - p.y);
        p.x += dir.x * 135 * dt;
        p.y += dir.y * 135 * dt;
      }
    }
  }
}

export function renderPickups(
  ctx: CanvasRenderingContext2D,
  pickups: Pickup[],
  assets: AssetManager,
  playerX: number,
  playerY: number
): Pickup | null {
  let nearestWeapon: Pickup | null = null;
  let nearestDistSq = 28 * 28;

  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    const rx = Math.round(p.x);
    const ry = Math.round(p.y);
    const bob = Math.round(Math.sin(p.age * 5) * 1.5);

    if (p.kind === 'coin') {
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 3, ry - 3 + bob, 6, 6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(rx - 2, ry - 2 + bob, 4, 4);
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(rx - 1, ry - 1 + bob, 2, 2);
    } else if (p.kind === 'energy') {
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 3, ry - 3 + bob, 6, 6);
      ctx.fillStyle = '#4cc9f0';
      ctx.fillRect(rx - 2, ry - 2 + bob, 4, 4);
      ctx.fillStyle = '#caf0f8';
      ctx.fillRect(rx - 1, ry - 1 + bob, 2, 2);
    } else if (p.kind === 'gem') {
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 3, ry - 4 + bob, 6, 8);
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(rx - 2, ry - 3 + bob, 4, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry - 2 + bob, 2, 2);
    } else if (p.kind === 'weapon' && p.weapon) {
      // Rarity glow pedestal
      const rarityColor = getRarityColor(p.weapon.rarity);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(rx - 7, ry + 5, 14, 3);
      ctx.strokeStyle = rarityColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(rx - 8, ry - 8 + bob, 16, 16);

      const sprite = assets.get(p.weapon.spriteKey);
      if (sprite) {
        ctx.drawImage(sprite, rx - 8, ry - 8 + bob, 16, 16);
      } else {
        ctx.fillStyle = rarityColor;
        ctx.fillRect(rx - 5, ry - 2 + bob, 10, 4);
      }

      const dSq = distSq(p.x, p.y, playerX, playerY);
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestWeapon = p;
      }
    }
  }

  // Draw floating interact prompt for nearest floor weapon
  if (nearestWeapon && nearestWeapon.weapon) {
    const rx = Math.round(nearestWeapon.x);
    const ry = Math.round(nearestWeapon.y) - 14;
    const label = `[E] ${nearestWeapon.weapon.name}`;
    ctx.font = 'bold 5px monospace';
    ctx.textAlign = 'center';
    const w = label.length * 3.4 + 8;
    ctx.fillStyle = 'rgba(13, 12, 20, 0.88)';
    ctx.fillRect(Math.round(rx - w / 2), ry - 6, Math.round(w), 9);
    ctx.fillStyle = getRarityColor(nearestWeapon.weapon.rarity);
    ctx.fillText(label, rx, ry + 1);
  }

  return nearestWeapon;
}
