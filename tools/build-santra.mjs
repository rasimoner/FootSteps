import { build } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const folder = 'core/presentation/santra/';
const destination = resolve(process.argv[2] ?? 'test-results/Santra26-Pilot.html');
const bundle = await build({ configFile: false, root, publicDir: false,
  build: { write: false, target: 'es2022', lib: { entry: resolve(root, folder, 'main.js'), formats: ['iife'], name: 'Santra' } } });
function inlineAsset(file) {
  const type = file.endsWith('.woff') ? 'font/woff' : 'image/webp';
  return 'data:' + type + ';base64,' + readFileSync(resolve(root, folder, file)).toString('base64');
}
const css = readFileSync(resolve(root, folder, 'pilot.css'), 'utf8')
  .replace(/url\(([a-z]+\.woff)\)/g, (_, name) => 'url(' + inlineAsset(name) + ')');
const script = (Array.isArray(bundle) ? bundle[0] : bundle).output.find(item => item.isEntry).code;
const html = readFileSync(resolve(root, 'santra.html'), 'utf8')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/src="core\/presentation\/santra\/([a-z]+\.webp)"/g, (_, name) => 'src="' + inlineAsset(name) + '"')
  .replace(/<script type="module"[\s\S]*<\/script>/, () => '<script>' + script.replaceAll('</script', '<\\/script') + '</script>');
mkdirSync(dirname(destination), { recursive: true });
writeFileSync(destination, html);
console.log(destination);
