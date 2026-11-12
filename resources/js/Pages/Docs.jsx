import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';
import { useState } from 'react';
import {
    BookOpen, Settings, Bug, Wallet, Server, Terminal, Shield,
    ChevronRight, CheckCircle, AlertTriangle, Info, HardDrive,
    Cpu, Globe, Zap, Clock, Users, ArrowRight, Copy, ExternalLink
} from 'lucide-react';

const tabs = [
    { id: 'setup', label: 'SETUP_GUIDE', icon: Settings, description: 'Configure your farm' },
    { id: 'rewards', label: 'REWARDS_SYSTEM', icon: Wallet, description: 'PPLNS distribution' },
    { id: 'troubleshooting', label: 'TROUBLESHOOTING', icon: Bug, description: 'Debug common issues' },
    { id: 'protocol', label: 'POOL_PROTOCOL', icon: Globe, description: 'Technical overview' },
];

function CodeBlock({ children, label }) {
    const { currentTheme } = useTheme();
    const [copied, setCopied] = useState(false);
    const handleCopy = () => {
        navigator.clipboard.writeText(children);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    return (
        <div className={`border ${currentTheme.border900} rounded overflow-hidden my-3`}>
            {label && (
                <div className={`${currentTheme.bg900_20} px-3 py-1 border-b ${currentTheme.border900} flex justify-between items-center`}>
                    <span className={`text-sm ${currentTheme.textDim} font-mono`}>{label}</span>
                    <button onClick={handleCopy} className={`${currentTheme.textDim} ${currentTheme.textHover} transition-colors`}>
                        {copied ? <CheckCircle size={12} /> : <Copy size={12} />}
                    </button>
                </div>
            )}
            <pre className={`bg-black p-3 text-base ${currentTheme.textBright} font-mono overflow-x-auto whitespace-pre`}>
                {children}
            </pre>
        </div>
    );
}

function InfoBox({ type = 'info', children }) {
    const { currentTheme } = useTheme();
    const styles = {
        info: { border: 'border-blue-800', bg: 'bg-blue-900/10', icon: Info, color: 'text-blue-400' },
        warning: { border: 'border-yellow-800', bg: 'bg-yellow-900/10', icon: AlertTriangle, color: 'text-yellow-400' },
        success: { border: currentTheme.border800, bg: currentTheme.bg900_10, icon: CheckCircle, color: currentTheme.textBright },
    };
    const s = styles[type];
    return (
        <div className={`border ${s.border} ${s.bg} rounded p-3 my-3 flex gap-3`}>
            <s.icon size={16} className={`${s.color} mt-0.5 flex-shrink-0`} />
            <div className="text-base text-gray-300 leading-relaxed">{children}</div>
        </div>
    );
}

function SectionHeading({ icon: Icon, children }) {
    const { currentTheme } = useTheme();
    return (
        <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-base mb-3 mt-6 border-b ${currentTheme.border900} pb-2`}>
            {Icon && <Icon size={16} />}
            <span>&gt;&gt; {children}</span>
        </h3>
    );
}

function StepItem({ number, title, children }) {
    const { currentTheme } = useTheme();
    return (
        <div className="flex gap-3 mb-4">
            <div className={`flex-shrink-0 w-6 h-6 rounded ${currentTheme.bg900_30} border ${currentTheme.border800} flex items-center justify-center ${currentTheme.text} text-base font-bold`}>
                {number}
            </div>
            <div className="flex-1 min-w-0">
                <h4 className={`${currentTheme.textBright} text-base font-bold mb-1`}>{title}</h4>
                <div className="text-gray-400 text-base leading-relaxed">{children}</div>
            </div>
        </div>
    );
}

/* ─── TAB CONTENT ─── */

function SetupGuide() {
    const { currentTheme } = useTheme();
    return (
        <div>
            <p className="text-gray-400 text-base leading-relaxed mb-4">
                Follow these steps to connect your Chia farm to VAST.FARM. This guide assumes you have a working Chia installation with plots created.
            </p>

            <SectionHeading icon={Server}>PREREQUISITES</SectionHeading>
            <ul className="text-base text-gray-400 space-y-2 mb-4 list-none">
                <li className="flex items-start gap-2"><CheckCircle size={12} className={`${currentTheme.text600} mt-0.5 flex-shrink-0`} /> Chia blockchain client v2.0+ or v3.0+ (PoS2 / CHIP-0048 &amp; Pooling v2 / CHIP-0059 supported)</li>
                <li className="flex items-start gap-2"><CheckCircle size={12} className={`${currentTheme.text600} mt-0.5 flex-shrink-0`} /> At least one plot created (Chia 3.0 PoS2 k28 ~1 GiB plot or legacy PoS1 k32+ NFT format)</li>
                <li className="flex items-start gap-2"><CheckCircle size={12} className={`${currentTheme.text600} mt-0.5 flex-shrink-0`} /> Port 8444 open for full node connectivity</li>
                <li className="flex items-start gap-2"><CheckCircle size={12} className={`${currentTheme.text600} mt-0.5 flex-shrink-0`} /> Stable internet connection (recommended: 10Mbps+ upload)</li>
            </ul>

            <InfoBox type="info">
                <strong>Chia 3.0 Proof of Space 2.0 (CHIP-0048) Ready:</strong> VAST.FARM natively supports the new PoS2 plot format (<code className={currentTheme.textBright}>version=1</code>, standardized <code className={currentTheme.textBright}>k=28</code> ~1 GiB plots, tunable <code className={currentTheme.textBright}>strength</code>, <code className={currentTheme.textBright}>plot_index</code>, and <code className={currentTheme.textBright}>meta_group</code>) on both <code className={currentTheme.textBright}>https://vast.farm/v2</code> (Pooling v2 / CHIP-0059) and <code className={currentTheme.textBright}>https://vast.farm</code> during the 256-day PoS1 sunset window.
            </InfoBox>

            <SectionHeading icon={Terminal}>STEP-BY-STEP SETUP</SectionHeading>

            <StepItem number={1} title="CREATE AN NFT PLOT">
                Create a plot NFT that will be used to join the pool. If you already have a plot NFT, skip this step.
                <CodeBlock label="terminal">chia plotnft create -u https://vast.farm/join -s pool</CodeBlock>
            </StepItem>

            <StepItem number={2} title="JOIN THE POOL">
                Point your plot NFT to the VAST.FARM URL. This tells your farmer to send proofs to our pool.
                <CodeBlock label="terminal">chia plotnft join -u https://vast.farm/join -i 2</CodeBlock>
                <InfoBox type="info">
                    The <code className={currentTheme.textBright}>-i 2</code> flag specifies wallet ID 2 (your plot NFT wallet). Check your wallet list with <code className={currentTheme.textBright}>chia wallet show</code> if unsure.
                </InfoBox>
            </StepItem>

            <StepItem number={3} title="VERIFY YOUR CONNECTION">
                After joining, verify the pool connection is established:
                <CodeBlock label="terminal">chia plotnft show</CodeBlock>
                You should see:
                <CodeBlock label="expected output">{`Pool URL: https://vast.farm
Current state: FARMING_TO_POOL
Target state: FARMING_TO_POOL`}</CodeBlock>
            </StepItem>

            <StepItem number={4} title="CONFIGURE PAYOUT ADDRESS">
                Set your preferred XCH payout address. This is where your farming rewards will be sent.
                <CodeBlock label="terminal">chia plotnft change_payout_instructions -i 2 -a xch1your_address_here</CodeBlock>
                <InfoBox type="warning">
                    Double-check your payout address carefully. Sending rewards to an incorrect address is irreversible.
                </InfoBox>
            </StepItem>

            <StepItem number={5} title="CREATE V2 PLOTS (CHIA 3.0 POS2)">
                Generate Proof of Space 2.0 (<code className={currentTheme.textBright}>.gplot</code>) files bound to your plot NFT contract address using <code className={currentTheme.textBright}>chia plots create2</code>:
                <CodeBlock label="terminal (production k=28)">{`chia plots create2 -k 28 -s 2 -n 1 --plots-per-group 1 -c xch1your_pool_contract_address -d /mnt/plots`}</CodeBlock>
                <CodeBlock label="terminal (fast k=18 test plot for pool testing)">{`chia plots create2 -k 18 -s 2 -n 1 --plots-per-group 2 -c txch1your_pool_contract_address -d /tmp/v2-plots`}</CodeBlock>
            </StepItem>

            <StepItem number={6} title="MONITOR ON DASHBOARD">
                Log into the VAST.FARM dashboard to see your farming stats. Your farmer should appear within 5-10 minutes of submitting your first partial proof.
            </StepItem>

            <SectionHeading icon={HardDrive}>RECOMMENDED HARDWARE</SectionHeading>
            <div className="overflow-x-auto">
                <table className="w-full text-base border-collapse">
                    <thead>
                        <tr className={`${currentTheme.tableHeaderBg} ${currentTheme.tableHeaderText}`}>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Component</th>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Minimum</th>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Recommended</th>
                        </tr>
                    </thead>
                    <tbody className="text-gray-400">
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>CPU</td><td className="p-2">4 cores</td><td className="p-2">8+ cores</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>RAM</td><td className="p-2">4 GB</td><td className="p-2">16 GB</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>Storage</td><td className="p-2">HDD (plot storage)</td><td className="p-2">SSD for OS + HDD for plots</td></tr>
                        <tr><td className={`p-2 ${currentTheme.text}`}>Network</td><td className="p-2">5 Mbps</td><td className="p-2">50+ Mbps</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function RewardsSystem() {
    const { currentTheme } = useTheme();
    return (
        <div>
            <p className="text-gray-400 text-base leading-relaxed mb-4">
                VAST.FARM uses a <strong className={currentTheme.textBright}>Pay-Per-Last-N-Shares (PPLNS)</strong> reward distribution system, ensuring fair and proportional payouts based on your recent contributions.
            </p>

            <SectionHeading icon={Zap}>HOW PPLNS WORKS</SectionHeading>
            <div className="space-y-3 text-base text-gray-400 leading-relaxed">
                <p>
                    PPLNS tracks a sliding window of the most recent partial proofs ("shares") submitted by all farmers. When the pool wins a block reward, the reward is distributed proportionally based on each farmer's share of valid partials within that window.
                </p>
                <div className={`border ${currentTheme.border900} rounded p-3 bg-black/50`}>
                    <div className={`${currentTheme.text} font-bold text-base mb-2`}>PAYOUT FORMULA</div>
                    <div className={`font-mono ${currentTheme.textBright} text-base`}>
                        your_payout = (your_points / total_pool_points) × (block_reward - pool_fee)
                    </div>
                </div>
            </div>

            <SectionHeading icon={Clock}>PAYOUT SCHEDULE</SectionHeading>
            <div className="overflow-x-auto">
                <table className="w-full text-base border-collapse">
                    <thead>
                        <tr className={`${currentTheme.tableHeaderBg} ${currentTheme.tableHeaderText}`}>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Parameter</th>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Value</th>
                        </tr>
                    </thead>
                    <tbody className="text-gray-400">
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>Payout Frequency</td><td className="p-2">Daily (configurable by admin)</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>Default Time</td><td className="p-2">04:00 UTC</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>Minimum Payout</td><td className="p-2">0.001 XCH</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.text}`}>Pool Fee</td><td className="p-2">1% (configurable)</td></tr>
                        <tr><td className={`p-2 ${currentTheme.text}`}>Confirmation</td><td className="p-2">32 blocks (~160 seconds)</td></tr>
                    </tbody>
                </table>
            </div>

            <SectionHeading icon={ArrowRight}>PAYOUT LIFECYCLE</SectionHeading>
            <div className="space-y-1">
                {[
                    { step: 'COLLECT_REWARDS', desc: 'Pool scans for unclaimed block rewards on-chain' },
                    { step: 'CREATE_BATCH', desc: 'Proportional distribution calculated from farmer points' },
                    { step: 'SUBMIT_TX', desc: 'Payout batch submitted as a single blockchain transaction' },
                    { step: 'AWAIT_CONFIRM', desc: 'Transaction confirmation monitored (32 block depth)' },
                    { step: 'MARK_COMPLETE', desc: 'Payout status updated, farmer points reset' },
                ].map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-base">
                        <div className={`w-5 h-5 rounded ${currentTheme.bg900_30} border ${currentTheme.border800} flex items-center justify-center ${currentTheme.text} font-bold text-sm flex-shrink-0`}>
                            {i + 1}
                        </div>
                        <code className={`${currentTheme.textBright} text-base min-w-[140px]`}>{item.step}</code>
                        <ChevronRight size={10} className={`${currentTheme.textMuted} flex-shrink-0`} />
                        <span className="text-gray-400">{item.desc}</span>
                    </div>
                ))}
            </div>

            <SectionHeading icon={Users}>POINTS SYSTEM</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>
                    Points are earned by submitting valid <strong className={currentTheme.textBright}>partial proofs</strong> to the pool. Each partial's point value is based on its difficulty level — higher difficulty partials earn proportionally more points.
                </p>
                <InfoBox type="info">
                    Points are <strong>reset to zero</strong> after each payout batch is created. This ensures fair distribution — only work done since the last payout is rewarded.
                </InfoBox>
                <p>
                    Farmers who don't meet the minimum payout threshold retain their points and accumulate them across payout cycles until the threshold is met.
                </p>
            </div>

            <SectionHeading icon={Shield}>FEE STRUCTURE</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>The pool deducts a configurable fee from each block reward <em>before</em> distributing to farmers.</p>
                <div className={`border ${currentTheme.border900} rounded p-3 bg-black/50`}>
                    <div className={`font-mono ${currentTheme.textBright} text-base space-y-1`}>
                        <div>block_reward   = 1.75 XCH</div>
                        <div>pool_fee (1%)  = 0.0175 XCH</div>
                        <div>farmer_pool    = 1.7325 XCH → distributed by points</div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Troubleshooting() {
    const { currentTheme } = useTheme();
    return (
        <div>
            <p className="text-gray-400 text-base leading-relaxed mb-4">
                Common issues and their solutions. If your problem isn't listed here, check the Chia Discord or contact pool support.
            </p>

            <SectionHeading icon={AlertTriangle}>FARMER NOT APPEARING ON DASHBOARD</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2 mb-4">
                <p><strong className={currentTheme.textBright}>Cause:</strong> Your farmer hasn't submitted a partial proof yet, or the pool URL is misconfigured.</p>
                <p><strong className={currentTheme.textBright}>Fix:</strong></p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Verify pool connection: <code className={currentTheme.textBright}>chia plotnft show</code></li>
                    <li>Ensure you see <code className={currentTheme.textBright}>FARMING_TO_POOL</code> as current state</li>
                    <li>Check your farmer logs for errors:<br />
                        <CodeBlock label="terminal">cat ~/.chia/mainnet/log/debug.log | grep -i "pool"</CodeBlock>
                    </li>
                    <li>Wait 10-15 minutes — partials may take time depending on your farm size</li>
                </ol>
            </div>

            <SectionHeading icon={AlertTriangle}>POINTS NOT INCREASING</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2 mb-4">
                <p><strong className={currentTheme.textBright}>Cause:</strong> Partials are not being accepted due to stale challenges or proof quality issues.</p>
                <p><strong className={currentTheme.textBright}>Fix:</strong></p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Ensure your full node is fully synced: <code className={currentTheme.textBright}>chia show -s</code></li>
                    <li>Check harvester response time — should be under 5 seconds:<br />
                        <CodeBlock label="terminal">cat ~/.chia/mainnet/log/debug.log | grep "eligible"</CodeBlock>
                    </li>
                    <li>Verify plots are not corrupted: <code className={currentTheme.textBright}>chia plots check</code></li>
                    <li>Restart your farmer: <code className={currentTheme.textBright}>chia start farmer -r</code></li>
                </ol>
                <InfoBox type="warning">
                    If your lookup time exceeds 25 seconds consistently, some partials will be rejected as stale. Consider using SSDs or reducing the number of plot directories.
                </InfoBox>
            </div>

            <SectionHeading icon={AlertTriangle}>PAYOUTS NOT RECEIVED</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2 mb-4">
                <p><strong className={currentTheme.textBright}>Cause:</strong> Below minimum payout threshold, wrong payout address, or pending batch.</p>
                <p><strong className={currentTheme.textBright}>Fix:</strong></p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Check your current points on the Dashboard — if below 0.001 XCH equivalent, you'll accumulate until the threshold is met</li>
                    <li>Verify your payout address: <code className={currentTheme.textBright}>chia plotnft show</code> → check "Payout instructions"</li>
                    <li>Check transaction history on the Dashboard for recent payouts</li>
                    <li>The pool processes payouts daily at 04:00 UTC — wait until the next cycle</li>
                </ol>
            </div>

            <SectionHeading icon={AlertTriangle}>CONNECTION TIMEOUTS</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2 mb-4">
                <p><strong className={currentTheme.textBright}>Cause:</strong> Network connectivity issues between your farmer and the pool server.</p>
                <p><strong className={currentTheme.textBright}>Fix:</strong></p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Check your internet connection stability</li>
                    <li>Ensure port 8444 (full node) and 8447 (farmer) are accessible</li>
                    <li>Test pool reachability:<br />
                        <CodeBlock label="terminal">curl -s https://vast.farm/pool_info | python3 -m json.tool</CodeBlock>
                    </li>
                    <li>If behind a firewall, add exceptions for Chia ports</li>
                </ol>
            </div>

            <SectionHeading icon={Cpu}>DIAGNOSTIC COMMANDS</SectionHeading>
            <div className="overflow-x-auto">
                <table className="w-full text-base border-collapse">
                    <thead>
                        <tr className={`${currentTheme.tableHeaderBg} ${currentTheme.tableHeaderText}`}>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Command</th>
                            <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Purpose</th>
                        </tr>
                    </thead>
                    <tbody className="text-gray-400 font-mono">
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright}`}>chia show -s</td><td className="p-2 font-sans">Check node sync status</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright}`}>chia farm summary</td><td className="p-2 font-sans">Overview of farming status</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright}`}>chia plotnft show</td><td className="p-2 font-sans">Pool connection and NFT details</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright}`}>chia wallet show</td><td className="p-2 font-sans">Wallet balances and pending txns</td></tr>
                        <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright}`}>chia plots create2</td><td className="p-2 font-sans">Create Chia 3.0 PoS2 (.gplot) plot groups (even k=18..28, strength 2..32)</td></tr>
                        <tr><td className={`p-2 ${currentTheme.textBright}`}>chia plots check</td><td className="p-2 font-sans">Verify V1/V2 plot file integrity, network k-size &amp; duplicate group IDs</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function PoolProtocol() {
    const { currentTheme } = useTheme();
    return (
        <div>
            <p className="text-gray-400 text-base leading-relaxed mb-4">
                Technical overview of the Chia pooling protocol as implemented by VAST.FARM, following the official Chia pool specification.
            </p>

            <SectionHeading icon={Globe}>PROTOCOL OVERVIEW</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>
                    The Chia pooling protocol uses <strong className={currentTheme.textBright}>Singleton NFTs</strong> (plot NFTs) on the blockchain to manage pool membership. This design lets farmers switch pools without re-plotting, while maintaining decentralized security guarantees.
                </p>
                <div className={`border ${currentTheme.border900} rounded p-3 bg-black/50 my-3`}>
                    <div className={`${currentTheme.text} font-bold text-base mb-2 font-mono`}>POOLING V2 ENDPOINTS (CHIA 3.0 / CHIP-0059)</div>
                    <div className={`font-mono ${currentTheme.textBright} text-base space-y-1`}>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>GET</span> /v2/pool_info → V2 pool config, fee basis points &amp; pool_memoization</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>GET</span> /v2/auth → Issue JWT authentication_token_v2 (child key index 12381)</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>GET</span> /v2/farmer → Current farmer difficulty, points &amp; payout instructions</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>POST</span> /v2/farmer → Register PlotNFTPuzzle / RewardPuzzle singleton with pool</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>PUT</span> /v2/farmer → Update payout instructions, auth key or difficulty</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>POST</span> /v2/partial → Submit a Chia 3.0 PoS2 partial proof of space</div>
                    </div>
                </div>
                <div className={`border ${currentTheme.border900} rounded p-3 bg-black/50 my-3`}>
                    <div className={`${currentTheme.text} font-bold text-base mb-2 font-mono`}>LEGACY V1 ENDPOINTS</div>
                    <div className={`font-mono ${currentTheme.textBright} text-base space-y-1`}>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>GET</span> /pool_info → Pool configuration and capabilities</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>GET</span> /farmer → Current farmer stats and points</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>POST</span> /partial → Submit a partial proof of space (PoS1 or PoS2)</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>PUT</span> /farmer → Update payout instructions</div>
                        <div><span className={`${currentTheme.textDim} inline-block w-12`}>POST</span> /login → Authenticate via BLS signature</div>
                    </div>
                </div>
            </div>

            <SectionHeading icon={HardDrive}>CHIA 3.0 PROOF OF SPACE 2.0 (CHIP-0048)</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>
                    Chia 3.0 introduces <strong className={currentTheme.textBright}>Proof of Space 2.0 (PoS2)</strong>, replacing variable legacy k-sizes with compression-resistant <code className={currentTheme.textBright}>k=28</code> (~1 GiB) plots ("1 GiB = 1 vote") and a chained two-stage plot filter.
                </p>
                <div className={`border ${currentTheme.border900} rounded p-3 bg-black/50 my-3`}>
                    <div className={`${currentTheme.text} font-bold text-base mb-2 font-mono`}>POS2 PROOF STRUCTURE</div>
                    <div className="text-gray-400 text-base space-y-1 font-mono">
                        <div>• version: 1 (PoS2 format; 0 = legacy PoS1)</div>
                        <div>• size: 0 on wire (standardized k=28 ~1 GiB base plot size)</div>
                        <div>• strength: uint8 (&ge; 2) — tunable plotting work multiplier</div>
                        <div>• plot_index: uint16 (0..65535) — plot group index</div>
                        <div>• meta_group: uint8 (0..255) — meta-group filter index</div>
                        <div>• param(): PlotParam(plot_index, meta_group, strength) for quality iterations</div>
                    </div>
                </div>
            </div>

            <SectionHeading icon={Shield}>AUTHENTICATION</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>
                    Farmers authenticate using <strong className={currentTheme.textBright}>BLS signatures</strong> derived from their plot NFT's authentication key. The pool verifies the signature against the farmer's registered launchER_id without ever seeing the private key.
                </p>
                <InfoBox type="info">
                    Authentication tokens expire after 5 minutes. The farmer's Chia client handles token generation and renewal automatically.
                </InfoBox>
            </div>

            <SectionHeading icon={Zap}>PARTIAL PROOFS</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>
                    Partial proofs are smaller proofs of space that demonstrate a farmer is actively farming. The pool assigns a <strong className={currentTheme.textBright}>target difficulty</strong> based on estimated farm size. Higher difficulty means fewer but more valuable partials.
                </p>
                <div className={`border ${currentTheme.border900} rounded p-3 bg-black/50 my-3`}>
                    <div className={`${currentTheme.text} font-bold text-base mb-2 font-mono`}>DIFFICULTY ADJUSTMENT</div>
                    <div className="text-gray-400 text-base space-y-1">
                        <div>• Target: ~10 partials per farmer per day</div>
                        <div>• Adjustment window: 300 partials or 24 hours (whichever comes first)</div>
                        <div>• Points per partial = difficulty value of that partial</div>
                    </div>
                </div>
            </div>

            <SectionHeading icon={Server}>POOL ARCHITECTURE</SectionHeading>
            <div className="text-base text-gray-400 leading-relaxed space-y-2">
                <p>VAST.FARM runs as a set of microservices in a Kubernetes cluster:</p>
                <div className="overflow-x-auto">
                    <table className="w-full text-base border-collapse my-2">
                        <thead>
                            <tr className={`${currentTheme.tableHeaderBg} ${currentTheme.tableHeaderText}`}>
                                <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Service</th>
                                <th className={`text-left p-2 border-b ${currentTheme.tableBorder}`}>Role</th>
                            </tr>
                        </thead>
                        <tbody className="text-gray-400">
                            <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright} font-mono`}>vast-web</td><td className="p-2">Nginx + PHP-FPM — serves dashboard &amp; pool API</td></tr>
                            <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright} font-mono`}>vast-engine-v2</td><td className="p-2">Chia 3.0 Pooling v2 engine — PoS2 (CHIP-0048), JWT auth &amp; Secure-the-Bag coin-tree payouts</td></tr>
                            <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright} font-mono`}>vast-engine</td><td className="p-2">Pooling v1 protocol engine — legacy PlotNFT &amp; hybrid PoS1/PoS2 transition verification</td></tr>
                            <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright} font-mono`}>vast-worker</td><td className="p-2">Queue worker — processes partials, calculates payouts</td></tr>
                            <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright} font-mono`}>mariadb</td><td className="p-2">Primary database — farmer data, partials, batches</td></tr>
                            <tr className={`border-b ${currentTheme.tableRowBorder}`}><td className={`p-2 ${currentTheme.textBright} font-mono`}>vast-redis</td><td className="p-2">Cache layer — session storage, rate limiting</td></tr>
                            <tr><td className={`p-2 ${currentTheme.textBright} font-mono`}>chia-node</td><td className="p-2">Full node RPC — blockchain state, tx submission</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

