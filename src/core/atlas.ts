/**
 * Shared Soul Knight 8.9.0 Atlas Loader & Renderer (src/core/atlas.ts)
 *
 * Reads extracted Unity sprite-sheet atlases (.json + .png):
 *  - caches loaded atlases by normalized URL (zero per-frame reloading)
 *  - renders characters centered horizontally in Unity cell [x0..x0+wx]
 *    with feet aligned to the bottom of cell [y0..y0+wy]
 *  - indexes auxiliary `__*` skill effect frames (shield, ball, skill_0..2_effect)
 */

export interface AtlasTextureMeta {
  file: string;
  size: [number, number];
  texture: string;
}

export interface AtlasFrame {
  tex: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  x0: number;
  y0: number;
  wx: number;
  wy: number;
}

export interface AtlasClipMeta {
  name: string;
  len: number;
  rate: number;
}

export interface RawAtlasJson {
  group?: string;
  stem?: string;
  textures: AtlasTextureMeta[];
  frames: Record<string, AtlasFrame>;
  clips?: AtlasClipMeta[];
}

export type EffectGroupKey = 'shield' | 'ball' | 'skill0' | 'skill1' | 'skill2' | 'generic';

export interface LoadedAtlas {
  url: string;
  baseDir: string;
  group: string;
  stem: string;
  textures: Map<string, HTMLImageElement>;
  textureMeta: Map<string, AtlasTextureMeta>;
  frames: Record<string, AtlasFrame>;
  clips: AtlasClipMeta[];
  mainTexFile: string | null;
  cellWidth: number;
  cellHeight: number;
  primaryFrame: string | null;
  idleFrames: string[];
  runFrames: string[];
  deadFrames: string[];
  skillFrames: string[];
  effectGroups: Record<EffectGroupKey, string[]>;
}

const AUX_EFFECT_RE =
  /(?:^|[_.\s-])(effect|effects|skill|skill0|skill1|skill2|skill3|ball|shield|bullet|particle|circle|thunder|mask|shadow|shadow4|shadow5|statement|exit|push_off|push_off1|prepare|kick|kick3_rotate|boom|idle_long|long_idle|color_egg|horse|aura|slash|wave|beam|fire|gunfire|smoke|glow|noise|trail|hand|weapon|weapon2|blade|sword|bow|staff|dagger|warning|summon|token|star|ring|light|spark|shock|explode|blast|blast0|blast1|blast2|blast3|line|arrow|target|icon|buff|hat|collect|mark|dark|top)(?:$|[_.\s-\d])/i;

const atlasCache = new Map<string, LoadedAtlas>();
const inflightCache = new Map<string, Promise<LoadedAtlas | null>>();
const failedUrls = new Set<string>();
const pendingTexLoads = new Map<string, Promise<HTMLImageElement | null>>();

let sharedFlashCanvas: HTMLCanvasElement | null = null;
let sharedFlashCtx: CanvasRenderingContext2D | null = null;

export function normalizeAtlasUrl(url: string): string {
  const clean = url.trim().replace(/\\/g, '/');
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
    return clean;
  }
  if (clean.startsWith('./assets/') || clean.startsWith('/assets/')) {
    return clean.startsWith('/') ? `.${clean}` : clean;
  }
  if (clean.startsWith('assets/')) {
    return `./${clean}`;
  }
  return `./assets/${clean.replace(/^\.?\//, '')}`;
}

interface InlineAtlasRegistry {
  strictOffline?: boolean;
  atlases: Record<string, RawAtlasJson>;
  textures: Record<string, string>;
}

function getInlineRegistry(): InlineAtlasRegistry | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { __INLINE_ATLAS_PACK__?: InlineAtlasRegistry }).__INLINE_ATLAS_PACK__;
}

function isStrictOfflineMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location?.protocol === 'file:') return true;
  return Boolean(getInlineRegistry()?.strictOffline);
}

