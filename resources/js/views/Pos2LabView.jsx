import { useMemo, useState } from 'react';
import { Cpu, ShieldCheck, Sliders, Sparkles, Terminal, Zap } from 'lucide-react';
import CopyButton from '../Components/modern/CopyButton';
import { POS2_ALLOWED_K_SIZES, simulatePos2Client } from '../lib/vastCore';

export default function Pos2LabView({ poolInfo, stats, currentTheme }) {
    const [rawTib, setRawTib] = useState(500);
    const [kSize, setKSize] = useState(28);
    const [strength, setStrength] = useState(16);
    const [contractAddr, setContractAddr] = useState(
        'xch1vastfarmpoolcontract00000000000000000000000000000000q9c7x2'
    );

    const netspaceEib = stats?.netspace_eib || 18.42;
    const xchPrice = stats?.xch_price_usd || 34.5;
    const feeBps = poolInfo?.fee_basis_points || 100;

    const sim = useMemo(
        () =>
            simulatePos2Client({
                raw_tib: rawTib,
                k_size: kSize,
                plot_strength: strength,
                netspace_eib: netspaceEib,
                xch_price_usd: xchPrice,
                pool_fee_bps: feeBps,
                contract_address: contractAddr,
            }),
        [rawTib, kSize, strength, netspaceEib, xchPrice, feeBps, contractAddr]
    );

    const strengthComparison = useMemo(
        () =>
            [2, 4, 8, 16, 24, 32].map((s) =>
                simulatePos2Client({
                    raw_tib: rawTib,
                    k_size: kSize,
                    plot_strength: s,
                    netspace_eib: netspaceEib,
                    xch_price_usd: xchPrice,
                    pool_fee_bps: feeBps,
                    contract_address: contractAddr,
                })
            ),
        [rawTib, kSize, netspaceEib, xchPrice, feeBps, contractAddr]
    );

    const poolJoinCmd = `chia plotnft create -s pool -u ${poolInfo?.url || 'https://vast.farm'}/v2`;

    return (
        <div className="space-y-6">
            <div className={`border ${currentTheme.borderMuted} bg-black/60 p-6 rounded-sm`}>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-green-400">
                            <Sparkles className="w-4 h-4" />
                            <span>CHIA_3.0 // CHIP-0048 + CHIP-0059 + PR_21430_CREATE2_LAB</span>
                        </div>
                        <h2 className="mt-1 text-2xl font-black tracking-tight text-white">
                            Proof-of-Space 2.0 Plotter &amp; Compression-Resistance Simulator
                        </h2>
                    </div>
                    <span className="rounded border border-green-500/40 bg-green-500/10 px-3 py-1 font-mono text-xs text-green-300">
                        {sim.security_tier}
                    </span>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Controls */}
                    <div className="space-y-5 lg:col-span-5">
                        <div>
                            <label htmlFor="pos2-raw-tib" className="block font-mono text-xs uppercase tracking-wider text-gray-400">
                                Raw Farm Capacity (TiB)
                            </label>
                            <div className="mt-2 flex items-center gap-3">
                                <input
                                    id="pos2-raw-tib"
                                    type="number"
                                    min="1"
                                    max="100000"
                                    step="10"
                                    value={rawTib}
                                    onChange={(e) => setRawTib(Math.max(1, Number(e.target.value) || 1))}
                                    className="w-full rounded-sm border border-white/20 bg-black px-3 py-2 font-mono text-sm text-white focus:border-green-400 focus:outline-none"
                                />
                                <span className="font-mono text-xs text-gray-400">TiB</span>
                            </div>
                        </div>

                        <div>
                            <span className="block font-mono text-xs uppercase tracking-wider text-gray-400">
                                Even k-Size (`chia plots create2`, PR #21430)
                            </span>
                            <div className="mt-2 grid grid-cols-6 gap-2" role="group" aria-label="PoS 2.0 even k-size selector">
                                {POS2_ALLOWED_K_SIZES.map((k) => {
                                    const active = k === kSize;
                                    return (
                                        <button
                                            key={k}
                                            type="button"
                                            onClick={() => setKSize(k)}
                                            aria-pressed={active}
                                            className={`rounded-sm border py-2 font-mono text-xs font-bold transition ${
                                                active
                                                    ? 'border-green-400 bg-green-500/20 text-green-300'
                                                    : 'border-white/15 bg-black/50 text-gray-400 hover:border-white/40'
                                            }`}
                                        >
                                            k{k}
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="mt-1.5 font-mono text-[11px] text-gray-500">
                                k18–k24: fast CI/devnet verification · k26–k28: mainnet/testnet11 production plots
                            </p>
                        </div>

                        <div>
                            <div className="flex justify-between font-mono text-xs">
                                <label htmlFor="pos2-strength" className="uppercase tracking-wider text-gray-400">
                                    Plot Strength (`-s`, range 2..32)
                                </label>
                                <span className="font-bold text-green-400">s = {strength}</span>
                            </div>
                            <input
                                id="pos2-strength"
                                type="range"
                                min="2"
                                max="32"
                                step="1"
                                value={strength}
                                onChange={(e) => setStrength(Number(e.target.value))}
                                className="mt-2 w-full accent-green-500"
                            />
                            <div className="flex justify-between font-mono text-[10px] text-gray-500">
                                <span>s=2 (Testnet Min)</span>
                                <span>s=16 (Recommended)</span>
                                <span>s=32 (Max Fortress)</span>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="pos2-contract" className="block font-mono text-xs uppercase tracking-wider text-gray-400">
                                Plot NFT Singleton Contract (`-c`)
                            </label>
                            <input
                                id="pos2-contract"
                                type="text"
                                value={contractAddr}
                                onChange={(e) => setContractAddr(e.target.value)}
                                className="mt-1.5 w-full rounded-sm border border-white/20 bg-black px-3 py-2 font-mono text-xs text-gray-200 focus:border-green-400 focus:outline-none"
                            />
                        </div>
                    </div>

                    {/* Simulation Telemetry */}
                    <div className="space-y-4 lg:col-span-7">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Effective Space</div>
                                <div className="mt-1 font-mono text-xl font-black text-green-400">
                                    {sim.effective_tib.toLocaleString()} TiB
                                </div>
                                <div className="font-mono text-[11px] text-gray-400">
                                    {sim.effective_multiplier}x consensus weight
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Hellman Resistance</div>
                                <div className="mt-1 font-mono text-xl font-black text-cyan-400">
                                    {sim.compression_resistance_pct}%
                                </div>
                                <div className="font-mono text-[11px] text-gray-400">
                                    Anti-GPU bit-drop score
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Plot Count</div>
                                <div className="mt-1 font-mono text-xl font-black text-white">
                                    {sim.total_plots.toLocaleString()}
                                </div>
                                <div className="font-mono text-[11px] text-gray-400">
                                    {sim.plot_size_gib >= 1 ? `${sim.plot_size_gib} GiB` : `${sim.plot_size_mib} MiB`} / plot
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Net XCH / Month</div>
                                <div className="mt-1 font-mono text-xl font-black text-green-300">
                                    {sim.net_xch_per_month} XCH
                                </div>
                                <div className="font-mono text-[11px] text-gray-400">
                                    After 1.0% Vast.Farm fee
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Est. Monthly Yield</div>
                                <div className="mt-1 font-mono text-xl font-black text-amber-300">
                                    ${sim.net_usd_per_month.toLocaleString()}
                                </div>
                                <div className="font-mono text-[11px] text-gray-400">
                                    @ ${xchPrice}/XCH
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Partials / Day</div>
                                <div className="mt-1 font-mono text-xl font-black text-purple-300">
                                    {sim.estimated_partials_per_day.toLocaleString()}
                                </div>
                                <div className="font-mono text-[11px] text-gray-400">
                                    Solo ETW: {sim.estimated_etw_days}d
                                </div>
                            </div>
                        </div>

                        {/* CLI Generator Box */}
                        <div className="rounded-sm border border-green-500/30 bg-black/90 p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-green-400">
                                    <Terminal className="w-3.5 h-3.5" />
                                    Chia 3.0 `plots create2` Command
                                </span>
                                <CopyButton
                                    targetId="pos2-cli-cmd"
                                    text={sim.create2_cli_command}
                                    label="Copy create2 CLI"
                                    ariaLabel="Copy chia plots create2 command"
                                />
                            </div>
                            <pre
                                id="pos2-cli-cmd"
                                className="overflow-x-auto rounded bg-white/[0.03] p-3 font-mono text-xs text-green-200"
                            >
                                {sim.create2_cli_command}
                            </pre>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                                <span className="font-mono text-[11px] text-gray-400">
                                    Join Vast.Farm Pooling v2 (`CHIP-0059` + `PR #21479` compatible):
                                </span>
                                <CopyButton
                                    targetId="pos2-join-cmd"
                                    text={poolJoinCmd}
                                    label="Copy Pool v2 Join"
                                    ariaLabel="Copy Chia Pooling v2 join command"
                                />
                            </div>
                            <pre
                                id="pos2-join-cmd"
                                className="overflow-x-auto rounded bg-white/[0.03] p-2.5 font-mono text-xs text-cyan-200"
                            >
                                {poolJoinCmd}
                            </pre>
                        </div>
                    </div>
                </div>
            </div>

            {/* Strength Curve Comparison */}
            <div className={`border ${currentTheme.borderMuted} bg-black/50 p-6 rounded-sm`}>
                <h3 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-gray-300 mb-4">
                    <Sliders className="w-4 h-4 text-green-400" />
                    Plot Strength Spectrum (`s=2` → `s=32`) for {rawTib} TiB @ k{kSize}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    {strengthComparison.map((row) => {
                        const selected = row.plot_strength === strength;
                        return (
                            <button
                                key={row.plot_strength}
                                type="button"
                                onClick={() => setStrength(row.plot_strength)}
                                className={`text-left rounded-sm border p-3.5 font-mono transition ${
                                    selected
                                        ? 'border-green-400 bg-green-500/15'
                                        : 'border-white/10 bg-black/40 hover:border-white/30'
                                }`}
                            >
                                <div className="flex items-center justify-between text-xs font-bold">
                                    <span className="text-white">Strength {row.plot_strength}</span>
                                    <span className="text-green-400">{row.effective_multiplier}x</span>
                                </div>
                                <div className="mt-2 text-sm font-black text-white">
                                    {row.effective_tib} TiB
                                </div>
                                <div className="mt-1 text-[11px] text-cyan-300">
                                    {row.compression_resistance_pct}% Hardened
                                </div>
                                <div className="mt-1 text-[11px] text-gray-400">
                                    {row.net_xch_per_month} XCH/mo
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
