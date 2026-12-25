import type { AudioManager } from '../core/audio';
import type { SaveManager } from '../core/save';
import type { BuffConfig } from '../core/types';
import { getRarityColor, getRarityLabelVi } from '../data';
import type { Boss } from '../entities/boss';
import type { Player } from '../entities/player';
import type { DungeonFloorMap } from '../scenes/dungeonMap';
import { MinimapRenderer } from './minimap';

export interface HudState {
  player: Player;
  boss: Boss | null;
  seed: number;
  floor: number;
  biomeName: string;
  roomLabel: string;
  enemiesAlive: number;
  roomCleared: boolean;
  roomsClearedTotal: number;
  fps: number;
  bulletCount: number;
  kills: number;
  score: number;
  combo: number;
  hurtVignette: boolean;
  paused: boolean;
  dead: boolean;
  buffChoices: BuffConfig[] | null;
  map: DungeonFloorMap;
  currentCol: number;
  currentRow: number;
}

export class Hud {
  private root: HTMLElement;
  private audio: AudioManager;
  private save: SaveManager;

  private hurtVignetteEl!: HTMLElement;
  private hpFill!: HTMLElement;
  private hpText!: HTMLElement;
  private armorFill!: HTMLElement;
  private armorText!: HTMLElement;
  private energyFill!: HTMLElement;
  private energyText!: HTMLElement;
  private currencyText!: HTMLElement;
  private scoreText!: HTMLElement;
  private comboBadge!: HTMLElement;
  private buffsStrip!: HTMLElement;

  private bossBar!: HTMLElement;
  private bossName!: HTMLElement;
  private bossPhase!: HTMLElement;
  private bossFill!: HTMLElement;
  private bossHpText!: HTMLElement;

  private roomBadge!: HTMLElement;
  private roomSub!: HTMLElement;
  private minimap!: MinimapRenderer;

  private weaponSlotsEl!: HTMLElement;
  private skillName!: HTMLElement;
  private skillStatus!: HTMLElement;

  private bannerEl!: HTMLElement;
  private bannerTimer = 0;

  private pauseOverlay!: HTMLElement;
  private pauseMuteBtn!: HTMLButtonElement;
  private pauseVolSlider!: HTMLInputElement;
  private pauseVolLabel!: HTMLElement;
  private deathOverlay!: HTMLElement;
  private deathStats!: HTMLElement;
  private buffOverlay!: HTMLElement;
  private buffChoicesGrid!: HTMLElement;

  private onResume: () => void;
  private onRestart: () => void;
  private onSelectWeapon: (slotIndex: number) => void;
  private onPickBuff: (buff: BuffConfig) => void;

  private lastWeaponSignature = '';
  private lastBuffSignature = '';
  private lastChoicesSignature = '';

  constructor(
    root: HTMLElement,
    audio: AudioManager,
    save: SaveManager,
    onResume: () => void,
    onRestart: () => void,
    onSelectWeapon: (slotIndex: number) => void,
    onPickBuff: (buff: BuffConfig) => void
  ) {
    this.root = root;
    this.audio = audio;
    this.save = save;
    this.onResume = onResume;
    this.onRestart = onRestart;
    this.onSelectWeapon = onSelectWeapon;
    this.onPickBuff = onPickBuff;
    this.mount();
  }

