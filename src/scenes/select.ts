import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import { generateRandomSeed, hashSeedString } from '../core/random';
import type { SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import { CHARACTERS, getWeaponById } from '../data';
import { renderAnimatedDungeonBackdrop } from './menu';

export class SelectScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly assets: AssetManager;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onStartRun: (heroId: string, seed: number) => void;
  private readonly onBack: () => void;

  private selectedId = 'knight';
  private seedText = String(generateRandomSeed());
  private bgTime = 0;

  constructor(
    uiRoot: HTMLElement,
    assets: AssetManager,
    save: SaveManager,
    audio: AudioManager,
    onStartRun: (heroId: string, seed: number) => void,
    onBack: () => void
  ) {
    this.uiRoot = uiRoot;
    this.assets = assets;
    this.save = save;
    this.audio = audio;
    this.onStartRun = onStartRun;
    this.onBack = onBack;
  }

  public enter(): void {
    const saved = this.save.data.selectedHeroId || 'knight';
    const found = CHARACTERS.find((c) => c.id === saved);
    this.selectedId =
      found && this.save.isHeroUnlocked(found.id, found.unlockCost) ? found.id : 'knight';
    this.seedText = String(generateRandomSeed());
    this.renderUi();
  }

  public exit(): void {
    this.uiRoot.innerHTML = '';
  }

  private renderUi(): void {
    const bonusHp = this.save.getBonus('max_hp');
    const bonusArmor = this.save.getBonus('max_armor');
    const bonusEnergy = this.save.getBonus('max_energy');
    const gems = this.save.data.gems;

    const cardsHtml = CHARACTERS.map((hero) => {
      const unlocked = this.save.isHeroUnlocked(hero.id, hero.unlockCost);
      const isSelected = unlocked && hero.id === this.selectedId;
      const canAfford = !unlocked && gems >= hero.unlockCost;
      const startWpn = getWeaponById(hero.startingWeaponId);

      return `
        <div
          class="hero-card ${isSelected ? 'selected' : ''} ${unlocked ? '' : 'locked'}"
          data-hero-card="${hero.id}"
          role="button"
          tabindex="0"
        >
          <div class="hero-card-top">
            <canvas class="hero-preview-canvas" data-sprite="${hero.spriteKey}" width="48" height="48"></canvas>
            <div class="hero-card-head">
              <div class="hero-name">
                ${hero.name}
                ${unlocked ? '' : '<span class="hero-lock-tag">KHÓA</span>'}
              </div>
              <div class="hero-title">${hero.title}</div>
              <div class="hero-wpn">Khởi đầu: ${startWpn.name}</div>
            </div>
          </div>
          <div class="hero-stats-line">
            <span style="color:#ef476f">HP ${hero.maxHp + bonusHp}</span> ·
            <span style="color:#9aa5b8">ARM ${hero.maxArmor + bonusArmor}</span> ·
            <span style="color:#4cc9f0">ENG ${hero.maxEnergy + bonusEnergy}</span> ·
            <span style="color:#80ed99">SPD ${hero.speed}</span>
          </div>
          <div class="hero-skill-box">
            <strong>[SPACE] ${hero.skill.name}</strong> (${hero.skill.cooldown}s | -${hero.skill.energyCost} ENG)<br />
            <span>${hero.skill.description}</span>
          </div>
          ${
            unlocked
              ? `<div class="hero-unlock-state">${isSelected ? '✓ ĐANG CHỌN' : 'Bấm để chọn'}</div>`
              : `<button class="pixel-btn upgrade-buy-btn ${canAfford ? 'primary' : 'disabled'}" data-unlock-hero="${hero.id}" type="button" ${canAfford ? '' : 'disabled'}>MỞ KHÓA (${hero.unlockCost} GEM)</button>`
          }
        </div>
      `;
    }).join('');

    this.uiRoot.innerHTML = `
      <div class="screen-overlay">
        <div class="hud-panel select-container">
          <div class="select-header">
            <h2>CHỌN NHÂN VẬT</h2>
            <span style="color:#c77dff;font-size:13px;font-weight:bold;">GEM: ${gems}</span>
          </div>
          <div class="hero-grid">${cardsHtml}</div>
          <div class="seed-row">
            <label for="dungeon-seed-input">SEED HẦM NGỤC:</label>
            <input id="dungeon-seed-input" class="seed-input" type="text" value="${this.seedText}" maxlength="16" />
            <button class="pixel-btn seed-roll-btn" id="btn-seed-roll" type="button">Đổi Seed</button>
          </div>
          <div class="select-footer">
            <button class="pixel-btn" id="btn-select-back" type="button">Quay lại</button>
            <button class="pixel-btn primary" id="btn-select-start" type="button">VÀO HẦM NGỤC</button>
          </div>
        </div>
      </div>
    `;

    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.hero-preview-canvas').forEach((cv) => {
      const spriteKey = cv.dataset.sprite ?? '';
      const sprite = this.assets.get(spriteKey);
      const c2d = cv.getContext('2d');
      if (c2d && sprite) {
        c2d.imageSmoothingEnabled = false;
        c2d.clearRect(0, 0, cv.width, cv.height);
        c2d.drawImage(sprite, 0, 0, 48, 48);
      }
    });

    this.uiRoot.querySelectorAll<HTMLElement>('[data-hero-card]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.heroCard;
        if (!id) return;
        const hero = CHARACTERS.find((c) => c.id === id);
        if (!hero || !this.save.isHeroUnlocked(hero.id, hero.unlockCost)) return;
        this.selectedId = id;
        this.save.data.selectedHeroId = id;
        this.save.save();
        this.audio.play('ui_click');
        this.renderUi();
      });
    });

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-unlock-hero]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.unlockHero;
        if (!id) return;
        const hero = CHARACTERS.find((c) => c.id === id);
        if (!hero) return;
        this.audio.unlock();
        if (this.save.unlockHero(hero.id, hero.unlockCost)) {
          this.selectedId = hero.id;
          this.audio.play('buy');
          this.renderUi();
        }
      });
    });

    const seedInput = this.uiRoot.querySelector('#dungeon-seed-input') as HTMLInputElement | null;
    seedInput?.addEventListener('input', () => {
      this.seedText = seedInput.value;
    });

    this.uiRoot.querySelector('#btn-seed-roll')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.seedText = String(generateRandomSeed());
      if (seedInput) seedInput.value = this.seedText;
    });

    this.uiRoot.querySelector('#btn-select-back')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onBack();
    });

    this.uiRoot.querySelector('#btn-select-start')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('skill');
      const raw = (seedInput?.value ?? this.seedText).trim();
      const seed = raw ? hashSeedString(raw) : generateRandomSeed();
      this.onStartRun(this.selectedId, seed);
    });
  }

  public update(dt: number): void {
    this.bgTime += dt;
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    renderAnimatedDungeonBackdrop(ctx, viewWidth, viewHeight, this.bgTime);
  }
}
