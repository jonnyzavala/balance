# Balance app: verified redesign and feature audit

Baseline: `main` at `ff5ca38` (v0.13.8). Draft #35 was compared against that baseline. Its changed files are limited to the fictional preview, tests, workflow and documentation; its green checks do not verify a change to the installed app. This candidate starts from the existing app, not the preview.

| Area | Already in the app | This candidate | Still open |
| --- | --- | --- | --- |
| Today | Live daylight and night arcs, weather fallback, live shift phases, custom hours, flex time, intention checklist, quick moment | Compact timer layout retaining the actual moving arc, a shorter checklist surface, quick sleep next to moment logging | iPhone visual review of the timer, sticky tabs, and touch targets |
| Actions | Saved defaults, next-completion slider, one-tap completion, scheduling and legacy routine/ritual access | Clearer action affordances and consistent shared controls | Review long lists and secondary schedule workflows on a physical phone |
| Plans | Calendar-first navigation, exceptions and work dates, ideas inbox, upcoming plans and calendar export | Consistent headers, action labels and spacing | Physical-phone date picker and keyboard review |
| Balance | Rated coverage, by-moment or by-duration weighting, day drilldown, sleep, weekly patterns | Three rated-direction bars separate actual distribution from the mean gauge; rated totals exclude unknown entries | Integrated visual review and remaining chart refinements |
| Settings / editors | Appearance, sound, recovery and sync controls, focused moment/action/plan editors, legacy settings | Settings and focused editors share neutral surfaces, associated labels, clear cancel/save controls, safe-area bounds and focus restoration. Today links directly to Daylight settings and reuses the shipped sleep form and save path. | Native keyboard, standalone safe areas and VoiceOver review; additional secondary-screen cleanup |
| Wellbeing | No real wellbeing check-ins or trend UI | Integrated fictional check-in, editable history, date-filtered curves and focused day/context comparisons. Requires explicit loopback demo mode. | Gate real timestamps and clinical persistence on private storage and native review. |
| Appointments and reports | No real clinician agendas or appointment reporting | Local-only clinician agendas and appointment history share session data with Prepare Report in the actual Balance view. Report has separate Set up and Review panes, per-entry exclusions, eight sections and isolated print/PDF. | Live agendas, persisted appointments, and native iPhone print remain gated. |
| Storage and release | Offline shell, local recovery, existing owner sync | Versioned candidate assets plus an unwired encrypted envelope prototype; no state schema, credentials, sync logic or backend changes | Before enabling clinical features: dedicated trusted origin, separate private data and authorization, recovery/migration, and negative tests with synthetic accounts. Before shipping: required GitHub checks and native iPhone review. |

No deployment, clinical data entry, storage migration, partner sharing or Factorio app changes are part of this candidate. Keep review and synthetic testing on the development branch. See `docs/RELEASE_GATES.md` for the acceptance checklist.

## Try the connected sample flows safely

Serve this branch locally and open `http://127.0.0.1:8080/?report=demo`. Use a disposable browser profile and a fictional setup profile. The switch requires a loopback host plus the explicit query. These paths do not appear on the normal or deployed route.

1. **Today → Check in:** enter sample ratings, skip unneeded metrics or try zero, and add a sample note. Open **History** to edit. In **Balance → See trends**, change the period, visible series, or open the Patterns comparison.
2. **Balance → Open agenda:** choose the clinician, enter a fictional topic for one or both, and mark it discussed for only one. Record a sample appointment and follow-up. Open topics carry over.
3. **Balance → Prepare report:** choose the clinician and timeframe (including since the latest included clinician visit), select sections, then **Review report**. In **Included entries**, leave out individual records. The preview and printable output recompute from that selection. Check-in notes and appointment takeaways do not enter the report.

The sample modules share only ephemeral fictional-session values. They never read or write the app's saved records or contact a backend; sample edits disappear on reload. Printing creates an isolated document and never sends anything automatically.

## Remaining production gates

- [ ] Choose and verify a private, dedicated HTTPS origin; test that existing app origins, scripts and service workers cannot reach clinical storage.
- [ ] Put owner-authorized records behind a separate service boundary; verify actually deployed synthetic tests for anonymous, another owner, unpaired/revoked devices, expired recovery credentials and stale changes. Do not use the current owner-equivalent snapshot.
- [ ] Review key generation, loss, recovery, rotation and device unlock, and verify ciphertext-only storage/logs. The [encrypted-envelope prototype](PRIVATE_RECORD_ADAPTER.md) is intentionally not connected to any app or backend and is not a production assurance.
- [ ] Verify synthetic migration, export/import counts and rollback; keep existing data unchanged during trials.
- [ ] Run native iPhone keyboard, standalone offline, lock/unlock, and PDF/share tests, then decide what to deploy. Current demo PDFs must remain clearly fictional until those gates close.
