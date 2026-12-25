import { lerp } from './collision';
import type { Vec2 } from './types';

export class Camera {
  public x = 0;
  public y = 0;
  public scale = 3;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;

  private viewWidth = 800;
  private viewHeight = 600;

  public resize(viewWidth: number, viewHeight: number): void {
    this.viewWidth = Math.max(1, viewWidth);
    this.viewHeight = Math.max(1, viewHeight);
    // Pick an integer pixel scale so 16x16 tiles always stay crisp
    const targetWorldHeight = 240;
    const rawScale = Math.floor(this.viewHeight / targetWorldHeight);
    this.scale = Math.max(2, Math.min(5, rawScale));
  }

  public snapTo(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  public shake(intensity: number, duration = 0.16): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public update(dt: number, targetX: number, targetY: number): void {
    // Silky smooth camera lerp (Soul Knight feel, zero jitter)
    const smooth = 1 - Math.exp(-7.5 * dt);
    this.x = lerp(this.x, targetX, smooth);
    this.y = lerp(this.y, targetY, smooth);

    if (this.shakeTime > 0 && this.shakeIntensity > 0.05) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = Math.exp(-14 * dt);
      this.shakeOffsetX = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeOffsetY = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeIntensity *= decay;
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeIntensity = 0;
      this.shakeTime = 0;
    }
  }

  public applyTransform(ctx: CanvasRenderingContext2D): void {
    ctx.imageSmoothingEnabled = false;
    const halfW = this.viewWidth / 2;
    const halfH = this.viewHeight / 2;
    const camX = Math.round((this.x + this.shakeOffsetX) * this.scale);
    const camY = Math.round((this.y + this.shakeOffsetY) * this.scale);
    ctx.setTransform(
      this.scale,
      0,
      0,
      this.scale,
      Math.round(halfW) - camX,
      Math.round(halfH) - camY
    );
  }

  public screenToWorld(screenX: number, screenY: number): Vec2 {
    const halfW = this.viewWidth / 2;
    const halfH = this.viewHeight / 2;
    return {
      x: (screenX - halfW) / this.scale + this.x,
      y: (screenY - halfH) / this.scale + this.y
    };
  }
}
