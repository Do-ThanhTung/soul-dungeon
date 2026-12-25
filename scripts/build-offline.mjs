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

// Inline all Soul Knight sprite sheets & atlas JSONs as base64 data URIs for 100% file:// offline play
const atlasesDir = path.resolve('public/assets/atlases');
const spritesDir = path.resolve('public/assets/sprites');
const inlinePack = {};

if (fs.existsSync(atlasesDir) && fs.existsSync(spritesDir)) {
  const atlasFiles = fs.readdirSync(atlasesDir).filter((f) => f.endsWith('.atlas.json')).sort();
  for (const file of atlasFiles) {
    const id = file.replace(/^sk_/, '').replace(/\.atlas\.json$/, '');
    try {
      const atlas = JSON.parse(fs.readFileSync(path.join(atlasesDir, file), 'utf8'));
      const pngPath = path.join(spritesDir, atlas.image);
      if (fs.existsSync(pngPath)) {
        const b64 = fs.readFileSync(pngPath).toString('base64');
        inlinePack[id] = {
          atlas,
          imageDataUri: `data:image/png;base64,${b64}`
        };
      }
    } catch {
      // Skip malformed atlas non-fatally
    }
  }
}

const inlinePackScript = `window.__INLINE_ANIM_PACK__ = ${JSON.stringify(inlinePack)};`;

// Produce a standalone single-file HTML that runs directly via file:// double-click
const offlineHtml = html
  .replace(/<script type="module"[^>]*src="\.\/assets\/index-[^"]+\.js"><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/index-[^"]+\.css">/, `<style>\n${css}\n    </style>`)
  .replace(
    '</body>',
    `    <script>\n${inlinePackScript}\n(function(){\n${js}\n})();\n    </script>\n  </body>`
  );

const outPath = path.join(distDir, 'soul-dungeon-offline.html');
fs.writeFileSync(outPath, offlineHtml, 'utf8');
console.log(
  `Built standalone offline HTML: ${outPath} (${(offlineHtml.length / 1024).toFixed(1)} kB, ${Object.keys(inlinePack).length} inlined animated sheets)`
);
