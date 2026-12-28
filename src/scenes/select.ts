import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import { getLang, loc, tr } from '../core/i18n';
import type { SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import {
  CHARACTERS,
  TOTAL_CHARACTER_COUNT,
  TOTAL_SKIN_COUNT,
  TOTAL_WEAPON_COUNT,
  getCharacterById,
  getHeroSkill,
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

  private selectedId = 'c00';
  private detailHeroId: string | null = null;
  private previewSkinId = 'skin_0';
  private previewSkillIdx = 0;
  private toastMessage = '';
  private toastTimer = 0;

  private bgTime = 0;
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
    const hero = getCharacterById(this.save.data.selectedHeroId || 'c00');
    this.selectedId = this.save.isHeroUnlocked(hero.id, hero.price) ? hero.id : 'c00';
    this.detailHeroId = null;
    this.previewSkinId = this.save.getSelectedSkinId(this.selectedId);
    this.previewSkillIdx = this.save.getSelectedSkillIndex(this.selectedId);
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
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.sk-portrait-canvas').forEach((cv) => {
      const atlasUrl = cv.dataset.atlas ?? '';
      const fallback = cv.dataset.sprite ?? 'char_knight';
      const state = cv.dataset.animState === 'run' ? 'run' : 'idle';
      this.assets.drawAtlasPortraitOnCanvas(cv, atlasUrl, fallback, this.bgTime, state);
    });
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.sk-wpn-mini-canvas').forEach((cv) => {
      const wid = cv.dataset.weaponId ?? '';
      if (wid) {
        this.assets.drawWeaponOnCanvas(cv, getWeaponById(wid));
      }
    });
  }

  private renderDetailModal(hero: Character): string {
    const lang = getLang();
    const unlocked = this.save.isHeroUnlocked(hero.id, hero.price);
    const bonusHp = this.save.getBonus('max_hp');
    const bonusArmor = this.save.getBonus('max_armor');
    const bonusEnergy = this.save.getBonus('max_energy');

    const previewSkin = getHeroSkin(hero, this.previewSkinId);
    const activeSkill = getHeroSkill(hero, this.previewSkillIdx);
    const startWpn = getWeaponById(hero.startingWeaponId);
    const rarityColor = getRarityColor(hero.rarity);

    const savedSkinId = this.save.getSelectedSkinId(hero.id);
    const savedSkillIdx = this.save.getSelectedSkillIndex(hero.id);
    const isExactSelected =
      unlocked &&
      this.selectedId === hero.id &&
      savedSkinId === previewSkin.id &&
      savedSkillIdx === activeSkill.skillIndex;

    // All skills of this character from characters.json
    const skillsHtml = hero.skills
      .map((sk) => {
        const isCurSkill = sk.skillIndex === activeSkill.skillIndex;
        const skName = loc(sk.nameI18n, lang, sk.id);
        const skInfo = loc(sk.infoI18n, lang, '');
        return `
          <button
            class="sk-skill-card ${isCurSkill ? 'active' : ''}"
            data-skill-idx="${sk.skillIndex}"
            type="button"
          >
            <div class="sk-skill-card-top">
              <strong style="color:${isCurSkill ? '#ffd166' : sk.color}">
                [${tr('Kỹ năng', 'Skill')} ${sk.skillIndex + 1}] ${skName}
              </strong>
              <span class="sk-skill-cd-tag">${sk.cooldown}s · -${sk.energyCost} ${tr('NL', 'ENG')}</span>
            </div>
            <div class="sk-skill-card-desc">${skInfo}</div>
          </button>
        `;
      })
      .join('');

    // Horizontal scrollable row of all skins (1..39 skins)
    const skinsHtml = hero.skins
      .map((skin) => {
        const isPreview = skin.id === previewSkin.id;
        const isEquipped = unlocked && this.selectedId === hero.id && skin.id === savedSkinId;
        const skName = loc(skin.nameI18n, lang, skin.id);
        return `
          <button
            class="sk-skin-hcard ${isPreview ? 'active' : ''}"
            data-skin-id="${skin.id}"
            type="button"
            style="border-color:${isPreview ? '#ffd166' : skin.accentColor}"
          >
            <canvas
              class="sk-portrait-canvas sk-skin-icon"
              data-atlas="${skin.atlasUrl}"
              data-sprite="${skin.spriteKey}"
              width="48"
              height="48"
            ></canvas>
            <div class="sk-skin-hname" title="${skName}">${skName}</div>
            <div class="sk-skin-hsub">
              ${isEquipped ? tr('✓ Đã chọn', '✓ Selected') : `#${skin.index + 1}`}
            </div>
          </button>
        `;
      })
      .join('');

    const chooseBtnHtml = unlocked
      ? `<button class="pixel-btn ${isExactSelected ? '' : 'primary'}" id="btn-detail-choose" type="button">
           ${isExactSelected ? tr('Đã chọn', 'Selected') : tr('^ Chọn', '^ Select')}
         </button>`
      : `<button class="pixel-btn primary" id="btn-detail-unlock" type="button">
           🔓 ${tr(`Mở khóa (${hero.price} GEM)`, `Unlock (${hero.price} GEM)`)}
         </button>`;

    return `
      <div class="sk-modal-backdrop" id="sk-detail-backdrop">
        <div class="hud-panel sk-detail-modal" style="border-color:${rarityColor}">
          <div class="sk-detail-head">
            <div class="sk-preview-stage">
              <canvas
                class="sk-portrait-canvas sk-detail-portrait"
                data-atlas="${previewSkin.atlasUrl}"
                data-sprite="${previewSkin.spriteKey}"
                width="84"
                height="84"
              ></canvas>
              <div class="sk-preview-skin-badge">${loc(previewSkin.nameI18n, lang)}</div>
            </div>
            <div class="sk-detail-title-col">
              <div class="sk-detail-name" style="color:${rarityColor}">
                ${loc(hero.nameI18n, lang)}
                <span class="codex-sub-name">(${lang === 'vi' ? hero.nameI18n.en : hero.nameI18n.vi})</span>
                ${!unlocked ? '<span class="hero-lock-tag">🔒</span>' : ''}
              </div>
              <div class="sk-detail-sub">
                ID: ${hero.id} (${hero.dir}) · ${hero.skins.length} Skins · ${hero.skills.length} Skills
              </div>
              <div class="sk-start-wpn-row">
                <canvas class="sk-wpn-mini-canvas" data-weapon-id="${startWpn.id}" width="26" height="26"></canvas>
                <span>${tr('Vũ khí khởi đầu', 'Starter Weapon')}: <strong style="color:#80ed99">${startWpn.name}</strong></span>
              </div>
            </div>
            <button class="pixel-btn compact" id="btn-detail-close" type="button">✕</button>
          </div>

          <div class="sk-stats-grid">
            <div><span style="color:#ef476f">HP</span><strong>${hero.hp + bonusHp}</strong></div>
            <div><span style="color:#9aa5b8">${tr('KHIÊN', 'ARMOR')}</span><strong>${hero.armor + bonusArmor}</strong></div>
            <div><span style="color:#4cc9f0">${tr('NL', 'ENERGY')}</span><strong>${hero.energy + bonusEnergy}</strong></div>
            <div><span style="color:#ffd166">CRIT</span><strong>${hero.crit}%</strong></div>
            <div><span style="color:#80ed99">${tr('TỐC', 'SPD')}</span><strong>${hero.speed}</strong></div>
          </div>

          <div class="sk-skills-section">
            <div class="sk-section-label">${tr('KỸ NĂNG GỐC (CHỌN KỸ NĂNG MANG VÀO TRẬN)', 'ORIGINAL SKILLS (SELECT SKILL FOR BATTLE)')}</div>
            <div class="sk-skills-list">${skillsHtml}</div>
          </div>

          <div class="sk-skins-section">
            <div class="sk-section-label">
              ${tr(`DANH SÁCH SKIN (${hero.skins.length} SKIN — BẤM ĐỂ XEM PREVIEW, KÉO NGANG)`, `SKINS (${hero.skins.length} SKINS — CLICK TO PREVIEW, SCROLL HORIZONTALLY)`)}
            </div>
            <div class="sk-skins-hstrip" id="sk-skins-hstrip">${skinsHtml}</div>
          </div>

          <div class="select-footer">
            ${chooseBtnHtml}
            <button class="pixel-btn primary" id="btn-detail-play" type="button" ${unlocked ? '' : 'disabled'}>
              ${tr('VÀO SẢNH CHƠI ▶', 'ENTER HUB ▶')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private renderUi(): void {
    const lang = getLang();
    const gems = this.save.data.gems;
    const unlockedCount = this.save.data.unlockedHeroes.length;

    // 42-character scrollable grid: each cell shows skin 0 sprite + name (vi/en) + lock icon if locked!
    const cardsHtml = CHARACTERS.map((hero) => {
      const unlocked = this.save.isHeroUnlocked(hero.id, hero.price);
      const isSelected = unlocked && hero.id === this.selectedId;
      const isNew = this.save.isHeroNew(hero.id);
      const rarityColor = getRarityColor(hero.rarity);
      const skin0 = hero.skins[0];
      const equippedSkin = getHeroSkin(hero, this.save.getSelectedSkinId(hero.id));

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
          <canvas
            class="sk-portrait-canvas sk-card-portrait"
            data-atlas="${skin0.atlasUrl}"
            data-sprite="${hero.spriteKey}"
            width="54"
            height="54"
          ></canvas>
          <div class="sk-card-name" style="color:${rarityColor}">${loc(hero.nameI18n, lang)}</div>
          <div class="sk-card-stars">
            <span class="sk-star-hp" title="HP">♥ ${this.renderStars(hero.hp, 10)}</span>
            <span class="sk-star-arm" title="Armor">🛡 ${this.renderStars(hero.armor, 9)}</span>
          </div>
          <div class="sk-card-status ${unlocked ? 'unlocked' : 'locked'}">
            ${
              unlocked
                ? `${hero.skins.length} Skins · ${equippedSkin.index > 0 ? `#${equippedSkin.index + 1}` : tr('Đã mở', 'Owned')}`
                : `🔒 ${hero.price} GEM`
            }
          </div>
        </button>
      `;
    }).join('');

    const detailHero = this.detailHeroId ? getCharacterById(this.detailHeroId) : null;
    const activeHero = getCharacterById(this.selectedId);
    const activeSkin = getHeroSkin(activeHero, this.save.getSelectedSkinId(activeHero.id));

    this.uiRoot.innerHTML = `
      <div class="screen-overlay sk-select-overlay">
        <div class="hud-panel sk-select-container">
          <div class="select-header">
            <div>
              <h2 style="margin:0;color:#ffd166">
                ${tr('CHỌN NHÂN VẬT', 'SELECT CHARACTER')} (${unlockedCount}/${TOTAL_CHARACTER_COUNT})
              </h2>
              <div style="font-size:11px;color:#b8b2cc">
                ${tr(
                  `${TOTAL_CHARACTER_COUNT} nhân vật / ${TOTAL_SKIN_COUNT} skin / ${TOTAL_WEAPON_COUNT} vũ khí`,
                  `${TOTAL_CHARACTER_COUNT} characters / ${TOTAL_SKIN_COUNT} skins / ${TOTAL_WEAPON_COUNT} weapons`
                )} ·
                ${tr('Đang chọn', 'Active')}: <strong style="color:#80ed99">${activeHero.name} — ${activeSkin.name}</strong>
              </div>
            </div>
            <div class="sk-header-right">
              <span class="sk-gem-pill">💎 ${gems} GEM</span>
              <button class="pixel-btn compact" id="btn-select-lang" type="button">🌐 ${lang.toUpperCase()}</button>
              ${
                unlockedCount < TOTAL_CHARACTER_COUNT
                  ? `<button class="pixel-btn compact" id="btn-unlock-all" type="button">🔓 ${tr('Mở đủ 42', 'Unlock 42')}</button>`
                  : ''
              }
              <button class="pixel-btn compact" id="btn-hero-random" type="button">🎲 ${tr('Ngẫu nhiên', 'Random')}</button>
            </div>
          </div>

          <div class="sk-hero-grid">${cardsHtml}</div>

          <div class="select-footer sk-select-footer">
            <button class="pixel-btn" id="btn-select-back" type="button">${tr('Quay lại', 'Back')}</button>
            <button class="pixel-btn primary" id="btn-select-enter-hub" type="button">${tr('VÀO SẢNH CHƠI ▶', 'ENTER HUB ▶')}</button>
          </div>
        </div>
        <div class="sk-toast ${this.toastTimer > 0 ? 'visible' : ''}" id="select-toast">${this.toastMessage}</div>
        ${detailHero ? this.renderDetailModal(detailHero) : ''}
      </div>
    `;

    this.drawPortraitCanvases();

    if (detailHero) {
      // Scroll active skin chip into view smoothly inside the horizontal strip
      const activeSkinEl = this.uiRoot.querySelector<HTMLElement>('.sk-skin-hcard.active');
      activeSkinEl?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    // Language switch
    this.uiRoot.querySelector('#btn-select-lang')?.addEventListener('click', () => {
      this.audio.unlock();
      this.save.setLanguage(getLang() === 'vi' ? 'en' : 'vi');
      this.audio.play('ui_click');
      this.renderUi();
    });

    // Quick unlock all 42 characters for instant testing
    this.uiRoot.querySelector('#btn-unlock-all')?.addEventListener('click', () => {
      this.audio.unlock();
      this.save.unlockAllHeroes();
      this.audio.play('unlock');
      this.renderUi();
      this.showToast(
        tr('Đã mở khóa toàn bộ 42 nhân vật & 815 skin!', 'Unlocked all 42 characters & 815 skins!')
      );
    });

    // Card click: opens detail page for ANY character (both unlocked and locked so all 815 skins & skills can be inspected!)
    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-hero-card]').forEach((card) => {
      card.addEventListener('click', () => {
        this.audio.unlock();
        const id = card.dataset.heroCard;
        if (!id) return;
        const hero = getCharacterById(id);
        if (this.save.isHeroUnlocked(hero.id, hero.price)) {
          this.save.markHeroSeen(hero.id);
        }
        this.detailHeroId = hero.id;
        this.previewSkinId = this.save.getSelectedSkinId(hero.id);
        this.previewSkillIdx = this.save.getSelectedSkillIndex(hero.id);
        void this.assets.preloadAtlas(getHeroSkin(hero, this.previewSkinId).atlasUrl, true);
        this.audio.play('select_hero');
        this.renderUi();
      });
    });

    // Random unlocked hero + random skin
    this.uiRoot.querySelector('#btn-hero-random')?.addEventListener('click', () => {
      this.audio.unlock();
      const pool = CHARACTERS.filter((c) => this.save.isHeroUnlocked(c.id, c.price));
      if (pool.length === 0) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const randSkin = pick.skins[Math.floor(Math.random() * pick.skins.length)] ?? pick.skins[0];
      this.selectedId = pick.id;
      this.save.selectHero(pick.id);
      this.save.selectSkin(pick.id, randSkin.id);
      this.audio.play('select_hero');
      this.renderUi();
      this.showToast(`${pick.name} — ${randSkin.name}!`);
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

      // Skill click -> selects skill preview (and saves immediately if hero unlocked)
      this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-skill-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.skillIdx ?? '0');
          this.previewSkillIdx = idx;
          if (this.save.isHeroUnlocked(detailHero.id, detailHero.price)) {
            this.save.selectSkill(detailHero.id, idx);
          }
          this.audio.play('ui_click');
          this.renderUi();
        });
      });

      // Skin click -> previews that skin immediately!
      this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-skin-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const skinId = btn.dataset.skinId;
          if (!skinId) return;
          this.previewSkinId = skinId;
          const sk = getHeroSkin(detailHero, skinId);
          void this.assets.preloadAtlas(sk.atlasUrl, true);
          this.audio.play('select_hero');
          this.renderUi();
        });
      });

      // "^ Chọn" / "Đã chọn" button -> saves selected hero + skin + skill to SaveManager!
      this.uiRoot.querySelector('#btn-detail-choose')?.addEventListener('click', () => {
        this.selectedId = detailHero.id;
        this.save.selectHero(detailHero.id);
        this.save.selectSkin(detailHero.id, this.previewSkinId);
        this.save.selectSkill(detailHero.id, this.previewSkillIdx);
        const sk = getHeroSkin(detailHero, this.previewSkinId);
        this.audio.play('select_hero');
        this.renderUi();
        this.showToast(
          tr(
            `Đã chọn ${detailHero.name} (${sk.name})!`,
            `Selected ${detailHero.name} (${sk.name})!`
          )
        );
      });

      // Unlock button for locked heroes right inside detail screen
      this.uiRoot.querySelector('#btn-detail-unlock')?.addEventListener('click', () => {
        if (this.save.unlockHero(detailHero.id, detailHero.price)) {
          this.selectedId = detailHero.id;
          this.save.selectSkin(detailHero.id, this.previewSkinId);
          this.save.selectSkill(detailHero.id, this.previewSkillIdx);
          this.audio.play('unlock');
          this.renderUi();
          this.showToast(
            tr(`Đã mở khóa & chọn ${detailHero.name}!`, `Unlocked & selected ${detailHero.name}!`)
          );
        } else {
          this.audio.play('ui_click');
          this.showToast(tr('Không đủ Gem để mở khóa!', 'Not enough Gems to unlock!'));
        }
      });

      // Play / Enter Hub directly with previewed skin & skill saved!
      this.uiRoot.querySelector('#btn-detail-play')?.addEventListener('click', () => {
        if (!this.save.isHeroUnlocked(detailHero.id, detailHero.price)) return;
        this.selectedId = detailHero.id;
        this.save.selectHero(detailHero.id);
        this.save.selectSkin(detailHero.id, this.previewSkinId);
        this.save.selectSkill(detailHero.id, this.previewSkillIdx);
        this.audio.play('enter_dungeon');
        this.onEnterHub(detailHero.id, this.previewSkinId);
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
    if (this.bgTime - this.lastAnimTick >= 0.08) {
      this.lastAnimTick = this.bgTime;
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
