const landing = document.getElementById("landing");
const lab = document.getElementById("lab");
const toast = document.getElementById("toast");
const headerTitle = document.querySelector(".lab-header h2");
const overviewContent = document.getElementById("overviewContent");
const moduleContent = document.getElementById("moduleContent");
const sidebarLinks = document.querySelectorAll(".side-link");

const SAMPLE_MESSAGES = [
    "Hello Bob, X25519 key exchange succeeded!",
    "Transfer $2,500 to Account #8841 — Auth Confirmed.",
    "Secret rendezvous at 21:00 UTC. Bring the hardware key.",
    "Session verified over Curve25519 + ChaCha20-Poly1305.",
    "Payload #409: Launch sequence credentials attached.",
    "Confidential report: All integrity checks passed."
];

function getRandomMessage(current = "") {
    const candidates = SAMPLE_MESSAGES.filter(msg => msg !== current);
    return candidates[Math.floor(Math.random() * candidates.length)];
}

const labState = {
    alice: null,        // { private_key, public_key }
    bob: null,          // { private_key, public_key }
    exchanged: null,    // { alice_received_key, bob_received_key }
    shared: null,       // { alice_secret, bob_secret, verified }
    derivedKey: null,   // hex string
    salt: "",
    info: "X25519 encryption",
    plaintext: getRandomMessage(),
    cipherData: null,   // { ciphertext, nonce }
    decryptedText: null,
    decryptError: null,
    mitm: null,         // { eve_public_key, alice_eve_secret, bob_eve_secret, secrets_match }
    failureDemo: null,
    step: 1
};

let toastTimer;
let demoTimers = [];
let currentSection = "overview";

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3200);
}

async function apiPost(endpoint, body = {}) {
    const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "API request failed");
    }
    return data;
}

function stopPresentation() {
    demoTimers.forEach(id => clearTimeout(id));
    demoTimers = [];
    document.querySelectorAll(".mode-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.mode === "interactive");
    });
}

function updateProgress(step) {
    if (step <= labState.step) return;
    labState.step = step;

    const widths = { 1: "8%", 2: "30%", 3: "55%", 4: "78%", 5: "100%" };
    document.querySelector(".progress-count").innerHTML = `0${step} <span>/ 05</span>`;
    document.querySelector(".progress-fill").style.width = widths[step];

    document.querySelectorAll(".step-item").forEach((item, idx) => {
        const badge = item.querySelector(".step-state");
        if (idx + 1 < step) {
            item.classList.add("current");
            if (badge) badge.textContent = "DONE";
        } else if (idx + 1 === step) {
            item.classList.add("current");
            if (!badge) {
                const span = document.createElement("span");
                span.className = "step-state";
                span.textContent = "CURRENT";
                item.appendChild(span);
            } else {
                badge.textContent = "CURRENT";
            }
        }
    });
}

function updateOverviewCard(party) {
    const cardIndex = party === "alice" ? 0 : 1;
    const partyCard = document.querySelectorAll("#overviewContent .party-card")[cardIndex];
    const keys = labState[party];

    if (!partyCard || !keys) return;

    const privEl = partyCard.querySelector(".private-value");
    const pubEl = partyCard.querySelector(".public-value");
    const pubState = partyCard.querySelectorAll(".key-state")[1];

    privEl.textContent = keys.private_key;
    privEl.style.color = "#edf5ff";

    pubEl.textContent = keys.public_key;
    pubEl.style.color = party === "alice" ? "#5de4f4" : "#a78bfa";

    pubState.textContent = "● READY";
    pubState.style.color = "#65e6b3";
}

// Actions connected to Python backend
async function generateKeysFor(party, silent = false) {
    const keys = await apiPost("/api/keygen");
    labState[party] = keys;
    labState.exchanged = null;
    labState.shared = null;
    labState.derivedKey = null;
    labState.salt = "";
    labState.cipherData = null;
    labState.decryptedText = null;
    labState.decryptError = null;
    labState.mitm = null;

    updateOverviewCard(party);

    if (labState.alice && labState.bob) {
        updateProgress(2);
        if (!silent) showToast("Both X25519 key pairs generated!");
    } else if (!silent) {
        showToast(`${party === "alice" ? "Alice" : "Bob"}'s X25519 key pair generated.`);
    }

    if (currentSection !== "overview") renderModule(currentSection);
}

