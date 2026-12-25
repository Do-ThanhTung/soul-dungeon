import type { AssetManager } from '../core/assets';
import { distSq, normalize } from '../core/collision';
import type { WeaponConfig } from '../core/types';
import { getRarityColor } from '../data';

export type PickupKind = 'coin' | 'energy' | 'gem' | 'weapon' | 'key' | 'hp_potion' | 'energy_potion';

export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  value: number;
  weapon?: WeaponConfig;
  bobTime: number;
}

export function createPickup(
  kind: PickupKind,
  x: number,
  y: number,
  value: number,
  weapon?: WeaponConfig
): Pickup {
  const angle = Math.random() * Math.PI * 2;
  const speed = kind === 'weapon' ? 18 : 34 + Math.random() * 34;
  return {
    kind,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    z: 2,
    vz: kind === 'weapon' ? 42 : 58 + Math.random() * 36,
    value,
    weapon,
    bobTime: Math.random() * Math.PI * 2
  };
}

export function updatePickups(
  pickups: Pickup[],
  dt: number,
  playerX: number,
  playerY: number,
  onCollect: (p: Pickup) => void,
  gemMagnetBonus = false
): void {
  const decay = Math.exp(-7 * dt);
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.bobTime += dt * 5;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= decay;
    p.vy *= decay;

    if (p.z > 0 || p.vz !== 0) {
      p.z += p.vz * dt;
      p.vz -= 260 * dt;
      if (p.z <= 0) {
        p.z = 0;
        if (Math.abs(p.vz) > 22) {
          p.vz = -p.vz * 0.42;
        } else {
          p.vz = 0;
        }
      }
    }

    if (p.kind === 'weapon') continue;

    const magnetRadius = p.kind === 'gem' && gemMagnetBonus ? 110 : 54;
    const dSq = distSq(p.x, p.y, playerX, playerY);
    if (dSq < magnetRadius * magnetRadius) {
      const dir = normalize(playerX - p.x, playerY - p.y);
      p.x += dir.x * 168 * dt;
      p.y += dir.y * 168 * dt;
    }

    if (dSq < 11 * 11) {
      onCollect(p);
      pickups.splice(i, 1);
    }
  }
}

export function renderPickups(
  ctx: CanvasRenderingContext2D,
  pickups: Pickup[],
  assets: AssetManager,
  playerX: number,
  playerY: number
): void {
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    const idleBob = p.z <= 0.1 ? Math.round(Math.sin(p.bobTime) * 1.4) : 0;
    const heightOffset = Math.round(p.z) + idleBob;
    const rx = Math.round(p.x);
    const ry = Math.round(p.y - heightOffset);
    const shadowScale = Math.max(0.55, 1 - p.z / 28);

    if (p.kind === 'coin') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(rx - 2, Math.round(p.y) + 2, Math.max(2, Math.round(5 * shadowScale)), 2);
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 3, ry - 3, 6, 6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    } else if (p.kind === 'energy') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(rx - 2, Math.round(p.y) + 2, Math.max(2, Math.round(4 * shadowScale)), 2);
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 2, ry - 3, 5, 6);
      ctx.fillStyle = '#4cc9f0';
      ctx.fillRect(rx - 1, ry - 2, 3, 4);
      ctx.fillStyle = '#caf0f8';
      ctx.fillRect(rx, ry - 1, 1, 2);
    } else if (p.kind === 'gem') {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(rx - 3, Math.round(p.y) + 3, Math.max(3, Math.round(6 * shadowScale)), 2);
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 4, ry - 4, 8, 8);
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(rx - 3, ry - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry - 2, 2, 2);
    } else if (p.kind === 'key') {
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 4, ry - 2, 8, 5);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(rx - 3, ry - 1, 3, 3);
      ctx.fillRect(rx, ry, 3, 1);
      ctx.fillRect(rx + 2, ry + 1, 1, 1);
    } else if (p.kind === 'hp_potion' || p.kind === 'energy_potion') {
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rx - 3, ry - 4, 6, 8);
      ctx.fillStyle = p.kind === 'hp_potion' ? '#ef476f' : '#4cc9f0';
      ctx.fillRect(rx - 2, ry - 2, 4, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry - 3, 2, 1);
    } else if (p.kind === 'weapon' && p.weapon) {
      const rarityColor = getRarityColor(p.weapon.rarity);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(rx - 6, Math.round(p.y) + 4, Math.max(6, Math.round(12 * shadowScale)), 3);

      ctx.strokeStyle = rarityColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rx, ry, 9, 0, Math.PI * 2);
      ctx.stroke();

      const sprite = assets.get(p.weapon.spriteKey);
      if (sprite) {
        ctx.drawImage(sprite, rx - 8, ry - 8, 16, 16);
      }

      if (distSq(playerX, playerY, p.x, p.y) < 30 * 30) {
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        const label = `[E] ${p.weapon.name}`;
        const w = label.length * 3.4 + 6;
        ctx.fillStyle = 'rgba(13, 12, 20, 0.88)';
        ctx.fillRect(Math.round(rx - w / 2), ry - 18, Math.round(w), 9);
        ctx.fillStyle = rarityColor;
        ctx.fillText(label, rx, ry - 11);
      }
    }
  }
}
