import { build } from 'vite';
import postcss from 'postcss';
import { responsiveBreakpoints } from './styles/responsive-breakpoints.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const folder = 'core/presentation/santra/';
const derby = process.argv.includes('--derby');
const destination = resolve(process.argv.slice(2).find(arg => arg !== '--derby') ?? (derby ? 'test-results/Santra26-Derbi.html' : 'test-results/Santra26-Pilot.html'));
const bundle = await build({ configFile: false, root, publicDir: false,
  build: { write: false, target: 'es2022', lib: { entry: resolve(root, folder, derby ? 'match.js' : 'main.js'), formats: ['iife'], name: 'Santra' } } });
function inlineAsset(file) {
  const type = file.endsWith('.woff') ? 'font/woff' : 'image/webp';
  return 'data:' + type + ';base64,' + readFileSync(resolve(root, folder, file)).toString('base64');
}
const css = file => postcss([responsiveBreakpoints()])
  .process(readFileSync(resolve(root, folder, file), 'utf8'), { from: resolve(root, folder, file) }).css
  .replace(/url\(([a-z]+\.woff)\)/g, (_, name) => 'url(' + inlineAsset(name) + ')');
const script = (Array.isArray(bundle) ? bundle[0] : bundle).output.find(item => item.isEntry).code;
const html = readFileSync(resolve(root, derby ? 'derbi.html' : 'santra.html'), 'utf8')
  .replace(/<link rel="stylesheet" href="core\/presentation\/santra\/([a-z]+\.css)">/g, (_, file) => '<style>' + css(file) + '</style>')
  .replace(/src="core\/presentation\/santra\/([a-z]+\.webp)"/g, (_, name) => 'src="' + inlineAsset(name) + '"')
  .replace(/<script type="module"[\s\S]*<\/script>/, () => '<script>' + script.replaceAll('</script', '<\\/script') + '</script>');
mkdirSync(dirname(destination), { recursive: true });
writeFileSync(destination, html);
console.log(destination);
