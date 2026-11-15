//! BIP-350 `bech32m` encoder & decoder for Chia `xch1` / `txch1` <-> `bytes32` puzzle hashes.

use crate::clvm::parse_bytes32;
use crate::consensus::expected_hrp_for_network;

const CHARSET: &[u8; 32] = b"qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32M_CONST: u32 = 0x2bc8_30a3;

fn polymod(values: &[u8]) -> u32 {
    let generator: [u32; 5] = [
        0x3b6a_57b2,
        0x2650_8e6d,
        0x1ea1_19fa,
        0x3d42_33dd,
        0x2a14_62b3,
    ];
    let mut chk: u32 = 1;
    for &v in values {
        let top = chk >> 25;
        chk = ((chk & 0x01ff_ffff) << 5) ^ (v as u32);
        for (i, &g) in generator.iter().enumerate() {
            if (top >> i) & 1 != 0 {
                chk ^= g;
            }
        }
    }
    chk
}

fn hrp_expand(hrp: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(hrp.len() * 2 + 1);
    for b in hrp.bytes() {
        out.push(b >> 5);
    }
    out.push(0);
    for b in hrp.bytes() {
        out.push(b & 31);
    }
    out
}

fn create_checksum(hrp: &str, data: &[u8]) -> [u8; 6] {
    let mut values = hrp_expand(hrp);
    values.extend_from_slice(data);
    values.extend_from_slice(&[0u8; 6]);
    let pm = polymod(&values) ^ BECH32M_CONST;
    let mut out = [0u8; 6];
    for (i, slot) in out.iter_mut().enumerate() {
        *slot = ((pm >> (5 * (5 - i))) & 31) as u8;
    }
    out
}

fn verify_checksum(hrp: &str, data: &[u8]) -> bool {
    let mut values = hrp_expand(hrp);
    values.extend_from_slice(data);
    polymod(&values) == BECH32M_CONST
}

fn convert_bits(data: &[u8], from_bits: u32, to_bits: u32, pad: bool) -> Result<Vec<u8>, String> {
    let mut acc: u32 = 0;
    let mut bits: u32 = 0;
    let maxv: u32 = (1 << to_bits) - 1;
    let max_acc: u32 = (1 << (from_bits + to_bits - 1)) - 1;
    let mut ret = Vec::new();

    for &value in data {
        let v = value as u32;
        if (v >> from_bits) != 0 {
            return Err("invalid bit value in bech32m conversion".to_string());
        }
        acc = ((acc << from_bits) | v) & max_acc;
        bits += from_bits;
        while bits >= to_bits {
            bits -= to_bits;
            ret.push(((acc >> bits) & maxv) as u8);
        }
    }

    if pad {
        if bits > 0 {
            ret.push(((acc << (to_bits - bits)) & maxv) as u8);
        }
    } else if bits >= from_bits || ((acc << (to_bits - bits)) & maxv) != 0 {
        return Err("non-zero padding bits in bech32m address".to_string());
    }

    Ok(ret)
}

/// Encode a 32-byte puzzle hash (`0x...` or 64-char hex) into a Chia `bech32m` address (`xch1...` / `txch1...`).
pub fn encode_puzzle_hash(puzzle_hash_hex: &str, hrp: &str) -> Result<String, String> {
    let hrp_lower = hrp.trim().to_ascii_lowercase();
    if hrp_lower.is_empty() {
        return Err("hrp must not be empty".to_string());
    }
    let bytes = parse_bytes32(puzzle_hash_hex)?;
    let data5 = convert_bits(&bytes, 8, 5, true)?;
    let checksum = create_checksum(&hrp_lower, &data5);

    let mut out = String::with_capacity(hrp_lower.len() + 1 + data5.len() + 6);
    out.push_str(&hrp_lower);
    out.push('1');
    for &d in data5.iter().chain(checksum.iter()) {
        out.push(CHARSET[d as usize] as char);
    }
    Ok(out)
}