async function performExchange(silent = false) {
    if (!labState.alice || !labState.bob) {
        showToast("Generate both Alice and Bob key pairs first.");
        return false;
    }

    const res = await apiPost("/api/exchange", {
        alice_public_key: labState.alice.public_key,
        bob_public_key: labState.bob.public_key
    });

    labState.exchanged = res;
    updateProgress(3);

    const symbol = document.querySelector(".exchange-symbol");
    if (symbol) {
        symbol.style.borderColor = "#5de4f4";
        symbol.style.boxShadow = "0 0 24px rgba(93, 228, 244, 0.45)";
    }

    if (!silent) showToast("Public keys exchanged over the channel.");
    if (currentSection !== "overview") renderModule(currentSection);
    return true;
}

async function computeSharedSecret(silent = false) {
    if (!labState.alice || !labState.bob) {
        showToast("Generate both Alice and Bob key pairs first.");
        return false;
    }

    const res = await apiPost("/api/shared-secret", {
        alice_private_key: labState.alice.private_key,
        bob_public_key: labState.bob.public_key,
        bob_private_key: labState.bob.private_key,
        alice_public_key: labState.alice.public_key
    });

    labState.shared = res;
    updateProgress(4);

    if (!silent) showToast("Shared secret computed & verified!");
    if (currentSection !== "overview") renderModule(currentSection);
    return true;
}

async function generateSalt(silent = false) {
    const res = await apiPost("/api/generate-salt");
    labState.salt = res.salt;
    labState.derivedKey = null;
    if (!silent) showToast("32-byte random salt generated!");
    if (currentSection !== "overview") renderModule(currentSection);
}

async function computeDerivedKey(silent = false) {
    if (!labState.shared) {
        showToast("Compute the Shared Secret first in Module 04.");
        return false;
    }

    const res = await apiPost("/api/derive-key", {
        shared_secret: labState.shared.alice_secret,
        salt: labState.salt
    });

    labState.salt = res.salt;
    labState.info = res.info;
    labState.derivedKey = res.derived_key;
    if (!silent) showToast("32-byte encryption key derived via HKDF-SHA256.");
    if (currentSection !== "overview") renderModule(currentSection);
    return true;
}

function generateRandomMessage(silent = false) {
    labState.plaintext = getRandomMessage(labState.plaintext);
    labState.cipherData = null;
    labState.decryptedText = null;
    labState.decryptError = null;
    if (!silent) showToast("New sample plaintext message generated!");
    if (currentSection !== "overview") renderModule(currentSection);
}

async function encryptCurrentMessage(silent = false) {
    if (!labState.derivedKey) {
        showToast("Derive an encryption key first in Module 05.");
        return false;
    }

    const msgInput = document.getElementById("plaintextInput");
    if (msgInput) labState.plaintext = msgInput.value;

    const res = await apiPost("/api/encrypt", {
        key: labState.derivedKey,
        plaintext: labState.plaintext
    });

    labState.cipherData = res;
    labState.decryptedText = null;
    labState.decryptError = null;
    updateProgress(5);

    if (!silent) showToast("Message encrypted with ChaCha20-Poly1305.");
    if (currentSection !== "overview") renderModule(currentSection);
    return true;
}

async function decryptCurrentMessage(silent = false) {
    if (!labState.derivedKey || !labState.cipherData) {
        showToast("Encrypt a message first.");
        return false;
    }

    const ctInput = document.getElementById("ciphertextInput");
    const nonceInput = document.getElementById("nonceInput");
    const ciphertext = ctInput ? ctInput.value.trim() : labState.cipherData.ciphertext;
    const nonce = nonceInput ? nonceInput.value.trim() : labState.cipherData.nonce;

    try {
        const res = await apiPost("/api/decrypt", {
            key: labState.derivedKey,
            nonce,
            ciphertext
        });
        labState.decryptedText = res.plaintext;
        labState.decryptError = null;
        if (!silent) showToast("Poly1305 tag verified! Message decrypted.");
    } catch (err) {
        labState.decryptedText = null;
        labState.decryptError = err.message;
        if (!silent) showToast(err.message);
    }

    if (currentSection !== "overview") renderModule(currentSection);
    return true;
}

