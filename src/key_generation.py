import secrets
from .x25519 import x25519

def generate_private_key() -> bytes:
    return secrets.token_bytes(32)

def generate_public_key(private_key: bytes) -> bytes:
    base_point = b'\x09' + b'\x00' * 31
    return x25519(private_key, base_point)

def generate_key_pair() -> tuple[bytes, bytes]:
    private_key = generate_private_key()
    public_key = generate_public_key(private_key)
    return private_key, public_key