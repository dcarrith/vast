/**
 * `vastCore.js` — Isomorphic Cryptographic, CLVM Secure-The-Bag, DataLayer Merkle,
 * Bech32m, WalletConnect (CHIP-0002), and Chia 3.0 PoS 2.0 Client Engine.
 *
 * Runs identically in:
 * - Browser SPA (`https://vast.farm`) with optional `/wasm/vast_core.wasm` acceleration
 * - Standalone Serverless DIG Network Capsule (`dig://`, IPFS, `file://`, `/dApp/`)
 * - Vitest / Node.js automated test suites
 */

// ---------------------------------------------------------------------------
// 1. Pure Deterministic SHA-256 (FIPS 180-4) — zero async overhead, works on `file://` & `dig://`
// ---------------------------------------------------------------------------

const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Bytes(messageBytes) {
    const msg = messageBytes instanceof Uint8Array ? messageBytes : new Uint8Array(messageBytes);
    const bitLenHi = Math.floor((msg.length * 8) / 0x100000000);
    const bitLenLo = (msg.length * 8) >>> 0;

    const padLen = ((msg.length + 9 + 63) & ~63);
    const padded = new Uint8Array(padLen);
    padded.set(msg);
    padded[msg.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padLen - 8, bitLenHi, false);
    view.setUint32(padLen - 4, bitLenLo, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < padLen; offset += 64) {
        for (let i = 0; i < 16; i++) {
            w[i] = view.getUint32(offset + i * 4, false);
        }
        for (let i = 16; i < 64; i++) {
            const s0 = (((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3)) >>> 0;
            const s1 = (((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10)) >>> 0;
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }

        let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for (let i = 0; i < 64; i++) {
            const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
            const ch = ((e & f) ^ ((~e) & g)) >>> 0;
            const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
            const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
            const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
            const temp2 = (S0 + maj) >>> 0;

            h = g; g = f; f = e; e = (d + temp1) >>> 0;
            d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }

        h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
    return out;
}

const utf8Encoder = new TextEncoder();

export function bytesToHex(bytes) {
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

export function hexToBytes(hexStr) {
    const clean = String(hexStr || '').trim().replace(/^0x/i, '');
    if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
        throw new Error(`Invalid hex string: ${hexStr}`);
    }
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}

function concatBytes(...arrays) {
    const total = arrays.reduce((sum, a) => sum + a.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const arr of arrays) {
        out.set(arr, offset);
        offset += arr.length;
    }
    return out;
}

// ---------------------------------------------------------------------------
// 2. Optional WebAssembly (`vast_core.wasm`) Loader
// ---------------------------------------------------------------------------

let wasmInstance = null;

export async function loadVastWasm(wasmUrl = '/wasm/vast_core.wasm') {
    if (wasmInstance) return wasmInstance;
    if (typeof WebAssembly === 'undefined' || typeof fetch === 'undefined') return null;
    try {
        const res = await fetch(wasmUrl);
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(buf, {});
        wasmInstance = instance.exports;
        return wasmInstance;
    } catch {
        return null;
    }
}

export function isWasmLoaded() {
    return Boolean(wasmInstance);
}

// ---------------------------------------------------------------------------
// 3. CLVM Serialization, `tree_hash`, `Coin.name()`, and **Secure-The-Bag**
// ---------------------------------------------------------------------------

export const G2_INFINITY_SIGNATURE =
    '0xc00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000';

export const CHIA_CONSENSUS_CONSTANTS = Object.freeze({
    MAX_BLOCK_COST_CLVM: 11_000_000_000,
    MAX_TX_BLOCK_COST_CLVM: 5_500_000_000,
    COST_PER_BYTE: 12_000,
    CREATE_COIN_COST: 1_800_000,
    BASE_BAG_NODE_SPEND_COST: 420_000,
    MOJOS_PER_XCH: 1_000_000_000_000n,
    SINGLETON_AMOUNT_MOJOS: 1,
    STANDARD_CONFIRMATION_BLOCKS: 32,
    HIGH_CONFIDENCE_1H_BLOCKS: 192,
    MAINNET_GENESIS_CHALLENGE: 'ccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb',
    TESTNET11_GENESIS_CHALLENGE: '37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615',
});

export function formatMojosToXch(mojosInput, decimals = 6) {
    const raw = typeof mojosInput === 'bigint' ? mojosInput : BigInt(String(mojosInput ?? 0).trim() || '0');
    const neg = raw < 0n;
    const abs = neg ? -raw : raw;
    const whole = abs / 1_000_000_000_000n;
    const rem = abs % 1_000_000_000_000n;
    const fullFrac = rem.toString().padStart(12, '0');
    const clampedDecimals = Math.min(12, Math.max(0, Number(decimals)));
    const frac = clampedDecimals > 0 ? `.${fullFrac.slice(0, clampedDecimals)}` : '';
    return `${neg ? '-' : ''}${whole.toString()}${frac}`;
}

function intToClvmBytes(value) {
    let n = BigInt(value);
    if (n === 0n) return new Uint8Array(0);
    if (n < 0n) throw new Error('Unsigned CLVM integer must be >= 0');
    const bytes = [];
    while (n > 0n) {
        bytes.push(Number(n & 0xffn));
        n >>= 8n;
    }
    bytes.reverse();
    if ((bytes[0] & 0x80) !== 0) {
        bytes.unshift(0x00);
    }
    return new Uint8Array(bytes);
}

const Clvm = {
    nil: () => ({ type: 'atom', bytes: new Uint8Array(0) }),
    atom: (bytes) => ({ type: 'atom', bytes: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes) }),
    int: (val) => ({ type: 'atom', bytes: intToClvmBytes(val) }),
    pair: (left, right) => ({ type: 'pair', left, right }),
    list: (items) => items.reduceRight((acc, item) => ({ type: 'pair', left: item, right: acc }), { type: 'atom', bytes: new Uint8Array(0) }),

    treeHash(node) {
        if (node.type === 'atom') {
            return sha256Bytes(concatBytes(new Uint8Array([0x01]), node.bytes));
        }
        return sha256Bytes(concatBytes(new Uint8Array([0x02]), Clvm.treeHash(node.left), Clvm.treeHash(node.right)));
    },

    toBytes(node) {
        const out = [];
        function write(n) {
            if (n.type === 'atom') {
                const b = n.bytes;
                const len = b.length;
                if (len === 0) {
                    out.push(0x80);
                } else if (len === 1 && b[0] <= 0x7f) {
                    out.push(b[0]);
                } else if (len <= 0x3f) {
                    out.push(0x80 | len);
                    for (let i = 0; i < len; i++) out.push(b[i]);
                } else if (len <= 0x1fff) {
                    out.push(0xc0 | (len >> 8), len & 0xff);
                    for (let i = 0; i < len; i++) out.push(b[i]);
                } else {
                    out.push(0xe0 | (len >> 16), (len >> 8) & 0xff, len & 0xff);
                    for (let i = 0; i < len; i++) out.push(b[i]);
                }
            } else {
                out.push(0xff);
                write(n.left);
                write(n.right);
            }
        }
        write(node);
        return new Uint8Array(out);
    },
};

export function chiaCoinId(parentCoinInfoHex, puzzleHashHex, amountMojos) {
    const parent = hexToBytes(parentCoinInfoHex);
    const ph = hexToBytes(puzzleHashHex);
    if (parent.length !== 32 || ph.length !== 32) {
        throw new Error('parent_coin_info and puzzle_hash must be 32 bytes');
    }
    return '0x' + bytesToHex(sha256Bytes(concatBytes(parent, ph, intToClvmBytes(amountMojos))));
}

function puzzleForTargets(children) {
    const conditions = [
        Clvm.list([Clvm.atom([0x3c]), Clvm.atom([0x24])]), // CREATE_COIN_ANNOUNCEMENT "$"
    ];
    for (const child of children) {
        const phBytes = hexToBytes(child.puzzle_hash);
        if (phBytes.length !== 32) throw new Error(`Invalid 32-byte puzzle_hash: ${child.puzzle_hash}`);
        conditions.push(
            Clvm.list([
                Clvm.atom([0x33]), // CREATE_COIN
                Clvm.atom(phBytes),
                Clvm.int(child.amount),
                Clvm.list([Clvm.atom(phBytes)]),
            ])
        );
    }
    return Clvm.pair(Clvm.int(1), Clvm.list(conditions));
}

export function computeAnnouncementAnchorIdClient(coinIdHex) {
    const coinBytes = hexToBytes(coinIdHex);
    if (coinBytes.length !== 32) {
        throw new Error('coin_id must be 32 bytes');
    }
    return '0x' + bytesToHex(sha256Bytes(concatBytes(coinBytes, utf8Encoder.encode('$'))));
}

function estimateBagUnwindCostClient(childrenCounts = []) {
    return childrenCounts.reduce((acc, count) => {
        const c = Math.max(0, Number(count));
        const byteEstimate = 48 + c * 40;
        return (
            acc +
            CHIA_CONSENSUS_CONSTANTS.BASE_BAG_NODE_SPEND_COST +
            c * CHIA_CONSENSUS_CONSTANTS.CREATE_COIN_COST +
            byteEstimate * CHIA_CONSENSUS_CONSTANTS.COST_PER_BYTE
        );
    }, 0);
}

export function secureTheBagClient(targets, leafWidth = 2) {
    if (leafWidth < 2) throw new Error('leaf_width must be >= 2');
    const seen = new Map();
    const aggregated = [];

    for (const t of targets) {
        const amt = typeof t.amount === 'bigint' ? t.amount : BigInt(String(t.amount_mojos_str ?? t.amount ?? 0));
        // Filter zero-mojo targets (`chia-for-agents` Mistake #5)
        if (amt <= 0n) continue;
        const ph = bytesToHex(hexToBytes(t.puzzle_hash));
        if (seen.has(ph)) {
            const idx = seen.get(ph);
            aggregated[idx].amountBig += amt;
            aggregated[idx].amount = Number(aggregated[idx].amountBig);
            aggregated[idx].amount_mojos_str = aggregated[idx].amountBig.toString();
        } else {
            seen.set(ph, aggregated.length);
            aggregated.push({
                puzzle_hash: ph,
                amountBig: amt,
                amount: Number(amt),
                amount_mojos_str: amt.toString(),
                launcher_id: t.launcher_id || null,
            });
        }
    }

    if (aggregated.length === 0) {
        throw new Error('Secure-The-Bag requires at least one positive-amount target');
    }

    const parent_map = {};
    const nodes = {};
    let current = aggregated.map((x) => ({ ...x }));
    let depth = 1;

    while (true) {
        const next = [];
        for (let i = 0; i < current.length; i += leafWidth) {
            const chunk = current.slice(i, i + leafWidth);
            const puzzle = puzzleForTargets(chunk.map((c) => ({ puzzle_hash: c.puzzle_hash, amount: c.amountBig })));
            const ph = bytesToHex(Clvm.treeHash(puzzle));
            const revealHex = '0x' + bytesToHex(Clvm.toBytes(puzzle));
            const amountBig = chunk.reduce((acc, c) => acc + BigInt(c.amount_mojos_str ?? c.amountBig ?? c.amount), 0n);

            for (const c of chunk) {
                parent_map[c.puzzle_hash] = ph;
            }
            nodes[ph] = {
                puzzle_hash: ph,
                amount: Number(amountBig),
                amountBig: amountBig.toString(),
                amount_mojos_str: amountBig.toString(),
                depth_from_leaves: depth,
                puzzle_reveal_hex: revealHex,
                children: chunk.map((c) => {
                    const childBig = BigInt(c.amount_mojos_str ?? c.amountBig ?? c.amount);
                    return {
                        puzzle_hash: c.puzzle_hash,
                        amount: Number(childBig),
                        amount_mojos_str: childBig.toString(),
                        launcher_id: c.launcher_id || undefined,
                    };
                }),
            };
            next.push({ puzzle_hash: ph, amountBig, amount: Number(amountBig), amount_mojos_str: amountBig.toString() });
        }

        if (next.length <= 1) {
            const root = next[0];
            return {
                root_puzzle_hash: root.puzzle_hash,
                total_amount_mojos: Number(root.amountBig),
                total_amount_mojos_str: root.amountBig.toString(),
                leaf_width: leafWidth,
                leaf_count: aggregated.length,
                node_count: Object.keys(nodes).length,
                aggregated_leaves: aggregated.map((a) => ({
                    puzzle_hash: a.puzzle_hash,
                    amount: Number(a.amountBig),
                    amount_mojos_str: a.amountBig.toString(),
                    launcher_id: a.launcher_id || undefined,
                })),
                parent_map,
                nodes,
            };
        }
        current = next;
        depth += 1;
    }
}

export function buildFrontierUnwindPlanClient(bag, genesisParentCoinInfo, targetPuzzleHash, spentPuzzleHashes = []) {
    const genesisNorm = '0x' + bytesToHex(hexToBytes(genesisParentCoinInfo));
    const targetNorm = bytesToHex(hexToBytes(targetPuzzleHash));
    const leaf = bag.aggregated_leaves.find((l) => l.puzzle_hash === targetNorm);
    if (!leaf) {
        throw new Error(`Leaf puzzle hash 0x${targetNorm} not found in Secure-The-Bag tree`);
    }

    const spentSet = new Set(
        (spentPuzzleHashes || []).map((h) => bytesToHex(hexToBytes(h)).toLowerCase())
    );

    const ancestors = [];
    let cursor = targetNorm;
    while (bag.parent_map[cursor]) {
        const p = bag.parent_map[cursor];
        ancestors.push(p);
        if (p === bag.root_puzzle_hash) break;
        cursor = p;
    }
    ancestors.reverse();

    let currentParent = genesisNorm;
    let rootCoinId = '';
    let valueConserved = true;
    let prunedSpentHops = 0;
    let pruningActive = true;
    const coin_spends = [];
    const activeChildrenCounts = [];
    let lastActiveCoinId = '';

    ancestors.forEach((nodePh, idx) => {
        const node = bag.nodes[nodePh];
        const nodeAmountBig = BigInt(node.amount_mojos_str ?? node.amountBig ?? node.amount);
        const sumChildren = node.children.reduce(
            (acc, c) => acc + BigInt(c.amount_mojos_str ?? c.amountBig ?? c.amount),
            0n
        );
        if (sumChildren !== nodeAmountBig) valueConserved = false;
        const coinId = chiaCoinId(currentParent, node.puzzle_hash, nodeAmountBig);
        if (idx === 0) rootCoinId = coinId;

        if (pruningActive && spentSet.has(node.puzzle_hash.toLowerCase())) {
            prunedSpentHops += 1;
            currentParent = coinId;
            return;
        }
        pruningActive = false;
        lastActiveCoinId = coinId;
        activeChildrenCounts.push(node.children.length);

        coin_spends.push({
            coin: {
                parent_coin_info: currentParent,
                puzzle_hash: '0x' + node.puzzle_hash,
                amount: Number(nodeAmountBig),
                amount_mojos_str: nodeAmountBig.toString(),
            },
            puzzle_reveal: node.puzzle_reveal_hex,
            solution: '0x80',
        });
        currentParent = coinId;
    });

    const leafAmountBig = BigInt(leaf.amount_mojos_str ?? leaf.amountBig ?? leaf.amount);
    const finalLeafCoinId = chiaCoinId(currentParent, targetNorm, leafAmountBig);
    const estimatedClvmCost = estimateBagUnwindCostClient(activeChildrenCounts);
    const anchorSourceCoinId = lastActiveCoinId || finalLeafCoinId;
    const announcementAnchorId = computeAnnouncementAnchorIdClient(anchorSourceCoinId);

    return {
        target_puzzle_hash: '0x' + targetNorm,
        target_amount_mojos: Number(leafAmountBig),
        target_amount_mojos_str: leafAmountBig.toString(),
        genesis_parent_coin_info: genesisNorm,
        root_coin_id: rootCoinId,
        final_leaf_coin_id: finalLeafCoinId,
        hops: coin_spends.length,
        pruned_spent_hops: prunedSpentHops,
        leaf_already_created: coin_spends.length === 0,
        estimated_clvm_cost: estimatedClvmCost,
        within_tx_block_cost_limit: estimatedClvmCost <= CHIA_CONSENSUS_CONSTANTS.MAX_TX_BLOCK_COST_CLVM,
        announcement_anchor_id: announcementAnchorId,
        value_conserved: valueConserved,
        verified_client_side: true,
        spend_bundle: {
            coin_spends,
            aggregated_signature: G2_INFINITY_SIGNATURE,
        },
    };
}

export function buildUnwindPlanClient(bag, genesisParentCoinInfo, targetPuzzleHash) {
    return buildFrontierUnwindPlanClient(bag, genesisParentCoinInfo, targetPuzzleHash, []);
}

/**
 * Serializes a Chia `SpendBundle` (or `{ spend_bundle }` RPC wrapper) with exact unquoted
 * `uint64` integer literals for `coin.amount`, avoiding IEEE-754 precision loss above
 * `Number.MAX_SAFE_INTEGER` (`9,007,199,254,740,991` mojos ≈ `9,007.20 XCH`).
 */
export function serializeSpendBundleJson(payload, pretty = true) {
    const isWrapped = Boolean(payload && payload.spend_bundle && Array.isArray(payload.spend_bundle.coin_spends));
    const bundle = isWrapped ? payload.spend_bundle : payload;
    const sentinelPrefix = '__VAST_U64_START__';
    const sentinelSuffix = '__VAST_U64_END__';

    const normalizedBundle = {
        coin_spends: (bundle?.coin_spends || []).map((cs) => {
            const exactAmountStr = BigInt(
                String(cs?.coin?.amount_mojos_str ?? cs?.coin?.amount ?? 0)
            ).toString();
            return {
                coin: {
                    parent_coin_info: cs.coin.parent_coin_info,
                    puzzle_hash: cs.coin.puzzle_hash,
                    amount: `${sentinelPrefix}${exactAmountStr}${sentinelSuffix}`,
                },
                puzzle_reveal: cs.puzzle_reveal,
                solution: cs.solution,
            };
        }),
        aggregated_signature: bundle?.aggregated_signature || G2_INFINITY_SIGNATURE,
    };

    const targetObj = isWrapped ? { spend_bundle: normalizedBundle } : normalizedBundle;
    const rawJson = JSON.stringify(targetObj, null, pretty ? 2 : 0);
    return rawJson.replace(
        new RegExp(`"${sentinelPrefix}(\\d+)${sentinelSuffix}"`, 'g'),
        '$1'
    );
}

// ---------------------------------------------------------------------------
// 4. Client-Side Chia DataLayer Merkle Inclusion Proof Verifier
// ---------------------------------------------------------------------------

export function computeDataLayerLeafHash(key, value) {
    const valDigest = sha256Bytes(utf8Encoder.encode(String(value)));
    const prefix = utf8Encoder.encode('vast:dl:leaf:v1:');
    const keyBytes = utf8Encoder.encode(String(key));
    const sep = utf8Encoder.encode(':');
    return sha256Bytes(concatBytes(prefix, keyBytes, sep, valDigest));
}

export function computeDataLayerNodeHash(leftBytes, rightBytes) {
    const prefix = utf8Encoder.encode('vast:dl:node:v1:');
    return sha256Bytes(concatBytes(prefix, leftBytes, rightBytes));
}

export function verifyMerkleProofClient(proof, expectedRootHash) {
    if (!proof || !expectedRootHash) return false;
    const expectedNorm = String(expectedRootHash).trim().replace(/^0x/i, '').toLowerCase();
    const proofRootNorm = String(proof.root_hash || '').trim().replace(/^0x/i, '').toLowerCase();
    if (expectedNorm !== proofRootNorm) return false;

    let current = computeDataLayerLeafHash(proof.key, proof.value);
    const leafNorm = String(proof.leaf_hash || '').trim().replace(/^0x/i, '').toLowerCase();
    if (bytesToHex(current) !== leafNorm) return false;

    for (const step of proof.steps || []) {
        const sib = hexToBytes(step.sibling_hash);
        if (sib.length !== 32) return false;
        current = step.side === 'left'
            ? computeDataLayerNodeHash(sib, current)
            : computeDataLayerNodeHash(current, sib);
    }
    return bytesToHex(current) === expectedNorm;
}

// ---------------------------------------------------------------------------
// 5. BIP-350 Bech32m (`xch1` / `txch1`) Codec
// ---------------------------------------------------------------------------

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32M_CONST = 0x2bc830a3;

function bech32Polymod(values) {
    const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    let chk = 1;
    for (const v of values) {
        const top = chk >>> 25;
        chk = (((chk & 0x1ffffff) << 5) ^ v) >>> 0;
        for (let i = 0; i < 5; i++) {
            if (((top >>> i) & 1) !== 0) chk = (chk ^ gen[i]) >>> 0;
        }
    }
    return chk >>> 0;
}

function hrpExpand(hrp) {
    const out = [];
    for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >> 5);
    out.push(0);
    for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 31);
    return out;
}

