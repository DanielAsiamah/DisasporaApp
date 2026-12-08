# Founder Course and Voice Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every source-backed course directly playable in the Expo Go founder build and generate deterministic translation and human voice-actor packets without weakening public release gates.

**Architecture:** A pure readiness model separates founder-build playability from verified publication. Deterministic packet generators consume runtime curriculum data and emit safe contributor artifacts; Nobiin and Belizean Kriol remain non-playable until reviewed target text is imported.

**Tech Stack:** Expo SDK 58, React Native, CommonJS curriculum models, Node test runner, XLSX, CSV/JSON generation.

**Spec:** `docs/superpowers/specs/2026-12-08-production-course-program-design.md`

## Global Constraints

- Do not invent, translate, or transliterate Nobiin or Belizean Kriol text.
- Development/Expo Go may access source-backed playable lessons; public builds still require an exact verified release.
- Learner-facing enabled-course copy must not use the word “Preview.”
- Generated contributor packets must contain no API keys, provider voice IDs, Firebase secrets, or paid operations.
- Preserve course-scoped progress, hearts, XP, streaks, leaderboard, and mistake review.
- Do not touch or stage `journalism/` or `.env*`.

## Review Focus

- A course with topics but zero answerable steps must remain non-playable.
- A development flag must never bypass the verified-release requirement in a public build.
- Actor packet text and filenames must be deterministic and unique across every line.
- Empty, duplicate, stale, cross-course, or unapproved translation rows must fail closed.
- Existing Jamaican Patois access and all persisted course IDs must remain backward compatible.

---

### Task 1: Derive founder-build course readiness

**Files:**
- Create: `src/data/courseReadiness.cjs`
- Modify: `src/data/courseAccessPolicy.cjs`
- Modify: `src/lessonExperience/coursePickerModel.cjs`
- Modify: `App.js`
- Test: `tests/courseReadiness.test.cjs`
- Test: `tests/courseAccessPolicy.test.cjs`
- Test: `tests/coursePickerModel.test.cjs`

**Interfaces:**
- Produces: `deriveCourseReadiness(curriculum, courseId) -> { state, topicCount, answerableTopicCount, lineCount, playable }`.
- Produces: `resolveFounderCourseId({ requestedCourseId, isDevelopment, readiness }) -> string|null`.
- Consumes: `getRuntimeCurriculum(courseId)` and existing verified-release state.

- [ ] **Step 1: Write failing readiness and access tests**

Assert that the five canonical courses plus Igbo and AAVE are founder-playable, Nobiin/Belizean Kriol are `translation-needed`, development access needs no preview opt-in, and production access still fails without a verified release.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `node --test tests/courseReadiness.test.cjs tests/courseAccessPolicy.test.cjs tests/coursePickerModel.test.cjs`

Expected: FAIL because the readiness and founder access interfaces do not exist.

- [ ] **Step 3: Implement the pure readiness and founder-access models**

Count a topic as answerable only when the runtime exposes at least one non-matching step with a non-empty prompt and answer. Keep `deriveCourseReleaseState` unchanged for public publication.

- [ ] **Step 4: Run focused and full tests**

Run: `node --test tests/courseReadiness.test.cjs tests/courseAccessPolicy.test.cjs tests/coursePickerModel.test.cjs && node --test`

Expected: all tests pass.

- [ ] **Step 5: Commit**

Commit exact Task 1 files with message `Enable sourced courses in founder builds`.

### Task 2: Replace preview UI language with concrete readiness copy

**Files:**
- Modify: `src/screens/MvpHomeScreen.js`
- Modify: `src/components/mvp/PatoisLessonModal.js`
- Modify: `src/data/welcomeCourseSummary.cjs`
- Test: `tests/mvpShellCleanup.test.cjs`
- Test: `tests/welcomeCourseSummary.test.cjs`
- Test: `tests/swahiliPreviewContract.test.cjs`

**Interfaces:**
- Consumes: Task 1 readiness state and counts.
- Produces: learner-facing coverage and remaining-work copy without “Preview.”

- [ ] **Step 1: Write failing UI contract tests**

Require enabled course UI to use concrete lesson coverage and “language review/voice recording pending,” while translation-needed courses remain disabled.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `node --test tests/mvpShellCleanup.test.cjs tests/welcomeCourseSummary.test.cjs tests/swahiliPreviewContract.test.cjs`

Expected: FAIL on current preview labels and opt-in assumptions.

- [ ] **Step 3: Implement readiness copy and remove preview-only UI wiring**

Preserve internal publication states and test IDs only where required for backward compatibility; learner-visible text must reflect actual coverage.

- [ ] **Step 4: Run focused and full tests**

Run: `node --test tests/mvpShellCleanup.test.cjs tests/welcomeCourseSummary.test.cjs tests/swahiliPreviewContract.test.cjs && node --test`

