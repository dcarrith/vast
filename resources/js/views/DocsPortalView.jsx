import { useState } from 'react';
import {
    BookOpen,
    CheckCircle2,
    Cpu,
    Database,
    Globe,
    HardDrive,
    Layers,
    Lock,
    Shield,
    Terminal,
    Zap,
} from 'lucide-react';
import { MatrixWindow } from '../Components/MatrixCharts';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import { VAST_APP_VERSION } from '../lib/seedCapsule';

const STORE_HEX = '766173746661726d646174616c6179657273696e676c65746f6e763330303031';
const STORE_ID = `0x${STORE_HEX}`;
const DIG_NATIVE_URI = `dig://${STORE_HEX}/dApp/index.html`;
const DIG_LOCAL_NODE_URL = `http://localhost:4161/${STORE_HEX}/dApp/index.html`;
const DIG_SUBDOMAIN_URL = `https://${STORE_HEX}.dig.net/dApp/index.html`;
const POOL_URL_CANONICAL = 'https://vast.farm';
const MIRROR_CAPSULE_URL = 'https://vast.farm/dApp/index.html';

const ENDPOINT_ROWS = [
    {
        id: 'dig-native',
        plane: 'Serverless UI & Payout Claiming (DIG Protocol)',
        endpoint: DIG_NATIVE_URI,
        whoUsesIt: 'DIG-aware browsers, wallets, & AI agents',
        trustModel: 'Zero-trust: verified against Chia L1 DataLayer Merkle root',
    },
    {
        id: 'dig-local',
        plane: 'Sovereign Local DIG Node (P2P)',
        endpoint: DIG_LOCAL_NODE_URL,
        whoUsesIt: 'Farmers running a local DIG node (`dig-node`)',
        trustModel: 'Zero DNS / zero cloud reliance; served from local P2P replica',
    },
    {
        id: 'dig-gateway',
        plane: 'Public DIG Propagator / Peer Mesh',
        endpoint: DIG_SUBDOMAIN_URL,
        whoUsesIt: 'Any standard web browser (zero install)',
        trustModel: 'Any peer gateway works; WASM verifies SHA-256 Merkle proofs in-browser',
    },
    {
        id: 'https-mirror',
        plane: 'HTTPS Mirror Capsule & Offline `file://`',
        endpoint: MIRROR_CAPSULE_URL,
        whoUsesIt: 'Standard browsers or downloaded air-gapped `.html` file',
        trustModel: 'Defaults to `OFFLINE_CAPSULE`; opt-in Coinset L1 RPC verification',
    },
    {
        id: 'pool-intake',
        plane: 'Real-Time PlotNFT Partial Intake (`pool_url`)',
        endpoint: POOL_URL_CANONICAL,
        whoUsesIt: 'Chia Farmer daemon (`chia plotnft create -u ...`)',
        trustModel: 'Active PoS 1.0 & 2.0 (`<= 28s`) partial verifier + federated dBrain quorum',
    },
];

const STORAGE_SCHEMA_ROWS = [
    {
        keyPattern: 'PlotNFT Singleton (Chia L1 Coin)',
        tier: 'Tier 1: Chia Layer-1 Blockchain',
        contents: '32-byte `launcher_id`, owner public key, current `pool_url` & target puzzle hash',
        custody: '100% Farmer-owned on-chain coin (switch pools anytime)',
    },
    {
        keyPattern: 'Secure-The-Bag Coin Tree (Chia L1)',
        tier: 'Tier 1: Chia Layer-1 Blockchain',
        contents: 'Curried `(1 . conditions)` CLVM tree locking 0.875 XCH block rewards per farmer leaf',
        custody: 'Math-locked escrow — zero admin private key; only unwinds to farmer wallets',
    },
    {
        keyPattern: 'farmer/0x<launcher_id>',
        tier: 'Tier 2: Chia DataLayer + DIG P2P',
        contents: 'Display name, `xch1`/`txch1` payout puzzle hash, difficulty, 24h PoS1/PoS2 points, TiB, paid mojos',
        custody: 'SHA-256 Merkle-committed on L1 & replicated across DIG archive nodes',
    },
    {
        keyPattern: 'bag/<bag_id> & block/<height>',
        tier: 'Tier 2: Chia DataLayer + DIG P2P',
        contents: 'Bag root puzzle hash, genesis parent coin, leaf targets, winning block height & PoS strength',
        custody: 'Publicly auditable receipt book enabling 1-click offline `SpendBundle` unwinding',
    },
    {
        keyPattern: 'agent/<id> & dbrain/<id>',
        tier: 'Tier 2: Chia DataLayer + DIG P2P',
        contents: '`DBRAIN-v1.3` Verifier Swarm DIDs, witnessed partials, and WOTS+ PQC cognitive capsules',
        custody: 'Signed M-of-N (`CHIP-0043`) Clear-Sign attestations & 5-lobe memory capsules',
    },
    {
        keyPattern: 'vast.sqlite (WAL) + Browser Storage',
        tier: 'Tier 3: Rust Edge Intake & Client',
        contents: 'Sub-second partial replay cache, 24h latency buckets, and browser theme / selected `launcher_id`',
        custody: 'Disposable performance index (~7.2 MiB RSS); private keys never leave farmer wallet',
    },
];