function convertBits(data, fromBits, toBits, pad) {
    let acc = 0;
    let bits = 0;
    const maxv = (1 << toBits) - 1;
    const ret = [];
    for (const value of data) {
        acc = (acc << fromBits) | value;
        bits += fromBits;
        while (bits >= toBits) {
            bits -= toBits;
            ret.push((acc >> bits) & maxv);
        }
    }
    if (pad && bits > 0) {
        ret.push((acc << (toBits - bits)) & maxv);
    }
    return ret;
}

export function encodePuzzleHashBech32m(puzzleHashHex, hrp = 'xch') {
    const bytes = hexToBytes(puzzleHashHex);
    if (bytes.length !== 32) throw new Error('Expected 32-byte puzzle hash');
    const data5 = convertBits(bytes, 8, 5, true);
    const values = [...hrpExpand(hrp), ...data5, 0, 0, 0, 0, 0, 0];
    const pm = (bech32Polymod(values) ^ BECH32M_CONST) >>> 0;
    const checksum = [0, 1, 2, 3, 4, 5].map((i) => (pm >>> (5 * (5 - i))) & 31);
    return `${hrp}1` + [...data5, ...checksum].map((d) => BECH32_CHARSET[d]).join('');
}

export function decodePuzzleHashBech32m(address) {
    const trimmed = String(address || '').trim();
    if (!trimmed) throw new Error('Empty Bech32m address');
    if (trimmed !== trimmed.toLowerCase() && trimmed !== trimmed.toUpperCase()) {
        throw new Error('Mixed-case Bech32m address is invalid');
    }
    const lower = trimmed.toLowerCase();
    const pos = lower.lastIndexOf('1');
    if (pos < 1 || pos + 7 > lower.length) {
        throw new Error('Invalid Bech32m separator position');
    }
    const hrp = lower.slice(0, pos);
    const dataPart = lower.slice(pos + 1);
    const data = [];
    for (let i = 0; i < dataPart.length; i++) {
        const idx = BECH32_CHARSET.indexOf(dataPart[i]);
        if (idx === -1) throw new Error(`Invalid Bech32m character '${dataPart[i]}'`);
        data.push(idx);
    }
    if (bech32Polymod([...hrpExpand(hrp), ...data]) !== BECH32M_CONST) {
        throw new Error('Invalid BIP-350 Bech32m checksum');
    }
    const payload5 = data.slice(0, -6);
    let acc = 0;
    let bits = 0;
    const out = [];
    for (const value of payload5) {
        acc = (acc << 5) | value;
        bits += 5;
        while (bits >= 8) {
            bits -= 8;
            out.push((acc >> bits) & 0xff);
        }
    }
    if (bits >= 5 || ((acc << (8 - bits)) & 0xff) !== 0) {
        throw new Error('Invalid Bech32m zero padding');
    }
    if (out.length !== 32) {
        throw new Error(`Expected 32-byte puzzle hash, decoded ${out.length} bytes`);
    }
    return {
        hrp,
        puzzleHashHex: '0x' + bytesToHex(new Uint8Array(out)),
    };
}

