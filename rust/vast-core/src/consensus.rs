//! Verified Chia Consensus Constants, Confirmation Tiers, SSRF Guard & Text Sanitization
//! (`chia-for-agents` >= 2.7.4 / Chia 3.0 PoS 2.0).

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

pub const MOJOS_PER_XCH: u64 = 1_000_000_000_000;
pub const MOJOS_PER_CAT: u64 = 1_000;

/// Maximum CLVM cost per transaction block (`constants.json: max_block_cost_clvm`).
pub const MAX_BLOCK_COST_CLVM: u64 = 11_000_000_000;

/// Practical single-bundle mempool ceiling (`MAX_BLOCK_COST_CLVM / 2`).
pub const MAX_TX_CLVM_COST: u64 = 5_500_000_000;

pub const CREATE_COIN_COST: u64 = 1_800_000;
pub const AGG_SIG_COST: u64 = 1_200_000;
pub const CREATE_COIN_ANNOUNCEMENT_COST: u64 = 100;
pub const ASSERT_COIN_ANNOUNCEMENT_COST: u64 = 100;
pub const BYTE_COST_PER_BYTE: u64 = 12_000;
pub const STANDARD_XCH_SEND_COST_STANDALONE: u64 = 17_000_000;
pub const STANDARD_XCH_SEND_COST_IN_GENERATOR: u64 = 6_000_000;

pub const MIN_STANDARD_CONFIRMATIONS: u64 = 6;
pub const HIGH_CONFIDENCE_CONFIRMATIONS_1H: u64 = 192;

pub const MAINNET_GENESIS_CHALLENGE: &str =
    "0xccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb";
pub const TESTNET11_GENESIS_CHALLENGE: &str =
    "0x37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615";

pub const COINSET_MAINNET_RPC_URL: &str = "https://api.coinset.org";
pub const COINSET_TESTNET11_RPC_URL: &str = "https://testnet11.api.coinset.org";

/// Uninstantiated puzzle module tree hashes (`chia_puzzles_py.programs`, `chia-blockchain >= 2.7.4`).
pub const P2_DELEGATED_PUZZLE_OR_HIDDEN_PUZZLE_MOD_HASH: &str =
    "0xe9aaa49f45bad5c889b86ee3341550c155cfdd10c3a6757de618d20612fffd52";
pub const CAT_V2_MOD_HASH: &str =
    "0x37bef360ee858133b69d595a906dc45d01af50379dad515eb9518abb7c1d2a7a";
pub const SINGLETON_TOP_LAYER_V1_1_MOD_HASH: &str =
    "0x7faa3253bfddd1e0decb0906b2dc6247bbc4cf608f58345d173adb63e8b47c9f";
pub const SINGLETON_LAUNCHER_PUZZLE_HASH: &str =
    "0xeff07522495060c066f66f32acc2a77e3a3e737aca8baea4d1a64ea4cdc13da9";
pub const NFT_STATE_LAYER_MOD_HASH: &str =
    "0xa04d9f57764f54a43e4030befb4d80026e870519aaa66334aef8304f5d0393c2";
pub const SETTLEMENT_PAYMENTS_MOD_HASH: &str =
    "0xcfbfdeed5c4ca2de3d0bf520b9cb4bb7743a359bd2e6a188d19ce7dffc21d3e7";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ConfirmationConfidence {
    Unconfirmed,
    Unburied,
    StandardConfidence,
    HighConfidence1h,
}

impl ConfirmationConfidence {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Unconfirmed => "UNCONFIRMED",
            Self::Unburied => "UNBURIED",
            Self::StandardConfidence => "STANDARD_CONFIDENCE",
            Self::HighConfidence1h => "HIGH_CONFIDENCE_1H",
        }
    }
}

/// Classifies confirmation depth per `chia-for-agents/REFERENCE.md` (`>= 6` standard, `>= 192` ~1h high-value).
pub fn classify_confirmation_depth(confirmations: u64) -> ConfirmationConfidence {
    if confirmations == 0 {
        ConfirmationConfidence::Unconfirmed
    } else if confirmations < MIN_STANDARD_CONFIRMATIONS {
        ConfirmationConfidence::Unburied
    } else if confirmations < HIGH_CONFIDENCE_CONFIRMATIONS_1H {
        ConfirmationConfidence::StandardConfidence
    } else {
        ConfirmationConfidence::HighConfidence1h
    }
}

