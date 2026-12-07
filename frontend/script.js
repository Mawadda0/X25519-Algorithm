const landing = document.getElementById("landing");
const lab = document.getElementById("lab");
const toast = document.getElementById("toast");
const headerTitle = document.querySelector(".lab-header h2");
const overviewContent = document.getElementById("overviewContent");
const moduleContent = document.getElementById("moduleContent");
const sidebarLinks = document.querySelectorAll(".side-link");

let toastTimer;

// Show notification
function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}


// Enter the lab
document.getElementById("startLabBtn").addEventListener("click", () => {
    landing.classList.add("hidden");
    lab.classList.remove("hidden");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});


// Return to landing page
document.getElementById("homeBtn").addEventListener("click", (event) => {
    event.preventDefault();

    lab.classList.add("hidden");
    landing.classList.remove("hidden");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});


// Header notification button
document.querySelector(".icon-btn").addEventListener("click", () => {
    showToast("No new notifications in Lab Preview.");
});


// Switch between modes
const modeButtons = document.querySelectorAll(".mode-btn");

modeButtons.forEach(button => {
    button.addEventListener("click", () => {

        modeButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        const selectedMode = button.dataset.mode;

        if (selectedMode === "interactive") {
            showToast("Interactive Mode selected.");
        } else {
            showToast("Presentation Mode selected. Automation will be connected later.");
        }
    });
});


// Sidebar navigation data
const modulePages = {

    keygen: {
        number: "02",
        title: "Key Generation",
        subtitle: "Create your cryptographic identities.",
        description:
            "Each participant generates a private key and derives a corresponding public key using X25519.",

        cards: [
            {
                label: "PARTY 01 / ALICE",
                title: "Alice's Key Pair",
                description: "Generate Alice's private and public keys.",
                placeholder: "PRIVATE KEY — NOT GENERATED\nPUBLIC KEY — NOT GENERATED",
                button: "GENERATE ALICE KEYS"
            },
            {
                label: "PARTY 02 / BOB",
                title: "Bob's Key Pair",
                description: "Generate Bob's private and public keys.",
                placeholder: "PRIVATE KEY — NOT GENERATED\nPUBLIC KEY — NOT GENERATED",
                button: "GENERATE BOB KEYS"
            }
        ]
    },

    exchange: {
        number: "03",
        title: "Public Key Exchange",
        subtitle: "Share public keys. Keep private keys local.",
        description:
            "Alice sends her public key to Bob, and Bob sends his public key to Alice.",

        cards: [
            {
                label: "ALICE → BOB",
                title: "Alice's Public Key",
                description: "The public key Alice makes available to Bob.",
                placeholder: "WAITING FOR ALICE'S PUBLIC KEY"
            },
            {
                label: "BOB → ALICE",
                title: "Bob's Public Key",
                description: "The public key Bob makes available to Alice.",
                placeholder: "WAITING FOR BOB'S PUBLIC KEY"
            }
        ]
    },

    shared: {
        number: "04",
        title: "Shared Secret",
        subtitle: "Two calculations. One identical result.",
        description:
            "Both participants independently compute a shared secret using their own private key and the other participant's public key.",

        cards: [
            {
                label: "ALICE'S CALCULATION",
                title: "Alice computes the secret",
                description: "Alice uses her private key and Bob's public key.",
                placeholder: "X25519 ( Alice Private Key, Bob Public Key )\n\nRESULT — WAITING"
            },
            {
                label: "BOB'S CALCULATION",
                title: "Bob computes the secret",
                description: "Bob uses his private key and Alice's public key.",
                placeholder: "X25519 ( Bob Private Key, Alice Public Key )\n\nRESULT — WAITING"
            },
            {
                label: "VERIFICATION",
                title: "Compare both results",
                description: "The two calculated shared secrets should match.",
                placeholder: "ALICE SECRET  =  BOB SECRET\n\nSTATUS — NOT VERIFIED",
                full: true
            }
        ]
    },

    security: {
        number: "05",
        title: "Key Derivation",
        subtitle: "Turn shared material into a usable key.",
        description:
            "HKDF derives cryptographic key material from the shared secret using a defined derivation process.",

        cards: [
            {
                label: "HKDF",
                title: "Key Derivation Function",
                description: "Prepare the shared secret for use by the encryption stage.",
                placeholder: "INPUT — SHARED SECRET\nOUTPUT — DERIVED KEY"
            },
            {
                label: "DERIVATION PARAMETERS",
                title: "Salt and Context",
                description: "Configure the parameters used by the key derivation process.",
                placeholder: "SALT — PENDING\nINFO — PENDING"
            }
        ]
    },

    encryption: {
        number: "06",
        title: "Encryption",
        subtitle: "Use the derived key to protect a message.",
        description:
            "Explore authenticated encryption and decryption using ChaCha20-Poly1305.",

        cards: [
            {
                label: "ENCRYPTION",
                title: "Plaintext Message",
                description: "A message will be encrypted using the derived key.",
                placeholder: "ENTER MESSAGE\n\nENCRYPTED OUTPUT — PENDING"
            },
            {
                label: "DECRYPTION",
                title: "Recover the Message",
                description: "Verify and decrypt the protected message.",
                placeholder: "CIPHERTEXT — PENDING\n\nDECRYPTED MESSAGE — PENDING"
            }
        ]
    },

    simulation: {
        number: "07",
        title: "MITM Simulation",
        subtitle: "What happens when a third party interferes?",
        description:
            "Explore a conceptual Man-in-the-Middle scenario and understand why key agreement alone does not authenticate identities.",

        cards: [
            {
                label: "PARTICIPANTS",
                title: "Alice, Eve and Bob",
                description: "A visual explanation of an intercepted communication.",
                placeholder: "ALICE  ↔  EVE  ↔  BOB"
            },
            {
                label: "SECURITY INSIGHT",
                title: "Authentication Matters",
                description: "X25519 establishes shared key material, but does not by itself prove who the other participant is.",
                placeholder: "KEY AGREEMENT ≠ AUTHENTICATION"
            }
        ]
    }
};