function resolveInlineTexture(src: string): string | undefined {
  const reg = getInlineRegistry();
  if (!reg?.textures) return undefined;
  if (reg.textures[src]) return reg.textures[src];
  try {
    const decoded = decodeURIComponent(src);
    if (reg.textures[decoded]) return reg.textures[decoded];
  } catch {
    // ignore malformed URI sequence
  }
  return undefined;
}

function dirnameUrl(url: string): string {
  const idx = url.lastIndexOf('/');
  return idx >= 0 ? url.slice(0, idx) : '.';
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  const existing = pendingTexLoads.get(src);
  if (existing) return existing;

  const inlineUri = resolveInlineTexture(src);
  if (!inlineUri && isStrictOfflineMode()) {
    return Promise.resolve(null);
  }

  const actualSrc = inlineUri ?? src;
  const job = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => {
      pendingTexLoads.delete(src);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      pendingTexLoads.delete(src);
      resolve(null);
    };
    img.src = actualSrc;
  });
  pendingTexLoads.set(src, job);
  return job;
}

function extractTrailingIndex(name: string): number {
  const m = name.match(/_(\d+)$/);
  return m ? parseInt(m[1], 10) : -1;
}

function chooseMainTexture(
  raw: RawAtlasJson,
  framesByTex: Map<string, Array<[string, AtlasFrame]>>,
  urlHint: string
): AtlasTextureMeta | null {
  if (!raw.textures || raw.textures.length === 0) return null;
  if (raw.textures.length === 1) return raw.textures[0];

  // Extract character / mount / pet folder or stem hint from URL
  const parts = urlHint.split('/');
  const folderHint = (parts.length >= 2 ? parts[parts.length - 2] : '').toLowerCase();
  const stemMatch = (raw.stem || parts[parts.length - 1] || '').match(/(\d+)/);
  const skinIdx = stemMatch ? stemMatch[1] : '';

  let best: AtlasTextureMeta | null = null;
  let bestScore = -1e9;

  for (const t of raw.textures) {
    const list = framesByTex.get(t.file) ?? [];
    if (list.length === 0) continue;

    let score = 0;
    const tlow = (t.texture || '').toLowerCase();
    const tclean = tlow.replace(/[_\s-]/g, '');
    const dclean = folderHint.replace(/[_\s-]/g, '');

    if (skinIdx && tlow === `${folderHint}_${skinIdx}`) {
      score += 140;
    } else if (folderHint && new RegExp(`^${folderHint}_\\d+$`).test(tlow)) {
      score += 120;
    } else if (dclean && tclean.startsWith(dclean) && !AUX_EFFECT_RE.test(tlow.slice(folderHint.length))) {
      score += 95;
    }

    if (/(?:^|_)(body|sprite)(?:$|_)/i.test(tlow)) {
      score += 65;
    }

    if (!AUX_EFFECT_RE.test(tlow)) {
      score += 50;
    } else {
      score -= 85;
    }

    if (t.size && t.size[0] === 320 && t.size[1] === 120) {
      score += 55;
    }

    if (list.length >= 15 && list.length <= 36) {
      score += 38;
    } else if (list.length >= 6 && list.length <= 68) {
      score += 24;
    } else if (list.length >= 2) {
      score += 12;
    } else {
      score -= 35;
    }

    const f0 = list[0][1];
    if (f0.wx >= 24 && f0.wx <= 64 && f0.wy >= 24 && f0.wy <= 64) {
      score += 12;
    }

    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }

  return best ?? raw.textures[0];
}

