import type { AudioManager } from '../core/audio';
import type { SaveManager } from '../core/save';
import type { Scene } from '../core/types';
import type { RunConfig } from './hub';
import { renderAnimatedDungeonBackdrop } from './menu';

export interface RunSummary {
  victory: boolean;
  heroId: string;
  heroName: string;
  modeId: string;
  modeName: string;
  floor: number;
  roomsCleared: number;
  kills: number;
  gemsEarned: number;
  score: number;
  maxCombo: number;
  leaderboardRank: number;
  unlockedAchievements: string[];
  lastRunConfig?: RunConfig;
}

export class GameOverScene implements Scene {
  private readonly uiRoot: HTMLElement;
  private readonly save: SaveManager;
  private readonly audio: AudioManager;
  private readonly onReplay: (summary: RunSummary) => void;
  private readonly onReturnHub: () => void;
  private readonly onReturnMenu: () => void;

  private summary: RunSummary = {
    victory: false,
    heroId: 'knight',
    heroName: 'Hiệp Sĩ',
    modeId: 'classic',
    modeName: 'Classic',
    floor: 1,
    roomsCleared: 0,
    kills: 0,
    gemsEarned: 0,
    score: 0,
    maxCombo: 0,
    leaderboardRank: 0,
    unlockedAchievements: []
  };
  private bgTime = 0;

  constructor(
    uiRoot: HTMLElement,
    save: SaveManager,
    audio: AudioManager,
    onReplay: (summary: RunSummary) => void,
    onReturnHub: () => void,
    onReturnMenu: () => void
  ) {
    this.uiRoot = uiRoot;
    this.save = save;
    this.audio = audio;
    this.onReplay = onReplay;
    this.onReturnHub = onReturnHub;
    this.onReturnMenu = onReturnMenu;
  }

  public setSummary(summary: RunSummary): void {
    this.summary = summary;
  }

  public enter(): void {
    this.audio.setBgm('menu');
    const s = this.summary;
    const heading = s.victory ? 'CHIẾN THẮNG HẦM NGỤC!' : 'GAME OVER';
    const headColor = s.victory ? '#80ed99' : '#ef476f';
    const rankStr = s.leaderboardRank > 0 ? ` · Hạng #${s.leaderboardRank} BXH` : '';
    const achBox =
      s.unlockedAchievements.length > 0
        ? `<div class="go-achievements-box"><strong>THÀNH TỰU MỚI:</strong><br/>${s.unlockedAchievements.join('<br/>')}</div>`
        : '';

    this.uiRoot.innerHTML = `
      <div class="screen-overlay">
        <div class="hud-panel gameover-container">
          <h1 style="color:${headColor};font-size:24px;letter-spacing:2px;">${heading}</h1>
          <div style="font-size:12px;color:#ffd166;margin-bottom:8px;">Chế độ: <strong>${s.modeName}</strong></div>
          <div class="gameover-grid">
            <div class="go-stat"><span>Điểm số${rankStr}</span><strong style="color:#ffd166">${s.score.toLocaleString('vi-VN')}</strong></div>
            <div class="go-stat"><span>Combo tối đa</span><strong style="color:#ff8fa3">x${s.maxCombo}</strong></div>
            <div class="go-stat"><span>Nhân vật</span><strong>${s.heroName}</strong></div>
            <div class="go-stat"><span>Tầng đạt được</span><strong>Tầng ${s.floor}</strong></div>
            <div class="go-stat"><span>Số phòng đã clear</span><strong>${s.roomsCleared}</strong></div>
            <div class="go-stat"><span>Số quái đã diệt</span><strong>${s.kills}</strong></div>
            <div class="go-stat"><span>Gem nhận được</span><strong style="color:#c77dff">+${s.gemsEarned} GEM</strong></div>
            <div class="go-stat"><span>Tổng Gem hiện có</span><strong style="color:#80ed99">${this.save.data.gems} GEM</strong></div>
          </div>
          ${achBox}
          <div class="select-footer">
            <button class="pixel-btn" id="btn-go-menu" type="button">Menu chính</button>
            <button class="pixel-btn" id="btn-go-hub" type="button">Về Sảnh</button>
            <button class="pixel-btn primary" id="btn-go-replay" type="button">Chơi lại ngay</button>
          </div>
        </div>
      </div>
    `;

    this.uiRoot.querySelector('#btn-go-menu')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onReturnMenu();
    });
    this.uiRoot.querySelector('#btn-go-hub')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.onReturnHub();
    });
    this.uiRoot.querySelector('#btn-go-replay')?.addEventListener('click', () => {
      this.audio.play('enter_dungeon');
      this.onReplay(this.summary);
    });
  }

  public exit(): void {
    this.uiRoot.innerHTML = '';
  }

  public update(dt: number): void {
    this.bgTime += dt;
  }

  public render(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
    renderAnimatedDungeonBackdrop(ctx, viewWidth, viewHeight, this.bgTime);
  }
}
