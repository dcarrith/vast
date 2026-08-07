#!/usr/bin/env python3
"""
Verify a BLS signature for a Chia pool login request.

Constructs the AuthenticationPayload per the Chia pooling protocol
and verifies the farmer's BLS signature using AugSchemeMPL.

AuthenticationPayload serialization (Chia Streamable format):
  - method_name: uint32(len) + utf-8 bytes
  - launcher_id: 32 bytes
  - target_puzzle_hash: 32 bytes
  - authentication_token: uint64 big-endian

Message = SHA-256(serialized AuthenticationPayload)

Dependencies: chia_rs (for AugSchemeMPL, G1Element, G2Element)
Does NOT require the full 'chia' package.
"""

import argparse
import hashlib
import struct
import sys

from chia_rs import AugSchemeMPL, G1Element, G2Element


def serialize_authentication_payload(
    method_name: str,
    launcher_id: bytes,
    target_puzzle_hash: bytes,
    authentication_token: int,
) -> bytes:
    """
    Serialize an AuthenticationPayload using Chia's Streamable format.

    String serialization: uint32 length prefix + UTF-8 bytes
    bytes32: raw 32 bytes
    uint64: 8-byte big-endian
    """
    name_bytes = method_name.encode("utf-8")
    return (
        struct.pack(">I", len(name_bytes))
        + name_bytes
        + launcher_id
        + target_puzzle_hash
        + struct.pack(">Q", authentication_token)
    )


def std_hash(data: bytes) -> bytes:
    """Chia's std_hash is SHA-256."""
    return hashlib.sha256(data).digest()


def main():
    parser = argparse.ArgumentParser(description="Verify BLS login signature")
    parser.add_argument("--pk", required=True, help="Public key hex (no 0x prefix)")
    parser.add_argument("--launcher-id", required=True, help="Launcher ID hex (no 0x)")
    parser.add_argument("--target-puzzle-hash", required=True, help="Target puzzle hash hex (no 0x)")
    parser.add_argument("--token", required=True, type=int, help="Authentication token (uint64)")
    parser.add_argument("--sig", required=True, help="Signature hex (no 0x prefix)")
    args = parser.parse_args()

    try:
        pk = G1Element.from_bytes(bytes.fromhex(args.pk))
        sig = G2Element.from_bytes(bytes.fromhex(args.sig))
        launcher_id = bytes.fromhex(args.launcher_id)
        target_puzzle_hash = bytes.fromhex(args.target_puzzle_hash)

        payload = serialize_authentication_payload(
            "get_login", launcher_id, target_puzzle_hash, args.token
        )
        message = std_hash(payload)

        if AugSchemeMPL.verify(pk, message, sig):
            sys.exit(0)  # Valid
        else:
            sys.exit(1)  # Invalid signature
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(2)  # Error


if __name__ == "__main__":
    main()