function buildAnimSequences(
  raw: RawAtlasJson,
  mainTex: AtlasTextureMeta | null,
  framesByTex: Map<string, Array<[string, AtlasFrame]>>
): {
  primaryFrame: string | null;
  cellWidth: number;
  cellHeight: number;
  idleFrames: string[];
  runFrames: string[];
  deadFrames: string[];
  skillFrames: string[];
  effectGroups: Record<EffectGroupKey, string[]>;
} {
  const effectGroups: Record<EffectGroupKey, string[]> = {
    shield: [],
    ball: [],
    skill0: [],
    skill1: [],
    skill2: [],
    generic: []
  };

  // Index auxiliary / effect frames across ALL textures in the atlas
  const allEntries = Object.entries(raw.frames || {});
  const sortedAll = [...allEntries].sort((a, b) => {
    if (a[1].tex !== b[1].tex) return a[1].tex.localeCompare(b[1].tex);
    const ia = extractTrailingIndex(a[0]);
    const ib = extractTrailingIndex(b[0]);
    if (ia >= 0 && ib >= 0 && ia !== ib) return ia - ib;
    if (b[1].y0 !== a[1].y0) return b[1].y0 - a[1].y0;
    return a[1].x0 - b[1].x0;
  });

  for (const [fname, fr] of sortedAll) {
    const key = `${fr.tex}::${fname}`.toLowerCase();
    const isAuxTex = mainTex ? fr.tex !== mainTex.file : false;
    if (!isAuxTex && !AUX_EFFECT_RE.test(fname)) continue;
    if (/shadow|mask|lock|noise|line|top|dark/i.test(key)) continue;

    if (/shield/i.test(key)) {
      effectGroups.shield.push(fname);
    } else if (/ball|orb/i.test(key)) {
      effectGroups.ball.push(fname);
    } else if (/skill_?0/i.test(key)) {
      effectGroups.skill0.push(fname);
    } else if (/skill_?1/i.test(key)) {
      effectGroups.skill1.push(fname);
    } else if (/skill_?2/i.test(key)) {
      effectGroups.skill2.push(fname);
    } else if (/effect|thunder|circle|slash|wave|blast|explode|aura|fire|star/i.test(key)) {
      effectGroups.generic.push(fname);
    }
  }

  const mainEntries = mainTex ? framesByTex.get(mainTex.file) ?? allEntries : allEntries;
  if (mainEntries.length === 0) {
    return {
      primaryFrame: null,
      cellWidth: 40,
      cellHeight: 40,
      idleFrames: [],
      runFrames: [],
      deadFrames: [],
      skillFrames: [],
      effectGroups
    };
  }

  // Sort main body frames by trailing numeric index if uniform, otherwise by Unity row (y0 desc, x0 asc)
  const ordered = [...mainEntries].sort((a, b) => {
    const ia = extractTrailingIndex(a[0]);
    const ib = extractTrailingIndex(b[0]);
    const prefixA = a[0].replace(/_\d+$/, '');
    const prefixB = b[0].replace(/_\d+$/, '');
    if (prefixA === prefixB && ia >= 0 && ib >= 0 && ia !== ib) {
      return ia - ib;
    }
    if (Math.abs(b[1].y0 - a[1].y0) > 2) {
      return b[1].y0 - a[1].y0;
    }
    return a[1].x0 - b[1].x0;
  });

  const names = ordered.map(([k]) => k);
  const f0 = ordered[0][1];
  const cellWidth = f0.wx > 0 ? f0.wx : f0.w || 40;
  const cellHeight = f0.wy > 0 ? f0.wy : f0.h || 40;

  // Check explicit named idle/run/move/dead frames first
  const namedIdle = names.filter((n) => /(?:^|_)idle(?:_|\d|$)/i.test(n) && !/idle_long|long_idle/i.test(n));
  const namedRun = names.filter((n) => /(?:^|_)(?:run|move)(?:_|\d|$)/i.test(n));
  const namedDead = names.filter((n) => /(?:^|_)dead(?:_|\d|$)/i.test(n));
  const namedSkill = names.filter((n) => /(?:^|_)(?:skill|atk|attack)(?:_|\d|$)/i.test(n));

  if (namedIdle.length > 0 && namedRun.length > 0) {
    return {
      primaryFrame: namedIdle[0],
      cellWidth,
      cellHeight,
      idleFrames: namedIdle,
      runFrames: namedRun,
      deadFrames: namedDead.length > 0 ? namedDead : [namedIdle[namedIdle.length - 1]],
      skillFrames: namedSkill,
      effectGroups
    };
  }

  const n = names.length;
  if (n === 1) {
    return {
      primaryFrame: names[0],
      cellWidth,
      cellHeight,
      idleFrames: [names[0]],
      runFrames: [names[0]],
      deadFrames: [names[0]],
      skillFrames: [],
      effectGroups
    };
  }

  if (n === 2) {
    return {
      primaryFrame: names[0],
      cellWidth,
      cellHeight,
      idleFrames: [names[0]],
      runFrames: [names[0]],
      deadFrames: [names[1]],
      skillFrames: [],
      effectGroups
    };
  }

  if (n === 3) {
    return {
      primaryFrame: names[0],
      cellWidth,
      cellHeight,
      idleFrames: [names[0]],
      runFrames: [names[0], names[1]],
      deadFrames: [names[2]],
      skillFrames: [],
      effectGroups
    };
  }

  // Standard Soul Knight 8+8+1 character layout (17+ frames on 8-column grid)
  if (n >= 17) {
    return {
      primaryFrame: names[0],
      cellWidth,
      cellHeight,
      idleFrames: names.slice(0, 8),
      runFrames: names.slice(8, 16),
      deadFrames: [names[16]],
      skillFrames: n > 17 ? names.slice(17) : [],
      effectGroups
    };
  }

  // Group by Unity row y0 (descending = top row first) for 4..16 frame sheets (mounts, pets, compact skins)
  const rows: string[][] = [];
  let lastY0 = Infinity;
  for (const [fname, fr] of ordered) {
    if (rows.length === 0 || Math.abs(fr.y0 - lastY0) > 4) {
      rows.push([fname]);
      lastY0 = fr.y0;
    } else {
      rows[rows.length - 1].push(fname);
    }
  }

  if (rows.length >= 3) {
    return {
      primaryFrame: rows[0][0],
      cellWidth,
      cellHeight,
      idleFrames: rows[0],
      runFrames: rows[1],
      deadFrames: [rows[2][0]],
      skillFrames: rows.length > 3 ? rows.slice(3).flat() : [],
      effectGroups
    };
  }

  if (rows.length === 2) {
    const r0 = rows[0];
    const r1 = rows[1];
    if (r1.length === 1 && r0.length >= 4) {
      const half = Math.floor(r0.length / 2);
      return {
        primaryFrame: r0[0],
        cellWidth,
        cellHeight,
        idleFrames: r0.slice(0, half),
        runFrames: r0.slice(half),
        deadFrames: r1,
        skillFrames: [],
        effectGroups
      };
    }
    return {
      primaryFrame: r0[0],
      cellWidth,
      cellHeight,
      idleFrames: r0,
      runFrames: r1,
      deadFrames: [r1[r1.length - 1]],
      skillFrames: [],
      effectGroups
    };
  }

  const half = Math.max(1, Math.floor(n / 2));
  return {
    primaryFrame: names[0],
    cellWidth,
    cellHeight,
    idleFrames: names.slice(0, half),
    runFrames: names.slice(half),
    deadFrames: [names[n - 1]],
    skillFrames: [],
    effectGroups
  };
}