  public setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'block' : 'none';
    if (!visible) {
      this.pauseOverlay.classList.remove('visible');
      this.deathOverlay.classList.remove('visible');
      this.buffOverlay.classList.remove('visible');
      this.hurtVignetteEl.classList.remove('visible');
    } else {
      this.syncPauseAudioUi();
    }
  }

  private syncPauseAudioUi(): void {
    const pct = Math.round(this.audio.getVolume() * 100);
    this.pauseVolSlider.value = String(pct);
    this.pauseVolLabel.textContent = `${pct}%`;
    this.pauseMuteBtn.textContent = this.audio.isMuted() ? 'ÂM: TẮT' : 'ÂM: BẬT';
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="hud-hurt-vignette" id="hud-hurt-vignette"></div>

      <div class="hud-panel hud-top-left">
        <div class="hud-bar-row">
          <span class="hud-bar-label">HP</span>
          <div class="hud-bar-track">
            <div class="hud-bar-fill hp" id="hud-hp-fill"></div>
            <div class="hud-bar-text" id="hud-hp-text">0 / 0</div>
          </div>
        </div>
        <div class="hud-bar-row">
          <span class="hud-bar-label">ARM</span>
          <div class="hud-bar-track">
            <div class="hud-bar-fill armor" id="hud-armor-fill"></div>
            <div class="hud-bar-text" id="hud-armor-text">0 / 0</div>
          </div>
        </div>
        <div class="hud-bar-row">
          <span class="hud-bar-label">ENG</span>
          <div class="hud-bar-track">
            <div class="hud-bar-fill energy" id="hud-energy-fill"></div>
            <div class="hud-bar-text" id="hud-energy-text">0 / 0</div>
          </div>
        </div>
        <div class="hud-currency-row" id="hud-currency-text">COIN 0 | GEM 0</div>
        <div class="hud-score-row">
          <span id="hud-score-text">ĐIỂM 0</span>
          <span class="hud-combo-badge" id="hud-combo-badge">COMBO x2</span>
        </div>
      </div>

      <div class="hud-buffs-strip" id="hud-buffs-strip"></div>

      <div class="hud-panel hud-boss-bar" id="hud-boss-bar">
        <div class="hud-boss-header">
          <span id="hud-boss-name">BOSS</span>
          <span class="hud-boss-phase" id="hud-boss-phase">PHASE 1</span>
        </div>
        <div class="hud-boss-track">
          <div class="hud-boss-fill" id="hud-boss-fill"></div>
          <div class="hud-bar-text" id="hud-boss-hp-text">100 / 100</div>
        </div>
      </div>

      <div class="hud-panel hud-top-right">
        <div class="hud-room-badge" id="hud-room-badge">TẦNG 1</div>
        <div class="hud-sub" id="hud-room-sub">Quái: 0 | FPS: 60</div>
        <canvas id="hud-minimap" width="116" height="116"></canvas>
      </div>

      <div class="hud-panel hud-banner" id="hud-banner"></div>

      <div class="hud-bottom-left">
        <div class="hud-weapon-group" id="hud-weapon-slots"></div>
        <div class="hud-panel hud-skill-slot">
          <div class="hud-weapon-name" id="hud-skill-name">[SPACE] Skill</div>
          <div class="hud-skill-ready" id="hud-skill-status">SẴN SÀNG</div>
        </div>
      </div>

      <div class="hud-panel hud-controls-hint">
        WASD: Di chuyển | Chuột trái: Bắn | SPACE: Kỹ năng<br />
        Cuộn chuột / E: Đổi vũ khí & Tương tác | 1/2: Bình HP/ENG | ESC: Tạm dừng
      </div>

      <div class="hud-overlay" id="hud-buff-overlay">
        <div class="hud-panel hud-modal" style="max-width:580px;">
          <h2>TƯỢNG BUFF — CHỌN 1 TRONG 3</h2>
          <p>Chọn một sức mạnh vĩnh viễn cho lượt chơi này:</p>
          <div class="buff-choices-grid" id="hud-buff-choices"></div>
        </div>
      </div>

      <div class="hud-overlay" id="hud-pause-overlay">
        <div class="hud-panel hud-modal">
          <h2>TẠM DỪNG</h2>
          <p>Nhấn ESC hoặc bấm nút bên dưới để tiếp tục chiến đấu.</p>
          <div class="audio-control-row">
            <button class="pixel-btn compact" id="btn-pause-mute" type="button">ÂM: BẬT</button>
            <input class="audio-volume-slider" id="pause-volume-slider" type="range" min="0" max="100" value="70" />
            <span id="pause-volume-label">70%</span>
          </div>
          <button class="pixel-btn primary" id="btn-resume" type="button">Tiếp tục</button>
          <button class="pixel-btn" id="btn-pause-restart" type="button">Về Menu chính</button>
        </div>
      </div>

      <div class="hud-overlay" id="hud-death-overlay">
        <div class="hud-panel hud-modal">
          <h2>BẠN ĐÃ GỤC NGÃ</h2>
          <p id="hud-death-stats">Phòng đã qua: 0 | Quái đã diệt: 0</p>
          <button class="pixel-btn" id="btn-death-restart" type="button">Thử lại (Enter / R)</button>
        </div>
      </div>
    `;

    this.hurtVignetteEl = this.root.querySelector('#hud-hurt-vignette') as HTMLElement;
    this.hpFill = this.root.querySelector('#hud-hp-fill') as HTMLElement;
    this.hpText = this.root.querySelector('#hud-hp-text') as HTMLElement;
    this.armorFill = this.root.querySelector('#hud-armor-fill') as HTMLElement;
    this.armorText = this.root.querySelector('#hud-armor-text') as HTMLElement;
    this.energyFill = this.root.querySelector('#hud-energy-fill') as HTMLElement;
    this.energyText = this.root.querySelector('#hud-energy-text') as HTMLElement;
    this.currencyText = this.root.querySelector('#hud-currency-text') as HTMLElement;
    this.scoreText = this.root.querySelector('#hud-score-text') as HTMLElement;
    this.comboBadge = this.root.querySelector('#hud-combo-badge') as HTMLElement;
    this.buffsStrip = this.root.querySelector('#hud-buffs-strip') as HTMLElement;

    this.bossBar = this.root.querySelector('#hud-boss-bar') as HTMLElement;
    this.bossName = this.root.querySelector('#hud-boss-name') as HTMLElement;
    this.bossPhase = this.root.querySelector('#hud-boss-phase') as HTMLElement;
    this.bossFill = this.root.querySelector('#hud-boss-fill') as HTMLElement;
    this.bossHpText = this.root.querySelector('#hud-boss-hp-text') as HTMLElement;

    this.roomBadge = this.root.querySelector('#hud-room-badge') as HTMLElement;
    this.roomSub = this.root.querySelector('#hud-room-sub') as HTMLElement;
    const minimapCanvas = this.root.querySelector('#hud-minimap') as HTMLCanvasElement;
    this.minimap = new MinimapRenderer(minimapCanvas);

    this.weaponSlotsEl = this.root.querySelector('#hud-weapon-slots') as HTMLElement;
    this.skillName = this.root.querySelector('#hud-skill-name') as HTMLElement;
    this.skillStatus = this.root.querySelector('#hud-skill-status') as HTMLElement;

    this.bannerEl = this.root.querySelector('#hud-banner') as HTMLElement;
    this.pauseOverlay = this.root.querySelector('#hud-pause-overlay') as HTMLElement;
    this.pauseMuteBtn = this.root.querySelector('#btn-pause-mute') as HTMLButtonElement;
    this.pauseVolSlider = this.root.querySelector('#pause-volume-slider') as HTMLInputElement;
    this.pauseVolLabel = this.root.querySelector('#pause-volume-label') as HTMLElement;
    this.deathOverlay = this.root.querySelector('#hud-death-overlay') as HTMLElement;
    this.deathStats = this.root.querySelector('#hud-death-stats') as HTMLElement;
    this.buffOverlay = this.root.querySelector('#hud-buff-overlay') as HTMLElement;
    this.buffChoicesGrid = this.root.querySelector('#hud-buff-choices') as HTMLElement;

    this.root.querySelector('#btn-resume')?.addEventListener('click', () => this.onResume());
    this.root.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.onRestart());
    this.root.querySelector('#btn-death-restart')?.addEventListener('click', () => this.onRestart());

    this.pauseMuteBtn.addEventListener('click', () => {
      this.audio.unlock();
      const nextMuted = !this.audio.isMuted();
      this.audio.setMuted(nextMuted);
      this.save.setAudioSettings(this.audio.getVolume(), nextMuted);
      this.syncPauseAudioUi();
      if (!nextMuted) this.audio.play('ui_click');
    });

    this.pauseVolSlider.addEventListener('input', () => {
      this.audio.unlock();
      const vol = Number(this.pauseVolSlider.value) / 100;
      this.audio.setVolume(vol);
      this.save.setAudioSettings(vol, this.audio.isMuted());
      this.syncPauseAudioUi();
    });
  }

  public showBanner(message: string, duration = 2.4, danger = false): void {
    this.bannerEl.textContent = message;
    this.bannerEl.classList.toggle('danger', danger);
    this.bannerEl.classList.add('visible');
    this.bannerTimer = duration;
  }

  private renderWeaponSlots(player: Player): void {
    const sig = `${player.activeWeaponIndex}|${player.damageBonus}|${player.weapons.map((w) => w.id).join(',')}`;
    if (sig === this.lastWeaponSignature) return;
    this.lastWeaponSignature = sig;

    this.weaponSlotsEl.innerHTML = '';
    for (let i = 0; i < 2; i++) {
      const w = player.weapons[i];
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `hud-panel hud-weapon-slot ${i === player.activeWeaponIndex ? 'active' : ''}`;
      if (w) {
        const rarityColor = getRarityColor(w.rarity);
        const fx: string[] = [];
        if (w.bounces) fx.push('Nảy');
        if (w.pierce) fx.push('Xuyên');
        if (w.explosiveRadius) fx.push('Nổ');
        if (w.freezeDuration) fx.push('Băng');
        if (w.chainLightning) fx.push('Điện');
        const fxStr = fx.length > 0 ? ` · ${fx.join('/')}` : '';
        slot.innerHTML = `
          <div class="hud-weapon-name" style="color:${rarityColor}">[${i === 0 ? 'I' : 'II'}] ${w.name}</div>
          <div class="hud-weapon-meta">${getRarityLabelVi(w.rarity)} | DMG ${w.damage + player.damageBonus} | ENG ${w.energyCost}${fxStr}</div>
        `;
        slot.addEventListener('click', () => this.onSelectWeapon(i));
      } else {
        slot.innerHTML = `
          <div class="hud-weapon-name" style="color:#6c6486">[II] Ô trống</div>
          <div class="hud-weapon-meta">Nhặt vũ khí [E]</div>
        `;
      }
      this.weaponSlotsEl.appendChild(slot);
    }
  }

  private renderBuffPills(player: Player): void {
    const sig = player.buffs.map((b) => b.id).join(',');
    if (sig === this.lastBuffSignature) return;
    this.lastBuffSignature = sig;

    this.buffsStrip.innerHTML = '';
    for (const b of player.buffs) {
      const pill = document.createElement('span');
      pill.className = 'hud-buff-pill';
      pill.style.borderColor = b.color;
      pill.style.color = b.color;
      pill.textContent = b.name;
      this.buffsStrip.appendChild(pill);
    }
  }

  private renderBuffChoices(choices: BuffConfig[] | null): void {
    const sig = choices ? choices.map((c) => c.id).join('|') : '';
    this.buffOverlay.classList.toggle('visible', Boolean(choices && choices.length > 0));
    if (sig === this.lastChoicesSignature) return;
    this.lastChoicesSignature = sig;

    this.buffChoicesGrid.innerHTML = '';
    if (!choices) return;

    choices.forEach((buff, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buff-card-btn';
      btn.style.borderColor = buff.color;
      btn.innerHTML = `
        <div class="buff-card-title" style="color:${buff.color}">[${idx + 1}] ${buff.name}</div>
        <div class="buff-card-desc">${buff.description}</div>
      `;
      btn.addEventListener('click', () => this.onPickBuff(buff));
      this.buffChoicesGrid.appendChild(btn);
    });
  }

  public update(dt: number, state: HudState): void {
    const p = state.player;
    this.hurtVignetteEl.classList.toggle('visible', state.hurtVignette);

    const hpPct = (p.hp / Math.max(1, p.maxHp)) * 100;
    this.hpFill.style.width = `${hpPct}%`;
    this.hpText.textContent = `${p.hp} / ${p.maxHp}`;

    const totalArmor = p.armor + p.tempArmor;
    const armorCap = Math.max(1, p.maxArmor);
    const armorPct = Math.min(100, (totalArmor / armorCap) * 100);
    this.armorFill.style.width = `${armorPct}%`;
    this.armorFill.className = p.tempArmor > 0 ? 'hud-bar-fill armor-boost' : 'hud-bar-fill armor';
    this.armorText.textContent =
      p.tempArmor > 0 ? `${p.armor}+${p.tempArmor} / ${p.maxArmor}` : `${p.armor} / ${p.maxArmor}`;

    const engPct = (p.energy / Math.max(1, p.maxEnergy)) * 100;
    this.energyFill.style.width = `${engPct}%`;
    this.energyText.textContent = `${Math.floor(p.energy)} / ${p.maxEnergy}`;

    this.currencyText.innerHTML = `<span style="color:#ffd166">COIN ${p.coins}</span> · <span style="color:#c77dff">GEM ${p.gems}</span> · <span style="color:#ef476f">[1]HP:${p.hpPotions}</span> <span style="color:#4cc9f0">[2]EN:${p.energyPotions}</span>`;
    this.scoreText.textContent = `ĐIỂM ${state.score.toLocaleString('vi-VN')}`;
    this.comboBadge.classList.toggle('visible', state.combo >= 2);
    if (state.combo >= 2) {
      this.comboBadge.textContent = `COMBO x${state.combo}`;
    }

    const boss = state.boss;
    const showBoss = Boolean(boss && boss.isAlive);
    this.bossBar.classList.toggle('visible', showBoss);
    if (boss && boss.isAlive) {
      this.bossName.textContent = `${boss.config.name} · ${boss.config.biome}`;
      this.bossPhase.textContent =
        boss.phase === 3
          ? 'PHASE 3 (TUYỆT DIỆT)'
          : boss.phase === 2
            ? 'PHASE 2 (CUỒNG NỘ)'
            : 'PHASE 1';
      this.bossFill.style.width = `${(boss.hp / Math.max(1, boss.maxHp)) * 100}%`;
      this.bossHpText.textContent = `${boss.hp} / ${boss.maxHp}`;
    }

    this.roomBadge.textContent = `TẦNG ${state.floor} · ${state.roomLabel}`;
    this.roomBadge.style.color = state.roomCleared ? '#80ed99' : '#ffd166';
    this.roomSub.textContent = `SEED #${state.seed} | Quái: ${state.enemiesAlive} | ${state.fps} FPS`;
    this.minimap.render(state.map, state.currentCol, state.currentRow);

    this.renderWeaponSlots(p);
    this.renderBuffPills(p);
    this.renderBuffChoices(state.buffChoices);

    const skill = p.config.skill;
    this.skillName.textContent = `[SPACE] ${skill.name}`;
    if (p.skillActiveTimer > 0) {
      this.skillStatus.className = 'hud-skill-ready';
      this.skillStatus.textContent = `KÍCH HOẠT (${p.skillActiveTimer.toFixed(1)}s)`;
    } else if (p.skillCooldown > 0) {
      this.skillStatus.className = 'hud-skill-cd';
      this.skillStatus.textContent = `HỒI CHIÊU ${p.skillCooldown.toFixed(1)}s`;
    } else if (p.energy < skill.energyCost) {
      this.skillStatus.className = 'hud-skill-cd';
      this.skillStatus.textContent = `THIẾU ENG (${skill.energyCost})`;
    } else {
      this.skillStatus.className = 'hud-skill-ready';
      this.skillStatus.textContent = `SẴN SÀNG (-${skill.energyCost} ENG)`;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerEl.classList.remove('visible');
      }
    }

    const modalOpen = Boolean(state.buffChoices && state.buffChoices.length > 0);
    const shouldPauseShow = state.paused && !state.dead && !modalOpen;
    if (shouldPauseShow && !this.pauseOverlay.classList.contains('visible')) {
      this.syncPauseAudioUi();
    }
    this.pauseOverlay.classList.toggle('visible', shouldPauseShow);
    this.deathOverlay.classList.toggle('visible', state.dead);
    if (state.dead) {
      this.deathStats.textContent = `Tầng: ${state.floor} | Phòng đã clear: ${state.roomsClearedTotal} | Quái đã diệt: ${state.kills}`;
    }
  }
}
