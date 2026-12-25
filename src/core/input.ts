import type { Vec2 } from './types';

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();

  public mouseScreen: Vec2 = { x: 0, y: 0 };
  public mouseDown = false;
  public usingTouch = false;

  // Mobile virtual input state (updated via Pointer Events)
  public mobileMove: Vec2 = { x: 0, y: 0 };
  public mobileFire = false;

  private lastWheelSwapMs = 0;
  private canvas: HTMLCanvasElement;
  private onUserGesture?: () => void;

  constructor(canvas: HTMLCanvasElement, onUserGesture?: () => void) {
    this.canvas = canvas;
    this.onUserGesture = onUserGesture;
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 12) return;
    e.preventDefault();
    this.onUserGesture?.();
    const now = performance.now();
    if (now - this.lastWheelSwapMs < 120) return;
    this.lastWheelSwapMs = now;
    this.justPressed.add('WheelSwap');
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.onUserGesture?.();
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public clearAll(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.mobileFire = false;
    this.mobileMove.x = 0;
    this.mobileMove.y = 0;
  }

  private handleBlur = (): void => {
    this.clearAll();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.usingTouch = true;
      return;
    }
    this.usingTouch = false;
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreen.x = e.clientX - rect.left;
    this.mouseScreen.y = e.clientY - rect.top;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.onUserGesture?.();
    if (e.pointerType === 'touch') {
      this.usingTouch = true;
      return;
    }
    this.usingTouch = false;
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreen.x = e.clientX - rect.left;
    this.mouseScreen.y = e.clientY - rect.top;
    if (e.button === 0) {
      this.mouseDown = true;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch' && e.button === 0) {
      this.mouseDown = false;
    }
  };

  public triggerVirtualKey(code: string): void {
    this.onUserGesture?.();
    this.justPressed.add(code);
  }

  public getMoveVector(): Vec2 {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    if (Math.hypot(this.mobileMove.x, this.mobileMove.y) > 0.08) {
      x = this.mobileMove.x;
      y = this.mobileMove.y;
    } else if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  public isFiring(): boolean {
    return this.mouseDown || this.mobileFire;
  }

  public consumePress(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  public endFrame(): void {
    this.justPressed.clear();
  }
}
