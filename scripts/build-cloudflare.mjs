import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(resolve(root, 'SPACE_LINE/package.json'));
const { build } = require('esbuild');
const source = resolve(root, 'SPACE_LINE');
const out = resolve(root, 'dist');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const path of ['index.html', 'credits.html', 'css', 'js', 'textures', 'licenses']) {
  await cp(resolve(source, path), resolve(out, path), { recursive: true });
}
await mkdir(resolve(out, 'assets'), { recursive: true });
for (const path of ['space-line-logo.png', 'planet-preview-hd', ...Array.from({ length: 16 }, (_, i) => `avatar-${i + 42}.svg`)]) {
  await cp(resolve(source, 'assets', path), resolve(out, 'assets', path), { recursive: true });
}
await mkdir(resolve(out, 'solar'), { recursive: true });
await cp(resolve(source, 'solar/style.css'), resolve(out, 'solar/style.css'));
await build({ entryPoints: [resolve(source, 'solar/solar.js')], bundle: true, minify: true, format: 'esm', outfile: resolve(out, 'solar/solar.bundle.js') });
await build({ entryPoints: [resolve(source, 'js/qr-adapter.js')], bundle: true, minify: true, format: 'esm', outfile: resolve(out, 'js/qr-adapter.js') });
await cp(resolve(root, 'cloudflare/worker.mjs'), resolve(out, '_worker.js'));
await writeFile(resolve(out, '_routes.json'), JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }));
await writeFile(resolve(out, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Cache-Control: public, max-age=0, must-revalidate\n');
console.log('Cloudflare release: dist/');
