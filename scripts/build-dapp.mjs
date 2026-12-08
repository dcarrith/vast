/**
 * `scripts/build-dapp.mjs`
 *
 * Packages the Vite production SPA into a 100% self-contained, zero-server
 * Chia DataLayer & DIG Network Capsule (`dApp/index.html` + `dApp/dig.json`).
 *
 * While `dist/` uses code-split ES chunks (`<= 350 KiB` per chunk) for fast HTTP/2
 * web delivery, `dApp/index.html` compiles an isolated `inlineDynamicImports: true`
 * single-module bundle in `.tmp/dapp-inline` so it executes identically with zero
 * relative chunk imports from `https://vast.farm/dApp/`, any DIG Network node (`dig://`),
 * IPFS, or offline `file://`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build as viteBuild } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = process.cwd();
const versionPath = path.join(rootDir, 'VERSION');
const pkgPath = path.join(rootDir, 'package.json');
const appVersion = fs.existsSync(versionPath)
    ? fs.readFileSync(versionPath, 'utf8').trim()
    : JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || '3.5.0';
const distDir = path.join(rootDir, 'dist');
const dappDir = path.join(rootDir, 'dApp');
const inlineOutDir = path.join(rootDir, '.tmp', 'dapp-inline');

fs.mkdirSync(dappDir, { recursive: true });
fs.mkdirSync(path.dirname(inlineOutDir), { recursive: true });

// Build a single-chunk, zero-external-import bundle specifically for air-gapped /dApp/index.html
await viteBuild({
    configFile: false,
    root: rootDir,
    logLevel: 'warn',
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(rootDir, 'resources/js'),
        },
    },
    build: {
        outDir: inlineOutDir,
        emptyOutDir: true,
        assetsDir: 'assets',
        sourcemap: false,
        cssCodeSplit: false,
        chunkSizeWarningLimit: 1024,
        rollupOptions: {
            output: {
                inlineDynamicImports: true,
            },
        },
    },
});

// Copy favicon into dist and dApp if present
const pubFavicon = path.join(rootDir, 'public', 'favicon.svg');
if (fs.existsSync(pubFavicon)) {
    fs.mkdirSync(distDir, { recursive: true });
    fs.copyFileSync(pubFavicon, path.join(distDir, 'favicon.svg'));
    fs.copyFileSync(pubFavicon, path.join(dappDir, 'favicon.svg'));
}

const inlineAssetsDir = path.join(inlineOutDir, 'assets');
const assetFiles = fs.existsSync(inlineAssetsDir) ? fs.readdirSync(inlineAssetsDir) : [];
const cssContents = assetFiles
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(path.join(inlineAssetsDir, f), 'utf8'))
    .join('\n');

const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));
if (jsFiles.length !== 1) {
    throw new Error(
        `Expected exactly 1 self-contained JS bundle in ${inlineAssetsDir}, found ${jsFiles.length}`
    );
}
const jsContents = fs
    .readFileSync(path.join(inlineAssetsDir, jsFiles[0]), 'utf8')
    .replace(/<\/script/gi, '<\\/script');

// Clean up intermediate inline build directory
fs.rmSync(inlineOutDir, { recursive: true, force: true });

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

const medicSrcPath = path.join(rootDir, 'scripts', 'vast-medic.mjs');
if (fs.existsSync(medicSrcPath)) {
    const medicBytes = fs.readFileSync(medicSrcPath);
    fs.mkdirSync(distDir, { recursive: true });
    fs.copyFileSync(medicSrcPath, path.join(distDir, 'vast-medic.mjs'));
    fs.copyFileSync(medicSrcPath, path.join(dappDir, 'vast-medic.mjs'));
    const medicSha = crypto.createHash('sha256').update(medicBytes).digest('hex');
    filesManifest['/vast-medic.mjs'] = `sha256:${medicSha}`;
    filesManifest['/dApp/vast-medic.mjs'] = `sha256:${medicSha}`;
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