async function runMitmSimulation() {
    if (!labState.alice || !labState.bob) {
        await generateKeysFor("alice", true);
        await generateKeysFor("bob", true);
    }

    const res = await apiPost("/api/mitm", {
        alice_private_key: labState.alice.private_key,
        bob_private_key: labState.bob.private_key
    });

    labState.mitm = res;
    showToast("MITM intercepted: Alice and Bob derived different secrets!");
    if (currentSection !== "overview") renderModule(currentSection);
}


async function runFailureSimulation(mode) {
    const res = await apiPost("/api/failure-demo", { mode });
    labState.failureDemo = res;
    showToast(`Caught ${res.exception}: ${res.scenario}`);
    if (currentSection !== "overview") renderModule(currentSection);
}

// Navigation
function setActiveSidebar(section) {
    sidebarLinks.forEach(item => {
        item.classList.toggle("active", item.dataset.section === section);
    });
}

function showOverview() {
    currentSection = "overview";
    moduleContent.classList.add("hidden");
    overviewContent.classList.remove("hidden");
    setActiveSidebar("overview");
    headerTitle.innerHTML = `Key Exchange <span class="heading-muted">/ Overview</span>`;
}

function renderModule(section) {
    currentSection = section;
    setActiveSidebar(section);
    overviewContent.classList.add("hidden");
    moduleContent.classList.remove("hidden");

    const meta = {
        keygen: {
            number: "02",
            title: "Key Generation",
            subtitle: "Create your cryptographic identities.",
            description: "Each participant generates a 32-byte private key and derives a corresponding public key using X25519."
        },
        exchange: {
            number: "03",
            title: "Public Key Exchange",
            subtitle: "Share public keys. Keep private keys local.",
            description: "Alice sends her public key to Bob, and Bob sends his public key to Alice over the public channel."
        },
        shared: {
            number: "04",
            title: "Shared Secret",
            subtitle: "Two calculations. One identical result.",
            description: "Both participants independently compute a shared secret using their own private key and the other participant's public key."
        },
        security: {
            number: "05",
            title: "Key Derivation",
            subtitle: "Turn shared material into a usable key.",
            description: "HKDF-SHA256 derives a 32-byte symmetric encryption key from the shared secret using Salt and Info context."
        },
        encryption: {
            number: "06",
            title: "Encryption",
            subtitle: "Use the derived key to protect a message.",
            description: "Authenticated encryption and decryption using ChaCha20-Poly1305. Try editing a character in the ciphertext to test tag verification."
        },
        simulation: {
            number: "07",
            title: "Attacks & Failure Modes",
            subtitle: "Simulate active MITM interception and verify how the protocol rejects tampered data, wrong keys, and malformed inputs.",
            description: "Eve intercepts the public channel and substitutes her own public key. Without authentication, Alice and Bob establish separate secrets with Eve."
        }
    }[section];

    if (!meta) return;

    headerTitle.innerHTML = `${meta.title} <span class="heading-muted">/ Module ${meta.number}</span>`;

    let gridHTML = "";

    if (section === "keygen") {
        gridHTML = `
            <article class="module-card">
                <span class="module-card-label">PARTY 01 / ALICE</span>
                <h3>Alice's Key Pair</h3>
                <p>Generate Alice's 32-byte private and public keys.</p>
                <div class="module-placeholder ${labState.alice ? "has-data" : ""}">
                    ${labState.alice
                        ? `PRIVATE KEY:<br>${labState.alice.private_key}<br><br>PUBLIC KEY:<br>${labState.alice.public_key}`
                        : "PRIVATE KEY — NOT GENERATED<br>PUBLIC KEY — NOT GENERATED"}
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="genAliceBtn">GENERATE ALICE KEYS <span>↗</span></button>
                </div>
            </article>

            <article class="module-card">
                <span class="module-card-label">PARTY 02 / BOB</span>
                <h3>Bob's Key Pair</h3>
                <p>Generate Bob's 32-byte private and public keys.</p>
                <div class="module-placeholder ${labState.bob ? "has-data" : ""}">
                    ${labState.bob
                        ? `PRIVATE KEY:<br>${labState.bob.private_key}<br><br>PUBLIC KEY:<br>${labState.bob.public_key}`
                        : "PRIVATE KEY — NOT GENERATED<br>PUBLIC KEY — NOT GENERATED"}
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="genBobBtn">GENERATE BOB KEYS <span>↗</span></button>
                </div>
            </article>
        `;
    } else if (section === "exchange") {
        gridHTML = `
            <article class="module-card">
                <span class="module-card-label">ALICE → BOB</span>
                <h3>Bob Receives Alice's Public Key</h3>
                <p>Alice transmits only her public key across the insecure channel.</p>
                <div class="module-placeholder ${labState.exchanged ? "has-data" : ""}">
                    ${labState.exchanged
                        ? `RECEIVED BY BOB:<br>${labState.exchanged.bob_received_key}`
                        : (labState.alice ? `READY TO SEND:<br>${labState.alice.public_key}` : "WAITING FOR ALICE'S PUBLIC KEY")}
                </div>
            </article>

            <article class="module-card">
                <span class="module-card-label">BOB → ALICE</span>
                <h3>Alice Receives Bob's Public Key</h3>
                <p>Bob transmits only his public key across the insecure channel.</p>
                <div class="module-placeholder ${labState.exchanged ? "has-data" : ""}">
                    ${labState.exchanged
                        ? `RECEIVED BY ALICE:<br>${labState.exchanged.alice_received_key}`
                        : (labState.bob ? `READY TO SEND:<br>${labState.bob.public_key}` : "WAITING FOR BOB'S PUBLIC KEY")}
                </div>
            </article>

            <article class="module-card full-width">
                <span class="module-card-label">PUBLIC CHANNEL</span>
                <h3>Execute Public Key Exchange</h3>
                <p>Exchange both 32-byte public keys using <code>exchange_public_keys()</code>.</p>
                <div class="module-action">
                    <button class="outline-btn" id="runExchangeBtn">EXCHANGE PUBLIC KEYS <span>⇄</span></button>
                </div>
            </article>
        `;
    } else if (section === "shared") {
        gridHTML = `
            <article class="module-card">
                <span class="module-card-label">ALICE'S CALCULATION</span>
                <h3>Alice computes the secret</h3>
                <p>Alice uses her private key and Bob's public key.</p>
                <div class="module-placeholder ${labState.shared ? "has-data" : ""}">
                    ${labState.shared
                        ? `X25519 ( Alice Priv, Bob Pub )<br><br>SHARED SECRET:<br>${labState.shared.alice_secret}`
                        : "X25519 ( Alice Private Key, Bob Public Key )<br><br>RESULT — WAITING"}
                </div>
            </article>

            <article class="module-card">
                <span class="module-card-label">BOB'S CALCULATION</span>
                <h3>Bob computes the secret</h3>
                <p>Bob uses his private key and Alice's public key.</p>
                <div class="module-placeholder ${labState.shared ? "has-data" : ""}">
                    ${labState.shared
                        ? `X25519 ( Bob Priv, Alice Pub )<br><br>SHARED SECRET:<br>${labState.shared.bob_secret}`
                        : "X25519 ( Bob Private Key, Alice Public Key )<br><br>RESULT — WAITING"}
                </div>
            </article>

            <article class="module-card full-width">
                <span class="module-card-label">VERIFICATION</span>
                <h3>Compare both results</h3>
                <p>Constant-time comparison using <code>verify_shared_secrets()</code>.</p>
                <div class="module-placeholder ${labState.shared ? "has-data" : ""}">
                    ${labState.shared
                        ? `ALICE SECRET  =  BOB SECRET<br><br>STATUS — ${labState.shared.verified ? "VERIFIED ✓ (EXACT MATCH)" : "MISMATCH ✕"}`
                        : "ALICE SECRET  =  BOB SECRET<br><br>STATUS — NOT VERIFIED"}
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="computeSharedBtn">COMPUTE & VERIFY SHARED SECRET <span>↗</span></button>
                </div>
            </article>
        `;
    } else if (section === "security") {
        gridHTML = `
            <article class="module-card">
                <span class="module-card-label">DERIVATION PARAMETERS</span>
                <h3>Salt and Context</h3>
                <p>Random 32-byte salt generated by Python with fixed protocol context.</p>
                <div class="module-form">
                    <label class="module-field-label" for="hkdfSaltInput">SALT (32-BYTE RANDOM HEX)</label>
                    <input id="hkdfSaltInput" class="module-input" type="text" readonly value="${escapeHTML(labState.salt)}" placeholder="Click generate or derive to create salt...">

                    <label class="module-field-label" for="hkdfInfoInput">INFO / CONTEXT (FIXED)</label>
                    <input id="hkdfInfoInput" class="module-input" type="text" readonly value="${escapeHTML(labState.info)}">
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="genSaltBtn">GENERATE RANDOM SALT <span>↻</span></button>
                </div>
            </article>

            <article class="module-card">
                <span class="module-card-label">HKDF-SHA256</span>
                <h3>Derived Encryption Key</h3>
                <p>32-byte symmetric key ready for ChaCha20-Poly1305.</p>
                <div class="module-placeholder ${labState.derivedKey ? "has-data" : ""}">
                    ${labState.derivedKey
                        ? `INPUT — ${labState.shared.alice_secret.slice(0, 24)}...<br><br>DERIVED KEY (32 BYTES):<br>${labState.derivedKey}`
                        : "INPUT — SHARED SECRET<br>OUTPUT — DERIVED KEY PENDING"}
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="deriveKeyBtn">DERIVE ENCRYPTION KEY <span>↗</span></button>
                </div>
            </article>
        `;
    } else if (section === "encryption") {
        gridHTML = `
           <article class="module-card">
                <span class="module-card-label">ENCRYPTION (CHACHA20-POLY1305)</span>
                <h3>Encrypt Plaintext Message</h3>
                <p>Type your own message or generate a random sample, then encrypt it with a fresh 12-byte nonce.</p>
                <div class="module-form">
                    <label class="module-field-label" for="plaintextInput">PLAINTEXT MESSAGE</label>
                    <textarea id="plaintextInput" class="module-textarea">${escapeHTML(labState.plaintext)}</textarea>
                </div>
                <div class="module-placeholder ${labState.cipherData ? "has-data" : ""}">
                    ${labState.cipherData
                        ? `NONCE (12 BYTES):<br>${labState.cipherData.nonce}<br><br>CIPHERTEXT + POLY1305 TAG:<br>${labState.cipherData.ciphertext}`
                        : "ENCRYPTED OUTPUT — PENDING"}
                </div>
                <div class="module-action" style="display: flex; flex-direction: column; gap: 10px;">
                    <button class="outline-btn" id="genMsgBtn">GENERATE RANDOM MESSAGE <span>↻</span></button>
                    <button class="outline-btn" id="encryptBtn">ENCRYPT MESSAGE <span>↗</span></button>
                </div>
            </article>

            <article class="module-card">
                <span class="module-card-label">DECRYPTION & INTEGRITY CHECK</span>
                <h3>Verify and Recover Message</h3>
                <p>Edit any hex digit below to test Poly1305 tamper detection.</p>
                <div class="module-form">
                    <label class="module-field-label" for="nonceInput">NONCE (HEX)</label>
                    <input id="nonceInput" class="module-input" type="text" value="${labState.cipherData ? labState.cipherData.nonce : ""}" placeholder="Waiting for encryption...">

                    <label class="module-field-label" for="ciphertextInput">CIPHERTEXT (HEX)</label>
                    <textarea id="ciphertextInput" class="module-textarea" placeholder="Waiting for encryption...">${labState.cipherData ? labState.cipherData.ciphertext : ""}</textarea>
                </div>
                <div class="module-placeholder ${labState.decryptError ? "has-error" : (labState.decryptedText !== null ? "has-data" : "")}">
                    ${labState.decryptError
                        ? `✕ ${escapeHTML(labState.decryptError)}`
                        : (labState.decryptedText !== null
                            ? `TAG VERIFIED ✓<br><br>DECRYPTED MESSAGE:<br>${escapeHTML(labState.decryptedText)}`
                            : "DECRYPTED MESSAGE — PENDING")}
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="decryptBtn">VERIFY & DECRYPT <span>↗</span></button>
                </div>
            </article>
        `;
    } else if (section === "simulation") {
        gridHTML = `
            <article class="module-card">
                <span class="module-card-label">INTERCEPTED CHANNEL</span>
                <h3>Alice ↔ Eve ↔ Bob</h3>
                <p>Eve intercepts the public channel and sends her own public key to both parties.</p>
                <div class="module-placeholder ${labState.mitm ? "has-data" : ""}">
                    ${labState.mitm
                        ? `EVE PUBLIC KEY:<br>${labState.mitm.eve_public_key}<br><br>ALICE ↔ EVE SECRET:<br>${labState.mitm.alice_eve_secret}<br><br>BOB ↔ EVE SECRET:<br>${labState.mitm.bob_eve_secret}`
                        : "ALICE  ↔  EVE  ↔  BOB<br><br>CLICK BELOW TO SIMULATE INTERCEPTION"}
                </div>
                <div class="module-action">
                    <button class="outline-btn" id="runMitmBtn">RUN MITM ATTACK SIMULATION <span>↗</span></button>
                </div>
            </article>

            <article class="module-card">
                <span class="module-card-label">SECURITY INSIGHT</span>
                <h3>Why Authentication Matters</h3>
                <p>X25519 establishes shared key material, but does not by itself prove who owns the public key.</p>
                <div class="module-placeholder ${labState.mitm ? "has-error" : ""}">
                    ${labState.mitm
                        ? `ALICE SECRET == BOB SECRET ?  FALSE ✕<br><br>Eve can decrypt, read, and re-encrypt messages between Alice and Bob unless public keys are authenticated (e.g., Digital Signatures / Certificates).`
                        : "KEY AGREEMENT ≠ AUTHENTICATION"}
                </div>
            </article>

            <article class="module-card full-width">
                <span class="module-card-label">FAILURE & INTEGRITY CASES</span>
                <h3>Tampering, Wrong Key & Invalid Input</h3>
                <p>Trigger real backend exceptions to observe how the protocol rejects corrupted data, wrong keys, or malformed inputs.</p>
                <div class="module-placeholder ${labState.failureDemo ? "has-error" : ""}">
                    ${labState.failureDemo
                        ? `SCENARIO: ${escapeHTML(labState.failureDemo.scenario)}<br>PYTHON EXCEPTION: ${escapeHTML(labState.failureDemo.exception)} ✕<br><br>${escapeHTML(labState.failureDemo.detail)}`
                        : "SELECT A FAILURE SCENARIO BELOW TO TEST BACKEND VALIDATION"}
                </div>
                <div class="module-action" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px;">
                    <button class="outline-btn" id="simTamperBtn">1. TAMPER DATA <span>✕</span></button>
                    <button class="outline-btn" id="simWrongKeyBtn">2. WRONG KEY <span>✕</span></button>
                    <button class="outline-btn" id="simInvalidInputBtn">3. INVALID INPUT <span>✕</span></button>
                </div>
            </article>
        `;
    }

    moduleContent.innerHTML = `
        <button class="module-back" id="backToOverview">
            ← BACK TO OVERVIEW
        </button>

        <div class="module-heading">
            <div class="eyebrow">
                MODULE ${meta.number} / X25519 PROTOCOL
            </div>

            <h1>${meta.title}</h1>
            <p><strong>${meta.subtitle}</strong><br>${meta.description}</p>
        </div>

        <div class="module-grid">
            ${gridHTML}
        </div>
    `;

    document.getElementById("backToOverview").addEventListener("click", showOverview);

    const bindClick = (id, handler) => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("click", async () => {
                stopPresentation();
                try {
                    await handler();
                } catch (err) {
                    showToast(err.message);
                }
            });
        }
    };

    bindClick("genAliceBtn", () => generateKeysFor("alice"));
    bindClick("genBobBtn", () => generateKeysFor("bob"));
    bindClick("runExchangeBtn", () => performExchange());
    bindClick("computeSharedBtn", () => computeSharedSecret());
    bindClick("deriveKeyBtn", () => computeDerivedKey());
    bindClick("genSaltBtn", () => generateSalt());
    bindClick("encryptBtn", () => encryptCurrentMessage());
    bindClick("genMsgBtn", () => generateRandomMessage());
    bindClick("decryptBtn", () => decryptCurrentMessage());
    bindClick("runMitmBtn", () => runMitmSimulation());
    bindClick("simTamperBtn", () => runFailureSimulation("tamper"));
    bindClick("simWrongKeyBtn", () => runFailureSimulation("wrong_key"));
    bindClick("simInvalidInputBtn", () => runFailureSimulation("invalid_input"));

}

