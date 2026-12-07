from src.x25519 import x25519


def generate_shared_secret(
    private_key: bytes,
    peer_public_key: bytes
) -> bytes:

    shared_secret = x25519(private_key, peer_public_key)

    if shared_secret == bytes(32):
        raise ValueError("Invalid shared secret")

    return shared_secret