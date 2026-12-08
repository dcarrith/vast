import { useId } from 'react';
import { VAST_UI_TOKENS } from '../lib/designTokens';

/**
 * Accessible Dual-Loop Agentic Pooling & 4-Organ Sovereign Stack Architecture Diagram.
 * Uses semantic CSS custom properties (`VAST_UI_TOKENS`) with zero hardcoded `#hex` literals.
 */
export default function DualLoopAgentArchitectureSvg({ agentCount = 4, storeCount = 4 }) {
    const titleId = useId();
    const descId = useId();

    return (
        <svg
            viewBox="0 0 860 228"
            role="img"
            aria-labelledby={`${titleId} ${descId}`}
            style={{ backgroundColor: VAST_UI_TOKENS.bgVoid }}
            className="w-full h-auto rounded border border-green-500/25 p-2 select-none"
        >
            <title id={titleId}>
                Vast.Farm dual-loop agent architecture connecting Farmer Copilot MCP diagnostics, dolfactory v1.14 and dthalamus v1.26 guardrails, and autonomous dbrain.to v3.38.1 quorum settlement
            </title>
            <desc id={descId}>
                Loop A routes harvester telemetry through Ring -1 dolfactory CN-I screening, Ring 0 dthalamus GUARD presets and sealed egress, Vast.Farm /api/mcp, and Ring 1 dbrain.to Two-Tier SEP-2640 skills and 16-repo OSS Commons. Loop B routes sub-120-second partial witnesses through a 3-of-4 CHIP-0043 MIPS quorum into signature-free Chia L1 Secure-The-Bag payouts and Ring 3 liquidi.sh royalties.
            </desc>

            {/* Lane Headers */}
            <text x="18" y="22" fill={VAST_UI_TOKENS.accentBright} fontSize="9.5" fontWeight="bold">
                LOOP A // SOVEREIGN STACK COPILOT (dolfactory v1.14 → dthalamus v1.26 → dbrain v3.38.1 Two-Tier SEP-2640)
            </text>
            <text x="18" y="128" fill={VAST_UI_TOKENS.amberBright} fontSize="9.5" fontWeight="bold">
                LOOP B // AUTONOMOUS POOL QUORUM &amp; liquidi.sh SETTLEMENT (NO CENTRAL POOL ADMIN)
            </text>

            {/* Loop A Nodes */}
            <rect
                x="18"
                y="34"
                width="182"
                height="62"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeGreen}
                stroke={VAST_UI_TOKENS.accent}
                strokeWidth="1.3"
            />
            <text x="109" y="56" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                1. Farmer Rig &amp; Harvesters
            </text>
            <text x="109" y="72" textAnchor="middle" fill={VAST_UI_TOKENS.accentSoft} fontSize="9">
                PoS 2.0 proofs · disk I/O
            </text>
            <text x="109" y="86" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                BLS12-381 PlotNFT partials
            </text>

            <rect
                x="236"
                y="34"
                width="184"
                height="62"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeCyan}
                stroke={VAST_UI_TOKENS.cyan}
                strokeWidth="1.3"
            />
            <text x="328" y="56" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                2. dolfactory + dthalamus
            </text>
            <text x="328" y="72" textAnchor="middle" fill={VAST_UI_TOKENS.cyanSoft} fontSize="9">
                OR-001..013 · GUARD Presets
            </text>
            <text x="328" y="86" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                SEALED_BY_DEFAULT /api/mcp
            </text>

            <rect
                x="456"
                y="34"
                width="192"
                height="62"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeBlue}
                stroke={VAST_UI_TOKENS.sky}
                strokeWidth="1.4"
            />
            <text x="552" y="56" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                3. dbrain.to SEP-2640 + OSS
            </text>
            <text x="552" y="72" textAnchor="middle" fill={VAST_UI_TOKENS.skySoft} fontSize="9">
                {storeCount} Brains + 16 OSS Repos
            </text>
            <text x="552" y="86" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                Cortical grep/read + 4 KiB Ratchet
            </text>

            <rect
                x="684"
                y="34"
                width="158"
                height="62"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeGreen}
                stroke={VAST_UI_TOKENS.accent}
                strokeWidth="1.3"
            />
            <text x="763" y="56" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                4. AI Rig + liquidi.sh
            </text>
            <text x="763" y="72" textAnchor="middle" fill={VAST_UI_TOKENS.accentSoft} fontSize="9">
                $DIG CAT2 (10^3 mojos)
            </text>
            <text x="763" y="86" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                OPEN_BY_CITATION &amp; &gt;= REFERENCED
            </text>

            {/* Loop A Connectors */}
            <line x1="200" y1="65" x2="234" y2="65" stroke={VAST_UI_TOKENS.accent} strokeWidth="1.6" />
            <polygon points="236,65 229,61 229,69" fill={VAST_UI_TOKENS.accent} />

            <line x1="420" y1="65" x2="454" y2="65" stroke={VAST_UI_TOKENS.cyan} strokeWidth="1.6" />
            <polygon points="456,65 449,61 449,69" fill={VAST_UI_TOKENS.cyan} />

            <line x1="648" y1="65" x2="682" y2="65" stroke={VAST_UI_TOKENS.accent} strokeWidth="1.6" />
            <polygon points="684,65 677,61 677,69" fill={VAST_UI_TOKENS.accent} />

            {/* Vertical Cortex Bridge */}
            <line
                x1="552"
                y1="96"
                x2="552"
                y2="140"
                stroke={VAST_UI_TOKENS.sky}
                strokeWidth="1.4"
                strokeDasharray="4 3"
            />

            {/* Divider */}
            <line x1="18" y1="109" x2="842" y2="109" stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />

            {/* Loop B Nodes */}
            <rect
                x="18"
                y="140"
                width="242"
                height="66"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeAmber}
                stroke={VAST_UI_TOKENS.amber}
                strokeWidth="1.3"
            />
            <text x="139" y="162" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                1. Signage Timeliness Witness
            </text>
            <text x="139" y="178" textAnchor="middle" fill={VAST_UI_TOKENS.amberSoft} fontSize="9">
                Verifies partials arrive &lt;= 120s
            </text>
            <text x="139" y="193" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                Blocks offline proof grinding (CHIP-0059)
            </text>

            <rect
                x="298"
                y="140"
                width="276"
                height="66"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeSlate}
                stroke={VAST_UI_TOKENS.sky}
                strokeWidth="1.3"
            />
            <text x="436" y="162" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                2. 3-of-{agentCount} Verifier Quorum Vault
            </text>
            <text x="436" y="178" textAnchor="middle" fill={VAST_UI_TOKENS.skySoft} fontSize="9">
                CHIP-0043 MIPS + CHIP-0028 Clear-Sign
            </text>
            <text x="436" y="193" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                SHRINCS + ML-DSA-65 + WOTS+ Hybrid PQC
            </text>

            <rect
                x="612"
                y="140"
                width="230"
                height="66"
                rx="3"
                fill={VAST_UI_TOKENS.surfaceNodeGreen}
                stroke={VAST_UI_TOKENS.accent}
                strokeWidth="1.4"
            />
            <text x="727" y="162" textAnchor="middle" fill={VAST_UI_TOKENS.textPrimary} fontSize="10.5" fontWeight="bold">
                3. Chia L1 Secure-The-Bag
            </text>
            <text x="727" y="178" textAnchor="middle" fill={VAST_UI_TOKENS.accentSoft} fontSize="9">
                Deterministic CLVM coin-tree root
            </text>
            <text x="727" y="193" textAnchor="middle" fill={VAST_UI_TOKENS.textMuted} fontSize="8.5">
                100% signature-free farmer unwind
            </text>

            {/* Loop B Connectors */}
            <line x1="260" y1="173" x2="296" y2="173" stroke={VAST_UI_TOKENS.amber} strokeWidth="1.6" />
            <polygon points="298,173 291,169 291,177" fill={VAST_UI_TOKENS.amber} />

            <line x1="574" y1="173" x2="610" y2="173" stroke={VAST_UI_TOKENS.accent} strokeWidth="1.6" />
            <polygon points="612,173 605,169 605,177" fill={VAST_UI_TOKENS.accent} />
        </svg>
    );
}
