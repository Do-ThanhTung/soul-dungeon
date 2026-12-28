import type { AssetManager } from '../core/assets';
import type { AudioManager } from '../core/audio';
import { getLang, loc, tr } from '../core/i18n';
import { ACHIEVEMENTS, UPGRADES, type SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import {
  BOSSES,
  ENEMIES,
  GAME_MODES,
  PETS,
  TOTAL_CHARACTER_COUNT,
  TOTAL_SKIN_COUNT,
  TOTAL_WEAPON_COUNT,
  WEAPONS,
  getRarityColor,
  getRarityLabelVi,
  type Weapon
} from '../data';

type MenuTab = 'main' | 'upgrades' | 'leaderboard' | 'achievements' | 'codex';
type CodexTab = 'weapons' | 'enemies' | 'bosses' | 'pets';
type WeaponFilterCat =
  | 'all'
  | 'pistol'
  | 'rifle'
  | 'shotgun'
  | 'melee'
  | 'laser'
  | 'bow'
  | 'staff'
  | 'special'
  | 'other';

const CODEX_PAGE_SIZE = 48;

export class MenuScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly assets: AssetManager;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onPlaySelect: () => void;
  private readonly onOpenModeScreen: () => void;

  private activeTab: MenuTab = 'main';
  private codexTab: CodexTab = 'weapons';
  private weaponFilter: WeaponFilterCat = 'all';
  private weaponSearch = '';
  private weaponPage = 0;
  private confirmResetArmed = false;
  private bgTime = 0;
  private lastCanvasTick = 0;

  constructor(
    uiRoot: HTMLElement,
    assets: AssetManager,
    save: SaveManager,
    audio: AudioManager,
    onPlaySelect: () => void,
    onOpenModeScreen: () => void
  ) {
    this.uiRoot = uiRoot;
    this.assets = assets;
    this.save = save;
    this.audio = audio;
    this.onPlaySelect = onPlaySelect;
    this.onOpenModeScreen = onOpenModeScreen;
  }

  public enter(): void {
    this.activeTab = 'main';
    this.confirmResetArmed = false;
    this.audio.setBgm('menu');
    this.renderUi();
  }

  public exit(): void {
    this.uiRoot.innerHTML = '';
  }

  private getFilteredWeapons(): Weapon[] {
    const q = this.weaponSearch.trim().toLowerCase();
    return WEAPONS.filter((w) => {
      if (this.weaponFilter !== 'all') {
        const isRingOrTransform = w.id.startsWith('ring_') || w.id.startsWith('transform_');
        if (this.weaponFilter === 'other') {
          if (!isRingOrTransform && w.weaponClass !== 'misc') return false;
        } else if (this.weaponFilter === 'laser') {
          if (w.weaponClass !== 'laser' && w.weaponClass !== 'railgun') return false;
        } else if (this.weaponFilter === 'special') {
          if (w.weaponClass !== 'cannon' && w.weaponClass !== 'throwable') return false;
        } else if (w.weaponClass !== this.weaponFilter) {
          return false;
        }
      }
      if (!q) return true;
      const vi = (w.nameI18n.vi ?? '').toLowerCase();
      const en = (w.nameI18n.en ?? '').toLowerCase();
      const intro = `${w.introI18n?.vi ?? ''} ${w.introI18n?.en ?? ''} ${w.introI18n?.zh ?? ''}`.toLowerCase();
      return w.id.toLowerCase().includes(q) || vi.includes(q) || en.includes(q) || intro.includes(q);
    });
  }

  private drawCodexCanvases(): void {
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.codex-wpn-canvas').forEach((cv) => {
      const wid = cv.dataset.weaponId ?? '';
      const w = WEAPONS.find((x) => x.id === wid);
      if (w) this.assets.drawWeaponOnCanvas(cv, w);
    });
    this.uiRoot.querySelectorAll<HTMLCanvasElement>('.codex-pet-canvas').forEach((cv) => {
      const atlasUrl = cv.dataset.atlas ?? '';
      const fallback = cv.dataset.fallback ?? 'pet_cat';
      this.assets.drawAtlasPortraitOnCanvas(cv, atlasUrl, fallback, this.bgTime, 'idle');
    });
  }

  private renderWeaponsCodexSection(): string {
    const lang = getLang();
    const seenSet = new Set(this.save.data.codex.weapons);
    const filtered = this.getFilteredWeapons();
    const totalPages = Math.max(1, Math.ceil(filtered.length / CODEX_PAGE_SIZE));
    if (this.weaponPage >= totalPages) this.weaponPage = totalPages - 1;
    if (this.weaponPage < 0) this.weaponPage = 0;

    const slice = filtered.slice(
      this.weaponPage * CODEX_PAGE_SIZE,
      (this.weaponPage + 1) * CODEX_PAGE_SIZE
    );

    const catButtons: Array<{ id: WeaponFilterCat; vi: string; en: string }> = [
      { id: 'all', vi: `Tất cả (${TOTAL_WEAPON_COUNT})`, en: `All (${TOTAL_WEAPON_COUNT})` },
      { id: 'pistol', vi: 'Súng ngắn', en: 'Pistol' },
      { id: 'rifle', vi: 'Súng trường', en: 'Rifle' },
      { id: 'shotgun', vi: 'Shotgun', en: 'Shotgun' },
      { id: 'melee', vi: 'Cận chiến', en: 'Melee' },
      { id: 'laser', vi: 'Laser', en: 'Laser' },
      { id: 'bow', vi: 'Cung & Nỏ', en: 'Bow' },
      { id: 'staff', vi: 'Trượng', en: 'Staff' },
      { id: 'special', vi: 'Pháo & Ném', en: 'Launcher/Throw' },
      { id: 'other', vi: 'Nhẫn/Biến hình', en: 'Ring/Transform' }
    ];

    const catsHtml = catButtons
      .map(
        (cb) => `
        <button class="pixel-btn compact ${this.weaponFilter === cb.id ? 'primary' : ''}" data-wpn-cat="${cb.id}" type="button">
          ${tr(cb.vi, cb.en, lang)}
        </button>
      `
      )
      .join('');

    const rowsHtml =
      slice.length === 0
        ? `<div class="ach-row"><div class="upgrade-desc">${tr('Không tìm thấy vũ khí khớp bộ lọc.', 'No weapons match your filter.')}</div></div>`
        : slice
            .map((w) => {
              const seen = seenSet.has(w.id);
              const col = getRarityColor(w.rarity);
              const primaryName = loc(w.nameI18n, lang, w.id);
              const secondaryName =
                lang === 'vi' ? w.nameI18n.en || '' : w.nameI18n.vi || '';
              const introRaw = loc(w.introI18n, lang, '');
              return `
                <div class="ach-row codex-weapon-row ${seen ? 'unlocked' : ''}">
                  <canvas class="codex-wpn-canvas" data-weapon-id="${w.id}" width="38" height="38"></canvas>
                  <div class="codex-wpn-main">
                    <div class="upgrade-name" style="color:${col}">
                      ${primaryName}
                      ${
                        secondaryName && secondaryName !== primaryName
                          ? `<span class="codex-sub-name">(${secondaryName})</span>`
                          : ''
                      }
                    </div>
                    <div class="upgrade-desc">
                      <span class="codex-id-tag">${w.id}</span> · ${getRarityLabelVi(w.rarity)} · ${w.weaponClass.toUpperCase()} · DMG ${w.damage} · ${tr('NL', 'ENG')} ${w.energy}
                    </div>
                    ${introRaw ? `<div class="codex-intro-text">“${introRaw}”</div>` : ''}
                  </div>
                  <span class="ach-progress" style="color:${seen ? '#80ed99' : '#9e96b8'}">
                    ${seen ? tr('ĐÃ NHẶT', 'FOUND') : w.isDroppable ? tr('RƠI TRONG TRẬN', 'DROPPABLE') : tr('ĐẶC BIỆT', 'SPECIAL')}
                  </span>
                </div>
              `;
            })
            .join('');

    return `
      <div class="codex-filter-bar">
        <input
          id="codex-wpn-search"
          class="codex-search-input"
          type="text"
          value="${this.weaponSearch.replace(/"/g, '&quot;')}"
          placeholder="${tr('Tìm trong 1073 vũ khí (tên Việt / Anh / ID)...', 'Search 1073 weapons (VI / EN name / ID)...')}"
        />
        <div class="codex-cats-wrap">${catsHtml}</div>
        <div class="codex-page-bar">
          <span>${tr(`Hiển thị ${filtered.length} / ${TOTAL_WEAPON_COUNT} mục`, `Showing ${filtered.length} / ${TOTAL_WEAPON_COUNT} items`)}</span>
          <div class="codex-page-btns">
            <button class="pixel-btn compact" id="btn-wpn-prev" type="button" ${this.weaponPage <= 0 ? 'disabled' : ''}>◀</button>
            <span>${this.weaponPage + 1} / ${totalPages}</span>
            <button class="pixel-btn compact" id="btn-wpn-next" type="button" ${this.weaponPage >= totalPages - 1 ? 'disabled' : ''}>▶</button>
          </div>
        </div>
      </div>
      <div class="upgrade-list codex-weapons-list">${rowsHtml}</div>
    `;
  }

  private renderCodexContent(): string {
    const c = this.save.data.codex;
    let bodyHtml = '';

    if (this.codexTab === 'weapons') {
      bodyHtml = this.renderWeaponsCodexSection();
    } else if (this.codexTab === 'enemies') {
      const rows = ENEMIES.map((e) => {
        const seen = c.enemies.includes(e.id);
        return `
          <div class="ach-row ${seen ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${seen ? '#ff8fa3' : '#b8b0cc'}">${e.name}</div>
              <div class="upgrade-desc">HP ${e.maxHp} · DMG ${e.attackDamage} · ${e.behavior} · ${tr('Tầng', 'Floor')} ${e.minFloor ?? 1}+</div>
            </div>
            <span class="ach-progress">${seen ? tr('ĐÃ GẶP', 'SEEN') : tr('CHƯA', 'NEW')}</span>
          </div>
        `;
      }).join('');
      bodyHtml = `<div class="upgrade-list">${rows}</div>`;
    } else if (this.codexTab === 'bosses') {
      const rows = BOSSES.map((b) => {
        const seen = c.bosses.includes(b.id);
        return `
          <div class="ach-row ${seen ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${b.accentColor}">${b.name}</div>
              <div class="upgrade-desc">${b.biome} · HP ${b.maxHp} · ${b.description}</div>
            </div>
            <span class="ach-progress">${seen ? tr('ĐÃ DIỆT', 'SEEN') : tr('CHƯA', 'NEW')}</span>
          </div>
        `;
      }).join('');
      bodyHtml = `<div class="upgrade-list">${rows}</div>`;
    } else {
      const rows = PETS.map((p) => {
        const unlocked = this.save.isPetUnlocked(p.id);
        return `
          <div class="ach-row codex-weapon-row ${unlocked ? 'unlocked' : ''}">
            <canvas class="codex-pet-canvas" data-atlas="${p.atlasUrl}" data-fallback="${p.skins[0].spriteKey}" width="38" height="38"></canvas>
            <div class="codex-wpn-main">
              <div class="upgrade-name" style="color:${unlocked ? '#80ed99' : '#f4f1de'}">${p.name} <span class="codex-sub-name">(${p.key})</span></div>
              <div class="upgrade-desc">HP ${p.hp} · ATK ${p.damage} · ${p.passive}</div>
            </div>
            <span class="ach-progress">${unlocked ? tr('ĐÃ MỞ', 'OWNED') : `${p.price} GEM`}</span>
          </div>
        `;
      }).join('');
      bodyHtml = `<div class="upgrade-list">${rows}</div>`;
    }

    return `
      <div class="codex-tabs-row">
        <button class="pixel-btn compact ${this.codexTab === 'weapons' ? 'primary' : ''}" data-codex-tab="weapons" type="button">${tr('Vũ khí', 'Weapons')} (${TOTAL_WEAPON_COUNT})</button>
        <button class="pixel-btn compact ${this.codexTab === 'pets' ? 'primary' : ''}" data-codex-tab="pets" type="button">Pet (${PETS.length})</button>
        <button class="pixel-btn compact ${this.codexTab === 'enemies' ? 'primary' : ''}" data-codex-tab="enemies" type="button">${tr('Quái', 'Enemies')} (${ENEMIES.length})</button>
        <button class="pixel-btn compact ${this.codexTab === 'bosses' ? 'primary' : ''}" data-codex-tab="bosses" type="button">Boss (${BOSSES.length})</button>
      </div>
      ${bodyHtml}
      <div class="menu-actions">
        <button class="pixel-btn" id="btn-menu-back" type="button">${tr('Quay lại Menu', 'Back to Menu')}</button>
      </div>
    `;
  }

  private renderSubContent(): string {
    const s = this.save.data;

    if (this.activeTab === 'upgrades') {
      const upgradeRows = UPGRADES.map((u) => {
        const lv = this.save.getLevel(u.id);
        const isMax = lv >= u.maxLevel;
        const cost = this.save.getUpgradeCost(u);
        const canAfford = !isMax && s.gems >= cost;
        return `
          <div class="upgrade-row">
            <div class="upgrade-info">
              <div class="upgrade-name" style="color:${u.color}">${u.name} <span class="upgrade-lv">Lv.${lv}/${u.maxLevel}</span></div>
              <div class="upgrade-desc">${u.description}</div>
            </div>
            <button
              class="pixel-btn upgrade-buy-btn ${canAfford ? '' : 'disabled'}"
              data-upgrade-id="${u.id}"
              type="button"
              ${canAfford ? '' : 'disabled'}
            >
              ${isMax ? 'MAX' : `${cost} GEM`}
            </button>
          </div>
        `;
      }).join('');

      return `
        <div class="upgrade-list">${upgradeRows}</div>
        <div class="menu-actions">
          <button class="pixel-btn" id="btn-menu-back" type="button">${tr('Quay lại Menu', 'Back to Menu')}</button>
        </div>
      `;
    }

    if (this.activeTab === 'leaderboard') {
      const rows =
        s.leaderboard.length > 0
          ? s.leaderboard
              .map(
                (entry, idx) => `
              <div class="lb-row">
                <span class="lb-rank">#${idx + 1}</span>
                <div class="lb-main">
                  <div><strong>${entry.heroName}</strong> ${entry.modeName ? `[${entry.modeName}]` : ''} ${entry.victory ? '🏆' : ''}</div>
                  <div class="lb-meta">${tr('Tầng', 'Floor')} ${entry.floor} · ${entry.kills} kills · Combo x${entry.maxCombo} · ${entry.date}</div>
                </div>
                <span class="lb-score">${entry.score.toLocaleString('vi-VN')}</span>
              </div>
            `
              )
              .join('')
          : `<div class="lb-row"><span style="color:#a9a2be">${tr('Chưa có thành tích nào. Hãy chơi 1 lượt để lên bảng xếp hạng Top 5!', 'No runs recorded yet. Play a run to enter the Top 5 Leaderboard!')}</span></div>`;

      return `
        <div class="upgrade-list">${rows}</div>
        <div class="menu-actions">
          <button class="pixel-btn" id="btn-menu-back" type="button">${tr('Quay lại Menu', 'Back to Menu')}</button>
        </div>
      `;
    }

    if (this.activeTab === 'achievements') {
      const rows = ACHIEVEMENTS.map((ach) => {
        const done = s.unlockedAchievements.includes(ach.id);
        const cur = Math.min(ach.target, this.save.getMetricValue(ach.metric));
        return `
          <div class="ach-row ${done ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${done ? '#80ed99' : ach.color}">
                ${done ? '✓ ' : ''}${ach.name}
              </div>
              <div class="upgrade-desc">${ach.description} (+${ach.rewardGems} GEM)</div>
            </div>
            <span class="ach-progress" style="color:${done ? '#80ed99' : '#ffd166'}">
              ${done ? tr('ĐÃ ĐẠT', 'DONE') : `${cur}/${ach.target}`}
            </span>
          </div>
        `;
      }).join('');

      return `
        <div class="upgrade-list">${rows}</div>
        <div class="menu-actions">
          <button class="pixel-btn" id="btn-menu-back" type="button">${tr('Quay lại Menu', 'Back to Menu')}</button>
        </div>
      `;
    }

    if (this.activeTab === 'codex') {
      return this.renderCodexContent();
    }

    const volPct = Math.round(this.audio.getVolume() * 100);
    const langLabel = getLang() === 'vi' ? '🌐 NGÔN NGỮ: TIẾNG VIỆT' : '🌐 LANGUAGE: ENGLISH';

    return `
      <div class="menu-actions">
        <button class="pixel-btn primary" id="btn-menu-play" type="button">
          ${tr(`CHỌN NHÂN VẬT (${TOTAL_CHARACTER_COUNT}) & CHƠI`, `SELECT CHARACTER (${TOTAL_CHARACTER_COUNT}) & PLAY`)}
        </button>
        <div class="menu-tabs-row">
          <button class="pixel-btn" id="btn-menu-modes" type="button">${tr(`🌀 CHẾ ĐỘ CHƠI (${GAME_MODES.length})`, `🌀 GAME MODES (${GAME_MODES.length})`)}</button>
          <button class="pixel-btn" id="btn-menu-codex" type="button">${tr(`⚔ BẢNG VŨ KHÍ (${TOTAL_WEAPON_COUNT})`, `⚔ WEAPON CODEX (${TOTAL_WEAPON_COUNT})`)}</button>
        </div>
        <button class="pixel-btn" id="btn-menu-upgrades" type="button">${tr(`NÂNG CẤP VĨNH VIỄN (${s.gems} GEM)`, `PERMANENT UPGRADES (${s.gems} GEM)`)}</button>
        <div class="menu-tabs-row">
          <button class="pixel-btn compact" id="btn-menu-lb" type="button">${tr('BXH TOP 5', 'TOP 5 RANKS')}</button>
          <button class="pixel-btn compact" id="btn-menu-ach" type="button">${tr('THÀNH TỰU', 'ACHIEVEMENTS')} (${s.unlockedAchievements.length}/${ACHIEVEMENTS.length})</button>
          <button class="pixel-btn compact" id="btn-menu-lang" type="button">${langLabel}</button>
        </div>
        <div class="audio-control-row">
          <button class="pixel-btn compact" id="btn-menu-mute" type="button">${
            this.audio.isMuted() ? tr('ÂM: TẮT', 'SFX: OFF') : tr('ÂM: BẬT', 'SFX: ON')
          }</button>
          <input class="audio-volume-slider" id="menu-volume-slider" type="range" min="0" max="100" value="${volPct}" />
          <span id="menu-volume-label">${volPct}%</span>
        </div>
        <div class="menu-tabs-row">
          <button class="pixel-btn compact" id="btn-menu-defaults" type="button">${tr('RESET MẶC ĐỊNH', 'RESET DEFAULTS')}</button>
          <button class="pixel-btn compact danger" id="btn-menu-reset" type="button">
            ${
              this.confirmResetArmed
                ? tr('BẤM LẦN 2 ĐỂ XÓA SAVE!', 'CLICK AGAIN TO WIPE SAVE!')
                : tr('XÓA SAVE', 'WIPE SAVE')
            }
          </button>
        </div>
      </div>
      <p class="menu-foot">
        <strong>${tr(
          `${TOTAL_CHARACTER_COUNT} nhân vật / ${TOTAL_SKIN_COUNT} skin / ${TOTAL_WEAPON_COUNT} vũ khí`,
          `${TOTAL_CHARACTER_COUNT} characters / ${TOTAL_SKIN_COUNT} skins / ${TOTAL_WEAPON_COUNT} weapons`
        )}</strong> · ${PETS.length} Pet · ${GAME_MODES.length} ${tr('Chế độ', 'Modes')}
      </p>
    `;
  }

  private renderUi(preserveSearchFocus = false): void {
    const s = this.save.data;
    const isCodexWide = this.activeTab === 'codex';
    this.uiRoot.innerHTML = `
      <div class="screen-overlay">
        <div class="hud-panel menu-container ${isCodexWide ? 'menu-container-wide' : ''}">
          <div class="menu-badge">SOUL KNIGHT 8.9.0 REAL PACK · ${tr(
            `${TOTAL_CHARACTER_COUNT} nhân vật / ${TOTAL_SKIN_COUNT} skin / ${TOTAL_WEAPON_COUNT} vũ khí`,
            `${TOTAL_CHARACTER_COUNT} characters / ${TOTAL_SKIN_COUNT} skins / ${TOTAL_WEAPON_COUNT} weapons`
          )}</div>
          <h1 class="menu-title">SOUL DUNGEON</h1>
          <div class="menu-stats">
            <span style="color:#c77dff">💎 ${s.gems} GEM</span> ·
            <span style="color:#ffd166">${tr('Kỷ lục', 'Best')}: ${s.bestScore.toLocaleString('vi-VN')}</span> ·
            <span style="color:#80ed99">${tr('Quái', 'Kills')}: ${s.totalKills}</span>
          </div>
          ${this.renderSubContent()}
        </div>
      </div>
    `;

    this.drawCodexCanvases();

    if (preserveSearchFocus) {
      const inp = this.uiRoot.querySelector<HTMLInputElement>('#codex-wpn-search');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    }

    this.uiRoot.querySelector('#btn-menu-play')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.onPlaySelect();
    });

    this.uiRoot.querySelector('#btn-menu-modes')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.onOpenModeScreen();
    });

    this.uiRoot.querySelector('#btn-menu-upgrades')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.confirmResetArmed = false;
      this.activeTab = 'upgrades';
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-lb')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.confirmResetArmed = false;
      this.activeTab = 'leaderboard';
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-ach')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.confirmResetArmed = false;
      this.activeTab = 'achievements';
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-codex')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.confirmResetArmed = false;
      this.activeTab = 'codex';
      this.codexTab = 'weapons';
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-lang')?.addEventListener('click', () => {
      this.audio.unlock();
      const next = getLang() === 'vi' ? 'en' : 'vi';
      this.save.setLanguage(next);
      this.audio.play('ui_click');
      this.renderUi();
    });

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-codex-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.codexTab as CodexTab;
        if (!t) return;
        this.codexTab = t;
        this.audio.play('ui_click');
        this.renderUi();
      });
    });

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-wpn-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.wpnCat as WeaponFilterCat;
        if (!cat) return;
        this.weaponFilter = cat;
        this.weaponPage = 0;
        this.audio.play('ui_click');
        this.renderUi();
      });
    });

    const searchInput = this.uiRoot.querySelector<HTMLInputElement>('#codex-wpn-search');
    searchInput?.addEventListener('input', () => {
      this.weaponSearch = searchInput.value;
      this.weaponPage = 0;
      this.renderUi(true);
    });

    this.uiRoot.querySelector('#btn-wpn-prev')?.addEventListener('click', () => {
      if (this.weaponPage > 0) {
        this.weaponPage--;
        this.audio.play('ui_click');
        this.renderUi();
      }
    });

    this.uiRoot.querySelector('#btn-wpn-next')?.addEventListener('click', () => {
      this.weaponPage++;
      this.audio.play('ui_click');
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-back')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.activeTab = 'main';
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-mute')?.addEventListener('click', () => {
      this.audio.unlock();
      const nextMuted = !this.audio.isMuted();
      this.audio.setMuted(nextMuted);
      this.save.setAudioSettings(this.audio.getVolume(), nextMuted);
      if (!nextMuted) this.audio.play('ui_click');
      this.renderUi();
    });

    const volSlider = this.uiRoot.querySelector<HTMLInputElement>('#menu-volume-slider');
    const volLabel = this.uiRoot.querySelector<HTMLElement>('#menu-volume-label');
    volSlider?.addEventListener('input', () => {
      this.audio.unlock();
      const vol = Number(volSlider.value) / 100;
      this.audio.setVolume(vol);
      this.save.setAudioSettings(vol, this.audio.isMuted());
      if (volLabel) volLabel.textContent = `${Math.round(vol * 100)}%`;
      const muteBtn = this.uiRoot.querySelector<HTMLButtonElement>('#btn-menu-mute');
      if (muteBtn)
        muteBtn.textContent = this.audio.isMuted()
          ? tr('ÂM: TẮT', 'SFX: OFF')
          : tr('ÂM: BẬT', 'SFX: ON');
    });

    this.uiRoot.querySelector('#btn-menu-defaults')?.addEventListener('click', () => {
      this.audio.unlock();
      this.save.resetToDefaults();
      this.audio.setVolume(this.save.data.audioVolume);
      this.audio.setMuted(this.save.data.audioMuted);
      this.audio.play('ui_click');
      this.renderUi();
    });

    this.uiRoot.querySelector('#btn-menu-reset')?.addEventListener('click', () => {
      this.audio.unlock();
      if (!this.confirmResetArmed) {
        this.confirmResetArmed = true;
        this.audio.play('ui_click');
        this.renderUi();
        return;
      }
      this.save.resetSave();
      this.audio.setVolume(this.save.data.audioVolume);
      this.audio.setMuted(this.save.data.audioMuted);
      this.confirmResetArmed = false;
      this.audio.play('explode');
      this.renderUi();
    });

    this.uiRoot.querySelectorAll<HTMLButtonElement>('[data-upgrade-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgradeId as (typeof UPGRADES)[number]['id'];
        if (this.save.buyUpgrade(id)) {
          this.audio.play('buy');
          this.renderUi();
        }
      });
    });
  }

  public update(dt: number): void {
    this.bgTime += dt;
    if (this.activeTab === 'codex' && this.bgTime - this.lastCanvasTick >= 0.1) {
      this.lastCanvasTick = this.bgTime;
      this.drawCodexCanvases();
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    renderAnimatedDungeonBackdrop(ctx, viewWidth, viewHeight, this.bgTime);
  }
}

export function renderAnimatedDungeonBackdrop(
  ctx: CanvasRenderingContext2D,
  viewWidth: number,
  viewHeight: number,
  time: number
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0c14';
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  const step = 48;
  const shiftX = Math.floor((time * 12) % step);
  const shiftY = Math.floor((time * 8) % step);

  ctx.strokeStyle = '#1d192b';
  ctx.lineWidth = 2;
  for (let x = -step + shiftX; x < viewWidth + step; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, viewHeight);
    ctx.stroke();
  }
  for (let y = -step + shiftY; y < viewHeight + step; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(viewWidth, y);
    ctx.stroke();
  }

  for (let i = 0; i < 24; i++) {
    const px = ((i * 137 + time * (16 + (i % 5) * 6)) % viewWidth + viewWidth) % viewWidth;
    const py =
      ((i * 97 - time * (12 + (i % 4) * 5)) % viewHeight + viewHeight) % viewHeight;
    ctx.fillStyle = i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#c77dff' : '#4cc9f0';
    ctx.globalAlpha = 0.32;
    ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
  }
  ctx.globalAlpha = 1;
}
