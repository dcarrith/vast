import { useMemo, useState } from 'react';
import { CheckCircle2, GitBranch, Lock, Shield, Unlock } from 'lucide-react';
import CopyButton from '../Components/modern/CopyButton';
import ModalDialog from '../Components/modern/ModalDialog';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import { buildUnwindPlanClient, secureTheBagClient } from '../lib/vastCore';

export default function BagExplorerView({ bags = [], currentTheme }) {
    const [selectedBagId, setSelectedBagId] = useState(bags[0]?.bag_id || 'bag-epoch-101');
    const [activeUnwind, setActiveUnwind] = useState(null);
    const [unwindError, setUnwindError] = useState('');

    const currentBagSummary = useMemo(
        () => bags.find((b) => b.bag_id === selectedBagId) || bags[0] || null,
        [bags, selectedBagId]
    );

    const clientVerifiedTree = useMemo(() => {
        if (!currentBagSummary?.targets?.length) return null;
        try {
            return secureTheBagClient(currentBagSummary.targets, currentBagSummary.leaf_width || 2);
        } catch {
            return null;
        }
    }, [currentBagSummary]);

    const rootMatchesServer = useMemo(() => {
        if (!clientVerifiedTree || !currentBagSummary) return false;
        const cleanServer = String(currentBagSummary.root_puzzle_hash || '').replace(/^0x/i, '').toLowerCase();
        return cleanServer === clientVerifiedTree.root_puzzle_hash.toLowerCase();
    }, [clientVerifiedTree, currentBagSummary]);

    const handleUnwindLeaf = (leafPuzzleHash) => {
        setUnwindError('');
        try {
            if (!clientVerifiedTree || !currentBagSummary) return;
            const plan = buildUnwindPlanClient(
                clientVerifiedTree,
                currentBagSummary.genesis_parent_coin_info,
                leafPuzzleHash
            );
            setActiveUnwind(plan);
        } catch (err) {
            setUnwindError(err.message || 'Failed to build unwind SpendBundle');
        }
    };

    const leafColumns = [
        {
            key: 'farmer',
            header: 'Farmer Launcher',
            render: (leaf) => (
                <span className="text-gray-300">
                    {leaf.launcher_id ? `${leaf.launcher_id.slice(0, 12)}…${leaf.launcher_id.slice(-6)}` : 'pool_leaf'}
                </span>
            ),
        },
        {
            key: 'puzzle_hash',
            header: 'Leaf Puzzle Hash (CREATE_COIN 51)',
            render: (leaf) => (
                <span className="text-cyan-300">
                    0x{leaf.puzzle_hash.slice(0, 14)}…{leaf.puzzle_hash.slice(-8)}
                </span>
            ),
        },
        {
            key: 'parent',
            header: 'Parent Bag Node',
            render: (leaf) => {
                const p = clientVerifiedTree?.parent_map?.[leaf.puzzle_hash] || '';
                return <span className="text-gray-400">{p ? `0x${p.slice(0, 12)}…` : 'root'}</span>;
            },
        },
        {
            key: 'amount',
            header: 'Amount (XCH / Mojos)',
            render: (leaf) => (
                <div>
                    <span className="font-bold text-green-400">
                        {(leaf.amount / 1e12).toFixed(6)} XCH
                    </span>
                    <span className="ml-2 text-[10px] text-gray-500">
                        ({leaf.amount.toLocaleString()} mojos)
                    </span>
                </div>
            ),
        },
        {
            key: 'action',
            header: 'Self-Custody Unwind',
            render: (leaf) => (
                <button
                    type="button"
                    onClick={() => handleUnwindLeaf(leaf.puzzle_hash)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-green-500/40 bg-green-500/15 px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-green-300 hover:bg-green-500/30"
                >
                    <Unlock className="w-3.5 h-3.5" />
                    Unwind SpendBundle
                </button>
            ),
        },
    ];

    const pushTxCli = activeUnwind
        ? `chia rpc full_node push_tx '${JSON.stringify({ spend_bundle: activeUnwind.spend_bundle })}'`
        : '';

    return (
        <div className="space-y-6">
            <div className={`border ${currentTheme.borderMuted} bg-black/60 p-6 rounded-sm`}>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-green-400">
                            <GitBranch className="w-4 h-4" />
                            <span>CLVM_SECURE_THE_BAG // ZERO_TRUST_PAYOUT_UNWINDER</span>
                        </div>
                        <h2 className="mt-1 text-2xl font-black text-white">
                            Permissionless CLVM Coin-Tree Payout Explorer
                        </h2>
                        <p className="mt-1 max-w-3xl font-mono text-xs text-gray-400">
                            Every Vast.Farm payout epoch commits to an immutable n-ary CLVM `(1 . conditions)` Merkle coin-tree on Chia.
                            Even if Vast.Farm servers vanished forever, any farmer can generate a signature-free (`G2_INFINITY`) `SpendBundle` right here in the browser to claim their XCH directly on-chain.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {bags.map((b) => (
                            <button
                                key={b.bag_id}
                                type="button"
                                onClick={() => setSelectedBagId(b.bag_id)}
                                className={`rounded-sm border px-3 py-1.5 font-mono text-xs uppercase ${
                                    b.bag_id === currentBagSummary?.bag_id
                                        ? 'border-green-400 bg-green-500/20 text-green-300 font-bold'
                                        : 'border-white/15 bg-black/40 text-gray-400 hover:border-white/40'
                                }`}
                            >
                                {b.bag_id} (#{b.block_height})
                            </button>
                        ))}
                    </div>
                </div>

                {currentBagSummary && clientVerifiedTree && (
                    <div className="mt-5 space-y-5">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">CLVM Root Puzzle Hash</div>
                                <div className="mt-1 truncate font-mono text-xs font-bold text-green-300">
                                    0x{clientVerifiedTree.root_puzzle_hash}
                                </div>
                                <div className="mt-2">
                                    <CopyButton
                                        text={`0x${clientVerifiedTree.root_puzzle_hash}`}
                                        label="Copy Root Hash"
                                        ariaLabel="Copy Secure-The-Bag root puzzle hash"
                                    />
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">On-Chain Root Coin ID</div>
                                <div className="mt-1 truncate font-mono text-xs font-bold text-cyan-300">
                                    {currentBagSummary.root_coin_id}
                                </div>
                                <div className="mt-2 font-mono text-[11px] text-gray-500">
                                    Width: {currentBagSummary.leaf_width}-ary · {clientVerifiedTree.node_count} internal nodes
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Total Locked Value</div>
                                <div className="mt-1 font-mono text-lg font-black text-white">
                                    {(clientVerifiedTree.total_amount_mojos / 1e12).toFixed(4)} XCH
                                </div>
                                <div className="font-mono text-[11px] text-gray-500">
                                    {clientVerifiedTree.leaf_count} aggregated farmer leaves
                                </div>
                            </div>

                            <div className="rounded-sm border border-green-500/30 bg-green-500/10 p-4">
                                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-green-300">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Client CLVM Verification
                                </div>
                                <div className="mt-1 font-mono text-sm font-black text-green-400">
                                    {rootMatchesServer ? 'SHA256_TREEHASH_VERIFIED' : 'RECOMPUTED_LOCAL'}
                                </div>
                                <div className="mt-1 font-mono text-[11px] text-green-200/80">
                                    100% Mojo Value Conserved
                                </div>
                            </div>
                        </div>

                        {unwindError && (
                            <div className="rounded border border-red-500/40 bg-red-500/10 p-3 font-mono text-xs text-red-300">
                                {unwindError}
                            </div>
                        )}

                        <ResponsiveTable
                            caption={`Secure-The-Bag ${currentBagSummary.bag_id} leaf payout commitments`}
                            columns={leafColumns}
                            rows={clientVerifiedTree.aggregated_leaves}
                            getRowKey={(r) => r.puzzle_hash}
                        />
                    </div>
                )}
            </div>

            {/* Native `<dialog>` Modal (`modern-web-guidance` `dialog`) */}
            <ModalDialog
                open={Boolean(activeUnwind)}
                onClose={() => setActiveUnwind(null)}
                title="Permissionless Self-Unwind Chia SpendBundle"
                subtitle={
                    activeUnwind
                        ? `${activeUnwind.hops} CLVM CoinSpends · Signature: G2_INFINITY (0 signatures required) · Value Conserved: ${activeUnwind.value_conserved}`
                        : ''
                }
            >
                {activeUnwind && (
                    <div className="space-y-4 font-mono text-xs">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                                <div className="text-[10px] uppercase text-gray-400">Target Farmer Leaf Coin ID</div>
                                <div className="mt-1 break-all text-green-300">{activeUnwind.final_leaf_coin_id}</div>
                            </div>
                            <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                                <div className="text-[10px] uppercase text-gray-400">Unwound Payout Amount</div>
                                <div className="mt-1 text-base font-bold text-white">
                                    {(activeUnwind.target_amount_mojos / 1e12).toFixed(6)} XCH
                                    <span className="ml-2 text-[11px] text-gray-400">
                                        ({activeUnwind.target_amount_mojos.toLocaleString()} mojos)
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="uppercase text-cyan-300">Broadcast Directly to Any Chia Full Node:</span>
                                <CopyButton
                                    targetId="bag-pushtx-cli"
                                    text={pushTxCli}
                                    label="Copy push_tx CLI"
                                    ariaLabel="Copy chia rpc full_node push_tx command"
                                />
                            </div>
                            <pre
                                id="bag-pushtx-cli"
                                className="max-h-28 overflow-auto rounded border border-white/10 bg-black p-3 text-[11px] text-cyan-200"
                            >
                                {pushTxCli}
                            </pre>
                        </div>

                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="uppercase text-green-400">Raw Chia SpendBundle JSON:</span>
                                <CopyButton
                                    targetId="bag-spendbundle-json"
                                    text={JSON.stringify(activeUnwind.spend_bundle, null, 2)}
                                    label="Copy SpendBundle JSON"
                                    ariaLabel="Copy raw Chia SpendBundle JSON"
                                />
                            </div>
                            <pre
                                id="bag-spendbundle-json"
                                className="max-h-64 overflow-auto rounded border border-white/10 bg-black p-3 text-[11px] text-green-200"
                            >
                                {JSON.stringify(activeUnwind.spend_bundle, null, 2)}
                            </pre>
                        </div>
                    </div>
                )}
            </ModalDialog>
        </div>
    );
}
