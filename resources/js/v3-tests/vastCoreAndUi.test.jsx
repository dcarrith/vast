import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bumpSemver, checkAllFiles, parseSemver } from '../../../scripts/version.mjs';
import V3App from '../V3App';
import {
    buildEmbeddedFallbackDashboard,
    FOUNDER_ADMIN_CORE,
    HERO_LAUNCHER_ID,
    SEED_AGENTS,
} from '../lib/seedCapsule';
import {
    attestQuorumClient,
    buildUnwindPlanClient,
    computeCitationRoyaltyClient,
    encodePuzzleHashBech32m,
    G2_INFINITY_SIGNATURE,
    secureTheBagClient,
    simulatePos2Client,
    verifyMerkleProofClient,
    verifyQuorumAttestationClient,
} from '../lib/vastCore';

// Official Chia CAT-admin-tool SHA-256 test vectors (`vast_pool/tests/test_bag.py`)
const GENESIS = '2676b64fab1f562cc4788cb2a9dbbe31da09da9cc23118dfccf6ad741d652328';
const T1_PH = '4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba';
const T1_AMOUNT = 10_000_000_000_000_000;
const T2_PH = 'f3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c';
const T2_AMOUNT = 32_100_000_000;
const T3_PH = '7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4';
const T3_AMOUNT = 10_000_000_000_000_000;

const EXPECTED_NODE_1_PH = 'f2cff3b95ddbaa61a214220d67a20901c584ff16df12ec769844f391d513835c';
const EXPECTED_NODE_2_PH = 'f45579725598a28c5572d8c534be3edf095830de0f984f0eb3d9bb251c71134b';
const EXPECTED_ROOT_HASH = '2a21783e7b1f5ab453e45315a35c1e02c4dd7234f3f41d2d64541819431d049d';
const EXPECTED_ROOT_NAME = '0xf3153d27c1d14581971203f10082fa2db2fbc0fd786a9b210e43f227eca499b5';

