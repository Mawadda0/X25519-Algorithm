# def verify_shared_secrets(alice_secret: bytes, bob_secret: bytes) -> bool:

import hmac


def verify_shared_secrets(alice_secret: bytes, bob_secret: bytes) -> bool:

    if not isinstance(alice_secret, bytes):
        raise TypeError("Alice secret must be bytes")

    if not isinstance(bob_secret, bytes):
        raise TypeError("Bob secret must be bytes")

    if len(alice_secret) != 32 or len(bob_secret) != 32:
        raise ValueError("Shared secrets must be 32 bytes long")

    if alice_secret == bytes(32) or bob_secret == bytes(32):
        raise ValueError("Invalid shared secret")

    return hmac.compare_digest(alice_secret, bob_secret)
