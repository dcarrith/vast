import sys
import argparse
from chia_rs import AugSchemeMPL, G1Element, G2Element

def verify(pk_hex: str, msg_hex: str, sig_hex: str) -> bool:
    try:
        pk = G1Element.from_bytes(bytes.fromhex(pk_hex))
        sig = G2Element.from_bytes(bytes.fromhex(sig_hex))
        msg = bytes.fromhex(msg_hex)
        
        # Specification says:
        # "signature must be signed by the private key of the authentication_public_key using the Augmented Scheme"
        return AugSchemeMPL.verify(pk, msg, sig)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        return False

def main():
    parser = argparse.ArgumentParser(description='Verify BLS signature.')
    parser.add_argument('--pk', required=True, help='Public Key (hex)')
    parser.add_argument('--msg', required=True, help='Message (hex)')
    parser.add_argument('--sig', required=True, help='Signature (hex)')

    args = parser.parse_args()

    if verify(args.pk, args.msg, args.sig):
        sys.exit(0)
    else:
        sys.exit(1)

if __name__ == "__main__":
    main()
