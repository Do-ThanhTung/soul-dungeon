import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const html = fs.readFileSync(indexHtmlPath, 'utf8');

const cssMatch = html.match(/href="\.\/assets\/(index-[^"]+\.css)"/);
const jsMatch = html.match(/src="\.\/assets\/(index-[^"]+\.js)"/);

if (!cssMatch || !jsMatch) {
  throw new Error('Could not locate built CSS/JS bundles in dist/index.html');
}

const css = fs.readFileSync(path.join(distDir, 'assets', cssMatch[1]), 'utf8');
const js = fs.readFileSync(path.join(distDir, 'assets', jsMatch[1]), 'utf8');

// Verify raw Vite JS bundle syntax before embedding
new Function(js);

// 1) Legacy Step 5 16-hero sheets (public/assets/atlases + public/assets/sprites)
const atlasesDir = path.resolve('public/assets/atlases');
const spritesDir = path.resolve('public/assets/sprites');
const inlineAnimPack = {};

if (fs.existsSync(atlasesDir) && fs.existsSync(spritesDir)) {
  const atlasFiles = fs.readdirSync(atlasesDir).filter((f) => f.endsWith('.atlas.json')).sort();
  for (const file of atlasFiles) {
    const id = file.replace(/^sk_/, '').replace(/\.atlas\.json$/, '');
    try {
      const atlas = JSON.parse(fs.readFileSync(path.join(atlasesDir, file), 'utf8'));
      const pngPath = path.join(spritesDir, atlas.image);
      if (fs.existsSync(pngPath)) {
        const b64 = fs.readFileSync(pngPath).toString('base64');
        inlineAnimPack[id] = {
          atlas,
          imageDataUri: `data:image/png;base64,${b64}`
        };
      }
    } catch {
      // Skip malformed atlas non-fatally
    }
  }
}

// 2) Core Soul Knight 8.9.0 atlases & PNGs (all 42 default character skins, all weapon_base sprites,
//    all base pets, and all base mounts) so file:// offline HTML renders real Soul Knight sprites!
const publicAssetsDir = path.resolve('public/assets');
const inlineAtlasPack = {
  strictOffline: true,
  atlases: {},
  textures: {}
};

function inlineUnityAtlas(relJsonPath, includeAllTextures = false) {
  const absJsonPath = path.join(publicAssetsDir, relJsonPath);
  if (!fs.existsSync(absJsonPath)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(absJsonPath, 'utf8'));
    if (!raw || !raw.frames || !Array.isArray(raw.textures) || raw.textures.length === 0) return;

    const normRel = relJsonPath.replace(/\\/g, '/');
    const urlKey = `./assets/${normRel}`;
    inlineAtlasPack.atlases[urlKey] = raw;

    const dirRel = path.posix.dirname(normRel);
    const dirAbs = path.dirname(absJsonPath);
    const texList = includeAllTextures ? raw.textures : [raw.textures[0]];

    for (const tm of texList) {
      if (!tm || !tm.file) continue;
      const absPng = path.join(dirAbs, tm.file);
      if (!fs.existsSync(absPng)) continue;
      const texKey = `./assets/${dirRel}/${tm.file}`;
      if (!inlineAtlasPack.textures[texKey]) {
        const b64 = fs.readFileSync(absPng).toString('base64');
        inlineAtlasPack.textures[texKey] = `data:image/png;base64,${b64}`;
      }
    }
  } catch {
    // Ignore malformed optional atlas
  }
}

function walkAndInline(subDir, filterFn, includeAllTextures = false) {
  const startAbs = path.join(publicAssetsDir, subDir);
  if (!fs.existsSync(startAbs)) return;
  function walk(currAbs, currRel) {
    for (const entry of fs.readdirSync(currAbs, { withFileTypes: true })) {
      const nextAbs = path.join(currAbs, entry.name);
      const nextRel = `${currRel}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(nextAbs, nextRel);
      } else if (entry.name.endsWith('.json') && filterFn(entry.name, nextRel)) {
        inlineUnityAtlas(nextRel, includeAllTextures);
      }
    }
  }
  walk(startAbs, subDir);
}

// Default skin_0 for all 42 characters + weapon_base (1000+ weapons) + all base pets + all base mounts
walkAndInline('character', (name) => name === 'skin_0.json', true);
walkAndInline('weapon_base', () => true, true);
walkAndInline('pet', () => true, true);
walkAndInline('mount', () => true, true);

// Escape "</script" inside JSON/JS strings just in case so HTML parser never closes <script> early
const safeJson = (obj) => JSON.stringify(obj).replace(/<\//g, '<\\/');
const safeJs = js.replace(/<\/script/gi, '<\\/script');

const inlineBootScript =
  `window.__INLINE_ANIM_PACK__ = ${safeJson(inlineAnimPack)};\n` +
  `window.__INLINE_ATLAS_PACK__ = ${safeJson(inlineAtlasPack)};`;

// IMPORTANT: Always pass Function replacements (() => ...) to String.prototype.replace!
// Passing a raw string corrupts JS bundles containing "$`", "$&", or "$'" inside regex/template literals!
const offlineHtml = html
  .replace(/<script type="module"[^>]*src="\.\/assets\/index-[^"]+\.js"><\/script>/, () => '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/index-[^"]+\.css">/, () => `<style>\n${css}\n    </style>`)
  .replace(
    '</body>',
    () => `    <script>\n${inlineBootScript}\n(function(){\n${safeJs}\n})();\n    </script>\n  </body>`
  );

// Validate every <script> block in the generated HTML with V8 parser so broken JS can never ship!
const scriptBlocks = [...offlineHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
if (scriptBlocks.length === 0) {
  throw new Error('Generated offline HTML has no <script> block!');
}
for (let i = 0; i < scriptBlocks.length; i++) {
  new Function(scriptBlocks[i][1]);
}

const outPath = path.join(distDir, 'soul-dungeon-offline.html');
fs.writeFileSync(outPath, offlineHtml, 'utf8');
console.log(
  `Built & syntax-verified standalone offline HTML: ${outPath} (${(offlineHtml.length / 1024).toFixed(1)} kB, ` +
    `${Object.keys(inlineAtlasPack.atlases).length} Soul Knight 8.9.0 atlases + ${Object.keys(inlineAtlasPack.textures).length} PNG sheets inlined)`
);