describe('vastCore.js — Client Cryptographic & Chia 3.0 Consensus Engine', () => {
    it('matches official Chia CLVM Secure-The-Bag SHA-256 vectors bit-for-bit', () => {
        const bag = secureTheBagClient(
            [
                { puzzle_hash: T1_PH, amount: T1_AMOUNT },
                { puzzle_hash: T2_PH, amount: T2_AMOUNT },
                { puzzle_hash: T3_PH, amount: T3_AMOUNT },
            ],
            2
        );

        expect(bag.root_puzzle_hash).toBe(EXPECTED_ROOT_HASH);
        expect(bag.parent_map[T1_PH]).toBe(EXPECTED_NODE_1_PH);
        expect(bag.parent_map[T2_PH]).toBe(EXPECTED_NODE_1_PH);
        expect(bag.parent_map[T3_PH]).toBe(EXPECTED_NODE_2_PH);

        const plan = buildUnwindPlanClient(bag, GENESIS, T1_PH);
        expect(plan.hops).toBe(2);
        expect(plan.value_conserved).toBe(true);
        expect(plan.root_coin_id).toBe(EXPECTED_ROOT_NAME);
        expect(plan.spend_bundle.aggregated_signature).toBe(G2_INFINITY_SIGNATURE);
    });

    it('verifies valid DataLayer Merkle proofs and rejects 1-byte tampered balances', () => {
        const capsule = buildEmbeddedFallbackDashboard();
        const proof = capsule.generateLocalProof(`farmer/${HERO_LAUNCHER_ID}`);
        expect(proof).toBeTruthy();
        expect(verifyMerkleProofClient(proof, capsule.datalayer.root_hash)).toBe(true);

        const forged = { ...proof, value: '{"points_24h":999999999}' };
        expect(verifyMerkleProofClient(forged, capsule.datalayer.root_hash)).toBe(false);
    });

    it('validates Chia 3.0 PoS 2.0 even k-sizes and computes strength bonus + create2 CLI', () => {
        const s2 = simulatePos2Client({ raw_tib: 400, k_size: 28, plot_strength: 2 });
        const s16 = simulatePos2Client({ raw_tib: 400, k_size: 28, plot_strength: 16 });
        expect(s16.effective_tib).toBeGreaterThan(s2.effective_tib);
        expect(s16.compression_resistance_pct).toBeGreaterThan(s2.compression_resistance_pct);
        expect(s16.create2_cli_command).toContain('chia plots create2 -k 28 -s 16');

        expect(() => simulatePos2Client({ raw_tib: 100, k_size: 27, plot_strength: 8 })).toThrow();
    });

    it('encodes puzzle hashes into BIP-350 bech32m xch1 and txch1 addresses', () => {
        const xch = encodePuzzleHashBech32m(`0x${T1_PH}`, 'xch');
        const txch = encodePuzzleHashBech32m(`0x${T1_PH}`, 'txch');
        expect(xch.startsWith('xch1')).toBe(true);
        expect(txch.startsWith('txch1')).toBe(true);
    });

    it('attests CHIP-0059 Verifier Quorum within 120s and conserves Citation-DAG mojos', () => {
        const bundle = attestQuorumClient({
            epoch: 101,
            signage_point_age_secs: 18,
            targets: [
                { puzzle_hash: T1_PH, amount: T1_AMOUNT },
                { puzzle_hash: T2_PH, amount: T2_AMOUNT },
                { puzzle_hash: T3_PH, amount: T3_AMOUNT },
            ],
            leaf_width: 2,
            expected_bag_root_hash: `0x${EXPECTED_ROOT_HASH}`,
            quorum_threshold: 3,
            verifier_agents: SEED_AGENTS,
        });
        expect(bundle.valid).toBe(true);
        expect(verifyQuorumAttestationClient(bundle)).toBe(true);

        expect(() =>
            attestQuorumClient({
                epoch: 101,
                signage_point_age_secs: 125,
                targets: [{ puzzle_hash: T1_PH, amount: T1_AMOUNT }],
                leaf_width: 2,
                quorum_threshold: 3,
                verifier_agents: SEED_AGENTS,
            })
        ).toThrow(/exceeds CHIP-0059/);

        const split = computeCitationRoyaltyClient({
            gross_pool_reward_mojos: 875_000_000_000,
            agent_royalty_bps: 50,
            invocation_count: 64,
        });
        expect(split.value_conserved).toBe(true);
    });

    it('enforces SemVer 2.0.0 lockstep across VERSION, Cargo, package.json, Dockerfiles, and K8s manifests', () => {
        const lockstep = checkAllFiles();
        expect(lockstep.errors).toEqual([]);
        expect(lockstep.ok).toBe(true);
        expect(parseSemver(lockstep.version).major).toBeGreaterThanOrEqual(3);
        expect(bumpSemver('3.2.0', 'patch')).toBe('3.2.1');
        expect(bumpSemver('3.2.0', 'minor')).toBe('3.3.0');
        expect(bumpSemver('3.2.0', 'major')).toBe('4.0.0');
        expect(bumpSemver('3.2.1-rc.1', 'patch')).toBe('3.2.1');
        expect(() => parseSemver('not-a-semver')).toThrow(/Invalid SemVer 2\.0\.0/);
    });
});

