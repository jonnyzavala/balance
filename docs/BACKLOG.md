# Balance development backlog

## Active queue (supersedes historical checkpoints)

- v0.13.54 merged in #94 (`229a28c5`); both browser and visual gates passed. v0.13.55 candidate unifies native Mood axis with report logic and adds multi-range label geometry regression. Verify candidate gates; then installed-device acceptance only unless concrete defects are reproduced. No feature expansion.

- Review the installed iPhone release, native sheet sizing and real report readability. Report export audit measured three pages with fourteen synthetic topics. The v0.13.53 correction adds clearance above summary values.

### Prior release checkpoints

- v0.13.52 candidate: report visual hierarchy, grouped supported factors and compact continuous agenda, no single-day trend or caveat-only page. Verify actual page count and visual/phone acceptance. Merge #90 and #91 before this candidate.

- v0.13.51: shared weekday/date axes and metric identities; sleep duration labels; grouped lifestyle comparison cards with a shared conservative display threshold; unsupported comparisons fully hidden in Patterns and personal reports. Full release gates pending; depends on v0.13.50.
- Remaining: report visual hierarchy, grouped discussion agenda, phone-friendly export, remaining date/identity audit and real-device review.

- v0.13.50 verification correction: ordinary report date-only sheet, no visible coverage block or expanding spacer. Keep narrow-device height assertion; rerun full gates.

- v0.13.50 candidate: Stage 1 check-in cards and consistent popup shells, compact agenda. Full verification pending.
- Stage 2: Patterns comparison review: one meaningful factor card, readable metrics and evidence thresholds; no sparse comparison explosion.
- Stage 3: Report date-only popup with no coverage block, colorful visual summaries, shared supported comparison model, compact grouped agenda and shorter PDF/PNG. Verify actual exported pages and on-device usability.

- v0.13.49 candidate: one automatic personal report, unified discussion agenda, compact two-column phone preview and 3:5 portrait exports. Work/exception day treatment and old record compatibility. Full gates pending.
- v0.13.48 merged in #88 (`c331cbe`); both release gates passed.

- v0.13.48 refinement: two-column compact export modules with full-width charts/tables, shared pagination, geometry coverage and explicit shared script foundation invariant. Await fresh release checks.

- v0.13.48 candidate: live same-workspace lifestyle data, native comparison cards, optional independent Sleep report, modular PDF/PNG pagination and descriptive findings, local clinician topic paste. Full gates pending. Next: direct schedule/activity/intention modules, visual parity and page-by-page preview, final actual export review. Personal topics must be saved locally, not committed to public source.
- v0.13.47 merged in #87 (`160f943`); both release gates passed.

- v0.13.47 candidate: owner-requested intention display clarification (one decimal, bold headline, directional subtitle, counts and weighting labels). No calculation or record changes. Full release gates pending.

- **Implementation roadmap complete.** v0.13.46 merged in #85 (`5e44433`); corrected head passed full browser and snapshot gates (49092063059 / 49092063065). Main manifest confirms 0.13.46.
- Outstanding acceptance only: verify hosted version/installed origin and physical iPhone usability, offline/sync behavior, and report share/save/print. Public manifest retrieval unsuccessful; do not claim deployment, outage, or native device acceptance. See active handoff and release gates. Reopen development for concrete defects, not additional features.


- v0.13.46 verification repair: correct sticky Settings scroll clearance and explicit host chapter matching for Today dock. Initial visual gate passed; both browser suites require rerun without relaxing assertions.
- v0.13.46 candidate: subsection scroll continuity and persistent-header/dock clearance. Full browser and snapshot gates pending. Final hosted deployment and physical iPhone acceptance remain open.
- v0.13.45 merged in #84 (`6129312`); exact head passed both gates before retargeting to its merged predecessor. Native ordinary report preparation and preview now integrated.
- v0.13.44 merged in #83 (`053c5a8`); corrected export tests and both release gates passed.

