import os
from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305

def encrypt_message(key: bytes, plaintext: bytes) -> tuple[bytes, bytes]:

    if not isinstance(key, bytes):
        raise TypeError("Key must be bytes")

    if len(key) != 32:
        raise ValueError("Key must be 32 bytes long")

    if not isinstance(plaintext, bytes):
        raise TypeError("Plaintext must be bytes")

    nonce = os.urandom(12)
    cipher = ChaCha20Poly1305(key)
    ciphertext = cipher.encrypt(nonce, plaintext, None)

    return ciphertext, nonce


def decrypt_message(key: bytes, nonce: bytes, ciphertext: bytes) -> bytes:

    if not isinstance(key, bytes):
        raise TypeError("Key must be bytes")

    if len(key) != 32:
        raise ValueError("Key must be 32 bytes long")

    if not isinstance(nonce, bytes):
        raise TypeError("Nonce must be bytes")

    if len(nonce) != 12:
        raise ValueError("Nonce must be 12 bytes long")

    if not isinstance(ciphertext, bytes):
        raise TypeError("Ciphertext must be bytes")

    cipher = ChaCha20Poly1305(key)
    plaintext = cipher.decrypt(nonce, ciphertext, None)

    return plaintext