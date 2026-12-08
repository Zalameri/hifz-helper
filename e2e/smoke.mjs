// Browser smoke test at phone width (390px). Run: npm run e2e  (needs `npx playwright install chromium` once).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const file = join(root, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(root)) throw new Error('outside root');
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] } : {});
const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
await context.grantPermissions(['notifications'], { origin: url.replace(/\/$/, '') });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

try {
  await page.goto(url);
  await page.getByRole('button', { name: 'جرّبي بيانات تجريبية' }).click();
  assert.ok(await page.locator('#tabs').isVisible(), 'tabs appear after loading the demo');

  const before = await page.locator('h2', { hasText: 'مراجعة' }).innerText();
  const n = (t) => Number(t.replace(/\D/g, ''));
  await page.getByRole('button', { name: 'جيدة' }).first().click();
  const after = await page.locator('h2', { hasText: 'مراجعة' }).count() ? await page.locator('h2', { hasText: 'مراجعة' }).innerText() : 'مراجعة (0)';
  assert.equal(n(after), n(before) - 1, 'rating a review removes it from today list');

  await page.locator('#undo').click();
  const restored = await page.locator('h2', { hasText: 'مراجعة' }).innerText();
  assert.equal(n(restored), n(before), 'undo brings the rated review back');
  assert.equal(await page.locator('#undo').count(), 0, 'undo is one level only');
  await page.getByRole('button', { name: 'جيدة' }).first().click();

  await page.getByRole('button', { name: 'التقدم' }).click();
  assert.ok(await page.getByText('آية في الخطة').isVisible(), 'progress screen shows ayah count');
  assert.ok(await page.getByText('آخر 7 أيام').isVisible(), 'progress screen shows the 7-day chart');

  await page.reload();
  await page.getByRole('button', { name: 'التقدم' }).click();
  assert.ok(await page.getByText('آية في الخطة').isVisible(), 'state survives a reload (localStorage)');

  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.getByRole('button', { name: 'تفعيل التذكير' }).click();
  await page.getByRole('button', { name: 'إيقاف التذكير' }).waitFor({ timeout: 5000 });
  await page.reload();
  await page.getByRole('button', { name: 'الإعدادات' }).click();
  assert.ok(await page.getByRole('button', { name: 'إيقاف التذكير' }).isVisible(), 'reminder setting survives a reload');

  await page.getByRole('button', { name: 'التقدم' }).click();
  const planBefore = await page.getByText('آية في الخطة').innerText();
  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.locator('#add-first').selectOption('1');
  await page.locator('#add-last').selectOption('1');
  await page.getByRole('button', { name: 'إضافة', exact: true }).click();
  await page.getByRole('button', { name: 'التقدم' }).click();
  assert.notEqual(await page.getByText('آية في الخطة').innerText(), planBefore, 'adding a surah grows the plan');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(overflow, false, 'no horizontal scroll at 390px');
  assert.deepEqual(errors, [], 'no console/page errors');
  console.log('e2e: all checks passed');
} finally {
  await browser.close();
  server.close();
}