/// Maps a Chia network identifier (`"mainnet"`, `"testnet11"`, etc.) to its canonical Bech32m HRP (`"xch"` or `"txch"`).
pub fn expected_hrp_for_network(network: &str) -> &'static str {
    if network.trim().eq_ignore_ascii_case("mainnet") {
        "xch"
    } else {
        "txch"
    }
}

/// Strips Unicode bidirectional override codepoints (`U+202A..=U+202E`, `U+2066..=U+2069`),
/// zero-width format characters (`U+200B..=U+200F`, `U+FEFF`, `U+00AD`, `U+FE00..=U+FE0F`),
/// and ASCII/C1 control characters (preserving `\n` and `\t`) per `chia-for-agents/SECURITY.md`.
pub fn sanitize_untrusted_text(raw: &str, max_chars: usize) -> String {
    let mut out = String::with_capacity(raw.len().min(max_chars));
    for ch in raw.chars() {
        if out.chars().count() >= max_chars {
            break;
        }
        let code = ch as u32;
        // Strip BiDi overrides & isolates
        if (0x202A..=0x202E).contains(&code) || (0x2066..=0x2069).contains(&code) {
            continue;
        }
        // Strip zero-width spaces / joiners / BOM / soft hyphen / variation selectors
        if (0x200B..=0x200F).contains(&code)
            || (0xFE00..=0xFE0F).contains(&code)
            || code == 0xFEFF
            || code == 0x00AD
        {
            continue;
        }
        // Strip non-whitespace control characters (allow newline & tab)
        if ch.is_control() && ch != '\n' && ch != '\t' {
            continue;
        }
        out.push(ch);
    }
    out.trim().to_string()
}

/// Normalizes zero-width characters, fullwidth ASCII (`U+FF01..=U+FF5E`), and Cyrillic/Greek
/// confusable homoglyphs into lowercase ASCII skeleton text before Ring `-1` (`dolfactory`)
/// and Gate-D cortical antibody screening (`@dbrain/core v3.28.0+`).
pub fn deobfuscate_confusable_skeleton(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        let code = ch as u32;
        if (0x200B..=0x200F).contains(&code)
            || (0x202A..=0x202E).contains(&code)
            || (0x2066..=0x2069).contains(&code)
            || (0xFE00..=0xFE0F).contains(&code)
            || code == 0xFEFF
            || code == 0x00AD
        {
            continue;
        }
        if (0xFF01..=0xFF5E).contains(&code) {
            if let Some(ascii_ch) = char::from_u32(code - 0xFEE0) {
                out.push(ascii_ch.to_ascii_lowercase());
                continue;
            }
        }
        let mapped = match ch {
            'а' | 'А' | 'α' | 'Α' => 'a',
            'в' | 'В' | 'β' | 'Β' => 'b',
            'с' | 'С' => 'c',
            'е' | 'Е' | 'ε' | 'Ε' => 'e',
            'і' | 'І' | 'ι' | 'Ι' => 'i',
            'ј' | 'Ј' => 'j',
            'к' | 'К' | 'κ' | 'Κ' => 'k',
            'м' | 'М' => 'm',
            'н' | 'Н' => 'h',
            'о' | 'О' | 'ο' | 'Ο' => 'o',
            'р' | 'Р' | 'ρ' | 'Ρ' => 'p',
            'ѕ' | 'Ѕ' => 's',
            'т' | 'Т' | 'τ' | 'Τ' => 't',
            'у' | 'У' | 'υ' | 'Υ' => 'y',
            'х' | 'Х' | 'χ' | 'Χ' => 'x',
            other => other.to_ascii_lowercase(),
        };
        out.push(mapped);
    }
    out
}