/**
 * Loads and caches a Soul Knight .json atlas and its primary PNG texture(s).
 * Auxiliary `__*` skill effect PNGs are loaded lazily on demand or via preloadAtlasEffects().
 */
export async function loadAtlas(
  rawUrl: string,
  options?: { eagerEffects?: boolean; requiredFrame?: string }
): Promise<LoadedAtlas | null> {
  const url = normalizeAtlasUrl(rawUrl);
  const cached = atlasCache.get(url);
  if (cached) {
    if (options?.requiredFrame) {
      const rf = cached.frames[options.requiredFrame];
      if (rf && !cached.textures.has(rf.tex)) {
        const img = await loadImageElement(`${cached.baseDir}/${encodeURIComponent(rf.tex)}`);
        if (img) cached.textures.set(rf.tex, img);
      }
    }
    if (options?.eagerEffects) {
      void preloadAtlasEffects(cached);
    }
    return cached;
  }

  if (failedUrls.has(url)) return null;

  const inflight = inflightCache.get(url);
  if (inflight) return inflight;

  const job = (async (): Promise<LoadedAtlas | null> => {
    try {
      const inlineReg = getInlineRegistry();
      let raw: RawAtlasJson | undefined = inlineReg?.atlases?.[url];
      if (!raw) {
        if (isStrictOfflineMode()) {
          failedUrls.add(url);
          return null;
        }
        const res = await fetch(url);
        if (!res.ok) {
          failedUrls.add(url);
          return null;
        }
        raw = (await res.json()) as RawAtlasJson;
      }
      if (!raw || !raw.frames || !raw.textures || raw.textures.length === 0) {
        failedUrls.add(url);
        return null;
      }

      const baseDir = dirnameUrl(url);
      const textureMeta = new Map<string, AtlasTextureMeta>();
      for (const tm of raw.textures) {
        textureMeta.set(tm.file, tm);
      }

      const framesByTex = new Map<string, Array<[string, AtlasFrame]>>();
      for (const [fname, fr] of Object.entries(raw.frames)) {
        let arr = framesByTex.get(fr.tex);
        if (!arr) {
          arr = [];
          framesByTex.set(fr.tex, arr);
        }
        arr.push([fname, fr]);
      }

      const mainTex = chooseMainTexture(raw, framesByTex, url);
      const seq = buildAnimSequences(raw, mainTex, framesByTex);

      const filesToLoad = new Set<string>();
      if (mainTex) filesToLoad.add(mainTex.file);
      if (seq.primaryFrame && raw.frames[seq.primaryFrame]) {
        filesToLoad.add(raw.frames[seq.primaryFrame].tex);
      }
      if (options?.requiredFrame && raw.frames[options.requiredFrame]) {
        filesToLoad.add(raw.frames[options.requiredFrame].tex);
      }
      if (options?.eagerEffects || raw.textures.length <= 3) {
        for (const tm of raw.textures) filesToLoad.add(tm.file);
      }

      const textures = new Map<string, HTMLImageElement>();
      await Promise.all(
        Array.from(filesToLoad).map(async (file) => {
          const img = await loadImageElement(`${baseDir}/${encodeURIComponent(file)}`);
          if (img) textures.set(file, img);
        })
      );

      if (textures.size === 0) {
        failedUrls.add(url);
        return null;
      }

      const loaded: LoadedAtlas = {
        url,
        baseDir,
        group: raw.group ?? '',
        stem: raw.stem ?? '',
        textures,
        textureMeta,
        frames: raw.frames,
        clips: raw.clips ?? [],
        mainTexFile: mainTex?.file ?? null,
        cellWidth: seq.cellWidth,
        cellHeight: seq.cellHeight,
        primaryFrame: seq.primaryFrame,
        idleFrames: seq.idleFrames,
        runFrames: seq.runFrames,
        deadFrames: seq.deadFrames,
        skillFrames: seq.skillFrames,
        effectGroups: seq.effectGroups
      };

      atlasCache.set(url, loaded);
      if (options?.eagerEffects) {
        void preloadAtlasEffects(loaded);
      }
      return loaded;
    } catch {
      failedUrls.add(url);
      return null;
    } finally {
      inflightCache.delete(url);
    }
  })();

  inflightCache.set(url, job);
  return job;
}

