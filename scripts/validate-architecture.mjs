/**
 * `scripts/validate-architecture.mjs`
 *
 * Deterministic AST/source & build-artifact validator enforcing Vast.Farm's
 * Open-Source `SKILL.md` Commons dogfooding guardrails (`.agent/skills/oss-skills-dogfooding/SKILL.md`):
 *   1. `0` hardcoded 3/4/6/8-digit CSS `#hex` color literals across `V3App.jsx`,
 *      `resources/js/views/*.jsx`, `resources/js/Components/modern/*.jsx`,
 *      `DualLoopAgentArchitectureSvg.jsx`, and `SovereignStackWorkbench.jsx`.
 *   2. Deep-Module line-count ceiling (`<= 2,250` LOC) across `resources/js/views/*.jsx`,
 *      `rust/vast-core/src/*.rs`, and `rust/vast-gateway/src/*.rs` (`mattpocock/skills`).
 *   3. Zero drift on `public/llms.txt` & `public/llms-full.txt` (`coreyhaines31/marketingskills`).
 *   4. Production Vite chunk budget (`<= 350 KiB` per `dist/assets/*.js`) and 100%
 *      self-contained `dApp/index.html` (`0` relative ES module chunk imports) when built
 *      (`addyosmani/web-quality-skills`).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateLlmsDocuments } from './build-llms-full.mjs';

const CSS_HEX_LITERAL_RE = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const MAX_DEEP_MODULE_LINES = 2250;
const MAX_CHUNK_BYTES = 350 * 1024;

function listFilesWithExt(dirPath, ext) {
    if (!fs.existsSync(dirPath)) return [];
    return fs
        .readdirSync(dirPath)
        .filter((name) => name.endsWith(ext))
        .map((name) => path.join(dirPath, name));
}

export function validateArchitecture(repoRoot = process.cwd()) {
    const violations = [];

    // 1. Required dogfooding playbook & semantic design-token files
    const requiredFiles = [
        '.agent/skills/oss-skills-dogfooding/SKILL.md',
        'resources/css/design-tokens.css',
        'resources/js/lib/designTokens.js',
    ];
    for (const rel of requiredFiles) {
        if (!fs.existsSync(path.join(repoRoot, rel))) {
            violations.push(`Missing required dogfooding artifact: ${rel}`);
        }
    }

    // 2. 0-Hex semantic design-token rule across views & modern UI components
    const zeroHexTargets = [
        path.join(repoRoot, 'resources/js/V3App.jsx'),
        path.join(repoRoot, 'resources/js/Components/DualLoopAgentArchitectureSvg.jsx'),
        path.join(repoRoot, 'resources/js/Components/SovereignStackWorkbench.jsx'),
        path.join(repoRoot, 'resources/js/Components/AutonomicOnboardingModal.jsx'),
        path.join(repoRoot, 'resources/js/Components/AutonomicAutoHealWorkbench.jsx'),
        ...listFilesWithExt(path.join(repoRoot, 'resources/js/views'), '.jsx'),
        ...listFilesWithExt(path.join(repoRoot, 'resources/js/Components/modern'), '.jsx'),
    ];
    for (const filePath of zeroHexTargets) {
        if (!fs.existsSync(filePath)) continue;
        const rel = path.relative(repoRoot, filePath);
        const lines = fs.readFileSync(filePath, 'utf8').split('\n');
        lines.forEach((line, idx) => {
            const matches = line.match(CSS_HEX_LITERAL_RE);
            if (matches) {
                violations.push(
                    `Hardcoded CSS #hex literal in ${rel}:${idx + 1} (${matches.join(', ')}) — use VAST_UI_TOKENS / design-tokens.css`
                );
            }
        });
    }

    // 3. Deep-Module line-count ceiling (<= 2,250 lines)
    const moduleTargets = [
        ...listFilesWithExt(path.join(repoRoot, 'resources/js/views'), '.jsx'),
        ...listFilesWithExt(path.join(repoRoot, 'rust/vast-core/src'), '.rs'),
        ...listFilesWithExt(path.join(repoRoot, 'rust/vast-gateway/src'), '.rs'),
    ];
    for (const filePath of moduleTargets) {
        const rel = path.relative(repoRoot, filePath);
        const lineCount = fs.readFileSync(filePath, 'utf8').split('\n').length;
        if (lineCount > MAX_DEEP_MODULE_LINES) {
            violations.push(
                `Deep-Module ceiling exceeded in ${rel}: ${lineCount} lines > ${MAX_DEEP_MODULE_LINES} max`
            );
        }
    }

    // 4. Zero-drift llms.txt & llms-full.txt check
    const versionPath = path.join(repoRoot, 'VERSION');
    if (fs.existsSync(versionPath)) {
        const appVersion = fs.readFileSync(versionPath, 'utf8').trim();
        const { llmsTxt, llmsFullTxt } = generateLlmsDocuments(appVersion);
        const curShortPath = path.join(repoRoot, 'public/llms.txt');
        const curFullPath = path.join(repoRoot, 'public/llms-full.txt');
        if (!fs.existsSync(curShortPath) || fs.readFileSync(curShortPath, 'utf8') !== llmsTxt) {
            violations.push('public/llms.txt is missing or out of sync with scripts/build-llms-full.mjs');
        }
        if (!fs.existsSync(curFullPath) || fs.readFileSync(curFullPath, 'utf8') !== llmsFullTxt) {
            violations.push('public/llms-full.txt is missing or out of sync with scripts/build-llms-full.mjs');
        }
    }

    // 5. Production Vite chunk budget (<= 350 KiB) & self-contained /dApp/index.html check
    const distAssetsDir = path.join(repoRoot, 'dist/assets');
    let checkedChunks = 0;
    let maxChunkBytesObserved = 0;
    if (fs.existsSync(distAssetsDir)) {
        for (const fileName of listFilesWithExt(distAssetsDir, '.js')) {
            const sizeBytes = fs.statSync(fileName).size;
            checkedChunks += 1;
            if (sizeBytes > maxChunkBytesObserved) {
                maxChunkBytesObserved = sizeBytes;
            }
            if (sizeBytes > MAX_CHUNK_BYTES) {
                violations.push(
                    `Vite JS chunk exceeds 350 KiB budget: ${path.relative(repoRoot, fileName)} is ${(sizeBytes / 1024).toFixed(1)} KiB`
                );
            }
        }
    }

    const dappHtmlPath = path.join(repoRoot, 'dApp/index.html');
    if (fs.existsSync(dappHtmlPath)) {
        const html = fs.readFileSync(dappHtmlPath, 'utf8');
        if (!html.includes('window.__VAST_SERVERLESS_DAPP__ = true')) {
            violations.push('dApp/index.html is missing window.__VAST_SERVERLESS_DAPP__ = true bootstrap flag');
        }
        if (/\bfrom\s*["']\.\/[^"']+\.js["']/.test(html)) {
            violations.push(
                'dApp/index.html contains relative ES module chunk imports (breaks air-gapped dig:// & file:// execution)'
            );
        }
    }

    return {
        valid: violations.length === 0,
        checked_zero_hex_files: zeroHexTargets.length,
        checked_deep_modules: moduleTargets.length,
        checked_js_chunks: checkedChunks,
        max_chunk_kib: Number((maxChunkBytesObserved / 1024).toFixed(1)),
        violations,
    };
}

function runCli() {
    const report = validateArchitecture(process.cwd());
    if (!report.valid) {
        console.error('✗ OSS Skills Dogfooding Architecture Validation FAILED:');
        for (const v of report.violations) {
            console.error(`  - ${v}`);
        }
        process.exit(1);
    }
    console.log(
        `  ✓ OSS Skills Dogfooding architecture verified (${report.checked_zero_hex_files} 0-hex UI modules, ${report.checked_deep_modules} Deep Modules <= ${MAX_DEEP_MODULE_LINES} LOC, ${report.checked_js_chunks} JS chunks max ${report.max_chunk_kib} KiB <= 350 KiB)`
    );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    runCli();
}
