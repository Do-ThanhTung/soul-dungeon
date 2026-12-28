import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import { tr } from '../core/i18n';
import { generateRandomSeed, hashSeedString } from '../core/random';
import type { SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import {
  CHARACTERS,
  GAME_MODES,
  MECHS,
  MODIFIERS,
  MOUNTS,
  getCharacterById,
  getDailyChallengeSetup,
  getHeroSkill,
  getHeroSkin,
  getModeById,
  getModifierById,
  getPetById,
  getPetSkin,
  getTodayDateKey,
  type GameMode,
  type GameModeId,
  type Weapon
} from '../data';
import type { RunConfig } from './hub';
import { renderAnimatedDungeonBackdrop } from './menu';

export class ModeSelectScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly assets: AssetManager;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onStartRun: (config: RunConfig) => void;
  private readonly onBackToHub: () => void;
  private readonly onBackToMenu: () => void;

  private selectedModeId: GameModeId = 'classic';
  private selectedBadassModifier: string = MODIFIERS[0].id;
  private seedText = String(generateRandomSeed());
  private bonusWeapon?: Weapon;
  private bonusPotions = 0;
  private bgTime = 0;
  private lastTick = 0;

  constructor(
    uiRoot: HTMLElement,
    assets: AssetManager,
    save: SaveManager,
    audio: AudioManager,
    onStartRun: (config: RunConfig) => void,
    onBackToHub: () => void,
    onBackToMenu: () => void
  ) {
    this.uiRoot = uiRoot;
    this.assets = assets;
    this.save = save;
    this.audio = audio;
    this.onStartRun = onStartRun;
    this.onBackToHub = onBackToHub;
    this.onBackToMenu = onBackToMenu;
  }

  public setHubLoadoutBonus(bonusWeapon?: Weapon, bonusPotions = 0): void {
    this.bonusWeapon = bonusWeapon;
    this.bonusPotions = bonusPotions;
  }

  public enter(): void {
    this.seedText = String(generateRandomSeed());
    this.audio.setBgm('menu');
    this.renderUi();
  }

  public exit(): void {
    this.uiRoot.innerHTML = '';
  }

  private isModeUnlocked(mode: GameMode): boolean {
    if (mode.id === 'badass' || mode.id === 'origin') {
      return (
        this.save.data.bestFloor >= 3 ||
        this.save.data.victories >= 1 ||
        this.save.data.totalRuns >= 1
      );
    }
    return true;
  }

  private drawLoadoutPreviews(): void {
    const hero = getCharacterById(this.save.data.selectedHeroId);
    const skin = getHeroSkin(hero, this.save.getSelectedSkinId(hero.id));
    const pet = getPetById(this.save.data.selectedPetId);
    const petSkin = getPetSkin(pet, this.save.getSelectedPetSkinId(pet.id));
    const mount = this.save.data.selectedMountId
      ? MOUNTS.find((m) => m.id === this.save.data.selectedMountId)
      : null;

    const heroCv = this.uiRoot.querySelector<HTMLCanvasElement>('#mode-hero-cv');
    if (heroCv) {
      this.assets.drawAtlasPortraitOnCanvas(heroCv, skin.atlasUrl, skin.spriteKey, this.bgTime, 'idle');
    }
    const petCv = this.uiRoot.querySelector<HTMLCanvasElement>('#mode-pet-cv');
    if (petCv) {
      this.assets.drawAtlasPortraitOnCanvas(petCv, petSkin.atlasUrl, petSkin.spriteKey, this.bgTime, 'idle');
    }
    const mountCv = this.uiRoot.querySelector<HTMLCanvasElement>('#mode-mount-cv');
    if (mountCv && mount) {
      this.assets.drawAtlasPortraitOnCanvas(mountCv, mount.atlasUrl, mount.spriteKey, this.bgTime, 'idle');
    }
  }

  private launchSelectedMode(): void {
    const mode = getModeById(this.selectedModeId);
    if (mode.isPlaceholder || !this.isModeUnlocked(mode)) return;

    const heroIds = CHARACTERS.map((c) => c.id);
    let heroId = this.save.data.selectedHeroId || 'c00';
    let skinId = this.save.getSelectedSkinId(heroId);
    let seed = this.seedText.trim() ? hashSeedString(this.seedText.trim()) : generateRandomSeed();
    let modifiers: string[] = [];

    if (mode.id === 'daily') {
      const daily = getDailyChallengeSetup(heroIds);
      heroId = daily.heroId;
      skinId = this.save.getSelectedSkinId(heroId);
      seed = daily.seed;
      modifiers = daily.modifiers;
    } else if (mode.id === 'badass') {
      modifiers = [this.selectedBadassModifier];
    } else {
      modifiers = [...mode.modifiers];
    }

    this.audio.play('enter_dungeon');
    this.onStartRun({
      heroId,
      skinId,
      skillIndex: this.save.getSelectedSkillIndex(heroId),
      petId: this.save.data.selectedPetId,
      petSkinId: this.save.getSelectedPetSkinId(this.save.data.selectedPetId),
      mechId: this.save.data.selectedMechId,
      mountId: this.save.data.selectedMountId,
      modeId: mode.id,
      seed,
      modifiers,
      bonusStartWeapon: this.bonusWeapon,
      bonusPotions: this.bonusPotions
    });
  }

  private renderUi(): void {
    const s = this.save.data;
    const hero = getCharacterById(s.selectedHeroId);
    const skin = getHeroSkin(hero, this.save.getSelectedSkinId(hero.id));
    const skill = getHeroSkill(hero, this.save.getSelectedSkillIndex(hero.id));
    const pet = getPetById(s.selectedPetId);
    const mount = s.selectedMountId ? MOUNTS.find((m) => m.id === s.selectedMountId) : null;
    const mech = s.selectedMechId ? MECHS.find((m) => m.id === s.selectedMechId) : null;

    const daily = getDailyChallengeSetup(CHARACTERS.map((c) => c.id));
    const dailyPlayedToday = s.dailyChallengeDate === getTodayDateKey();
    const dailyHero = getCharacterById(daily.heroId);

    const cardsHtml = GAME_MODES.map((m) => {
      const unlocked = this.isModeUnlocked(m);
      const rec = s.modeRecords[m.id];
      const active = this.selectedModeId === m.id;
      return `
        <button
          class="hub-mode-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}"
          data-mode-id="${m.id}"
          type="button"
          style="border-color:${active ? '#ffd166' : m.color}"
        >
          <div class="hub-mode-head">
            <strong style="color:${m.color}">${m.name}</strong>
            <span class="hub-mode-reward">
              ${m.isPlaceholder ? 'CO-OP' : `x${m.rewardMul.toFixed(1)} GEM`}
            </span>
          </div>
          <div class="hub-mode-rules">${m.rules}</div>
          <div class="hub-mode-meta">
            ${
              m.isPlaceholder
                ? tr('📡 Phòng LAN / Online — Đang chờ kết nối đồng đội', '📡 LAN / Online Lobby — Co-op Placeholder')
                : !unlocked
                  ? `🔒 ${m.unlockBy}`
                  : rec
                    ? `${tr('Kỷ lục: Tầng', 'Best: Floor')} ${rec.bestFloor} · ${rec.bestScore.toLocaleString('vi-VN')} (${rec.clears} 🏆)`
                    : m.id === 'daily'
                      ? `${tr('Hôm nay', 'Today')}: ${dailyHero.name} · Seed #${daily.seed}${dailyPlayedToday ? ' ✓' : ''}`
                      : tr('Sẵn sàng xuất chiến', 'Ready to enter')
            }
          </div>
        </button>
      `;
    }).join('');

    const selMode = getModeById(this.selectedModeId);
    const canStart = this.isModeUnlocked(selMode) && !selMode.isPlaceholder;

    const extraSubPanel =
      this.selectedModeId === 'badass'
        ? `
        <div class="hub-sub-box">
          <div class="sk-section-label">${tr('CHỌN 1 BIẾN THỂ (MODIFIER) CHO BADASS:', 'PICK 1 CHALLENGE MODIFIER FOR BADASS:')}</div>
          <div class="hub-mod-grid">
            ${MODIFIERS.map(
              (mod) => `
              <button class="pixel-btn compact ${this.selectedBadassModifier === mod.id ? 'primary' : ''}" data-pick-mod="${mod.id}" type="button">
                ${mod.name}
              </button>
            `
            ).join('')}
          </div>
          <div style="font-size:11px;color:#b8b2cc;margin-top:4px">${getModifierById(this.selectedBadassModifier)?.description ?? ''}</div>
        </div>
      `
        : this.selectedModeId === 'multiplayer'
          ? `
        <div class="hub-sub-box">
          <div class="sk-section-label">🌐 MULTIPLAYER CO-OP LOBBY (PLACEHOLDER)</div>
          <div style="font-size:12px;color:#d8d2e8">
            ${tr(
              'Mã phòng thử nghiệm: #SK-8900 · Hỗ trợ 4 Nhẫn Liên Kết (Ring Blue / Yellow / Red / Green trong Weapon Codex). Hãy chọn chế độ đơn bên trên để vào trận ngay!',
              'Preview Room Code: #SK-8900 · Features the 4 Co-op Rings in Weapon Codex. Pick any single-player mode above to start immediately!'
            )}
          </div>
        </div>
      `
          : '';

    this.uiRoot.innerHTML = `
      <div class="screen-overlay sk-select-overlay">
        <div class="hud-panel sk-select-container">
          <div class="select-header">
            <div>
              <h2 style="margin:0;color:#c77dff">${tr('CHỌN CHẾ ĐỘ CHƠI', 'SELECT GAME MODE')} (${GAME_MODES.length})</h2>
              <div style="font-size:11px;color:#b8b2cc">${tr('Màn hình chọn chế độ độc lập — mở đúng theo mô tả từng chế độ', 'Dedicated Game Mode Screen — select mode, modifiers & seed')}</div>
            </div>
            <span class="sk-gem-pill">💎 ${s.gems} GEM</span>
          </div>

          <div class="mode-loadout-strip">
            <div class="mode-loadout-item">
              <canvas id="mode-hero-cv" class="sk-portrait-canvas" width="44" height="44"></canvas>
              <div>
                <strong style="color:#ffd166">${hero.name}</strong>
                <div class="upgrade-desc">${skin.name} · ${skill.name}</div>
              </div>
            </div>
            <div class="mode-loadout-item">
              <canvas id="mode-pet-cv" class="sk-portrait-canvas" width="40" height="40"></canvas>
              <div>
                <strong style="color:#80ed99">🐾 ${pet.name}</strong>
                <div class="upgrade-desc">HP ${pet.hp} · ATK ${pet.damage}</div>
              </div>
            </div>
            ${
              mount
                ? `<div class="mode-loadout-item">
                     <canvas id="mode-mount-cv" class="sk-portrait-canvas" width="40" height="40"></canvas>
                     <div>
                       <strong style="color:#4cc9f0">🐎 ${mount.name}</strong>
                       <div class="upgrade-desc">HP ${mount.hp} · +${Math.round(mount.speedBonus * 100)}% SPD</div>
                     </div>
                   </div>`
                : mech
                  ? `<div class="mode-loadout-item">
                       <div>
                         <strong style="color:#ff9f1c">🤖 ${mech.name}</strong>
                         <div class="upgrade-desc">HP ${mech.hp} · DMG ${mech.weaponDamage}</div>
                       </div>
                     </div>`
                  : ''
            }
          </div>

          <div class="hub-mode-grid mode-screen-grid">${cardsHtml}</div>
          ${extraSubPanel}

          <div class="seed-row">
            <label for="mode-seed-input">SEED:</label>
            <input id="mode-seed-input" class="seed-input" type="text" value="${this.seedText}" maxlength="16" />
            <button class="pixel-btn compact" id="btn-mode-seed-roll" type="button">${tr('Đổi Seed', 'Reroll Seed')}</button>
          </div>

          <div class="select-footer">
            <div style="display:flex;gap:8px">
              <button class="pixel-btn" id="btn-mode-back-menu" type="button">Menu</button>
              <button class="pixel-btn" id="btn-mode-back-hub" type="button">${tr('Về Sảnh (Pet/Mount)', 'Hub (Pet/Mount)')}</button>
            </div>
            <button class="pixel-btn primary" id="btn-mode-start" type="button" ${canStart ? '' : 'disabled'}>
              ${
                selMode.isPlaceholder
                  ? tr('SẮP RA MẮT (CO-OP)', 'COMING SOON (CO-OP)')
                  : `${tr('VÀO', 'START')} ${selMode.name.toUpperCase()} ▶`
              }
            </button>
          </div>
        </div>
      </div>
    `;

    this.drawLoadoutPreviews();

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-mode-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedModeId = btn.dataset.modeId as GameModeId;
        this.audio.play('ui_click');
        this.renderUi();
      });
    });

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-pick-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedBadassModifier = btn.dataset.pickMod ?? MODIFIERS[0].id;
        this.audio.play('ui_click');
        this.renderUi();
      });
    });

    const seedInput = this.uiRoot.querySelector<HTMLInputElement>('#mode-seed-input');
    seedInput?.addEventListener('input', () => {
      this.seedText = seedInput.value;
    });

    this.uiRoot.querySelector('#btn-mode-seed-roll')?.addEventListener('click', () => {
      this.seedText = String(generateRandomSeed());
      if (seedInput) seedInput.value = this.seedText;
      this.audio.play('ui_click');
    });

    this.uiRoot.querySelector('#btn-mode-back-menu')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onBackToMenu();
    });

    this.uiRoot.querySelector('#btn-mode-back-hub')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onBackToHub();
    });

    this.uiRoot.querySelector('#btn-mode-start')?.addEventListener('click', () => {
      this.launchSelectedMode();
    });
  }

  public update(dt: number): void {
    this.bgTime += dt;
    if (this.bgTime - this.lastTick >= 0.09) {
      this.lastTick = this.bgTime;
      this.drawLoadoutPreviews();
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    renderAnimatedDungeonBackdrop(ctx, viewWidth, viewHeight, this.bgTime);
  }
}
