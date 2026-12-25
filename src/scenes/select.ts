import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import type { SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import { CHARACTERS, getWeaponById } from '../data';
import { renderAnimatedDungeonBackdrop } from './menu';

export class SelectScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly assets: AssetManager;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onStartRun: (heroId: string) => void;
  private readonly onBack: () => void;

  private selectedId = 'knight';
  private bgTime = 0;

  constructor(
    uiRoot: HTMLElement,
    assets: AssetManager,
    save: SaveManager,
    audio: AudioManager,
    onStartRun: (heroId: string) => void,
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
    this.selectedId = this.save.data.selectedHeroId || 'knight';
    this.renderUi();
  }

  public exit(): void {
    this.uiRoot.innerHTML = '';
  }

  private renderUi(): void {
    const bonusHp = this.save.getBonus('max_hp');
    const bonusArmor = this.save.getBonus('max_armor');
    const bonusEnergy = this.save.getBonus('max_energy');

    const cardsHtml = CHARACTERS.map((hero) => {
      const isSelected = hero.id === this.selectedId;
      const startWpn = getWeaponById(hero.startingWeaponId);
      return `
        <button
          class="hero-card ${isSelected ? 'selected' : ''}"
          data-hero-id="${hero.id}"
          type="button"
        >
          <div class="hero-card-top">
            <canvas class="hero-preview-canvas" data-sprite="${hero.spriteKey}" width="48" height="48"></canvas>
            <div class="hero-card-head">
              <div class="hero-name">${hero.name}</div>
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
        </button>
      `;
    }).join('');

    this.uiRoot.innerHTML = `
      <div class="screen-overlay">
        <div class="hud-panel select-container">
          <div class="select-header">
            <h2>CHỌN NHÂN VẬT</h2>
            <span style="color:#c77dff;font-size:12px;">GEM: ${this.save.data.gems}</span>
          </div>
          <div class="hero-grid">${cardsHtml}</div>
          <div class="select-footer">
            <button class="pixel-btn" id="btn-select-back" type="button">Quay lại</button>
            <button class="pixel-btn primary" id="btn-select-start" type="button">VÀO HẦM NGỤC</button>
          </div>
        </div>
      </div>
    `;

    // Paint crisp 3x integer-scaled hero pixel sprites into each preview canvas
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

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-hero-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.heroId;
        if (!id) return;
        this.selectedId = id;
        this.save.data.selectedHeroId = id;
        this.save.save();
        this.audio.play('ui_click');
        this.renderUi();
      });
    });

    this.uiRoot.querySelector('#btn-select-back')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onBack();
    });

    this.uiRoot.querySelector('#btn-select-start')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('skill');
      this.onStartRun(this.selectedId);
    });
  }

  public update(dt: number): void {
    this.bgTime += dt;
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    renderAnimatedDungeonBackdrop(ctx, viewWidth, viewHeight, this.bgTime);
  }
}
