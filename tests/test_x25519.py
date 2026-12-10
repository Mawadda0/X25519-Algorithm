
import pytest

from src.x25519 import x25519
from src.shared_secret import generate_shared_secret
from src.verification import verify_shared_secrets
import src.shared_secret as shared_secret_module

from cryptography.exceptions import InvalidTag

from src.encryption import encrypt_message, decrypt_message
from src.key_exchange import exchange_public_keys
from src.key_derivation import derive_key

from src.key_generation import (
    generate_private_key,
    generate_public_key,
    generate_key_pair
)


def test_encrypt_decrypt_message():
    key = bytes([1]) * 32
    plaintext = b"Hello Alice and Bob"
    ciphertext, nonce = encrypt_message(key, plaintext)
    decrypted = decrypt_message(key, nonce, ciphertext)
    assert decrypted == plaintext


def test_encrypt_generates_different_nonces():
    key = bytes([1]) * 32
    plaintext = b"Hello"
    _, nonce1 = encrypt_message(key, plaintext)
    _, nonce2 = encrypt_message(key, plaintext)
    assert nonce1 != nonce2


def test_encrypt_invalid_key_length():
    with pytest.raises(ValueError):
        encrypt_message(bytes(10), b"Hello")


def test_encrypt_invalid_key_type():
    with pytest.raises(TypeError):
        encrypt_message("invalid", b"Hello")


def test_encrypt_invalid_plaintext_type():
    with pytest.raises(TypeError):
        encrypt_message(bytes(32), "Hello")


def test_decrypt_invalid_nonce_length():
    with pytest.raises(ValueError):
        decrypt_message(bytes(32), bytes(10), b"ciphertext")


def test_decrypt_tampered_ciphertext():
    key = bytes([1]) * 32
    ciphertext, nonce = encrypt_message(key, b"Hello")
    tampered = bytes([ciphertext[0] ^ 1]) + ciphertext[1:]
    with pytest.raises(InvalidTag):
        decrypt_message(key, nonce, tampered)


# RFC 7748 Test Vectors

alice_private = bytes.fromhex(
    "77076d0a7318a57d3c16c17251b26645"
    "df4c2f87ebc0992ab177fba51db92c2a"
)

alice_public = bytes.fromhex(
    "8520f0098930a754748b7ddcb43ef75a"
    "0dbf3a0d26381af4eba4a98eaa9b4e6a"
)

bob_private = bytes.fromhex(
    "5dab087e624a8a4b79e17f8b83800ee6"
    "6f3bb1292618b6fd1c2f8b27ff88e0eb"
)

bob_public = bytes.fromhex(
    "de9edb7d7b7dc1b4d35b61c2ece43537"
    "3f8343c85b78674dadfc7e146f882b4f"
)

expected_secret = bytes.fromhex(
    "4a5d9d5ba4ce2de1728e3bf480350f25"
    "e07e21c947d19e3376f09b3c1e161742"
)


# X25519 Tests

def test_x25519_public_key():
    basepoint = bytes([9]) + bytes(31)
    result = x25519(alice_private, basepoint)
    assert result == alice_public


def test_x25519_shared_secret():
    result = x25519(alice_private, bob_public)
    assert result == expected_secret


def test_x25519_invalid_private_key():
    with pytest.raises(ValueError):
        x25519(bytes(10), bob_public)


def test_x25519_invalid_public_key():
    with pytest.raises(ValueError):
        x25519(alice_private, bytes(10))


def test_x25519_invalid_input_type():
    with pytest.raises(TypeError):
        x25519("invalid", bob_public)


# Shared Secret Tests

def test_generate_shared_secret():
    result = generate_shared_secret(alice_private, bob_public)
    assert result == expected_secret


def test_both_parties_generate_same_secret():
    alice_secret = generate_shared_secret(alice_private, bob_public)
    bob_secret = generate_shared_secret(bob_private, alice_public)
    assert alice_secret == bob_secret


def test_shared_secret_rejects_all_zero(monkeypatch):
    monkeypatch.setattr(
        shared_secret_module,
        "x25519",
        lambda private_key, public_key: bytes(32)
    )
    with pytest.raises(ValueError):
        generate_shared_secret(alice_private, bob_public)


# Verification Tests

def test_verify_matching_secrets():
    assert verify_shared_secrets(
        alice_secret=expected_secret,
        bob_secret=expected_secret
    ) is True


def test_verify_different_secrets():
    alice_secret = bytes([1]) * 32
    bob_secret = bytes([2]) * 32
    assert verify_shared_secrets(alice_secret, bob_secret) is False


def test_verify_all_zero_secret():
    with pytest.raises(ValueError):
        verify_shared_secrets(bytes(32), bytes(32))


def test_verify_invalid_secret_length():
    with pytest.raises(ValueError):
        verify_shared_secrets(bytes(10), bytes(32))


def test_verify_invalid_secret_type():
    with pytest.raises(TypeError):
        verify_shared_secrets("invalid", expected_secret)


# Key Generation Tests

def test_generate_private_key():
    private_key = generate_private_key()
    assert isinstance(private_key, bytes)
    assert len(private_key) == 32


def test_generate_private_keys_are_random():
    key1 = generate_private_key()
    key2 = generate_private_key()
    assert key1 != key2


def test_generate_public_key():
    private_key = alice_private
    assert generate_public_key(private_key) == alice_public


def test_generate_key_pair():
    private_key, public_key = generate_key_pair()
    assert len(private_key) == 32
    assert len(public_key) == 32
    assert public_key == generate_public_key(private_key)


# Key Exchange Tests

def test_exchange_public_keys():
    alice_received, bob_received = exchange_public_keys(alice_public, bob_public)
    assert alice_received == bob_public
    assert bob_received == alice_public


def test_exchange_invalid_key_length():
    with pytest.raises(ValueError):
        exchange_public_keys(bytes(10), bob_public)


# Key Derivation Tests

def test_derive_key():
    salt = b"project salt"
    info = b"X25519 encryption"
    key = derive_key(expected_secret, salt, info)
    assert isinstance(key, bytes)
    assert len(key) == 32


def test_derive_same_key():
    salt = b"project salt"
    info = b"X25519 encryption"
    alice_key = derive_key(expected_secret, salt, info)
    bob_key = derive_key(expected_secret, salt, info)
    assert alice_key == bob_key


def test_derive_different_keys():
    salt = b"project salt"
    info = b"X25519 encryption"
    key1 = derive_key(expected_secret, salt, info)
    key2 = derive_key(bytes([1]) * 32, salt, info)
    assert key1 != key2


def test_derive_invalid_secret_length():
    with pytest.raises(ValueError):
        derive_key(bytes(10), b"salt", b"info")


def test_derive_invalid_secret_type():
    with pytest.raises(TypeError):
        derive_key("invalid", b"salt", b"info")
