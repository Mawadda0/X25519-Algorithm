
def point_double(x, z, p):
    a = (x + z) % p
    aa = (a * a) % p

    b = (x - z) % p
    bb = (b * b) % p

    e = (aa - bb) % p

    new_x = (aa * bb) % p
    new_z = (e * (aa + 121665 * e)) % p

    return new_x, new_z


def point_add(x1, x2, z2, x3, z3, p):
    a = (x2 + z2) % p
    b = (x2 - z2) % p

    c = (x3 + z3) % p
    d = (x3 - z3) % p

    da = (d * a) % p
    cb = (c * b) % p

    new_x = ((da + cb) ** 2) % p
    new_z = (x1 * ((da - cb) ** 2)) % p

    return new_x, new_z


def x25519(private_key: bytes, public_key: bytes) -> bytes:

    # Input validation
    if not isinstance(private_key, bytes):
        raise TypeError("Private key must be bytes")

    if not isinstance(public_key, bytes):
        raise TypeError("Public key must be bytes")

    if len(private_key) != 32:
        raise ValueError("Private key must be 32 bytes long")

    if len(public_key) != 32:
        raise ValueError("Public key must be 32 bytes long")

    # Clamping
    k = bytearray(private_key)

    k[0] &= 248
    k[31] &= 127
    k[31] |= 64

    # Convert bytes to integers
    scalar = int.from_bytes(k, "little")

    u = int.from_bytes(public_key, "little")
    u &= (1 << 255) - 1

    # Curve25519 prime
    p = 2**255 - 19

    # Initial values
    x1 = u

    x2 = 1
    z2 = 0

    x3 = u
    z3 = 1

    swap = 0

    # Montgomery Ladder
    for t in range(254, -1, -1):

        bit = (scalar >> t) & 1

        swap ^= bit

        if swap:
            x2, x3 = x3, x2
            z2, z3 = z3, z2

        swap = bit

        # Differential Addition
        new_x3, new_z3 = point_add(
            x1, x2, z2, x3, z3, p
        )

        # Point Doubling
        new_x2, new_z2 = point_double(x2, z2, p)

        x2, z2 = new_x2, new_z2
        x3, z3 = new_x3, new_z3

    # Final conditional swap
    if swap:
        x2, x3 = x3, x2
        z2, z3 = z3, z2

    # Convert projective coordinates to u-coordinate
    result = (x2 * pow(z2, p - 2, p)) % p

    # Convert integer to 32-byte output
    return result.to_bytes(32, "little")
