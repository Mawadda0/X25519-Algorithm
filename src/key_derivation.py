from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

def derive_key(shared_secret: bytes, salt: bytes, info: bytes) -> bytes:
    if not isinstance(shared_secret, bytes):
        raise ValueError("Shared secret must be bytes")
    if len(shared_secret) != 32:
        raise ValueError("Shared secret must be 32 bytes")

    hkdf = HKDF(algorithm = hashes.SHA256(), length = 32, salt = salt, info = info)

    return hkdf.derive(shared_secret)
