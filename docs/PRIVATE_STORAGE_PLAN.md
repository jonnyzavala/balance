# Private records: current architecture and transition

The legacy personal Site has a deployed encrypted browser-local vault, using database `balance-personal-ratings` and authenticated scope `balance/personal-checkins/v1`. It is not the isolated device-test vault, and its hosting login does not provide cloud backup. Keep its encrypted backup and passphrase during any move; preserve its owner-only audience.

The v0.13.29 integration introduces a dedicated origin for the whole app and an additive `balance_vault` backend containing encrypted envelopes, derived-enrollment hashes and bounded revision/device metadata. The ordinary snapshot stays separate and remains unencrypted at the application layer. A newly generated 256-bit master stays in browser memory; HKDF separates enrollment from AES-GCM encryption. Workspace and key epoch are authenticated. Existing ordinary device membership alone does not grant private access.

Local ciphertext is saved before synchronization. Atomic local revisions and server revision/epoch checks protect concurrent edits. Explicit cloud adoption archives pending local ciphertext. Key replacement requires current-key proof, installs new ciphertext/hash/epoch atomically and revokes other private devices. Ordinary-device revocation alone cannot invalidate a copied master used by a fresh identity; use private key replacement for that purpose.

Migration requires an explicitly selected encrypted backup, local decryption with the old key/passphrase, validation and counts/date review, and an empty destination. Keep IDs and metadata. Never automatically erase the old vault or import the isolated device-test scope. Recovery archives retain their original key epoch; keep the corresponding old key for those backups.

The new shell starts owner-private. Removing its ChatGPT hosting gate requires explicit authorization for publicly reachable application code, while API permissions and encrypted records remain private. Never change the legacy Site's audience or embed credentials in deployment files. See PROJECT_STATE for actual deployment and test evidence; native iPhone sharing, installation and password-manager acceptance are distinct remaining checks.

The app trusts its scripts, browser and unlocked device. Encryption cannot protect an unlocked session from malicious code or erase downloaded copies. No claim of absolute confidentiality, HIPAA compliance, biometric unlock, or keyless encrypted recovery is made.

## Archived initial gate (superseded by the current architecture above)

The following describes the earlier prototype, before the deployed personal vault. It does not disable or reclassify the current real-data implementation. Its separation and verification goals remain relevant; its fictional-only/deployment status statements are historical.

## Proposed clinical architecture (not deployed)
- Dedicated HTTPS origin for Balance; no other app scripts or service workers share it. Choose hosting/domain before migration; no purchase authorized.
- Owner-private collection separate from any explicitly shared workspace. Server derives identity from verified authentication; deny by default, never trust client owner IDs. No public read/write grants.
- Encrypt sensitive payloads client-side using authenticated encryption and a reviewed key lifecycle. Never store plaintext keys alongside ciphertext; define device unlock, recovery, rotation and loss behavior before enabling. Encryption does not protect an unlocked compromised device.
- No clinical content in logs, analytics, URLs, crash reports, GitHub, service-worker caches or notification previews. Reports generated locally, explicitly exported.
- Preserve existing snapshot until verified migration. Export locally, validate schema and record counts, import into new origin, compare, confirm recovery, then optionally remove old copies. No automatic deletion.

## Acceptance tests using synthetic accounts only
- Anonymous, unrelated owner, shared partner, revoked device and stale revision cannot read or mutate owner-private records.
- Owner can create, update, recover and export; no plaintext visible in backend payloads or ordinary logs.
- Cross-origin storage/service-worker isolation; CSP and dependency audit; offline lock/recovery and device revocation behavior documented.
- Report exclusion affects export only; verify actual printed output and no automatic transmission.
- Existing data survives migration and rollback; old client cannot overwrite new private records.

Do not claim HIPAA compliance or complete confidentiality. Existing authorized offline copies cannot be remotely guaranteed erased. No production change until gates verified.

## Current implementation boundary
The owner-only fictional test copy already provides a separate HTTPS viewing surface. It has no durable clinical storage, migration, production authorization, or link to ordinary app records. Its existence does not satisfy the clinical release gate. The local [synthetic HTTPS harness](PRIVATE_STAGE.md), [encrypted-record envelope](PRIVATE_RECORD_ADAPTER.md), and [release gates](RELEASE_GATES.md) cover different parts of the work. Keep all real-data paths disabled until the entire boundary, key lifecycle, migration and native review are verified.
