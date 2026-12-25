import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import type { SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import {
  CHARACTERS,
  getCharacterById,
  getHeroSkin,
  getRarityColor,
  getWeaponById,
  type Character
} from '../data';
import { renderAnimatedDungeonBackdrop } from './menu';

export class SelectScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly assets: AssetManager;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onEnterHub: (heroId: string, skinId: string) => void;
  private readonly onBack: () => void;

  private selectedId = 'knight';
  private detailHeroId: string | null = null;
  private confirmUnlockHeroId: string | null = null;
  private toastMessage = '';
  private toastTimer = 0;

  private bgTime = 0;
  private animFrame = 0;
  private lastAnimTick = 0;

  constructor(
    uiRoot: HTMLElement,
    assets: AssetManager,
    save: SaveManager,
    audio: AudioManager,
    onEnterHub: (heroId: string, skinId: string) => void,
    onBack: () => void
  ) {
    this.uiRoot = uiRoot;
    this.assets = assets;
    this.save = save;
    this.audio = audio;
    this.onEnterHub = onEnterHub;
    this.onBack = onBack;
  }

  public enter(): void {
    const saved = this.save.data.selectedHeroId || 'knight';
    const found = CHARACTERS.find((c) => c.id === saved);
    this.selectedId =
      found && this.save.isHeroUnlocked(found.id, found.price) ? found.id : 'knight';
    this.detailHeroId = null;
    this.confirmUnlockHeroId = null;
    this.toastMessage = '';
    this.toastTimer = 0;
    this.audio.setBgm('menu');
    this.renderUi();
  }

  public exit(): void {
    this.uiRoot.innerHTML = '';
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2.4;
    const toastEl = this.uiRoot.querySelector<HTMLElement>('#select-toast');
    if (toastEl) {
      toastEl.textContent = msg;
      toastEl.classList.add('visible');
    }
  }

  private renderStars(count: number, max = 8): string {
    const stars = Math.max(1, Math.min(5, Math.round((count / max) * 5)));
    return '★'.repeat(stars) + '☆'.repeat(5 - stars);
  }

  private drawPortraitCanvases(): void {
    const suffix = this.animFrame === 1 ? '_f2' : '';
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.sk-portrait-canvas').forEach((cv) => {
      const heroId = cv.dataset.heroId ?? '';
      const isDefaultSkin = cv.dataset.isDefaultSkin !== 'false';
      const c2d = cv.getContext('2d');
      if (!c2d) return;
      c2d.imageSmoothingEnabled = false;
      c2d.clearRect(0, 0, cv.width, cv.height);

      const sheet = heroId ? this.assets.animBank.get(heroId) : undefined;
      if (sheet && isDefaultSkin) {
        sheet.play('idle');
        const scale = (cv.height * 0.86) / Math.max(1, sheet.atlas.frameHeight);
        sheet.draw(c2d, cv.width / 2, cv.height - 2, false, scale);
        return;
      }

      const baseKey = cv.dataset.sprite ?? '';
      const sprite = this.assets.get(`${baseKey}${suffix}`) ?? this.assets.get(baseKey);
      if (sprite) {
        c2d.drawImage(sprite, 0, 0, cv.width, cv.height);
      }
    });
  }

  private renderDetailModal(hero: Character): string {
    const bonusHp = this.save.getBonus('max_hp');
    const bonusArmor = this.save.getBonus('max_armor');
    const bonusEnergy = this.save.getBonus('max_energy');
    const selectedSkinId = this.save.getSelectedSkinId(hero.id);
    const activeSkin = getHeroSkin(hero, selectedSkinId);
    const startWpn = getWeaponById(hero.startingWeaponId);
    const rarityColor = getRarityColor(hero.rarity);

    const skinsHtml = hero.skins
      .map((skin) => {
        const owned = this.save.isSkinUnlocked(hero.id, skin.id, skin.price);
        const isCurrent = skin.id === selectedSkinId;
        return `
          <button
            class="sk-skin-chip ${isCurrent ? 'active' : ''} ${owned ? '' : 'locked'}"
            data-skin-id="${skin.id}"
            type="button"
            style="border-color:${isCurrent ? '#ffd166' : skin.accentColor}"
          >
            <canvas class="sk-portrait-canvas sk-skin-icon" data-hero-id="${hero.id}" data-is-default-skin="${skin.id === 'default'}" data-sprite="${skin.spriteKey}" width="32" height="32"></canvas>
            <div class="sk-skin-meta">
              <div class="sk-skin-name">${skin.name}</div>
              <div class="sk-skin-price">${
                isCurrent ? 'Đang dùng' : owned ? 'Đã mở' : `${skin.price} GEM`
              }</div>
            </div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="sk-modal-backdrop" id="sk-detail-backdrop">
        <div class="hud-panel sk-detail-modal" style="border-color:${rarityColor}">
          <div class="sk-detail-head">
            <canvas class="sk-portrait-canvas sk-detail-portrait" data-hero-id="${hero.id}" data-is-default-skin="${activeSkin.id === 'default'}" data-sprite="${activeSkin.spriteKey}" width="72" height="72"></canvas>
            <div class="sk-detail-title-col">
              <div class="sk-detail-name" style="color:${rarityColor}">${hero.name}</div>
              <div class="sk-detail-sub">${hero.title} · Vũ khí: ${startWpn.name}</div>
              <div class="sk-detail-desc">${hero.description}</div>
            </div>
            <button class="pixel-btn compact" id="btn-detail-close" type="button">✕</button>
          </div>

          <div class="sk-stats-grid">
            <div><span style="color:#ef476f">HP</span><strong>${hero.hp + bonusHp}</strong></div>
            <div><span style="color:#9aa5b8">KHIÊN</span><strong>${hero.armor + bonusArmor}</strong></div>
            <div><span style="color:#4cc9f0">NL</span><strong>${hero.energy + bonusEnergy}</strong></div>
            <div><span style="color:#ffd166">CRIT</span><strong>${hero.crit}%</strong></div>
            <div><span style="color:#80ed99">TỐC</span><strong>${hero.speed}</strong></div>
          </div>

          <div class="hero-skill-box">
            <strong style="color:${hero.skill.color}">[SPACE] ${hero.skill.name}</strong>
            <span> (Hồi ${hero.skill.cooldown}s · -${hero.skill.energyCost} NL)</span><br />
            <span>${hero.skill.description}</span>
          </div>

          <div class="sk-skins-section">
            <div class="sk-section-label">TRANG PHỤC (SKIN)</div>
            <div class="sk-skins-row">${skinsHtml}</div>
          </div>

          <div class="select-footer">
            <button class="pixel-btn" id="btn-detail-choose" type="button">CHỌN NHÂN VẬT</button>
            <button class="pixel-btn primary" id="btn-detail-play" type="button">CHƠI NGAY (VÀO SẢNH)</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderUnlockConfirmModal(hero: Character): string {
    const gems = this.save.data.gems;
    const canAfford = gems >= hero.price;
    return `
      <div class="sk-modal-backdrop" id="sk-confirm-backdrop">
        <div class="hud-panel sk-confirm-modal">
          <h3 style="color:#ffd166">MỞ KHÓA NHÂN VẬT</h3>
          <canvas class="sk-portrait-canvas sk-confirm-portrait" data-hero-id="${hero.id}" data-is-default-skin="true" data-sprite="${hero.spriteKey}" width="64" height="64"></canvas>
          <p>Mở khóa <strong>${hero.name}</strong> bằng <strong style="color:#c77dff">${hero.price} GEM</strong>?</p>
          <p style="font-size:12px;color:${canAfford ? '#80ed99' : '#ff6b6b'}">
            Gem hiện có: ${gems} GEM ${canAfford ? '' : '(Không đủ gem!)'}
          </p>
          <div class="select-footer">
            <button class="pixel-btn" id="btn-unlock-cancel" type="button">Hủy</button>
            <button class="pixel-btn primary" id="btn-unlock-confirm" type="button">Xác nhận mở khóa</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderUi(): void {
    const gems = this.save.data.gems;
    const unlockedCount = this.save.data.unlockedHeroes.length;

    const cardsHtml = CHARACTERS.map((hero) => {
      const unlocked = this.save.isHeroUnlocked(hero.id, hero.price);
      const isSelected = unlocked && hero.id === this.selectedId;
      const isNew = this.save.isHeroNew(hero.id);
      const rarityColor = getRarityColor(hero.rarity);
      const skin = getHeroSkin(hero, this.save.getSelectedSkinId(hero.id));

      return `
        <button
          class="sk-hero-card ${isSelected ? 'selected' : ''} ${unlocked ? 'owned' : 'locked'}"
          data-hero-card="${hero.id}"
          type="button"
          style="border-color:${isSelected ? '#ffd166' : rarityColor}"
        >
          ${isNew ? '<span class="sk-badge-new">NEW</span>' : ''}
          ${isSelected ? '<span class="sk-badge-selected">✓</span>' : ''}
          ${!unlocked ? '<span class="sk-badge-lock">🔒</span>' : ''}
          <canvas class="sk-portrait-canvas sk-card-portrait" data-hero-id="${hero.id}" data-is-default-skin="${skin.id === 'default'}" data-sprite="${skin.spriteKey}" width="52" height="52"></canvas>
          <div class="sk-card-name" style="color:${rarityColor}">${hero.name}</div>
          <div class="sk-card-stars">
            <span class="sk-star-hp" title="Máu">♥ ${this.renderStars(hero.hp, 8)}</span>
            <span class="sk-star-arm" title="Khiên">🛡 ${this.renderStars(hero.armor, 6)}</span>
          </div>
          <div class="sk-card-status ${unlocked ? 'unlocked' : 'locked'}">
            ${unlocked ? 'Đã mở khoá' : `💎 ${hero.price} GEM`}
          </div>
        </button>
      `;
    }).join('');

    const detailHero = this.detailHeroId ? getCharacterById(this.detailHeroId) : null;
    const confirmHero = this.confirmUnlockHeroId ? getCharacterById(this.confirmUnlockHeroId) : null;
    const activeHero = getCharacterById(this.selectedId);

    this.uiRoot.innerHTML = `
      <div class="screen-overlay sk-select-overlay">
        <div class="hud-panel sk-select-container">
          <div class="select-header">
            <div>
              <h2 style="margin:0;color:#ffd166">CHỌN NHÂN VẬT (${unlockedCount}/${CHARACTERS.length})</h2>
              <div style="font-size:11px;color:#b8b2cc">Đang chọn: <strong style="color:#80ed99">${activeHero.name}</strong></div>
            </div>
            <div class="sk-header-right">
              <span class="sk-gem-pill">💎 ${gems} GEM</span>
              <button class="pixel-btn compact" id="btn-hero-random" type="button">🎲 Ngẫu nhiên</button>
            </div>
          </div>

          <div class="sk-hero-grid">${cardsHtml}</div>

          <div class="select-footer sk-select-footer">
            <button class="pixel-btn" id="btn-select-back" type="button">Quay lại</button>
            <button class="pixel-btn primary" id="btn-select-enter-hub" type="button">VÀO SẢNH CHƠI ▶</button>
          </div>
        </div>
        <div class="sk-toast ${this.toastTimer > 0 ? 'visible' : ''}" id="select-toast">${this.toastMessage}</div>
        ${detailHero ? this.renderDetailModal(detailHero) : ''}
        ${confirmHero ? this.renderUnlockConfirmModal(confirmHero) : ''}
      </div>
    `;

    this.drawPortraitCanvases();

    // Card click: owned -> open detail modal; locked -> open confirm unlock modal
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-hero-card]').forEach((card) => {
      card.addEventListener('click', () => {
        this.audio.unlock();
        const id = card.dataset.heroCard;
        if (!id) return;
        const hero = getCharacterById(id);
        if (this.save.isHeroUnlocked(hero.id, hero.price)) {
          this.save.markHeroSeen(hero.id);
          this.detailHeroId = hero.id;
          this.confirmUnlockHeroId = null;
          this.audio.play('select_hero');
          this.renderUi();
        } else {
          this.confirmUnlockHeroId = hero.id;
          this.detailHeroId = null;
          this.audio.play('ui_click');
          this.renderUi();
        }
      });
    });

    // Random unlocked hero
    this.uiRoot.querySelector('#btn-hero-random')?.addEventListener('click', () => {
      this.audio.unlock();
      const pool = CHARACTERS.filter((c) => this.save.isHeroUnlocked(c.id, c.price));
      if (pool.length === 0) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.selectedId = pick.id;
      this.save.selectHero(pick.id);
      this.audio.play('select_hero');
      this.renderUi();
      this.showToast(`Đã chọn ngẫu nhiên: ${pick.name}!`);
    });

    // Detail Modal Events
    if (detailHero) {
      this.uiRoot.querySelector('#btn-detail-close')?.addEventListener('click', () => {
        this.detailHeroId = null;
        this.audio.play('ui_click');
        this.renderUi();
      });

      this.uiRoot.querySelector('#sk-detail-backdrop')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
          this.detailHeroId = null;
          this.audio.play('ui_click');
          this.renderUi();
        }
      });

      this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-skin-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const skinId = btn.dataset.skinId;
          if (!skinId) return;
          const skin = detailHero.skins.find((s) => s.id === skinId);
          if (!skin) return;
          if (this.save.isSkinUnlocked(detailHero.id, skin.id, skin.price)) {
            this.save.selectSkin(detailHero.id, skin.id);
            this.audio.play('select_hero');
            this.renderUi();
          } else if (this.save.unlockSkin(detailHero.id, skin.id, skin.price)) {
            this.audio.play('unlock');
            this.renderUi();
            this.showToast(`Đã mở skin ${skin.name}!`);
          } else {
            this.audio.play('ui_click');
            this.showToast('Không đủ gem để mở skin này!');
          }
        });
      });

      this.uiRoot.querySelector('#btn-detail-choose')?.addEventListener('click', () => {
        this.selectedId = detailHero.id;
        this.save.selectHero(detailHero.id);
        this.detailHeroId = null;
        this.audio.play('select_hero');
        this.renderUi();
        this.showToast(`Đã chọn ${detailHero.name}!`);
      });

      this.uiRoot.querySelector('#btn-detail-play')?.addEventListener('click', () => {
        this.selectedId = detailHero.id;
        this.save.selectHero(detailHero.id);
        this.audio.play('enter_dungeon');
        this.onEnterHub(detailHero.id, this.save.getSelectedSkinId(detailHero.id));
      });
    }

    // Unlock Confirmation Modal Events
    if (confirmHero) {
      this.uiRoot.querySelector('#btn-unlock-cancel')?.addEventListener('click', () => {
        this.confirmUnlockHeroId = null;
        this.audio.play('ui_click');
        this.renderUi();
      });

      this.uiRoot.querySelector('#btn-unlock-confirm')?.addEventListener('click', () => {
        if (this.save.data.gems < confirmHero.price) {
          this.audio.play('ui_click');
          this.confirmUnlockHeroId = null;
          this.renderUi();
          this.showToast('Không đủ gem!');
          return;
        }
        if (this.save.unlockHero(confirmHero.id, confirmHero.price)) {
          this.selectedId = confirmHero.id;
          this.confirmUnlockHeroId = null;
          this.audio.play('unlock');
          this.renderUi();
          this.showToast(`Đã mở khóa ${confirmHero.name}!`);
        }
      });
    }

    // Footer buttons
    this.uiRoot.querySelector('#btn-select-back')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onBack();
    });

    this.uiRoot.querySelector('#btn-select-enter-hub')?.addEventListener('click', () => {
      this.audio.unlock();
      this.save.selectHero(this.selectedId);
      this.audio.play('enter_dungeon');
      this.onEnterHub(this.selectedId, this.save.getSelectedSkinId(this.selectedId));
    });
  }

  public update(dt: number): void {
    this.bgTime += dt;
    for (let i = 0; i < CHARACTERS.length; i++) {
      const sheet = this.assets.animBank.get(CHARACTERS[i].id);
      if (sheet) {
        sheet.play('idle');
        sheet.update(dt);
      }
    }
    if (this.bgTime - this.lastAnimTick >= 0.065) {
      this.lastAnimTick = this.bgTime;
      this.animFrame = Math.floor(this.bgTime * 2.4) % 2;
      this.drawPortraitCanvases();
    }
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) {
        this.uiRoot.querySelector('#select-toast')?.classList.remove('visible');
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    renderAnimatedDungeonBackdrop(ctx, viewWidth, viewHeight, this.bgTime);
  }
}
