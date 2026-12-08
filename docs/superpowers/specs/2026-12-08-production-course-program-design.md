# Diaspora Production Course Program Design

## Intent

Turn the current Expo Go founder build into a complete, testable language-learning product by 31 December 2026. Every course with real source-backed lesson text must be playable without a hidden preview opt-in, progress must remain course-scoped and persistent, and every spoken line must have a stable recording assignment for future human voice actors.

The app must not invent Nobiin or Belizean Kriol translations. Those two courses currently contain topic and artwork scaffolds but blank target-language rows. Their translation packs must be completed by native contributors before the same automated pipeline can activate them.

## Current Evidence

- Jamaican Patois, Swahili, Wolof, Haitian Creole, and Sudanese Arabic each have 9 topics and 64 lesson steps in the canonical workbook runtime.
- Igbo has 4 source-backed greeting lessons and a restored 200-row source export suitable for continued authoring.
- AAVE has 4 source-backed language-study lessons and a restored 44-row notes source.
- Nobiin and Belizean Kriol each have 39 concept slots, but all target-language fields are blank. Nobiin has 39 audited illustrations; Belizean Kriol has neither reviewed translations nor a complete art set.
- The 10,000-item workbook defines a 20-language roadmap, but 10,050 of 10,080 entries still need translations; it is not a hidden finished curriculum.
- No course currently has complete approved production audio.

## Selected Approach

Use a production-track pipeline rather than either extreme:

1. **Unsafe instant unlock (rejected):** mark every shell as a finished course and generate exercises from English placeholders. This would create fake language lessons and poison future audio work.
2. **Wait for all content before testing (rejected):** keep sourced courses hidden until every language is reviewed and voiced. This blocks useful phone testing and slows content work.
3. **Founder build plus strict public gate (selected):** make every source-backed course directly playable in development/Expo Go, describe its concrete lesson coverage without the word “preview,” and keep public publication tied to verified review/audio evidence. Generate stable translation and recording packets so external contributors can complete missing evidence without code edits.

## Product States

- `translation-needed`: target text is missing; course is visible but cannot start.
- `playable`: source-backed target text and answerable lesson steps exist; enabled in the founder build.
- `voice-ready`: playable text has stable recording IDs, filenames, and assigned human role requirements.
- `release-ready`: language review, production audio, integrity checks, and physical-phone verification all pass.

These are readiness states, not marketing labels. The learner UI should say what is available (for example, “4 lessons available”) and what work remains (“language review and voice recording pending”), never “Preview.”

## Architecture

### Course readiness

Add a pure readiness model derived from the runtime curriculum. It counts non-empty target text, answerable topics, and recording lines. Expo Go/development selection uses `playable`; public selection continues to require an exact verified release. This keeps test access and publication safety separate.

### Contributor packets

Add deterministic generators for:

- a translation intake workbook for Nobiin and Belizean Kriol with immutable course/concept IDs, English meaning, target text, pronunciation, notes, and approval fields;
- a voice-actor CSV and JSON manifest per playable course with stable line ID, exact text, pronunciation guide, context, character/guide role, output filename, and review status;
- validation that rejects blank text, duplicate IDs, stale source hashes, unsafe paths, and mismatched course ownership.

No API key, ElevenLabs voice ID, Firebase secret, or paid-generation operation belongs in these packets.

### Lesson expansion

Use the restored source files to author more Igbo and AAVE lessons through the existing source-hash-bound generators. The canonical five-course engine remains the model: choice, matching, target sentence building, English word trays, image choice where approved art exists, wrong-answer feedback, recall, hearts, XP, and progress persistence.

Nobiin and Belizean Kriol become playable automatically only after a completed translation packet passes import validation and generates answerable steps.

## 23-Day Delivery Order

1. **8–10 December:** founder-build course readiness, remove hidden preview opt-in for playable lessons, replace preview copy, generate voice/translation packets.
2. **11–17 December:** expand Igbo and AAVE from four lessons to complete first-course paths using restored sources; verify every topic on web and Expo Go.
3. **18–23 December:** import native Nobiin and Belizean Kriol translation packs when supplied; generate lessons and actor scripts; complete missing course artwork where required.
4. **24–27 December:** integrate reviewed human audio, listening exercises, tap-to-hear controls, and per-line fallback behavior.
5. **28–31 December:** full nine-course regression, physical iPhone testing, Firebase rules/auth/progress checks, accessibility, performance, release candidate, and store-readiness evidence.

## Goals

- Every sourced lesson works end-to-end in Expo Go without a special preview environment variable.
- Every playable course has a deterministic actor recording packet.
- Every blank course has a deterministic native-translation intake packet and importer.
- Course switching, hearts, XP, streaks, leaderboard, mistake review, and persistence remain isolated per user/course.
- Public release remains fail-closed until its content and audio evidence is complete.

## Non-Goals

- Generating paid ElevenLabs audio without explicit spend approval.
- Claiming the 10,000 roadmap items are translated.
- Copying Duolingo or Airlearn proprietary code, characters, lesson text, or assets.
- Publishing an App Store build before physical-device and release-evidence checks pass.

## Success Criteria

- The course picker directly enables all runtime courses with at least one answerable topic in development/Expo Go.
- Public builds still expose only verified releases.
- No learner-facing UI contains “Preview” for an enabled course.
- Actor packets exactly match runtime text and stable output filenames.
- Nobiin/Kriol packet imports fail closed on missing or unapproved translations.
- All Node contracts, content checks, image audits, TypeScript, Expo Doctor, iOS export, and browser journeys pass.
