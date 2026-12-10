# Private storage implementation gate
No real clinical records in the preview or existing shared snapshot. Public repository contains only synthetic fixtures and code.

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
