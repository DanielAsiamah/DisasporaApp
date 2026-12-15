# Family mode safety review

Reviewed: 15 December 2026

This document records the implemented safety boundary and the work that still requires product, legal, and security review. It is not a claim of COPPA, UK Age Appropriate Design Code, GDPR-K, or any other child-privacy compliance.

## Implemented boundary

- Family mode is opt-in. Existing learner profiles remain in standard mode unless `familyModeEnabled` is exactly `true`.
- The preference applies locally before a remote save completes. A failed Firestore save leaves safeguards active on the current device and exposes a retry state.
- Wrong answers do not spend hearts, open the out-of-hearts surface, or start a recovery countdown.
- Public leaderboard navigation is removed, an existing entry is deleted, and Firestore rules reject leaderboard creates or updates while the profile has family mode enabled.
- Public profiles, voice recording, timers, direct messages, location sharing, and behavioural advertising are denied by the capability model. The current app does not implement direct messages, location sharing, or behavioural advertising.
- Purchases, external links, and sensitive account settings are classified as adult-gated. No purchase or checkout flow exists in this build.
- Because a verified-adult flow does not yet exist, the app denies turning family mode off in the learner UI rather than presenting a weak or misleading gate.

## Firebase and data review

- `/users/{uid}` and its progress/session/reward subcollections are owner-only under current Firestore rules.
- `leaderboardEntries` remain readable to authenticated standard-mode users and contain only name, XP, and server update time. Family-mode writes are denied by the server rule.
- Legacy sessions and XP reward records are append-only; lesson sessions can be updated but cannot currently be deleted by the learner.
- The client has no complete account deletion workflow and no recursive deletion service for profile subcollections, leaderboard entries, or Storage objects.
- Firebase Analytics is not initialised in the current source. No behavioural-advertising SDK was found. This must be re-audited whenever analytics, attribution, ads, crash reporting, or experimentation SDKs are added.
- The repository has no documented retention schedule for learner profiles, lesson sessions, mistakes, exposure state, or reward records.

## Required before a child-directed release

1. Qualified legal review for every launch market, including age-assurance and parental-consent requirements.
2. A verified-adult flow that cannot be passed through a simple child-facing confirmation, then wiring it to purchases, links, sharing, account changes, and disabling family mode.
3. Server-authoritative family-role management. The current owner may update their own profile, so a modified client could clear `familyModeEnabled` before attempting a restricted action.
4. Complete account deletion and export workflows, including Firestore subcollections, leaderboard data, authentication records, and Storage objects.
5. A written retention schedule and automatic deletion jobs appropriate to the reviewed markets.
6. Consent-aware telemetry design before adding analytics. Default to no child behavioural profiling or advertising.
7. Security and abuse review for any future public profile, messaging, voice upload, or location feature.

## Verification evidence

- `tests/familyMode.test.cjs` covers explicit opt-in, timers, punitive hearts, leaderboard, public profile, voice recording, adult-gated links/purchases/settings, unavailable social tracking features, navigation filtering, local-first preference, and progress-field filtering.
- `tests/leaderboardRules.test.cjs` uses the Firestore emulator to prove a family-mode profile cannot publish a leaderboard entry.
- `tests/phoneShellVisualContract.test.cjs` preserves accessible tab roles/counts and supportive wrong-answer behavior while accepting capability-filtered navigation and non-punitive family mode.
