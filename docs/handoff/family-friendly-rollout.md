# Family-friendly beginner rollout handoff

Date: 2026-12-15

Branch: `codex/implementation-plan`
Task base: `79a9665f59941f0ca748257789289a012a560306`

## Outcome

The founder build now fails closed unless a course has complete source coverage and passes the rendered beginner-lesson quality audit. Haitian Creole was the pilot; the same gate was then applied independently to every sourced course. Seven courses pass. Nobiin and Belizean Kriol remain disabled because the workbook contains no verified target-language lines for them.

This gate is deliberately stricter than checking for any translated row. Every declared topic must contain an answerable, source-backed exercise, and the generated first lesson must satisfy the 2–4 concept, 6–10 interaction, teach-before-recall limits.

## Course evidence

| Course | Topics | Verified target lines | Quality failures | Fresh-profile first three | Result |
| --- | ---: | ---: | ---: | --- | --- |
| Jamaican Patois | 9 | 39 | 0 | Passed; 160 XP and 3/9 persisted | Founder-playable |
| Swahili | 9 | 39 | 0 | Passed; 160 XP and 3/9 persisted | Founder-playable |
| Wolof | 9 | 39 | 0 | Passed; 160 XP and 3/9 persisted | Founder-playable; visual consistency debt |
| Haitian Creole | 9 | 39 | 0 | Passed; 160 XP and 3/9 persisted | Founder-playable pilot; visual consistency debt |
| Sudanese Arabic | 9 | 39 | 0 | Passed; 160 XP and 3/9 persisted | Founder-playable; bidi review debt |
| Igbo | 4 | 12 | 0 | Passed; 160 XP and 3/4 persisted | Founder-playable; only four sourced topics |
| AAVE | 4 | 12 | 0 | Passed; 150 XP and 3/4 persisted | Founder-playable; only four sourced topics |
| Nobiin | 9 | 0 | n/a | Not exposed | Blocked: verified translations needed |
| Belizean Kriol | 9 | 0 | n/a | Not exposed | Blocked: verified translations needed |

The fresh-profile run created a separate Firebase-emulator account for every playable course. It checked safe lesson exit/restart, first-three completion, isolated course progress, reload persistence, Progress, leaderboard opt-in/out, and sign-out/sign-in persistence. The browser runner recorded no page errors. A transient local bundle-fetch suspension occurred before the first Sudanese Arabic attempt; Metro and the emulators remained healthy, the bundle immediately returned HTTP 200, and the complete isolated Sudanese Arabic rerun passed.

Detailed child/adult observations are recorded durably in `docs/quality/fresh-profile-first-three-visual-audit.md`. The 42 screenshots in `outputs/browser-smoke/beginner-audit/` are local ignored verification artifacts, not files that will accompany the commit.

## Assets

- The 21 approved scenario illustrations were preserved.
- `assets/images/scenarios/` now contains 50 original scenario PNGs.
- The image audit passes for all 39 canonical Jamaican Patois concept images and their static/runtime references.
- The first three Wolof, Haitian Creole, and Sudanese Arabic lessons now replace six undersized legacy greeting/name figures with approved 768px scenario art at registry composition time. The original files remain preserved for provenance; later lessons may still contain legacy figures that should be modernised only in reviewed semantic batches.
- AAVE still needs original visual explanations for abstract grammar concepts.

## Verification performed

| Check | Exact result |
| --- | --- |
| `node --test` | 684 tests: 683 passed, 1 skipped, 0 failed |
| Readiness/quality target | 32 passed, 0 failed |
| `npm run content:validate` | Valid: 9 courses, 81 topics, 320 source lesson steps |
| `npm run lessons:quality:check` | 7 passed, 2 intentionally blocked, 0 failed |
| `npm run images:audit` | Passed; 39/39 canonical concept PNGs and references |
| `npm run env:check` | Passed; no missing or placeholder public configuration names |
| `npx tsc --noEmit` | Passed |
| `git diff --check` | Passed |
| iOS Expo export | Passed after final review fixes; 316 assets, 5.5 MB Hermes bundle in `outputs/verify-family-rollout-ios-final/` |
| Android Expo export | Passed after final review fixes; 316 assets, 5.5 MB Hermes bundle in `outputs/verify-family-rollout-android-final/` |

Offline/resume behavior is covered by the pure exposure merge and progress-save tests, including remote-write failure, plus the browser interrupted-lesson, reload, and reauthentication journeys. This is not a physical-device offline-network acceptance test.

## Device and accessibility evidence boundary

| Surface | Evidence | Status |
| --- | --- | --- |
| Small phone | Browser inspection at 390 × 844 plus first-study-card capture at 320 × 568 | Passed as responsive web evidence; not a physical iPhone claim |
| iPhone native | SDK 58 iOS export | Bundle passed; physical interaction remains unverified |
| Android native | Android export; `adb devices` found no attached device | Bundle-only; runtime interaction unverified |
| Large text | Existing layout/accessibility contracts only | Manual OS large-text acceptance not performed |
| Screen reader | Accessible roles/labels remain contract-tested | VoiceOver/TalkBack acceptance not performed |
| Native audio | Optional controls and safe missing-media paths are tested | Voice actor recordings and physical-device playback remain pending |

## Changed assertions

Every changed assertion and its reason is listed in `docs/quality/family-friendly-assertion-changes.md`. The readiness assertions were strengthened: a non-empty translation pool no longer implies playability. No test was relaxed to hide a regression.

## Rollback and release boundary

Founder access is intentionally development-only: `founderEnabled` derives from `__DEV__`, and `resolveFounderCourseId` also requires `readiness.playable === true`. Public availability still requires a verified release entry. The stale `EXPO_PUBLIC_ENABLE_UNRELEASED_COURSE_PREVIEW` environment name is deliberately not a runtime control; contract tests prohibit the phone launcher and app source from relying on it.

Rollback options, in increasing scope:

1. Remove a course ID from `DEVELOPER_PREVIEW_COURSE_IDS` in `src/data/courseAccessPolicy.cjs` to disable only that founder course.
2. Run a production build (`__DEV__ === false`) to disable the entire founder picker without deleting progress.
3. Revert the rollout commit. Stable course/topic IDs and additive progress data mean this does not require deleting learner records.

Never publish a course merely by changing its generated `availability`; public release still requires native review, approved audio/art evidence, content hashing, and a matching verified release record.

## Task 7 files

- `src/data/courseReadiness.cjs`
- `tests/courseReadiness.test.cjs`
- `tests/courseReleaseReadiness.test.cjs`
- `docs/quality/family-friendly-assertion-changes.md`
- `docs/handoff/family-friendly-rollout.md`
- `docs/superpowers/plans/2026-12-14-family-friendly-lessons.md`

Unresolved work is quality work, not permission to fabricate content: obtain verified Nobiin and Belizean Kriol translations, expand Igbo/AAVE source lessons, complete community/native review, commission approved voice recordings, modernise later weak legacy art, and perform physical iPhone, Android, large-text, VoiceOver, and TalkBack acceptance.
