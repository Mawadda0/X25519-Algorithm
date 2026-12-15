import json
import os
import secrets
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from cryptography.exceptions import InvalidTag

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / "frontend"

if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from src.key_generation import generate_key_pair
from src.key_exchange import exchange_public_keys
from src.shared_secret import generate_shared_secret
from src.verification import verify_shared_secrets
from src.key_derivation import derive_key
from src.encryption import encrypt_message, decrypt_message


class CipherLabHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)

    def _send_json(self, status_code: int, payload: dict):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send_json(200, {"status": "ok"})

    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", 0))
        raw_body = self.rfile.read(content_length) if content_length > 0 else b"{}"

        try:
            data = json.loads(raw_body.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON payload."})
            return

        try:
            if self.path == "/api/keygen":
                priv, pub = generate_key_pair()
                self._send_json(200, {
                    "private_key": priv.hex(),
                    "public_key": pub.hex(),
                })

            elif self.path == "/api/exchange":
                alice_pub = bytes.fromhex(data["alice_public_key"])
                bob_pub = bytes.fromhex(data["bob_public_key"])
                alice_received, bob_received = exchange_public_keys(alice_pub, bob_pub)
                self._send_json(200, {
                    "alice_received_key": alice_received.hex(),
                    "bob_received_key": bob_received.hex(),
                })

            elif self.path == "/api/shared-secret":
                alice_priv = bytes.fromhex(data["alice_private_key"])
                bob_pub = bytes.fromhex(data["bob_public_key"])
                bob_priv = bytes.fromhex(data["bob_private_key"])
                alice_pub = bytes.fromhex(data["alice_public_key"])

                alice_secret = generate_shared_secret(alice_priv, bob_pub)
                bob_secret = generate_shared_secret(bob_priv, alice_pub)
                is_match = verify_shared_secrets(alice_secret, bob_secret)

                self._send_json(200, {
                    "alice_secret": alice_secret.hex(),
                    "bob_secret": bob_secret.hex(),
                    "verified": is_match,
                })

            elif self.path == "/api/generate-salt":
                salt = secrets.token_bytes(32)
                self._send_json(200, {
                    "salt": salt.hex(),
                })

            elif self.path == "/api/derive-key":
                shared_secret = bytes.fromhex(data["shared_secret"])
                salt_hex = data.get("salt", "").strip()
                salt_bytes = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(32)
                info_bytes = b"X25519 encryption"

                derived = derive_key(shared_secret, salt_bytes, info_bytes)
                self._send_json(200, {
                    "salt": salt_bytes.hex(),
                    "info": info_bytes.decode("utf-8"),
                    "derived_key": derived.hex(),
                })

            elif self.path == "/api/encrypt":
                key = bytes.fromhex(data["key"])
                plaintext_bytes = data.get("plaintext", "").encode("utf-8")
                ciphertext, nonce = encrypt_message(key, plaintext_bytes)
                self._send_json(200, {
                    "ciphertext": ciphertext.hex(),
                    "nonce": nonce.hex(),
                })

            elif self.path == "/api/decrypt":
                key = bytes.fromhex(data["key"])
                nonce = bytes.fromhex(data["nonce"])
                ciphertext = bytes.fromhex(data["ciphertext"])
                plaintext_bytes = decrypt_message(key, nonce, ciphertext)
                self._send_json(200, {
                    "plaintext": plaintext_bytes.decode("utf-8", errors="replace"),
                })

            elif self.path == "/api/mitm":
                alice_priv = bytes.fromhex(data["alice_private_key"])
                bob_priv = bytes.fromhex(data["bob_private_key"])
                eve_priv, eve_pub = generate_key_pair()

                alice_eve_secret = generate_shared_secret(alice_priv, eve_pub)
                bob_eve_secret = generate_shared_secret(bob_priv, eve_pub)
                secrets_match = verify_shared_secrets(alice_eve_secret, bob_eve_secret)

                self._send_json(200, {
                    "eve_public_key": eve_pub.hex(),
                    "alice_eve_secret": alice_eve_secret.hex(),
                    "bob_eve_secret": bob_eve_secret.hex(),
                    "secrets_match": secrets_match,
                })

            elif self.path == "/api/failure-demo":
                mode = data.get("mode")
                sample_key = os.urandom(32)
                sample_msg = b"Confidential X25519 payload"

                if mode == "tamper":
                    ciphertext, nonce = encrypt_message(sample_key, sample_msg)
                    tampered_ciphertext = bytes([ciphertext[0] ^ 1]) + ciphertext[1:]
                    try:
                        decrypt_message(sample_key, nonce, tampered_ciphertext)
                    except InvalidTag as exc:
                        self._send_json(200, {
                            "scenario": "Data Tampering (Modified 1 Byte in Ciphertext)",
                            "exception": type(exc).__name__,
                            "detail": "Poly1305 authentication tag failed! Modified message was rejected before decryption."
                        })

                elif mode == "wrong_key":
                    ciphertext, nonce = encrypt_message(sample_key, sample_msg)
                    wrong_key = os.urandom(32)
                    try:
                        decrypt_message(wrong_key, nonce, ciphertext)
                    except InvalidTag as exc:
                        self._send_json(200, {
                            "scenario": "Wrong Decryption Key (Key Mismatch)",
                            "exception": type(exc).__name__,
                            "detail": "Decryption aborted! The provided 32-byte key does not match the encryption key."
                        })

                elif mode == "invalid_input":
                    bad_key = bytes(10)  # 10 bytes instead of required 32 bytes
                    peer_pub = os.urandom(32)
                    try:
                        generate_shared_secret(bad_key, peer_pub)
                    except (ValueError, TypeError) as exc:
                        self._send_json(200, {
                            "scenario": "Invalid Input (10-Byte Malformed Key)",
                            "exception": type(exc).__name__,
                            "detail": f"Input validation rejected the key: {exc}"
                        })

                else:
                    self._send_json(400, {"error": "Invalid failure simulation mode."})

            else:
                self._send_json(404, {"error": f"Unknown endpoint: {self.path}"})

        except InvalidTag:
            self._send_json(400, {
                "error": "Authentication failed: Invalid Poly1305 tag (ciphertext or nonce was tampered with)."
            })
        except (KeyError, ValueError, TypeError) as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._send_json(500, {"error": f"Server error: {exc}"})


def main():
def main():
    host = "0.0.0.0"
    port = int(os.environ.get("PORT", 8000))

    server = ThreadingHTTPServer((host, port), CipherLabHandler)
    print(f"CIPHER X25519 Lab running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    main()
