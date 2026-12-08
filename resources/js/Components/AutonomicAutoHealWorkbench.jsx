import { useMemo, useState } from 'react';
import {
    evaluateAutoHealPromotionClient,
    FARMER_AUTONOMY_MODES,
    scrubTelemetryForCommonsClient,
    SEED_AUTOHEAL_RECIPES,
    validateKeylessAutoUnwindPlanClient,
} from '../lib/autonomicHeal';
import { G2_INFINITY_SIGNATURE } from '../lib/vastCore';
import CopyButton from './modern/CopyButton';
import ResponsiveTable from './modern/ResponsiveTable';

const DEMO_FARMER_PUZZLE_HASH =
    '0x4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba';
const ATTACKER_PUZZLE_HASH =
    '0x9999999999999999999999999999999999999999999999999999999999999999';

/**
 * Tab `05 // Autonomic Auto-Heal & Morphic Pulse` on `/agents` (`AgentSwarmView.jsx`).
 * Demonstrates the Default-Disabled Kill Switch, Multi-Farm Distinct-Subnet PoS Promotion Quorum,
 * Zero-Shell Typed Actuators, Keyless `Secure-The-Bag` Verification, and Outbound PII Scrubbing.
 */
export default function AutonomicAutoHealWorkbench({ activeFarmer = null }) {
    const launcherId =
        activeFarmer?.launcher_id ||
        '0x1111111111111111111111111111111111111111111111111111111111111111';

    const [simMode, setSimMode] = useState('AUTONOMIC_DISABLED');
    const [simLeaseEpoch, setSimLeaseEpoch] = useState(1);
    const [quorumScenario, setQuorumScenario] = useState('baseline');
    const [bagScenario, setBagScenario] = useState('valid');
    const [diagSample, setDiagSample] = useState(
        'Harvester /Users/farmer/.chia/mainnet/config/config.yaml on 192.168.1.44 for did:chia1farmeralpha99 and txch1qqqqqqqqqqqqp95 proof lookup 9120ms'
    );

    const vardiffSpec = SEED_AUTOHEAL_RECIPES[2].spec;

    const vardiffEval = useMemo(() => {
        const seedExec = {
            launcher_id: '0x3333333333333333333333333333333333333333333333333333333333333333',
            canonical_subnet: '198.51.100.0/24',
            pos_partial_verified: true,
            canary_passed: true,
            rolled_back: false,
        };
        if (quorumScenario === 'promoted') {
            return evaluateAutoHealPromotionClient({
                spec: vardiffSpec,
                verifier_quorum_attested: false,
                executions: [
                    seedExec,
                    {
                        launcher_id: launcherId,
                        canonical_subnet: '2001:db8:abcd:12::/64',
                        pos_partial_verified: true,
                        canary_passed: true,
                        rolled_back: false,
                    },
                ],
            });
        }
        if (quorumScenario === 'sybil') {
            return evaluateAutoHealPromotionClient({
                spec: vardiffSpec,
                verifier_quorum_attested: false,
                executions: [
                    seedExec,
                    {
                        launcher_id:
                            '0x2222222222222222222222222222222222222222222222222222222222222222',
                        canonical_subnet: '198.51.100.0/24', // Same /24 subnet blocked!
                        pos_partial_verified: true,
                        canary_passed: true,
                        rolled_back: false,
                    },
                    {
                        launcher_id:
                            '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                        canonical_subnet: '203.0.113.0/24',
                        pos_partial_verified: false, // 0 PoS partials blocked!
                        canary_passed: true,
                        rolled_back: false,
                    },
                ],
            });
        }
        if (quorumScenario === 'rollback') {
            return evaluateAutoHealPromotionClient({
                spec: vardiffSpec,
                verifier_quorum_attested: false,
                executions: [
                    { ...seedExec, canary_passed: false, rolled_back: true },
                    {
                        launcher_id: launcherId,
                        canonical_subnet: '2001:db8:abcd:12::/64',
                        pos_partial_verified: true,
                        canary_passed: false,
                        rolled_back: true,
                    },
                ],
            });
        }
        return evaluateAutoHealPromotionClient({
            spec: vardiffSpec,
            verifier_quorum_attested: false,
            executions: [seedExec],
        });
    }, [launcherId, quorumScenario, vardiffSpec]);

    const recipesWithLiveSim = useMemo(
        () =>
            SEED_AUTOHEAL_RECIPES.map((r) =>
                r.spec.recipe_id === 'heal-vardiff-cadence-drift'
                    ? {
                          ...r,
                          status: vardiffEval.status,
                          distinct_pos_farms: vardiffEval.distinct_pos_farms,
                          distinct_subnets: vardiffEval.distinct_subnets,
                          rollbacks: vardiffEval.rollbacks,
                          pass_hat_5: vardiffEval.pass_hat_5,
                      }
                    : r
            ),
        [vardiffEval]
    );

    const bagCheck = useMemo(() => {
        const plan = {
            target_puzzle_hash:
                bagScenario === 'divert' ? ATTACKER_PUZZLE_HASH : DEMO_FARMER_PUZZLE_HASH,
            target_amount_mojos: 500_000_000_000,
            target_amount_mojos_str: '500000000000',
            value_conserved: bagScenario !== 'fee',
            within_tx_block_cost_limit: true,
            leaf_already_created: false,
            spend_bundle: {
                aggregated_signature:
                    bagScenario === 'fee' ? `0x88${'11'.repeat(95)}` : G2_INFINITY_SIGNATURE,
                coin_spends: [{ coin: { amount: 500_000_000_000 } }],
            },
        };
        return validateKeylessAutoUnwindPlanClient(plan, DEMO_FARMER_PUZZLE_HASH, 250_000_000_000);
    }, [bagScenario]);

    const scrubbedSample = useMemo(
        () => scrubTelemetryForCommonsClient(diagSample),
        [diagSample]
    );

    const recipeColumns = [
        {
            key: 'recipe',
            header: 'Signed Recipe & Capsule',
            render: (r) => (
                <div>
                    <div className="font-bold text-white">{r.spec.title}</div>
                    <div className="text-[11px] text-cyan-200">
                        {r.spec.recipe_id} · {r.spec.specialization}
                    </div>
                </div>
            ),
        },
        {
            key: 'actuator',
            header: 'Typed Zero-Shell Verb',
            render: (r) => (
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-green-300">
                    {r.spec.actuator.verb}
                </code>
            ),
        },
        {
            key: 'quorum',
            header: 'PoS Farms / Subnets',
            render: (r) => (
                <span className="text-gray-200">
                    {r.distinct_pos_farms} farms · {r.distinct_subnets} subnets · pass^5=
                    {Number(r.pass_hat_5).toFixed(2)}
                </span>
            ),
        },
        {
            key: 'status',
            header: 'Morphic Gate Status',
            render: (r) => (
                <span
                    className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        r.status === 'AUTONOMOUS_TIER1_ELIGIBLE'
                            ? 'bg-green-500/20 text-green-200'
                            : r.status === 'QUARANTINED_BY_ANTIBODY'
                              ? 'bg-red-500/20 text-red-200'
                              : 'bg-amber-500/20 text-amber-200'
                    }`}
                >
                    {r.status}
                </span>
            ),
        },
    ];

    return (
        <div className="space-y-5 font-mono text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="matrix-window p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="vast-agent-heading text-sm font-bold text-green-300">
                            100% Opt-Out Default &amp; O(1) Lease Kill Switch
                        </h3>
                        <span
                            className={`px-2 py-0.5 text-[11px] font-bold ${
                                simMode === 'AUTONOMIC_DISABLED'
                                    ? 'bg-green-500/20 text-green-200'
                                    : 'bg-cyan-500/20 text-cyan-200'
                            }`}
                        >
                            {simMode} · Epoch #{simLeaseEpoch}
                        </span>
                    </div>

                    <p className="text-gray-300">
                        Every PlotNFT starts in AUTONOMIC_DISABLED mode. Engaging the Kill Switch bumps lease_epoch in O(1), revoking all MCP 2.0 and vast-medic.mjs tokens with JSON-RPC -32043.
                    </p>

                    <div className="flex flex-wrap gap-2">
                        {FARMER_AUTONOMY_MODES.map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                    if (m.id === 'AUTONOMIC_DISABLED' || m.id !== simMode) {
                                        setSimLeaseEpoch((prev) => prev + 1);
                                    }
                                    setSimMode(m.id);
                                }}
                                className={`rounded-sm border px-2.5 py-1.5 text-[11px] font-bold ${
                                    simMode === m.id
                                        ? 'border-green-400 bg-green-500/20 text-green-200'
                                        : 'border-white/20 bg-white/5 text-gray-200 hover:bg-white/10'
                                }`}
                            >
                                {m.id}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => {
                                setSimMode('AUTONOMIC_DISABLED');
                                setSimLeaseEpoch((prev) => prev + 1);
                            }}
                            className="rounded-sm border border-red-400/70 bg-red-500/20 px-2.5 py-1.5 text-[11px] font-bold text-red-200 hover:bg-red-500/30"
                        >
                            Engage Emergency Kill Switch
                        </button>
                    </div>

                    <div className="rounded border border-white/15 bg-black/70 p-2.5 text-[11px] text-gray-200 flex flex-wrap items-center justify-between gap-2">
                        <span>
                            {simMode === 'AUTONOMIC_DISABLED'
                                ? 'Gate Verdict: JSON-RPC -32043 AUTONOMIC_DISABLED_BY_FARMER (0 leases active)'
                                : simMode === 'ADVISORY_COPILOT'
                                  ? 'Gate Verdict: Read-only diagnostics active (0 local writes permitted)'
                                  : `Gate Verdict: Scoped Tier-1 8-verb actuator active (${simMode})`}
                        </span>
                        <CopyButton
                            text="node vast-medic.mjs --disable"
                            label="Copy Kill Command"
                            ariaLabel="Copy local vast-medic disable command"
                        />
                    </div>
                </div>

                <div className="matrix-window p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="vast-agent-heading text-sm font-bold text-cyan-300">
                            Distinct-Subnet PoS Canary Promotion Quorum
                        </h3>
                        <span
                            className={`px-2 py-0.5 text-[11px] font-bold ${
                                vardiffEval.status === 'AUTONOMOUS_TIER1_ELIGIBLE'
                                    ? 'bg-green-500/20 text-green-200'
                                    : vardiffEval.status === 'QUARANTINED_BY_ANTIBODY'
                                      ? 'bg-red-500/20 text-red-200'
                                      : 'bg-amber-500/20 text-amber-200'
                            }`}
                        >
                            {vardiffEval.status}
                        </span>
                    </div>

                    <p className="text-gray-300">
                        Community fixes stay ADVISORY_ONLY until at least 2 PoS-verified PlotNFTs across 2 distinct /24 or /64 network prefixes report passing 120s canaries (pass^5 &gt;= 0.80, 0 rollbacks).
                    </p>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setQuorumScenario('baseline')}
                            className="rounded-sm border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
                        >
                            1/2 Farms (Advisory)
                        </button>
                        <button
                            type="button"
                            onClick={() => setQuorumScenario('sybil')}
                            className="rounded-sm border border-purple-500/40 bg-purple-500/15 px-2.5 py-1.5 text-[11px] font-bold text-purple-200 hover:bg-purple-500/25"
                        >
                            Test Same-Subnet &amp; 0-PoS Sybil Block
                        </button>
                        <button
                            type="button"
                            onClick={() => setQuorumScenario('promoted')}
                            className="rounded-sm border border-green-500/40 bg-green-500/15 px-2.5 py-1.5 text-[11px] font-bold text-green-200 hover:bg-green-500/25"
                        >
                            Promote 2/2 Distinct Subnets
                        </button>
                        <button
                            type="button"
                            onClick={() => setQuorumScenario('rollback')}
                            className="rounded-sm border border-red-500/40 bg-red-500/15 px-2.5 py-1.5 text-[11px] font-bold text-red-200 hover:bg-red-500/25"
                        >
                            Test Canary Rollback Quarantine
                        </button>
                    </div>

                    <div className="rounded border border-white/15 bg-black/70 p-2.5 text-[11px] text-gray-200">
                        heal-vardiff-cadence-drift → {vardiffEval.distinct_pos_farms} distinct PoS farms ·{' '}
                        {vardiffEval.distinct_subnets} distinct subnets · {vardiffEval.rollbacks} rollbacks ·{' '}
                        {vardiffEval.status}
                    </div>
                </div>
            </div>

            <div className="matrix-window p-4 space-y-3">
                <h3 className="vast-agent-heading text-sm font-bold text-green-300">
                    Signed Collective Morphic Auto-Heal Playbooks (VAST-AUTOHEAL-RECIPE-v1.0)
                </h3>
                <ResponsiveTable
                    caption="Signed collective harvester and pooling auto-heal recipes"
                    columns={recipeColumns}
                    rows={recipesWithLiveSim}
                    getRowKey={(r) => r.spec.recipe_id}
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="matrix-window p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="vast-agent-heading text-sm font-bold text-green-300">
                            Zero-Fee Keyless Secure-The-Bag Verifier
                        </h3>
                        <span
                            className={`px-2 py-0.5 text-[11px] font-bold ${
                                bagCheck.valid
                                    ? 'bg-green-500/20 text-green-200'
                                    : 'bg-red-500/20 text-red-200'
                            }`}
                        >
                            {bagCheck.valid ? 'KEYLESS_UNWIND_VERIFIED' : 'BLOCKED_FAIL_CLOSED'}
                        </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setBagScenario('valid')}
                            className="rounded-sm border border-green-500/40 bg-green-500/15 px-2.5 py-1.5 text-[11px] font-bold text-green-200 hover:bg-green-500/25"
                        >
                            Verify 0-Fee G2 Infinity Leaf
                        </button>
                        <button
                            type="button"
                            onClick={() => setBagScenario('divert')}
                            className="rounded-sm border border-red-500/40 bg-red-500/15 px-2.5 py-1.5 text-[11px] font-bold text-red-200 hover:bg-red-500/25"
                        >
                            Test Puzzle-Hash Diversion Block
                        </button>
                        <button
                            type="button"
                            onClick={() => setBagScenario('fee')}
                            className="rounded-sm border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
                        >
                            Test Fee Spend Hold (-32044)
                        </button>
                    </div>

                    <div className="rounded border border-white/15 bg-black/70 p-2.5 text-[11px] text-gray-200">
                        {bagCheck.valid
                            ? '0.50 XCH leaf verified: G2 infinity signature, value_conserved=true, puzzle_hash matches registered farmer.'
                            : bagCheck.error}
                    </div>
                </div>

                <div className="matrix-window p-4 space-y-3">
                    <h3 className="vast-agent-heading text-sm font-bold text-cyan-300">
                        Outbound OR-005 / OR-013 PII &amp; Path Scrubbing Preview
                    </h3>
                    <label htmlFor="autonomic-scrub-input" className="block text-[11px] text-gray-200">
                        Sample Local Harvester Diagnostic Note
                    </label>
                    <input
                        id="autonomic-scrub-input"
                        type="text"
                        value={diagSample}
                        onChange={(e) => setDiagSample(e.target.value)}
                        className="w-full rounded-xs border border-green-500/40 bg-black px-3 py-1.5 text-white"
                    />
                    <div className="rounded border border-white/15 bg-black/70 p-2.5 text-[11px] text-green-200 break-words">
                        Scrubbed Egress: {scrubbedSample}
                    </div>
                </div>
            </div>
        </div>
    );
}
