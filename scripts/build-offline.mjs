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

// Produce a standalone single-file HTML that runs directly via file:// double-click
const offlineHtml = html
  .replace(/<script type="module"[^>]*src="\.\/assets\/index-[^"]+\.js"><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/index-[^"]+\.css">/, `<style>\n${css}\n    </style>`)
  .replace('</body>', `    <script>\n(function(){\n${js}\n})();\n    </script>\n  </body>`);

const outPath = path.join(distDir, 'soul-dungeon-offline.html');
fs.writeFileSync(outPath, offlineHtml, 'utf8');
console.log(`Built standalone offline HTML: ${outPath} (${(offlineHtml.length / 1024).toFixed(1)} kB)`);