- v0.13.45 candidate: native report preparation and preview with one existing selection engine; persistent Prepare report footer, compact controls. Stacked on corrected #83; require both release gates and merge predecessor first. Physical device and independent hosting verification remain open.

- v0.13.44 verification repair: inspect the generated Blob in tests rather than fetch a blob URL blocked by CSP; verify real Chromium download and cleanup. Both browser gates require rerun; visual passed on initial head.
- v0.13.44 candidate: top-level ordinary report preview with persistent export controls and same selected model. Full gates pending. Native report selection editor, real device share/print and hosting verification remain open.
- v0.13.43 merged in #82 (`97333a7`); both release gates passed on the head prior to retarget to the merged predecessor.
- v0.13.42 merged in #81 (`6723634`); both release gates passed.

- v0.13.43 candidate: native Mood report date handoff, single report editor, explicit content selection. Stacked on #81; merge/retarget in order. Fully native report presentation and actual iPhone acceptance remain open.

- v0.13.42 candidate: native Mood date continuity and focus correction, secondary controls. Full release gates pending; native report presentation and installed-device acceptance remain open.
- v0.13.41 merged in #80 (`c8568ed`); required browser and visual gates passed. Compact four-tab density pass landed.

- v0.13.41 candidate: Stage 05 first compact-density pass across Today, Actions, Plans and Balance. Required full browser and snapshot checks pending. Continue native report integration, visual and actual iPhone acceptance.
- v0.13.40 merged in #79 (`80d0658`); final Chromium/WebKit and snapshots passed. Shared controls and contextual reconciliation now landed; remaining secondary/native review separate.

- v0.13.40 verification repair: align canonical owner HTML/JS with the candidate, and reconcile five legacy browser assertions with the approved shared task editor and auto-selected History date. Prior visual checks passed; final browser/snapshot gates remain required. No additional runtime behavior changes in this repair.

- v0.13.40 staged: shared notched controls, narrow date/time layouts, reduced spacing and canonical History moment logging, and direct shared completion editor for unrated Tasks (optional inline intention remains). Today action shortcuts route to the intended lists and History reveals newly saved moments instead of leaving them hidden by old filters. Plans preserve originating shortcuts and show the saved calendar date; completion cancellation returns focus to the original plan. Focused appointment reports return to the originating clinician agenda, use an explicit start date when no prior visit exists, and distinguish preview editing from closing the shell. Stage 03/04 partial; PR #79 targets main after #78 merged; final gates required. Remaining cross-tab review and density audit next.
- v0.13.39 merged in #78 (a81d210); fresh Chromium, WebKit and snapshot gates passed. Live hosting remains unverified.
- v0.13.38 merged in #76 (12770be), both gates passed.

- v0.13.39 staged after #76: native Balance mood trends, metric toggles, compact dated history and native edits; focused report, clinician/lifestyle views and date-range improvements implemented; native report form and cross-tab audit remain. Do not merge before unified logging. Initial snapshots passed; repeat browser verification pending after inherited ritual fix.

- Approved next: native check-in and shared date controls, then date-aware action completion, Balance-native mood/report review, common sliders/date range sizing, then cross-tab workflow reconciliation and full density audit. See current product specification for acceptance criteria. Preserve contextual shortcuts; one editor/data path per record type.

- v0.13.38 candidate: native shared check-in and Today-default date presets for new moments/actions/plan completions; Repeat CI pending after three test interaction corrections. Next: native Balance mood trends and report review; shared controls and density audit.
- v0.13.37 merged in #75 (595e076); both release gates passed.
- v0.13.36 merged in #74 (21b5327); browser and snapshot gates passed. Native acceptance and dedicated-origin publication unverified.
- v0.13.35 merged in #72 (911a949); browser and snapshot gates passed.
- PR #73 interaction feedback is unmerged and superseded for this version; revisit after wellbeing acceptance.
- v0.13.34 merged in #71 (662f543); required browser and snapshot gates passed. Dedicated-origin publication unverified.