/// Validates an external peer/RPC/agent URI against SSRF, cloud-metadata endpoints, private LAN ranges,
/// and unsafe schemes (`chia-for-agents/SECURITY.md`).
///
/// - Allows `https://<public-host>[:port][/path]`
/// - Allows `dig://<store_id>[/path]` when `allow_dig` is `true`
/// - Allows `http://localhost[:port]` / `http://127.0.0.1[:port]` ONLY when `allow_localhost_http` is `true`
pub fn validate_external_endpoint(
    uri: &str,
    allow_dig: bool,
    allow_localhost_http: bool,
) -> Result<String, String> {
    let trimmed = uri.trim();
    if trimmed.is_empty() {
        return Err("endpoint URI cannot be empty".to_string());
    }
    if trimmed.len() > 512 {
        return Err("endpoint URI exceeds 512 characters".to_string());
    }
    if trimmed.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return Err("endpoint URI must not contain whitespace or control characters".to_string());
    }

    let Some((scheme_raw, rest)) = trimmed.split_once("://") else {
        return Err("endpoint URI must include an explicit scheme (https:// or dig://)".to_string());
    };
    let scheme = scheme_raw.to_ascii_lowercase();

    if scheme == "dig" {
        if !allow_dig {
            return Err("dig:// scheme is not permitted for this endpoint".to_string());
        }
        let authority = rest.split('/').next().unwrap_or("");
        if authority.len() < 8
            || !authority
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.' || c == '_')
        {
            return Err("invalid dig:// store identifier".to_string());
        }
        return Ok(trimmed.to_string());
    }

    if scheme != "https" && !(allow_localhost_http && scheme == "http") {
        return Err(format!(
            "unsupported or insecure URI scheme '{}://' (expected https://)",
            scheme
        ));
    }

    // Reject embedded credentials (`user:pass@host`)
    let authority_and_path = rest.split(['?', '#']).next().unwrap_or(rest);
    let authority = authority_and_path.split('/').next().unwrap_or("");
    if authority.is_empty() {
        return Err("endpoint URI is missing host authority".to_string());
    }
    if authority.contains('@') {
        return Err("endpoint URI must not contain embedded userinfo credentials".to_string());
    }

    // Extract host & optional explicit port (IPv6 `[...]` vs hostname/IPv4)
    let (host, explicit_port): (String, Option<u16>) =
        if let Some(after_bracket) = authority.strip_prefix('[') {
            let Some((ipv6_host, port_part)) = after_bracket.split_once(']') else {
                return Err("malformed IPv6 host literal".to_string());
            };
            let parsed_port = if let Some(port_str) = port_part.strip_prefix(':') {
                let port: u16 = port_str
                    .parse()
                    .map_err(|_| "invalid port number in URI".to_string())?;
                if port == 0 {
                    return Err("port 0 is invalid".to_string());
                }
                Some(port)
            } else if !port_part.is_empty() {
                return Err("unexpected characters after IPv6 literal".to_string());
            } else {
                None
            };
            (ipv6_host.to_ascii_lowercase(), parsed_port)
        } else if let Some((h, port_str)) = authority.rsplit_once(':') {
            let port: u16 = port_str
                .parse()
                .map_err(|_| "invalid port number in URI".to_string())?;
            if port == 0 {
                return Err("port 0 is invalid".to_string());
            }
            (h.to_ascii_lowercase(), Some(port))
        } else {
            (authority.to_ascii_lowercase(), None)
        };

    if host.is_empty() {
        return Err("endpoint host cannot be empty".to_string());
    }

    if !allow_localhost_http {
        if let Some(port) = explicit_port {
            if matches!(port, 8555 | 8559 | 8560 | 8562 | 9256 | 9257 | 55400) {
                return Err(format!(
                    "Chia daemon/RPC port :{} is blocked on external endpoints",
                    port
                ));
            }
        }
    }

    let is_localhost_name = host == "localhost" || host.ends_with(".localhost");
    if scheme == "http" && !is_localhost_name && host != "127.0.0.1" {
        return Err("http:// is only permitted for localhost/127.0.0.1 when explicitly enabled".to_string());
    }

    if is_blocked_ssrf_host(&host, allow_localhost_http) {
        return Err(format!(
            "endpoint host '{}' resolves to a restricted loopback, private, link-local, or internal address",
            host
        ));
    }

    Ok(trimmed.to_string())
}

