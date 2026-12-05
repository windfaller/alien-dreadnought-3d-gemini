/**
 * Builds a 100% self-contained single-file HTML showcase (Zero external CDNs, CSP-safe!)
 * Bundling:
 * - Vite IIFE bundle (Three.js + fflate gunzipSync + Dual-Fleet PBR + Battle Theatre + Planet Buster)
 * - Inline CSS
 * - Gzip + Base64 embedded Flagship GLB AND Fleet Units GLB
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_HTML = path.join(ROOT, 'dist', 'helios_phage_dreadnought_standalone.html');

async function main() {
  const result = await build({
    root: ROOT,
    configFile: false,
    logLevel: 'warn',
    build: {
      write: false,
      minify: true,
      target: 'es2020',
      cssCodeSplit: false,
      lib: {
        entry: path.join(ROOT, 'src', 'main.js'),
        name: 'HeliosPhageApp',
        formats: ['iife'],
        fileName: () => 'bundle.js',
      },
    },
  });

  const outputs = Array.isArray(result) ? result.flatMap((r) => r.output) : result.output;
  let jsCode = '';
  let cssCode = '';
  for (const item of outputs) {
    if (item.type === 'chunk') {
      jsCode += item.code;
    } else if (item.type === 'asset' && item.fileName.endsWith('.css')) {
      cssCode += typeof item.source === 'string' ? item.source : Buffer.from(item.source).toString('utf8');
    }
  }
  if (!cssCode) {
    cssCode = fs.readFileSync(path.join(ROOT, 'src', 'style.css'), 'utf8');
  }

  const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');

  const flagRaw = fs.readFileSync(path.join(ROOT, 'public', 'models', 'helios_phage_dreadnought.glb'));
  const flagGz = zlib.gzipSync(flagRaw, { level: 9 });
  const flagB64 = flagGz.toString('base64');

  const fleetRaw = fs.readFileSync(path.join(ROOT, 'public', 'models', 'battle_fleet_units.glb'));
  const fleetGz = zlib.gzipSync(fleetRaw, { level: 9 });
  const fleetB64 = fleetGz.toString('base64');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const bodyMatch = indexHtml.match(/<body>([\s\S]*?)<script type="module"/i);
  if (!bodyMatch) {
    throw new Error('Failed to extract body markup from index.html');
  }
  const bodyContent = bodyMatch[1].trim();

  const finalHtml = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>噬星異型帝國 vs 星環聯邦・滅星大戰 — Helios-Phage 3D</title>
  <style>${cssCode}</style>
</head>
<body>
${bodyContent}
<script id="embedded-glb-gzip-b64" type="text/plain">${flagB64}</script>
<script id="embedded-fleet-glb-gzip-b64" type="text/plain">${fleetB64}</script>
<script>${safeJs}</script>
</body>
</html>
`;

  fs.mkdirSync(path.dirname(WORKSPACE_HTML), { recursive: true });
  fs.writeFileSync(WORKSPACE_HTML, finalHtml, 'utf8');

  const totalMb = (Buffer.byteLength(finalHtml, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`[Standalone Build] Success! ${totalMb} MB total (JS ${(safeJs.length / 1024).toFixed(0)} KB, Flagship Gz ${(flagGz.length / 1024).toFixed(0)} KB, Fleet Gz ${(fleetGz.length / 1024).toFixed(0)} KB)`);
  console.log(`  -> Output: ${WORKSPACE_HTML}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
