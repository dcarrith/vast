/**
 * `scripts/build-dapp.mjs`
 *
 * Packages the Vite production SPA (`dist/`) into a 100% self-contained, zero-server
 * Chia DataLayer & DIG Network Capsule (`dApp/index.html` + `dApp/dig.json`).
 *
 * The resulting `dApp/index.html` has all CSS and JS inlined so it executes identically
 * from `https://vast.farm/dApp/`, any DIG Network node (`dig://`), IPFS, or offline `file://`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const versionPath = path.join(rootDir, 'VERSION');
const pkgPath = path.join(rootDir, 'package.json');
const appVersion = fs.existsSync(versionPath)
    ? fs.readFileSync(versionPath, 'utf8').trim()
    : JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || '3.2.0';
const distDir = path.join(rootDir, 'dist');
const assetsDir = path.join(distDir, 'assets');
const dappDir = path.join(rootDir, 'dApp');

fs.mkdirSync(dappDir, { recursive: true });

// Copy favicon into dist if present
const pubFavicon = path.join(rootDir, 'public', 'favicon.svg');
if (fs.existsSync(pubFavicon)) {
    fs.copyFileSync(pubFavicon, path.join(distDir, 'favicon.svg'));
    fs.copyFileSync(pubFavicon, path.join(dappDir, 'favicon.svg'));
}

const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
const cssContents = assetFiles
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n');

const jsContents = assetFiles
    .filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n;\n')
    .replace(/<\/script/gi, '<\\/script');

const serverlessHtml = `<!DOCTYPE html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="vast:capsule" content="DIG-Network-Serverless-v${appVersion}" />
    <meta name="vast:version" content="${appVersion}" />
    <title>Vast.Farm Serverless DIG dApp // Chia 3.0 PoS 2.0 + DataLayer</title>
    <style>${cssContents}</style>
  </head>
  <body class="bg-black text-gray-100 antialiased">
    <div id="root"></div>
    <script>window.__VAST_SERVERLESS_DAPP__ = true;</script>
    <script type="module">${jsContents}</script>
  </body>
</html>
`;

const dappIndexPath = path.join(dappDir, 'index.html');
fs.writeFileSync(dappIndexPath, serverlessHtml, 'utf8');

const indexSha256 = crypto
    .createHash('sha256')
    .update(Buffer.from(serverlessHtml, 'utf8'))
    .digest('hex');

const filesManifest = {
    '/dApp/index.html': `sha256:${indexSha256}`,
};

const wasmPath = path.join(distDir, 'wasm', 'vast_core.wasm');
if (fs.existsSync(wasmPath)) {
    const wasmBytes = fs.readFileSync(wasmPath);
    fs.copyFileSync(wasmPath, path.join(dappDir, 'vast_core.wasm'));
    const wasmSha = crypto.createHash('sha256').update(wasmBytes).digest('hex');
    filesManifest['/wasm/vast_core.wasm'] = `sha256:${wasmSha}`;
    filesManifest['/dApp/vast_core.wasm'] = `sha256:${wasmSha}`;
}

for (const docName of ['llms.txt', 'llms-full.txt']) {
    const srcDoc = fs.existsSync(path.join(distDir, docName))
        ? path.join(distDir, docName)
        : path.join(rootDir, 'public', docName);
    if (fs.existsSync(srcDoc)) {
        const docBytes = fs.readFileSync(srcDoc);
        fs.mkdirSync(distDir, { recursive: true });
        fs.copyFileSync(srcDoc, path.join(distDir, docName));
        fs.copyFileSync(srcDoc, path.join(dappDir, docName));
        const docSha = crypto.createHash('sha256').update(docBytes).digest('hex');
        filesManifest[`/${docName}`] = `sha256:${docSha}`;
        filesManifest[`/dApp/${docName}`] = `sha256:${docSha}`;
    }
}

const storeId = '0x766173746661726d646174616c6179657273696e676c65746f6e763330303031';
const digManifest = {
    protocol: 'DIG-Network-Capsule',
    version: appVersion,
    store_id: storeId,
    network: 'testnet11',
    dig_uri: `dig://${storeId.slice(2)}/dApp/index.html`,
    entrypoint: '/dApp/index.html',
    generated_at_iso: new Date().toISOString(),
    files: filesManifest,
};

fs.writeFileSync(
    path.join(dappDir, 'dig.json'),
    JSON.stringify(digManifest, null, 2),
    'utf8'
);

console.log(
    `Built Serverless DIG Network Capsule: dApp/index.html (${(serverlessHtml.length / 1024).toFixed(1)} KiB, sha256:${indexSha256.slice(0, 16)}…)`
);
