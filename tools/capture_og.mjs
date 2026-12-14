// capture_og.mjs: capture a crisp 1200x630 golden-hour hero shot of Clock Tower & Chancellor's Walk -> assets/og-preview.png
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

const server = http.createServer(async (req, res) => {
  try {
    const cleanUrl = (req.url || '/').split('?')[0];
    const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const full = path.resolve(ROOT, rel);
    if (!full.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const data = await fs.readFile(full);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end();
  }
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--enable-webgl', '--ignore-gpu-blocklist'],
  }).catch(() => chromium.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    args: ['--enable-webgl', '--ignore-gpu-blocklist'],
  }));

  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#loading.done', { timeout: 30000 });

  const dataUrl = await page.evaluate(() => {
    window.toolkit.setMode('play');
    window.toolkit.setTime(16.75);
    window.toolkit.freeCam = { pos: [-166, 13, -34], at: [-122.6, 10, -62.9] };
    window.toolkit.step(12);
    return window.toolkit.renderer.domElement.toDataURL('image/png');
  });

  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  await fs.mkdir(path.join(ROOT, 'assets'), { recursive: true });
  const outPath = path.join(ROOT, 'assets', 'og-preview.png');
  await fs.writeFile(outPath, Buffer.from(base64, 'base64'));
  console.log(`Captured OG preview -> ${outPath} (${Math.round(Buffer.byteLength(base64, 'base64') / 1024)} KB)`);
} finally {
  await browser?.close().catch(() => {});
  await new Promise(r => server.close(r));
}
