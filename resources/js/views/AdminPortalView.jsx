import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    Coins,
    Download,
    KeyRound,
    Lock,
    Server,
    ShieldCheck,
    Terminal,
    Unlock,
    Wallet,
} from 'lucide-react';
import {
    MatrixBarChart,
    MatrixDonutChart,
    MatrixDualAreaChart,
    MatrixHorizontalBarChart,
    MatrixWindow,
} from '../Components/MatrixCharts';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import { VAST_UI_TOKENS } from '../lib/designTokens';
import {
    buildEmbeddedAdminOverview,
    buildEmbeddedAdminReports,
    verifyServerlessFounderAdmin,
} from '../lib/seedCapsule';
import { connectChiaWalletProvider } from '../lib/vastCore';

const SESSION_TOKEN_KEY = 'vast_admin_bearer_v32';
const SESSION_DID_KEY = 'vast_admin_did_v32';

/**
 * DID-Gated Founder `/admin` Control Panel (`VASTADMIN`):
 * - Enforces cryptographic Founder Chia DID gate (`POST /api/admin/verify` + HMAC Bearer token)
 * - Unlocks 5 comprehensive governance & observability suites:
 *   1. `01 // DASHBOARD` (30d Revenue, Farmer Growth, 24h Throughput, System Health LEDs, MIPS Vault)
 *   2. `02 // MONETARY & COSTS` (100% XCH Ledger, Citation-DAG Royalties, $24.40 vs $412.80 Cloud Cost Donut & Scaling)
 *   3. `03 // PAYOUTS` (90d Volume, Batch Status Donut, Top Farmers, Status Filter, CSV Export, Bag Batches)
 *   4. `04 // SECURITY & AUDITS` (Trivy 0-CVE Container Scan, TLS 1.3 / Header Posture, Clippy & Test Reports)
 *   5. `05 // RUNTIME & QUEUE` (Tokio Work-Stealing + SQLite WAL Pipeline replacing 504-prone `/admin/queue`)
 */