- v0.13.33 merged in #70 (1ba0b03); Chromium, WebKit and snapshot gates passed after phone-width select sizing fixes. Dedicated-origin publication unverified. Native packaging/haptics remain separate.

- v0.13.32 merged in #69 (d13c434); both browser and snapshot gates passed. Owner reported seeing v0.13.32; exact live origin not independently verified.

- v0.13.31 merged in #68 (19e9c82); both browser and snapshot gates passed. Dedicated-site publication remains unverified.

- Packaging cleanup merged in #66 (67520a1); browser and snapshot gates passed. Future dedicated-site publication remains separate.
- v0.13.30 merged in #67 (e4714dc); both browser and snapshot gates passed. Dedicated-site publication remains unverified.
- First-device setup and optional reviewed encrypted backup import are user-controlled; native iPhone acceptance remains open.
- Continue live provider/daylight verification, visual fidelity in both themes and incremental dormant-code cleanup. Preserve current four tabs, horizontal intention indicator, emblem, and useful everyday workflows. Do not restore Our World/island, achievements/collectibles, Classic or obsolete category navigation.
- Historical entries below preserve evidence only; statements such as sample-only clinical features, opt-in preview, and retired world tools do not describe the current release.

## Current release · One-key integration (v0.13.29)

[PR #63](https://github.com/jonnyzavala/balance/pull/63) merged as `9883c5f`. v0.13.29 is live on GitHub Pages, and the dedicated Site is published as version 1 with explicitly approved public access to the app shell. Direct page entry without ChatGPT login is verified; private records retain device/key authorization and encryption.

- **Implemented:** the complete app on a dedicated origin, in-app private check-ins/reports, one new generated master key, separate enrollment/encryption material and explicit private-device authorization. Encrypted pending changes, revision conflicts, durable recovery copies, key replacement, reviewed empty-vault backup import and selected in-app lifestyle transfer are present.
- **Private UI:** restored native inclusion checkboxes, eleven wellbeing slider notches, 0/5/10 labels, selected-section navigation and inherited light/dark theme. Compact connection/recovery gates and heading focus preserve the phone workflow without opening the keyboard immediately.
- **Backend verified:** additive encrypted storage is deployed. All 57 synthetic authorization/concurrency checks passed against live PostgreSQL 17 in a rolled-back transaction; ordinary dispatcher/wrapper definition hashes are unchanged. Existing evidence remains in the active handoff.
- **Preserved boundaries:** existing installations and the legacy private Site remain intact, with no automatic migration or deletion. Ordinary synchronized data is still not application-encrypted. New-key private access does not turn an old everyday-sync credential into a private-record credential.
- **Verified release:** required browser/snapshot gates passed on head `7d50a4b` (runs `48717654905` / `48717655191`). Chromium 59 passed, WebKit 58 passed plus one existing offline-emulation skip, Node 58 passed and database 57 passed. The first-tap focus bug and modal-close refresh are fixed; final phone-width screenshots were reviewed in both engines. Pages deployment `48718198150` succeeded and all 24 shell/versioned files matched live hashes. Dedicated Site version 1, source `e251b8e`, deployment `appgdep_6b1b84e711bc8191967fe65e4e80f107`, returned terminal success.
- **Hosting complete:** the user explicitly approved public access to the new app shell. Only the new Site changed audience (policy revision 2); public redeployment `appgdep_6b1b871fc3e88191ada1f10fab879ec6` succeeded. A browser with no Site login opened the app directly. The legacy report Site remains owner-private, confirmed by native metadata. No further audience approval is needed.
- **Next action:** user-controlled first-device connection to the existing workspace and optional reviewed encrypted-backup import, followed by native iPhone/two-device acceptance. No real data has been migrated automatically.

## Previous release · v0.13.28 published

v0.13.28 is merged and live through PR #61 (`b03efd7`). Its verified scope remains below; the v0.13.29 release and next action above control the active development queue. Dated checkpoints preserve historical evidence rather than re-opening superseded requirements.

### Implemented and released

- Compact Actions rows, stable grouping by saved intention, a one-at-a-time “This time” completion slider, and equal-width Tasks / Little Rituals / Adventures controls.
- Standard Today chapter with a ten-second greeting and gradual change to Today, grouped date/day settings, restored home-before-dark target, adventures and opportunities higher in the page, bounded pending intentions, and four consistent fixed logging controls.
- Equal Balance subviews, stepped 7/30/90-day range, moment/time weighting and prominent report link. New logging requires explicit intention; historical unrated entries remain intact in a finish-logging queue. Togetherness remains separate; unknown older sleep/presence values are preserved. Duration presets use a notched slider. Opening or editing forms does not automatically focus a text/date field.
- Private `/#report` navigation through unlock, direct report dates, consistent shortcuts, and no text-field autofocus. Existing actual-rating edits, clinician agendas, selected report content, PDF/PNG and print are in the private source; publication is separate from GitHub Pages.
- Outdoor minutes and missingness in the v2 lifestyle transfer; backward-compatible import, encrypted payload v4, complete-day-only comparisons and exclusion notes in optional reports. No automatic cross-origin transfer or inferred daylight exposure.

### Verified release

- Required `browser` and `snapshots` gates passed for PR #61 head `ca51bd8`: Chromium 55 passed, WebKit 54 passed plus one existing offline-emulation skip, and Node 30 passed. Final WebKit and Chromium phone screenshots were reviewed in both themes.
- Pages deployment succeeded, the live marker reports `0.13.28`, and all 14 shell/release/asset files match merged source hashes. The existing owner-only private source is published as version 5 (`3e65af5`, terminal deployment success).
- The old device-test vault remains separate from actual personal check-ins. Distinct database names and authenticated scopes prevent accidental migration; regression verifies old ciphertext remains unchanged and test backups cannot enter the personal vault.

### Continuing acceptance and cleanup

- **Installed iPhone acceptance:** safe areas, large text, VoiceOver, keyboard/date pickers, reduced motion, foreground/background behavior, native audio/haptics, offline update and confirmed two-device sync. Verify PDF/PNG share/save and encrypted backup/restore with synthetic data in a separate test context. Desktop browser tests do not close this item.
- **Live provider and atmosphere review:** verify city forecast availability, timezone/daylight edge cases, home-before-dark timing, and rain/cozy/audio behavior against the active interface. Existing logic and controls do not prove a live provider works.
- **Dormant runtime/style cleanup:** remove unused legacy rendering code and CSS incrementally after confirming ownership. Preserve setup, protected recovery, shared commands, sync/conflict handling and immutable release archives. No old navigation or alternate primary interface should return.
- **Private multi-device rollout:** v0.13.29 implementation, backend checks, browser gates, merge and independent publications are verified. The new public shell and direct access are verified. Remaining: user-controlled first-device setup/optional backup import and native iPhone/two-device acceptance. The earlier browser-local workflow remains available.

## Historical checkpoints

Statuses and “next” items below describe earlier sessions. They do not re-open completed source work, reinstate the semicircular gauge, or turn the separate actual personal workflow back into a sample-only implementation.

- Added Today outdoor-time shortcut and recorded-minute total using existing moment duration. This is self-reported outdoor activity, not measured daylight exposure; private comparison of duration remains pending.

## v0.13.27 candidate · Requested visual polish
- Luminous pale-gold daylight countdown, borderless orb and radial gradient glow; one proportional weekly Me/Us/Partner ribbon with colored percentages above and names below. Unrated counts remain visible and excluded from shares. CI pending, including corrected legacy cleanup preflight.
- Next: self-reported daylight duration, continued legacy code/style audit, native feedback and private-host verification.

## v0.13.27 candidate · Retire active legacy shell dependencies
- Remove fictional wellbeing links, scripts/styles and offline cache entries from the current app; archive releases remain immutable and direct synthetic archive tests are retained. Remove obsolete navigation, flex/day-detail dialogs and their retired routes. Returning installations keep bootstrap hidden while the active module loads; first-run and protected recovery remain explicit. Startup animation targets the active emblem. New browser regressions cover absence of retired assets, cold start, setup and recovery. v0.13.26 (#59) merged; Chromium, WebKit and snapshots passed.
- Pending: deeper dead-code/style audit of shared runtime, native device launch/feedback acceptance, self-reported daylight duration, private deployment and final visual acceptance. No state/sync schema changes.

## v0.13.26 candidate · Native Settings editors
- Replace the active legacy Settings dialog with cohesive, individually scoped daylight/weather, sound, identity/opening and data/privacy sheets. Preserve city APIs, local device preferences, existing commit validation, backup import and reset confirmation. Navigation, sync, version and emblem remain in the compact header. No storage format change.
- Pending: release gates, native-device audio/haptics and weather/restore acceptance, remove unused legacy markup and styles incrementally without deleting recovery/onboarding/shared domain code, actual daylight-duration logging, separate private host deployment.

## v0.13.25 candidate · Compact header and report context
- Restore sticky compact header, emblem gallery, version history, status indicator and direct Settings section links. Reuse existing settings/dialogs for now; navigation and slider sounds call established device cue handlers. Optional report comparisons committed in same release. Remaining: native Settings migration, deeper haptic/visual review, obsolete active shell cleanup, actual daylight-duration tracking, private hosting and iPhone acceptance. Required CI pending.

## Candidate · Report context
- Optional lifestyle report comparisons use explicitly selected metric and factors and included rating entries, group counts and missingness. Context off by default, selection clears on clinician change/lock. No raw context exported. Shared PDF/PNG layout. CI and private deployment pending.
- Remaining: compact header, Settings migration, interaction feedback, active legacy cleanup, actual daylight exposure duration, physical-device acceptance.

## v0.13.24 candidate · Private lifestyle comparisons
- Export explicit dated summaries in Balance → Patterns; choose sleep, schedule, activity or intention. Import a reviewed file into the existing encrypted vault. Compare one mean rating per day with prior-night duration/timing, recorded activity, marked work/exception days and intention. Show group means, paired-day counts, missingness and noncausal caveats. No names, free text, raw clinical records or sync credentials in transfer. Context excluded from reports in this batch.
- Pending CI, private-host deployment, native iPhone share/import and backup acceptance, optional report context sections, actual daylight-duration tracking, header/settings/haptics and legacy cleanup.

## Candidate · Selective visual appointment reports
- Report recipient, since-appointment dates, section selection, individual rating exclusions, explicit topic opt-in and review. Shared visual PDF/PNG layout with bounded daily curves and selected topics. Private check-in notes and appointment narratives remain excluded.
- Remaining: CI, private hosting release/recovery acceptance, safe comparisons with ordinary lifestyle records, header/settings/haptic consistency and legacy removal. No public app release bump.

## Candidate · Private clinician agenda and appointment history
- Encrypted local topics and clinician-specific discussion states, dated appointments, private takeaways/recommendations, follow-up topic creation and since-appointment date selection. No clinician text in reports yet. Version 1 vaults read; first clinician save upgrades to v2 with old-client fail-closed behavior.
- Pending: private-site deployment, browser checks, backup/restore acceptance, explicitly selected report sections/entries, PDF/PNG charts and report agenda inclusion, secure context comparisons. No schema changes to ordinary Balance.

## v0.13.23 candidate · Compact editors and real wellbeing follow-through
- Restore stepped sliders for action/ritual scheduling, ritual audience and togetherness; compact duration presets plus custom entry; direct Today check-in link to the existing private origin.
- Private check-in source adds editable/deletable records, encrypted optional notes excluded from exports, 14-day/custom dates, metric filters, individual points, bounded curved daily series and report-preview chart. Existing vault format, revision guard, sharing and sync boundaries retained. The separate hosted site must be updated and verified independently; a GitHub merge does not publish that origin.
- Remaining: real clinician agendas and report inclusion/exclusions, PDF/PNG chart parity, safe cross-context comparisons, settings/header consistency, legacy cleanup and native iPhone acceptance.

## v0.13.22 candidate · Compact intention indicator
- User superseded the semicircular gauge requirement: use the existing horizontal green–blue–pink spectrum with a single position marker, centered Me/Us/Partner labels and a neutral empty state. Do not reintroduce the gauge. Preserve moment/time weighting, daily bars and history drilldown.
- PR #52 (v0.13.21) merged. This follow-up changes presentation only, with regression coverage for marker placement. Required CI and native iPhone acceptance pending.

## v0.13.21 candidate · Reconciled everyday UI
- Restore the semicircular intention gauge, moments/time weighting, center-out daily bars and day-to-history drilldown; keep unrated and missing duration distinct.
- Restore next-completion sliders in Tasks without changing saved action defaults, optional togetherness, save-as-reusable moment, saved-action removal and plan completion/cancellation.
- Pending: CI and actual iPhone visual acceptance. Continue with real wellbeing edits, custom ranges, secure clinician agendas, comprehensive report charts, native settings and complete legacy presentation cleanup. Preserve four tabs, offline, sync and prior release assets. No other repository changes.

Personal check-ins (0.13.20) use a dedicated owner-only origin and an encrypted browser-local vault. Balance → Mood links directly to the personal chart, history and appointment report. Household synchronization, sample data and the personal vault are independent. Multi-device cloud health sync and physical iPhone export/recovery acceptance remain pending.

Adventures use the same budget, time, energy and setting preferences in Actions and Today. The generator can turn its current idea into a dated plan.

Shipped scope for 0.13.18 includes the Today adventure, openings, recurring gesture cards, two-time sleep entry and a shared-bedtime flag. Personal longitudinal wellbeing and personal report generation remain pending.


## Wellbeing and reports · v0.13.17

Both Balance layouts link to a standalone fictional workbook. Optional mood, anxiety and energy check-ins, history, trends, clinician-specific agendas, report inclusion/exclusion and print share the same in-memory sample session. The page loads the existing report and wellbeing modules without the app snapshot, sync client or startup code. Leaving or reloading clears edits. Personal longitudinal records and reports remain pending owner-only storage, recovery and device verification. These workflows take priority over further cosmetic polish.


## v0.13.16 · Reference checklist and controls

Implemented in the release candidate: reference checklist layout, counts, completed rows and white slider handles. Pending: compare rendered phone screens for rituals, adventures, charts and wellbeing flows with the original references; track functional gaps independently.


This is the active queue. Start from `main`, not the older preview branch. Use [project history](PROJECT_STATE.md) for landed scope and evidence, the [approved design](BALANCE_2_SPEC.md) for direction, and the [release gates](RELEASE_GATES.md) for verification. Update the queue and handoff in the same PR as the work. Ship coherent verified batches; don't reopen a shipped feature to rebuild its sample equivalent.

## Shipped
- **BAL-01 · Primary app redesign** ([#36](https://github.com/jonnyzavala/balance/pull/36), v0.13.9): Today, Actions, Plans, and Balance rebuilt on the real app. Bottom phone navigation, real daylight/shift/flex, calendar, Little Rituals shortcut, intention and contextual charts. Existing records, scheduling and sync preserved. Both browser suites and snapshots passed.
- **BAL-02 · Everyday editors** ([#37](https://github.com/jonnyzavala/balance/pull/37), v0.13.10): Moment, Action, and Plan sheets group related fields and keep Cancel and Save in reach. Preserve existing drafts, save behavior, and state. Both browser suites and snapshots passed; Pages release marker verified.
- **BAL-03 · Settings hierarchy** (v0.13.11): Jump directly to Daylight, Sound, Your space, or Data. Group city, manual daylight and buffer without changing saved format. Keep appearance and sync on their existing dialogs. Put cue previews and the existing reset confirmation behind contextual disclosures. Browser acceptance: drafts survive a jump and unrelated saves; backup controls remain available; reset does not appear by default.

- **BAL-10 · Visual feedback** (v0.13.12): Light theme uses softer daylight and shift cards, slimmer slider tracks with full touch targets, and a flat date grid with small selection, today and event marks. Prioritized ahead of History.

- **BAL-12 · Reversible opt-in** (v0.13.13): Appearance opens the new design in the current installation, with a same-device preference and an explicit return route. The two layouts share the same records, pairing, and offline shell. Classic stays the default; paired conflicts are visible and protected; unfinished secondary workflows remain reachable through the original interface.

## Visual parity batch · BAL-13
- [v0.13.14](https://github.com/jonnyzavala/balance/pull/45) added the missing Little Rituals view and progress, sleep timeline, segmented weekly patterns, audience distribution bars, and concurrent daylight/shift visuals to the actual opt-in layout. Keep these named surfaces in browser and screenshot checks, in both themes.
- v0.13.15 adds ritual creation, editing and reminder management; moment removal and one-entry undo; native Saved ideas and linked planning; and calendar file export. Existing household, daily routines, outings and world tools have direct temporary Classic links with a return route. Still open: fully native replacements for those secondary screens, remaining settings and plan completion/removal parity. The clinical Wellbeing graph and Prepare report are still fictional-only until BAL-09 passes. Existing classic routes remain available.

## Active · clean interface cutover
- **BAL-11 · New presentation layer** ([#41](https://github.com/jonnyzavala/balance/issues/41)): the development-only Studio has all four main screens, its own component markup and its own stylesheet. Today logs moments and sleep; Actions adds, edits and completes saved actions; Plans selects days and edits plans and day settings; Balance shows intention and sleep summaries. It uses the existing commands and snapshot, not a parallel database. The new view is opt-in; its history, active flex, and exception ranges are implemented. Carry over the remaining secondary workflows and verify native iPhone behavior before any default change.
- **Historical checkpoint:** [Draft #40](https://github.com/jonnyzavala/balance/pull/40) retains the styling experiment. Do not merge it.

## Next · parity within the clean redesign
- **BAL-04 · History and record edits.** Studio now groups moments by date, supports search and date filters, and logs and edits past moments using the standard sheet. Existing categories and source links are preserved. Removal now has explicit confirmation and session-local, record-only undo; later changes and original metadata are preserved.
- **BAL-05 · Day, shift, exception, and sleep editors.** The preview supports overnight sleep, work hours, active shift flex and restoring original clock-out, and exception ranges that leave scheduled work alone. Remaining: parity review, native iPhone date/time fields, and other schedule entry points.
- **BAL-06 · Remaining secondary surfaces.** Audit household/routine controls, saved ideas, world and achievements, and appearance/sync dialogs in light and dark. Remove obsolete presentation overrides only after parity checks. Preserve the existing routes, support utilities, and recovery safeguards.
- **BAL-07 · Installed iPhone acceptance.** Device-only check of standalone safe areas, keyboard/date pickers, VoiceOver, offline recovery, real device sync and export dialogs using authorized synthetic fixtures. Browser/WebKit screenshots are not a substitute; do not report this as done.

## Sample only or blocked
- **BAL-08 · Clinical workflow design and verification.** Fictional check-ins, trends, independent clinician agendas, multi-section report, exclusions and printable preview exist in the current app tree, hidden unless local sample mode is explicit, and in a separate owner-only fictional test copy. Remaining: full report visual/handoff review on iPhone, report edge cases, and clarity when sections have no data. Do not add another mock implementation.
- **BAL-09 · Private records and real reports.** Not ready to ship. Follow the [private storage plan](PRIVATE_STORAGE_PLAN.md): dedicated trusted origin, real owner authorization and separation, key lifecycle and recovery, ciphertext-only boundary, synthetic migration/rollback and release verification. Current browser and paired storage are not the clinical store. No real-data import, report, or partner sharing until gates pass.

## Working agreement
Review both browser engines and visual snapshots before merging; verify Pages independently before calling a release live. Keep old versioned assets intact. Use only fictional records in public examples and tests. Do not change Factorio Command Center.
