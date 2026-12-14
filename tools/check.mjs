// check.mjs: headless Chrome boot & WebGL verification for dist/ (default) or --dev.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UNC_ROOT = path.resolve(__dirname, '..');
const isDev = process.argv.includes('--dev');
const serveRoot = isDev ? UNC_ROOT : path.join(UNC_ROOT, 'dist');

const EXPECTED_LANDMARKS = [
  'clock-tower',
  'w309001930',
  'w309002872',
  'w309002601',
  'w309002322',
  'w965900458',
  'seahawk-statue',
  'w309003590',
  'w309001931',
  'w309001932',
  'w309003983',
  'r4127093',
  'brooks-field',
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gz': 'application/octet-stream', // Do NOT set Content-Encoding: gzip; client uses DecompressionStream.
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};

function startServer(rootDir) {
  const server = http.createServer(async (req, res) => {
    try {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const relPath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, relPath);
      if (!fullPath.startsWith(path.resolve(rootDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const data = await fs.readFile(fullPath);
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(data);
    } catch (err) {
      if (err?.code === 'ENOENT' && req.url === '/favicon.ico') {
        res.writeHead(204);
        res.end();
      } else if (err?.code === 'ENOENT' || err?.code === 'EISDIR') {
        res.writeHead(404);
        res.end('Not Found');
      } else {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function launchChrome(useSwiftShader = false) {
  const args = ['--enable-webgl', '--ignore-gpu-blocklist'];
  if (useSwiftShader) {
    args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  }
  try {
    return await chromium.launch({ headless: true, channel: 'chrome', args });
  } catch {
    return await chromium.launch({
      headless: true,
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      args,
    });
  }
}

async function runCheck(url, useSwiftShader) {
  const browser = await launchChrome(useSwiftShader);
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    page.on('console', msg => {
      if (msg.type() === 'error') {
        const text = msg.text();
        const locUrl = msg.location()?.url || '';
        // In --dev mode, main.js probes .json.gz before falling back to .json.
        if (isDev && text.includes('404') && locUrl.endsWith('.json.gz')) return;
        errors.push(`console.error: ${text}${locUrl ? ` (${locUrl})` : ''}`);
      }
    });
    page.on('pageerror', err => {
      errors.push(`pageerror: ${err.message || String(err)}`);
    });

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#loading.done, #loading.error', { timeout: 30000 });

    const loadError = await page.evaluate(() => {
      const loading = document.getElementById('loading');
      if (loading?.classList.contains('error')) {
        return document.getElementById('status')?.textContent?.trim() || 'Unknown loading error';
      }
      return null;
    });
    if (loadError) {
      const detail = errors.length ? `\n  ${errors.join('\n  ')}` : '';
      const err = new Error(`Boot failed (#loading.error): ${loadError}${detail}`);
      err.isWebGLFailure = /webgl/i.test(loadError);
      throw err;
    }

    const canvasDims = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return { width: canvas.width, height: canvas.height, clientWidth: rect.width, clientHeight: rect.height };
    });
    if (!canvasDims || canvasDims.width <= 0 || canvasDims.height <= 0) {
      throw new Error(`Invalid canvas dimensions: ${JSON.stringify(canvasDims)}`);
    }

    if (isDev) {
      const info = await page.evaluate(() => window.toolkit?.info);
      if (!info) throw new Error('window.toolkit.info is missing in --dev mode');

      const built = new Set(info.landmarks?.landmarks || []);
      const missingLandmarks = EXPECTED_LANDMARKS.filter(id => !built.has(id));
      if (missingLandmarks.length > 0) {
        throw new Error(`Missing landmarks in toolkit.info: ${missingLandmarks.join(', ')}`);
      }
      if (!info.spiritRock) {
        throw new Error('spiritRock is missing from toolkit.info');
      }

      const bench = await page.evaluate(() => {
        window.toolkit.setMode('play');
        window.toolkit.step(5);
        return window.toolkit.bench(30);
      });
      if (bench.glError !== 0) {
        throw new Error(`WebGL error during benchmark: glError=${bench.glError}`);
      }
      console.log(
        `[check:dev] PASS — landmarks=${EXPECTED_LANDMARKS.length}, spiritRock=${JSON.stringify(info.spiritRock)}, ` +
        `bench: ms=${bench.ms}, p90=${bench.p90}, calls=${bench.calls}, triangles=${bench.triangles}, ` +
        `px=${bench.px.join('x')}, glError=${bench.glError}`
      );
    } else {
      const toolkitType = await page.evaluate(() => typeof window.toolkit);
      if (toolkitType !== 'undefined') {
        throw new Error(`Expected window.toolkit to be undefined in production, got ${toolkitType}`);
      }

      await page.locator('.cw-title-actions button.cw-btn-primary', { hasText: 'Play' }).click();
      await page.waitForTimeout(500);

      const titleHidden = await page.evaluate(() => {
        const overlay = document.querySelector('.cw-title-overlay');
        return overlay?.classList.contains('cw-hidden') ?? false;
      });
      if (!titleHidden) {
        throw new Error('Play button click did not transition out of title overlay');
      }
      console.log(`[check] PASS — dist/ booted cleanly, window.toolkit=undefined, canvas=${canvasDims.width}x${canvasDims.height}, play transition OK`);
    }

    if (errors.length > 0) {
      throw new Error(`Captured ${errors.length} runtime error(s):\n  ${errors.join('\n  ')}`);
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  try {
    await fs.access(serveRoot);
  } catch {
    console.error(`[check] Serve directory does not exist: ${serveRoot}`);
    process.exit(1);
  }

  const { server, port } = await startServer(serveRoot);
  const url = `http://127.0.0.1:${port}/`;
  try {
    try {
      await runCheck(url, false);
    } catch (err) {
      if (err.isWebGLFailure) {
        console.warn(`[check] Hardware WebGL2 failed (${err.message}); retrying with SwiftShader...`);
        await runCheck(url, true);
      } else {
        throw err;
      }
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(err => {
  console.error(`[check] FAIL: ${err.message || err}`);
  process.exit(1);
});
