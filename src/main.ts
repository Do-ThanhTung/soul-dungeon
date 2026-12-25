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
import { MenuScene } from './scenes/menu';
import { SelectScene } from './scenes/select';
import { Hud } from './ui/hud';
import { MobileControls } from './ui/mobileControls';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const screenRoot = document.getElementById('screen-root') as HTMLElement;
const mobileRoot = document.getElementById('mobile-controls') as HTMLElement;

const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) {
  throw new Error('Could not initialize 2D Canvas context');
}

const assets = new AssetManager();
const audio = new AudioManager();
const camera = new Camera();
const save = new SaveManager();
const input = new InputManager(canvas, () => audio.unlock());
new MobileControls(mobileRoot, input);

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
let gameOverScene: GameOverScene;

function switchScene(next: Scene): void {
  activeScene?.exit();
  activeScene = next;
  activeScene.enter();
}

const hud = new Hud(
  hudRoot,
  () => dungeonScene.resume(),
  () => switchScene(menuScene),
  (slotIndex) => dungeonScene.selectWeaponSlot(slotIndex),
  (buff) => dungeonScene.pickBuff(buff)
);
hud.setVisible(false);

const loop = new GameLoop(
  (dt) => activeScene.update(dt),
  () => activeScene.render(ctx, viewWidth, viewHeight)
);

menuScene = new MenuScene(screenRoot, save, audio, () => switchScene(selectScene));

selectScene = new SelectScene(
  screenRoot,
  assets,
  save,
  audio,
  (heroId, seed) => {
    dungeonScene.setRunConfig(heroId, seed);
    switchScene(dungeonScene);
  },
  () => switchScene(menuScene)
);

gameOverScene = new GameOverScene(
  screenRoot,
  save,
  audio,
  (heroId) => {
    dungeonScene.setRunConfig(heroId, generateRandomSeed());
    switchScene(dungeonScene);
  },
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
  }
);

switchScene(menuScene);
loop.start();
