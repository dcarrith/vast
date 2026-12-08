import { useState } from 'react';
import {
    Cpu,
    Globe,
    HardDrive,
    Lock,
    Terminal,
    Zap,
} from 'lucide-react';
import {
    MatrixDualAreaChart,
    MatrixHorizontalBarChart,
    MatrixWindow,
} from '../Components/MatrixCharts';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import { VAST_UI_TOKENS } from '../lib/designTokens';
import { VAST_APP_VERSION } from '../lib/seedCapsule';

const SCALE_ECONOMICS_SERIES = [
    { scale_label: '1k Farmers', vast_usd: 18, legacy_usd: 185 },
    { scale_label: '5k Farmers', vast_usd: 24, legacy_usd: 790 },
    { scale_label: '10k Farmers', vast_usd: 30, legacy_usd: 1560 },
    { scale_label: '25k Farmers', vast_usd: 38, legacy_usd: 3750 },
    { scale_label: '50k Farmers', vast_usd: 49, legacy_usd: 7400 },
    { scale_label: '100k Farmers', vast_usd: 64, legacy_usd: 14800 },
];

const FOOTPRINT_COMPARISON_ITEMS = [
    { metric: 'Core Server RAM Footprint (MiB)', vast_val: 7.2, legacy_val: 1536 },
    { metric: 'Origin Egress @ 25k Farmers (GB/mo)', vast_val: 14, legacy_val: 1840 },
    { metric: 'Unpaid XCH in Hot Wallet (%)', vast_val: 0, legacy_val: 100 },
];

const SURVIVAL_MATRIX_ROWS = [
    {
        event: 'Cloud DDoS / CDN Outage',
        legacyOutcome: '504 timeout — stats & payouts offline',
        vastOutcome: '100% online via DIG P2P peers (*.dig.net & localhost:4161)',
        capability: 'DIG BitTorrent-style P2P capsule seeding',
    },
    {
        event: 'Domain Seizure / Expired TLS',
        legacyOutcome: 'Pool website & API unreachable',
        vastOutcome: 'Permanent on-chain URI (dig://766173…3031/dApp/)',
        capability: '32-byte Chia DataLayer Singleton (DNS-free)',
    },
    {
        event: 'Server Breach / Key Theft',
        legacyOutcome: 'Hot wallet drained; unpaid XCH lost',
        vastOutcome: '0 XCH stealable — keyless CLVM Secure-The-Bag trees',
        capability: 'Curried (1 . conditions) CLVM coins',
    },
    {
        event: 'Silent Point Skimming',
        legacyOutcome: 'Undetectable inside private SQL DB',
        vastOutcome: 'Instant TAMPER_DETECTED_HASH_MISMATCH (<1 ms)',
        capability: 'DataLayer SHA-256 Merkle proofs (vast_core.wasm)',
    },
    {
        event: 'Primary DB Disk Loss',
        legacyOutcome: 'Unpaid farmer shares wiped',
        vastOutcome: 'Zero-loss rehydration from DataLayer + DIG peers',
        capability: 'L1 notarized epochs + get_kv_diff sync',
    },
];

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
        plane: 'Serverless UI & Payouts (DIG)',
        endpoint: DIG_NATIVE_URI,
        whoUsesIt: 'DIG browsers, wallets & AI agents',
        trustModel: 'Verified against L1 DataLayer Merkle root',
    },
    {
        id: 'dig-local',
        plane: 'Local DIG Node (P2P)',
        endpoint: DIG_LOCAL_NODE_URL,
        whoUsesIt: 'Local dig-node operators',
        trustModel: 'Zero DNS or cloud reliance',
    },
    {
        id: 'dig-gateway',
        plane: 'Public DIG Peer Mesh',
        endpoint: DIG_SUBDOMAIN_URL,
        whoUsesIt: 'Any web browser (zero install)',
        trustModel: 'In-browser WASM SHA-256 Merkle check',
    },
    {
        id: 'https-mirror',
        plane: 'HTTPS Mirror & Offline File',
        endpoint: MIRROR_CAPSULE_URL,
        whoUsesIt: 'Browsers or saved air-gapped .html',
        trustModel: 'OFFLINE_CAPSULE default; opt-in Coinset L1 RPC',
    },
    {
        id: 'pool-intake',
        plane: 'Live Partial Intake (pool_url)',
        endpoint: POOL_URL_CANONICAL,
        whoUsesIt: 'Chia Farmer daemon',
        trustModel: 'PoS 1.0 & 2.0 (<=28s) + 3-of-4 dBrain quorum',
    },
];

