// Bundles src/*.js into the single self-contained ../index.html
//   npm run build            minified
//   npm run build:readable   unminified, for debugging
//   npm run build:dev        ../dev.html: unminified, plus the development tools in src/dev.js
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
// the reef fish (src/reef/): the model builder, behaviours, the species (reef/species/, in file-name order: a species'
// number is its place), the shader text and the swimming; before main.js, which builds and draws them
const REEF = ['reef/geo.js', 'reef/behav.js', 'reef/species.js', ...readdirSync(path.join(here, 'src', 'reef', 'species')).filter((f) => f.endsWith('.js')).sort().map((f) => 'reef/species/' + f), 'reef/wgsl.js', 'reef/anim.js'];
const FILES = ['quality.js', 'stars.js', 'math.js', 'pinnacle.js', 'humpback.js', 'dragonfish.js', 'jelly.js', 'dolphin.js', 'den.js', 'splash.js', 'shaders.js', 'world.js', ...REEF, 'main.js', 'audio.js']; // concatenation order matters
const dev = process.argv.includes('--dev'), readable = dev || process.argv.includes('--readable');
const out = dev ? 'dev.html' : 'index.html';
if (dev) FILES.push('dev.js');

// the studio page's own tools (src/studio/: the creature editor, viewer and sound editor), only in studio.html
const STUDIO = ['studio/ui.js', 'studio/editor.js', 'studio/viewer.js', 'studio/sound.js', 'studio/behav.js'];
const read = (files) => files.map((f) => readFileSync(path.join(here, 'src', f), 'utf8')).join('\n');
// (the version shown on the splash: package.json's, major.minor)
const VERSION = JSON.parse(readFileSync(path.join(here, 'package.json'), 'utf8')).version.split('.').slice(0, 2).join('.');
const tpl = readFileSync(path.join(here, 'template.html'), 'utf8').replaceAll('%VERSION%', VERSION);
// everything runs inside one async function; startup errors are shown on screen
const wrap = (body) => `(async()=>{${body}\n})().catch(e=>{console.error(e);document.body.className='l e';document.getElementById('s').textContent=(e.cause?'':'Failed to start: ')+e.message});`;
const page = (js, keepWgsl = false) => { // (keepWgsl: the studio's, whose editor shows and edits the shader text)
  if (readable) return tpl.replace('/*SCRIPT*/', () => wrap(js));
  // shrink the WGSL inside /*wgsl*/ template literals, then minify the JS and the page's CSS
  const minWgsl = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,:=+\-*\/<>&|!%@]) ?/g, '$1').trim();
  if (!keepWgsl) js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, w) => '`' + minWgsl(w) + '`');
  const code = transformSync(wrap(js), { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
  const css = (_, s) => '<style>' + transformSync(s, { loader: 'css', minify: true }).code.trim();
  return tpl.replace(/<style>([^]*?)(?=<\/style>)/, css).replace(/>\s+</g, '><').replace('/*SCRIPT*/', () => code).replace(/<script>\s+/, '<script>').replace(/\s+<\/script>/, '</script>');
};
const html = page(read(FILES));
writeFileSync(path.join(here, '..', out), html);
// studio.html: the same page plus the studio's tools, opening straight into the studio (developer mode, I): the creature
// editor, the creature viewer and the sound editor round the scene
if (!dev) {
  const st = page(read(FILES) + '\n' + read(STUDIO), true).replace('<script>', '<script>self.STUDIO=1</script><script>').replace(/<title>([^<]*)<\/title>/, '<title>$1 · studio</title>');
  writeFileSync(path.join(here, '..', readable ? 'studio-readable.html' : 'studio.html'), st);
}
const gz = gzipSync(Buffer.from(html), { level: 9 }).length;
console.log(`${out}: ${(html.length / 1024).toFixed(1)} kB${readable ? ' (readable)' : ''}, ${(gz / 1024).toFixed(1)} kB gzipped`);