export function getCachedAtlas(rawUrl: string): LoadedAtlas | undefined {
  return atlasCache.get(normalizeAtlasUrl(rawUrl));
}

/**
 * Synchronous non-blocking accessor for 60 FPS render loops:
 * returns the cached LoadedAtlas if ready, or triggers a single background load and returns undefined.
 */
export function requestAtlas(
  rawUrl: string,
  options?: { eagerEffects?: boolean; requiredFrame?: string }
): LoadedAtlas | undefined {
  const url = normalizeAtlasUrl(rawUrl);
  const cached = atlasCache.get(url);
  if (cached) {
    if (options?.requiredFrame) {
      const rf = cached.frames[options.requiredFrame];
      if (rf && !cached.textures.has(rf.tex)) {
        ensureAtlasTexture(cached, rf.tex);
      }
    }
    return cached;
  }
  if (!failedUrls.has(url) && !inflightCache.has(url)) {
    void loadAtlas(url, options);
  }
  return undefined;
}

export function ensureAtlasTexture(atlas: LoadedAtlas, texFile: string): HTMLImageElement | undefined {
  const existing = atlas.textures.get(texFile);
  if (existing) return existing;
  const src = `${atlas.baseDir}/${encodeURIComponent(texFile)}`;
  if (!pendingTexLoads.has(src)) {
    void loadImageElement(src).then((img) => {
      if (img) atlas.textures.set(texFile, img);
    });
  }
  return undefined;
}

