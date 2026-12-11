# Private record envelopes

## Legacy passphrase envelope

`privacy/private-record-envelope.js` is used by the deployed personal browser-local vault and by explicit legacy-backup import in the new owner-key UI. It is not an unwired prototype. The isolated device-test and actual personal scopes remain distinct. The following describes its unchanged v1 cryptographic format.

- `seal(jsonText, passphrase, scope)` accepts a valid Unicode JSON object or array serialized as text (maximum 1 MiB UTF-8). It returns a v1 envelope with the suite identifier, random 16-byte salt, random 12-byte nonce, and authenticated ciphertext including its 16-byte tag. The byte values use canonical, unpadded base64url.
- `open(envelope, passphrase, scope)` returns the original JSON text after authentication. It rejects malformed or unsupported envelope formats, altered contents and wrong passphrases without returning partial content. The caller still needs to enforce the private-record schema and discard decrypted content on lock.
- V1 is fixed to Web Crypto PBKDF2-SHA-256 with 600,000 iterations and AES-256-GCM. Keys are non-extractable; the version, suite, salt, nonce and external scope are bound to authentication. The expected scope is an opaque 1–160-character ASCII address for the owner and record (letters, digits, underscore, slash and hyphen), supplied independently by the caller. Never infer it from a backend-provided envelope. This prevents a ciphertext for one scope from opening in another; replay within the same scope still needs revisions and rollback controls.
- A passphrase must have at least 16 Unicode code points and fit within 1,024 UTF-8 bytes. It is used exactly as entered, without normalization or trimming. The minimum is not an entropy guarantee. Choose and review a high-entropy unlock, recovery and key-rotation plan, and test unlock costs on supported devices before adopting this format.
- The adapter clears temporary plaintext/passphrase byte arrays where practical; JavaScript strings, internal runtime copies, and an unlocked client cannot be reliably scrubbed by this adapter. It does not hide sizes or access patterns, secure an already compromised device, authorize access, or remove copies already on another device.

Verification: `node --test tests/private-record-envelope.test.cjs` covers fictional round trips, salt/nonce independence, wrong key/scope, tampering and input constraints. Private records do not enter the ordinary owner-sync snapshot.

## Owner-key envelope and transport

`privacy/owner-vault-crypto.js` uses a newly generated 256-bit `balance1-` master. It derives separate enrollment and AES-GCM keys with HKDF-SHA256. Workspace and key epoch bind both derivation and authentication; each write uses a fresh 96-bit nonce. Only the enrollment credential reaches the backend. The master remains in memory.

`privacy/owner-vault-client.js` validates domain plaintext before acceptance, persists only ciphertext and revision metadata, distinguishes pending/offline/conflict states, and rejects stale local or cloud writes. Explicit cloud replacement preserves pending ciphertext in a recovery slot. Key replacement is atomic at the server and has a saved-new-key recovery path if acknowledgement or local persistence fails.

`tests/owner-vault-crypto.test.cjs`, `tests/owner-vault-client.test.cjs`, `tests/vault-database.sql` and `tests/owner-integration.cjs` cover the separate cryptographic, synchronization, real permission and UI boundaries using fictional records. See PROJECT_STATE for executed results and hosting status; the existence of source alone is not a deployed acceptance claim.
