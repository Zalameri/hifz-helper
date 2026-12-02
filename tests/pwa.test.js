import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));

test('manifest is installable: name, standalone, RTL Arabic, start_url', () => {
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'ar');
  assert.equal(manifest.dir, 'rtl');
  assert.ok(existsSync(join(root, manifest.start_url)));
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
});
test('manifest icons exist as real PNGs of the declared size', () => {
  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  for (const i of manifest.icons) {
    const buf = readFileSync(join(root, i.src));
    assert.equal(buf.subarray(1, 4).toString(), 'PNG');
    const w = buf.readUInt32BE(16);
    assert.equal(`${w}x${w}`, i.sizes);
  }
});
test('index.html links the manifest, is RTL and has a viewport', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /rel="manifest"/);
  assert.match(html, /name="viewport"/);
});
test('every file the service worker caches exists', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const list = sw.match(/const FILES = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  for (const f of list) assert.ok(f === './' || existsSync(join(root, f)), `${f} missing`);
});
test('app code never uses innerHTML (XSS guard)', () => {
  assert.doesNotMatch(readFileSync(join(root, 'src/app.js'), 'utf8'), /innerHTML|outerHTML|insertAdjacentHTML/);
});
