//! Deterministic Chia CLVM AST, wire serializer (`Program.to`), `tree_hash`, and `Coin.name()`.
//!
//! Matches `chia_rs` / `clvm` byte-for-byte so puzzle hashes, coin IDs, and `puzzle_reveal`
//! hex strings generated in Rust or WebAssembly are directly valid on the Chia network.

use sha2::{Digest, Sha256};

/// Convert an unsigned 64-bit integer into minimal signed big-endian CLVM atom bytes.
///
/// - `0` encodes as the empty slice `b""` (CLVM `nil` / `0`).
/// - Positive integers strip leading zero bytes, then prepend `0x00` if the most-significant
///   bit (`0x80`) is set so CLVM does not interpret the integer as negative.
pub fn int_to_clvm_bytes(value: u64) -> Vec<u8> {
    if value == 0 {
        return Vec::new();
    }
    let be = value.to_be_bytes();
    let first_non_zero = be.iter().position(|&b| b != 0).unwrap_or(be.len());
    let slice = &be[first_non_zero..];
    if slice[0] & 0x80 != 0 {
        let mut out = Vec::with_capacity(slice.len() + 1);
        out.push(0x00);
        out.extend_from_slice(slice);
        out
    } else {
        slice.to_vec()
    }
}

/// Parse a 32-byte hex string (with or without `0x` prefix) into `[u8; 32]`.
pub fn parse_bytes32(hex_str: &str) -> Result<[u8; 32], String> {
    let trimmed = hex_str.trim().strip_prefix("0x").unwrap_or(hex_str.trim());
    let decoded = hex::decode(trimmed).map_err(|e| format!("invalid hex '{}': {}", hex_str, e))?;
    if decoded.len() != 32 {
        return Err(format!(
            "expected 32 bytes (64 hex chars), got {} bytes",
            decoded.len()
        ));
    }
    let mut arr = [0u8; 32];
    arr.copy_from_slice(&decoded);
    Ok(arr)
}

/// Normalize any 32-byte hex string to lowercase without `0x` prefix.
pub fn normalize_hex32(hex_str: &str) -> Result<String, String> {
    let bytes = parse_bytes32(hex_str)?;
    Ok(hex::encode(bytes))
}

/// Compute a Chia `Coin.name()` (coin ID):
/// `SHA256(parent_coin_info || puzzle_hash || int_to_clvm_bytes(amount))`
pub fn coin_name(parent_coin_info: &[u8; 32], puzzle_hash: &[u8; 32], amount: u64) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(parent_coin_info);
    hasher.update(puzzle_hash);
    hasher.update(int_to_clvm_bytes(amount));
    let digest = hasher.finalize();
    let mut out = [0u8; 32];
    out.copy_from_slice(&digest);
    out
}

/// Minimal CLVM S-Expression node (`Program`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ClvmNode {
    Atom(Vec<u8>),
    Pair(Box<ClvmNode>, Box<ClvmNode>),
}

impl ClvmNode {
    /// CLVM `nil` (`()`), represented as the empty atom.
    pub fn nil() -> Self {
        Self::Atom(Vec::new())
    }

    /// Construct a CLVM atom from raw bytes.
    pub fn atom(bytes: impl Into<Vec<u8>>) -> Self {
        Self::Atom(bytes.into())
    }

    /// Construct a CLVM unsigned integer atom.
    pub fn int(value: u64) -> Self {
        Self::Atom(int_to_clvm_bytes(value))
    }

    /// Construct a CLVM cons pair `(left . right)`.
    pub fn pair(left: ClvmNode, right: ClvmNode) -> Self {
        Self::Pair(Box::new(left), Box::new(right))
    }

    /// Construct a proper nil-terminated CLVM list `(a b c . ())`.
    pub fn list(items: Vec<ClvmNode>) -> Self {
        items
            .into_iter()
            .rev()
            .fold(Self::nil(), |acc, item| Self::pair(item, acc))
    }

    /// Compute the canonical Chia CLVM `tree_hash` (`shatree`).
    ///
    /// - Atom: `SHA256(0x01 || bytes)`
    /// - Pair: `SHA256(0x02 || left.tree_hash() || right.tree_hash())`
    pub fn tree_hash(&self) -> [u8; 32] {
        let mut hasher = Sha256::new();
        match self {
            Self::Atom(bytes) => {
                hasher.update([0x01]);
                hasher.update(bytes);
            }
            Self::Pair(left, right) => {
                hasher.update([0x02]);
                hasher.update(left.tree_hash());
                hasher.update(right.tree_hash());
            }
        }
        let digest = hasher.finalize();
        let mut out = [0u8; 32];
        out.copy_from_slice(&digest);
        out
    }

    /// Serialize to canonical Chia CLVM wire format (`bytes(Program.to(...))`),
    /// suitable for `CoinSpend.puzzle_reveal` and `CoinSpend.solution`.
    pub fn to_bytes(&self) -> Vec<u8> {
        let mut out = Vec::new();
        self.write_bytes(&mut out);
        out
    }

    fn write_bytes(&self, out: &mut Vec<u8>) {
        match self {
            Self::Atom(bytes) => {
                let len = bytes.len();
                if len == 0 {
                    out.push(0x80);
                } else if len == 1 && bytes[0] <= 0x7f {
                    out.push(bytes[0]);
                } else if len <= 0x3f {
                    out.push(0x80 | (len as u8));
                    out.extend_from_slice(bytes);
                } else if len <= 0x1fff {
                    out.push(0xc0 | ((len >> 8) as u8));
                    out.push((len & 0xff) as u8);
                    out.extend_from_slice(bytes);
                } else if len <= 0x0f_ffff {
                    out.push(0xe0 | ((len >> 16) as u8));
                    out.push(((len >> 8) & 0xff) as u8);
                    out.push((len & 0xff) as u8);
                    out.extend_from_slice(bytes);
                } else {
                    out.push(0xf0 | ((len >> 24) as u8));
                    out.push(((len >> 16) & 0xff) as u8);
                    out.push(((len >> 8) & 0xff) as u8);
                    out.push((len & 0xff) as u8);
                    out.extend_from_slice(bytes);
                }
            }
            Self::Pair(left, right) => {
                out.push(0xff);
                left.write_bytes(out);
                right.write_bytes(out);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_clvm_int_encoding() {
        assert_eq!(int_to_clvm_bytes(0), Vec::<u8>::new());
        assert_eq!(int_to_clvm_bytes(1), vec![0x01]);
        assert_eq!(int_to_clvm_bytes(127), vec![0x7f]);
        assert_eq!(int_to_clvm_bytes(128), vec![0x00, 0x80]);
        assert_eq!(int_to_clvm_bytes(255), vec![0x00, 0xff]);
        assert_eq!(
            int_to_clvm_bytes(32_100_000_000),
            vec![0x07, 0x79, 0x4f, 0x21, 0x00]
        );
    }

    #[test]
    fn test_nil_serialization() {
        assert_eq!(hex::encode(ClvmNode::nil().to_bytes()), "80");
    }
}