function setActiveSidebar(section) {
    sidebarLinks.forEach(item => {
        item.classList.toggle("active", item.dataset.section === section);
    });
}


function openModule(section) {
    const page = modulePages[section];
    if (!page) return;

    setActiveSidebar(section);
    overviewContent.classList.add("hidden");
    moduleContent.classList.remove("hidden");

    headerTitle.innerHTML = `${page.title} <span class="heading-muted">/ Module ${page.number}</span>`;

    const cardsHTML = page.cards.map((card, index) => {
        const isPending = /WAITING|PENDING|NOT GENERATED|ENTER MESSAGE|ALICE  ↔|KEY AGREEMENT/.test(card.placeholder);

        return `
            <article class="module-card ${card.full ? "full-width" : ""}">
                <span class="module-card-label">${card.label}</span>
                <h3>${card.title}</h3>
                <p>${card.description}</p>

                <div class="module-placeholder ${isPending ? "" : "has-data"}">
                    ${card.placeholder.replace(/\n/g, "<br>")}
                </div>

                ${card.button ? `
                    <button class="outline-btn module-action" data-module-btn="${section}" data-card-index="${index}">
                        ${card.button} <span>↗</span>
                    </button>
                ` : ""}
            </article>
        `;
    }).join("");

    moduleContent.innerHTML = `
        <button class="module-back" id="backToOverview">
            ← BACK TO OVERVIEW
        </button>

        <div class="module-heading">
            <div class="eyebrow">
                MODULE ${page.number} / X25519 PROTOCOL
            </div>

            <h1>${page.title}</h1>
            <p><strong>${page.subtitle}</strong><br>${page.description}</p>
        </div>

        <div class="module-grid">
            ${cardsHTML}
        </div>
    `;

    document.getElementById("backToOverview")
        .addEventListener("click", showOverview);

    moduleContent.querySelectorAll("[data-module-btn]").forEach(btn => {
        btn.addEventListener("click", () => {
            showToast("Waiting for Python backend integration.");
        });
    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


function showOverview() {
    moduleContent.classList.add("hidden");
    overviewContent.classList.remove("hidden");

    setActiveSidebar("overview");
    headerTitle.innerHTML = `Key Exchange <span class="heading-muted">/ Overview</span>`;
}


sidebarLinks.forEach(link => {
    link.addEventListener("click", () => {
        const section = link.dataset.section;

        if (section === "overview") {
            showOverview();
        } else {
            openModule(section);
        }
    });
});


// Future backend actions
const actionButtons = document.querySelectorAll("[data-action]");

actionButtons.forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.action;

        if (action === "keygen") {
            showToast("Key Generation module is waiting for backend integration.");
        }

        if (action === "next") {
            openModule("exchange");
        }
    });
});