/* ─── MAIN COMPONENT ─── */

export default function Docs() {
    const { currentTheme } = useTheme();
    const [activeTab, setActiveTab] = useState('setup');

    const ActiveContent = {
        setup: SetupGuide,
        rewards: RewardsSystem,
        troubleshooting: Troubleshooting,
        protocol: PoolProtocol,
    }[activeTab];

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Documentation" />

            <div className={`min-h-screen ${currentTheme.bg} ${currentTheme.font}`}>

                {/* Sub-Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-40`}>
                    <div className="max-w-7xl mx-auto px-6 h-12 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <BookOpen className={`w-4 h-4 ${currentTheme.text}`} />
                            <span className={`text-base font-bold ${currentTheme.text} tracking-wider`}>
                                SYSTEM<span className="opacity-50">_ARCHIVES</span>
                            </span>
                        </div>
                        <div className={`${currentTheme.textMuted} text-sm font-mono hidden md:block`}>
                            MODULE: {activeTab.toUpperCase()} // STATUS: LOADED
                        </div>
                    </div>
                </nav>

                <main className="max-w-7xl mx-auto px-6 py-8">

                    {/* Tab Navigation */}
                    <div className="flex flex-wrap gap-2 mb-8">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-4 py-2.5 text-base font-bold tracking-wider transition-all border
                                    ${activeTab === tab.id
                                        ? `${currentTheme.activeBg} ${currentTheme.activeBorder} ${currentTheme.activeText} ${currentTheme.activeShadow}`
                                        : `bg-black ${currentTheme.border900} ${currentTheme.textDim} ${currentTheme.hoverBorder} ${currentTheme.hoverText500}`
                                    }`}
                            >
                                <tab.icon size={14} />
                                <span className="hidden sm:inline">{tab.label}</span>
                                <span className="sm:hidden">{tab.label.split('_')[0]}</span>
                            </button>
                        ))}
                    </div>

                    {/* Content Panel */}
                    <div className={`border ${currentTheme.border800} bg-black rounded overflow-hidden`}>
                        <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} px-4 flex justify-between items-center`}>
                            <h2 className={`${currentTheme.text} font-bold text-base flex items-center gap-2`}>
                                &gt;&gt; {tabs.find(t => t.id === activeTab)?.label}
                            </h2>
                            <span className={`${currentTheme.textMuted} text-sm font-mono`}>
                                {tabs.find(t => t.id === activeTab)?.description}
                            </span>
                        </div>
                        <div className="p-6">
                            <ActiveContent />
                        </div>
                    </div>

                </main>
            </div>
        </AuthenticatedLayout>
    );
}