export async function preloadAtlasEffects(atlas: LoadedAtlas): Promise<void> {
  const missing: string[] = [];
  for (const file of atlas.textureMeta.keys()) {
    if (!atlas.textures.has(file)) missing.push(file);
  }
  if (missing.length === 0) return;
  await Promise.all(
    missing.map(async (file) => {
      const img = await loadImageElement(`${atlas.baseDir}/${encodeURIComponent(file)}`);
      if (img) atlas.textures.set(file, img);
    })
  );
}

export function pickAtlasAnimFrame(
  atlas: LoadedAtlas,
  state: 'idle' | 'run' | 'dead' | 'skill',
  timeSec: number,
  fps?: number
): string | null {
  let list: string[];
  let rate: number;
  switch (state) {
    case 'dead':
      list = atlas.deadFrames;
      rate = fps ?? 8;
      break;
    case 'skill':
      list = atlas.skillFrames.length > 0 ? atlas.skillFrames : atlas.runFrames;
      rate = fps ?? 14;
      break;
    case 'run':
      list = atlas.runFrames.length > 0 ? atlas.runFrames : atlas.idleFrames;
      rate = fps ?? 14;
      break;
    default:
      list = atlas.idleFrames;
      rate = fps ?? 8;
      break;
  }
  if (list.length === 0) return atlas.primaryFrame;
  if (state === 'dead') return list[Math.min(list.length - 1, Math.floor(timeSec * rate))];
  const idx = Math.floor(Math.max(0, timeSec) * rate) % list.length;
  return list[idx];
}

export function pickAtlasEffectFrame(
  atlas: LoadedAtlas,
  preferred: EffectGroupKey[],
  timeSec: number,
  fps = 14
): string | null {
  for (const key of preferred) {
    const group = atlas.effectGroups[key];
    if (group && group.length > 0) {
      const idx = Math.floor(Math.max(0, timeSec) * fps) % group.length;
      return group[idx];
    }
  }
  return null;
}

/**
 * Draws an atlas frame anchored at the character's ground foot position (destX, destY):
 *  - horizontally centered in the Unity cell [x0 .. x0 + wx]
 *  - feet touching the bottom of the Unity cell [y0 .. y0 + wy]
 */
export function drawAtlasFrame(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedAtlas,
  frameName: string,
  destX: number,
  destY: number,
  scale = 0.55,
  facingLeft = false
): boolean {
  const f = atlas.frames[frameName];
  if (!f) return false;
  const tex = ensureAtlasTexture(atlas, f.tex);
  if (!tex) return false;

  const meta = atlas.textureMeta.get(f.tex);
  const texH = meta?.size?.[1] ?? (tex.naturalHeight || f.y + f.h);

  const cellCenterX = f.x0 + f.wx * 0.5;
  const cellBottomY = texH - f.y0;
  const dx = (f.x - cellCenterX) * scale;
  const dy = (f.y - cellBottomY) * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(destX), Math.round(destY));
  if (facingLeft) ctx.scale(-1, 1);
  ctx.drawImage(tex, f.x, f.y, f.w, f.h, dx, dy, f.w * scale, f.h * scale);
  ctx.restore();
  return true;
}