/* =========================================================================
   [TEMPORARY MOCK + PRESENTATION DEMO] — DELETE WHEN BACKEND IS CONNECTED
   ========================================================================= */
(() => {
    const mockState = {
        alice: null,
        bob: null,
        shared: null,
        derived: null,
        step: 1
    };

    let demoTimers = [];

    function randomHex(bytes = 32) {
        const arr = new Uint8Array(bytes);
        crypto.getRandomValues(arr);
        return Array.from(arr, b => b.toString(16).padStart(2, "0")).join("");
    }

    function stopPresentation() {
        demoTimers.forEach(id => clearTimeout(id));
        demoTimers = [];

        const symbol = document.querySelector(".exchange-symbol");
        if (symbol) {
            symbol.style.boxShadow = "";
            symbol.style.borderColor = "";
        }
    }

    function resetDemoState() {
        stopPresentation();
        mockState.alice = null;
        mockState.bob = null;
        mockState.shared = null;
        mockState.derived = null;
        mockState.step = 1;

        document.querySelectorAll("#overviewContent .party-card").forEach(card => {
            const privEl = card.querySelector(".private-value");
            const pubEl = card.querySelector(".public-value");
            const pubState = card.querySelectorAll(".key-state")[1];

            privEl.textContent = "Not generated yet";
            privEl.style.color = "";
            pubEl.textContent = "Waiting for generation...";
            pubEl.style.color = "";
            pubState.textContent = "○ PENDING";
            pubState.style.color = "";
        });

        document.querySelector(".progress-count").innerHTML = `01 <span>/ 05</span>`;
        document.querySelector(".progress-fill").style.width = "8%";

        document.querySelectorAll(".step-item").forEach((item, idx) => {
            const badge = item.querySelector(".step-state");
            if (idx === 0) {
                item.classList.add("current");
                if (badge) badge.textContent = "CURRENT";
            } else {
                item.classList.remove("current");
                if (badge) badge.remove();
            }
        });

        modulePages.keygen.cards[0].placeholder = "PRIVATE KEY — NOT GENERATED\nPUBLIC KEY — NOT GENERATED";
        modulePages.keygen.cards[1].placeholder = "PRIVATE KEY — NOT GENERATED\nPUBLIC KEY — NOT GENERATED";
        modulePages.exchange.cards[0].placeholder = "WAITING FOR ALICE'S PUBLIC KEY";
        modulePages.exchange.cards[1].placeholder = "WAITING FOR BOB'S PUBLIC KEY";
        modulePages.shared.cards[0].placeholder = "X25519 ( Alice Private Key, Bob Public Key )\n\nRESULT — WAITING";
        modulePages.shared.cards[1].placeholder = "X25519 ( Bob Private Key, Alice Public Key )\n\nRESULT — WAITING";
        modulePages.shared.cards[2].placeholder = "ALICE SECRET  =  BOB SECRET\n\nSTATUS — NOT VERIFIED";
        modulePages.security.cards[0].placeholder = "INPUT — SHARED SECRET\nOUTPUT — DERIVED KEY";
        modulePages.security.cards[1].placeholder = "SALT — PENDING\nINFO — PENDING";
        modulePages.encryption.cards[0].placeholder = "ENTER MESSAGE\n\nENCRYPTED OUTPUT — PENDING";
        modulePages.encryption.cards[1].placeholder = "CIPHERTEXT — PENDING\n\nDECRYPTED MESSAGE — PENDING";
    }

    function updateProgress(step) {
        if (step <= mockState.step) return;
        mockState.step = step;

        const widths = { 1: "8%", 2: "30%", 3: "55%", 4: "78%", 5: "100%" };
        document.querySelector(".progress-count").innerHTML = `0${step} <span>/ 05</span>`;
        document.querySelector(".progress-fill").style.width = widths[step];

        document.querySelectorAll(".step-item").forEach((item, idx) => {
            const stateBadge = item.querySelector(".step-state");
            if (idx + 1 < step) {
                item.classList.add("current");
                if (stateBadge) stateBadge.textContent = "DONE";
            } else if (idx + 1 === step) {
                item.classList.add("current");
                if (!stateBadge) {
                    const span = document.createElement("span");
                    span.className = "step-state";
                    span.textContent = "CURRENT";
                    item.appendChild(span);
                } else {
                    stateBadge.textContent = "CURRENT";
                }
            }
        });
    }

    function syncMockModules() {
        if (mockState.alice) {
            modulePages.keygen.cards[0].placeholder =
                `PRIVATE KEY:\n${mockState.alice.priv}\n\nPUBLIC KEY:\n${mockState.alice.pub}`;
            modulePages.exchange.cards[0].placeholder =
                `ALICE PUBLIC KEY (32 BYTES):\n${mockState.alice.pub}`;
        }

        if (mockState.bob) {
            modulePages.keygen.cards[1].placeholder =
                `PRIVATE KEY:\n${mockState.bob.priv}\n\nPUBLIC KEY:\n${mockState.bob.pub}`;
            modulePages.exchange.cards[1].placeholder =
                `BOB PUBLIC KEY (32 BYTES):\n${mockState.bob.pub}`;
        }

        if (mockState.alice && mockState.bob) {
            mockState.shared = mockState.shared || randomHex(32);
            mockState.derived = mockState.derived || randomHex(32);

            modulePages.shared.cards[0].placeholder =
                `X25519 ( Alice Priv, Bob Pub )\n\nSHARED SECRET:\n${mockState.shared}`;
            modulePages.shared.cards[1].placeholder =
                `X25519 ( Bob Priv, Alice Pub )\n\nSHARED SECRET:\n${mockState.shared}`;
            modulePages.shared.cards[2].placeholder =
                `ALICE SECRET  =  BOB SECRET\n\nSTATUS — VERIFIED ✓ (MATCH)`;

            modulePages.security.cards[0].placeholder =
                `INPUT — ${mockState.shared.slice(0, 24)}...\n\nDERIVED KEY (HKDF-SHA256):\n${mockState.derived}`;
            modulePages.security.cards[1].placeholder =
                `SALT — 9f8e7d6c5b4a3f2e1d0c9b8a\nINFO — "CIPHER-X25519-v1"`;

            modulePages.encryption.cards[0].placeholder =
                `PLAINTEXT — "Hello Bob, X25519 works!"\n\nCIPHERTEXT (ChaCha20-Poly1305):\n${randomHex(28)}`;
            modulePages.encryption.cards[1].placeholder =
                `TAG VERIFIED ✓\n\nDECRYPTED MESSAGE — "Hello Bob, X25519 works!"`;
        }
    }

    function generateFor(party, silent = false) {
        mockState[party] = { priv: randomHex(32), pub: randomHex(32) };

        const cardIndex = party === "alice" ? 0 : 1;
        const partyCard = document.querySelectorAll("#overviewContent .party-card")[cardIndex];

        partyCard.querySelector(".private-value").textContent = mockState[party].priv;
        partyCard.querySelector(".private-value").style.color = "#edf5ff";

        partyCard.querySelector(".public-value").textContent = mockState[party].pub;
        partyCard.querySelector(".public-value").style.color = party === "alice" ? "#5de4f4" : "#a78bfa";

        const states = partyCard.querySelectorAll(".key-state");
        states[1].textContent = "● READY";
        states[1].style.color = "#65e6b3";

        syncMockModules();

        if (mockState.alice && mockState.bob) {
            updateProgress(2);
            if (!silent) showToast("Both key pairs generated! Ready for exchange.");
        } else if (!silent) {
            showToast(`${party === "alice" ? "Alice" : "Bob"}'s mock key pair generated.`);
        }
    }

   function runPresentationMode() {
        showOverview();
        resetDemoState();

        const stepDelay = 3500; // الوقت بالمللي ثانية بين كل خطوة والتانية (3.5 ثانية)

        showToast("Presentation Mode: Starting full walkthrough...");

        demoTimers.push(setTimeout(() => {
            generateFor("alice", true);
            openModule("keygen");
            showToast("Step 1/5: Alice generates her key pair.");
        }, stepDelay * 0.5));

        demoTimers.push(setTimeout(() => {
            generateFor("bob", true);
            openModule("keygen");
            showToast("Step 1/5: Bob generates his key pair.");
        }, stepDelay * 1.5));

        demoTimers.push(setTimeout(() => {
            openModule("exchange");
            showToast("Step 2/5: Public keys exchanged over public channel.");
        }, stepDelay * 2.5));

        demoTimers.push(setTimeout(() => {
            openModule("shared");
            showToast("Step 3/5: Both parties compute the identical Shared Secret.");
        }, stepDelay * 3.5));

        demoTimers.push(setTimeout(() => {
            openModule("security");
            showToast("Step 4/5: Encryption key derived via HKDF.");
        }, stepDelay * 4.5));

        demoTimers.push(setTimeout(() => {
            openModule("encryption");
            showToast("Step 5/5: Message encrypted & verified with ChaCha20-Poly1305.");
        }, stepDelay * 5.5));

        demoTimers.push(setTimeout(() => {
            showOverview();
            showToast("Walkthrough complete! All 5 steps verified.");
        }, stepDelay * 6.5));
    }

    // Override mode switch buttons cleanly
    const freshModeButtons = [];
    document.querySelectorAll(".mode-btn").forEach(btn => {
        const clone = btn.cloneNode(true);
        btn.replaceWith(clone);
        freshModeButtons.push(clone);
    });

    freshModeButtons.forEach(button => {
        button.addEventListener("click", () => {
            freshModeButtons.forEach(b => b.classList.remove("active"));
            button.classList.add("active");

            if (button.dataset.mode === "presentation") {
                runPresentationMode();
            } else {
                stopPresentation();
                showToast("Interactive Mode selected. Manual control active.");
            }
        });
    });

    // Override Overview keygen buttons cleanly
    document.querySelectorAll('#overviewContent [data-action="keygen"]').forEach((btn, idx) => {
        const clone = btn.cloneNode(true);
        btn.replaceWith(clone);
        clone.addEventListener("click", () => {
            stopPresentation();
            generateFor(idx === 0 ? "alice" : "bob");
        });
    });

    // Hook into module opening to support module buttons & progress updates
    const originalOpenModule = openModule;
    openModule = function (section) {
        originalOpenModule(section);

        if (mockState.alice && mockState.bob) {
            if (section === "exchange") updateProgress(3);
            if (section === "shared" || section === "security") updateProgress(4);
            if (section === "encryption") updateProgress(5);
        }

        if (section === "keygen") {
            moduleContent.querySelectorAll("[data-module-btn]").forEach(btn => {
                const clone = btn.cloneNode(true);
                btn.replaceWith(clone);
                clone.addEventListener("click", () => {
                    stopPresentation();
                    const party = Number(clone.dataset.cardIndex) === 0 ? "alice" : "bob";
                    generateFor(party);
                    openModule("keygen");
                });
            });
        }
    };
})();