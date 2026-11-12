#!/usr/bin/env node
/**
 * `scripts/version.mjs`
 *
 * SemVer 2.0.0 Lockstep Release & Manifest Synchronizer for Vast.Farm (`vast-deployer`).
 *
 * Enforces strict Semantic Versioning 2.0.0 (https://semver.org/spec/v2.0.0.html) across:
 *   1. `VERSION` (single canonical source of truth)
 *   2. `package.json` (`version`)
 *   3. `rust/vast-core/Cargo.toml` (`[package] version`)
 *   4. `rust/vast-gateway/Cargo.toml` (`[package] version`)
 *   5. `rust/Cargo.lock` (`vast-core` & `vast-gateway` lock entries)
 *   6. `resources/js/lib/seedCapsule.js` (`VAST_APP_VERSION`)
 *   7. `.agent/skills/vast-deployer/resources/Dockerfile` (`ARG VAST_VERSION`)
 *   8. `.agent/skills/vast-deployer/resources/Dockerfile.engine` (`ARG VAST_VERSION`)
 *   9. `.agent/skills/vast-deployer/resources/Dockerfile.engine-v2` (`ARG VAST_VERSION`)
 *  10. `.agent/skills/vast-deployer/resources/k8s/02-configmap.yaml` (`app.kubernetes.io/version` + `VAST_APP_VERSION`)
 *  11. `.agent/skills/vast-deployer/resources/k8s/10-deployment-web.yaml` (`app.kubernetes.io/version` + `vast-pool:v<SEMVER>`)
 *  12. `.agent/skills/vast-deployer/resources/k8s/13-deployment-engine.yaml` (`app.kubernetes.io/version` + `vast-engine:v<SEMVER>`)
 *  13. `.agent/skills/vast-deployer/resources/k8s/14-deployment-engine-v2.yaml` (`app.kubernetes.io/version` + `vast-engine-v2:v<SEMVER>`)
 *
 * Usage:
 *   node scripts/version.mjs --current
 *   node scripts/version.mjs --check
 *   node scripts/version.mjs --bump <patch|minor|major> [--pre <alpha.1|rc.1>]
 *   node scripts/version.mjs --set <X.Y.Z[-prerelease][+build]>
 */

import fs from 'node:fs';
import path from 'node:path';

const SEMVER_REGEX =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const rootDir = process.cwd();
const rel = (p) => path.join(rootDir, p);

export function parseSemver(raw) {
    const cleaned = String(raw || '').trim().replace(/^v/, '');
    const m = SEMVER_REGEX.exec(cleaned);
    if (!m) {
        throw new Error(
            `Invalid SemVer 2.0.0 string "${raw}". Expected MAJOR.MINOR.PATCH[-prerelease][+build].`
        );
    }
    return {
        version: cleaned,
        major: Number(m[1]),
        minor: Number(m[2]),
        patch: Number(m[3]),
        prerelease: m[4] || null,
        build: m[5] || null,
    };
}

export function bumpSemver(currentRaw, level, preTag = null) {
    const cur = parseSemver(currentRaw);
    let { major, minor, patch } = cur;
    if (level === 'major') {
        major += 1;
        minor = 0;
        patch = 0;
    } else if (level === 'minor') {
        minor += 1;
        patch = 0;
    } else if (level === 'patch') {
        // Per SemVer 2.0.0: bumping patch on a pre-release of X.Y.Z without --pre promotes to X.Y.Z
        if (!cur.prerelease || preTag) {
            patch += 1;
        }
    } else {
        throw new Error(`Unknown bump level "${level}". Expected patch, minor, or major.`);
    }
    const base = `${major}.${minor}.${patch}`;
    const next = preTag ? `${base}-${preTag}` : base;
    return parseSemver(next).version;
}

function imageTagForSemver(version) {
    // Docker tags forbid '+', so convert build metadata '+' to '_' while preserving SemVer prefix `v`
    return `v${version.replace(/\+/g, '_')}`;
}

function updateCargoLockPackage(lockContent, crateName, version) {
    const pattern = new RegExp(
        `(name = "${crateName}"\\nversion = ")([^"]+)(")`,
        'g'
    );
    return lockContent.replace(pattern, `$1${version}$3`);
}

