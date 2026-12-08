import { useEffect, useState } from 'react';
import { CheckCircle2, PowerOff, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
    buildFarmerOnboardingBundleClient,
    FARMER_AUTONOMY_MODES,
} from '../lib/autonomicHeal';
import CopyButton from './modern/CopyButton';
import ModalDialog from './modern/ModalDialog';

const MOJOS_PER_XCH = 1_000_000_000_000;

function makeDefaultPolicy(launcherId, posVerified) {
    return {
        launcher_id: launcherId,
        mode: 'AUTONOMIC_DISABLED',
        lease_epoch: 1,
        auto_unwind_threshold_mojos: 250_000_000_000,
        pos_partial_verified: Boolean(posVerified),
        circuit_breaker_tripped: false,
    };
}

/**
 * 1-Click MCP 2.0 (`SEP-2640`) Farmer Onboarding & Hard Opt-Out Kill-Switch Modal (`/farmer`).
 * Defaults every PlotNFT to `AUTONOMIC_DISABLED` (`100%` manual classic Chia pooling).
 */
export default function AutonomicOnboardingModal({
    open,
    onClose,
    farmer,
    apiBase = '',
    activeNetwork = 'testnet11',
    onPolicyUpdated,
}) {
    const launcherId = farmer?.launcher_id || '';
    const hasPosPoints = Number(farmer?.points_24h || 0) > 0;

    const [policy, setPolicy] = useState(() => makeDefaultPolicy(launcherId, hasPosPoints));
    const [selectedMode, setSelectedMode] = useState('AUTONOMIC_DISABLED');
    const [unwindXchInput, setUnwindXchInput] = useState('0.25');
    const [bundle, setBundle] = useState(null);
    const [statusMessage, setStatusMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!open || !launcherId) return undefined;
        let cancelled = false;
        setErrorMessage('');

        (async () => {
            try {
                const res = await fetch(
                    `${apiBase}/api/agents/autonomy-policy?launcher_id=${encodeURIComponent(launcherId)}`
                );
                if (!res.ok) return;
                const data = await res.json();
                if (cancelled || !data?.policy) return;
                setPolicy(data.policy);
                setSelectedMode(data.policy.mode || 'AUTONOMIC_DISABLED');
                const threshXch = Number(data.policy.auto_unwind_threshold_mojos || 250_000_000_000) / MOJOS_PER_XCH;
                setUnwindXchInput(String(threshXch));
                if (data.policy.mode === 'AUTONOMIC_DISABLED') {
                    setBundle(null);
                }
                onPolicyUpdated?.(data.policy);
            } catch {
                // Air-gapped /dApp/ capsule mode keeps local default-disabled policy
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [apiBase, launcherId, onPolicyUpdated, open]);

    const applyOfflinePolicyFallback = (nextMode, nextThresholdMojos, isKillSwitch = false) => {
        const nextEpoch =
            isKillSwitch || nextMode === 'AUTONOMIC_DISABLED' || nextMode !== policy.mode
                ? Number(policy.lease_epoch || 1) + 1
                : Number(policy.lease_epoch || 1);
        const nextPol = {
            launcher_id: launcherId,
            mode: nextMode,
            lease_epoch: nextEpoch,
            auto_unwind_threshold_mojos: nextThresholdMojos,
            pos_partial_verified: hasPosPoints,
            circuit_breaker_tripped: false,
        };
        setPolicy(nextPol);
        setSelectedMode(nextMode);
        onPolicyUpdated?.(nextPol);

        if (nextMode === 'AUTONOMIC_DISABLED') {
            setBundle(null);
            setStatusMessage(
                `Autonomic functionality disabled (Lease Epoch #${nextEpoch}). All issued agent leases are revoked.`
            );
            return;
        }

        const localRes = buildFarmerOnboardingBundleClient({
            launcher_id: launcherId,
            mode: nextMode,
            lease_epoch: nextEpoch,
            pos_partial_verified: hasPosPoints,
            auto_unwind_threshold_mojos: nextThresholdMojos,
            network: activeNetwork,
            gateway_origin:
                typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
                    ? window.location.origin
                    : 'https://vast.farm',
            lease_token: `vast_lease_v1.${launcherId.replace(/^0x/i, '')}.${nextMode}.${nextEpoch}.${hasPosPoints ? 1 : 0}.offline`,
        });
        if (localRes.ok) {
            setBundle(localRes);
            setStatusMessage(
                `Enabled ${nextMode} at Lease Epoch #${nextEpoch}. Copy your MCP 2.0 configuration below.`
            );
        }
    };

    const handleEngageKillSwitch = async () => {
        if (!launcherId) return;
        setIsSaving(true);
        setErrorMessage('');
        setStatusMessage('');
        try {
            const res = await fetch(`${apiBase}/api/agents/autonomy-kill-switch`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ launcher_id: launcherId }),
            });
            if (res.ok) {
                const data = await res.json();
                setPolicy(data.policy);
                setSelectedMode('AUTONOMIC_DISABLED');
                setBundle(null);
                onPolicyUpdated?.(data.policy);
                setStatusMessage(
                    `Kill Switch engaged (Lease Epoch #${data.policy.lease_epoch}). All remote MCP and sidecar leases are permanently revoked.`
                );
                setIsSaving(false);
                return;
            }
        } catch {
            // Fallback for serverless /dApp/ capsule
        }
        applyOfflinePolicyFallback('AUTONOMIC_DISABLED', policy.auto_unwind_threshold_mojos, true);
        setIsSaving(false);
    };

    const handleSubmitPolicy = async (e) => {
        e.preventDefault();
        if (!launcherId) return;

        const parsedXch = Number(unwindXchInput);
        if (!Number.isFinite(parsedXch) || parsedXch < 0 || parsedXch > 1000) {
            setErrorMessage('Enter an auto-unwind XCH threshold between 0 and 1000 XCH (0 disables auto-unwind).');
            return;
        }
        const thresholdMojos = Math.round(parsedXch * MOJOS_PER_XCH);

        if (selectedMode === 'AUTONOMIC_DISABLED') {
            await handleEngageKillSwitch();
            return;
        }

        setIsSaving(true);
        setErrorMessage('');
        setStatusMessage('');

        try {
            const chRes = await fetch(
                `${apiBase}/api/agents/autonomy-challenge?launcher_id=${encodeURIComponent(launcherId)}`
            );
            if (chRes.ok) {
                const chData = await chRes.json();
                const saveRes = await fetch(`${apiBase}/api/agents/autonomy-policy`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        launcher_id: launcherId,
                        mode: selectedMode,
                        challenge_nonce: chData.nonce_hex,
                        auto_unwind_threshold_mojos: thresholdMojos,
                        reset_circuit_breaker: true,
                    }),
                });
                const saveData = await saveRes.json();
                if (!saveRes.ok) {
                    setErrorMessage(saveData?.error || 'Could not update autonomy policy.');
                    setIsSaving(false);
                    return;
                }
                setPolicy(saveData.policy);
                setBundle(saveData.onboarding_bundle || null);
                onPolicyUpdated?.(saveData.policy);
                setStatusMessage(
                    `Saved ${saveData.policy.mode} (Lease Epoch #${saveData.policy.lease_epoch}). Copy your scoped MCP 2.0 bundle below.`
                );
                setIsSaving(false);
                return;
            }
        } catch {
            // Serverless /dApp/ capsule fallback
        }

        applyOfflinePolicyFallback(selectedMode, thresholdMojos, false);
        setIsSaving(false);
    };

    const isCurrentlyEnabled = policy.mode !== 'AUTONOMIC_DISABLED';

    return (
        <ModalDialog
            open={open}
            onClose={onClose}
            title="Autonomic MCP 2.0 Setup & Emergency Kill Switch"
        >
            <div className="space-y-4 font-mono text-xs">
                <div
                    className={`rounded border p-3.5 space-y-2.5 ${
                        isCurrentlyEnabled
                            ? 'border-cyan-500/45 bg-cyan-950/25'
                            : 'border-green-500/40 bg-green-950/25'
                    }`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-white">
                            {isCurrentlyEnabled ? (
                                <ShieldCheck className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                            ) : (
                                <PowerOff className="w-4 h-4 text-green-300" aria-hidden="true" />
                            )}
                            <span>
                                Active Policy: {policy.mode} (Lease Epoch #{policy.lease_epoch})
                            </span>
                        </div>
                        <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                policy.pos_partial_verified
                                    ? 'bg-green-500/20 text-green-200'
                                    : 'bg-amber-500/20 text-amber-200'
                            }`}
                        >
                            {policy.pos_partial_verified
                                ? 'PoS Partial Verified'
                                : 'Advisory Only Until First PoS Partial'}
                        </span>
                    </div>

                    <p className="text-gray-200">
                        {isCurrentlyEnabled
                            ? 'Scoped MCP 2.0 lease is active. You can disable all autonomic functionality and revoke every issued agent lease in O(1) at any time.'
                            : '100% Manual Pool Mode (default). Zero agent leases, zero Morphic Pulse listeners, and zero autonomous writes run on your farm unless you explicitly opt in below.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={handleEngageKillSwitch}
                            className="inline-flex items-center gap-1.5 rounded-xs border border-red-400/70 bg-red-500/20 px-3 py-1.5 font-bold text-red-200 hover:bg-red-500/30 disabled:opacity-60"
                        >
                            <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Disable All Autonomic Functionality &amp; Revoke Leases</span>
                        </button>
                        <CopyButton
                            text="node vast-medic.mjs --disable"
                            label="Copy Local Kill Command"
                            ariaLabel="Copy local vast-medic disable command"
                        />
                    </div>
                </div>

                {statusMessage && (
                    <div
                        role="status"
                        className="flex items-start gap-2 rounded border border-green-500/45 bg-green-500/15 p-3 text-green-200"
                    >
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{statusMessage}</span>
                    </div>
                )}

                {errorMessage && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded border border-red-500/50 bg-red-950/40 p-3 text-red-200"
                    >
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{errorMessage}</span>
                    </div>
                )}

                <form
                    action="/api/agents/autonomy-policy"
                    method="POST"
                    onSubmit={handleSubmitPolicy}
                    className="space-y-4"
                >
                    <fieldset className="space-y-2.5 rounded border border-white/15 bg-black/60 p-3.5">
                        <legend className="px-1.5 text-xs font-bold text-green-300">
                            Select PlotNFT Autonomy Mode
                        </legend>

                        {FARMER_AUTONOMY_MODES.map((m) => {
                            const radioId = `autonomy-mode-${m.id.toLowerCase()}`;
                            return (
                                <div
                                    key={m.id}
                                    className="rounded border border-white/10 bg-white/[0.03] p-2.5 space-y-1"
                                >
                                    <div className="flex items-center gap-2">
                                        <input
                                            id={radioId}
                                            type="radio"
                                            name="autonomy_mode"
                                            value={m.id}
                                            checked={selectedMode === m.id}
                                            onChange={() => setSelectedMode(m.id)}
                                            className="h-4 w-4"
                                        />
                                        <label
                                            htmlFor={radioId}
                                            className="font-bold text-white cursor-pointer"
                                        >
                                            {m.label}
                                        </label>
                                    </div>
                                    <p className="pl-6 text-[11px] text-gray-300">{m.summary}</p>
                                </div>
                            );
                        })}
                    </fieldset>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        <div>
                            <label
                                htmlFor="autonomic-unwind-xch"
                                className="block text-[11px] font-bold text-gray-200 mb-1"
                            >
                                Keyless Zero-Fee Bag Auto-Unwind Threshold (XCH)
                            </label>
                            <input
                                id="autonomic-unwind-xch"
                                name="auto_unwind_threshold_xch"
                                type="number"
                                min="0"
                                max="1000"
                                step="0.05"
                                value={unwindXchInput}
                                onChange={(e) => setUnwindXchInput(e.target.value)}
                                className="w-full rounded-xs border border-green-500/40 bg-black px-3 py-1.5 text-white"
                            />
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="rounded-xs bg-green-500 px-4 py-2 font-bold text-black hover:bg-green-400 disabled:opacity-60"
                            >
                                {isSaving ? 'Saving Policy…' : 'Save Autonomy Policy'}
                            </button>
                        </div>
                    </div>
                </form>

                {isCurrentlyEnabled && bundle && (
                    <div className="space-y-3 border-t border-green-500/25 pt-3">
                        <div className="text-xs font-bold text-cyan-200">
                            One-Click MCP 2.0 &amp; Zero-Dependency Sidecar Bundle
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] text-gray-200">
                                    1. Local Node 22 Sidecar Dry-Run Command
                                </span>
                                <CopyButton
                                    text={bundle.bootstrap_cli_command}
                                    label="Copy Setup Command"
                                    ariaLabel="Copy vast-medic CLI setup command"
                                />
                            </div>
                            <pre className="overflow-x-auto rounded border border-white/15 bg-black p-2 text-[11px] text-green-300">
                                {bundle.bootstrap_cli_command}
                            </pre>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <CopyButton
                                text={JSON.stringify(bundle.mcp_config_json, null, 2)}
                                label="Copy MCP Config JSON"
                                ariaLabel="Copy vast-farmer-mcp.json configuration"
                            />
                            <CopyButton
                                text={bundle.dthalamus_toml}
                                label="Copy Ring-0 dthalamus.toml"
                                ariaLabel="Copy Ring-0 dthalamus contract TOML"
                            />
                        </div>
                    </div>
                )}
            </div>
        </ModalDialog>
    );
}
