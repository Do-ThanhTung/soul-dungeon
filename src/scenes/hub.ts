import type { AssetManager } from '../core/assets';
import { drawAtlasFrame, pickAtlasAnimFrame } from '../core/atlas';
import type { AudioManager } from '../core/audio';
import type { Camera } from '../core/camera';
import { distSq } from '../core/collision';
import { tr } from '../core/i18n';
import type { InputManager } from '../core/input';
import { UPGRADES, type SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import {
  GAME_MODES,
  GARDEN_PLANTS,
  MECHS,
  MOUNTS,
  PETS,
  getCharacterById,
  getHeroSkin,
  getPetById,
  getPetSkin,
  getRandomWeaponWeighted,
  getRarityColor,
  getRarityLabelVi,
  getWeaponById,
  type GameModeId,
  type Weapon
} from '../data';
import { ArenaRoom } from './room';

export interface RunConfig {
  heroId: string;
  skinId: string;
  skillIndex?: number;
  petId: string;
  petSkinId: string;
  mechId: string | null;
  mountId: string | null;
  modeId: GameModeId;
  seed: number;
  modifiers: string[];
  bonusStartWeapon?: Weapon;
  bonusPotions?: number;
}

type HubModal = null | 'guide' | 'merchant' | 'garden' | 'pets' | 'garage' | 'upgrades';

interface HubInteractable {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
  action: () => void;
}

const GUIDE_LINES = [
  'Chào mừng đến Sảnh Soul Dungeon (Soul Knight 8.9.0 Edition)! Di chuyển bằng WASD hoặc Joystick trái.',
  'PC: Nhắm chuột & giữ chuột trái để bắn, cuộn con lăn chuột hoặc bấm E đổi vũ khí, SPACE dùng kỹ năng gốc!',
  'Mobile: Dùng Joystick trái và cụm nút BẮN / SKILL / ĐỔI-E bên phải (cảm ứng đa điểm mượt 60 FPS).',
  'Mẹo pro: Mang 2 vũ khí CÙNG LOẠI & CÙNG ĐỘ HIẾM (hoặc công thức ghép gốc) bấm F để ghép nâng bậc!',
  'Ghé Chuồng Pet (58 Pet thật), Xưởng Thú Cưỡi (31 Mount thật) rồi bước vào Cổng Hầm Ngục phía Bắc để mở màn hình Chế Độ Chơi!'
];

export class HubScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly assets: AssetManager;
  private readonly audio: AudioManager;
  private readonly camera: Camera;
  private readonly input: InputManager;
  private readonly save: SaveManager;
  private readonly onOpenModeScreen: (bonusWeapon?: Weapon, bonusPotions?: number) => void;
  private readonly onChangeHero: () => void;
  private readonly onBackMenu: () => void;
  private readonly onMobileActiveChanged?: (active: boolean) => void;

  private room = new ArenaRoom({ n: true, s: false, e: false, w: false }, -1, 19, 13);
  private playerX = 152;
  private playerY = 128;
  private petX = 132;
  private petY = 132;
  private petFacingLeft = false;
  private petMoving = false;
  private facingLeft = false;
  private isMoving = false;
  private walkAnim = 0;
  private animTime = 0;
  private lastModalPreviewTick = 0;

  private heroId = 'c00';
  private skinId = 'skin_0';
  private hubChestOpened = false;
  private bonusWeapon: Weapon | undefined = undefined;
  private bonusPotions = 0;

  private activeModal: HubModal = null;

  private dialoguePage = 0;
  private dialogueTyped = 0;
  private merchantStock: Weapon[] = [];
  private toastText = '';
  private toastTimer = 0;

  private interactables: HubInteractable[] = [];

  constructor(
    uiRoot: HTMLElement,
    assets: AssetManager,
    audio: AudioManager,
    camera: Camera,
    input: InputManager,
    save: SaveManager,
    onOpenModeScreen: (bonusWeapon?: Weapon, bonusPotions?: number) => void,
    onChangeHero: () => void,
    onBackMenu: () => void,
    onMobileActiveChanged?: (active: boolean) => void
  ) {
    this.uiRoot = uiRoot;
    this.assets = assets;
    this.audio = audio;
    this.camera = camera;
    this.input = input;
    this.save = save;
    this.onOpenModeScreen = onOpenModeScreen;
    this.onChangeHero = onChangeHero;
    this.onBackMenu = onBackMenu;
    this.onMobileActiveChanged = onMobileActiveChanged;
    this.room.cleared = true;
    this.room.locked = false;
  }

  public setHero(heroId: string, skinId: string): void {
    this.heroId = heroId;
    this.skinId = skinId;
  }

  public enter(): void {
    this.input.clearAll();
    this.save.refreshGardenGrowth();
    const hero = getCharacterById(this.save.data.selectedHeroId || 'c00');
    this.heroId = hero.id;
    this.skinId = this.save.getSelectedSkinId(this.heroId);
    const skin = getHeroSkin(hero, this.skinId);
    void this.assets.preloadAtlas(skin.atlasUrl, true);

    const pet = getPetById(this.save.data.selectedPetId);
    const petSkin = getPetSkin(pet, this.save.getSelectedPetSkinId(pet.id));
    void this.assets.preloadAtlas(petSkin.atlasUrl, false);

    if (this.save.data.selectedMountId) {
      const mt = MOUNTS.find((m) => m.id === this.save.data.selectedMountId);
      if (mt) void this.assets.preloadAtlas(mt.atlasUrl, false);
    }

    this.playerX = 152;
    this.playerY = 132;
    this.petX = 132;
    this.petY = 138;
    this.activeModal = null;
    this.hubChestOpened = false;
    this.bonusWeapon = undefined;
    this.bonusPotions = 0;
    this.merchantStock = [
      getRandomWeaponWeighted(2, 0.15),
      getRandomWeaponWeighted(3, 0.25),
      getRandomWeaponWeighted(4, 0.35)
    ];
    this.audio.setBgm('menu');
    this.camera.snapTo(this.playerX, this.playerY);
    this.onMobileActiveChanged?.(true);

    this.interactables = [
      {
        id: 'portal',
        label: tr(`CỔNG HẦM NGỤC (${GAME_MODES.length} CHẾ ĐỘ)`, `DUNGEON PORTAL (${GAME_MODES.length} MODES)`),
        x: 152,
        y: 34,
        color: '#c77dff',
        action: () => {
          this.audio.play('ui_click');
          this.onOpenModeScreen(this.bonusWeapon, this.bonusPotions);
        }
      },
      {
        id: 'chest',
        label: tr('RƯƠNG ĐÁ SẢNH', 'LOBBY CHEST'),
        x: 56,
        y: 52,
        color: '#ffd166',
        action: () => this.openHubChest()
      },
      {
        id: 'gem_machine',
        label: tr('MÁY NÂNG CẤP GEM', 'UPGRADE MACHINE'),
        x: 248,
        y: 52,
        color: '#4cc9f0',
        action: () => this.openModal('upgrades')
      },
      {
        id: 'npc_guide',
        label: tr('HƯỚNG DẪN VIÊN', 'GUIDE NPC'),
        x: 96,
        y: 80,
        color: '#90e0ef',
        action: () => {
          this.dialoguePage = 0;
          this.dialogueTyped = 0;
          this.openModal('guide');
        }
      },
      {
        id: 'npc_merchant',
        label: tr('THƯƠNG NHÂN SẢNH', 'LOBBY MERCHANT'),
        x: 214,
        y: 92,
        color: '#ffd166',
        action: () => this.openModal('merchant')
      },
      {
        id: 'npc_gardener',
        label: tr('VƯỜN CÂY (3 Ô)', 'GARDEN (3 PLOTS)'),
        x: 68,
        y: 146,
        color: '#80ed99',
        action: () => this.openModal('garden')
      },
      {
        id: 'pet_kennel',
        label: tr(`CHUỒNG PET (${PETS.length} PET)`, `PET KENNEL (${PETS.length} PETS)`),
        x: 192,
        y: 158,
        color: '#f4a261',
        action: () => this.openModal('pets')
      },
      {
        id: 'garage',
        label: tr(`THÚ CƯỠI (${MOUNTS.length}) & MECH`, `MOUNTS (${MOUNTS.length}) & MECH`),
        x: 252,
        y: 146,
        color: '#ff9f1c',
        action: () => this.openModal('garage')
      }
    ];

    this.renderUi();
  }

  public exit(): void {
    this.activeModal = null;
    this.input.clearAll();
    this.onMobileActiveChanged?.(false);
    this.uiRoot.innerHTML = '';
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 2.6;
    const el = this.uiRoot.querySelector<HTMLElement>('#hub-toast');
    if (el) {
      el.textContent = msg;
      el.classList.add('visible');
    }
  }

  private openModal(modal: HubModal): void {
    this.activeModal = modal;
    this.input.clearAll();
    this.onMobileActiveChanged?.(modal === null);
    this.audio.play('ui_click');
    this.renderUi();
  }

  private openHubChest(): void {
    if (this.hubChestOpened) {
      this.showToast(tr('Rương đá đã mở trong lượt ghé sảnh này!', 'Lobby chest already opened this visit!'));
      return;
    }
    this.hubChestOpened = true;
    const w = getRandomWeaponWeighted(2, 0.14 + this.save.getBonus('chest_luck'));
    this.bonusWeapon = w;
    this.save.recordCodex('weapons', w.id);
    this.audio.play('chest_open');
    this.showToast(
      tr(
        `Rương Sảnh tặng vũ khí phụ: ${w.name} (${getRarityLabelVi(w.rarity)})!`,
        `Lobby Chest granted secondary weapon: ${w.name} (${getRarityLabelVi(w.rarity)})!`
      )
    );
    this.renderUi();
  }

  private drawModalPreviews(): void {
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.hub-atlas-preview').forEach((cv) => {
      const atlasUrl = cv.dataset.atlas ?? '';
      const fallback = cv.dataset.sprite ?? 'pet_cat';
      this.assets.drawAtlasPortraitOnCanvas(cv, atlasUrl, fallback, this.animTime, 'idle');
    });
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.hub-wpn-preview').forEach((cv) => {
      const wid = cv.dataset.weaponId ?? '';
      if (wid) this.assets.drawWeaponOnCanvas(cv, getWeaponById(wid));
    });
  }

  private renderModalHtml(): string {
    if (!this.activeModal) return '';
    const s = this.save.data;

    if (this.activeModal === 'guide') {
      const fullLine = GUIDE_LINES[this.dialoguePage] ?? GUIDE_LINES[0];
      const shown = fullLine.slice(0, Math.floor(this.dialogueTyped));
      const isLast = this.dialoguePage >= GUIDE_LINES.length - 1;
      return `
        <div class="sk-modal-backdrop" id="hub-modal-backdrop">
          <div class="hud-panel hub-dialogue-box">
            <div class="hub-npc-title">🧭 HƯỚNG DẪN VIÊN (${this.dialoguePage + 1}/${GUIDE_LINES.length})</div>
            <p class="hub-typewriter-text" id="hub-typewriter">${shown}</p>
            <div class="select-footer">
              <button class="pixel-btn" id="btn-modal-close" type="button">Đóng</button>
              <button class="pixel-btn primary" id="btn-guide-next" type="button">${isLast ? 'Hiểu rồi!' : 'Tiếp theo ▶'}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'merchant') {
      const rows = this.merchantStock
        .map((w, idx) => {
          const gemPrice = Math.max(80, w.price * 3);
          return `
            <div class="upgrade-row">
              <div style="display:flex;align-items:center;gap:8px;flex:1">
                <canvas class="hub-wpn-preview" data-weapon-id="${w.id}" width="36" height="36" style="background:#120f1c;border:1px solid #3c3552;image-rendering:pixelated;flex-shrink:0"></canvas>
                <div class="upgrade-info">
                  <div class="upgrade-name" style="color:${getRarityColor(w.rarity)}">${w.name} (${getRarityLabelVi(w.rarity)})</div>
                  <div class="upgrade-desc">DMG ${w.damage} · NL ${w.energy} · ${w.description}</div>
                </div>
              </div>
              <button class="pixel-btn compact" data-buy-hub-wpn="${idx}" type="button" ${s.gems >= gemPrice ? '' : 'disabled'}>
                ${gemPrice} GEM
              </button>
            </div>
          `;
        })
        .join('');

      return `
        <div class="sk-modal-backdrop" id="hub-modal-backdrop">
          <div class="hud-panel hub-modal-medium">
            <div class="select-header">
              <h3 style="margin:0;color:#ffd166">🛒 ${tr('THƯƠNG NHÂN SẢNH', 'LOBBY MERCHANT')} (💎 ${s.gems})</h3>
              <button class="pixel-btn compact" id="btn-modal-close" type="button">✕</button>
            </div>
            <p style="font-size:12px;color:#b8b2cc;margin:4px 0">${tr('Mua vũ khí thật mang thẳng xuống Hầm Ngục!', 'Buy a weapon to carry directly into the Dungeon!')} ${
              this.bonusWeapon ? `<strong style="color:#80ed99">[${this.bonusWeapon.name}]</strong>` : ''
            }</p>
            <div class="upgrade-list">
              ${rows}
              <div class="upgrade-row">
                <div class="upgrade-info">
                  <div class="upgrade-name" style="color:#ef476f">Gói Bình Hồi Phục (+1 HP & +1 ENG)</div>
                  <div class="upgrade-desc">Mang thêm bình thuốc cho lượt chơi tiếp theo (+${this.bonusPotions}).</div>
                </div>
                <button class="pixel-btn compact" id="btn-buy-hub-potion" type="button" ${s.gems >= 120 ? '' : 'disabled'}>120 GEM</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'garden') {
      const plotsHtml = s.gardenPlots
        .map((plot, idx) => {
          if (!plot.plantId) {
            return `
              <div class="garden-plot-card">
                <div class="garden-plot-title">Ô ĐẤT #${idx + 1} (Trống)</div>
                <div class="garden-seed-btns">
                  ${GARDEN_PLANTS.map(
                    (pl) => `
                    <button class="pixel-btn compact" data-plant-plot="${idx}" data-plant-id="${pl.id}" type="button" style="border-color:${pl.color}">
                      ${pl.name} (${pl.seedCost}G)
                    </button>
                  `
                  ).join('')}
                </div>
              </div>
            `;
          }
          const plant = GARDEN_PLANTS.find((p) => p.id === plot.plantId)!;
          return `
            <div class="garden-plot-card" style="border-color:${plant.color}">
              <div class="garden-plot-title" style="color:${plant.color}">Ô #${idx + 1}: ${plant.name}</div>
              <div class="upgrade-desc">${plant.buffLabel}</div>
              <div class="upgrade-desc">Ngày trồng: ${plot.plantedDay} · <strong>${
                plot.ready ? 'ĐÃ CHÍN (THU HOẠCH!)' : 'Đang lớn'
              }</strong></div>
              <div class="menu-tabs-row" style="margin-top:6px">
                ${
                  plot.ready
                    ? `<button class="pixel-btn compact primary" data-harvest-plot="${idx}" type="button">THU HOẠCH</button>`
                    : `<button class="pixel-btn compact" data-fert-plot="${idx}" type="button">Bón phân (50 GEM)</button>`
                }
              </div>
            </div>
          `;
        })
        .join('');

      const buffsStr =
        s.pendingGardenBuffs.length > 0
          ? s.pendingGardenBuffs.map((b) => b.label).join(' · ')
          : 'Chưa có buff vườn chờ kích hoạt';

      return `
        <div class="sk-modal-backdrop" id="hub-modal-backdrop">
          <div class="hud-panel hub-modal-large">
            <div class="select-header">
              <h3 style="margin:0;color:#80ed99">🌱 VƯỜN SẢNH (💎 ${s.gems})</h3>
              <button class="pixel-btn compact" id="btn-modal-close" type="button">✕</button>
            </div>
            <div style="font-size:12px;color:#ffd166;margin-bottom:6px">Buff trận tới: ${buffsStr}</div>
            <div class="garden-grid">${plotsHtml}</div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'pets') {
      const petCards = PETS.map((pet) => {
        const unlocked = this.save.isPetUnlocked(pet.id);
        const isSel = s.selectedPetId === pet.id;
        const selSkin = this.save.getSelectedPetSkinId(pet.id);
        const activeSkinObj = getPetSkin(pet, selSkin);
        const skinBtns = unlocked
          ? pet.skins
              .map((sk, sIdx) => {
                const curSk = sk.id === selSkin;
                return `<button class="pixel-btn compact ${curSk ? 'primary' : ''}" data-pet-skin="${pet.id}:${sk.id}" type="button">Skin ${sIdx + 1}</button>`;
              })
              .join('')
          : '';
        return `
          <div class="hub-pet-card ${isSel ? 'selected' : ''}">
            <div class="hub-pet-top">
              <canvas
                class="hub-sprite-preview hub-atlas-preview"
                data-atlas="${activeSkinObj.atlasUrl}"
                data-sprite="${activeSkinObj.spriteKey}"
                width="44"
                height="44"
              ></canvas>
              <div>
                <strong style="color:${isSel ? '#ffd166' : '#f4f1de'}">${pet.name}</strong>
                <div class="upgrade-desc">HP ${pet.hp} · ATK ${pet.damage} · ${pet.passive}</div>
              </div>
            </div>
            <div class="menu-tabs-row" style="margin-top:6px">
              ${
                unlocked
                  ? `<button class="pixel-btn compact ${isSel ? 'primary' : ''}" data-select-pet="${pet.id}" type="button">${
                      isSel ? tr('✓ Đang theo', '✓ Active') : tr('Chọn Pet', 'Select')
                    }</button>${skinBtns}`
                  : `<button class="pixel-btn compact" data-unlock-pet="${pet.id}" type="button">${tr('Mở', 'Unlock')} (${pet.price} GEM)</button>`
              }
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="sk-modal-backdrop" id="hub-modal-backdrop">
          <div class="hud-panel hub-modal-large">
            <div class="select-header">
              <h3 style="margin:0;color:#f4a261">🐾 ${tr('CHUỒNG PET', 'PET KENNEL')} (${s.unlockedPets.length}/${PETS.length}) · 💎 ${s.gems}</h3>
              <button class="pixel-btn compact" id="btn-modal-close" type="button">✕</button>
            </div>
            <div class="hub-pet-grid">${petCards}</div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'garage') {
      const mountHtml = MOUNTS.map((m) => {
        const own = s.unlockedMounts.includes(m.id);
        const eq = s.selectedMountId === m.id;
        return `
          <div class="upgrade-row">
            <div style="display:flex;align-items:center;gap:10px;flex:1">
              <canvas
                class="hub-sprite-preview hub-atlas-preview"
                data-atlas="${m.atlasUrl}"
                data-sprite="${m.spriteKey}"
                width="44"
                height="44"
              ></canvas>
              <div class="upgrade-info">
                <div class="upgrade-name" style="color:#80ed99">🐎 ${m.name} (HP ${m.hp} · +${Math.round(m.speedBonus * 100)}% SPD)</div>
                <div class="upgrade-desc">${m.description}</div>
              </div>
            </div>
            <button class="pixel-btn compact ${eq ? 'primary' : ''}" data-mount-id="${m.id}" type="button">
              ${own ? (eq ? tr('✓ Đang cưỡi', '✓ Mounted') : tr('Cưỡi thú', 'Mount')) : `${m.price} GEM`}
            </button>
          </div>
        `;
      }).join('');

      const mechHtml = MECHS.map((m) => {
        const own = s.unlockedMechs.includes(m.id);
        const eq = s.selectedMechId === m.id;
        return `
          <div class="upgrade-row">
            <div style="display:flex;align-items:center;gap:10px;flex:1">
              <canvas
                class="hub-sprite-preview hub-atlas-preview"
                data-atlas="${m.atlasUrl ?? ''}"
                data-sprite="${m.spriteKey}"
                width="44"
                height="44"
              ></canvas>
              <div class="upgrade-info">
                <div class="upgrade-name" style="color:#ff9f1c">🤖 ${m.name} (HP ${m.hp} · DMG ${m.weaponDamage})</div>
                <div class="upgrade-desc">${m.description}</div>
              </div>
            </div>
            <button class="pixel-btn compact ${eq ? 'primary' : ''}" data-mech-id="${m.id}" type="button">
              ${own ? (eq ? tr('✓ Đang lái', '✓ Equipped') : tr('Trang bị', 'Equip')) : `${m.price} GEM`}
            </button>
          </div>
        `;
      }).join('');

      return `
        <div class="sk-modal-backdrop" id="hub-modal-backdrop">
          <div class="hud-panel hub-modal-large">
            <div class="select-header">
              <h3 style="margin:0;color:#ff9f1c">🐎 ${tr(`THÚ CƯỠI (${MOUNTS.length}) & MECH`, `MOUNTS (${MOUNTS.length}) & MECHS`)} · 💎 ${s.gems}</h3>
              <button class="pixel-btn compact" id="btn-modal-close" type="button">✕</button>
            </div>
            <div class="upgrade-list">
              ${mountHtml}
              ${mechHtml}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'upgrades') {
      const rows = UPGRADES.map((u) => {
        const lv = this.save.getLevel(u.id);
        const isMax = lv >= u.maxLevel;
        const cost = this.save.getUpgradeCost(u);
        return `
          <div class="upgrade-row">
            <div class="upgrade-info">
              <div class="upgrade-name" style="color:${u.color}">${u.name} Lv.${lv}/${u.maxLevel}</div>
              <div class="upgrade-desc">${u.description}</div>
            </div>
            <button class="pixel-btn compact" data-hub-upg="${u.id}" type="button" ${!isMax && s.gems >= cost ? '' : 'disabled'}>
              ${isMax ? 'MAX' : `${cost} GEM`}
            </button>
          </div>
        `;
      }).join('');
      return `
        <div class="sk-modal-backdrop" id="hub-modal-backdrop">
          <div class="hud-panel hub-modal-medium">
            <div class="select-header">
              <h3 style="margin:0;color:#4cc9f0">💎 MÁY NÂNG CẤP VĨNH VIỄN (${s.gems} GEM)</h3>
              <button class="pixel-btn compact" id="btn-modal-close" type="button">✕</button>
            </div>
            <div class="upgrade-list">${rows}</div>
          </div>
        </div>
      `;
    }

    return '';
  }

  private renderUi(): void {
    const hero = getCharacterById(this.heroId);
    const skin = getHeroSkin(hero, this.skinId);
    const pet = getPetById(this.save.data.selectedPetId);
    const eqLabel = this.save.data.selectedMechId
      ? `🤖 ${MECHS.find((m) => m.id === this.save.data.selectedMechId)?.name}`
      : this.save.data.selectedMountId
        ? `🐎 ${MOUNTS.find((m) => m.id === this.save.data.selectedMountId)?.name}`
        : tr('Không Mount/Mech', 'No Mount/Mech');

    this.uiRoot.innerHTML = `
      <div class="hub-top-bar">
        <div class="hud-panel hub-info-pill">
          <strong style="color:#ffd166">${tr('SẢNH CHỜ', 'LOBBY')}</strong> · ${hero.name} (${skin.name}) · 🐾 ${pet.name} · ${eqLabel} · <span style="color:#c77dff">💎 ${this.save.data.gems}</span>
        </div>
        <div class="hub-quick-actions">
          <button class="pixel-btn compact primary" id="btn-hub-modes" type="button">🌀 ${tr('Chế Độ Chơi', 'Game Modes')}</button>
          <button class="pixel-btn compact" id="btn-hub-pets" type="button">🐾 Pet (${PETS.length})</button>
          <button class="pixel-btn compact" id="btn-hub-garage" type="button">🐎 Mount (${MOUNTS.length})</button>
          <button class="pixel-btn compact" id="btn-hub-garden" type="button">🌱 ${tr('Vườn', 'Garden')}</button>
          <button class="pixel-btn compact" id="btn-hub-heroes" type="button">${tr('Đổi Tướng/Skin', 'Hero/Skin')}</button>
          <button class="pixel-btn compact" id="btn-hub-menu" type="button">Menu</button>
        </div>
      </div>
      <div class="sk-toast ${this.toastTimer > 0 ? 'visible' : ''}" id="hub-toast">${this.toastText}</div>
      ${this.renderModalHtml()}
    `;

    this.drawModalPreviews();

    // Top bar quick buttons
    this.uiRoot.querySelector('#btn-hub-modes')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onOpenModeScreen(this.bonusWeapon, this.bonusPotions);
    });
    this.uiRoot.querySelector('#btn-hub-pets')?.addEventListener('click', () => this.openModal('pets'));
    this.uiRoot.querySelector('#btn-hub-garage')?.addEventListener('click', () => this.openModal('garage'));
    this.uiRoot.querySelector('#btn-hub-garden')?.addEventListener('click', () => this.openModal('garden'));
    this.uiRoot.querySelector('#btn-hub-heroes')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onChangeHero();
    });
    this.uiRoot.querySelector('#btn-hub-menu')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onBackMenu();
    });

    // Modal close
    this.uiRoot.querySelector('#btn-modal-close')?.addEventListener('click', () => this.openModal(null));
    this.uiRoot.querySelector('#hub-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.openModal(null);
    });

    // Guide typewriter next
    this.uiRoot.querySelector('#btn-guide-next')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      if (this.dialoguePage < GUIDE_LINES.length - 1) {
        this.dialoguePage++;
        this.dialogueTyped = 0;
        this.renderUi();
      } else {
        this.openModal(null);
      }
    });

    // Merchant modal
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-buy-hub-wpn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.buyHubWpn);
        const w = this.merchantStock[idx];
        if (!w) return;
        const cost = Math.max(80, w.price * 3);
        if (this.save.data.gems < cost) {
          this.showToast(tr('Không đủ gem!', 'Not enough Gems!'));
          return;
        }
        this.save.data.gems -= cost;
        this.save.recordCodex('weapons', w.id);
        this.save.save();
        this.bonusWeapon = w;
        this.audio.play('buy');
        this.renderUi();
        this.showToast(tr(`Đã mua ${w.name} mang vào trận!`, `Bought ${w.name} for next run!`));
      });
    });
    this.uiRoot.querySelector('#btn-buy-hub-potion')?.addEventListener('click', () => {
      if (this.save.data.gems < 120) return;
      this.save.data.gems -= 120;
      this.save.save();
      this.bonusPotions++;
      this.audio.play('buy');
      this.renderUi();
      this.showToast('+1 HP & +1 ENG Potion!');
    });

    // Garden modal
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-plant-plot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const plotIdx = Number(btn.dataset.plantPlot);
        const plantId = btn.dataset.plantId as 'gem_tree' | 'hp_flower' | 'damage_herb';
        const res = this.save.plantGardenSeed(plotIdx, plantId);
        this.audio.play(res.ok ? 'garden' : 'ui_click');
        this.renderUi();
        this.showToast(res.msg);
      });
    });
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-fert-plot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = this.save.fertilizePlot(Number(btn.dataset.fertPlot));
        this.audio.play(res.ok ? 'garden' : 'ui_click');
        this.renderUi();
        this.showToast(res.msg);
      });
    });
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-harvest-plot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = this.save.harvestGardenPlot(Number(btn.dataset.harvestPlot));
        this.audio.play(res.ok ? 'unlock' : 'ui_click');
        this.renderUi();
        this.showToast(res.msg);
      });
    });

    // Pets modal
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-select-pet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.selectPet!;
        this.save.selectPet(pid);
        const p = getPetById(pid);
        void this.assets.preloadAtlas(p.atlasUrl, false);
        this.audio.play('pet_bark');
        this.renderUi();
      });
    });
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-unlock-pet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.unlockPet!;
        const p = getPetById(pid);
        if (this.save.unlockPet(p.id, p.price)) {
          void this.assets.preloadAtlas(p.atlasUrl, false);
          this.audio.play('unlock');
          this.renderUi();
          this.showToast(tr(`Đã mở khóa Pet ${p.name}!`, `Unlocked Pet ${p.name}!`));
        } else {
          this.audio.play('ui_click');
          this.showToast(tr('Không đủ gem!', 'Not enough Gems!'));
        }
      });
    });
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-pet-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [pid, sid] = (btn.dataset.petSkin ?? '').split(':');
        const p = getPetById(pid);
        const sk = p.skins.find((x) => x.id === sid);
        if (!sk) return;
        this.save.selectPetSkin(pid, sid);
        void this.assets.preloadAtlas(sk.atlasUrl, false);
        this.audio.play('pet_bark');
        this.renderUi();
      });
    });

    // Garage modal (Mount & Mech)
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-mech-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.mechId!;
        if (this.save.data.unlockedMechs.includes(mid)) {
          this.save.toggleEquipMech(mid);
          this.audio.play('ui_click');
          this.renderUi();
        } else if (this.save.unlockMech(mid)) {
          this.audio.play('unlock');
          this.renderUi();
          this.showToast(tr('Đã mở khóa Mech!', 'Unlocked Mech!'));
        } else {
          this.showToast(tr('Không đủ gem!', 'Not enough Gems!'));
        }
      });
    });
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-mount-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.mountId!;
        if (this.save.data.unlockedMounts.includes(mid)) {
          this.save.toggleEquipMount(mid);
          this.audio.play('ui_click');
          this.renderUi();
        } else if (this.save.unlockMount(mid)) {
          const mt = MOUNTS.find((m) => m.id === mid);
          if (mt) void this.assets.preloadAtlas(mt.atlasUrl, false);
          this.audio.play('unlock');
          this.renderUi();
          this.showToast(tr('Đã mở khóa Thú Cưỡi!', 'Unlocked Mount!'));
        } else {
          this.showToast(tr('Không đủ gem!', 'Not enough Gems!'));
        }
      });
    });

    // Upgrades modal
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-hub-upg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.hubUpg as (typeof UPGRADES)[number]['id'];
        if (this.save.buyUpgrade(id)) {
          this.audio.play('buy');
          this.renderUi();
        }
      });
    });
  }

  public update(dt: number): void {
    this.animTime += dt;

    if (this.activeModal && this.animTime - this.lastModalPreviewTick >= 0.09) {
      this.lastModalPreviewTick = this.animTime;
      this.drawModalPreviews();
    }

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) {
        this.uiRoot.querySelector('#hub-toast')?.classList.remove('visible');
      }
    }

    if (this.activeModal === 'guide') {
      const full = GUIDE_LINES[this.dialoguePage] ?? '';
      if (this.dialogueTyped < full.length) {
        this.dialogueTyped = Math.min(full.length, this.dialogueTyped + dt * 42);
        const el = this.uiRoot.querySelector<HTMLElement>('#hub-typewriter');
        if (el) el.textContent = full.slice(0, Math.floor(this.dialogueTyped));
      }
    }

    if (this.input.consumePress('Escape')) {
      if (this.activeModal) {
        this.openModal(null);
      } else {
        this.onChangeHero();
      }
      this.input.endFrame();
      return;
    }

    if (this.activeModal) {
      this.input.endFrame();
      return;
    }

    const mv = this.input.getMoveVector();
    const mountCfg = this.save.data.selectedMountId
      ? MOUNTS.find((m) => m.id === this.save.data.selectedMountId)
      : null;
    const speed = 104 * (mountCfg ? 1 + mountCfg.speedBonus * 0.6 : 1);
    this.isMoving = Math.hypot(mv.x, mv.y) > 0.05;
    if (this.isMoving) {
      this.playerX += mv.x * speed * dt;
      this.playerY += mv.y * speed * dt;
      this.facingLeft = mv.x < -0.05 ? true : mv.x > 0.05 ? false : this.facingLeft;
      this.walkAnim += dt * 12;
    }

    const pos = { x: this.playerX, y: this.playerY };
    this.room.resolveCircleCollision(pos, 6);
    this.playerX = pos.x;
    this.playerY = pos.y;

    // Pet follows player smoothly in Hub
    const pdx = this.playerX - 18 - this.petX;
    const pdy = this.playerY + 5 - this.petY;
    this.petMoving = Math.hypot(pdx, pdy) > 12;
    if (this.petMoving) {
      this.petX += pdx * Math.min(1, dt * 4.5);
      this.petY += pdy * Math.min(1, dt * 4.5);
      this.petFacingLeft = pdx < -0.5;
    }

    // Walking straight into north portal opens Dedicated Mode Select Screen
    if (this.playerY < 26 && Math.abs(this.playerX - 152) < 22) {
      this.playerY = 36;
      this.audio.play('ui_click');
      this.onOpenModeScreen(this.bonusWeapon, this.bonusPotions);
      this.input.endFrame();
      return;
    }

    if (this.input.consumePress('KeyE')) {
      let best: HubInteractable | null = null;
      let bestDist = 34 * 34;
      for (const it of this.interactables) {
        const d = distSq(this.playerX, this.playerY, it.x, it.y);
        if (d < bestDist) {
          bestDist = d;
          best = it;
        }
      }
      if (best) {
        best.action();
      }
    }

    this.room.update(dt);
    this.camera.update(dt, this.playerX, this.playerY);
    this.input.endFrame();
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0c14';
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    this.camera.applyTransform(ctx);
    this.room.render(ctx, this.assets);

    // Warm lobby carpet & stone table center
    ctx.fillStyle = 'rgba(255, 209, 102, 0.1)';
    ctx.fillRect(108, 86, 88, 44);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(108, 86, 88, 44);

    ctx.fillStyle = '#4a4e69';
    ctx.fillRect(136, 98, 32, 16);
    ctx.strokeStyle = '#9a8c98';
    ctx.strokeRect(136, 98, 32, 16);
    ctx.font = 'bold 5px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('SOUL KNIGHT 8.9.0', 152, 108);

    // Glowing North Dungeon Portal
    const pulse = Math.sin(this.animTime * 5) * 2;
    ctx.fillStyle = 'rgba(114, 9, 183, 0.35)';
    ctx.beginPath();
    ctx.arc(152, 24, 15 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(152, 24, 11, 0, Math.PI * 2);
    ctx.stroke();

    // Draw props & NPCs
    const chestSp = this.assets.get(this.hubChestOpened ? 'prop_chest_open' : 'prop_chest_closed');
    if (chestSp) ctx.drawImage(chestSp, 48, 44, 16, 16);

    const machSp = this.assets.get('prop_vending');
    if (machSp) ctx.drawImage(machSp, 240, 44, 16, 16);

    const guideSp = this.assets.get('npc_guide');
    if (guideSp) ctx.drawImage(guideSp, 88, 72, 16, 16);

    const merchSp = this.assets.get('prop_shopkeeper');
    if (merchSp) ctx.drawImage(merchSp, 206, 84, 16, 16);

    const gardSp = this.assets.get('npc_gardener');
    if (gardSp) ctx.drawImage(gardSp, 60, 138, 16, 16);

    // 3 Garden Plots
    this.save.data.gardenPlots.forEach((plot, idx) => {
      const gx = 36 + idx * 20;
      const gy = 160;
      ctx.fillStyle = '#5c3317';
      ctx.fillRect(gx, gy, 14, 10);
      ctx.strokeStyle = plot.ready ? '#80ed99' : '#8d5524';
      ctx.strokeRect(gx, gy, 14, 10);
      if (plot.plantId) {
        const plant = GARDEN_PLANTS.find((p) => p.id === plot.plantId);
        ctx.fillStyle = plant?.color ?? '#80ed99';
        ctx.fillRect(gx + 5, gy + (plot.ready ? 1 : 4), 4, plot.ready ? 7 : 4);
      }
    });

    // Pet Kennel & Mount Garage real sprite previews on floor!
    const displayBoar = this.assets.getAtlas('mount/boar.json');
    const boarFrame = displayBoar ? pickAtlasAnimFrame(displayBoar, 'idle', this.animTime) : null;
    if (displayBoar && boarFrame) {
      drawAtlasFrame(ctx, displayBoar, boarFrame, 252, 154, 0.52, true);
    } else {
      const mechPreview = this.assets.get('mech_titan');
      if (mechPreview) ctx.drawImage(mechPreview, 244, 138, 16, 16);
    }

    const displayFox = this.assets.getAtlas('pet/snowfoxgolden.json');
    const foxFrame = displayFox ? pickAtlasAnimFrame(displayFox, 'idle', this.animTime) : null;
    if (displayFox && foxFrame) {
      drawAtlasFrame(ctx, displayFox, foxFrame, 192, 165, 0.48, false);
    } else {
      const kennelPet = this.assets.get('pet_dog');
      if (kennelPet) ctx.drawImage(kennelPet, 184, 150, 16, 16);
    }

    // Active Pet in Hub (Real 8.9.0 Pet Sprite!)
    const pet = getPetById(this.save.data.selectedPetId);
    const petSkin = getPetSkin(pet, this.save.getSelectedPetSkinId(pet.id));
    const petAtlas = this.assets.getAtlas(petSkin.atlasUrl);
    const petFrame = petAtlas
      ? pickAtlasAnimFrame(petAtlas, this.petMoving ? 'run' : 'idle', this.animTime)
      : null;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(Math.round(this.petX), Math.round(this.petY) + 5, 4.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (petAtlas && petFrame) {
      const pScale = Math.min(0.56, Math.max(0.38, 17 / Math.max(20, petAtlas.cellWidth)));
      drawAtlasFrame(
        ctx,
        petAtlas,
        petFrame,
        Math.round(this.petX),
        Math.round(this.petY) + 6,
        pScale,
        this.petFacingLeft
      );
    } else {
      const petSp = this.assets.get(petSkin.spriteKey);
      if (petSp) ctx.drawImage(petSp, Math.round(this.petX) - 7, Math.round(this.petY) - 7, 14, 14);
    }

    // Active Hero + Selected Skin + Equipped Mount in Hub!
    const hero = getCharacterById(this.heroId);
    const skin = getHeroSkin(hero, this.skinId);
    const px = Math.round(this.playerX);
    const py = Math.round(this.playerY);
    const equippedMount = this.save.data.selectedMountId
      ? MOUNTS.find((m) => m.id === this.save.data.selectedMountId)
      : null;

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 6, 6.4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (equippedMount) {
      const mAtlas = this.assets.getAtlas(equippedMount.atlasUrl);
      const mFrame = mAtlas
        ? pickAtlasAnimFrame(mAtlas, this.isMoving ? 'run' : 'idle', this.animTime)
        : null;
      if (mAtlas && mFrame) {
        const mScale = Math.min(0.66, Math.max(0.45, 22 / Math.max(24, mAtlas.cellWidth)));
        drawAtlasFrame(ctx, mAtlas, mFrame, px, py + 8, mScale, this.facingLeft);
      }
    }

    const skinAtlas = this.assets.getAtlas(skin.atlasUrl, false);
    const heroFrame = skinAtlas
      ? pickAtlasAnimFrame(skinAtlas, this.isMoving ? 'run' : 'idle', this.animTime)
      : null;
    if (skinAtlas && heroFrame) {
      const scale = Math.min(0.64, Math.max(0.45, 21 / Math.max(24, skinAtlas.cellWidth)));
      drawAtlasFrame(
        ctx,
        skinAtlas,
        heroFrame,
        px,
        py + 7 - (equippedMount ? 4 : 0),
        scale,
        this.facingLeft
      );
    } else {
      const frameSuffix = Math.floor(this.animTime * 2.4) % 2 === 1 ? '_f2' : '';
      const heroSp = this.assets.get(`${skin.spriteKey}${frameSuffix}`) ?? this.assets.get(skin.spriteKey);
      const bob = Math.round(Math.abs(Math.sin(this.walkAnim)) * 1.3);
      ctx.save();
      ctx.translate(px, py - bob);
      if (this.facingLeft) ctx.scale(-1, 1);
      if (heroSp) ctx.drawImage(heroSp, -8, -8, 16, 16);
      ctx.restore();
    }

    // Held weapon preview in Hub
    const heldWpn = this.bonusWeapon ?? getWeaponById(hero.startingWeaponId);
    ctx.save();
    ctx.translate(px, py + 1 - (equippedMount ? 4 : 0));
    if (this.facingLeft) ctx.scale(-1, 1);
    this.assets.drawHeldWeapon(ctx, heldWpn, 4);
    ctx.restore();

    // Draw [E] prompt on nearest interactable
    for (const it of this.interactables) {
      const close = distSq(this.playerX, this.playerY, it.x, it.y) <= 34 * 34;
      ctx.font = 'bold 5px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = close ? '#ffffff' : it.color;
      const text = close ? `[E] ${it.label}` : it.label;
      ctx.fillText(text, Math.round(it.x), Math.round(it.y) - 11);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