/**
 * Draws a crisp white hit-flash silhouette matching the exact trimmed atlas frame (zero per-frame allocations).
 */
export function drawAtlasWhiteFlash(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedAtlas,
  frameName: string,
  destX: number,
  destY: number,
  scale = 0.55,
  facingLeft = false,
  alpha = 0.85
): void {
  const f = atlas.frames[frameName];
  if (!f) return;
  const tex = atlas.textures.get(f.tex);
  if (!tex) return;

  if (!sharedFlashCanvas) {
    sharedFlashCanvas = document.createElement('canvas');
    sharedFlashCanvas.width = 128;
    sharedFlashCanvas.height = 128;
    sharedFlashCtx = sharedFlashCanvas.getContext('2d');
  }
  const fctx = sharedFlashCtx;
  if (!fctx || !sharedFlashCanvas) return;

  if (sharedFlashCanvas.width < f.w || sharedFlashCanvas.height < f.h) {
    sharedFlashCanvas.width = Math.max(128, f.w);
    sharedFlashCanvas.height = Math.max(128, f.h);
  }

  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.clearRect(0, 0, f.w + 2, f.h + 2);
  fctx.globalCompositeOperation = 'source-over';
  fctx.imageSmoothingEnabled = false;
  fctx.drawImage(tex, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
  fctx.globalCompositeOperation = 'source-atop';
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, f.w, f.h);
  fctx.globalCompositeOperation = 'source-over';

  const meta = atlas.textureMeta.get(f.tex);
  const texH = meta?.size?.[1] ?? (tex.naturalHeight || f.y + f.h);
  const dx = (f.x - (f.x0 + f.wx * 0.5)) * scale;
  const dy = (f.y - (texH - f.y0)) * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(destX), Math.round(destY));
  if (facingLeft) ctx.scale(-1, 1);
  ctx.drawImage(sharedFlashCanvas, 0, 0, f.w, f.h, dx, dy, f.w * scale, f.h * scale);
  ctx.restore();
}

/**
 * Draws an atlas frame centered inside a bounding box (ideal for UI portraits, Codex icons, pickups, orbs, shields).
 */
export function drawAtlasFrameCentered(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedAtlas,
  frameName: string,
  centerX: number,
  centerY: number,
  maxW: number,
  maxH: number,
  facingLeft = false
): boolean {
  const f = atlas.frames[frameName];
  if (!f || f.w <= 0 || f.h <= 0) return false;
  const tex = ensureAtlasTexture(atlas, f.tex);
  if (!tex) return false;

  const scale = Math.min(maxW / f.w, maxH / f.h);
  const dw = f.w * scale;
  const dh = f.h * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(centerX), Math.round(centerY));
  if (facingLeft) ctx.scale(-1, 1);
  ctx.drawImage(tex, f.x, f.y, f.w, f.h, -dw * 0.5, -dh * 0.5, dw, dh);
  ctx.restore();
  return true;
}

/**
 * Draws an equipped weapon sprite in the player's hand, using its Unity pivot (cx, h - cy) clamped cleanly.
 */
export function drawAtlasWeaponInHand(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedAtlas,
  frameName: string,
  offsetX: number,
  maxSpan = 20
): boolean {
  const f = atlas.frames[frameName];
  if (!f || f.w <= 0 || f.h <= 0) return false;
  const tex = ensureAtlasTexture(atlas, f.tex);
  if (!tex) return false;

  const longest = Math.max(f.w, f.h);
  const scale = longest > maxSpan ? maxSpan / longest : longest < 11 ? 11 / longest : 0.62;
  const dw = f.w * scale;
  const dh = f.h * scale;

  const gripX = Number.isFinite(f.cx) ? Math.max(0, Math.min(f.w, f.cx)) * scale : dw * 0.3;
  const gripY = Number.isFinite(f.cy) ? Math.max(0, Math.min(f.h, f.h - f.cy)) * scale : dh * 0.5;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tex, f.x, f.y, f.w, f.h, offsetX - gripX * 0.45, -gripY, dw, dh);
  return true;
}
