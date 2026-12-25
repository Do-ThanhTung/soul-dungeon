import type { AudioManager } from '../core/audio';
import { ACHIEVEMENTS, UPGRADES, type SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import {
  BOSSES,
  CHARACTERS,
  ENEMIES,
  GAME_MODES,
  PETS,
  WEAPONS,
  getRarityColor,
  getRarityLabelVi
} from '../data';

type MenuTab = 'main' | 'upgrades' | 'leaderboard' | 'achievements' | 'codex';
type CodexTab = 'weapons' | 'enemies' | 'bosses' | 'pets';

export class MenuScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onPlaySelect: () => void;

  private activeTab: MenuTab = 'main';
  private codexTab: CodexTab = 'weapons';
  private confirmResetArmed = false;
  private bgTime = 0;

  constructor(
    uiRoot: HTMLElement,
    save: SaveManager,
    audio: AudioManager,
    onPlaySelect: () => void
  ) {
    this.uiRoot = uiRoot;
    this.save = save;
    this.audio = audio;
    this.onPlaySelect = onPlaySelect;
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

  private renderCodexContent(): string {
    const c = this.save.data.codex;
    let rows = '';

    if (this.codexTab === 'weapons') {
      rows = WEAPONS.map((w) => {
        const seen = c.weapons.includes(w.id);
        const col = getRarityColor(w.rarity);
        return `
          <div class="ach-row ${seen ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${seen ? col : '#6c6486'}">${seen ? w.name : '???'}</div>
              <div class="upgrade-desc">${
                seen
                  ? `${getRarityLabelVi(w.rarity)} · ${w.weaponClass.toUpperCase()} · DMG ${w.damage} · NL ${w.energy} · ${w.description}`
                  : 'Chưa từng nhặt trong hầm ngục'
              }</div>
            </div>
            <span class="ach-progress" style="color:${seen ? col : '#6c6486'}">${seen ? 'ĐÃ GẶP' : 'CHƯA'}</span>
          </div>
        `;
      }).join('');
    } else if (this.codexTab === 'enemies') {
      rows = ENEMIES.map((e) => {
        const seen = c.enemies.includes(e.id);
        return `
          <div class="ach-row ${seen ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${seen ? '#ff8fa3' : '#6c6486'}">${seen ? e.name : '???'}</div>
              <div class="upgrade-desc">${
                seen
                  ? `HP ${e.maxHp} · DMG ${e.attackDamage} · Hành vi: ${e.behavior} · Tầng ${e.minFloor ?? 1}+`
                  : 'Chưa từng chạm trán'
              }</div>
            </div>
            <span class="ach-progress">${seen ? 'ĐÃ GẶP' : 'CHƯA'}</span>
          </div>
        `;
      }).join('');
    } else if (this.codexTab === 'bosses') {
      rows = BOSSES.map((b) => {
        const seen = c.bosses.includes(b.id);
        return `
          <div class="ach-row ${seen ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${seen ? b.accentColor : '#6c6486'}">${seen ? b.name : '???'}</div>
              <div class="upgrade-desc">${
                seen
                  ? `${b.biome} · HP ${b.maxHp} · ${b.description}`
                  : 'Boss ẩn trong các tầng sâu'
              }</div>
            </div>
            <span class="ach-progress">${seen ? 'ĐÃ GẶP' : 'CHƯA'}</span>
          </div>
        `;
      }).join('');
    } else {
      rows = PETS.map((p) => {
        const seen = c.pets.includes(p.id) || this.save.isPetUnlocked(p.id);
        return `
          <div class="ach-row ${seen ? 'unlocked' : ''}">
            <div>
              <div class="upgrade-name" style="color:${seen ? '#80ed99' : '#6c6486'}">${seen ? p.name : '???'}</div>
              <div class="upgrade-desc">${
                seen
                  ? `HP ${p.hp} · DMG ${p.damage} · Hành vi: ${p.behavior} · Nội tại: ${p.passive}`
                  : `Mở khóa trong Sảnh (${p.price} GEM)`
              }</div>
            </div>
            <span class="ach-progress">${seen ? 'ĐÃ CÓ' : 'CHƯA'}</span>
          </div>
        `;
      }).join('');
    }

    return `
      <div class="codex-tabs-row">
        <button class="pixel-btn compact ${this.codexTab === 'weapons' ? 'primary' : ''}" data-codex-tab="weapons" type="button">Vũ khí (${c.weapons.length}/${WEAPONS.length})</button>
        <button class="pixel-btn compact ${this.codexTab === 'enemies' ? 'primary' : ''}" data-codex-tab="enemies" type="button">Quái (${c.enemies.length}/${ENEMIES.length})</button>
        <button class="pixel-btn compact ${this.codexTab === 'bosses' ? 'primary' : ''}" data-codex-tab="bosses" type="button">Boss (${c.bosses.length}/${BOSSES.length})</button>
        <button class="pixel-btn compact ${this.codexTab === 'pets' ? 'primary' : ''}" data-codex-tab="pets" type="button">Pet (${this.save.data.unlockedPets.length}/${PETS.length})</button>
      </div>
      <div class="upgrade-list">${rows}</div>
      <div class="menu-actions">
        <button class="pixel-btn" id="btn-menu-back" type="button">Quay lại Menu</button>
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
          <button class="pixel-btn" id="btn-menu-back" type="button">Quay lại Menu</button>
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
                  <div class="lb-meta">Tầng ${entry.floor} · ${entry.kills} quái · Combo x${entry.maxCombo} · ${entry.date}</div>
                </div>
                <span class="lb-score">${entry.score.toLocaleString('vi-VN')}</span>
              </div>
            `
              )
              .join('')
          : `<div class="lb-row"><span style="color:#a9a2be">Chưa có thành tích nào. Hãy chơi 1 lượt để lên bảng xếp hạng Top 5!</span></div>`;

      return `
        <div class="upgrade-list">${rows}</div>
        <div class="menu-actions">
          <button class="pixel-btn" id="btn-menu-back" type="button">Quay lại Menu</button>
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
              ${done ? 'ĐÃ ĐẠT' : `${cur}/${ach.target}`}
            </span>
          </div>
        `;
      }).join('');

      return `
        <div class="upgrade-list">${rows}</div>
        <div class="menu-actions">
          <button class="pixel-btn" id="btn-menu-back" type="button">Quay lại Menu</button>
        </div>
      `;
    }

    if (this.activeTab === 'codex') {
      return this.renderCodexContent();
    }

    const volPct = Math.round(this.audio.getVolume() * 100);
    return `
      <div class="menu-actions">
        <button class="pixel-btn primary" id="btn-menu-play" type="button">CHỌN NHÂN VẬT & CHƠI</button>
        <button class="pixel-btn" id="btn-menu-upgrades" type="button">NÂNG CẤP VĨNH VIỄN (${s.gems} GEM)</button>
        <div class="menu-tabs-row">
          <button class="pixel-btn compact" id="btn-menu-lb" type="button">BXH TOP 5</button>
          <button class="pixel-btn compact" id="btn-menu-ach" type="button">THÀNH TỰU (${s.unlockedAchievements.length}/${ACHIEVEMENTS.length})</button>
          <button class="pixel-btn compact" id="btn-menu-codex" type="button">CODEX</button>
        </div>
        <div class="audio-control-row">
          <button class="pixel-btn compact" id="btn-menu-mute" type="button">${this.audio.isMuted() ? 'ÂM: TẮT' : 'ÂM: BẬT'}</button>
          <input class="audio-volume-slider" id="menu-volume-slider" type="range" min="0" max="100" value="${volPct}" />
          <span id="menu-volume-label">${volPct}%</span>
        </div>
        <div class="menu-tabs-row">
          <button class="pixel-btn compact" id="btn-menu-defaults" type="button">RESET MẶC ĐỊNH</button>
          <button class="pixel-btn compact danger" id="btn-menu-reset" type="button">
            ${this.confirmResetArmed ? 'BẤM LẦN 2 ĐỂ XÓA SAVE!' : 'XÓA SAVE'}
          </button>
        </div>
      </div>
      <p class="menu-foot">${CHARACTERS.length} Nhân vật · ${WEAPONS.length} Vũ khí · ${PETS.length} Pet · ${GAME_MODES.length} Chế độ · ${BOSSES.length} Boss · Cuộn chuột đổi vũ khí</p>
    `;
  }

  private renderUi(): void {
    const s = this.save.data;
    this.uiRoot.innerHTML = `
      <div class="screen-overlay">
        <div class="hud-panel menu-container">
          <div class="menu-badge">SOUL KNIGHT EDITION · SAVE v${s.version}</div>
          <h1 class="menu-title">SOUL DUNGEON</h1>
          <div class="menu-stats">
            <span style="color:#c77dff">💎 ${s.gems} GEM</span> ·
            <span style="color:#ffd166">Kỷ lục: ${s.bestScore.toLocaleString('vi-VN')}</span> ·
            <span style="color:#80ed99">Quái: ${s.totalKills}</span>
          </div>
          ${this.renderSubContent()}
        </div>
      </div>
    `;

    this.uiRoot.querySelector('#btn-menu-play')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.onPlaySelect();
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
      if (muteBtn) muteBtn.textContent = this.audio.isMuted() ? 'ÂM: TẮT' : 'ÂM: BẬT';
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
