import './style.css';
import { AssetManager } from './core/assets';
import { AudioManager } from './core/audio';
import { Camera } from './core/camera';
import { GameLoop } from './core/gameLoop';
import { InputManager } from './core/input';
import { generateRandomSeed } from './core/random';
import { SaveManager } from './core/save';
import type { Scene } from './core/types';
import { DungeonScene } from './scenes/dungeon';
import { GameOverScene, type RunSummary } from './scenes/gameover';
import { HubScene, type RunConfig } from './scenes/hub';
import { MenuScene } from './scenes/menu';
import { ModeSelectScene } from './scenes/modeSelect';
import { SelectScene } from './scenes/select';
import { Hud } from './ui/hud';
import { MobileControls } from './ui/mobileControls';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const screenRoot = document.getElementById('screen-root') as HTMLElement;
const mobileRoot = document.getElementById('mobile-controls') as HTMLElement;
const sceneFadeEl = document.getElementById('scene-fade') as HTMLElement | null;

const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) {
  throw new Error('Could not initialize 2D Canvas context');
}

const assets = new AssetManager();
const save = new SaveManager();
const audio = new AudioManager(save.data.audioVolume, save.data.audioMuted);
const camera = new Camera();
const input = new InputManager(canvas, () => audio.unlock());
const mobileControls = new MobileControls(mobileRoot, input);

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resizeCanvas(): void {
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = viewWidth;
  canvas.height = viewHeight;
  ctx!.imageSmoothingEnabled = false;
  camera.resize(viewWidth, viewHeight);
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

let activeScene: Scene;
let dungeonScene: DungeonScene;
let menuScene: MenuScene;
let selectScene: SelectScene;
let hubScene: HubScene;
let modeSelectScene: ModeSelectScene;
let gameOverScene: GameOverScene;
let fadeTimer: number | null = null;

function switchScene(next: Scene, withFade = true): void {
  if (fadeTimer !== null) {
    window.clearTimeout(fadeTimer);
    fadeTimer = null;
  }

  const performSwap = () => {
    activeScene?.exit();
    activeScene = next;
    activeScene.enter();
  };

  if (!withFade || !sceneFadeEl || !activeScene) {
    performSwap();
    return;
  }

  sceneFadeEl.classList.add('visible');
  fadeTimer = window.setTimeout(() => {
    performSwap();
    sceneFadeEl.classList.remove('visible');
    fadeTimer = null;
  }, 140);
}

const hud = new Hud(
  hudRoot,
  assets,
  audio,
  save,
  () => dungeonScene.resume(),
  () => switchScene(hubScene),
  (slotIndex) => dungeonScene.selectWeaponSlot(slotIndex),
  (buff) => dungeonScene.pickBuff(buff),
  (weapon) => dungeonScene.pickChestWeapon(weapon),
  () => dungeonScene.tryMergeWeapons()
);
hud.setVisible(false);

const loop = new GameLoop(
  (dt) => activeScene.update(dt),
  () => activeScene.render(ctx, viewWidth, viewHeight)
);

menuScene = new MenuScene(
  screenRoot,
  assets,
  save,
  audio,
  () => switchScene(selectScene),
  () => {
    modeSelectScene.setHubLoadoutBonus(undefined, 0);
    switchScene(modeSelectScene);
  }
);

selectScene = new SelectScene(
  screenRoot,
  assets,
  save,
  audio,
  (heroId, skinId) => {
    hubScene.setHero(heroId, skinId);
    switchScene(hubScene);
  },
  () => switchScene(menuScene)
);

modeSelectScene = new ModeSelectScene(
  screenRoot,
  assets,
  save,
  audio,
  (runConfig: RunConfig) => {
    dungeonScene.setRunConfig(runConfig);
    switchScene(dungeonScene);
  },
  () => switchScene(hubScene),
  () => switchScene(menuScene)
);

hubScene = new HubScene(
  screenRoot,
  assets,
  audio,
  camera,
  input,
  save,
  (bonusWeapon, bonusPotions) => {
    modeSelectScene.setHubLoadoutBonus(bonusWeapon, bonusPotions ?? 0);
    switchScene(modeSelectScene);
  },
  () => switchScene(selectScene),
  () => switchScene(menuScene),
  (active: boolean) => mobileControls.setActive(active)
);

gameOverScene = new GameOverScene(
  screenRoot,
  save,
  audio,
  (summary: RunSummary) => {
    const baseCfg = summary.lastRunConfig;
    const hid = baseCfg?.heroId ?? summary.heroId;
    dungeonScene.setRunConfig({
      heroId: hid,
      skinId: baseCfg?.skinId ?? save.getSelectedSkinId(hid),
      skillIndex: baseCfg?.skillIndex ?? save.getSelectedSkillIndex(hid),
      petId: baseCfg?.petId ?? save.data.selectedPetId,
      petSkinId: baseCfg?.petSkinId ?? save.getSelectedPetSkinId(save.data.selectedPetId),
      mechId: save.data.selectedMechId,
      mountId: save.data.selectedMountId,
      modeId: baseCfg?.modeId ?? 'classic',
      seed: generateRandomSeed(),
      modifiers: baseCfg?.modifiers ?? []
    });
    switchScene(dungeonScene);
  },
  () => switchScene(hubScene),
  () => switchScene(menuScene)
);

dungeonScene = new DungeonScene(
  assets,
  audio,
  camera,
  input,
  hud,
  save,
  () => loop.currentFps,
  (summary: RunSummary) => {
    gameOverScene.setSummary(summary);
    switchScene(gameOverScene);
  },
  (active: boolean) => mobileControls.setActive(active),
  (ratio: number, secLeft: number) => mobileControls.setSkillCooldown(ratio, secLeft)
);

window.addEventListener('beforeunload', () => {
  loop.stop();
  input.destroy();
  mobileControls.destroy();
  audio.destroy();
  window.removeEventListener('resize', resizeCanvas);
});

switchScene(menuScene, false);
loop.start();
