# Balance app: verified redesign and feature audit

Baseline: `main` at `ff5ca38` (v0.13.8). Draft #35 was compared against that baseline. Its changed files are limited to the fictional preview, tests, workflow and documentation; its green checks do not verify a change to the installed app. This candidate starts from the existing app, not the preview.

| Area | Already in the app | This candidate | Still open |
| --- | --- | --- | --- |
| Today | Live daylight and night arcs, weather fallback, live shift phases, custom hours, flex time, intention checklist, quick moment | Compact timer layout retaining the actual moving arc, a shorter checklist surface, quick sleep next to moment logging | iPhone visual review of the timer, sticky tabs, and touch targets |
| Actions | Saved defaults, next-completion slider, one-tap completion, scheduling and legacy routine/ritual access | Clearer action affordances and consistent shared controls | Review long lists and secondary schedule workflows on a physical phone |
| Plans | Calendar-first navigation, exceptions and work dates, ideas inbox, upcoming plans and calendar export | Consistent headers, action labels and spacing | Physical-phone date picker and keyboard review |
| Balance | Rated coverage, by-moment or by-duration weighting, day drilldown, sleep, weekly patterns | Three rated-direction bars separate actual distribution from the mean gauge; rated totals exclude unknown entries | Integrated visual review and remaining chart refinements |
| Settings / editors | Appearance, sound, recovery and sync controls, focused moment/action/plan editors, legacy settings | Settings and focused editors share neutral surfaces, focus outlines and button hierarchy; Today sleep editor reuses the shipped form and save path | Native keyboard, standalone safe areas and VoiceOver review; additional secondary-screen cleanup |
| Wellbeing | No real wellbeing check-ins or trend UI | No new entry, storage or sharing | Still preview-only: optional note and actual timestamps, editing and daily/point trends, missingness and comparisons. Gate real entry on private storage. |
| Appointments and reports | No real clinician agendas or appointment reporting | No clinical data used | Still preview-only: independent agendas, persisted history, custom dates, recommendations/follow-ups, actual-record charts and exclusions, and polished PDF export. The draft prints fictional records only. |
| Storage and release | Offline shell, local recovery, existing owner sync | Immutable candidate assets; no state schema, credentials, sync logic or backend changes | Before enabling clinical features: dedicated trusted origin, separate private data and authorization, recovery/migration, and negative tests with synthetic accounts. Before shipping: required GitHub checks and native iPhone review. |

No deployment, clinical data entry, storage migration, partner sharing or Factorio app changes are part of this candidate. Keep review and synthetic testing on the development branch. See `docs/RELEASE_GATES.md` for the acceptance checklist.