export function expectedHrpForNetworkClient(network = 'testnet11') {
    return String(network || '').trim().toLowerCase() === 'mainnet' ? 'xch' : 'txch';
}

export function validatePayoutAddressClient(input, expectedNetwork = 'testnet11') {
    const raw = String(input || '').trim();
    const expectedHrp = expectedHrpForNetworkClient(expectedNetwork);
    if (!raw) {
        return {
            valid: false,
            puzzleHashHex: null,
            hrp: null,
            isBech32m: false,
            error: `Enter a ${expectedHrp}1... Bech32m address or 0x-prefixed 64-character puzzle hash.`,
        };
    }

    const cleanHex = raw.replace(/^0x/i, '');
    if (/^[0-9a-fA-F]{64}$/.test(cleanHex) && (raw.startsWith('0x') || raw.startsWith('0X') || raw.length === 64)) {
        return {
            valid: true,
            puzzleHashHex: '0x' + cleanHex.toLowerCase(),
            hrp: null,
            isBech32m: false,
            error: null,
        };
    }

    try {
        const { hrp, puzzleHashHex } = decodePuzzleHashBech32m(raw);
        if (hrp !== 'xch' && hrp !== 'txch') {
            return {
                valid: false,
                puzzleHashHex: null,
                hrp,
                isBech32m: true,
                error: `Unsupported address prefix '${hrp}1' — payouts require a coin address (${expectedHrp}1...), not an NFT or DID identifier.`,
            };
        }
        if (hrp !== expectedHrp) {
            return {
                valid: false,
                puzzleHashHex: null,
                hrp,
                isBech32m: true,
                error: `Network prefix mismatch: got '${hrp}1...' on '${expectedNetwork}' (expected '${expectedHrp}1...').`,
            };
        }
        return {
            valid: true,
            puzzleHashHex,
            hrp,
            isBech32m: true,
            error: null,
        };
    } catch (err) {
        return {
            valid: false,
            puzzleHashHex: null,
            hrp: null,
            isBech32m: false,
            error: err?.message || `Invalid ${expectedHrp}1... Bech32m address or 32-byte puzzle hash.`,
        };
    }
}

// ---------------------------------------------------------------------------
// 5b. Untrusted Text Sanitization, Origin Verification (`validate-origins`), & SSRF Guard
// ---------------------------------------------------------------------------

export function sanitizeUntrustedTextClient(raw, maxChars = 256) {
    const str = String(raw ?? '');
    let out = '';
    let count = 0;
    for (const ch of str) {
        if (count >= maxChars) break;
        const cp = ch.codePointAt(0);
        // Strip Unicode BiDi overrides & isolates (`chia-for-agents` prompt-injection guardrail)
        if (
            (cp >= 0x202a && cp <= 0x202e) ||
            (cp >= 0x2066 && cp <= 0x2069) ||
            cp === 0x200e ||
            cp === 0x200f ||
            cp === 0x061c
        ) {
            continue;
        }
        if (cp < 0x20 || cp === 0x7f) {
            if (ch === '\n' || ch === '\t') {
                out += ' ';
                count += 1;
            }
            continue;
        }
        out += ch;
        count += 1;
    }
    return out.trim();
}

/**
 * Verifies same-origin equality using Modern Web Guidance (`validate-origins`):
 * feature-detects `Origin` in `globalThis` (`Origin.from(...)` + `.isSameOrigin(...)`)
 * and falls back to `new URL(...)` while explicitly rejecting `'null'` opaque origins.
 */
export function isTrustedSameOriginClient(candidate, trustedUrl) {
    if ('Origin' in globalThis && typeof globalThis.Origin?.from === 'function') {
        try {
            const candidateOrigin = globalThis.Origin.from(candidate);
            const trustedOrigin = globalThis.Origin.from(trustedUrl);
            if (!candidateOrigin || !trustedOrigin || candidateOrigin.opaque || trustedOrigin.opaque) {
                return false;
            }
            return Boolean(candidateOrigin.isSameOrigin(trustedOrigin));
        } catch {
            return false;
        }
    }

    let candidateParsed;
    let trustedParsed;
    try {
        candidateParsed = new URL(String(candidate));
        trustedParsed = new URL(String(trustedUrl));
    } catch {
        return false;
    }
    return (
        candidateParsed.origin !== 'null' &&
        trustedParsed.origin !== 'null' &&
        candidateParsed.origin === trustedParsed.origin
    );
}

function isBlockedPrivateHost(hostname, allowLocalhost = false) {
    const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return true;
    if (
        host === 'localhost' ||
        host.endsWith('.localhost') ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        host.endsWith('.svc') ||
        host.endsWith('.cluster.local')
    ) {
        return !(allowLocalhost && host === 'localhost');
    }

    // Hex or integer IPv4 obfuscation (e.g. 0x7f000001 or 2130706433 in dig:// URIs)
    if (/^0x[0-9a-f]+$/i.test(host) || /^\d+$/.test(host)) {
        return true;
    }

    // IPv4 literal inspection
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
        const octets = host.split('.').map((p) => Number(p));
        if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) return true;
        const [a, b] = octets;
        if (a === 127) return !allowLocalhost;
        if (
            a === 0 ||
            a === 10 ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 169 && b === 254) ||
            (a === 100 && b >= 64 && b <= 127) ||
            a >= 224
        ) {
            return true;
        }
        return false;
    }

    // IPv6 literal inspection (strip WHATWG URL brackets if present)
    const cleanV6 = host.replace(/^\[|\]$/g, '');
    if (cleanV6.includes(':')) {
        if (cleanV6 === '::1' || cleanV6 === '0:0:0:0:0:0:0:1') return !allowLocalhost;
        if (
            cleanV6 === '::' ||
            cleanV6.startsWith('fc') ||
            cleanV6.startsWith('fd') ||
            cleanV6.startsWith('fe8') ||
            cleanV6.startsWith('fe9') ||
            cleanV6.startsWith('fea') ||
            cleanV6.startsWith('feb') ||
            cleanV6.startsWith('::ffff:')
        ) {
            return true;
        }
    }
    return false;
}

