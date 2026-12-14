# CIPHER — X25519 Cryptography Lab

An interactive web-based cryptography lab that demonstrates how two parties (**Alice** and **Bob**) can securely agree on a shared secret over an insecure public channel and use it to exchange encrypted messages—without ever transmitting the secret itself.

---

## Project Overview

In modern secure communication, parties need a way to establish a shared encryption key without revealing it to eavesdroppers. **CIPHER** brings this process to life through a Python cryptographic backend connected to an interactive web interface:

- **Key Agreement (`X25519`):** Allows Alice and Bob to independently compute the exact same shared secret using Elliptic Curve Diffie-Hellman (ECDH).
- **Key Derivation (`HKDF-SHA256`):** Transforms the raw shared secret into a strong symmetric encryption key using a cryptographically random salt.
- **Authenticated Encryption (`ChaCha20-Poly1305`):** Protects message confidentiality and detects any tampering before decryption.
- **Security Awareness (`MITM Simulation`):** Demonstrates how an active attacker (**Eve**) can intercept unauthenticated key exchanges, highlighting why key agreement must be paired with identity authentication.

---

## Cryptography Pipeline

The system executes the following end-to-end pipeline from key creation to verified message delivery:

```mermaid
flowchart TD
    A(["Start"]) --> B["Generate Alice & Bob Key Pairs<br/>(32-byte X25519)"]
    B --> C["Exchange Public Keys<br/>(Over Public Channel)"]
    C --> D["Compute Alice & Bob Shared Secrets<br/>(X25519 Scalar Multiplication)"]
    D --> E{"Do Shared Secrets Match?<br/>(Constant-Time Verification)"}

    E -- No --> F["Stop: Key Exchange Failed"]
    E -- Yes --> G["Generate 32-Byte Random Salt &<br/>Derive Key via HKDF-SHA256"]
    G --> H["Alice Encrypts Message<br/>(ChaCha20-Poly1305 + 12-Byte Nonce)"]
    H --> I["Bob Receives Ciphertext, Nonce & Tag"]
    I --> J{"Is Poly1305 Tag Valid?"}

    J -- No --> K["Reject: Tampering Detected (InvalidTag)"]
    J -- Yes --> L["Decrypt & Display Original Plaintext"]
    L --> M(["End"])
```

```mermaid
flowchart TD
    UI["frontend/<br/>Interactive Web Lab UI"]
    APP["app.py<br/>Python HTTP Server & REST API"]

    A["key_generation.py<br/>Generate Key Pairs"]
    B["key_exchange.py<br/>Exchange Public Keys"]
    C["shared_secret.py<br/>Compute Shared Secrets"]
    D["x25519.py<br/>X25519 Core Implementation"]
    E["verification.py<br/>Verify Shared Secrets"]
    F["key_derivation.py<br/>HKDF-SHA256 Key Derivation"]
    G["encryption.py<br/>ChaCha20-Poly1305 AEAD"]

    UI <-->|"JSON / HTTP"| APP
    APP --> A
    APP --> B
    APP --> C
    APP --> E
    APP --> F
    APP --> G

    A --> D
    B --> C
    C --> D
    C --> E
    E --> F
    F --> G
```

### Pipeline Stages

1. **Key Generation:** Alice and Bob each generate a private key (kept strictly local) and a corresponding public key.
2. **Public Key Exchange:** Both parties exchange only their public keys over an open channel.
3. **Shared Secret Computation:** Each party combines their own private key with the other's public key using **X25519** to arrive at the exact same shared secret.
4. **Secret Verification:** The system verifies in constant time that both computed secrets match.
5. **Key Derivation:** Using **HKDF-SHA256** and a random salt, the shared secret is derived into a usable symmetric encryption key.
6. **Encryption & Integrity Check:** Messages are encrypted with **ChaCha20-Poly1305**. Any modification to the ciphertext is automatically rejected during decryption.

*(An additional **MITM Simulation** module is included in the lab to demonstrate active channel interception when public keys are not authenticated.)*

---

## Quick Start

1. **Clone the repository and activate a virtual environment:**
   ```bash
   git clone https://github.com/Mawadda0/X25519-Algorithm.git
   cd X25519-Algorithm
   python -m venv .venv
   source .venv/bin/activate   # On Windows: .venv\Scripts\activate
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the lab server:**
   ```bash
   python app.py
   ```
   Open `http://127.0.0.1:8000` in your browser to explore **Interactive Mode** or **Presentation Mode**.

4. **Run automated tests:**
   ```bash
   pytest -v
   ```

---

## References & Official Documentation

The cryptographic concepts and protocol standards implemented in this project are based on the following official specifications and documentation:

- **RFC 8439 — ChaCha20 and Poly1305 for IETF Protocols (AEAD):**  
  https://datatracker.ietf.org/doc/html/rfc8439
- **Curve25519 Official Research & Design Paper (Daniel J. Bernstein):**  
  https://cr.yp.to/ecdh.html
- **Python Cryptography Library — X25519 Official Documentation:**  
  https://cryptography.io/en/latest/hazmat/primitives/asymmetric/x25519/