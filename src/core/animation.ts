/**
 * animation.ts — Frame-based sprite animation system (Soul Knight style)
 * Drop-in module for soul-dungeon (TypeScript + Canvas 2D).
 *
 * Atlas format (public/assets/atlases/sk_<id>.atlas.json):
 * {
 *   "image": "sk_knight_sheet.png",
 *   "frameWidth": 38, "frameHeight": 38,
 *   "anchor": { "x": 19, "y": 37 },
 *   "animations": {
 *     "idle": { "frames": [0,1,2,3,4,5,6,7], "fps": 8, "loop": true },
 *     "run":  { "frames": [8,9,10,11,12,13,14,15], "fps": 14, "loop": true },
 *     "dead": { "frames": [16], "fps": 8, "loop": false }
 *   }
 * }
 * Frames are laid out on the sheet left-to-right, 8 cells per row.
 */

export interface FrameAnimDef {
  frames: number[];
  fps: number;
  loop: boolean;
}

export interface SheetAtlas {
  image: string;
  frameWidth: number;
  frameHeight: number;
  anchor?: { x: number; y: number };
  animations: Record<string, FrameAnimDef>;
}

const COLS_PER_ROW = 8;

export class AnimatedSheet {
  readonly atlas: SheetAtlas;
  readonly image: HTMLImageElement;

  private state = '';
  private time = 0;
  private framePos = 0;
  private ended = false;

  constructor(image: HTMLImageElement, atlas: SheetAtlas) {
    this.image = image;
    this.atlas = atlas;
    const first = Object.keys(atlas.animations)[0];
    if (first) this.play(first, true);
  }

  get current(): string {
    return this.state;
  }

  get finished(): boolean {
    return this.ended;
  }

  has(name: string): boolean {
    return !!this.atlas.animations[name];
  }

  /** Switch animation. No-op if already playing (unless restart=true). */
  play(name: string, restart = false): void {
    const a = this.atlas.animations[name];
    if (!a) return;
    if (name === this.state && !restart) return;
    this.state = name;
    this.time = 0;
    this.framePos = 0;
    this.ended = false;
  }

  /** Call once per frame with delta-time in seconds. */
  update(dt: number): void {
    const a = this.atlas.animations[this.state];
    if (!a || a.frames.length === 0) return;
    this.time += dt;
    const total = a.frames.length;
    const idx = Math.floor(this.time * a.fps);
    if (a.loop) {
      this.framePos = idx % total;
      this.ended = false;
    } else {
      this.framePos = Math.min(idx, total - 1);
      this.ended = idx >= total;
    }
  }

  /**
   * Draw the current frame with its anchor (bottom-center by default).
   * @param scale pixels-per-sheet-pixel. Soul Knight frames are ~34-48px;
   *              use 16 / atlas.frameWidth to match the old 16px sprites,
   *              or 0.55-0.65 if you want them bigger.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facingLeft = false,
    scale = 0.5
  ): void {
    const a = this.atlas.animations[this.state];
    if (!a || a.frames.length === 0) return;
    const f = a.frames[this.framePos] ?? a.frames[0];
    const fw = this.atlas.frameWidth;
    const fh = this.atlas.frameHeight;
    const cols = Math.max(1, Math.floor(this.image.width / fw)) || COLS_PER_ROW;
    const sx = (f % cols) * fw;
    const sy = Math.floor(f / cols) * fh;

    const ax = (this.atlas.anchor?.x ?? fw / 2) * scale;
    const ay = (this.atlas.anchor?.y ?? fh - 1) * scale;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(
      this.image,
      sx, sy, fw, fh,
      -ax, -ay, fw * scale, fh * scale
    );
    ctx.restore();
  }
}

export interface SheetSource {
  imageUrl: string;
  atlasUrl: string;
}

interface InlineAnimPackEntry {
  atlas: SheetAtlas;
  imageDataUri: string;
}

/**
 * Loads and caches animated sheets. Missing files are non-fatal:
 * load() resolves null and the game keeps using the old procedural sprite.
 */
export class AnimationBank {
  private sheets = new Map<string, AnimatedSheet>();
  private pending = new Map<string, Promise<AnimatedSheet | null>>();

  constructor(private readonly baseDir = '/assets') {}

  get(id: string): AnimatedSheet | undefined {
    return this.sheets.get(id);
  }

  async load(id: string): Promise<AnimatedSheet | null> {
    const cached = this.sheets.get(id);
    if (cached) return cached;
    const inflight = this.pending.get(id);
    if (inflight) return inflight;

    const job = (async () => {
      try {
        const inlinePack = (
          window as unknown as { __INLINE_ANIM_PACK__?: Record<string, InlineAnimPackEntry> }
        ).__INLINE_ANIM_PACK__;
        if (inlinePack && inlinePack[id]) {
          const entry = inlinePack[id];
          const image = await loadImage(entry.imageDataUri);
          if (!image || image.naturalWidth === 0) return null;
          const sheet = new AnimatedSheet(image, entry.atlas);
          this.sheets.set(id, sheet);
          return sheet;
        }

        const atlasUrl = `${this.baseDir}/atlases/sk_${id}.atlas.json`;
        const res = await fetch(atlasUrl);
        if (!res.ok) return null;
        const atlas = (await res.json()) as SheetAtlas;
        const imageUrl = `${this.baseDir}/sprites/${atlas.image}`;
        const image = await loadImage(imageUrl);
        if (!image || image.naturalWidth === 0) return null;
        const sheet = new AnimatedSheet(image, atlas);
        this.sheets.set(id, sheet);
        return sheet;
      } catch {
        return null;
      } finally {
        this.pending.delete(id);
      }
    })();

    this.pending.set(id, job);
    return job;
  }

  /** Fire-and-forget preload of many ids. */
  preload(ids: string[]): Promise<void> {
    return Promise.all(ids.map((id) => this.load(id))).then(() => undefined);
  }

  /** Convenience: pick the best available animation name. */
  static pickState(sheet: AnimatedSheet, wanted: string, fallback = 'idle'): string {
    if (sheet.has(wanted)) return wanted;
    return sheet.has(fallback) ? fallback : sheet.current;
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image load failed: ${url}`));
    img.src = url;
  });
}