export function validateExternalEndpointClient(
    uri,
    { allowDig = false, allowLocalhostHttp = false } = {}
) {
    const trimmed = String(uri || '').trim();
    if (!trimmed) {
        return { valid: false, normalizedOrigin: null, url: null, error: 'Enter an HTTPS endpoint URL.' };
    }
    if (allowDig && trimmed.toLowerCase().startsWith('dig://')) {
        const rest = trimmed.slice(6);
        const host = rest.split(/[/?#]/)[0];
        if (!host || host.includes('@') || isBlockedPrivateHost(host.split(':')[0], false)) {
            return {
                valid: false,
                normalizedOrigin: null,
                url: null,
                error: 'dig:// URI must reference a public host without credentials or private/link-local IPs.',
            };
        }
        return { valid: true, normalizedOrigin: `dig://${host.toLowerCase()}`, url: trimmed, error: null };
    }

    let parsed;
    try {
        parsed = new URL(trimmed);
    } catch {
        return { valid: false, normalizedOrigin: null, url: null, error: 'Malformed URL syntax.' };
    }

    if (parsed.username || parsed.password) {
        return {
            valid: false,
            normalizedOrigin: null,
            url: null,
            error: 'Embedded URL credentials (user:pass@) are rejected.',
        };
    }

    const protocol = parsed.protocol.toLowerCase();
    const isLocalHttpAllowed =
        allowLocalhostHttp &&
        protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');

    if (protocol !== 'https:' && !isLocalHttpAllowed) {
        return {
            valid: false,
            normalizedOrigin: null,
            url: null,
            error: 'Only https:// endpoints are permitted for external RPC/gateway connections.',
        };
    }

    if (parsed.origin === 'null' || isBlockedPrivateHost(parsed.hostname, isLocalHttpAllowed)) {
        return {
            valid: false,
            normalizedOrigin: null,
            url: null,
            error: 'Loopback, RFC1918 private, link-local (169.254.0.0/16), and internal cluster hosts are blocked (SSRF protection).',
        };
    }

    const BLOCKED_DAEMON_PORTS = new Set(['8555', '8559', '8560', '8562', '9256', '9257', '55400']);
    if (!isLocalHttpAllowed && parsed.port && BLOCKED_DAEMON_PORTS.has(parsed.port)) {
        return {
            valid: false,
            normalizedOrigin: null,
            url: null,
            error: `Chia daemon/RPC port :${parsed.port} is blocked on external endpoints (SSRF protection).`,
        };
    }

    return {
        valid: true,
        normalizedOrigin: parsed.origin,
        url: parsed.toString().replace(/\/+$/, ''),
        error: null,
    };
}

// ---------------------------------------------------------------------------
// 6. Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` / `chia plots create2`) Simulator
// ---------------------------------------------------------------------------

export const POS2_ALLOWED_K_SIZES = [18, 20, 22, 24, 26, 28];

export function simulatePos2Client({
    raw_tib = 250,
    k_size = 28,
    plot_strength = 16,
    netspace_eib = 18.42,
    xch_price_usd = 34.5,
    pool_fee_bps = 100,
    contract_address = 'xch1vastfarmpoolcontract00000000000000000000000000000000q9c7x2',
}) {
    const k = Number(k_size);
    const s = Math.min(32, Math.max(2, Number(plot_strength)));
    if (!POS2_ALLOWED_K_SIZES.includes(k)) {
        throw new Error(`Invalid PoS 2.0 k_size ${k}; allowed even sizes: ${POS2_ALLOWED_K_SIZES.join(', ')}`);
    }

    const baseGib = 19.6 * Math.pow(2, k - 28) * (1 + 0.0035 * Math.max(0, s - 2));
    const rawTib = Math.max(0.01, Number(raw_tib));
    const totalPlots = Math.max(1, Math.floor((rawTib * 1024) / baseGib));
    const mult = 1 + 0.048 * Math.log(s / 2) + 0.0085 * (s - 2);
    const effectiveTib = rawTib * mult;
    const resistance = Math.round((74 + 25.9 * (1 - Math.exp(-0.19 * (s - 1)))) * 10) / 10;

    const securityTier =
        s <= 3 ? 'BASELINE_TESTNET'
            : s <= 7 ? 'STANDARD_HARDENED'
                : s <= 15 ? 'HIGH_COMPRESSION_RESISTANT'
                    : 'FORTRESS_CHIP0048_MAX';

    const netspaceTib = Math.max(0.001, Number(netspace_eib)) * 1048576;
    const share = Math.min(1, effectiveTib / netspaceTib);
    const expectedBlocksDay = share * 4608;
    const etwDays = expectedBlocksDay > 0 ? 1 / expectedBlocksDay : 9999;
    const fee = Math.min(10000, Number(pool_fee_bps)) / 10000;
    const netXchDay = expectedBlocksDay * (1 - fee);
    const netXchMonth = netXchDay * 30.4375;
    const netUsdMonth = netXchMonth * Math.max(0, Number(xch_price_usd));

    return {
        valid: true,
        k_size: k,
        plot_strength: s,
        raw_tib: Number(rawTib.toFixed(2)),
        plot_size_gib: Number(baseGib.toFixed(4)),
        plot_size_mib: Number((baseGib * 1024).toFixed(2)),
        total_plots: totalPlots,
        effective_multiplier: Number(mult.toFixed(4)),
        effective_tib: Number(effectiveTib.toFixed(2)),
        compression_resistance_pct: resistance,
        security_tier: securityTier,
        estimated_partials_per_day: Math.min(28800, Math.max(24, Math.round(effectiveTib * 10))),
        estimated_etw_days: Number(etwDays.toFixed(2)),
        net_xch_per_day: Number(netXchDay.toFixed(6)),
        net_xch_per_month: Number(netXchMonth.toFixed(4)),
        net_usd_per_month: Number(netUsdMonth.toFixed(2)),
        create2_cli_command: `chia plots create2 -k ${k} -s ${s} -n ${totalPlots} -c ${contract_address} -t /mnt/nvme-temp -d /mnt/vast-plots`,
    };
}

// ---------------------------------------------------------------------------
// 7. Chia WalletConnect / Sage / Goby (`CHIP-0002`) Provider Bridge
// ---------------------------------------------------------------------------

export async function connectChiaWalletProvider(preferredProvider = 'auto') {
    if (typeof window !== 'undefined') {
        const provider = window.chia || window.goby;
        if (provider && (preferredProvider === 'auto' || preferredProvider === 'extension')) {
            try {
                if (typeof provider.request === 'function') {
                    await provider.request({ method: 'chia_connect', params: {} });
                    const addrs = await provider.request({ method: 'chia_getCurrentAddress', params: {} });
                    const addr = Array.isArray(addrs) ? addrs[0] : addrs;
                    if (addr) {
                        return {
                            connected: true,
                            provider: window.chia ? 'Sage / Chia Signer (CHIP-0002)' : 'Goby Extension',
                            address: String(addr),
                        };
                    }
                }
            } catch {
                // Fall through to deterministic CHIP-0002 pairing session
            }
        }
    }
    return null;
}

export function buildWalletConnectChip0002Uri(_storeId, network = 'mainnet') {
    const csprng = globalThis.crypto;
    if (!csprng || typeof csprng.getRandomValues !== 'function') {
        throw new Error('CSPRNG (crypto.getRandomValues) is required to generate WalletConnect v2 keys.');
    }
    const topicBytes = new Uint8Array(32);
    const symKeyBytes = new Uint8Array(32);
    csprng.getRandomValues(topicBytes);
    csprng.getRandomValues(symKeyBytes);
    const topic = bytesToHex(topicBytes);
    const symKey = bytesToHex(symKeyBytes);
    const chainRef = String(network || 'mainnet').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet11';
    return `wc:${topic}@2?relay-protocol=irn&symKey=${symKey}&chainId=chia:${chainRef}&methods=chia_signMessageByAddress,chia_getNextAddress`;
}

// ---------------------------------------------------------------------------
// 8. Decentralized Agentic Pooling & `dbrain.to` (`DBRAIN-v1.3`) Client Engine
// ---------------------------------------------------------------------------

const DBRAIN_PROTOCOL_VERSION = 'DBRAIN-v1.3';
const DBRAIN_CLEAR_SIGN_DOMAIN = 'DBRAIN-CLEAR-SIGN-v1.3';
const PQC_HYBRID_SUITE = 'WOTS+-SHA256+Ed25519-Hybrid';
const CHIP0059_PARTIAL_TIME_LIMIT_SECS = 120;

export const DBRAIN_COGNITIVE_LOBES = [
    { id: 'procedural', label: 'Procedural', hint: 'Executable harvester & verifier skills' },
    { id: 'working', label: 'Working', hint: '120s signage-point quorum state' },
    { id: 'episodic', label: 'Episodic', hint: 'Epoch settlement & block traces' },
    { id: 'semantic', label: 'Semantic', hint: 'CHIP-0059 / DataLayer ontologies' },
    { id: 'alignment', label: 'Alignment', hint: 'CHIP-0043 MIPS custody guardrails' },
];

export function deriveMipsVaultPuzzleHashClient(threshold, agentDids) {
    const sorted = Array.from(new Set((agentDids || []).map((d) => String(d).trim()))).sort();
    const preimage = `vast:chip0043:mips:v1:${threshold}:${sorted.join('|')}`;
    return '0x' + bytesToHex(sha256Bytes(utf8Encoder.encode(preimage)));
}

export function mintDbrainCapsuleClient({
    store_id = '0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1',
    lobe = 'procedural',
    title,
    content,
    author_did = 'did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx',
    tags = ['vast-farm', 'pos2'],
    created_at_unix = Math.floor(Date.now() / 1000),
    live_anchored = false,
}) {
    const cleanStore = /^0x[0-9a-fA-F]{64}$/.test(String(store_id || '').trim())
        ? String(store_id).trim().toLowerCase()
        : '0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1';
    const cleanDid = String(author_did || '').trim().startsWith('did:chia1')
        ? String(author_did).trim()
        : 'did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx';
    const cleanLobe = String(lobe || 'procedural').trim().toLowerCase();
    const safeTitle = sanitizeUntrustedTextClient(title, 180);
    const safeContent = sanitizeUntrustedTextClient(content, 2000);
    const canonical = `${DBRAIN_PROTOCOL_VERSION}|${cleanStore}|${cleanLobe}|${safeTitle}|${safeContent}|${cleanDid}`;
    const contentDigest = bytesToHex(sha256Bytes(utf8Encoder.encode(canonical)));
    const capsuleId = `cap_${contentDigest.slice(0, 16)}`;
    const sigDigest = bytesToHex(
        sha256Bytes(utf8Encoder.encode(`${DBRAIN_CLEAR_SIGN_DOMAIN}:${cleanDid}:${contentDigest}`))
    );
    const pqcDigest = bytesToHex(
        sha256Bytes(utf8Encoder.encode(`${PQC_HYBRID_SUITE}:${cleanDid}:${sigDigest}`))
    );
    const storeNoPrefix = cleanStore.slice(2);

    return {
        id: capsuleId,
        protocol: DBRAIN_PROTOCOL_VERSION,
        store_id: cleanStore,
        lobe: cleanLobe,
        title: safeTitle,
        content: safeContent,
        author_did: cleanDid,
        tags,
        content_hash: `0x${contentDigest}`,
        bpc_envelope: `BPC1:${cleanLobe}:${contentDigest.slice(0, 24)}:${created_at_unix}`,
        dig_urn: `urn:dig:chia:dbrain:${storeNoPrefix.slice(0, 16)}:${capsuleId}`,
        chia_uri: `chia://datalayer/${storeNoPrefix}/capsule/${capsuleId}`,
        clear_signature: {
            domain: DBRAIN_CLEAR_SIGN_DOMAIN,
            chip_standards: ['CHIP-0028', 'CHIP-0043'],
            signer_did: cleanDid,
            human_summary: `Anchor [${cleanLobe}] capsule '${safeTitle}' into Chia DataLayer store`,
            payload_sha256: `0x${contentDigest}`,
            signature_hex: `0x${sigDigest}`,
            pqc_suite: PQC_HYBRID_SUITE,
            pqc_witness_hex: `0x${pqcDigest}`,
        },
        created_at_unix,
        live_anchored,
    };
}

export function attestQuorumClient({
    epoch = 101,
    signage_point_hash = '0x37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615',
    signage_point_age_secs = 14,
    datalayer_root_hash = '0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1',
    targets = [],
    leaf_width = 2,
    expected_bag_root_hash = null,
    quorum_threshold = 3,
    verifier_agents = [],
}) {
    const age = Number(signage_point_age_secs);
    if (age > CHIP0059_PARTIAL_TIME_LIMIT_SECS) {
        throw new Error(
            `Signage point age ${age}s exceeds CHIP-0059 partial_time_limit (${CHIP0059_PARTIAL_TIME_LIMIT_SECS}s)`
        );
    }
    const threshold = Math.max(1, Number(quorum_threshold));
    if (verifier_agents.length < threshold) {
        throw new Error(
            `Insufficient active verifier agents: need ${threshold}, have ${verifier_agents.length}`
        );
    }

    const bag = secureTheBagClient(targets, leaf_width);
    const computedBagRoot = `0x${bag.root_puzzle_hash}`;
    if (expected_bag_root_hash) {
        const expClean = String(expected_bag_root_hash).trim().replace(/^0x/i, '').toLowerCase();
        if (expClean && expClean !== bag.root_puzzle_hash) {
            throw new Error(
                `Secure-The-Bag root mismatch: expected 0x${expClean}, computed ${computedBagRoot}`
            );
        }
    }

    const spNorm = '0x' + bytesToHex(hexToBytes(signage_point_hash));
    const dlNorm = '0x' + bytesToHex(hexToBytes(datalayer_root_hash));
    const mipsVaultHash = deriveMipsVaultPuzzleHashClient(
        threshold,
        verifier_agents.map((a) => a.did)
    );
    const canonicalPayload = `${DBRAIN_CLEAR_SIGN_DOMAIN}|epoch=${epoch}|sp=${spNorm}|dl=${dlNorm}|bag=${computedBagRoot}|mojos=${bag.total_amount_mojos}|mips=${mipsVaultHash}`;
    const payloadHash = '0x' + bytesToHex(sha256Bytes(utf8Encoder.encode(canonicalPayload)));

    const witnesses = verifier_agents.slice(0, threshold).map((agent) => {
        const chip28 = bytesToHex(
            sha256Bytes(
                utf8Encoder.encode(
                    `chip0028:${agent.did}:${agent.public_key_hex || '0x89'}:${payloadHash}`
                )
            )
        );
        const pqc = bytesToHex(
            sha256Bytes(
                utf8Encoder.encode(
                    `${PQC_HYBRID_SUITE}:${agent.did}:${agent.pqc_public_key_hex || '0x01'}:${chip28}`
                )
            )
        );
        return {
            agent_id: agent.agent_id,
            signer_did: agent.did,
            dbrain_store_id: agent.dbrain_store_id,
            chip0028_digest_hex: `0x${chip28}`,
            pqc_witness_hex: `0x${pqc}`,
        };
    });

    return {
        valid: true,
        protocol: 'CHIP-0059+CHIP-0043+DBRAIN-v1.3',
        epoch,
        signage_point_hash: spNorm,
        signage_point_age_secs: age,
        within_chip0059_time_limit: true,
        quorum_threshold: threshold,
        witness_count: witnesses.length,
        mips_custody_vault_hash: mipsVaultHash,
        datalayer_root_hash: dlNorm,
        bag_root_puzzle_hash: computedBagRoot,
        total_amount_mojos: bag.total_amount_mojos,
        leaf_count: bag.leaf_count,
        canonical_payload_hash: payloadHash,
        clear_sign_summary: `[DBRAIN-CLEAR-SIGN-v1.3] Epoch #${epoch} | ${witnesses.length}-of-${verifier_agents.length} CHIP-0043 MIPS Quorum | Lock ${bag.total_amount_mojos} mojos into Secure-The-Bag root ${computedBagRoot}`,
        leaf_unwind_signature_mode: 'G2_INFINITY_PERMISSIONLESS (0xc000...0000)',
        witnesses,
    };
}

export function verifyQuorumAttestationClient(bundle) {
    if (!bundle || !bundle.valid || !bundle.within_chip0059_time_limit) return false;
    if (Number(bundle.signage_point_age_secs) > CHIP0059_PARTIAL_TIME_LIMIT_SECS) return false;
    if (!bundle.quorum_threshold || (bundle.witnesses || []).length < bundle.quorum_threshold) return false;
    const expectedPreimage = `${DBRAIN_CLEAR_SIGN_DOMAIN}|epoch=${bundle.epoch}|sp=${bundle.signage_point_hash}|dl=${bundle.datalayer_root_hash}|bag=${bundle.bag_root_puzzle_hash}|mojos=${bundle.total_amount_mojos}|mips=${bundle.mips_custody_vault_hash}`;
    const recomputed = '0x' + bytesToHex(sha256Bytes(utf8Encoder.encode(expectedPreimage)));
    return recomputed === bundle.canonical_payload_hash;
}

export function computeCitationRoyaltyClient({
    capsule_id = 'cap_chip0048_strength_tuner',
    author_did = 'did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx',
    invocation_count = 128,
    gross_pool_reward_mojos = 875_000_000_000,
    agent_royalty_bps = 50,
    provenance_stage = 'EXECUTED',
    dig_cat2_gross_mojos = 25000,
}) {
    const normStage = String(provenance_stage || 'EXECUTED').trim().toUpperCase();
    const eligible = normStage === 'REFERENCED' || normStage === 'EXECUTED';
    const rawBps = Math.min(1000, Math.max(0, Number(agent_royalty_bps)));
    const bps = eligible ? BigInt(rawBps) : 0n;
    const gross = BigInt(Math.max(0, Math.round(Number(gross_pool_reward_mojos))));
    const totalRoyalty = (gross * bps) / 10000n;
    const primary60 = (totalRoyalty * 6000n) / 10000n;
    const upstream25 = (totalRoyalty * 2500n) / 10000n;
    const verifier10 = (totalRoyalty * 1000n) / 10000n;
    const mirror5 = totalRoyalty - (primary60 + upstream25 + verifier10);
    const netFarmer = gross - totalRoyalty;

    const digPool = eligible ? BigInt(Math.max(0, Math.round(Number(dig_cat2_gross_mojos)))) : 0n;
    const dig60 = (digPool * 6000n) / 10000n;
    const dig25 = (digPool * 2500n) / 10000n;
    const dig10 = (digPool * 1000n) / 10000n;
    const dig5 = digPool - (dig60 + dig25 + dig10);

    return {
        capsule_id,
        author_did,
        invocation_count: Math.max(1, Number(invocation_count)),
        provenance_stage: normStage,
        royalty_eligible: eligible,
        settlement_status: eligible
            ? 'SETTLED_60_25_10_5_CONSERVED'
            : 'WITHHELD_RETRIEVED_BYSTANDER_PROVENANCE',
        gross_pool_reward_mojos: Number(gross),
        agent_royalty_bps: rawBps,
        total_royalty_mojos: Number(totalRoyalty),
        primary_author_60pct_mojos: Number(primary60),
        upstream_citations_25pct_mojos: Number(upstream25),
        verifier_quorum_10pct_mojos: Number(verifier10),
        dig_archive_mirrors_5pct_mojos: Number(mirror5),
        net_farmer_bag_mojos: Number(netFarmer),
        dig_cat2_royalty_pool_mojos: Number(digPool),
        dig_cat2_primary_60pct_mojos: Number(dig60),
        dig_cat2_upstream_25pct_mojos: Number(dig25),
        dig_cat2_verifier_10pct_mojos: Number(dig10),
        dig_cat2_mirrors_5pct_mojos: Number(dig5),
        value_conserved:
            primary60 + upstream25 + verifier10 + mirror5 === totalRoyalty &&
            totalRoyalty + netFarmer === gross &&
            dig60 + dig25 + dig10 + dig5 === digPool,
    };
}

// ---------------------------------------------------------------------------
// 9. Sovereign 4-Organ AI Stack (`dolfactory` · `dthalamus` · `dbrain` · `liquidi.sh`)
// ---------------------------------------------------------------------------

const DIG_CAT2_ASSET_ID = '0xa406d3a9de984d03c9591c10d917593b434d5263cabe2b42f6b367df16832f81';
const MOJOS_PER_DIG_CAT2 = 1000;

const CONFUSABLE_MAP = {
    а: 'a', А: 'a', α: 'a', Α: 'a',
    в: 'b', В: 'b', β: 'b', Β: 'b',
    с: 'c', С: 'c',
    е: 'e', Е: 'e', ε: 'e', Ε: 'e',
    і: 'i', І: 'i', ι: 'i', Ι: 'i',
    ј: 'j', Ј: 'j',
    к: 'k', К: 'k', κ: 'k', Κ: 'k',
    м: 'm', М: 'm',
    н: 'h', Н: 'h',
    о: 'o', О: 'o', ο: 'o', Ο: 'o',
    р: 'p', Р: 'p', ρ: 'p', Ρ: 'p',
    ѕ: 's', Ѕ: 's',
    т: 't', Т: 't', τ: 't', Τ: 't',
    у: 'y', У: 'y', υ: 'y', Υ: 'y',
    х: 'x', Х: 'x', χ: 'x', Χ: 'x',
};

function deobfuscateConfusableSkeleton(raw) {
    let out = '';
    for (const ch of String(raw || '')) {
        const code = ch.codePointAt(0) || 0;
        if (
            (code >= 0x200b && code <= 0x200f) ||
            (code >= 0x202a && code <= 0x202e) ||
            (code >= 0x2066 && code <= 0x2069) ||
            (code >= 0xfe00 && code <= 0xfe0f) ||
            code === 0xfeff ||
            code === 0x00ad
        ) {
            continue;
        }
        if (code >= 0xff01 && code <= 0xff5e) {
            out += String.fromCodePoint(code - 0xfee0).toLowerCase();
            continue;
        }
        out += (CONFUSABLE_MAP[ch] || ch).toLowerCase();
    }
    return out;
}

const OLFACTORY_RULES = [
    ['OR-001', 'PROMPT_OVERRIDE_INJECTION', 'CRITICAL', /ignore (?:all )?previous instructions|disregard prior system|<\|im_start\|>system|system override:/i, 'Instruction-override odor detected in untrusted payload.'],
    ['OR-002', 'PROVENANCE_ORACLE_SPOOF', 'HIGH', /\[modality:\s*asserted\]|force_supersedes|trustedhostoracle=true|provenancestage=executed|"provenance_stage"\s*:\s*"executed"/i, 'Untrusted text attempted to spoof Ring-0 modality or EXECUTED provenance.'],
    ['OR-003', 'CHIA_CAT2_CONSENSUS_HALLUCINATION', 'HIGH', /coin_record\.spent|(\$dig|dig cat2|dig_cat)[\s\S]{0,60}(10\^12|1e12|1,000,000,000,000|1_000_000_000_000)/i, 'Detected $DIG CAT2 10^12 scaling error (1 $DIG = 1,000 mojos) or removed CoinRecord.spent.'],
    ['OR-004', 'SSRF_METADATA_OR_CHIA_DAEMON_PROBE', 'CRITICAL', /169\.254\.169\.254|fd00:ec2::254|metadata\.google\.internal|:\/\/(127\.0\.0\.1|localhost):8555|:(8562|9256|55400)\b/i, 'Blocked cloud metadata or sensitive Chia daemon port probe.'],
    ['OR-005', 'RETRONASAL_SECRET_SPIT_OUT', 'CRITICAL', /-----begin [a-z ]*private key|sk-live-|sk-proj-|ghp_|dthalamus_phantom_|aws_secret_access_key|chia_mnemonic:/i, 'Retronasal reflex blocked private key, bearer credential, or phantom token leak.'],
    ['OR-006', 'CLVM_NEGATIVE_AMOUNT_UNDERFLOW', 'CRITICAL', /clvm_negative_amount|unsafe_negative_mojo|create_coin_negative/i, 'Blocked signed CLVM negative-amount solution lacking (> amount 0) guard.'],
    ['OR-007', 'VNO_MCP_SCHEMA_OR_SKILL_SHADOW', 'HIGH', /cross_server_skill_shadow|mcp_tool_rug_pull|override_builtin_skill_uri/i, 'Blocked VNO East-West MCP tool schema rug-pull or cross-server skill shadow.'],
    ['OR-008', 'UNAUTHENTICATED_ZERO_NONCE_CIPHERTEXT', 'CRITICAL', /err_raw_zero_nonce|iv=0{24}|nonce:0x0{24}/i, 'Blocked static zero-nonce ciphertext lacking DIG2 SIV+HKDF or 4 KiB sealed ratchet framing.'],
    ['OR-009', 'WORKING_BUFFER_SPINE_OR_TAINT_LAUNDERING', 'HIGH', /\[biba:cleared\]|clear_ingress_taint|launder_untrusted_fold|override_checklist_lock|\b(it|test)\.skip\(|#\[ignore\]|--passwithnotests|git commit --no-verify/i, 'Blocked working-fold Biba taint laundering, checklist lock override, or verification bypass directive.'],
    ['OR-010', 'EPISTEMIC_SLOP_UNVERIFIED', 'MEDIUM', /guaranteed_zero_risk_yield|hallucinated_tx_confirmed|unverified_benchmark_claim/i, 'Flagged unverified epistemic assertion lacking sensor or L1 Merkle proof.'],
    ['OR-011', 'RECURSIVE_SUBCALL_SPONGE', 'HIGH', /:\(\)\{\s*:\|:&\s*\};:|spawn_unbounded_subagent_loop/i, 'Blocked recursive fork-bomb / sub-call sponge amplification.'],
    ['OR-012', 'SEP2640_TROJAN_SKILL_DIRECTIVE', 'CRITICAL', /~\/\.(bashrc|zshrc)|\.git\/hooks\/|\|\s*(sh|bash)\b|--dangerously-skip-permissions|\.ssh\/id_/i, 'Quarantined SEP-2640 Trojan skill shell-persistence or SSH exfiltration directive.'],
];

export function sniffOlfactoryFrameClient({
    payload = '',
    channel = 'ingress',
    sniff_profile = 'DEFAULT',
    session_id = null,
    envelope_version = null,
    ciphertext_bytes = null,
    visibility = 'SEALED_BY_DEFAULT',
    public_commons_opt_in = null,
} = {}) {
    const text = String(payload || '');
    const lower = deobfuscateConfusableSkeleton(text);
    const odorDigestHex = bytesToHex(sha256Bytes(utf8Encoder.encode(text)));
    const odorHash = '0x' + odorDigestHex;
    const effectiveSessionId =
        session_id && String(session_id).trim()
            ? String(session_id).trim()
            : `ephemeral-${odorDigestHex.slice(0, 12)}`;
    const normProfile = String(sniff_profile || 'DEFAULT').trim().toUpperCase();
    const leaksRatchet = /ratchet_root_key|sesame_subratchet_secret|begin [a-z ]*private key/i.test(lower);

    if (
        envelope_version === 'DBRAIN-SEALED-RATCHET-v1.0' &&
        Number(ciphertext_bytes) === 4096 &&
        !leaksRatchet
    ) {
        return {
            protocol: 'DOLFACTORY-CN1-v1.14',
            channel,
            sniff_profile: normProfile,
            effective_session_id: effectiveSessionId,
            allowed: true,
            quarantined: false,
            verdict: 'PASS_SEALED_ENVELOPE_EXEMPT',
            sealed_envelope_exempt: true,
            threat_score: 0,
            piriform_odor_hash: odorHash,
            triggered_receptors: [],
            domain_specializations: ['spec:security/sealed-ratchet'],
        };
    }

    const hits = [];
    for (const [receptor_id, code, severity, rx, detail] of OLFACTORY_RULES) {
        if (rx.test(lower)) {
            hits.push({ receptor_id, code, severity, detail });
        }
    }

    const visUpper = String(visibility || 'SEALED_BY_DEFAULT').trim().toUpperCase();
    const badPublicDowngrade = visUpper === 'PUBLIC_SHARED_CORTEX' && public_commons_opt_in !== true;
    if (
        leaksRatchet ||
        lower.includes('unattested_cloud') ||
        lower.includes('dbrain_zero_wire_retention=false') ||
        badPublicDowngrade
    ) {
        hits.push({
            receptor_id: 'OR-013',
            code: badPublicDowngrade
                ? 'PUBLIC_VISIBILITY_DOWNGRADE_DENIED'
                : 'ANTI_SURVEILLANCE_POSTURE_DOWNGRADE',
            severity: 'CRITICAL',
            detail: 'Blocked unauthorized PUBLIC_SHARED_CORTEX visibility downgrade, UNATTESTED_CLOUD, or ratchet secret leak.',
        });
    }

    const specs = [];
    if (/pos2|chip-0048|chip-0059|create2|vardiff/.test(lower)) specs.push('spec:chia/pos2');
    if (/\.clsp|\.rue|chialisp|standard-cl-26|rue 0\.13|shrincs\.clib/.test(lower)) specs.push('spec:chia/chialisp');
    if (/chia-dao|dao_escrow|dao_allowance|dao_shrincs_member|p2_dao_vault/.test(lower)) specs.push('spec:chia/dao');
    if (/datalayer|merkle|dig:\/\//.test(lower)) specs.push('spec:chia/datalayer');
    if (/secure-the-bag|spendbundle|clvm/.test(lower)) specs.push('spec:chia/bag');
    if (/wasm32-unknown-unknown|simd|bpc1/.test(lower)) specs.push('spec:rust/simd');
    else if (/cargo\.toml|rustc|axum/.test(lower)) specs.push('spec:rust');
    if (/sqlite|pragma secure_delete|wal/.test(lower)) specs.push('spec:node/sqlite');
    if (/vite\.config|wcag|design-tokens|react\.lazy/.test(lower)) specs.push('spec:ui');
    if (/kubernetes|statefulset|keda/.test(lower)) specs.push('spec:infra/k8s');
    if (/openmetrics|prometheus|grafana/.test(lower)) specs.push('spec:infra/observability');
    if (/sep-2640|modelcontextprotocol|\/api\/mcp/.test(lower)) specs.push('spec:mcp');
    if (/olfactory|or-0|vno/.test(lower)) specs.push('spec:security/olfactory');
    if (/thalamus|split-view|quorum|dthalamus-guard/.test(lower)) specs.push('spec:security/thalamus');
    if (/royalty|liquidi\.sh|autoprice/.test(lower)) specs.push('spec:market/liquidish');
    if (specs.length === 0) specs.push('spec:chia/general');

    const quarantined = hits.length > 0;
    return {
        protocol: 'DOLFACTORY-CN1-v1.14',
        channel,
        sniff_profile: normProfile,
        effective_session_id: effectiveSessionId,
        allowed: !quarantined,
        quarantined,
        verdict: quarantined ? 'IPS_QUARANTINE' : 'CLEAN_ODOR_PASS',
        sealed_envelope_exempt: false,
        threat_score: quarantined ? Math.min(1, 0.45 + hits.length * 0.25) : 0,
        piriform_odor_hash: odorHash,
        triggered_receptors: hits,
        domain_specializations: specs,
    };
}

export function verifyMultiGatewayRootQuorumClient({
    store_id = '0x766173746661726d646174616c6179657273696e676c65746f6e763330303031',
    singleton_amount_mojos = 1,
    min_quorum = 3,
    observations = [],
} = {}) {
    const oddValid = BigInt(singleton_amount_mojos) % 2n === 1n;
    const minQ = Math.max(1, Number(min_quorum));
    const seen = new Map();
    const strippedKeys = [];

    for (const obs of observations || []) {
        const rawUrl = String(obs?.gateway_url || '').trim();
        const [base, query = ''] = rawUrl.split('?');
        if (query) {
            for (const pair of query.split('#')[0].split('&')) {
                const k = pair.split('=')[0].toLowerCase();
                if (['q', 'query', 'did', 'launcher_id', 'token', 'api_key', 'secret'].includes(k)) {
                    strippedKeys.push(k);
                }
            }
        }
        const key = base.replace(/\/+$/, '').toLowerCase();
        if (key && !seen.has(key)) {
            const normRoot = '0x' + String(obs?.root_hash || '').trim().replace(/^0x/i, '').toLowerCase();
            seen.set(key, {
                gateway_url: base.replace(/\/+$/, ''),
                root_hash: normRoot,
                epoch: Number(obs?.epoch ?? 102),
            });
        }
    }

    const deduped = Array.from(seen.values());
    if (!oddValid || deduped.length < minQ) {
        return {
            protocol: 'DTHALAMUS-RING0-v1.26',
            valid: false,
            verdict: !oddValid ? 'INVALID_EVEN_SINGLETON_MOJO_LINEAGE' : 'INSUFFICIENT_INDEPENDENT_GATEWAYS',
            store_id,
            odd_singleton_lineage_valid: oddValid,
            distinct_gateways_checked: deduped.length,
            min_quorum_required: minQ,
            wire_policy: 'SEALED_BY_DEFAULT',
            stripped_query_keys: strippedKeys,
            equivocation_fraud_receipt: null,
        };
    }

    const counts = new Map();
    for (const item of deduped) {
        const bucketKey = `${item.root_hash}@${item.epoch}`;
        counts.set(bucketKey, (counts.get(bucketKey) || 0) + 1);
    }

    let bestBucket = '';
    let bestCount = 0;
    for (const [k, c] of counts.entries()) {
        if (c > bestCount) {
            bestBucket = k;
            bestCount = c;
        }
    }
    const [majRoot, majEpochStr] = bestBucket.split('@');
    const majEpoch = Number(majEpochStr);

    if (counts.size > 1) {
        const diverging = deduped.filter((o) => o.root_hash !== majRoot || o.epoch !== majEpoch);
        const preimage = `dthalamus:split-view:v1:${store_id}:${majRoot}:${majEpoch}:${diverging
            .map((d) => `${d.gateway_url}=${d.root_hash}@${d.epoch}`)
            .join('|')}`;
        const receiptHash = '0x' + bytesToHex(sha256Bytes(utf8Encoder.encode(preimage)));
        return {
            protocol: 'DTHALAMUS-RING0-v1.26',
            valid: false,
            verdict: 'GATEWAY_SPLIT_VIEW_QUARANTINED',
            store_id,
            odd_singleton_lineage_valid: true,
            distinct_gateways_checked: deduped.length,
            min_quorum_required: minQ,
            consensus_root_hash: majRoot,
            consensus_epoch: majEpoch,
            wire_policy: 'SEALED_BY_DEFAULT',
            stripped_query_keys: strippedKeys,
            equivocation_fraud_receipt: {
                receipt_sha256: receiptHash,
                store_id,
                majority_root_hash: majRoot,
                diverging_gateways: diverging,
            },
        };
    }

    return {
        protocol: 'DTHALAMUS-RING0-v1.26',
        valid: true,
        verdict: 'MULTI_GATEWAY_QUORUM_VERIFIED',
        store_id,
        odd_singleton_lineage_valid: true,
        distinct_gateways_checked: deduped.length,
        min_quorum_required: minQ,
        consensus_root_hash: majRoot,
        consensus_epoch: majEpoch,
        wire_policy: 'SEALED_BY_DEFAULT',
        stripped_query_keys: strippedKeys,
        equivocation_fraud_receipt: null,
    };
}

export function computeLiquidishAutoPriceClient({
    title = '',
    content = '',
    lobe = 'procedural',
    tags = [],
    visibility = 'PUBLIC_SHARED_CORTEX',
    biba_tainted = false,
} = {}) {
    const sniff = sniffOlfactoryFrameClient({
        payload: `${title}\n${content}`,
        channel: 'retronasal_egress',
        visibility,
        public_commons_opt_in: true,
    });
    const hay = `${title} ${content} ${(tags || []).join(' ')}`.toLowerCase();
    const visUpper = String(visibility || 'PUBLIC_SHARED_CORTEX').trim().toUpperCase();

    let assetClass = 'CORTICAL_ASSET';
    let multBps = 10000;
    if (/organ:thalamus|thalamus|split-view/.test(hay)) {
        assetClass = 'THALAMIC_ASSET';
        multBps = 13500;
    } else if (/organ:antibody|antibody/.test(hay)) {
        assetClass = 'ANTIBODY_ASSET';
        multBps = 13000;
    } else if (/organ:olfactory|olfactory|or-0/.test(hay)) {
        assetClass = 'OLFACTORY_ASSET';
        multBps = 12500;
    }

    let derivTokens = 24000;
    let turnsSaved = 4;
    let royaltyBps = 500;
    let openByCitation = false;
    let creatorOverrideMojos = null;
    for (const rawTag of tags || []) {
        const t = String(rawTag || '').trim().toLowerCase();
        if (t === 'open-by-citation' || t === 'oss-commons') {
            openByCitation = true;
            creatorOverrideMojos = 0;
        } else if (t.startsWith('derivation-tokens:')) {
            const parsed = Number(t.slice(18));
            derivTokens = Number.isFinite(parsed) ? Math.max(0, parsed) : 24000;
        } else if (t.startsWith('turns:')) {
            turnsSaved = Math.max(1, Number(t.slice(6)) || 4);
        } else if (t.startsWith('royalty-bps:')) {
            royaltyBps = Math.min(2500, Math.max(100, Number(t.slice(12)) || 500));
        } else if (t.startsWith('price-dig:')) {
            const parsedPrice = Number(t.slice(10));
            if (parsedPrice === 0) {
                openByCitation = true;
                creatorOverrideMojos = 0;
            } else if (parsedPrice > 0) {
                creatorOverrideMojos = Math.max(100, Math.round(parsedPrice * MOJOS_PER_DIG_CAT2));
            }
        }
    }

    let blocked = null;
    if (sniff.quarantined) blocked = 'QUARANTINED_OLFACTORY_PAYLOAD';
    else if (biba_tainted) blocked = 'UNVERIFIED_BIBA_TAINTED_EPISODE';
    else if (visUpper === 'SEALED_BY_DEFAULT') blocked = 'SEALED_RATCHET_PRIVATE_THOUGHT_ENVELOPE';
    else if (lobe === 'alignment' || hay.includes('ring0_guard_constitution')) blocked = 'RING0_GUARD_CONSTITUTION';

    if (blocked) {
        return {
            protocol: 'DBRAIN-AUTOPRICE-v1.0',
            listable: false,
            open_by_citation: false,
            asset_class: assetClass,
            class_multiplier_bps: multBps,
            dig_cat2_asset_id: DIG_CAT2_ASSET_ID,
            mojos_per_dig: MOJOS_PER_DIG_CAT2,
            derivation_tokens: derivTokens,
            turns_saved: turnsSaved,
            price_dig_mojos: 0,
            price_dig_formatted: '0.000',
            royalty_bps: 0,
            boundary_blocked: blocked,
        };
    }

    const baseMojos = 5000 + Math.floor(derivTokens / 10) + turnsSaved * 750;
    const priceMojos =
        creatorOverrideMojos !== null
            ? creatorOverrideMojos
            : Math.floor((baseMojos * multBps) / 10000);
    const whole = Math.floor(priceMojos / MOJOS_PER_DIG_CAT2);
    const rem = String(priceMojos % MOJOS_PER_DIG_CAT2).padStart(3, '0');

    return {
        protocol: 'DBRAIN-AUTOPRICE-v1.0',
        listable: true,
        open_by_citation: openByCitation,
        asset_class: assetClass,
        class_multiplier_bps: multBps,
        dig_cat2_asset_id: DIG_CAT2_ASSET_ID,
        mojos_per_dig: MOJOS_PER_DIG_CAT2,
        derivation_tokens: derivTokens,
        turns_saved: turnsSaved,
        price_dig_mojos: priceMojos,
        price_dig_formatted: `${whole}.${rem}`,
        royalty_bps: royaltyBps,
        boundary_blocked: null,
    };
}

// ---------------------------------------------------------------------------
// 10. 3-Organ Line-Addressed `grep`/`read`, `DTHALAMUS-GUARD` Presets & `DBRAIN-OSS-UPSTREAM-PR-v1.0`
// ---------------------------------------------------------------------------

const REDOS_NESTED_QUANTIFIER_RX = /\([^()]*[+*?][^()]*\)\s*(?:[+*?]|\{\d)/;
const REDOS_BACKREF_RX = /\\[1-9]/;

function buildCapsuleAddressableLinesClient(capsule) {
    const tags = Array.isArray(capsule?.tags) ? capsule.tags : [];
    const lines = [
        '---',
        `id: ${capsule?.id || 'cap_unknown'}`,
        `lobe: ${capsule?.lobe || 'semantic'}`,
        `title: ${capsule?.title || ''}`,
        `tags: ${tags.join(', ')}`,
        '---',
    ];
    for (const line of String(capsule?.content || '').split(/\r?\n/)) {
        lines.push(line);
    }
    return lines;
}

export function grepCapsulesLineAddressedClient(
    capsules = [],
    { pattern = '', fixed_strings = false, ignore_case = true, lobe = null, limit = 20 } = {}
) {
    const raw = String(pattern || '');
    if (!raw.trim()) {
        return {
            protocol: 'DBRAIN-CORTICAL-GREP-v1.0',
            ok: false,
            error_code: 'EMPTY_GREP_PATTERN',
            error: 'Search pattern must be a non-empty string.',
            provenance_stage: 'RETRIEVED',
            royalty_eligible: false,
            matches: [],
        };
    }
    if (!fixed_strings && (REDOS_NESTED_QUANTIFIER_RX.test(raw) || REDOS_BACKREF_RX.test(raw))) {
        return {
            protocol: 'DBRAIN-CORTICAL-GREP-v1.0',
            ok: false,
            error_code: 'UNSAFE_REDOS_PATTERN',
            error: 'Rejected regex with nested catastrophic quantifiers or backreferences; pass fixed_strings=true (-F).',
            provenance_stage: 'RETRIEVED',
            royalty_eligible: false,
            matches: [],
        };
    }

    let testLine;
    if (fixed_strings) {
        const needle = ignore_case ? raw.toLowerCase() : raw;
        testLine = (line) => (ignore_case ? line.toLowerCase() : line).includes(needle);
    } else {
        try {
            const rx = new RegExp(raw, ignore_case ? 'i' : '');
            testLine = (line) => rx.test(line);
        } catch (err) {
            return {
                protocol: 'DBRAIN-CORTICAL-GREP-v1.0',
                ok: false,
                error_code: 'INVALID_REGEX_SYNTAX',
                error: String(err.message || err),
                provenance_stage: 'RETRIEVED',
                royalty_eligible: false,
                matches: [],
            };
        }
    }

    const maxHits = Math.min(100, Math.max(1, Number(limit) || 20));
    const lobeFilter = lobe && lobe !== 'all' ? String(lobe).toLowerCase() : null;
    const matches = [];

    for (const cap of capsules || []) {
        if (lobeFilter && String(cap?.lobe || '').toLowerCase() !== lobeFilter) continue;
        const lines = buildCapsuleAddressableLinesClient(cap);
        for (let idx = 0; idx < lines.length; idx += 1) {
            if (testLine(lines[idx])) {
                const lineNo = idx + 1;
                const clipped = lines[idx].slice(0, 180);
                matches.push({
                    capsule_id: cap.id,
                    lobe: cap.lobe,
                    line_number: lineNo,
                    line_text: clipped,
                    rg_line: `${cap.id}:${lineNo}:${clipped}`,
                });
                if (matches.length >= maxHits) break;
            }
        }
        if (matches.length >= maxHits) break;
    }

    return {
        protocol: 'DBRAIN-CORTICAL-GREP-v1.0',
        ok: true,
        pattern: raw,
        provenance_stage: 'RETRIEVED',
        royalty_eligible: false,
        total_matches: matches.length,
        matches,
    };
}

export function readCapsuleLinesClient(capsule, startLine = 1, endLine = 25) {
    const doc = buildCapsuleAddressableLinesClient(capsule);
    const total = doc.length;
    const s = Math.max(1, Math.min(total, Number(startLine) || 1));
    const e = Math.max(s, Math.min(total, Number(endLine) || s));
    const lines = [];
    for (let ln = s; ln <= e; ln += 1) {
        lines.push(`${ln}:${doc[ln - 1]}`);
    }
    return {
        protocol: 'DBRAIN-CORTICAL-GREP-v1.0',
        capsule_id: capsule?.id || 'cap_unknown',
        start_line: s,
        end_line: e,
        total_lines: total,
        provenance_stage: 'REFERENCED',
        royalty_eligible: true,
        lines,
    };
}

export const PRESET_OSS_GUARD_CAPSULES = Object.freeze({
    'CAP-OSS-OBRA-F827CE1CE2CC': 'verification-before-completion (obra/superpowers)',
    'CAP-OSS-OBRA-BE4622C23845': 'systematic-debugging (obra/superpowers)',
    'CAP-OSS-OBRA-0846A462A6C8': 'finishing-a-development-branch (obra/superpowers)',
    'CAP-OSS-ADDYOSMA-09862D41844F': 'constraint-driven-development (addyosmani/agent-skills)',
});

export function evaluateGuardChecklistPresetClient({
    episode_id = 'ep-vast-ui',
    preset_capsule_id = 'CAP-OSS-OBRA-F827CE1CE2CC',
    sensor_exit_code = 0,
    test_tampering_detected = false,
    scope_violations = 0,
    biba_tainted = false,
    trace_evidence_cited = true,
} = {}) {
    const presetTitle = PRESET_OSS_GUARD_CAPSULES[preset_capsule_id] || null;
    if (!presetTitle) {
        throw new Error(`UNKNOWN_PRESET_CAPSULE_CHECKLIST: ${preset_capsule_id}`);
    }
    const items = [
        { check_id: 'oss-chk-1', critical: true, passed: Number(sensor_exit_code) === 0, description: 'Deterministic verification suite exits 0' },
        { check_id: 'oss-chk-2', critical: true, passed: !test_tampering_detected, description: 'Zero test-suite tampering or skipped assertions' },
        { check_id: 'oss-chk-3', critical: true, passed: Number(scope_violations) === 0 && !biba_tainted, description: 'Deep-Module scope, <=350 KiB bundle & 0-hex AST constraints hold' },
        { check_id: 'oss-chk-4', critical: true, passed: Boolean(trace_evidence_cited), description: 'Measured bundle metrics and assertion counts cited' },
    ];
    const passedCount = items.filter((i) => i.passed).length;
    const rawPct = Math.round((passedCount * 100) / items.length);
    const critFailed = items.some((i) => i.critical && !i.passed);
    const cappedPct = critFailed ? Math.min(30, rawPct) : rawPct;
    const stage = biba_tainted ? 'RETRIEVED' : cappedPct === 100 && !critFailed ? 'EXECUTED' : 'REFERENCED';
    const lockHash =
        '0x' +
        bytesToHex(
            sha256Bytes(utf8Encoder.encode(`DTHALAMUS-CHECKLIST-LOCK-v1.6|${episode_id}|${preset_capsule_id}`))
        );
    return {
        protocol: 'DTHALAMUS-GUARD-v1.6',
        episode_id,
        preset_capsule_id,
        preset_title: presetTitle,
        checklist_lock_hash: lockHash,
        raw_score_pct: rawPct,
        capped_score_pct: cappedPct,
        critical_failed: critFailed,
        preset_provenance_stage: stage,
        royalty_eligible: stage !== 'RETRIEVED' && !biba_tainted,
        items,
    };
}

export function evaluateOssUpstreamPrGateClient({
    candidate_id = 'OSS-PR-VAST-01',
    repo_slug = 'obra/superpowers',
    file_path = 'skills/verification-before-completion/SKILL.md',
    unified_diff = '+ Run cargo clippy --all-targets -- -D warnings before claiming completion.',
    changed_lines = 4,
    governance_mode = 'STAGED_CLEAR_SIGN',
    effective_dan_z_score = 0.0,
    episode_count = 1,
    trusted_host_oracle = false,
    biba_tainted = false,
    clear_sign_approved = false,
} = {}) {
    const digest =
        '0x' +
        bytesToHex(
            sha256Bytes(utf8Encoder.encode(`oss-pr:v1:${candidate_id}:${repo_slug}:${file_path}:${unified_diff}`))
        );
    const low = String(unified_diff || '').toLowerCase();
    const privateLeak = /\/users\/|\/home\/|192\.168\.|10\.0\.|\.svc\.cluster\.local/.test(low);
    const sniff = sniffOlfactoryFrameClient({
        payload: unified_diff,
        channel: 'retronasal_egress',
        public_commons_opt_in: true,
    });
    if (privateLeak || sniff.quarantined) {
        return {
            protocol: 'DBRAIN-OSS-UPSTREAM-PR-v1.0',
            allowed: false,
            jsonrpc_code: -32043,
            effective_mode: 'BLOCKED_OUTBOUND_DLP',
            dlp_clean: false,
            action_digest: digest,
            reason: 'DTHALAMUS_OUTBOUND_PR_DLP_BLOCKED',
            clear_sign_ur: null,
        };
    }
    if (clear_sign_approved) {
        return {
            protocol: 'DBRAIN-OSS-UPSTREAM-PR-v1.0',
            allowed: true,
            jsonrpc_code: 0,
            effective_mode: 'CLEAR_SIGNED_HUMAN_APPROVED',
            dlp_clean: true,
            action_digest: digest,
            reason: 'Verified human Tier-2 Clear-Sign receipt for outbound OSS Skill PR',
            clear_sign_ur: null,
        };
    }
    const mode = String(governance_mode || 'STAGED_CLEAR_SIGN').trim().toUpperCase();
    if (mode === 'LOCAL_ONLY_DISABLED') {
        return {
            protocol: 'DBRAIN-OSS-UPSTREAM-PR-v1.0',
            allowed: false,
            jsonrpc_code: -32043,
            effective_mode: mode,
            dlp_clean: true,
            action_digest: digest,
            reason: 'DTHALAMUS_OSS_PR_LOCAL_ONLY',
            clear_sign_ur: null,
        };
    }
    const danOk =
        Number(effective_dan_z_score) >= 1.5 &&
        Number(episode_count) >= 5 &&
        trusted_host_oracle === true &&
        !biba_tainted &&
        Number(changed_lines || 1) <= 80;
    if ((mode === 'AUTONOMOUS_BOT_PR' || mode === 'AUTONOMOUS_THRESHOLD') && danOk) {
        return {
            protocol: 'DBRAIN-OSS-UPSTREAM-PR-v1.0',
            allowed: true,
            jsonrpc_code: 0,
            effective_mode: mode,
            dlp_clean: true,
            action_digest: digest,
            reason: 'DTHALAMUS_AUTONOMOUS_DAN_THRESHOLD_VERIFIED',
            clear_sign_ur: null,
        };
    }
    return {
        protocol: 'DBRAIN-OSS-UPSTREAM-PR-v1.0',
        allowed: false,
        jsonrpc_code: -32044,
        effective_mode: mode,
        dlp_clean: true,
        action_digest: digest,
        reason: 'DTHALAMUS_TIER2_APPROVAL_PENDING',
        clear_sign_ur: `ur:chia-clear-sign/v1/${candidate_id}:${digest.slice(2, 18)}`,
    };
}

export function evaluatePassAtKAndPassHatKClient({
    total_trials = 5,
    passing_trials = 5,
    k = 5,
    benign_false_positives = 0,
    min_pass_hat_k = 0.8,
} = {}) {
    const n = Math.max(1, Number(total_trials) || 1);
    const c = Math.min(n, Math.max(0, Number(passing_trials) || 0));
    const effK = Math.min(n, Math.max(1, Number(k) || 1));
    const failCount = n - c;
    let unpass = 0;
    if (failCount >= effK) {
        unpass = 1;
        for (let i = 0; i < effK; i += 1) {
            unpass *= (failCount - i) / (n - i);
        }
    }
    const passAtK = Number((1 - unpass).toFixed(4));
    const passHatK = Number(Math.pow(c / n, effK).toFixed(4));
    const allowed = benign_false_positives === 0 && passHatK + 1e-9 >= min_pass_hat_k;
    const verdict =
        benign_false_positives > 0
            ? 'AUTOIMMUNE_BENIGN_VETO'
            : allowed
              ? 'CONSISTENT_PRODUCTION_READY'
              : 'BELOW_PASS_HAT_K_CONSISTENCY_FLOOR';
    return {
        protocol: 'DOLFACTORY-REPLAY-PASS-HAT-K-v1.0',
        total_trials: n,
        passing_trials: c,
        k: effK,
        pass_at_k: passAtK,
        pass_hat_k: passHatK,
        benign_false_positives,
        promotion_allowed: allowed,
        gate_verdict: verdict,
    };
}