function CodeSnippet({ id, caption, code, copyLabel = 'Copy Snippet' }) {
    return (
        <figure className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <figcaption id={id} className="text-[11px] font-bold uppercase tracking-wider text-green-300">
                    {caption}
                </figcaption>
                <CopyButton text={code} label={copyLabel} ariaLabel={`Copy ${caption}`} />
            </div>
            <pre role="region" aria-labelledby={id} tabIndex={0} className="vast-code-block">
                <code>{code}</code>
            </pre>
        </figure>
    );
}

export default function DocsPortalView({
    dashboard,
    onNavigateView,
    currentTheme = { borderMuted: 'border-green-500/25', accentHex: '#22c55e' },
}) {
    const [activeTab, setActiveTab] = useState('layman');
    const dl = dashboard?.datalayer || {};
    const pool = dashboard?.pool || {};
    const targetPh =
        pool.target_puzzle_hash ||
        '0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58';

    const endpointColumns = [
        {
            key: 'plane',
            header: 'Network Plane',
            render: (r) => <span className="font-bold text-green-300">{r.plane}</span>,
        },
        {
            key: 'endpoint',
            header: 'Decentralized / Protocol Endpoint',
            render: (r) => (
                <div className="flex flex-wrap items-center gap-2">
                    <code className="break-all text-[11px] text-cyan-300">{r.endpoint}</code>
                    <CopyButton text={r.endpoint} label="Copy" ariaLabel={`Copy ${r.plane} endpoint`} />
                </div>
            ),
        },
        {
            key: 'whoUsesIt',
            header: 'Used By',
            render: (r) => <span className="text-gray-300">{r.whoUsesIt}</span>,
        },
        {
            key: 'trustModel',
            header: 'Security & Trust Model',
            render: (r) => <span className="text-gray-300">{r.trustModel}</span>,
        },
    ];

    const storageColumns = [
        {
            key: 'keyPattern',
            header: 'Record / Key',
            render: (r) => <code className="text-amber-300 font-bold">{r.keyPattern}</code>,
        },
        {
            key: 'tier',
            header: 'Storage Layer',
            render: (r) => <span className="text-green-300">{r.tier}</span>,
        },
        {
            key: 'contents',
            header: 'What Is Stored Here',
            render: (r) => <span className="text-gray-300">{r.contents}</span>,
        },
        {
            key: 'custody',
            header: 'Plain-English Guarantee',
            render: (r) => <span className="text-cyan-200">{r.custody}</span>,
        },
    ];

    const tabs = [
        {
            id: 'layman',
            label: '01 // Plain-English & Visual Guide',
            render: () => (
                <div className="space-y-6">
                    {/* Analogy Banner */}
                    <div className="rounded border border-green-500/35 bg-green-500/10 p-4 space-y-2">
                        <div className="flex items-center gap-2 text-sm font-bold text-green-300">
                            <Globe className="w-4 h-4" aria-hidden="true" />
                            <span>In Plain English: How Vast.Farm Works Without Trusting a Middleman</span>
                        </div>
                        <p className="text-gray-200 leading-relaxed">
                            Traditional crypto pools work like a private company bank account: you point your drives at
                            their server, hope their SQL database does not lose your points, and wait for their hot
                            wallet to pay you. <strong>Vast.Farm flips all three pieces upside down</strong>:
                        </p>
                        <ul className="list-disc pl-5 space-y-1 text-gray-300">
                            <li>
                                <strong>BitTorrent-Style Website (DIG Network)</strong>: The dashboard and payout
                                claimer (`dApp/index.html` + WebAssembly) are published into Chia DataLayer and mirrored
                                peer-to-peer on the <strong>DIG Network</strong>. Even if `vast.farm` went dark, any DIG
                                peer or saved `.html` file still runs the entire app.
                            </li>
                            <li>
                                <strong>Your Blockchain PlotNFT Is Your Login</strong>: No email, no password, no KYC.
                                Creating or pointing a Chia PlotNFT on-chain automatically registers your farm.
                            </li>
                            <li>
                                <strong>Glass Vault Payouts (`Secure-The-Bag`)</strong>: Pool block rewards lock into a
                                keyless Chia smart coin tree where every farmer&apos;s exact payout address and amount
                                are baked into the math. Nobody can steal it, and you can claim your XCH yourself at any
                                time.
                            </li>
                        </ul>
                    </div>

                    {/* Core 3 Architecture Pillars (Preserves existing suite heading text) */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-2">
                            <div className="font-bold text-green-400">1. Ultra-Light Rust Gateway</div>
                            <p className="text-gray-300 leading-relaxed">
                                Replaced 6 heavy PHP/Nginx/MariaDB/Redis/Reverb/Worker pods (~1.5 GB RAM) with a
                                compiled non-root Rust `axum` + `rusqlite` WAL + `vast-core` binary (~7.2 MiB RSS,
                                `alpine:3.21`, 0 Trivy CVEs).
                            </p>
                        </div>
                        <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-2">
                            <div className="font-bold text-cyan-400">2. Chia 3.0 CHIP-0048 &amp; CHIP-0059</div>
                            <p className="text-gray-300 leading-relaxed">
                                Full dual-stack support for Pooling v1 and Chia 3.0 Pooling v2 (`/v2/*`), `chia plots
                                create2` even k-sizes (`18..28`), `plot_strength` (`2..32`), and `PR #21479` `PUT
                                /farmer` `signature: null` compatibility.
                            </p>
                        </div>
                        <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-2">
                            <div className="font-bold text-amber-300">3. DataLayer + DIG + Secure-The-Bag</div>
                            <p className="text-gray-300 leading-relaxed">
                                Every farmer balance is Merkle-committed in Chia DataLayer and every payout batch is
                                locked in a signature-free CLVM coin-tree unwindable directly from `/dApp/` on DIG
                                Network.
                            </p>
                        </div>
                    </div>

                    {/* Visual SVG Diagram: End-to-End Lifecycle */}
                    <figure className="rounded border border-green-500/30 bg-black/85 p-4 space-y-3">
                        <figcaption className="text-xs font-bold uppercase tracking-wider text-green-400">
                            Visual Map 1 // End-to-End Farm Registration, Partial Proof, DataLayer Sync &amp; Self-Custody Payout Flow
                        </figcaption>
                        <div className="overflow-x-auto">
                            <svg
                                viewBox="0 0 920 260"
                                className="w-full min-w-[680px] h-auto"
                                role="img"
                                aria-labelledby="vast-lifecycle-svg-title vast-lifecycle-svg-desc"
                            >
                                <title id="vast-lifecycle-svg-title">
                                    Vast.Farm four-stage decentralized pooling lifecycle diagram
                                </title>
                                <desc id="vast-lifecycle-svg-desc">
                                    Stage 1: Farmer mints a PlotNFT on Chia L1 and sends PoS 1.0 or 2.0 partials to
                                    https://vast.farm. Stage 2: Rust Gateway and dBrain Verifier Quorum validate proofs
                                    and anchor the SHA-256 Merkle root into Chia DataLayer. Stage 3: DIG Network P2P
                                    nodes mirror the serverless dApp and Merkle proofs via dig:// URI. Stage 4: Block
                                    rewards lock into Secure-The-Bag CLVM coin trees on Chia L1 so farmers claim XCH
                                    directly to their wallet without needing pool permission.
                                </desc>

                                <defs>
                                    <marker
                                        id="vast-arrow-green"
                                        viewBox="0 0 10 10"
                                        refX="8"
                                        refY="5"
                                        markerWidth="6"
                                        markerHeight="6"
                                        orient="auto-start-reverse"
                                    >
                                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#22c55e" />
                                    </marker>
                                    <marker
                                        id="vast-arrow-cyan"
                                        viewBox="0 0 10 10"
                                        refX="8"
                                        refY="5"
                                        markerWidth="6"
                                        markerHeight="6"
                                        orient="auto-start-reverse"
                                    >
                                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#06b6d4" />
                                    </marker>
                                </defs>

                                {/* Box 1: Farmer Rig */}
                                <rect x="16" y="32" width="195" height="186" rx="4" fill="#05130a" stroke="#22c55e" strokeWidth="1.5" />
                                <text x="28" y="56" fill="#4ade80" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 1: YOUR FARM
                                </text>
                                <text x="28" y="78" fill="#f3f4f6" fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    Chia Harvester + PlotNFT
                                </text>
                                <text x="28" y="102" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • PlotNFT Launcher ID (0x...)
                                </text>
                                <text x="28" y="120" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • PoS 2.0 k18..k28 / PoS 1 k32
                                </text>
                                <text x="28" y="138" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Auto-registers on 1st proof
                                </text>
                                <text x="28" y="162" fill="#86efac" fontSize="10" fontFamily="monospace">
                                    Keys stay in YOUR wallet!
                                </text>
                                <text x="28" y="196" fill="#06b6d4" fontSize="9.5" fontFamily="monospace">
                                    pool_url: https://vast.farm
                                </text>

                                {/* Arrow 1 -> 2 */}
                                <line x1="211" y1="115" x2="245" y2="115" stroke="#22c55e" strokeWidth="2" markerEnd="url(#vast-arrow-green)" />
                                <text x="214" y="105" fill="#4ade80" fontSize="8.5" fontFamily="monospace">
                                    /v2/partial
                                </text>

                                {/* Box 2: Verifier Intake */}
                                <rect x="248" y="32" width="200" height="186" rx="4" fill="#051014" stroke="#06b6d4" strokeWidth="1.5" />
                                <text x="260" y="56" fill="#22d3ee" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 2: PROOF INTAKE
                                </text>
                                <text x="260" y="78" fill="#f3f4f6" fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    Rust Gateway + Quorum
                                </text>
                                <text x="260" y="102" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Checks PoS2 proof &lt;= 28s
                                </text>
                                <text x="260" y="120" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Credits farmer points
                                </text>
                                <text x="260" y="138" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • 3-of-4 dBrain Clear-Sign
                                </text>
                                <text x="260" y="162" fill="#67e8f9" fontSize="10" fontFamily="monospace">
                                    Recomputes SHA-256 Root
                                </text>
                                <text x="260" y="196" fill="#4ade80" fontSize="9.5" fontFamily="monospace">
                                    7.2 MiB RSS • 0 CVEs
                                </text>

                                {/* Arrow 2 -> 3 */}
                                <line x1="448" y1="115" x2="482" y2="115" stroke="#06b6d4" strokeWidth="2" markerEnd="url(#vast-arrow-cyan)" />
                                <text x="451" y="105" fill="#67e8f9" fontSize="8.5" fontFamily="monospace">
                                    KV Diff
                                </text>

                                {/* Box 3: DataLayer + DIG */}
                                <rect x="485" y="32" width="200" height="186" rx="4" fill="#0d1106" stroke="#eab308" strokeWidth="1.5" />
                                <text x="497" y="56" fill="#fde047" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 3: PUBLIC RECEIPTS
                                </text>
                                <text x="497" y="78" fill="#f3f4f6" fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    DataLayer + DIG Network
                                </text>
                                <text x="497" y="102" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Store: 0x76617374...3031
                                </text>
                                <text x="497" y="120" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Mirrors /dApp/index.html
                                </text>
                                <text x="497" y="138" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Mirrors farmer/* &amp; bag/*
                                </text>
                                <text x="497" y="162" fill="#fde047" fontSize="10" fontFamily="monospace">
                                    Censorship-proof P2P mesh
                                </text>
                                <text x="497" y="196" fill="#22d3ee" fontSize="9.5" fontFamily="monospace">
                                    dig://766173...31/dApp/
                                </text>

                                {/* Arrow 3 -> 4 */}
                                <line x1="685" y1="115" x2="719" y2="115" stroke="#22c55e" strokeWidth="2" markerEnd="url(#vast-arrow-green)" />
                                <text x="688" y="105" fill="#4ade80" fontSize="8.5" fontFamily="monospace">
                                    push_tx
                                </text>

                                {/* Box 4: Chia L1 Payouts */}
                                <rect x="722" y="32" width="182" height="186" rx="4" fill="#06150b" stroke="#22c55e" strokeWidth="1.5" />
                                <text x="734" y="56" fill="#4ade80" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 4: GLASS VAULT
                                </text>
                                <text x="734" y="78" fill="#f3f4f6" fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    Chia L1 Secure-The-Bag
                                </text>
                                <text x="734" y="102" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • 0.875 XCH locked in CLVM
                                </text>
                                <text x="734" y="120" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Zero admin keys exist
                                </text>
                                <text x="734" y="138" fill="#9ca3af" fontSize="10" fontFamily="monospace">
                                    • Unwind from ANY DIG peer
                                </text>
                                <text x="734" y="162" fill="#86efac" fontSize="10" fontFamily="monospace">
                                    Lands in xch1 / txch1!
                                </text>
                                <text x="734" y="196" fill="#fde047" fontSize="9.5" fontFamily="monospace">
                                    100% Self-Custody
                                </text>
                            </svg>
                        </div>
                    </figure>

                    {/* Plain-English FAQ Accordion (`modern-web-guidance` `accordion`: non-exclusive `<details>`, no headings inside `<summary>`) */}
                    <section className="vast-accordion" aria-labelledby="vast-docs-faq-heading">
                        <h3 id="vast-docs-faq-heading" className="text-sm font-sans font-bold uppercase tracking-wider text-green-300">
                            Frequently Asked Questions (Plain English)
                        </h3>

                        <details open>
                            <summary>What happens if https://vast.farm goes offline or disappears?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300 leading-relaxed space-y-2">
                                <p>
                                    Two things protect you completely: (1) Your plots belong to your on-chain{' '}
                                    <strong>PlotNFT</strong>, so you can run one command (`chia plotnft change_pool`) to
                                    switch to solo farming or another pool without re-plotting a single drive. (2) Any
                                    unpaid XCH rewards already anchored into a <strong>Secure-The-Bag</strong> coin tree
                                    sit on the Chia blockchain itself — you can open the Vast.Farm dApp from any{' '}
                                    <strong>DIG Network</strong> peer (`dig://...`), click{' '}
                                    <strong>Unwind SpendBundle</strong>, and withdraw your exact XCH directly to your
                                    wallet.
                                </p>
                            </div>
                        </details>

                        <details>
                            <summary>Why are there two URLs — a DIG Network endpoint and https://vast.farm?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300 leading-relaxed space-y-2">
                                <p>
                                    Think of <strong>DIG Network (`dig://...`)</strong> as the unstoppable decentralized
                                    website and public accounting ledger, and <strong>`https://vast.farm`</strong> as
                                    the live high-speed radio tower that catches your harvester&apos;s 28-second Chia
                                    proof-of-space partials. Static P2P file networks mirror files and Merkle state
                                    globally, while your Chia Farmer daemon needs a low-latency HTTPS endpoint (`POST
                                    /v2/partial`) to validate real-time signage points.
                                </p>
                            </div>
                        </details>

                        <details>
                            <summary>Do I need to create an account, password, or hand over my wallet keys?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300 leading-relaxed space-y-2">
                                <p>
                                    <strong>Never.</strong> You never type a seed phrase, private key, email, or
                                    password into Vast.Farm. Your Chia farmer authenticates partial submissions
                                    automatically using the PlotNFT&apos;s dedicated BLS authentication key, and payouts
                                    go straight to your `xch1...` (mainnet) or `txch1...` (testnet11) wallet address.
                                </p>
                            </div>
                        </details>

                        <details>
                            <summary>Can I farm both classic k32 plots and new Chia 3.0 PoS 2.0 plots at the same time?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300 leading-relaxed space-y-2">
                                <p>
                                    <strong>Yes!</strong> Vast.Farm runs a dual-stack engine (`vast-engine` v1 +{' '}
                                    `vast-engine-v2` `CHIP-0048`/`CHIP-0059`). Your existing `k32` PoS 1.0 harvesters
                                    and new `chia plots create2` even k-size (`k18..k28`, strength `2..32`) harvesters
                                    can farm side-by-side into the exact same PlotNFT Launcher ID.
                                </p>
                            </div>
                        </details>
                    </section>
                </div>
            ),
        },
        {
            id: 'dig-storage',
            label: '02 // DIG Endpoints & Data Storage',
            render: () => (
                <div className="space-y-6">
                    <div className="rounded border border-cyan-500/35 bg-cyan-500/10 p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-cyan-300">
                                Canonical Chia DataLayer Singleton Store ID (`vastfarmdatalayersingletonv30001`)
                            </span>
                            <CopyButton
                                text={STORE_ID}
                                label="Copy Store ID"
                                ariaLabel="Copy Chia DataLayer Store ID"
                            />
                        </div>
                        <code className="block break-all text-xs text-white">{STORE_ID}</code>
                        <p className="text-gray-300 leading-relaxed">
                            Once deployed to the DIG Network, the dApp capsule (`/dApp/index.html`, `/dApp/vast_core.wasm`,
                            `/dApp/dig.json`, `/dApp/llms-full.txt`) and live pool Merkle KV tree are addressed by this
                            permanent 32-byte Chia DataLayer Singleton ID — nobody can hijack the domain or alter the UI
                            code without breaking the on-chain SHA-256 Merkle root (`{String(dl.root_hash || '').slice(0, 22)}…`).
                        </p>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-sm font-sans font-bold uppercase tracking-wider text-green-300">
                            Decentralized DIG Network &amp; Pooling Endpoint Matrix
                        </h3>
                        <ResponsiveTable
                            caption="Decentralized DIG Network and Chia Pooling endpoints for Vast.Farm"
                            columns={endpointColumns}
                            rows={ENDPOINT_ROWS}
                            getRowKey={(r) => r.id}
                        />
                    </div>

                    {/* Visual SVG Diagram: 3-Tier Storage Architecture */}
                    <figure className="rounded border border-green-500/30 bg-black/85 p-4 space-y-3">
                        <figcaption className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            Visual Map 2 // Where Farmer Data Lives — The 3-Tier Verifiable Storage Model
                        </figcaption>
                        <div className="overflow-x-auto">
                            <svg
                                viewBox="0 0 920 225"
                                className="w-full min-w-[680px] h-auto"
                                role="img"
                                aria-labelledby="vast-storage-svg-title vast-storage-svg-desc"
                            >
                                <title id="vast-storage-svg-title">
                                    Vast.Farm three-tier farmer data storage architecture
                                </title>
                                <desc id="vast-storage-svg-desc">
                                    Tier 1 is Chia Layer-1 Blockchain storing PlotNFT singletons, Secure-The-Bag XCH
                                    escrow coins, and DataLayer 32-byte Merkle roots. Tier 2 is Chia DataLayer and DIG
                                    Network P2P storing farmer balances, bag metadata, block wins, dBrain capsules, and
                                    the serverless HTML/WASM bundle. Tier 3 is the Rust Edge Gateway SQLite WAL cache
                                    for sub-second partial deduplication plus local browser theme preferences.
                                </desc>

                                {/* Tier 1 */}
                                <rect x="16" y="18" width="280" height="190" rx="4" fill="#06150b" stroke="#22c55e" strokeWidth="1.5" />
                                <text x="28" y="42" fill="#4ade80" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    TIER 1 // CHIA L1 BLOCKCHAIN
                                </text>
                                <text x="28" y="62" fill="#ffffff" fontSize="11.5" fontWeight="bold" fontFamily="sans-serif">
                                    Ownership &amp; Real Money (Coin Set)
                                </text>
                                <text x="28" y="88" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • PlotNFT Singleton (1 mojo)
                                </text>
                                <text x="28" y="108" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • Secure-The-Bag XCH Coin Trees
                                </text>
                                <text x="28" y="128" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • DataLayer Singleton Root Coin
                                </text>
                                <text x="28" y="154" fill="#86efac" fontSize="10" fontFamily="monospace">
                                    Permanence: Immutable L1 Consensus
                                </text>
                                <text x="28" y="188" fill="#4ade80" fontSize="9.5" fontFamily="monospace">
                                    Inspect via Coinset / Full Node
                                </text>

                                {/* Tier 2 */}
                                <rect x="320" y="18" width="280" height="190" rx="4" fill="#0d1106" stroke="#eab308" strokeWidth="1.5" />
                                <text x="332" y="42" fill="#fde047" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    TIER 2 // DATALAYER + DIG P2P
                                </text>
                                <text x="332" y="62" fill="#ffffff" fontSize="11.5" fontWeight="bold" fontFamily="sans-serif">
                                    Public Receipt Book &amp; Serverless UI
                                </text>
                                <text x="332" y="88" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • farmer/0x&lt;launcher_id&gt; balances
                                </text>
                                <text x="332" y="108" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • bag/&lt;id&gt; &amp; block/&lt;height&gt; trees
                                </text>
                                <text x="332" y="128" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • /dApp/index.html + vast_core.wasm
                                </text>
                                <text x="332" y="154" fill="#fde047" fontSize="10" fontFamily="monospace">
                                    Permanence: Replicated across DIG Peers
                                </text>
                                <text x="332" y="188" fill="#22d3ee" fontSize="9.5" fontFamily="monospace">
                                    Verified in &lt;1ms via SHA-256 Proof
                                </text>

                                {/* Tier 3 */}
                                <rect x="624" y="18" width="280" height="190" rx="4" fill="#051014" stroke="#06b6d4" strokeWidth="1.5" />
                                <text x="636" y="42" fill="#22d3ee" fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    TIER 3 // EDGE INTAKE &amp; CLIENT
                                </text>
                                <text x="636" y="62" fill="#ffffff" fontSize="11.5" fontWeight="bold" fontFamily="sans-serif">
                                    Real-Time Telemetry &amp; Preferences
                                </text>
                                <text x="636" y="88" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • Gateway SQLite WAL (partial cache)
                                </text>
                                <text x="636" y="108" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • 24h Harvester Latency Histograms
                                </text>
                                <text x="636" y="128" fill="#d1d5db" fontSize="10" fontFamily="monospace">
                                    • Browser localStorage (theme/ID only)
                                </text>
                                <text x="636" y="154" fill="#67e8f9" fontSize="10" fontFamily="monospace">
                                    Footprint: ~7.2 MiB RSS (Non-Custodial)
                                </text>
                                <text x="636" y="188" fill="#4ade80" fontSize="9.5" fontFamily="monospace">
                                    Zero seed phrases or private keys
                                </text>
                            </svg>
                        </div>
                    </figure>

                    <div className="space-y-2">
                        <h3 className="text-sm font-sans font-bold uppercase tracking-wider text-amber-300">
                            Exact Farmer &amp; Pool Key-Value Storage Breakdown
                        </h3>
                        <ResponsiveTable
                            caption="Where every piece of farmer and pool data is stored across Chia L1, DataLayer, DIG, and Edge WAL"
                            columns={storageColumns}
                            rows={STORAGE_SCHEMA_ROWS}
                            getRowKey={(r) => r.keyPattern}
                        />
                    </div>
                </div>
            ),
        },
        {
            id: 'farmer-guide',
            label: '03 // Farmer Onboarding (PoS 1.0 & 2.0)',
            render: () => (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded border border-green-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-green-400">
                                <HardDrive className="w-4 h-4" aria-hidden="true" />
                                <span>Option A: Chia Desktop GUI / Sage Wallet (3 Clicks)</span>
                            </div>
                            <ol className="list-decimal pl-5 space-y-1.5 text-gray-300 leading-relaxed">
                                <li>
                                    Open the <strong>Pool</strong> tab in Chia GUI (or PlotNFT section in{' '}
                                    <strong>Sage Wallet</strong>) and click <strong>Add a Plot NFT</strong>.
                                </li>
                                <li>
                                    Select <strong>Connect to pool</strong> and enter{' '}
                                    <code className="text-cyan-300">https://vast.farm</code>. Verify the target puzzle
                                    hash matches <code className="text-green-300">{targetPh.slice(0, 18)}…</code> and
                                    fee is <code className="text-green-300">1%</code>.
                                </li>
                                <li>
                                    Wait ~1–2 minutes for L1 confirmation, create PoS 2.0 or k32 plots bound to that
                                    PlotNFT, and copy your <strong>Launcher ID (`0x...`)</strong> into{' '}
                                    <strong>Farmer Hub</strong> or any DIG `/dApp/` mirror to monitor live stats!
                                </li>
                            </ol>
                        </div>

                        <div className="rounded border border-cyan-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-cyan-400">
                                <Terminal className="w-4 h-4" aria-hidden="true" />
                                <span>Option B: Headless Server CLI (New or Existing Farm)</span>
                            </div>
                            <p className="text-gray-300 leading-relaxed">
                                Already farming with another pool? You do <strong>not</strong> need to re-plot! Point
                                your existing PlotNFT at `https://vast.farm` and yourfarm automatically registers on its
                                very next partial proof.
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => onNavigateView?.('pos2', '/pos2')}
                                    className="rounded-xs border border-green-500/40 bg-green-500/15 px-3 py-1.5 text-[11px] font-bold uppercase text-green-300 hover:bg-green-500/25"
                                >
                                    Open PoS 2.0 Simulator →
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onNavigateView?.('bags', '/bags')}
                                    className="rounded-xs border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/25"
                                >
                                    Open Secure-The-Bag Claimer →
                                </button>
                            </div>
                        </div>
                    </div>

                    <CodeSnippet
                        id="code-farmer-cli-onboard"
                        caption="Step 1 — Create or Switch Your PlotNFT to Vast.Farm (Chia CLI)"
                        copyLabel="Copy CLI"
                        code={`# Inspect pool descriptor first (verify 1% fee & target puzzle hash)
chia plotnft inspect_pool -u https://vast.farm

# Create a brand-new PlotNFT joined to Vast.Farm:
chia plotnft create -s pool -u https://vast.farm -m 0.00001

# OR switch an existing PlotNFT from another pool (zero re-plotting!):
chia plotnft show
chia plotnft change_pool -i <PLOTNFT_WALLET_ID> -s pool -u https://vast.farm -m 0.00001`}
                    />

                    <CodeSnippet
                        id="code-farmer-pos2-plot"
                        caption="Step 2 — Plot Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` Even k-Sizes k18..k28)"
                        copyLabel="Copy create2"
                        code={`# Create high-density Chia 3.0 PoS 2.0 plots bound to your PlotNFT contract address (-c xch1.../txch1...)
# Allowed even k-sizes: 18, 20, 22, 24, 26, 28 | Plot strength (-s): 2..32
chia plots create2 -k 28 -s 16 -n 4 -t /mnt/nvme0/tmp -d /mnt/jbod0/plots -c <YOUR_PLOTNFT_CONTRACT_ADDRESS>`}
                    />

                    <CodeSnippet
                        id="code-farmer-local-dig"
                        caption="Step 3 — Optional: Subscribe Your Own Local DIG Node for Sovereign Offline Access"
                        copyLabel="Copy DIG Sync"
                        code={`# Subscribe Chia DataLayer to Vast.Farm's Singleton Store (mirrors farmer/* & /dApp/ locally)
chia data subscribe -i ${STORE_ID}

# Or open via a local DIG Network daemon (zero external DNS / cloud needed):
# ${DIG_LOCAL_NODE_URL}`}
                    />
                </div>
            ),
        },
        {
            id: 'dev-sdk',
            label: '04 // Developer, Protocol & MCP SDK',
            render: () => (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded border border-green-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-green-400">
                                <Cpu className="w-4 h-4" aria-hidden="true" />
                                <span>Dual-Protocol Wire Surface (Pooling v1 + Chia 3.0 v2)</span>
                            </div>
                            <ul className="list-disc pl-5 space-y-1 text-gray-300 leading-relaxed">
                                <li>
                                    <code>GET /pool_info</code> &amp; <code>GET /v2/pool_info</code> — Pool parameters,
                                    `target_puzzle_hash`, `relative_lock_height`, and `CHIP-0048`/`CHIP-0059` capabilities.
                                </li>
                                <li>
                                    <code>POST|PUT|GET /farmer</code> &amp; <code>/v2/farmer</code> — Full support for
                                    `chia-blockchain#21479` (`PutFarmerPayloadBackCompat` with `signature: null`) and
                                    Bech32m network HRP validation (`txch1` on `testnet11`, `xch1` on `mainnet`).
                                </li>
                                <li>
                                    <code>POST /partial</code> &amp; <code>POST /v2/partial</code> — Sub-millisecond
                                    PoS 1.0 (`k32`) and PoS 2.0 (`k18..k28` even, `plot_strength=2..32`) intake.
                                </li>
                                <li>
                                    <code>GET /api/dl/proof/farmer/0x...</code> &amp; <code>POST /api/bags/unwind</code>{' '}
                                    — Stateless SHA-256 DataLayer Merkle inclusion proofs and frontier-pruned CLVM
                                    `SpendBundle` generation.
                                </li>
                            </ul>
                        </div>

                        <div className="rounded border border-amber-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-amber-300">
                                <Zap className="w-4 h-4" aria-hidden="true" />
                                <span>AI Agent &amp; MCP (`2025-03-26`) Integration</span>
                            </div>
                            <ul className="list-disc pl-5 space-y-1 text-gray-300 leading-relaxed">
                                <li>
                                    <strong>Machine-Readable Docs</strong>: <a href="/llms.txt" className="text-cyan-300 underline">/llms.txt</a>,{' '}
                                    <a href="/llms-full.txt" className="text-cyan-300 underline">/llms-full.txt</a>, and{' '}
                                    <a href="/api/consensus/constants" className="text-cyan-300 underline">/api/consensus/constants</a>.
                                </li>
                                <li>
                                    <strong>Streamable HTTP MCP</strong>: <code>POST /api/mcp</code> exposes 10 tools
                                    (<code>vast_pool_status</code>, <code>vast_farmer_lookup</code>,{' '}
                                    <code>vast_verify_merkle_proof</code>, <code>vast_pos2_simulator</code>,{' '}
                                    <code>vast_inspect_bag</code>, <code>vast_dl_diff</code>,{' '}
                                    <code>vast_dbrain_status</code>, <code>vast_dbrain_recall</code>,{' '}
                                    <code>vast_dbrain_remember</code>, <code>vast_quorum_attest</code>) and 4{' '}
                                    <code>vast://*</code> resources.
                                </li>
                                <li>
                                    <strong>64-Bit Mojo Precision</strong>: Always consume <code>*_mojos_str</code>{' '}
                                    fields with <code>BigInt</code> / <code>u64</code> above{' '}
                                    <code>Number.MAX_SAFE_INTEGER</code> (`9,007,199,254,740,991` mojos).
                                </li>
                            </ul>
                        </div>
                    </div>

                    <CodeSnippet
                        id="code-dev-merkle-bag"
                        caption="Verify Farmer Merkle Proof & Generate Signature-Free Secure-The-Bag SpendBundle (curl)"
                        copyLabel="Copy curl"
                        code={`# 1. Fetch a farmer's SHA-256 DataLayer Merkle inclusion proof
curl -sS https://vast.farm/api/dl/proof/farmer/0x1111111111111111111111111111111111111111111111111111111111111111 | jq .

# 2. Build a frontier-pruned, signature-free CLVM SpendBundle (aggregated_signature = G2 infinity 0xc000...00)
curl -sS -X POST https://vast.farm/api/bags/unwind \\
  -H "Content-Type: application/json" \\
  -d '{
    "bag_id": "bag-epoch-102",
    "target_puzzle_hash": "0x4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba",
    "spent_puzzle_hashes": []
  }' | jq .`}
                    />

                    <CodeSnippet
                        id="code-dev-mcp-rpc"
                        caption="Query Vast.Farm Model Context Protocol (`2025-03-26`) Server via JSON-RPC 2.0"
                        copyLabel="Copy MCP Call"
                        code={`curl -sS -X POST https://vast.farm/api/mcp \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "vast_farmer_lookup",
      "arguments": {
        "launcher_id": "0x1111111111111111111111111111111111111111111111111111111111111111"
      }
    }
  }' | jq .`}
                    />
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-6">
            <MatrixWindow
                path="root@vast-farm:~/docs/farmer_and_developer_handbook.md"
                title="DECENTRALIZED_DIG_ARCHITECTURE_FARMER_AND_DEVELOPER_DOCS"
                subtitle="Plain-English visual guide, DIG Network endpoints, 3-tier DataLayer storage, PlotNFT onboarding & Developer SDK"
                rightBadge="CHIA 3.0 + DATALAYER + DIG"
            >
                <div className="space-y-6 font-mono text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-sans font-black text-white">
                                Vast.Farm v{VAST_APP_VERSION} — Decentralized DIG dApp, Farmer Guide &amp; Developer Reference
                            </h2>
                            <p className="mt-1 text-gray-300">
                                Serverless UI &amp; Proofs:{' '}
                                <code className="text-cyan-300">{DIG_NATIVE_URI}</code> · Live Partial Intake:{' '}
                                <code className="text-green-400">{POOL_URL_CANONICAL}</code>
                            </p>
                        </div>
                        <CopyButton
                            text={DIG_NATIVE_URI}
                            label="Copy dig:// URI"
                            ariaLabel="Copy Vast.Farm native DIG Network URI"
                        />
                    </div>

                    <AccessibleTabs
                        label="Vast.Farm Documentation Sections"
                        tabs={tabs}
                        activeId={activeTab}
                        onChange={setActiveTab}
                        accentColor={currentTheme.accentHex || '#22c55e'}
                    />

                    {/* DID-Gated Security & Treasury Audit Callout */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-green-500/35 bg-green-500/10 p-4">
                        <div className="space-y-1">
                            <div className="inline-flex items-center gap-2 font-bold text-green-300">
                                <Lock className="w-4 h-4" aria-hidden="true" />
                                <span>SECURITY SCANS, MONETARY LEDGERS &amp; PAYOUT AUDITS ARE DID-GATED</span>
                            </div>
                            <p className="text-gray-300">
                                Public `/reports/*` access is disabled (`HTTP 403 Forbidden`). Authenticate with the
                                Founder Chia DID inside `/admin` to inspect Trivy CVE scans, treasury ledgers, and
                                CI/CD reports.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigateView?.('admin', '/admin')}
                            className="rounded-xs bg-green-500 px-4 py-2 font-bold uppercase text-black hover:bg-green-400"
                        >
                            Open DID-Gated /admin →
                        </button>
                    </div>
                </div>
            </MatrixWindow>
        </div>
    );
}