// Presentation Mode using real Python backend endpoints
function runPresentationMode() {
    stopPresentation();
    document.querySelectorAll(".mode-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.mode === "presentation");
    });

    const stepDelay = 3200;
    showOverview();
    showToast("Presentation Mode: Running live X25519 protocol...");

    demoTimers.push(setTimeout(async () => {
        try {
            await generateKeysFor("alice", true);
            renderModule("keygen");
            showToast("Step 1/5: Alice generates her X25519 key pair.");
        } catch (e) { showToast(e.message); }
    }, stepDelay * 0.5));

    demoTimers.push(setTimeout(async () => {
        try {
            await generateKeysFor("bob", true);
            renderModule("keygen");
            showToast("Step 1/5: Bob generates his X25519 key pair.");
        } catch (e) { showToast(e.message); }
    }, stepDelay * 1.5));

    demoTimers.push(setTimeout(async () => {
        try {
            await performExchange(true);
            renderModule("exchange");
            showToast("Step 2/5: Public keys exchanged over the channel.");
        } catch (e) { showToast(e.message); }
    }, stepDelay * 2.5));

    demoTimers.push(setTimeout(async () => {
        try {
            await computeSharedSecret(true);
            renderModule("shared");
            showToast("Step 3/5: Both parties compute the identical Shared Secret.");
        } catch (e) { showToast(e.message); }
    }, stepDelay * 3.5));

    demoTimers.push(setTimeout(async () => {
        try {
            await computeDerivedKey(true);
            renderModule("security");
            showToast("Step 4/5: Symmetric key derived via HKDF-SHA256.");
        } catch (e) { showToast(e.message); }
    }, stepDelay * 4.5));

    demoTimers.push(setTimeout(async () => {
        try {
            generateRandomMessage(true);
            await encryptCurrentMessage(true);
            await decryptCurrentMessage(true);
            renderModule("encryption");
            showToast("Step 5/5: Message encrypted & verified with ChaCha20-Poly1305.");
        } catch (e) { showToast(e.message); }
    }, stepDelay * 5.5));

    demoTimers.push(setTimeout(() => {
        showOverview();
        stopPresentation();
        showToast("Live walkthrough complete! All 5 steps verified.");
    }, stepDelay * 6.8));
}

