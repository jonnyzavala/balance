# Balance private stage: local acceptance work

This exercise uses only invented records and in-memory HTTPS endpoints bound to the same cloud computer's loopback address. It is not the live Balance app, not a hosted staging service, and not a provider login or production database. The browser app does not load the harness.

Run the checks with Node 22+ and OpenSSL:

`node --test tests/local-vault-stage.test.cjs`

The test generates its own throwaway certificate and trusts only that certificate for its connection; it does not disable TLS verification. It creates separate fixture owners, a partner, an expired session and a device that is revoked before testing. The server derives ownership from a trusted fixture session instead of request fields. It accepts only ciphertext envelopes with a matching expected revision, sets no-store, and rejects requests from other origins. Two simultaneous saves based on the same revision cannot both win. The test client can open its fictional record using the expected record address, but not when given a different address.

The harness cannot verify a hosted login, live database authorization, recovery of an unlock key, iPhone behavior, or durable migration and rollback. Memory resets with server restart; fixture account issuance is not a sign-in implementation. Do not enroll real records. Exercise those gates against a separate, access-restricted HTTPS test deployment using synthetic accounts only. No edits to the current deployment, current sync project, or account settings are implied by these local tests.

First handoff: arrange an unlisted, sign-in-only test copy on a separate host so the owner can open it on an iPhone. Before labeling it ready for real data, verify actual login isolation and revocation first, then verify synthetic recovery, import/rollback, offline behavior and PDF export on the physical phone.
