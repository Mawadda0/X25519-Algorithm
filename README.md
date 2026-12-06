## Dependency Flow

The project follows this execution flow:

```mermaid
flowchart TD
    A[key_generation.py<br/>Generate Alice & Bob Key Pairs]
    B[key_exchange.py<br/>Exchange Public Keys]
    C[shared_secret.py<br/>Compute Shared Secrets]
    D[x25519.py<br/>X25519 Core Implementation]
    E[verification.py<br/>Verify Shared Secrets]
    F[key_derivation.py<br/>Derive Encryption Keys using HKDF]
    G[encryption.py<br/>Encrypt & Decrypt using ChaCha20-Poly1305]
    H[main.py<br/>Integrate and Run the Application]

    A --> B
    B --> C
    C --> D
    C --> E
    E --> F
    F --> G
    H --> A
    H --> B
    H --> C
    H --> E
    H --> F
    H --> G
```

### Module Dependencies

- `key_generation.py`: Generates private and public key pairs.
- `key_exchange.py`: Exchanges public keys between Alice and Bob.
- `x25519.py`: Implements the X25519 key agreement algorithm.
- `shared_secret.py`: Uses X25519 to compute the shared secret for each party.
- `verification.py`: Checks whether both parties derived the same shared secret.
- `key_derivation.py`: Derives encryption keys from the shared secret using HKDF-SHA256.
- `encryption.py`: Encrypts and decrypts messages using ChaCha20-Poly1305.
- `main.py`: Coordinates all modules and runs the complete application.

## Main Application Flow

```mermaid
flowchart TD
    A([Start]) --> B[Generate Alice and Bob Key Pairs]
    B --> C[Exchange Public Keys]
    C --> D[Compute Alice and Bob Shared Secrets]
    D --> E{Do Shared Secrets Match?}

    E -- No --> F[Stop: Key Exchange Failed]
    E -- Yes --> G[Derive Encryption Keys using HKDF]
    G --> H[Alice Encrypts Message]
    H --> I[Bob Receives Ciphertext and Nonce]
    I --> J[Bob Decrypts Message]
    J --> K[Display Decrypted Message]
    K --> L([End])
```