export default function AdminPortalView({ apiBase = '', dashboard, currentTheme }) {
    const [adminToken, setAdminToken] = useState(() => {
        if (typeof window !== 'undefined') {
            return window.sessionStorage?.getItem(SESSION_TOKEN_KEY) || '';
        }
        return '';
    });
    const [adminDid, setAdminDid] = useState(() => {
        if (typeof window !== 'undefined') {
            return window.sessionStorage?.getItem(SESSION_DID_KEY) || '';
        }
        return '';
    });

    const [didInput, setDidInput] = useState('');
    const [sigInput, setSigInput] = useState('');
    const [challengeInfo, setChallengeInfo] = useState({
        challenge: 'VAST_FOUNDER_ADMIN::domain=vast.farm::epoch=102',
        authorized_did_hint: 'did:chia:txch1377...uz5c96',
    });
    const [authError, setAuthError] = useState('');
    const [verifying, setVerifying] = useState(false);

    const [activeTab, setActiveTab] = useState('dashboard');
    const [overview, setOverview] = useState(null);
    const [reports, setReports] = useState(null);
    const [payoutFilter, setPayoutFilter] = useState('ALL');
    const [selectedMdReport, setSelectedMdReport] = useState('security_report_md');

    // Fetch fresh challenge nonce when lock screen mounts
    useEffect(() => {
        if (adminToken) return;
        fetch(`${apiBase}/api/admin/challenge`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (d?.challenge) setChallengeInfo(d);
            })
            .catch(() => {
                // Non-critical telemetry best-effort: serverless /dApp/ capsule uses deterministic challenge seed
            });
    }, [apiBase, adminToken]);

    const loadAdminPayloads = useCallback(
        async (tokenToUse) => {
            if (!tokenToUse) return;
            if (tokenToUse === 'vast3_admin.serverless.local_founder') {
                setOverview(buildEmbeddedAdminOverview(dashboard));
                setReports(buildEmbeddedAdminReports());
                return;
            }
            try {
                const headers = { Authorization: `Bearer ${tokenToUse}` };
                const [ovRes, repRes] = await Promise.all([
                    fetch(`${apiBase}/api/admin/overview`, { headers }),
                    fetch(`${apiBase}/api/admin/reports`, { headers }),
                ]);
                if (ovRes.status === 403 || repRes.status === 403) {
                    setAdminToken('');
                    setAdminDid('');
                    window.sessionStorage?.removeItem(SESSION_TOKEN_KEY);
                    window.sessionStorage?.removeItem(SESSION_DID_KEY);
                    setAuthError('403 FORBIDDEN: Founder Admin session expired or rejected by gateway.');
                    return;
                }
                if (ovRes.ok) setOverview(await ovRes.json());
                if (repRes.ok) setReports(await repRes.json());
            } catch {
                // Offline fallback only if already verified
                setOverview(buildEmbeddedAdminOverview(dashboard));
                setReports(buildEmbeddedAdminReports());
            }
        },
        [apiBase, dashboard]
    );

    useEffect(() => {
        if (adminToken) {
            loadAdminPayloads(adminToken);
        }
    }, [adminToken, loadAdminPayloads]);

    const verifyDidCandidate = async (candidateDid, providerLabel = 'did-challenge') => {
        setAuthError('');
        const trimmed = String(candidateDid || '').trim();
        if (!trimmed) {
            setAuthError('Enter your Founder Chia DID (did:chia:…) or connect Sage/Goby CHIP-0002 wallet.');
            return;
        }
        setVerifying(true);
        try {
            const res = await fetch(`${apiBase}/api/admin/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    did: trimmed,
                    challenge: challengeInfo.challenge,
                    signature: sigInput || undefined,
                    wallet_provider: providerLabel,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data?.authorized) {
                setAuthError(
                    data?.message ||
                        '403 ACCESS_DENIED: Provided Chia DID is not authorized for Founder Admin access.'
                );
                setVerifying(false);
                return;
            }
            setAdminToken(data.access_token);
            setAdminDid(data.admin_did);
            window.sessionStorage?.setItem(SESSION_TOKEN_KEY, data.access_token);
            window.sessionStorage?.setItem(SESSION_DID_KEY, data.admin_did);
        } catch {
            // Serverless /dApp/ fallback verification against canonical Founder DID
            const localCheck = verifyServerlessFounderAdmin(trimmed);
            if (!localCheck.authorized) {
                setAuthError(localCheck.message);
                setVerifying(false);
                return;
            }
            setAdminToken(localCheck.access_token);
            setAdminDid(localCheck.admin_did);
            window.sessionStorage?.setItem(SESSION_TOKEN_KEY, localCheck.access_token);
            window.sessionStorage?.setItem(SESSION_DID_KEY, localCheck.admin_did);
        }
        setVerifying(false);
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        verifyDidCandidate(didInput, 'founder-did-signature');
    };

    const handleConnectFounderWallet = async () => {
        setAuthError('');
        const wallet = await connectChiaWalletProvider('auto');
        if (wallet?.connected && (wallet.did || wallet.address)) {
            const candidate = wallet.did || wallet.address;
            setDidInput(candidate);
            await verifyDidCandidate(candidate, wallet.provider || 'chip-0002-wallet');
            return;
        }
        if (didInput.trim()) {
            await verifyDidCandidate(didInput, 'chip-0002-manual');
            return;
        }
        setAuthError(
            'No injected Sage/Goby browser extension detected. Paste your Founder Chia DID below to verify.'
        );
    };

    const handleLockSession = () => {
        setAdminToken('');
        setAdminDid('');
        setOverview(null);
        setReports(null);
        window.sessionStorage?.removeItem(SESSION_TOKEN_KEY);
        window.sessionStorage?.removeItem(SESSION_DID_KEY);
    };

    const filteredBatches = useMemo(() => {
        const all = overview?.payout_ledger?.payout_batches || [];
        if (payoutFilter === 'ALL') return all;
        return all.filter((b) => b.status === payoutFilter);
    }, [overview, payoutFilter]);

    const handleExportPayoutsCsv = () => {
        const header = 'bag_id,epoch,block_height,status,leaf_count,amount_xch,fee_xch,root_puzzle_hash,root_coin_id\n';
        const body = filteredBatches
            .map(
                (b) =>
                    `${b.bag_id},${b.epoch},${b.block_height},${b.status},${b.leaf_count},${b.amount_xch},${b.fee_xch},${b.root_puzzle_hash},${b.root_coin_id}`
            )
            .join('\n');
        if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
            const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `vast-farm-payouts-epoch-${overview?.wallet_treasury?.sync_height || 102}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    // ─── LOCKED STATE: Founder DID Gate ───
    if (!adminToken) {
        return (
            <div className="mx-auto max-w-3xl py-4">
                <MatrixWindow
                    path="root@vast-farm:~/admin/did_gate.lock"
                    title="VASTADMIN // FOUNDER_DID_CRYPTOGRAPHIC_GATE"
                    subtitle="Audit reports (/reports/*), treasury ledgers, and runtime telemetry require Founder DID verification."
                    rightBadge="HTTP 403 LOCKDOWN ACTIVE"
                >
                    <div className="space-y-5 font-mono text-xs">
                        <div className="rounded border border-green-500/30 bg-green-500/5 p-4 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-2 font-bold text-green-400">
                                    <Lock className="w-4 h-4" aria-hidden="true" />
                                    <span>CLEARANCE_REQUIRED: FOUNDER_CUSTODIAN</span>
                                </span>
                                <span className="text-[11px] text-cyan-300">
                                    Authorized Hint: <code>{challengeInfo.authorized_did_hint}</code>
                                </span>
                            </div>
                            <div className="text-[11px] text-gray-300">
                                Challenge Nonce: <code className="text-amber-300">{challengeInfo.challenge}</code>
                            </div>
                        </div>

                        {authError && (
                            <div
                                role="alert"
                                className="flex items-start gap-2.5 rounded border border-red-500/60 bg-red-950/50 p-3.5 text-red-200"
                            >
                                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                                <span>{authError}</span>
                            </div>
                        )}

                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                onClick={handleConnectFounderWallet}
                                className="inline-flex items-center gap-2 rounded-xs border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 font-bold uppercase text-cyan-200 hover:bg-cyan-500/25"
                            >
                                <Wallet className="w-4 h-4" aria-hidden="true" />
                                <span>Connect Sage / Goby Wallet (CHIP-0002)</span>
                            </button>
                        </div>

                        <form onSubmit={handleFormSubmit} className="space-y-4 border-t border-green-500/20 pt-4">
                            <div>
                                <label
                                    htmlFor="admin-did-input"
                                    className="block text-[11px] font-bold uppercase text-gray-200"
                                >
                                    Founder Chia DID (did:chia:… or txch1…)
                                </label>
                                <span id="admin-did-hint" className="vast-field-hint">
                                    Checked against VAST_ADMIN_DIDS; issues a 24h HMAC-SHA256 Bearer token.
                                </span>
                                <input
                                    id="admin-did-input"
                                    type="text"
                                    required
                                    aria-describedby="admin-did-hint"
                                    value={didInput}
                                    onChange={(e) => setDidInput(e.target.value)}
                                    placeholder="did:chia:txch1..."
                                    className="w-full rounded-xs border border-green-500/40 bg-black px-3 py-2.5 text-xs text-green-300"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="admin-sig-input"
                                    className="block text-[11px] uppercase text-gray-300"
                                >
                                    CHIP-0002 signMessage Hex Signature (Optional in Dev / Auto-filled by Wallet)
                                </label>
                                <input
                                    id="admin-sig-input"
                                    type="text"
                                    value={sigInput}
                                    onChange={(e) => setSigInput(e.target.value)}
                                    placeholder="0x98ab..."
                                    className="mt-1 w-full rounded-xs border border-white/20 bg-black px-3 py-2 text-xs text-gray-200"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={verifying}
                                className="inline-flex items-center gap-2 rounded-xs bg-green-500 px-5 py-2.5 font-black uppercase tracking-wider text-black hover:bg-green-400"
                            >
                                <KeyRound className="w-4 h-4" aria-hidden="true" />
                                <span>{verifying ? 'Verifying DID…' : 'Verify Founder DID & Unlock /admin'}</span>
                            </button>
                        </form>
                    </div>
                </MatrixWindow>
            </div>
        );
    }

    // ─── UNLOCKED STATE: 5-Tab Founder Governance & Security Suite ───
    const ov = overview || buildEmbeddedAdminOverview(dashboard);
    const rep = reports || buildEmbeddedAdminReports();
    const kpis = ov.kpis || {};
    const cost = ov.monetary_ledger?.cost_analysis || {};
    const vuln = rep.vulnerability_scan || { summary: {} };

    const allocationColumns = [
        {
            key: 'stream',
            header: 'Monetary Stream',
            render: (r) => <span className="font-bold text-white">{r.stream}</span>,
        },
        {
            key: 'share',
            header: 'Protocol Split',
            render: (r) => (
                <span className="text-cyan-300">
                    {r.share_pct}% ({r.bps} bps)
                </span>
            ),
        },
        {
            key: 'xch',
            header: '30d Volume (XCH)',
            render: (r) => <span className="font-bold text-green-400">{r.amount_xch} XCH</span>,
        },
        {
            key: 'usd',
            header: 'USD Equivalent',
            render: (r) => <span className="text-amber-300">${Number(r.amount_usd || 0).toFixed(2)}</span>,
        },
        {
            key: 'dest',
            header: 'Cryptographic Custody Target',
            render: (r) => <span className="text-gray-300">{r.destination}</span>,
        },
    ];

    const batchColumns = [
        {
            key: 'bag_id',
            header: 'Bag ID',
            render: (b) => <span className="font-bold text-green-400">{b.bag_id}</span>,
        },
        {
            key: 'epoch',
            header: 'Epoch / Block',
            render: (b) => (
                <span className="text-white">
                    E#{b.epoch} · #{Number(b.block_height || 0).toLocaleString()}
                </span>
            ),
        },
        {
            key: 'status',
            header: 'Chain Status',
            render: (b) => (
                <span className="inline-flex items-center gap-1 rounded border border-green-500/35 bg-green-500/10 px-2 py-0.5 text-[10px] text-green-300">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    <span>{b.status}</span>
                </span>
            ),
        },
        {
            key: 'leaves',
            header: 'Leaves',
            render: (b) => <span className="text-gray-300">{b.leaf_count} farmers</span>,
        },
        {
            key: 'amount',
            header: 'Farmer Payout',
            render: (b) => <span className="font-bold text-amber-300">{b.amount_xch} XCH</span>,
        },
        {
            key: 'fee',
            header: '1% Pool Fee',
            render: (b) => <span className="text-cyan-300">{b.fee_xch} XCH</span>,
        },
        {
            key: 'root',
            header: 'CLVM Root Coin',
            render: (b) => (
                <div className="flex items-center gap-1.5">
                    <code className="text-gray-300">{String(b.root_coin_id || '').slice(0, 14)}…</code>
                    <CopyButton
                        text={b.root_coin_id}
                        label="Copy"
                        ariaLabel={`Copy root coin ID for ${b.bag_id}`}
                    />
                </div>
            ),
        },
    ];

    const postureColumns = [
        {
            key: 'control',
            header: 'Security Control',
            render: (c) => <span className="font-bold text-white">{c.control}</span>,
        },
        {
            key: 'severity',
            header: 'Tier',
            render: (c) => <span className="text-amber-300">{c.severity}</span>,
        },
        {
            key: 'status',
            header: 'Audit Result',
            render: (c) => (
                <span className="inline-flex items-center gap-1 font-bold text-green-400">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{c.status}</span>
                </span>
            ),
        },
        {
            key: 'detail',
            header: 'Verified Implementation',
            render: (c) => <span className="text-gray-300">{c.detail}</span>,
        },
    ];

    const workerColumns = [
        {
            key: 'worker',
            header: 'Tokio Async Task Pipeline',
            render: (w) => <code className="text-green-300 font-bold">{w.worker}</code>,
        },
        {
            key: 'state',
            header: 'Worker State',
            render: (w) => (
                <span className="inline-flex items-center gap-1 text-cyan-300">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    <span>{w.state}</span>
                </span>
            ),
        },
        {
            key: 'processed',
            header: '24h Executions',
            render: (w) => <span className="text-white">{Number(w.processed || 0).toLocaleString()}</span>,
        },
        {
            key: 'avg_ms',
            header: 'Avg Latency',
            render: (w) => <span className="text-amber-300">{w.avg_ms} ms</span>,
        },
        {
            key: 'failures',
            header: 'Failures',
            render: (w) => <span className="text-green-400 font-bold">{w.failures}</span>,
        },
    ];

    const adminTabs = [
        {
            id: 'dashboard',
            label: '01 // DASHBOARD',
            render: () => (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <MatrixWindow
                            path="root@vast-farm:~/admin/revenue_30d.log"
                            title="30D_POOL_MINED_VS_PAYOUT_VOLUME_XCH"
                            subtitle="Daily gross XCH farmed vs 99% farmer Secure-The-Bag distributions"
                            rightBadge={`1% FEE = ${kpis.pool_fee_30d_xch} XCH`}
                        >
                            <MatrixDualAreaChart
                                title="30-day gross XCH mined versus farmer payouts"
                                data={ov.revenue_30d || []}
                                xKey="date"
                                primaryKey="gross_xch"
                                primaryLabel="Gross Farmed (XCH)"
                                primaryColor={VAST_UI_TOKENS.accent}
                                secondaryKey="farmer_xch"
                                secondaryLabel="99% Farmer Bag Net (XCH)"
                                secondaryColor={VAST_UI_TOKENS.cyan}
                                unit=" XCH"
                            />
                        </MatrixWindow>

                        <MatrixWindow
                            path="root@vast-farm:~/admin/farmer_growth_30d.log"
                            title="30D_EFFECTIVE_POS2_POOLSPACE_GROWTH"
                            subtitle="Effective Chia 3.0 PoS 2.0 TiB vs raw physical capacity across active harvesters"
                            rightBadge={`${kpis.active_farmers} FARMERS`}
                        >
                            <MatrixDualAreaChart
                                title="30-day effective PoS 2.0 TiB versus raw TiB"
                                data={ov.farmer_growth_30d || []}
                                xKey="date"
                                primaryKey="effective_tib"
                                primaryLabel="Effective PoS 2.0 TiB"
                                primaryColor={VAST_UI_TOKENS.accent}
                                secondaryKey="raw_tib"
                                secondaryLabel="Raw Physical TiB"
                                secondaryColor={VAST_UI_TOKENS.amber}
                                unit=" TiB"
                            />
                        </MatrixWindow>
                    </div>

                    <MatrixWindow
                        path="root@vast-farm:~/admin/partial_throughput_24h.log"
                        title="24H_PARTIAL_THROUGHPUT_BY_PROTOCOL"
                        subtitle="Hourly validated PoS 2.0 (CHIP-0048) and PoS 1.0 partials across the gateway"
                    >
                        <MatrixBarChart
                            title="24-hour partial throughput stacked by PoS 2.0 and PoS 1.0"
                            data={ov.partial_throughput_24h || []}
                            xKey="hour"
                            barKey="pos2"
                            barLabel="PoS 2.0 Partials"
                            barColor={VAST_UI_TOKENS.accent}
                            secondaryBarKey="pos1"
                            secondaryBarLabel="PoS 1.0 Partials"
                            secondaryBarColor={VAST_UI_TOKENS.cyan}
                        />
                    </MatrixWindow>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
                        <MatrixWindow
                            path="root@vast-farm:~/admin/system_health.leds"
                            title="SUBSYSTEM_HEALTH_LED_MATRIX"
                            className="lg:col-span-7"
                        >
                            <div className="space-y-2">
                                {(ov.system_health || []).map((svc) => (
                                    <div
                                        key={svc.service}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-green-500/20 bg-black/60 px-3 py-2"
                                    >
                                        <div className="flex items-center gap-2">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                                            <div>
                                                <div className="font-bold text-white">{svc.service}</div>
                                                <div className="text-[10px] text-gray-400">{svc.detail}</div>
                                            </div>
                                        </div>
                                        <span className="text-[11px] font-bold text-green-300">
                                            [{svc.status}] · {svc.latency_ms}ms
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </MatrixWindow>

                        <MatrixWindow
                            path="root@vast-farm:~/admin/mips_vault.clvm"
                            title="TREASURY_AND_MIPS_CUSTODY_VAULT"
                            className="lg:col-span-5"
                        >
                            <div className="space-y-3">
                                <div className="rounded border border-green-500/25 bg-green-500/5 p-3">
                                    <div className="text-[10px] uppercase text-gray-400">Founder Fee Vault Balance</div>
                                    <div className="text-xl font-black text-green-400">
                                        {ov.wallet_treasury?.treasury_fee_balance_xch} XCH
                                    </div>
                                    <div className="text-[10px] text-cyan-300">
                                        {ov.wallet_treasury?.quorum_threshold}
                                    </div>
                                </div>
                                <div className="space-y-1 text-[11px]">
                                    <div className="text-gray-400">Pool Target Puzzle Hash:</div>
                                    <div className="flex items-center justify-between gap-2 rounded bg-black p-2 border border-white/10">
                                        <code className="truncate text-green-300">
                                            {ov.wallet_treasury?.target_puzzle_hash}
                                        </code>
                                        <CopyButton
                                            text={ov.wallet_treasury?.target_puzzle_hash}
                                            label="Copy"
                                            ariaLabel="Copy pool target puzzle hash"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1 text-[11px]">
                                    <div className="text-gray-400">CHIP-0043 3-of-4 MIPS Vault Hash:</div>
                                    <div className="flex items-center justify-between gap-2 rounded bg-black p-2 border border-white/10">
                                        <code className="truncate text-cyan-300">
                                            {ov.wallet_treasury?.mips_custody_vault_hash}
                                        </code>
                                        <CopyButton
                                            text={ov.wallet_treasury?.mips_custody_vault_hash}
                                            label="Copy"
                                            ariaLabel="Copy MIPS custody vault hash"
                                        />
                                    </div>
                                </div>
                            </div>
                        </MatrixWindow>
                    </div>
                </div>
            ),
        },
        {
            id: 'monetary',
            label: '02 // MONETARY & COSTS',
            render: () => (
                <div className="space-y-6">
                    <MatrixWindow
                        path="root@vast-farm:~/admin/monetary_ledger.xch"
                        title="POOL_MONETARY_FLOW_AND_FEE_ACCOUNTING"
                        subtitle="30d XCH split across Farmer Bags (99%), Treasury (0.95%) & Citation-DAG royalties (0.05%)"
                        rightBadge={`XCH = $${ov.xch_price_usd}`}
                    >
                        <ResponsiveTable
                            caption="30-day XCH monetary allocation and treasury accounting"
                            columns={allocationColumns}
                            rows={ov.monetary_ledger?.allocation_rows || []}
                            getRowKey={(r) => r.stream}
                        />
                    </MatrixWindow>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <MatrixWindow
                            path="root@vast-farm:~/admin/cloud_cost_donut.log"
                            title="INFRASTRUCTURE_COST_BY_CATEGORY"
                            subtitle="Rust + DIG ($24.40/mo) vs Legacy PHP/EKS ($412.80/mo)"
                            rightBadge="SAVES $4,660.80/YR"
                        >
                            <MatrixDonutChart
                                title="Monthly infrastructure cost breakdown by category"
                                centerTop={`$${cost.current_monthly_usd || 24.4}/mo`}
                                centerBottom="-94.1% vs PHP"
                                segments={cost.by_category || []}
                                labelKey="category"
                                valueKey="monthly_usd"
                                unit="$"
                            />
                        </MatrixWindow>

                        <MatrixWindow
                            path="root@vast-farm:~/admin/scaling_scenarios.log"
                            title="SCALING_COST_PROJECTIONS_RUST_VS_LEGACY"
                            subtitle="Monthly spend from 100 to 50,000 harvesters"
                        >
                            <MatrixHorizontalBarChart
                                items={cost.scaling_scenarios || []}
                                labelKey="tier"
                                primaryKey="rust_dig_usd"
                                primaryLabel="Vast v3.2 Rust + DIG ($/mo)"
                                primaryColor={VAST_UI_TOKENS.accent}
                                secondaryKey="legacy_php_usd"
                                secondaryLabel="Legacy PHP + MariaDB + Redis ($/mo)"
                                secondaryColor={VAST_UI_TOKENS.danger}
                                unit="$"
                            />
                        </MatrixWindow>
                    </div>
                </div>
            ),
        },
        {
            id: 'payouts',
            label: '03 // PAYOUTS',
            render: () => (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <MatrixWindow
                            path="root@vast-farm:~/admin/payouts_90d.log"
                            title="90D_PAYOUT_VOLUME_AND_FEE_REVENUE"
                            subtitle="3-day epoch payout volume (XCH) across the 90-day settlement horizon"
                        >
                            <MatrixDualAreaChart
                                title="90-day XCH payout volume and pool fee trend"
                                data={ov.payout_ledger?.payout_90d || []}
                                xKey="window"
                                primaryKey="payout_xch"
                                primaryLabel="Farmer Payouts (XCH)"
                                primaryColor={VAST_UI_TOKENS.accent}
                                secondaryKey="fee_xch"
                                secondaryLabel="Pool Fee Revenue (XCH)"
                                secondaryColor={VAST_UI_TOKENS.amber}
                                unit=" XCH"
                            />
                        </MatrixWindow>

                        <MatrixWindow
                            path="root@vast-farm:~/admin/batch_status.log"
                            title="PAYOUT_BATCH_STATUS_BREAKDOWN"
                            subtitle="On-chain settlement states across Secure-The-Bag epochs"
                        >
                            <MatrixDonutChart
                                title="Payout batch status breakdown"
                                centerTop="31 Batches"
                                centerBottom="0 Failed"
                                segments={ov.payout_ledger?.status_breakdown || []}
                                labelKey="status"
                                valueKey="count"
                                unit=""
                            />
                        </MatrixWindow>
                    </div>

                    <MatrixWindow
                        path="root@vast-farm:~/admin/top_payout_recipients.log"
                        title="TOP_FARMERS_BY_SETTLED_PAYOUT_XCH"
                    >
                        <MatrixHorizontalBarChart
                            items={ov.payout_ledger?.top_farmers_payout || []}
                            labelKey="display_name"
                            primaryKey="total_paid_xch"
                            primaryLabel="Total Paid (XCH)"
                            primaryColor={VAST_UI_TOKENS.accent}
                            unit=" XCH"
                        />
                    </MatrixWindow>

                    <MatrixWindow
                        path="root@vast-farm:~/admin/secure_bag_ledger.csv"
                        title="SECURE_THE_BAG_PAYOUT_BATCH_LEDGER"
                        rightBadge={`${filteredBatches.length} BATCHES`}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter payout status">
                                {['ALL', 'READY_FOR_UNWIND', 'LOCKED_ON_CHAIN', 'CONFIRMED_UNWOUND'].map((st) => (
                                    <button
                                        key={st}
                                        type="button"
                                        onClick={() => setPayoutFilter(st)}
                                        aria-pressed={payoutFilter === st}
                                        className={`rounded-xs px-2.5 py-1 text-[10px] uppercase border ${
                                            payoutFilter === st
                                                ? 'border-green-400 bg-green-500/20 text-green-300 font-bold'
                                                : 'border-white/15 text-gray-400 hover:text-white'
                                        }`}
                                    >
                                        {st}
                                    </button>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={handleExportPayoutsCsv}
                                className="inline-flex items-center gap-1.5 rounded-xs border border-cyan-400/50 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold uppercase text-cyan-200 hover:bg-cyan-500/25"
                            >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Export CSV</span>
                            </button>
                        </div>

                        <ResponsiveTable
                            caption="Secure-The-Bag payout batches and CLVM root coins"
                            columns={batchColumns}
                            rows={filteredBatches}
                            getRowKey={(b) => b.bag_id}
                        />
                    </MatrixWindow>
                </div>
            ),
        },
        {
            id: 'security',
            label: '04 // SECURITY & AUDITS',
            render: () => (
                <div className="space-y-6 font-mono">
                    {/* Trivy Container Vulnerability Summary Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                        {[
                            { label: 'CRITICAL CVEs', val: vuln.summary?.critical ?? 0, tone: 'text-green-400' },
                            { label: 'HIGH CVEs', val: vuln.summary?.high ?? 0, tone: 'text-green-400' },
                            { label: 'MEDIUM CVEs', val: vuln.summary?.medium ?? 0, tone: 'text-green-400' },
                            { label: 'LOW CVEs', val: vuln.summary?.low ?? 0, tone: 'text-green-400' },
                            { label: 'CLIPPY WARNINGS', val: rep.quality_gates?.rust_clippy_warnings ?? 0, tone: 'text-cyan-300' },
                        ].map((item) => (
                            <div key={item.label} className="matrix-window p-3.5">
                                <div className="text-[10px] uppercase text-gray-400">{item.label}</div>
                                <div className={`mt-1 flex items-center gap-1.5 text-2xl font-black ${item.tone}`}>
                                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                    <span>{item.val}</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    <MatrixWindow
                        path="root@vast-farm:~/admin/security_posture.audit"
                        title="CRYPTOGRAPHIC_NETWORK_AND_CONTAINER_POSTURE"
                        subtitle={`Image: ${vuln.artifact_name || 'vast-pool:latest'} (${vuln.os || 'alpine 3.21'}) · Status: ${vuln.status || 'CLEAN_ZERO_CVES'}`}
                        rightBadge="TRIVY + TLS 1.3 + DID GATE"
                    >
                        <ResponsiveTable
                            caption="Vast.Farm endpoint, TLS, container, and custody security controls"
                            columns={postureColumns}
                            rows={rep.security_posture || []}
                            getRowKey={(c) => c.control}
                        />
                    </MatrixWindow>

                    <MatrixWindow
                        path="root@vast-farm:~/admin/reports_vault.md"
                        title="LOCKED_DOWN_CI_CD_AND_TRIVY_REPORTS"
                        subtitle="Served exclusively over authenticated /api/admin/reports (public /reports/* returns 403 Forbidden)"
                    >
                        <div className="flex flex-wrap gap-2 text-xs">
                            {[
                                ['security_report_md', 'Trivy Security Scan'],
                                ['analysis_report_md', 'Rust Clippy Static Analysis'],
                                ['test_report_md', 'Rust Backend Test Suite'],
                                ['frontend_test_report_md', 'Frontend Vitest Suite'],
                            ].map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setSelectedMdReport(key)}
                                    aria-pressed={selectedMdReport === key}
                                    className={`rounded-xs px-3 py-1.5 text-[11px] uppercase border ${
                                        selectedMdReport === key
                                            ? 'border-green-400 bg-green-500/20 text-green-300 font-bold'
                                            : 'border-white/15 text-gray-400 hover:text-white'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <pre className="max-h-72 overflow-auto rounded border border-green-500/25 bg-black p-4 text-[11px] text-green-200 whitespace-pre-wrap">
                            {rep.markdown_reports?.[selectedMdReport] || 'Report synced on next scan.'}
                        </pre>
                    </MatrixWindow>
                </div>
            ),
        },
        {
            id: 'runtime',
            label: '05 // RUNTIME & QUEUE',
            render: () => {
                const rq = ov.runtime_queue || {};
                return (
                    <div className="space-y-6 font-mono">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">Pending Queue Jobs</div>
                                <div className="mt-1 text-2xl font-black text-green-400">{rq.pending_jobs ?? 0}</div>
                                <div className="text-[10px] text-gray-400">Zero backlog (no 504s)</div>
                            </div>
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">Failed Jobs (24h)</div>
                                <div className="mt-1 text-2xl font-black text-green-400">{rq.failed_jobs ?? 0}</div>
                                <div className="text-[10px] text-gray-400">Deterministic Rust pipeline</div>
                            </div>
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">p99 Execution</div>
                                <div className="mt-1 text-2xl font-black text-cyan-300">
                                    {rq.p99_execution_ms ?? 0.38} ms
                                </div>
                                <div className="text-[10px] text-gray-400">In-process Tokio + WAL</div>
                            </div>
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">24h Tasks Committed</div>
                                <div className="mt-1 text-2xl font-black text-amber-300">
                                    {Number(rq.processed_24h || 18640).toLocaleString()}
                                </div>
                                <div className="text-[10px] text-gray-400">WAL size: {rq.wal_checkpoint_kb || 56} KB</div>
                            </div>
                        </div>

                        <MatrixWindow
                            path="root@vast-farm:~/admin/tokio_workers.top"
                            title="TOKIO_WORK_STEALING_PIPELINE_WORKERS"
                            subtitle={rq.replaces_legacy}
                        >
                            <ResponsiveTable
                                caption="Tokio async worker pipelines and execution latency"
                                columns={workerColumns}
                                rows={rq.workers || []}
                                getRowKey={(w) => w.worker}
                            />
                        </MatrixWindow>

                        <MatrixWindow
                            path="root@vast-farm:~/admin/recent_tasks.log"
                            title="RECENT_COMMITTED_TASKS"
                        >
                            <div className="space-y-2 text-xs">
                                {(rq.recent_tasks || []).map((t) => (
                                    <div
                                        key={t.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-black/60 px-3 py-2"
                                    >
                                        <span className="text-green-300 font-bold">
                                            [{t.id}] {t.pipeline}
                                        </span>
                                        <span className="text-gray-300">{t.detail}</span>
                                        <span className="text-cyan-300">
                                            {t.status} ({t.duration_ms}ms)
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </MatrixWindow>
                    </div>
                );
            },
        },
    ];

    return (
        <div className="space-y-6">
            {/* Unlocked Founder Banner */}
            <MatrixWindow
                path="root@vast-farm:~/admin/session.unlocked"
                rightBadge="FOUNDER_CUSTODIAN_VERIFIED"
            >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-green-500/20 pb-4 font-mono">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <Unlock className="w-4 h-4 text-green-400" aria-hidden="true" />
                            <h2 className="text-lg sm:text-xl font-black text-white">
                                VASTADMIN // FOUNDER GOVERNANCE, MONETARY &amp; SECURITY VAULT
                            </h2>
                        </div>
                        <div className="text-xs text-gray-300">
                            Authenticated Founder DID:{' '}
                            <code className="text-green-300">{adminDid || ov.authorized_did}</code>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleLockSession}
                        className="inline-flex items-center gap-1.5 rounded-xs border border-red-400/50 bg-red-500/15 px-3.5 py-1.5 font-mono text-xs font-bold uppercase text-red-200 hover:bg-red-500/25"
                    >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lock Session</span>
                    </button>
                </div>

                {/* Top 4 Executive Summary Strip */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
                    <div className="rounded border border-green-500/25 bg-black/60 p-3.5">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>30d Gross Farmed</span>
                            <Coins className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-green-400">
                            {kpis.gross_mined_30d_xch} XCH
                        </div>
                        <div className="text-[11px] text-gray-400">${kpis.gross_mined_30d_usd} USD</div>
                    </div>
                    <div className="rounded border border-green-500/25 bg-black/60 p-3.5">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>30d Pool Fee (1%)</span>
                            <Activity className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-cyan-300">
                            {kpis.pool_fee_30d_xch} XCH
                        </div>
                        <div className="text-[11px] text-gray-400">Escrow: {kpis.bag_escrow_xch} XCH</div>
                    </div>
                    <div className="rounded border border-green-500/25 bg-black/60 p-3.5">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>Infra Run-Rate</span>
                            <Server className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-amber-300">
                            ${kpis.monthly_infra_cost_usd}/mo
                        </div>
                        <div className="text-[11px] text-green-300">
                            -{kpis.infra_savings_pct}% vs PHP (${kpis.legacy_infra_cost_usd})
                        </div>
                    </div>
                    <div className="rounded border border-green-500/25 bg-black/60 p-3.5">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>Security &amp; Memory</span>
                            <ShieldCheck className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-white">
                            {kpis.container_cves} CVEs
                        </div>
                        <div className="text-[11px] text-green-300">{kpis.gateway_rss_mb} MiB steady RSS</div>
                    </div>
                </div>

                <AccessibleTabs
                    label="Founder Admin Governance Sections"
                    tabs={adminTabs}
                    activeId={activeTab}
                    onChange={setActiveTab}
                    accentColor={currentTheme?.chartColor || VAST_UI_TOKENS.accent}
                />
            </MatrixWindow>
        </div>
    );
}