// Event Listeners
document.getElementById("startLabBtn").addEventListener("click", () => {
    landing.classList.add("hidden");
    lab.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
});

document.getElementById("homeBtn").addEventListener("click", (event) => {
    event.preventDefault();
    stopPresentation();
    lab.classList.add("hidden");
    landing.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
});

document.querySelector(".icon-btn").addEventListener("click", () => {
    showToast("Python X25519 Engine connected and ready.");
});

document.querySelectorAll(".mode-btn").forEach(button => {
    button.addEventListener("click", () => {
        if (button.dataset.mode === "presentation") {
            runPresentationMode();
        } else {
            stopPresentation();
            showToast("Interactive Mode selected.");
        }
    });
});

sidebarLinks.forEach(link => {
    link.addEventListener("click", () => {
        stopPresentation();
        const section = link.dataset.section;
        if (section === "overview") {
            showOverview();
        } else {
            renderModule(section);
        }
    });
});

document.querySelectorAll("#overviewContent [data-action='keygen']").forEach((button, idx) => {
    button.addEventListener("click", async () => {
        stopPresentation();
        try {
            await generateKeysFor(idx === 0 ? "alice" : "bob");
        } catch (err) {
            showToast(err.message);
        }
    });
});

document.querySelector("#overviewContent [data-action='next']").addEventListener("click", () => {
    stopPresentation();
    renderModule("exchange");
});