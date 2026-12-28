#!/usr/bin/env python3
"""Encrypt a licensed visual pack for an owner's public key; never reads private keys.

Requires the Python cryptography package. The resulting JSON is compatible with
APK-base 3 and must still be included in the ordinary integrity-checked manifest.
Encryption protects confidentiality, not licensing or publisher authenticity.
"""
import argparse
import base64
import json
import os
from pathlib import Path
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ALGORITHM = "RSA-OAEP-256+A256GCM"
AAD = b"Ragnarok-Eden:visual-pack:v1"
MAX_PLAINTEXT = 5_900_000
MAX_ENVELOPE = 8_000_000
def b64(data):
    return base64.b64encode(data).decode("ascii")
def encrypt_pack(raw, public_pem):
    if len(raw) > MAX_PLAINTEXT:
        raise ValueError("Pack exceeds 5.9 MB.")
    pack = json.loads(raw)
    rows = pack.get("images")
    if pack.get("schema") != 1 or not isinstance(rows, list) or not 1 <= len(rows) <= 1800:
        raise ValueError("Invalid visual pack.")
    keys = set()
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("permission"), str) or not row["permission"].strip() or len(row["permission"]) > 500:
            raise ValueError("Each image needs a documented publication permission.")
        key = row.get("key")
        if not isinstance(key, str) or key in keys:
            raise ValueError("Invalid or duplicate visual ID.")
        keys.add(key)
    public_key = serialization.load_pem_public_key(public_pem)
    if not isinstance(public_key, rsa.RSAPublicKey) or public_key.key_size != 3072:
        raise ValueError("Only RSA-3072 public keys exported by the app are accepted.")
    content_key = AESGCM.generate_key(bit_length=256)
    nonce = os.urandom(12)
    wrapped = public_key.encrypt(content_key, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))
    ciphertext = AESGCM(content_key).encrypt(nonce, raw, AAD)
    envelope = json.dumps({"schema":1,"algorithm":ALGORITHM,"wrappedKey":b64(wrapped),"nonce":b64(nonce),"ciphertext":b64(ciphertext)},separators=(",",":")).encode()+b"\n"
    if len(envelope) > MAX_ENVELOPE:
        raise ValueError("Encrypted envelope exceeds shell limit.")
    return envelope

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pack",required=True,type=Path)
    ap.add_argument("--public-key",required=True,type=Path)
    ap.add_argument("--output",required=True,type=Path)
    args=ap.parse_args()
    if args.output.resolve() in (args.pack.resolve(),args.public_key.resolve()):
        ap.error("Output cannot overwrite either input.")
    if args.pack.stat().st_size > MAX_PLAINTEXT or args.public_key.stat().st_size > 12000:
        ap.error("Input exceeds limit.")
    output=encrypt_pack(args.pack.read_bytes(),args.public_key.read_bytes())
    # Refuse overwriting an existing file; inspect and replace it deliberately.
    with args.output.open("xb") as f:f.write(output)
    print(f"Encrypted bundle: {len(output)} bytes.")
if __name__=="__main__":
    main()
