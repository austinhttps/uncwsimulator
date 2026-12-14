import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const dataDir = path.join(rootDir, 'data');

// 1. Clean and recreate dist/
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

// 2. Bundle src/main.js with esbuild, stripping src/debug.js
const stripDebugPlugin = {
  name: 'strip-debug',
  setup(build) {
    build.onResolve({ filter: /debug\.js$/ }, args => {
      const resolved = path.resolve(args.resolveDir, args.path).replace(/\\/g, '/');
      if (resolved.endsWith('/src/debug.js') || resolved.endsWith('src/debug.js')) {
        return { path: resolved, namespace: 'strip-debug' };
      }
      return null;
    });
    build.onLoad({ filter: /.*/, namespace: 'strip-debug' }, () => ({
      contents: 'export function installDebug() {}',
      loader: 'js',
    }));
  },
};

const result = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'main.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  metafile: true,
  outdir: distDir,
  entryNames: 'assets/[name].[hash]',
  absWorkingDir: rootDir,
  plugins: [stripDebugPlugin],
});

// Find the exact hashed entry filename from metafile.outputs
let entryRelPath = null;
for (const [outPath, meta] of Object.entries(result.metafile.outputs)) {
  if (meta.entryPoint && meta.entryPoint.replace(/\\/g, '/').endsWith('src/main.js')) {
    const absOut = path.resolve(rootDir, outPath);
    entryRelPath = path.relative(distDir, absOut).replace(/\\/g, '/');
    break;
  }
}
if (!entryRelPath) {
  throw new Error('Could not locate hashed main.js entry in esbuild metafile.outputs');
}

// 3. Compress data/uncw.json -> dist/data/uncw.json.gz and write dist/data/manifest.json
const distDataDir = path.join(distDir, 'data');
fs.mkdirSync(distDataDir, { recursive: true });
const rawJson = fs.readFileSync(path.join(dataDir, 'uncw.json'));
const gzBuf = zlib.gzipSync(rawJson, { level: 9 });
fs.writeFileSync(path.join(distDataDir, 'uncw.json.gz'), gzBuf);
fs.writeFileSync(
  path.join(distDataDir, 'manifest.json'),
  JSON.stringify({ uncw: { gz: gzBuf.length, raw: rawJson.length } }, null, 2) + '\n',
);

// 4. Transform index.html -> dist/index.html
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const transformedHtml = indexHtml
  .replace(/<script type="importmap">[\s\S]*?<\/script>\s*/i, '')
  .replace('src="src/main.js"', `src="${entryRelPath}"`);

if (!transformedHtml.includes(`src="${entryRelPath}"`)) {
  throw new Error('Failed to replace src="src/main.js" in index.html');
}
fs.writeFileSync(path.join(distDir, 'index.html'), transformedHtml, 'utf8');

// 4b. Copy assets/og-preview.png if present
const ogSrc = path.join(rootDir, 'assets', 'og-preview.png');
if (fs.existsSync(ogSrc)) {
  fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
  fs.copyFileSync(ogSrc, path.join(distDir, 'assets', 'og-preview.png'));
}

// 5. Write dist/_headers
const headers = `/assets/*
  Cache-Control: public, max-age=31536000, immutable

/data/*
  Cache-Control: public, max-age=31536000, immutable
`;
fs.writeFileSync(path.join(distDir, '_headers'), headers, 'utf8');

// 6. Leak check: scan every JS/HTML file in dist/
const forbidden = ['window.toolkit', 'installDebug', 'labs/'];
function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

const allDistFiles = walkFiles(distDir);
for (const file of allDistFiles) {
  if (file.endsWith('.js') || file.endsWith('.html')) {
    const text = fs.readFileSync(file, 'utf8');
    for (const needle of forbidden) {
      if (text.includes(needle)) {
        const rel = path.relative(distDir, file).replace(/\\/g, '/');
        throw new Error(`Forbidden token "${needle}" leaked into dist/${rel}`);
      }
    }
  }
}

// 7. Log exact wire sizes
const totalDistBytes = allDistFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);
const entryBytes = fs.statSync(path.join(distDir, entryRelPath)).size;
const fmtKB = b => `${(b / 1024).toFixed(2)} KB (${b} B)`;

console.log(`Build complete:`);
console.log(`  ${path.basename(entryRelPath)}: ${fmtKB(entryBytes)}`);
console.log(`  uncw.json.gz: ${fmtKB(gzBuf.length)} (raw ${fmtKB(rawJson.length)})`);
console.log(`  total dist/: ${fmtKB(totalDistBytes)}`);
