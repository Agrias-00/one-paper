#!/usr/bin/env node
// Serve dist/ locally, audit 6 viewports (320~1440px) + ?state= banners + zero console errors,
// capture clean mobile/desktop screenshots into docs/screenshots/, and write docs/phone-check.md.

import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/kyuthinkpad/dev projects/basecamp/node_modules/playwright-core/index.mjs');

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, 'dist');
const SHOT_DIR = join(ROOT, 'docs', 'screenshots');
mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = urlPath === '/'
    ? join(DIST, 'index.html')
    : join(DIST, urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath);
  if (!existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({ headless: true });
const viewports = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

const results = [];
const errors = [];

for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vp.width <= 430 ? 2 : 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`[${vp.width}] pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${vp.width}] console: ${m.text()}`); });
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(400);

  const metrics = await page.evaluate(() => {
    const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const cta = document.querySelector('#btn-checkin');
    const ctaRect = cta?.getBoundingClientRect();
    const ctaInFold = ctaRect ? ctaRect.bottom <= window.innerHeight + 4 : false;
    const minBtn = [...document.querySelectorAll('.btn-primary, .symptom-btn, .slot-opt')]
      .map(el => el.getBoundingClientRect().height)
      .reduce((a, b) => Math.min(a, b), 999);
    return { overflow, ctaInFold, minBtn: Math.round(minBtn), h1: document.querySelector('h1')?.innerText?.trim() };
  });
  results.push({ vp: `${vp.width}x${vp.height}`, ...metrics });
  console.log(`VP ${vp.width}x${vp.height}:`, JSON.stringify(metrics));

  if (vp.width === 390) {
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-kiosk.png') });
    await page.click('#btn-checkin');
    await page.waitForTimeout(600);
    await page.locator('#kiosk').scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-stamped.png') });

    await page.locator('#bypass').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-bypass.png') });

    await page.locator('#paste').scrollIntoViewIfNeeded();
    await page.click('#btn-paste-demo');
    await page.waitForTimeout(350);
    await page.screenshot({ path: join(SHOT_DIR, 'mobile-paste.png') });
  }

  if (vp.width === 1440) {
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-kiosk.png') });
    await page.click('#btn-checkin');
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-stamped.png') });
  }

  await ctx.close();
}

// Verify all ?state= banners
const stateResults = [];
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  for (const st of ['loading', 'slow', 'error', 'empty', 'stale']) {
    await page.goto(`${BASE}?state=${st}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(250);
    const vis = await page.locator('#state-banner').isVisible();
    const retry = await page.locator('#btn-retry-load').isVisible().catch(() => false);
    stateResults.push({ state: st, visible: vis, retry });
  }
  await ctx.close();
}

await browser.close();
server.close();

console.log('STATES:', JSON.stringify(stateResults));
console.log('ERRORS:', errors.length, errors);

const md = [
  '# Phone & Responsive Check (`종이 한 장`)',
  '',
  '| Viewport | Overflow | CTA in fold | Min primary/tap height |',
  '| --- | ---: | :---: | ---: |',
  ...results.map(r => `| \`${r.vp}\` | ${r.overflow}px | ${r.ctaInFold ? 'YES' : 'NO'} | ${r.minBtn}px |`),
  '',
  '## State Banners (`?state=`)',
  '',
  ...stateResults.map(s => `- \`${s.state}\`: visible=${s.visible}, retry=${s.retry}`),
  '',
  `- Console/Page errors: \`${errors.length}\``,
  '',
].join('\n');
writeFileSync(join(ROOT, 'docs', 'phone-check.md'), md);

const badOverflow = results.some(r => r.overflow > 0);
const badStates = stateResults.some(s => !s.visible || (s.state !== 'loading' && !s.retry));
if (badOverflow || badStates || errors.length > 0) {
  console.error('PHONE_CHECK_FAILED');
  process.exit(1);
}
console.log('PHONE_CHECK_PASS');