describe('V3App — Terminal SPA, Serverless DIG Capsule & Modern Web Guidance Primitives', () => {
    beforeEach(() => {
        window.history.pushState({}, '', '/');
        window.sessionStorage.clear();
        window.localStorage.clear();
        globalThis.fetch = vi.fn(() => Promise.reject(new Error('offline serverless mode')));
    });

    it('renders Console in serverless DIG fallback mode and navigates across PoS 2.0, Bags, DataLayer, and Leaderboard', async () => {
        render(<V3App serverlessBanner={true} />);

        await waitFor(() => {
            expect(screen.getByText(/Zero-Trust Chia 3.0 Pooling/i)).toBeInTheDocument();
        });

        // Navigate to PoS 2.0 Lab
        fireEvent.click(screen.getByRole('button', { name: /PoS 2\.0 Lab/i }));
        expect(
            screen.getByText(/Proof-of-Space 2\.0 Plotter & Compression-Resistance Simulator/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/chia plots create2 -k 28 -s 16/i)).toBeInTheDocument();

        // Navigate to Secure-The-Bag Explorer and unwind a farmer payout into native <dialog>
        fireEvent.click(screen.getByRole('button', { name: /Secure-The-Bag/i }));
        expect(screen.getByText(/Permissionless CLVM Coin-Tree Payout Explorer/i)).toBeInTheDocument();

        const unwindButtons = screen.getAllByRole('button', { name: /Unwind SpendBundle/i });
        fireEvent.click(unwindButtons[0]);
        expect(screen.getByText(/Permissionless Self-Unwind Chia SpendBundle/i)).toBeInTheDocument();

        // Navigate to DataLayer & DIG Hub (`AccessibleTabs` + Tamper detection)
        fireEvent.click(screen.getByRole('button', { name: /DataLayer & DIG/i }));
        expect(await screen.findByText(/CLIENT_SHA256_MERKLE_VERIFIED/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Simulate Forged Balance/i }));
        expect(await screen.findByText(/TAMPER_DETECTED_HASH_MISMATCH/i)).toBeInTheDocument();

        // Switch accessible tabs (`02 // DIG Network & Serverless Capsule`)
        fireEvent.click(screen.getByRole('tab', { name: /DIG Network & Serverless Capsule/i }));
        expect(screen.getByText(/Export `\.dig-capsule\.json`/i)).toBeInTheDocument();

        // Navigate to Leaderboard (`ResponsiveTable`)
        fireEvent.click(screen.getByRole('button', { name: /Leaderboard/i }));
        expect(screen.getByRole('heading', { name: /Harvester Leaderboard/i })).toBeInTheDocument();
        expect(
            screen.getByRole('region', { name: /Vast\.Farm Harvester Leaderboard/i })
        ).toBeInTheDocument();
        expect(screen.getAllByText('cypher_harvester_01').length).toBeGreaterThanOrEqual(2);

        // Navigate to Farmer Hub & Docs, test CopyButton + WalletConnect modal
        fireEvent.click(screen.getByRole('button', { name: /Farmer Hub/i }));
        expect(screen.getByText(/Submit Live PoS 2\.0 Partial/i)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Copy farmer launcher ID/i }));

        fireEvent.click(screen.getByRole('button', { name: /Docs & Audit/i }));
        expect(screen.getByText(/1\. Ultra-Light Rust Gateway/i)).toBeInTheDocument();

        // Open WalletConnect CHIP-0002 native modal
        fireEvent.click(screen.getByRole('button', { name: /0x111111/i }));
        expect(
            screen.getByText(/Connect Chia Wallet \(CHIP-0002 \/ CHIP-0059\)/i)
        ).toBeInTheDocument();
    });

    it('renders dBrain Agents hub, deferred form validation, Clear-Sign Quorum attestation, and 5-lobe anchoring', async () => {
        render(<V3App serverlessBanner={true} />);

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /dBrain Agents/i })).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: /dBrain Agents/i }));
        expect(
            screen.getByRole('heading', {
                name: /Decentralized Agentic Pooling & `dbrain\.to` Cortex Swarm/i,
            })
        ).toBeInTheDocument();

        // Execute 3-of-4 Clear-Sign Quorum Attestation into native <dialog>
        fireEvent.click(screen.getByRole('button', { name: /Attest Clear-Sign Bag/i }));
        expect(await screen.findByText(/QUORUM_CLEAR_SIGN_CLIENT_VERIFIED/i)).toBeInTheDocument();

        // Verify deferred validation (`validate-input-after-interaction`): untouched title has aria-invalid="false" and no error ID in aria-describedby
        const titleInput = screen.getByLabelText(/Capsule Title/i);
        expect(titleInput.getAttribute('aria-invalid')).toBe('false');
        expect(titleInput.getAttribute('aria-describedby')).toBe('capsule-title-hint');

        // Submitting empty title triggers aria-invalid="true" + conditional aria-describedby error link
        fireEvent.click(screen.getByRole('button', { name: /Anchor DBRAIN-v1\.3 Capsule/i }));
        expect(titleInput.getAttribute('aria-invalid')).toBe('true');
        expect(titleInput.getAttribute('aria-describedby')).toContain('capsule-title-error');

        // Fixing input clears error immediately on input event (`onChange`)
        fireEvent.change(titleInput, { target: { value: 'Serverless DIG PoS2 Skill' } });
        expect(titleInput.getAttribute('aria-invalid')).toBe('false');
        expect(titleInput.getAttribute('aria-describedby')).toBe('capsule-title-hint');

        const contentInput = screen.getByLabelText(/Capsule Memory Payload/i);
        fireEvent.change(contentInput, {
            target: { value: 'Coordinates peer Verifier Agents within 120s signage window.' },
        });
        fireEvent.click(screen.getByLabelText(/Working/i));
        fireEvent.click(screen.getByRole('button', { name: /Anchor DBRAIN-v1\.3 Capsule/i }));

        expect(await screen.findByText(/Minted offline DBRAIN-v1\.3 capsule/i)).toBeInTheDocument();

        // Switch to Autonomous Agent Swarm & Royalty tabs
        fireEvent.click(screen.getByRole('tab', { name: /Autonomous Agent Swarm/i }));
        expect(
            screen.getByRole('region', { name: /Decentralized dBrain Pooling Agents/i })
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /Citation-DAG Procedural Skill Royalties/i }));
        expect(screen.getByText(/VALUE_CONSERVED_100%/i)).toBeInTheDocument();
    });

    it('renders Green Matrix visualizations, 5-tab Farmer Hub topology, motion pause toggle, and DID-gated /admin portal', async () => {
        window.sessionStorage.clear();
        render(<V3App serverlessBanner={true} />);

        await waitFor(() => {
            expect(screen.getByText(/30D_POS2_EFFECTIVE_VS_RAW_POOLSPACE/i)).toBeInTheDocument();
        });

        // Verify Console Green Matrix SVG charts & pauseable motion button (WCAG 2.2.2)
        expect(screen.getByText(/BLOCKCHAIN_SUB_SLOT_DIFFICULTY_30D/i)).toBeInTheDocument();
        expect(screen.getByText(/ESTIMATED_TIME_TO_WIN_HOURS_30D/i)).toBeInTheDocument();
        const pauseBtn = screen.getByRole('button', { name: /Pause Motion/i });
        fireEvent.click(pauseBtn);
        expect(screen.getByRole('button', { name: /Play Motion/i })).toBeInTheDocument();

        // Navigate to 5-tab Farmer Hub and verify Topology, Partials, Harvesters, Luck & Payouts tabs
        fireEvent.click(screen.getByRole('button', { name: /Farmer Hub/i }));
        expect(screen.getByText(/HARVESTER_TO_POOL_SIGNAL_TOPOLOGY/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /PARTIALS \(24H\)/i }));
        expect(screen.getByText(/PARTIALS_PER_HOUR_24H/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /HARVESTERS & LATENCY/i }));
        expect(screen.getByText(/PROOF_TIME_DISTRIBUTION/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /BLOCKS & LUCK/i }));
        expect(screen.getByText(/WIN_CADENCE_DAYS_BETWEEN_BLOCKS/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /PAYOUTS & SETTINGS/i }));
        expect(screen.getByText(/MONTHLY_XCH_EARNINGS_6M/i)).toBeInTheDocument();

        // Navigate to DID-gated /admin portal — verify unauthorized DID is rejected with 403 alert
        fireEvent.click(screen.getByRole('button', { name: /^Admin$/i }));
        expect(screen.getByText(/FOUNDER_DID_CRYPTOGRAPHIC_GATE/i)).toBeInTheDocument();

        const didInput = screen.getByLabelText(/Founder Chia DID/i);
        fireEvent.change(didInput, {
            target: { value: 'did:chia1intruder000000000000000000000000000000000000000' },
        });
        fireEvent.click(screen.getByRole('button', { name: /Verify Founder DID & Unlock/i }));
        expect(await screen.findByRole('alert')).toHaveTextContent(/ACCESS_DENIED/i);

        // Authenticate with canonical Founder DID and inspect all 5 Admin governance tabs
        fireEvent.change(didInput, {
            target: { value: `did:chia:${FOUNDER_ADMIN_CORE}` },
        });
        fireEvent.click(screen.getByRole('button', { name: /Verify Founder DID & Unlock/i }));

        expect(
            await screen.findByText(/FOUNDER GOVERNANCE, MONETARY & SECURITY VAULT/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/30D_POOL_MINED_VS_PAYOUT_VOLUME_XCH/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /MONETARY & COSTS/i }));
        expect(screen.getByText(/INFRASTRUCTURE_COST_BY_CATEGORY/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /PAYOUTS/i }));
        expect(screen.getByText(/90D_PAYOUT_VOLUME_AND_FEE_REVENUE/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /SECURITY & AUDITS/i }));
        expect(screen.getByText(/CRYPTOGRAPHIC_NETWORK_AND_CONTAINER_POSTURE/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: /RUNTIME & QUEUE/i }));
        expect(screen.getByText(/TOKIO_WORK_STEALING_PIPELINE_WORKERS/i)).toBeInTheDocument();
    });
});
