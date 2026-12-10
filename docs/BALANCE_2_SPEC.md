# Balance 2.0 — approved product direction

Rebuild presentation cohesively across Today, Actions, Plans, Balance and every secondary view, dialog and editor. Preserve existing records, offline behavior, sync, intention calculations, scheduling, haptics and daylight animations. Do not modify Factorio Command Center.

## Visual system
Chat-inspired typography and neutral surfaces; colored outline icons; contextual cards with matching thin outline, heading, icon and count, subtle drop shadow; avoid nested cards. White slider thumbs, compact controls, neutral circular completion checks, right-aligned actions and lower-right quick logging, left cancel. Specific verbs: Check in, Log moment, Log sleep, Add plan, Save topic, Prepare report, Log appointment, Save changes. Preserve expressive glowing solar arc and nighttime transitions. Me green, Us blue, Partner pink; mood green, anxiety orange, energy gold. Verify contrast, touch targets, narrow screens, keyboard, light/dark, reduced motion.

## Wellbeing
Today quick check-in: independent 0–10 mood, anxiety, energy, optional note, timestamp, multiple per day, editable history. No default fabricated ratings, mandatory streaks or penalties. Balance trends: curved bounded interpolation, recorded points, selectable metrics and dates, gaps for missing data, daily and individual readings, 7/14/30/90-day ranges. Compare daylight/outdoor activity, sleep timing/duration, work/off days, recreation, daily functioning and intention distribution; report sample sizes and missingness, no causal claims or diagnoses.

## Appointments
Independent therapist and psychiatrist histories and agendas. Save topic for either or both; independent discussion status per clinician. Prepare report: choose clinician, custom or preset period including Since last appointment (fallback explicit range when no previous visit), select wellbeing, sleep, daylight/activity, work/functioning, recreation, connection, observations, topics. Interactive report with inspectable dates and source records; preview and exclude individual sensitive entries before sharing. Live agenda checks persist; unresolved topics carry forward. Log appointment with date, takeaways, recommendations and follow-up topics. Export polished printable PDF with selected charts and observations only. Never automatically share. Use actual records, not illustrative values. Distinguish no record from zero/negative finding. Subjective ratings are not validated clinical screens.

## Engineering gates
Inspect existing state normalization, migrations, conflict recovery, sync and export before adding sensitive records. No public fixtures containing personal health data, no external analytics or AI transmission of notes. Test persistence, offline edits, independent agendas, date boundaries, report exclusion, missing data, PDF output, and existing sync/regressions. Implement on development branch; release only after integrated mobile review. No fifth primary tab.