export function syncAllFiles(targetVersion) {
    const parsed = parseSemver(targetVersion);
    const ver = parsed.version;
    const imgTag = imageTagForSemver(ver);

    // 1. VERSION
    fs.writeFileSync(rel('VERSION'), `${ver}\n`, 'utf8');

    // 2. package.json
    const pkgPath = rel('package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.version = ver;
    fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 4)}\n`, 'utf8');

    // 3 & 4. Cargo.toml crates
    for (const crateToml of ['rust/vast-core/Cargo.toml', 'rust/vast-gateway/Cargo.toml']) {
        const p = rel(crateToml);
        const updated = fs
            .readFileSync(p, 'utf8')
            .replace(/^version = "[^"]+"/m, `version = "${ver}"`);
        fs.writeFileSync(p, updated, 'utf8');
    }

    // 5. rust/Cargo.lock
    const lockPath = rel('rust/Cargo.lock');
    if (fs.existsSync(lockPath)) {
        let lockTxt = fs.readFileSync(lockPath, 'utf8');
        lockTxt = updateCargoLockPackage(lockTxt, 'vast-core', ver);
        lockTxt = updateCargoLockPackage(lockTxt, 'vast-gateway', ver);
        fs.writeFileSync(lockPath, lockTxt, 'utf8');
    }

    // 6. resources/js/lib/seedCapsule.js
    const seedPath = rel('resources/js/lib/seedCapsule.js');
    const seedUpdated = fs
        .readFileSync(seedPath, 'utf8')
        .replace(
            /export const VAST_APP_VERSION = '[^']+';/,
            `export const VAST_APP_VERSION = '${ver}';`
        );
    fs.writeFileSync(seedPath, seedUpdated, 'utf8');

    // 7, 8, 9. Dockerfiles
    for (const df of [
        '.agent/skills/vast-deployer/resources/Dockerfile',
        '.agent/skills/vast-deployer/resources/Dockerfile.engine',
        '.agent/skills/vast-deployer/resources/Dockerfile.engine-v2',
    ]) {
        const p = rel(df);
        const updated = fs
            .readFileSync(p, 'utf8')
            .replace(/ARG VAST_VERSION="[^"]+"/g, `ARG VAST_VERSION="${ver}"`);
        fs.writeFileSync(p, updated, 'utf8');
    }

    // 10. 02-configmap.yaml
    const cmPath = rel('.agent/skills/vast-deployer/resources/k8s/02-configmap.yaml');
    const cmUpdated = fs
        .readFileSync(cmPath, 'utf8')
        .replace(/app\.kubernetes\.io\/version: "[^"]+"/g, `app.kubernetes.io/version: "${ver}"`)
        .replace(/VAST_APP_VERSION: "[^"]+"/g, `VAST_APP_VERSION: "${ver}"`);
    fs.writeFileSync(cmPath, cmUpdated, 'utf8');

    // 11, 12, 13. Kubernetes Deployment manifests (immutable SemVer image tags — never :latest)
    const k8sDeployments = [
        {
            file: '.agent/skills/vast-deployer/resources/k8s/10-deployment-web.yaml',
            imageName: 'vast-pool',
        },
        {
            file: '.agent/skills/vast-deployer/resources/k8s/13-deployment-engine.yaml',
            imageName: 'vast-engine',
        },
        {
            file: '.agent/skills/vast-deployer/resources/k8s/14-deployment-engine-v2.yaml',
            imageName: 'vast-engine-v2',
        },
    ];

    for (const { file, imageName } of k8sDeployments) {
        const p = rel(file);
        const imgRegex = new RegExp(`image:\\s*${imageName}:[^\\s]+`, 'g');
        const updated = fs
            .readFileSync(p, 'utf8')
            .replace(/app\.kubernetes\.io\/version: "[^"]+"/g, `app.kubernetes.io/version: "${ver}"`)
            .replace(imgRegex, `image: ${imageName}:${imgTag}`);
        fs.writeFileSync(p, updated, 'utf8');
    }

    return { version: ver, imageTag: imgTag };
}

export function checkAllFiles() {
    const rawVer = fs.readFileSync(rel('VERSION'), 'utf8').trim();
    const { version: ver } = parseSemver(rawVer);
    const imgTag = imageTagForSemver(ver);
    const errors = [];

    const pkg = JSON.parse(fs.readFileSync(rel('package.json'), 'utf8'));
    if (pkg.version !== ver) {
        errors.push(`package.json version "${pkg.version}" != VERSION "${ver}"`);
    }

    for (const crateToml of ['rust/vast-core/Cargo.toml', 'rust/vast-gateway/Cargo.toml']) {
        const txt = fs.readFileSync(rel(crateToml), 'utf8');
        const m = /^version = "([^"]+)"/m.exec(txt);
        if (!m || m[1] !== ver) {
            errors.push(`${crateToml} version "${m?.[1]}" != VERSION "${ver}"`);
        }
    }

    const lockPath = rel('rust/Cargo.lock');
    if (fs.existsSync(lockPath)) {
        const lockTxt = fs.readFileSync(lockPath, 'utf8');
        for (const crateName of ['vast-core', 'vast-gateway']) {
            const m = new RegExp(`name = "${crateName}"\\nversion = "([^"]+)"`).exec(lockTxt);
            if (!m || m[1] !== ver) {
                errors.push(`rust/Cargo.lock ${crateName} version "${m?.[1]}" != VERSION "${ver}"`);
            }
        }
    }

    const seedTxt = fs.readFileSync(rel('resources/js/lib/seedCapsule.js'), 'utf8');
    const seedMatch = /export const VAST_APP_VERSION = '([^']+)';/.exec(seedTxt);
    if (!seedMatch || seedMatch[1] !== ver) {
        errors.push(`seedCapsule.js VAST_APP_VERSION "${seedMatch?.[1]}" != VERSION "${ver}"`);
    }

    for (const df of [
        '.agent/skills/vast-deployer/resources/Dockerfile',
        '.agent/skills/vast-deployer/resources/Dockerfile.engine',
        '.agent/skills/vast-deployer/resources/Dockerfile.engine-v2',
    ]) {
        const txt = fs.readFileSync(rel(df), 'utf8');
        if (!txt.includes(`ARG VAST_VERSION="${ver}"`)) {
            errors.push(`${df} missing ARG VAST_VERSION="${ver}"`);
        }
    }

    const cmTxt = fs.readFileSync(
        rel('.agent/skills/vast-deployer/resources/k8s/02-configmap.yaml'),
        'utf8'
    );
    if (!cmTxt.includes(`VAST_APP_VERSION: "${ver}"`)) {
        errors.push(`02-configmap.yaml missing VAST_APP_VERSION: "${ver}"`);
    }

    const deployments = [
        ['.agent/skills/vast-deployer/resources/k8s/10-deployment-web.yaml', `vast-pool:${imgTag}`],
        ['.agent/skills/vast-deployer/resources/k8s/13-deployment-engine.yaml', `vast-engine:${imgTag}`],
        ['.agent/skills/vast-deployer/resources/k8s/14-deployment-engine-v2.yaml', `vast-engine-v2:${imgTag}`],
    ];
    for (const [file, expectedImg] of deployments) {
        const txt = fs.readFileSync(rel(file), 'utf8');
        if (txt.includes(':latest')) {
            errors.push(`${file} still uses mutable ":latest" tag instead of immutable SemVer tag "${expectedImg}"`);
        }
        if (!txt.includes(`image: ${expectedImg}`)) {
            errors.push(`${file} missing expected immutable image "${expectedImg}"`);
        }
        if (!txt.includes(`app.kubernetes.io/version: "${ver}"`)) {
            errors.push(`${file} missing app.kubernetes.io/version: "${ver}"`);
        }
    }

    return { ok: errors.length === 0, version: ver, imageTag: imgTag, errors };
}

