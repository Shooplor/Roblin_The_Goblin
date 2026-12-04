// Builds a single self-contained HTML page (all JS + CSS inlined, three.js
// bundled) for publishing as a Claude Artifact or uploading to itch.io.
// Usage: node tools/build-artifact.mjs [outFile] [--full]
//   --full  writes a complete HTML document (for itch.io / desktop wrappers).
//           Without it, the doctype/html/head/body tags are left out, because
//           the Artifact host adds its own document skeleton.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { slimGlb } from './lib/slim-glb.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const full = args.includes('--full');
const outFile = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(root, 'dist', full ? 'index.html' : 'artifact.html'));

const result = await build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: 'es2020',
  legalComments: 'none',
});
let js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(root, 'src', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const body = html
  .slice(html.indexOf('<!--ARTIFACT:BODY-START-->') + '<!--ARTIFACT:BODY-START-->'.length, html.indexOf('<!--ARTIFACT:BODY-END-->'))
  .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace(/<script type="module" src="src\/main.js"><\/script>/, '')
  .trim();
const { CONFIG } = await import('../src/config.js'); // (its title, the models and sounds it loads)
const head = `<title>${CONFIG.title}</title>\n<style>\n${css}\n</style>`;
// painted textures and icons (assets/textures|icons/*.png|jpg, not the
// originals folder) are embedded as data URLs so the single-file build can use them
const art = {};
// (models: only the ones the game loads, CONFIG.models - not every work in progress)
const usedModels = new Set(Object.values(CONFIG.models || {}).flatMap((m) => [m.glb, m.texture, ...Object.values(m.textures || {})]));
const typeOf = (f) => (/\.png$/i.test(f) ? 'image/png' : /\.glb$/i.test(f) ? 'model/gltf-binary' : 'image/jpeg');
// (the pictures shrunk on the way in, the files in assets kept as they are - the designer, 2026-11-27, V0.0.0.75:
// the build was 15.5 of 16 MB. Portraits lossy WebP at WEBP.portrait's quality: 3.0 -> 0.5 MB, judged side by side
// in tests/screens/v75; the ground's cracks lossless. Made with ffmpeg, kept in dist/.webp while newer than the
// PNG; without ffmpeg the PNG goes in as before)
// (the HUD's and the menus' painted wear, hud_*.png and ui_*.png, lossless too: its masks cut the cards' outlines - 2026-11-28)
const WEBP = { portrait: ['-quality', '88'], 'ground_cracks.png': ['-lossless', '1'], hud: ['-lossless', '1'] };
const cache = path.join(root, 'dist', '.webp');
function webpOf(src, opts) {
  const out = path.join(cache, path.basename(src).replace(/\.png$/i, '.webp'));
  try {
    if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
      fs.mkdirSync(cache, { recursive: true });
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-c:v', 'libwebp', ...opts, out]);
    }
    return fs.readFileSync(out);
  } catch { console.warn('no WebP for', path.basename(src), '- the PNG goes in'); return null; }
}
for (const dir of ['textures', 'icons']) {
  const texDir = path.join(root, 'assets', dir);
  if (!fs.existsSync(texDir)) continue;
  for (const f of fs.readdirSync(texDir)) {
    if (!/\.(png|jpe?g)$/i.test(f)) continue;
    const p = path.join(texDir, f), w = WEBP[f] || (/^portrait_.*\.png$/i.test(f) ? WEBP.portrait : /^(hud|ui)_.*\.png$/i.test(f) ? WEBP.hud : null);
    const pic = w && webpOf(p, w);
    art[`assets/${dir}/${f}`] = pic ? `data:image/webp;base64,${pic.toString('base64')}` : `data:${typeOf(f)};base64,${fs.readFileSync(p).toString('base64')}`;
  }
}
// (by their path in CONFIG.models: a model set can live in a folder of its own, e.g. assets/models/v2)
// (the models slimmed on the way in - the same shapes and moves, about a third smaller: tools/lib/slim-glb.mjs,
// checked by tools/slim-check.mjs; the files in assets stay as their builders write them)
// (and gzipped - 5.8 -> 1.6 MB, the same bytes once unpacked: bytesOf in src/render/models.js, V0.0.0.75)
// (the models' PNG pictures go in as lossy WebP too - 2026-12-04, the build at 15.4 of 16 MB; JPEGs as they are)
for (const f of usedModels) {
  if (/\.glb$/i.test(f)) { art[f] = `data:application/gzip;base64,${zlib.gzipSync(slimGlb(fs.readFileSync(path.join(root, f))).glb, { level: 9 }).toString('base64')}`; continue; }
  const pic = /\.png$/i.test(f) && webpOf(path.join(root, f), WEBP.portrait);
  art[f] = pic ? `data:image/webp;base64,${pic.toString('base64')}` : `data:${typeOf(f)};base64,${fs.readFileSync(path.join(root, f)).toString('base64')}`;
}
// the music
for (const { file: f } of Object.values(CONFIG.audio?.music?.tracks || {}).flatMap((tr) => (tr.layers ? Object.values(tr.layers) : [tr]))) {
  if (f && fs.existsSync(path.join(root, f))) art[f] = `data:audio/${/.ogg$/i.test(f) ? 'ogg' : 'mpeg'};base64,` + fs.readFileSync(path.join(root, f)).toString('base64');
}
// (files that are the same byte for byte - the hub's and the ship's metal, cloth and roughness - stored once and
// pointed to: 2026-12-04)
const first = new Map(), same = {};
for (const [k, v] of Object.entries(art)) { if (first.has(v)) { same[k] = first.get(v); delete art[k]; } else first.set(v, k); }
const script = `<script>window.__ART__ = ${JSON.stringify(art)};for (const [k, v] of Object.entries(${JSON.stringify(same)})) window.__ART__[k] = window.__ART__[v];</script>\n<script type="module">\n${js}\n</script>`;

const page = full
  ? `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${head}\n</head>\n<body>\n${body}\n${script}\n</body>\n</html>\n`
  : `${head}\n${body}\n${script}\n`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, page);
console.log(`wrote ${path.relative(root, outFile)} (${(page.length / 1024).toFixed(0)} KB)`);