const STORAGE_SCHEMA_ROWS = [
    {
        keyPattern: 'PlotNFT Singleton (Chia L1)',
        tier: 'Tier 1: Chia L1',
        contents: '32-byte launcher_id, owner key, pool_url & target puzzle hash',
        custody: '100% farmer-owned coin (switch pools anytime)',
    },
    {
        keyPattern: 'Secure-The-Bag Tree (Chia L1)',
        tier: 'Tier 1: Chia L1',
        contents: 'Curried (1 . conditions) CLVM coin tree locking block rewards',
        custody: 'Keyless escrow — unwinds only to farmer wallets',
    },
    {
        keyPattern: 'farmer/0x<launcher_id>',
        tier: 'Tier 2: DataLayer + DIG',
        contents: 'Handle, xch1/txch1 payout hash, varDiff, 24h points & paid mojos',
        custody: 'Merkle-committed on L1 & mirrored across DIG peers',
    },
    {
        keyPattern: 'bag/<id> & block/<height>',
        tier: 'Tier 2: DataLayer + DIG',
        contents: 'Bag root hash, genesis parent coin, leaf targets & block height',
        custody: 'Public blueprint for 1-click offline SpendBundle unwind',
    },
    {
        keyPattern: 'agent/<id> & dbrain/<id>',
        tier: 'Tier 2: DataLayer + DIG',
        contents: 'DBRAIN-v1.3 swarm DIDs, witnessed partials & WOTS+ PQC capsules',
        custody: '3-of-4 CHIP-0043 Clear-Sign attestations & 5-lobe memory',
    },
    {
        keyPattern: 'vast.sqlite (WAL) + Browser',
        tier: 'Tier 3: Edge & Client',
        contents: 'Partial replay cache, 24h latency buckets & UI theme/farm ID',
        custody: 'Disposable 7.2 MiB index; zero keys stored',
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
    currentTheme = { borderMuted: 'border-green-500/25', accentHex: VAST_UI_TOKENS.accent },
}) {
    const [activeTab, setActiveTab] = useState('layman');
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
            header: 'Trust Model',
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
            header: 'Layer',
            render: (r) => <span className="text-green-300">{r.tier}</span>,
        },
        {
            key: 'contents',
            header: 'Stored Data',
            render: (r) => <span className="text-gray-300">{r.contents}</span>,
        },
        {
            key: 'custody',
            header: 'Custody Guarantee',
            render: (r) => <span className="text-cyan-200">{r.custody}</span>,
        },
    ];

    const survivalColumns = [
        {
            key: 'event',
            header: 'Scenario',
            render: (r) => <span className="font-bold text-amber-300">{r.event}</span>,
        },
        {
            key: 'legacyOutcome',
            header: 'Centralized Pool',
            render: (r) => <span className="text-red-300">{r.legacyOutcome}</span>,
        },
        {
            key: 'vastOutcome',
            header: 'Vast.Farm (DataLayer + DIG)',
            render: (r) => <span className="text-green-300 font-semibold">{r.vastOutcome}</span>,
        },
        {
            key: 'capability',
            header: 'Mechanism',
            render: (r) => <span className="text-cyan-200">{r.capability}</span>,
        },
    ];

    const tabs = [
        {
            id: 'layman',
            label: '01 // Plain-English & Visual Guide',
            render: () => (
                <div className="vast-pretty-copy space-y-6">
                    {/* Concise 3-Bullet Summary */}
                    <div className="rounded border border-green-500/35 bg-green-500/10 p-4 space-y-2">
                        <div className="flex items-center gap-2 text-sm font-bold text-green-300">
                            <Globe className="w-4 h-4" aria-hidden="true" />
                            <span>How Vast.Farm Eliminates Pool Trust</span>
                        </div>
                        <ul className="list-disc pl-5 space-y-1 text-gray-200">
                            <li>
                                <strong>P2P App (DIG Network)</strong>: <code>/dApp/index.html</code> + WASM replicate
                                across Chia DataLayer peers — works even if <code>vast.farm</code> is offline.
                            </li>
                            <li>
                                <strong>PlotNFT Login</strong>: Zero accounts, passwords, or seed phrases; pointing a
                                PlotNFT registers your farm on its first partial.
                            </li>
                            <li>
                                <strong>Keyless Payouts (Secure-The-Bag)</strong>: Block rewards lock into math-only
                                CLVM coin trees that anyone can unwind directly to farmer wallets.
                            </li>
                        </ul>
                    </div>

                    {/* Core 3 Architecture Pillars */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-1.5">
                            <div className="font-bold text-green-400">1. Ultra-Light Rust Gateway</div>
                            <p className="text-gray-300">
                                Single non-root Rust <code>axum</code> + <code>rusqlite</code> WAL binary (~7.2 MiB RSS,
                                Alpine 3.21, 0 CVEs) replacing 6 legacy PHP/SQL/Redis pods.
                            </p>
                        </div>
                        <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-1.5">
                            <div className="font-bold text-cyan-400">2. Chia 3.0 CHIP-0048 &amp; CHIP-0059</div>
                            <p className="text-gray-300">
                                Dual Pooling v1 + v2 (<code>/v2/*</code>), <code>create2</code> even k-sizes (18..28),
                                plot strength (2..32), and PR #21479 <code>PUT /farmer</code> compatibility.
                            </p>
                        </div>
                        <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-1.5">
                            <div className="font-bold text-amber-300">3. DataLayer + DIG + Secure-The-Bag</div>
                            <p className="text-gray-300">
                                SHA-256 Merkle balances in Chia DataLayer paired with signature-free CLVM payout trees
                                unwindable from <code>/dApp/</code>.
                            </p>
                        </div>
                    </div>

                    {/* Visual SVG Diagram: End-to-End Lifecycle */}
                    <figure className="rounded border border-green-500/30 bg-black/85 p-4 space-y-3">
                        <figcaption className="text-xs font-bold uppercase tracking-wider text-green-400">
                            Visual Map 1 // End-to-End Registration, Proof Intake, DataLayer Sync &amp; Payout Flow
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
                                        <path d="M 0 1 L 10 5 L 0 9 z" fill={VAST_UI_TOKENS.accent} />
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
                                        <path d="M 0 1 L 10 5 L 0 9 z" fill={VAST_UI_TOKENS.cyan} />
                                    </marker>
                                </defs>

                                <rect x="16" y="32" width="195" height="186" rx="4" fill={VAST_UI_TOKENS.surfaceNodeEmerald} stroke={VAST_UI_TOKENS.accent} strokeWidth="1.5" />
                                <text x="28" y="56" fill={VAST_UI_TOKENS.accentBright} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 1: YOUR FARM
                                </text>
                                <text x="28" y="78" fill={VAST_UI_TOKENS.textLight} fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    Chia Harvester + PlotNFT
                                </text>
                                <text x="28" y="102" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • PlotNFT Launcher ID (0x…)
                                </text>
                                <text x="28" y="120" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • PoS 2.0 k18..k28 / PoS 1 k32
                                </text>
                                <text x="28" y="138" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Auto-registers on 1st proof
                                </text>
                                <text x="28" y="162" fill={VAST_UI_TOKENS.accentSoft} fontSize="10" fontFamily="monospace">
                                    Keys stay in YOUR wallet
                                </text>
                                <text x="28" y="196" fill={VAST_UI_TOKENS.cyan} fontSize="9.5" fontFamily="monospace">
                                    pool_url: https://vast.farm
                                </text>

                                <line x1="211" y1="115" x2="245" y2="115" stroke={VAST_UI_TOKENS.accent} strokeWidth="2" markerEnd="url(#vast-arrow-green)" />
                                <text x="214" y="105" fill={VAST_UI_TOKENS.accentBright} fontSize="8.5" fontFamily="monospace">
                                    /v2/partial
                                </text>

                                <rect x="248" y="32" width="200" height="186" rx="4" fill={VAST_UI_TOKENS.surfaceNodeTeal} stroke={VAST_UI_TOKENS.cyan} strokeWidth="1.5" />
                                <text x="260" y="56" fill={VAST_UI_TOKENS.cyanBright} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 2: PROOF INTAKE
                                </text>
                                <text x="260" y="78" fill={VAST_UI_TOKENS.textLight} fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    Rust Gateway + Quorum
                                </text>
                                <text x="260" y="102" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Checks PoS2 proof &lt;= 28s
                                </text>
                                <text x="260" y="120" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Credits farmer points
                                </text>
                                <text x="260" y="138" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • 3-of-4 dBrain Clear-Sign
                                </text>
                                <text x="260" y="162" fill={VAST_UI_TOKENS.cyanSoft} fontSize="10" fontFamily="monospace">
                                    Recomputes SHA-256 Root
                                </text>
                                <text x="260" y="196" fill={VAST_UI_TOKENS.accentBright} fontSize="9.5" fontFamily="monospace">
                                    7.2 MiB RSS • 0 CVEs
                                </text>

                                <line x1="448" y1="115" x2="482" y2="115" stroke={VAST_UI_TOKENS.cyan} strokeWidth="2" markerEnd="url(#vast-arrow-cyan)" />
                                <text x="451" y="105" fill={VAST_UI_TOKENS.cyanSoft} fontSize="8.5" fontFamily="monospace">
                                    KV Diff
                                </text>

                                <rect x="485" y="32" width="200" height="186" rx="4" fill={VAST_UI_TOKENS.surfaceNodeOlive} stroke={VAST_UI_TOKENS.yellow} strokeWidth="1.5" />
                                <text x="497" y="56" fill={VAST_UI_TOKENS.yellowSoft} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 3: PUBLIC RECEIPTS
                                </text>
                                <text x="497" y="78" fill={VAST_UI_TOKENS.textLight} fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    DataLayer + DIG Network
                                </text>
                                <text x="497" y="102" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Store: 0x76617374…3031
                                </text>
                                <text x="497" y="120" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Mirrors /dApp/index.html
                                </text>
                                <text x="497" y="138" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Mirrors farmer/* &amp; bag/*
                                </text>
                                <text x="497" y="162" fill={VAST_UI_TOKENS.yellowSoft} fontSize="10" fontFamily="monospace">
                                    Censorship-proof P2P mesh
                                </text>
                                <text x="497" y="196" fill={VAST_UI_TOKENS.cyanBright} fontSize="9.5" fontFamily="monospace">
                                    dig://766173…31/dApp/
                                </text>

                                <line x1="685" y1="115" x2="719" y2="115" stroke={VAST_UI_TOKENS.accent} strokeWidth="2" markerEnd="url(#vast-arrow-green)" />
                                <text x="688" y="105" fill={VAST_UI_TOKENS.accentBright} fontSize="8.5" fontFamily="monospace">
                                    push_tx
                                </text>

                                <rect x="722" y="32" width="182" height="186" rx="4" fill={VAST_UI_TOKENS.surfaceNodeForest} stroke={VAST_UI_TOKENS.accent} strokeWidth="1.5" />
                                <text x="734" y="56" fill={VAST_UI_TOKENS.accentBright} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    STAGE 4: GLASS VAULT
                                </text>
                                <text x="734" y="78" fill={VAST_UI_TOKENS.textLight} fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                                    Chia L1 Secure-The-Bag
                                </text>
                                <text x="734" y="102" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • 0.875 XCH locked in CLVM
                                </text>
                                <text x="734" y="120" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Zero admin keys exist
                                </text>
                                <text x="734" y="138" fill={VAST_UI_TOKENS.textMuted} fontSize="10" fontFamily="monospace">
                                    • Unwind from ANY DIG peer
                                </text>
                                <text x="734" y="162" fill={VAST_UI_TOKENS.accentSoft} fontSize="10" fontFamily="monospace">
                                    Lands in xch1 / txch1
                                </text>
                                <text x="734" y="196" fill={VAST_UI_TOKENS.yellowSoft} fontSize="9.5" fontFamily="monospace">
                                    100% Self-Custody
                                </text>
                            </svg>
                        </div>
                    </figure>

                    {/* Closed-by-default FAQ Accordion (`content-first-noise-reduction`) */}
                    <section className="vast-accordion" aria-labelledby="vast-docs-faq-heading">
                        <h3 id="vast-docs-faq-heading" className="text-sm font-sans font-bold uppercase tracking-wider text-green-300">
                            Frequently Asked Questions
                        </h3>

                        <details>
                            <summary>What happens if https://vast.farm goes offline?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300">
                                <p>
                                    Switch pools anytime via <code>chia plotnft change_pool</code> (zero re-plotting),
                                    and claim any anchored <code>Secure-The-Bag</code> XCH from any DIG Network peer (
                                    <code>dig://…</code>).
                                </p>
                            </div>
                        </details>

                        <details>
                            <summary>Why both a DIG Network URI and https://vast.farm?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300">
                                <p>
                                    <code>dig://…</code> mirrors the serverless UI and Merkle ledger peer-to-peer,
                                    while <code>https://vast.farm</code> validates live 28-second harvester partials (
                                    <code>POST /v2/partial</code>).
                                </p>
                            </div>
                        </details>

                        <details>
                            <summary>Do I ever share wallet keys or create a password?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300">
                                <p>
                                    <strong>Never.</strong> Partials use your PlotNFT&apos;s BLS auth key automatically,
                                    and payouts go straight to your <code>xch1…</code> or <code>txch1…</code> address.
                                </p>
                            </div>
                        </details>

                        <details>
                            <summary>Can classic k32 and Chia 3.0 PoS 2.0 plots farm together?</summary>
                            <div className="px-4 pb-4 pt-1 text-gray-300">
                                <p>
                                    <strong>Yes.</strong> Classic <code>k32</code> PoS 1.0 plots and{' '}
                                    <code>chia plots create2</code> even k-sizes (<code>k18..k28</code>, strength 2..32)
                                    farm side-by-side under one PlotNFT.
                                </p>
                            </div>
                        </details>
                    </section>
                </div>
            ),
        },
        {
            id: 'why-decentralize',
            label: '02 // Why DataLayer & DIG? (Charts)',
            render: () => (
                <div className="vast-pretty-copy space-y-6">
                    {/* Concise Value Summary */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded border border-green-500/30 bg-green-500/10 p-4 space-y-1.5">
                            <div className="font-bold text-green-300 text-sm">
                                Why Pool Operators Win (99.5% Lower Cost &amp; Zero Custody Risk)
                            </div>
                            <p className="text-gray-200">
                                DIG subscribers mirror <code>/dApp/</code> and epoch diffs peer-to-peer so traffic
                                growth adds seeds instead of cloud bills, while <code>Secure-The-Bag</code> removes
                                hot-wallet liability.
                            </p>
                        </div>

                        <div className="rounded border border-cyan-500/30 bg-cyan-500/10 p-4 space-y-1.5">
                            <div className="font-bold text-cyan-300 text-sm">
                                Why Farmers Win (Math Proofs, P2P Uptime &amp; Sovereign Exit)
                            </div>
                            <p className="text-gray-200">
                                Balances verify locally in <code>&lt;1 ms</code> against an on-chain SHA-256 DataLayer
                                root, and unpaid XCH sits in keyless L1 CLVM coins claimable from any DIG peer.
                            </p>
                        </div>
                    </div>

                    {/* Chart 1 + Chart 2 Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-7 rounded border border-green-500/25 bg-black/80 p-4 space-y-3">
                            <div className="text-xs font-bold uppercase tracking-wider text-green-400">
                                Chart 1 // Monthly Infra &amp; CDN Cost (1k → 100k Farmers)
                            </div>
                            <p className="text-gray-300">
                                Centralized cloud/SQL/CDN scales linearly ($185 → $14,800/mo); Vast.Farm + DIG P2P
                                stays nearly flat ($18 → $64/mo).
                            </p>
                            <MatrixDualAreaChart
                                title="Monthly infrastructure and CDN cost in USD from 1,000 to 100,000 farmers comparing Vast.Farm DIG P2P against legacy centralized pools"
                                data={SCALE_ECONOMICS_SERIES}
                                xKey="scale_label"
                                primaryKey="vast_usd"
                                primaryLabel="Vast.Farm (Rust + DataLayer + DIG P2P)"
                                primaryColor={VAST_UI_TOKENS.accent}
                                secondaryKey="legacy_usd"
                                secondaryLabel="Legacy Centralized Pool (PHP/SQL/CDN)"
                                secondaryColor={VAST_UI_TOKENS.danger}
                                unit=" USD/mo"
                            />
                        </div>

                        {/* Chart 2: 6-Axis Resilience & Trust Radar SVG */}
                        <figure className="lg:col-span-5 rounded border border-green-500/25 bg-black/80 p-4 space-y-3">
                            <figcaption className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                                Chart 2 // 6-Axis Security, Uptime &amp; Trust Radar
                            </figcaption>
                            <svg
                                viewBox="0 0 360 250"
                                role="img"
                                aria-labelledby="vast-radar-svg-title vast-radar-svg-desc"
                                className="w-full h-auto"
                            >
                                <title id="vast-radar-svg-title">
                                    Six-axis radar chart comparing Vast.Farm DataLayer and DIG pool against a centralized pool
                                </title>
                                <desc id="vast-radar-svg-desc">
                                    Vast.Farm scores 98 to 100 across Uptime, Auditability, Self-Custody, Cost
                                    Efficiency, DDoS Immunity, and Zero-Loss Recovery, while a legacy centralized pool
                                    scores 85 on normal uptime and between 8 and 45 on the remaining axes.
                                </desc>

                                <polygon points="180,96 204,110 204,138 180,152 156,138 156,110" fill="none" stroke="rgba(34,197,94,0.18)" />
                                <polygon points="180,69 228,96 228,152 180,179 132,152 132,96" fill="none" stroke="rgba(34,197,94,0.22)" />
                                <polygon points="180,42 251,83 251,165 180,206 109,165 109,83" fill="none" stroke="rgba(34,197,94,0.32)" />

                                <line x1="180" y1="124" x2="180" y2="42" stroke="rgba(34,197,94,0.2)" />
                                <line x1="180" y1="124" x2="251" y2="83" stroke="rgba(34,197,94,0.2)" />
                                <line x1="180" y1="124" x2="251" y2="165" stroke="rgba(34,197,94,0.2)" />
                                <line x1="180" y1="124" x2="180" y2="206" stroke="rgba(34,197,94,0.2)" />
                                <line x1="180" y1="124" x2="109" y2="165" stroke="rgba(34,197,94,0.2)" />
                                <line x1="180" y1="124" x2="109" y2="83" stroke="rgba(34,197,94,0.2)" />

                                <polygon
                                    points="180,55 189,119 186,128 180,147 155,138 148,105"
                                    fill="rgba(239,68,68,0.24)"
                                    stroke={VAST_UI_TOKENS.danger}
                                    strokeWidth="1.8"
                                />

                                <polygon
                                    points="180,42 251,83 251,165 180,205 110,164 109,83"
                                    fill="rgba(34,197,94,0.24)"
                                    stroke={VAST_UI_TOKENS.accent}
                                    strokeWidth="2.2"
                                />

                                <text x="180" y="30" textAnchor="middle" fill={VAST_UI_TOKENS.accentSoft} fontSize="9.5" fontFamily="monospace">
                                    100% Uptime (DIG)
                                </text>
                                <text x="258" y="84" textAnchor="start" fill={VAST_UI_TOKENS.accentSoft} fontSize="9.5" fontFamily="monospace">
                                    Merkle Audit
                                </text>
                                <text x="258" y="169" textAnchor="start" fill={VAST_UI_TOKENS.accentSoft} fontSize="9.5" fontFamily="monospace">
                                    Self-Custody
                                </text>
                                <text x="180" y="222" textAnchor="middle" fill={VAST_UI_TOKENS.accentSoft} fontSize="9.5" fontFamily="monospace">
                                    Cost Efficiency
                                </text>
                                <text x="102" y="169" textAnchor="end" fill={VAST_UI_TOKENS.accentSoft} fontSize="9.5" fontFamily="monospace">
                                    DDoS Shield
                                </text>
                                <text x="102" y="84" textAnchor="end" fill={VAST_UI_TOKENS.accentSoft} fontSize="9.5" fontFamily="monospace">
                                    Zero-Loss Sync
                                </text>
                            </svg>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="text-green-400 font-bold">■ Vast.Farm (DataLayer + DIG)</span>
                                <span className="text-red-400 font-bold">■ Legacy Centralized Pool</span>
                            </div>
                        </figure>
                    </div>

                    {/* Chart 3: Resource Footprint & Exposure Reduction */}
                    <div className="rounded border border-green-500/25 bg-black/80 p-4 space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            Chart 3 // Origin Memory (213x Lighter), Egress &amp; Hot-Wallet Exposure
                        </div>
                        <MatrixHorizontalBarChart
                            items={FOOTPRINT_COMPARISON_ITEMS}
                            labelKey="metric"
                            primaryKey="vast_val"
                            primaryLabel="Vast.Farm (Rust + DataLayer + DIG)"
                            primaryColor={VAST_UI_TOKENS.accent}
                            secondaryKey="legacy_val"
                            secondaryLabel="Legacy 6-Pod Centralized Stack"
                            secondaryColor={VAST_UI_TOKENS.danger}
                        />
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-sm font-sans font-bold uppercase tracking-wider text-green-300">
                            Disaster, Hack &amp; Censorship Survival Matrix
                        </h3>
                        <ResponsiveTable
                            caption="Comparison of Vast.Farm DataLayer and DIG Network resilience against traditional centralized pools across five failure scenarios"
                            columns={survivalColumns}
                            rows={SURVIVAL_MATRIX_ROWS}
                            getRowKey={(r) => r.event}
                        />
                    </div>
                </div>
            ),
        },
        {
            id: 'dig-storage',
            label: '03 // DIG Endpoints & Data Storage',
            render: () => (
                <div className="vast-pretty-copy space-y-6">
                    <div className="rounded border border-cyan-500/35 bg-cyan-500/10 p-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-cyan-300">
                                Canonical Chia DataLayer Singleton Store ID
                            </span>
                            <CopyButton
                                text={STORE_ID}
                                label="Copy Store ID"
                                ariaLabel="Copy Chia DataLayer Store ID"
                            />
                        </div>
                        <code className="block break-all text-xs text-white">{STORE_ID}</code>
                        <p className="text-gray-300">
                            Addresses <code>/dApp/index.html</code>, <code>vast_core.wasm</code>, and the live Merkle KV
                            tree on-chain — immune to DNS hijacking or tampered code.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-sm font-sans font-bold uppercase tracking-wider text-green-300">
                            Decentralized DIG Network &amp; Pooling Endpoints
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
                            Visual Map 2 // 3-Tier Verifiable Data Storage Model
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

                                <rect x="16" y="18" width="280" height="190" rx="4" fill={VAST_UI_TOKENS.surfaceNodeForest} stroke={VAST_UI_TOKENS.accent} strokeWidth="1.5" />
                                <text x="28" y="42" fill={VAST_UI_TOKENS.accentBright} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    TIER 1 // CHIA L1 BLOCKCHAIN
                                </text>
                                <text x="28" y="62" fill={VAST_UI_TOKENS.textPrimary} fontSize="11.5" fontWeight="bold" fontFamily="sans-serif">
                                    Ownership &amp; Real Money (Coin Set)
                                </text>
                                <text x="28" y="88" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • PlotNFT Singleton (1 mojo)
                                </text>
                                <text x="28" y="108" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • Secure-The-Bag XCH Coin Trees
                                </text>
                                <text x="28" y="128" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • DataLayer Singleton Root Coin
                                </text>
                                <text x="28" y="154" fill={VAST_UI_TOKENS.accentSoft} fontSize="10" fontFamily="monospace">
                                    Immutable L1 Consensus
                                </text>
                                <text x="28" y="188" fill={VAST_UI_TOKENS.accentBright} fontSize="9.5" fontFamily="monospace">
                                    Inspect via Coinset / Full Node
                                </text>

                                <rect x="320" y="18" width="280" height="190" rx="4" fill={VAST_UI_TOKENS.surfaceNodeOlive} stroke={VAST_UI_TOKENS.yellow} strokeWidth="1.5" />
                                <text x="332" y="42" fill={VAST_UI_TOKENS.yellowSoft} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    TIER 2 // DATALAYER + DIG P2P
                                </text>
                                <text x="332" y="62" fill={VAST_UI_TOKENS.textPrimary} fontSize="11.5" fontWeight="bold" fontFamily="sans-serif">
                                    Public Receipt Book &amp; Serverless UI
                                </text>
                                <text x="332" y="88" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • farmer/0x&lt;launcher_id&gt; balances
                                </text>
                                <text x="332" y="108" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • bag/&lt;id&gt; &amp; block/&lt;height&gt; trees
                                </text>
                                <text x="332" y="128" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • /dApp/index.html + vast_core.wasm
                                </text>
                                <text x="332" y="154" fill={VAST_UI_TOKENS.yellowSoft} fontSize="10" fontFamily="monospace">
                                    Mirrored across DIG Peers
                                </text>
                                <text x="332" y="188" fill={VAST_UI_TOKENS.cyanBright} fontSize="9.5" fontFamily="monospace">
                                    Verified in &lt;1ms via SHA-256 Proof
                                </text>

                                <rect x="624" y="18" width="280" height="190" rx="4" fill={VAST_UI_TOKENS.surfaceNodeTeal} stroke={VAST_UI_TOKENS.cyan} strokeWidth="1.5" />
                                <text x="636" y="42" fill={VAST_UI_TOKENS.cyanBright} fontSize="11" fontWeight="bold" fontFamily="monospace">
                                    TIER 3 // EDGE INTAKE &amp; CLIENT
                                </text>
                                <text x="636" y="62" fill={VAST_UI_TOKENS.textPrimary} fontSize="11.5" fontWeight="bold" fontFamily="sans-serif">
                                    Real-Time Telemetry &amp; Preferences
                                </text>
                                <text x="636" y="88" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • Gateway SQLite WAL (partial cache)
                                </text>
                                <text x="636" y="108" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • 24h Harvester Latency Histograms
                                </text>
                                <text x="636" y="128" fill={VAST_UI_TOKENS.textSecondary} fontSize="10" fontFamily="monospace">
                                    • Browser localStorage (theme/ID)
                                </text>
                                <text x="636" y="154" fill={VAST_UI_TOKENS.cyanSoft} fontSize="10" fontFamily="monospace">
                                    ~7.2 MiB RSS (Non-Custodial)
                                </text>
                                <text x="636" y="188" fill={VAST_UI_TOKENS.accentBright} fontSize="9.5" fontFamily="monospace">
                                    Zero seed phrases or private keys
                                </text>
                            </svg>
                        </div>
                    </figure>

                    <div className="space-y-2">
                        <h3 className="text-sm font-sans font-bold uppercase tracking-wider text-amber-300">
                            Farmer &amp; Pool Key-Value Schema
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
            label: '04 // Farmer Onboarding (PoS 1.0 & 2.0)',
            render: () => (
                <div className="vast-pretty-copy space-y-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded border border-green-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-green-400">
                                <HardDrive className="w-4 h-4" aria-hidden="true" />
                                <span>Option A: Chia GUI / Sage Wallet</span>
                            </div>
                            <ol className="list-decimal pl-5 space-y-1 text-gray-300">
                                <li>
                                    Open <strong>Pool → Add a Plot NFT</strong> in Chia GUI or Sage Wallet.
                                </li>
                                <li>
                                    Enter <code className="text-cyan-300">https://vast.farm</code> and confirm target{' '}
                                    <code className="text-green-300">{targetPh.slice(0, 18)}…</code> (1% fee).
                                </li>
                                <li>
                                    Paste your <strong>0x… Launcher ID</strong> in <strong>Farmer Hub</strong> to track
                                    partials and payouts.
                                </li>
                            </ol>
                        </div>

                        <div className="rounded border border-cyan-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-cyan-400">
                                <Terminal className="w-4 h-4" aria-hidden="true" />
                                <span>Option B: Headless CLI / Pool Switch</span>
                            </div>
                            <p className="text-gray-300">
                                Switching from another pool requires <strong>zero re-plotting</strong> — point your
                                PlotNFT at <code>https://vast.farm</code> and auto-register on the next proof.
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => onNavigateView?.('pos2', '/pos2')}
                                    className="rounded-xs border border-green-500/40 bg-green-500/15 px-3 py-1.5 text-[11px] font-bold uppercase text-green-300 hover:bg-green-500/25"
                                >
                                    PoS 2.0 Simulator →
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onNavigateView?.('bags', '/bags')}
                                    className="rounded-xs border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/25"
                                >
                                    Secure-The-Bag Claimer →
                                </button>
                            </div>
                        </div>
                    </div>

                    <CodeSnippet
                        id="code-farmer-cli-onboard"
                        caption="Step 1 — Create or Switch PlotNFT to Vast.Farm (Chia CLI)"
                        copyLabel="Copy CLI"
                        code={`# Inspect pool descriptor (1% fee & target puzzle hash)
chia plotnft inspect_pool -u https://vast.farm

# Create a new PlotNFT joined to Vast.Farm:
chia plotnft create -s pool -u https://vast.farm -m 0.00001

# OR switch an existing PlotNFT (zero re-plotting):
chia plotnft change_pool -i <PLOTNFT_WALLET_ID> -s pool -u https://vast.farm -m 0.00001`}
                    />

                    <CodeSnippet
                        id="code-farmer-pos2-plot"
                        caption="Step 2 — Plot Chia 3.0 PoS 2.0 (CHIP-0048 Even k-Sizes k18..k28)"
                        copyLabel="Copy create2"
                        code={`# Even k-sizes: 18..28 | Plot strength (-s): 2..32
chia plots create2 -k 28 -s 16 -n 4 -t /mnt/nvme0/tmp -d /mnt/jbod0/plots -c <YOUR_PLOTNFT_CONTRACT_ADDRESS>`}
                    />

                    <CodeSnippet
                        id="code-farmer-local-dig"
                        caption="Step 3 — Optional: Subscribe Local DataLayer / DIG Mirror"
                        copyLabel="Copy DIG Sync"
                        code={`chia data subscribe -i ${STORE_ID}
# Local DIG endpoint: ${DIG_LOCAL_NODE_URL}`}
                    />
                </div>
            ),
        },
        {
            id: 'dev-sdk',
            label: '05 // Developer, Protocol & MCP SDK',
            render: () => (
                <div className="vast-pretty-copy space-y-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded border border-green-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-green-400">
                                <Cpu className="w-4 h-4" aria-hidden="true" />
                                <span>Dual-Protocol Wire Surface (Pooling v1 + Chia 3.0 v2)</span>
                            </div>
                            <ul className="list-disc pl-5 space-y-1 text-gray-300">
                                <li>
                                    <code>GET /pool_info</code> &amp; <code>GET /v2/pool_info</code> — Pool parameters
                                    and CHIP-0048 / CHIP-0059 capabilities.
                                </li>
                                <li>
                                    <code>POST|PUT|GET /farmer</code> &amp; <code>/v2/farmer</code> — PR #21479{' '}
                                    <code>signature: null</code> back-compat + Bech32m HRP checks.
                                </li>
                                <li>
                                    <code>POST /partial</code> &amp; <code>POST /v2/partial</code> — PoS 1.0 (k32) and
                                    PoS 2.0 (k18..k28, s=2..32) intake.
                                </li>
                                <li>
                                    <code>GET /api/dl/proof/farmer/0x…</code> &amp; <code>POST /api/bags/unwind</code> —
                                    Merkle proofs and frontier-pruned CLVM <code>SpendBundle</code> builder.
                                </li>
                            </ul>
                        </div>

                        <div className="rounded border border-amber-500/25 bg-black/75 p-4 space-y-2">
                            <div className="flex items-center gap-2 font-bold text-amber-300">
                                <Zap className="w-4 h-4" aria-hidden="true" />
                                <span>AI Agent &amp; MCP (2025-03-26) Integration</span>
                            </div>
                            <ul className="list-disc pl-5 space-y-1 text-gray-300">
                                <li>
                                    <strong>Corpus</strong>:{' '}
                                    <a href="/llms.txt" className="text-cyan-300 underline">
                                        /llms.txt
                                    </a>
                                    ,{' '}
                                    <a href="/llms-full.txt" className="text-cyan-300 underline">
                                        /llms-full.txt
                                    </a>
                                    , and{' '}
                                    <a href="/api/consensus/constants" className="text-cyan-300 underline">
                                        /api/consensus/constants
                                    </a>
                                    .
                                </li>
                                <li>
                                    <strong>MCP &amp; Two-Tier SEP-2640 Skills</strong>: <code>POST /api/mcp</code>{' '}
                                    negotiates <code>2024-11-05</code>, <code>2025-03-26</code>, and{' '}
                                    <code>2026-07-28</code> (with bounded <code>1..=16</code> JSON-RPC batching),
                                    exposing 12 core tools, surgical <code>dbrain_grep</code>/<code>dbrain_read</code>{' '}
                                    &amp; <code>dthalamus_lock_checklist</code> aliases, and Two-Tier{' '}
                                    <code>SKILL.md</code> + <code>references/upstream-SKILL.md</code> playbooks.
                                </li>
                                <li>
                                    <strong>Sovereign Stack &amp; OSS Commons</strong>: Ring -1{' '}
                                    <code>dolfactory v1.14</code> 13-receptor CN-I screening (
                                    <code>/api/dolfactory/sniff</code>, <code>/api/dolfactory/grep</code>), Ring 0{' '}
                                    <code>dthalamus v1.26</code> GUARD checklist &amp; PR DLP gate (
                                    <code>/api/dthalamus/guard/checklist</code>, <code>/api/dthalamus/oss/pr-gate</code>
                                    ), Ring 1 <code>dbrain v3.38.1</code> 16-Repo OSS Skills Commons (
                                    <code>/api/dbrain/oss/commons</code>), and Ring 3 <code>liquidi.sh</code> $DIG CAT2
                                    (10^3 mojos) auto-pricing.
                                </li>
                                <li>
                                    <strong>64-Bit Mojos</strong>: Parse <code>*_mojos_str</code> with{' '}
                                    <code>BigInt</code> / <code>u64</code> above <code>Number.MAX_SAFE_INTEGER</code>.
                                </li>
                            </ul>
                        </div>
                    </div>

                    <CodeSnippet
                        id="code-dev-merkle-bag"
                        caption="Verify Merkle Proof & Build Signature-Free SpendBundle (curl)"
                        copyLabel="Copy curl"
                        code={`# 1. Fetch farmer SHA-256 DataLayer Merkle inclusion proof
curl -sS https://vast.farm/api/dl/proof/farmer/0x1111111111111111111111111111111111111111111111111111111111111111 | jq .

# 2. Build frontier-pruned, signature-free CLVM SpendBundle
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
                        caption="Query Vast.Farm MCP Server (2025-03-26) via JSON-RPC 2.0"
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
                path="root@vast-farm:~/docs/handbook.md"
                title="DECENTRALIZED_DIG_ARCHITECTURE_FARMER_AND_DEVELOPER_DOCS"
                subtitle="Visual architecture, DIG endpoints, 3-tier DataLayer storage & SDK reference"
                rightBadge="CHIA 3.0 + DATALAYER + DIG"
            >
                <div className="space-y-6 font-mono text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h2 className="vast-balanced-heading text-2xl font-sans font-black text-white">
                                Vast.Farm v{VAST_APP_VERSION} — Farmer &amp; Developer Reference
                            </h2>
                            <p className="mt-1 text-gray-300">
                                Serverless UI: <code className="text-cyan-300">{DIG_NATIVE_URI}</code> · Partial Intake:{' '}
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
                        accentColor={currentTheme.accentHex || VAST_UI_TOKENS.accent}
                    />

                    {/* Compact DID-Gated Audit Callout */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-green-500/35 bg-green-500/10 p-3.5">
                        <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-2 font-bold text-green-300">
                                <Lock className="w-4 h-4" aria-hidden="true" />
                                <span>SECURITY &amp; TREASURY REPORTS ARE DID-GATED</span>
                            </div>
                            <p className="text-gray-300">
                                Public <code>/reports/*</code> returns HTTP 403; unlock Trivy &amp; treasury audits via{' '}
                                <code>/admin</code>.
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