// CLI entrypoint when executed directly
const isMain =
    process.argv[1] &&
    path.resolve(process.argv[1]) === path.resolve(path.join(rootDir, 'scripts', 'version.mjs'));

if (isMain) {
    const args = process.argv.slice(2);
    const getArg = (flag) => {
        const idx = args.indexOf(flag);
        return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
    };

    try {
        if (args.includes('--current')) {
            const raw = fs.readFileSync(rel('VERSION'), 'utf8').trim();
            process.stdout.write(`${parseSemver(raw).version}\n`);
            process.exit(0);
        }

        if (args.includes('--set')) {
            const target = getArg('--set');
            if (!target) throw new Error('Missing value for --set <X.Y.Z>');
            const res = syncAllFiles(target);
            console.log(`[semver] Synchronized 13 artifacts to v${res.version} (image tag: ${res.imageTag})`);
            process.exit(0);
        }

        if (args.includes('--bump')) {
            const level = getArg('--bump');
            const pre = getArg('--pre');
            const current = fs.readFileSync(rel('VERSION'), 'utf8').trim();
            const next = bumpSemver(current, level, pre);
            const res = syncAllFiles(next);
            console.log(
                `[semver] Bumped ${current} -> ${res.version} (${level}) across 13 artifacts (image tag: ${res.imageTag})`
            );
            process.exit(0);
        }

        // Default or --check
        const report = checkAllFiles();
        if (!report.ok) {
            console.error(`[semver] FAILED lockstep check for v${report.version}:`);
            for (const err of report.errors) {
                console.error(`  - ${err}`);
            }
            process.exit(1);
        }
        console.log(
            `[semver] OK — All 13 workspace, Cargo, Docker & Kubernetes artifacts locked at v${report.version} (${report.imageTag})`
        );
    } catch (err) {
        console.error(`[semver] ERROR: ${err.message}`);
        process.exit(1);
    }
}