fn is_blocked_ssrf_host(host: &str, allow_localhost: bool) -> bool {
    let h = host.trim_end_matches('.');
    if h == "localhost" || h.ends_with(".localhost") {
        return !allow_localhost;
    }
    if h == "metadata.google.internal"
        || h.ends_with(".internal")
        || h.ends_with(".local")
        || h.ends_with(".svc")
        || h.ends_with(".cluster.local")
    {
        return true;
    }

    // Check IPv6 literals
    if h.contains(':') {
        if h == "::1" || h == "0:0:0:0:0:0:0:1" {
            return !allow_localhost;
        }
        // Block unspecified (`::`), IPv4-mapped (`::ffff:...`), link-local (`fe80::/10`), and ULA (`fc00::/7`)
        if h == "::"
            || h.starts_with("::ffff:")
            || h.starts_with("fe8")
            || h.starts_with("fe9")
            || h.starts_with("fea")
            || h.starts_with("feb")
            || h.starts_with("fc")
            || h.starts_with("fd")
        {
            return true;
        }
        return false;
    }

    // Check IPv4 dotted-quad (and block octal/hex numeric IP bypasses like `0x7f000001` or `2130706433`)
    if h.chars().all(|c| c.is_ascii_digit())
        || (h.starts_with("0x") && h.len() > 2 && h[2..].chars().all(|c| c.is_ascii_hexdigit()))
    {
        return true;
    }
    let parts: Vec<&str> = h.split('.').collect();
    if parts.len() == 4 && parts.iter().all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit())) {
        // Reject leading zeros (octal IP notation bypass)
        if parts.iter().any(|p| p.len() > 1 && p.starts_with('0')) {
            return true;
        }
        let octets: Result<Vec<u8>, _> = parts.iter().map(|p| p.parse::<u8>()).collect();
        let Ok(oct) = octets else {
            return true;
        };
        let (a, b) = (oct[0], oct[1]);
        if a == 127 {
            return !allow_localhost;
        }
        if a == 0
            || a == 10
            || (a == 100 && (64..=127).contains(&b))
            || (a == 169 && b == 254)
            || (a == 172 && (16..=31).contains(&b))
            || (a == 192 && b == 168)
            || a >= 224
        {
            return true;
        }
    }

    false
}