Expected: all tests pass.

- [ ] **Step 5: Commit**

Commit exact Task 2 files with message `Show honest course readiness in founder UI`.

### Task 3: Generate deterministic human voice-actor packets

**Files:**
- Create: `src/audio/voiceActorPacket.cjs`
- Create: `scripts/generate-voice-actor-packets.cjs`
- Modify: `package.json`
- Create: `content/voice-actor-packets/README.md`
- Generate: `content/voice-actor-packets/*.json`
- Generate: `content/voice-actor-packets/*.csv`
- Test: `tests/voiceActorPacket.test.cjs`

**Interfaces:**
- Produces: `buildVoiceActorPacket({ course, curriculum }) -> { schemaVersion, courseId, sourceHash, lines }`.
- Each line contains `lineId`, `conceptId`, `text`, `pronunciation`, `context`, `roleRequirement`, `filename`, and `status`.

- [ ] **Step 1: Write failing packet tests**

Assert stable ordering, unique line IDs/filenames, exact runtime text, no empty lines, path safety, source hash, and absence of secrets/provider IDs.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `node --test tests/voiceActorPacket.test.cjs`

Expected: FAIL because the packet builder does not exist.

- [ ] **Step 3: Implement builder, CLI, documentation, and generated packets**

Generate packets only for courses whose readiness is playable. Use `assets/audio/<courseId>/<conceptId>.mp3` as the stable target filename and `human-casting-required` as the initial status when no approved role exists.

- [ ] **Step 4: Verify packets and full suite**

Run: `npm run voices:packets:check && node --test`

Expected: generated artifacts are current and all tests pass.

- [ ] **Step 5: Commit**

Commit exact Task 3 files with message `Generate actor-ready course voice packets`.

### Task 4: Generate and validate missing-language translation packets

**Files:**
- Create: `src/content/translationPacket.cjs`
- Create: `scripts/generate-translation-packets.cjs`
- Create: `scripts/check-translation-packet.cjs`
- Modify: `package.json`
- Generate: `content/translation-packets/nobiin.xlsx`
- Generate: `content/translation-packets/belizean-kriol.xlsx`
- Create: `content/translation-packets/README.md`
- Test: `tests/translationPacket.test.cjs`

**Interfaces:**
- Produces: `buildTranslationPacket(curriculum, courseId)` with immutable IDs and editable native-contributor fields.
- Produces: `validateTranslationPacket({ workbookBytes, curriculum, courseId }) -> { valid, errors, approvedRows }`.

- [ ] **Step 1: Write failing packet and validation tests**

Cover exact 39-row ownership, immutable English/source columns, blank initial target text, required contributor/approval fields, duplicate IDs, stale source hashes, unsafe formulas, and cross-course rows.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `node --test tests/translationPacket.test.cjs`

Expected: FAIL because translation packet interfaces do not exist.

- [ ] **Step 3: Implement packet generation and fail-closed validation**

Do not add an importer that activates either course in this task; activation begins only after a real completed packet is provided.

- [ ] **Step 4: Verify artifacts and full suite**

Run: `npm run translations:packets:check && node --test && npm run content:validate && npm run images:audit && npm run env:check`

Expected: all commands pass and both workbooks contain 39 blank contributor rows.

- [ ] **Step 5: Commit**

Commit exact Task 4 files with message `Prepare native translation intake packets`.

### Task 5: Phone and bundle regression

**Files:**
- Modify: `docs/handoff/local-app-testing.md`
- Modify: `docs/handoff/expo-go-sdk-58-current.md`
- Test: `tests/browserLessonPlayer.test.cjs`
- Test: `tests/expoGoSdkContract.test.cjs`

**Interfaces:**
- Consumes: all previous tasks.
- Produces: verified seven-course founder build and current phone handoff instructions.

- [ ] **Step 1: Extend browser journey coverage**

Require all seven playable courses to open without preview opt-in, Nobiin/Kriol to stay disabled with translation-needed copy, and one lesson per course to reach completion while preserving isolated progress.

- [ ] **Step 2: Run browser journey and verify behavior**

Run: `npm run test:app:browser`

Expected: seven courses open and complete; two missing-translation courses do not start.

- [ ] **Step 3: Run production verification**

Run: `npx --no-install tsc --noEmit && npx expo-doctor && npx expo export --platform ios --output-dir outputs/verify-founder-courses`

Expected: TypeScript, Expo Doctor, and iOS export succeed.

- [ ] **Step 4: Refresh phone handoff and docs**

Run: `npm run phone:handoff`

Expected: the local QR handoff points to the active SDK 58 Expo Go tunnel.

- [ ] **Step 5: Commit and push**

Commit exact Task 5 files with message `Verify seven-course Expo Go founder build`, then push the exact reviewed HEAD to `main` and `codex/implementation-plan`.
