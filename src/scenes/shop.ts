import type { AssetManager } from '../core/assets';
import { distSq } from '../core/collision';
import type { WeaponConfig } from '../core/types';
import { getRandomWeapon, getRarityColor } from '../data';
import type { Player } from '../entities/player';

export type ShopItemKind = 'weapon' | 'hp_potion' | 'energy_potion' | 'armor_up';

export interface ShopItem {
  id: string;
  kind: ShopItemKind;
  name: string;
  cost: number;
  x: number;
  y: number;
  sold: boolean;
  weapon?: WeaponConfig;
}

export interface VendingProp {
  x: number;
  y: number;
  cost: number;
  used: boolean;
}

export interface StatueProp {
  x: number;
  y: number;
  used: boolean;
}

export function createShopInventory(
  floor: number,
  excludeWeaponIds: string[] = [],
  rng: () => number = Math.random
): ShopItem[] {
  const shopWeapon = getRandomWeapon(0.08 * floor, excludeWeaponIds, rng);
  const weaponCost =
    shopWeapon.rarity === 'legendary'
      ? 36 + floor * 5
      : shopWeapon.rarity === 'epic'
        ? 26 + floor * 4
        : shopWeapon.rarity === 'rare'
          ? 18 + floor * 3
          : 12 + floor * 2;

  return [
    {
      id: 'shop_weapon',
      kind: 'weapon',
      name: shopWeapon.name,
      cost: weaponCost,
      x: 96,
      y: 112,
      sold: false,
      weapon: shopWeapon
    },
    {
      id: 'shop_hp',
      kind: 'hp_potion',
      name: 'Bình Máu (+3 HP)',
      cost: 10,
      x: 152,
      y: 112,
      sold: false
    },
    {
      id: 'shop_armor',
      kind: 'armor_up',
      name: 'Khắc Giáp (+1 MAX ARM)',
      cost: 18 + floor * 3,
      x: 208,
      y: 112,
      sold: false
    }
  ];
}

export function purchaseShopItem(
  item: ShopItem,
  player: Player
): { ok: boolean; message: string; droppedWeapon?: WeaponConfig | null } {
  if (item.sold) return { ok: false, message: 'ĐÃ BÁN' };
  if (player.coins < item.cost) {
    return { ok: false, message: `THIẾU COIN (${item.cost})` };
  }

  player.coins -= item.cost;
  item.sold = true;

  if (item.kind === 'weapon' && item.weapon) {
    const dropped = player.pickupWeapon(item.weapon);
    return { ok: true, message: `MUA ${item.weapon.name.toUpperCase()}`, droppedWeapon: dropped };
  }
  if (item.kind === 'hp_potion') {
    player.hpPotions += 1;
    return { ok: true, message: '+1 BÌNH MÁU [1]' };
  }
  if (item.kind === 'energy_potion') {
    player.energyPotions += 1;
    return { ok: true, message: '+1 BÌNH ENERGY [2]' };
  }
  player.maxArmor += 1;
  player.armor = player.maxArmor;
  return { ok: true, message: '+1 GIÁP TỐI ĐA!' };
}

export function renderShopRoom(
  ctx: CanvasRenderingContext2D,
  items: ShopItem[],
  assets: AssetManager,
  playerX: number,
  playerY: number
): void {
  // Draw shopkeeper NPC behind counter
  const keeper = assets.get('prop_shopkeeper');
  if (keeper) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(146, 86, 12, 3);
    ctx.drawImage(keeper, 144, 72, 16, 16);
  }
  ctx.font = 'bold 5px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('THƯƠNG NHÂN', 152, 69);

  // Rug under pedestals
  ctx.fillStyle = 'rgba(76, 201, 240, 0.14)';
  ctx.fillRect(72, 98, 160, 28);
  ctx.strokeStyle = '#4cc9f0';
  ctx.lineWidth = 1;
  ctx.strokeRect(72, 98, 160, 28);

  for (const item of items) {
    const rx = Math.round(item.x);
    const ry = Math.round(item.y);

    // Pedestal
    ctx.fillStyle = '#252136';
    ctx.fillRect(rx - 9, ry - 4, 18, 12);
    ctx.strokeStyle = item.sold ? '#443d59' : '#ffd166';
    ctx.strokeRect(rx - 9, ry - 4, 18, 12);

    if (item.sold) {
      ctx.fillStyle = '#7b748f';
      ctx.fillText('SOLD', rx, ry + 3);
      continue;
    }

    if (item.kind === 'weapon' && item.weapon) {
      const sp = assets.get(item.weapon.spriteKey);
      if (sp) ctx.drawImage(sp, rx - 8, ry - 12, 16, 16);
    } else if (item.kind === 'hp_potion') {
      ctx.fillStyle = '#ef476f';
      ctx.fillRect(rx - 3, ry - 9, 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 2, ry - 11, 4, 2);
    } else {
      ctx.fillStyle = '#9aa5b8';
      ctx.fillRect(rx - 4, ry - 9, 8, 8);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(rx - 2, ry - 7, 4, 4);
    }

    // Price tag
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${item.cost}C`, rx, ry + 15);

    if (distSq(playerX, playerY, item.x, item.y) <= 28 * 28) {
      const color = item.weapon ? getRarityColor(item.weapon.rarity) : '#80ed99';
      const label = `[E] ${item.name} (${item.cost}C)`;
      const w = label.length * 3.3 + 8;
      ctx.fillStyle = 'rgba(13,12,20,0.9)';
      ctx.fillRect(Math.round(rx - w / 2), ry - 24, Math.round(w), 9);
      ctx.fillStyle = color;
      ctx.fillText(label, rx, ry - 17);
    }
  }
}