/// Returns the machine-readable Chia consensus & Vast Pool constant bundle (`constants.json` compatible).
pub fn consensus_constants_json() -> Value {
    json!({
        "chia_blockchain_version": ">=2.7.4",
        "mojos_per_xch": MOJOS_PER_XCH,
        "mojos_per_cat": MOJOS_PER_CAT,
        "address_prefixes": {
            "mainnet": "xch",
            "testnet11": "txch"
        },
        "genesis_challenges": {
            "mainnet": MAINNET_GENESIS_CHALLENGE,
            "testnet11": TESTNET11_GENESIS_CHALLENGE
        },
        "rpc_urls": {
            "mainnet": COINSET_MAINNET_RPC_URL,
            "testnet11": COINSET_TESTNET11_RPC_URL
        },
        "max_block_cost_clvm": MAX_BLOCK_COST_CLVM,
        "max_tx_clvm_cost": MAX_TX_CLVM_COST,
        "condition_costs": {
            "CREATE_COIN": CREATE_COIN_COST,
            "AGG_SIG_ME": AGG_SIG_COST,
            "CREATE_COIN_ANNOUNCEMENT": CREATE_COIN_ANNOUNCEMENT_COST,
            "ASSERT_COIN_ANNOUNCEMENT": ASSERT_COIN_ANNOUNCEMENT_COST,
            "byte_cost_per_byte": BYTE_COST_PER_BYTE,
            "standard_xch_send_standalone": STANDARD_XCH_SEND_COST_STANDALONE,
            "standard_xch_send_in_generator": STANDARD_XCH_SEND_COST_IN_GENERATOR
        },
        "confirmation_tiers": {
            "unburied_max": MIN_STANDARD_CONFIRMATIONS - 1,
            "standard_min": MIN_STANDARD_CONFIRMATIONS,
            "high_confidence_1h_min": HIGH_CONFIDENCE_CONFIRMATIONS_1H
        },
        "condition_opcodes": {
            "REMARK": "0x01",
            "AGG_SIG_UNSAFE": "0x31",
            "AGG_SIG_ME": "0x32",
            "CREATE_COIN": "0x33",
            "RESERVE_FEE": "0x34",
            "CREATE_COIN_ANNOUNCEMENT": "0x3c",
            "ASSERT_COIN_ANNOUNCEMENT": "0x3d",
            "CREATE_PUZZLE_ANNOUNCEMENT": "0x3e",
            "ASSERT_PUZZLE_ANNOUNCEMENT": "0x3f",
            "ASSERT_MY_COIN_ID": "0x46",
            "ASSERT_MY_PARENT_ID": "0x47",
            "ASSERT_MY_PUZZLEHASH": "0x48",
            "ASSERT_MY_AMOUNT": "0x49",
            "ASSERT_SECONDS_RELATIVE": "0x50",
            "ASSERT_HEIGHT_RELATIVE": "0x52"
        },
        "puzzle_mod_hashes": {
            "p2_delegated_puzzle_or_hidden_puzzle": P2_DELEGATED_PUZZLE_OR_HIDDEN_PUZZLE_MOD_HASH,
            "cat_v2": CAT_V2_MOD_HASH,
            "singleton_top_layer_v1_1": SINGLETON_TOP_LAYER_V1_1_MOD_HASH,
            "singleton_launcher": SINGLETON_LAUNCHER_PUZZLE_HASH,
            "nft_state_layer": NFT_STATE_LAYER_MOD_HASH,
            "settlement_payments": SETTLEMENT_PAYMENTS_MOD_HASH
        },
        "sovereign_ecosystem": {
            "dig_cat2_asset_id": "0xa406d3a9de984d03c9591c10d917593b434d5263cabe2b42f6b367df16832f81",
            "mojos_per_dig_cat2": MOJOS_PER_CAT,
            "chia_dao_standard": "CHIP-dcarrith-chia-dao-standard v1.1.0 (13 Chialisp 26 + 13 Rue 0.13.1 puzzles incl. dao_shrincs_member & dao_escrow)",
            "pqc_suites": ["WOTS+-SHA256+Ed25519-Hybrid", "FIPS-204-ML-DSA-65", "SHRINCS-Stateful-HBS"]
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_confirmation_depth_tiers() {
        assert_eq!(
            classify_confirmation_depth(0),
            ConfirmationConfidence::Unconfirmed
        );
        assert_eq!(
            classify_confirmation_depth(5),
            ConfirmationConfidence::Unburied
        );
        assert_eq!(
            classify_confirmation_depth(6),
            ConfirmationConfidence::StandardConfidence
        );
        assert_eq!(
            classify_confirmation_depth(191),
            ConfirmationConfidence::StandardConfidence
        );
        assert_eq!(
            classify_confirmation_depth(192),
            ConfirmationConfidence::HighConfidence1h
        );
    }

    #[test]
    fn test_sanitize_untrusted_text_strips_bidi_and_zero_width() {
        let poisoned = "vast\u{202E}live\u{200B}farmer\u{FEFF}\u{0007}01";
        assert_eq!(sanitize_untrusted_text(poisoned, 64), "vastlivefarmer01");
    }

    #[test]
    fn test_validate_external_endpoint_ssrf_and_schemes() {
        assert!(validate_external_endpoint("https://testnet11.api.coinset.org", false, false).is_ok());
        assert!(validate_external_endpoint("https://api.coinset.org:443/get_blockchain_state", false, false).is_ok());
        assert!(validate_external_endpoint("dig://vast-dbrain-store-v3/agent/01", true, false).is_ok());
        assert!(validate_external_endpoint("dig://vast-dbrain-store-v3", false, false).is_err());

        // Block AWS/GCP metadata, loopback, RFC1918, cluster internal, and unsafe schemes
        assert!(validate_external_endpoint("http://169.254.169.254/latest/meta-data", true, false).is_err());
        assert!(validate_external_endpoint("https://169.254.169.254/latest/meta-data", true, false).is_err());
        assert!(validate_external_endpoint("https://127.0.0.1:8555", true, false).is_err());
        assert!(validate_external_endpoint("https://10.0.0.12:8555", true, false).is_err());
        assert!(validate_external_endpoint("https://172.16.4.9:8555", true, false).is_err());
        assert!(validate_external_endpoint("https://192.168.1.20:8555", true, false).is_err());
        assert!(validate_external_endpoint("https://[::1]:8555", true, false).is_err());
        assert!(validate_external_endpoint("https://chia-testnet.chia.svc.cluster.local:8555", true, false).is_err());
        assert!(validate_external_endpoint("file:///etc/passwd", true, false).is_err());
        assert!(validate_external_endpoint("javascript:alert(1)", true, false).is_err());

        // Localhost HTTP allowed ONLY when explicitly requested (e.g., local dev harness)
        assert!(validate_external_endpoint("http://localhost:8555", false, true).is_ok());
        assert!(validate_external_endpoint("http://localhost:8555", false, false).is_err());
        // Sensitive Chia RPC/daemon ports blocked on external hosts (`NoMoreSlop` Layer 2 Rule #3)
        assert!(validate_external_endpoint("https://peer-node.example.com:8555", false, false).is_err());
        assert!(validate_external_endpoint("https://peer-node.example.com:9256", false, false).is_err());
    }
}