/// Decode a Chia `bech32m` address (`xch1...`, `txch1...`, `nft1...`, `did:chia:1...`) into `(hrp, 0x-hex32)`.
pub fn decode_puzzle_hash(address: &str) -> Result<(String, String), String> {
    let trimmed = address.trim();
    if trimmed.bytes().any(|b| b.is_ascii_uppercase())
        && trimmed.bytes().any(|b| b.is_ascii_lowercase())
    {
        return Err("mixed-case bech32m string is invalid".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    let sep = lower
        .rfind('1')
        .ok_or_else(|| "missing '1' separator in bech32m address".to_string())?;
    if sep == 0 || sep + 7 > lower.len() {
        return Err("invalid separator position in bech32m address".to_string());
    }

    let hrp = &lower[..sep];
    let data_part = &lower[sep + 1..];
    let mut data5 = Vec::with_capacity(data_part.len());
    for ch in data_part.bytes() {
        let pos = CHARSET
            .iter()
            .position(|&c| c == ch)
            .ok_or_else(|| format!("invalid character '{}' in bech32m address", ch as char))?;
        data5.push(pos as u8);
    }

    if !verify_checksum(hrp, &data5) {
        return Err("invalid bech32m checksum".to_string());
    }

    let payload5 = &data5[..data5.len() - 6];
    let decoded = convert_bits(payload5, 5, 8, false)?;
    if decoded.len() != 32 {
        return Err(format!(
            "expected 32-byte puzzle hash payload, got {} bytes",
            decoded.len()
        ));
    }
    Ok((hrp.to_string(), format!("0x{}", hex::encode(decoded))))
}

/// Accept either a `0x`/64-hex puzzle hash OR a `bech32m` (`xch1`/`txch1`) address and normalize to `0x`-prefixed hex32.
pub fn parse_payout_instructions(input: &str) -> Result<String, String> {
    parse_payout_instructions_for_network(input, None)
}

/// Accept either a `0x`/64-hex puzzle hash OR a `bech32m` (`xch1`/`txch1`) address, enforcing
/// that any `bech32m` HRP is a coin payout prefix (`xch` / `txch`) and matches `expected_network`
/// when provided (`"mainnet"` -> `"xch"`, `"testnet11"` -> `"txch"`).
pub fn parse_payout_instructions_for_network(
    input: &str,
    expected_network: Option<&str>,
) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.contains('1') && !trimmed.starts_with("0x") && trimmed.len() != 64 {
        let (hrp, hex32) = decode_puzzle_hash(trimmed)?;
        if hrp != "xch" && hrp != "txch" {
            return Err(format!(
                "unsupported payout address prefix '{}1' (expected xch1 or txch1)",
                hrp
            ));
        }
        if let Some(net) = expected_network {
            let expected_hrp = expected_hrp_for_network(net);
            if hrp != expected_hrp {
                return Err(format!(
                    "network prefix mismatch: payout address uses '{}1...' but pool network '{}' requires '{}1...'",
                    hrp, net, expected_hrp
                ));
            }
        }
        Ok(hex32)
    } else {
        let bytes = parse_bytes32(trimmed)?;
        Ok(format!("0x{}", hex::encode(bytes)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_bech32m_roundtrip_xch_and_txch() {
        let ph = "0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58";
        let xch = encode_puzzle_hash(ph, "xch").expect("encode xch");
        assert!(xch.starts_with("xch1"));
        let (hrp, decoded) = decode_puzzle_hash(&xch).expect("decode xch");
        assert_eq!(hrp, "xch");
        assert_eq!(decoded, ph);

        let txch = encode_puzzle_hash(ph, "txch").expect("encode txch");
        assert!(txch.starts_with("txch1"));
        assert_eq!(parse_payout_instructions(&txch).unwrap(), ph);
        assert_eq!(parse_payout_instructions(ph).unwrap(), ph);
    }

    #[test]
    fn test_parse_payout_instructions_enforces_network_hrp() {
        let ph = "0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58";
        let xch = encode_puzzle_hash(ph, "xch").unwrap();
        let txch = encode_puzzle_hash(ph, "txch").unwrap();
        let nft = encode_puzzle_hash(ph, "nft").unwrap();

        assert_eq!(
            parse_payout_instructions_for_network(&xch, Some("mainnet")).unwrap(),
            ph
        );
        assert_eq!(
            parse_payout_instructions_for_network(&txch, Some("testnet11")).unwrap(),
            ph
        );
        assert_eq!(
            parse_payout_instructions_for_network(ph, Some("testnet11")).unwrap(),
            ph
        );

        // Cross-network Bech32m mismatch MUST fail (`chia-for-agents` Mistake #8)
        assert!(parse_payout_instructions_for_network(&xch, Some("testnet11")).is_err());
        assert!(parse_payout_instructions_for_network(&txch, Some("mainnet")).is_err());
        // Non-coin Bech32m HRPs (`nft1...`) MUST fail
        assert!(parse_payout_instructions_for_network(&nft, None).is_err());
    }
}
