def exchange_public_keys(alice_public_key: bytes, bob_public_key: bytes) -> tuple[bytes, bytes]:
    
    if len(alice_public_key) != 32 or len(bob_public_key) != 32:
        raise ValueError("X25519 public keys must be 32 bytes long")
    
    alice_received_key = bob_public_key
    bob_received_key = alice_public_key

    return alice_received_key, bob_received_key
