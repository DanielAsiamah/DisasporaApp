# Family-Friendly Beginner Lessons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every sourced Diaspora course teach verified concepts before grading them, then add durable concept exposure, family-safe presentation, and a reusable 50-image vocabulary library without losing existing progress.

**Architecture:** Add a pure prerequisite/exposure layer between workbook materialisation and rendered exercises. Preserve existing topic/reward IDs, migrate progress additively, and keep UI/audio/image registries as presentation adapters over verified curriculum. Roll out behind deterministic tests and course-by-course readiness gates.

**Tech Stack:** Expo SDK 58, React Native, CommonJS pure lesson models, AsyncStorage, Firebase/Firestore, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-14-family-friendly-lessons.md`

## Global Constraints

- Never invent translations or mark unreviewed content as released.
- Preserve existing topic completion, reward IDs, mistake history, and offline progress.
- Keep the 21 approved scenario images; extend rather than replace the library.
- Read Expo SDK 58 versioned documentation before changing Expo APIs.
- Keep family mode optional and do not claim legal compliance.
- Make each increment independently testable and push it to both maintained branches.
- Bound every first lesson to 2–4 new concepts and 6–10 short interactions, with no sentence build or four-pair unfamiliar matching.
- Prefer repeated exposure over inserting a separate study card before every graded exercise.
- Record every changed test assertion in `docs/quality/family-friendly-assertion-changes.md` with the preserved invariant and obsolete assumption.

## Review Focus

- Mixed-script and diacritic answers must not collapse into a different word.
- A fresh or migrated learner must never receive graded unseen vocabulary.
- Match cards and repeated word-bank tokens must retain unique identities.
- Missing/corrupt image or audio references must degrade to a usable text lesson.
- Existing completed-topic and reward records must survive exposure-schema migration.

---

### Task 1: Teach-before-practice sequencing

**Files:**
- Modify: `src/lessonEngine/patoisLessonSteps.cjs`
- Modify: `src/components/mvp/PatoisLessonModal.js`
- Test: `tests/patoisLessonSteps.test.cjs`
- Test: `tests/courseLessonSteps.test.cjs`

**Interfaces:**
- Produces: `ensureConceptsIntroduced(exercises, { conceptById, vocabularyById }): Exercise[]`.

- [ ] Add failing tests proving every graded concept has an earlier `vocabulary-card`, matching uses taught unique concepts, and missing imagery still produces a text-safe card.
- [ ] Implement deterministic introduction insertion without changing source/reward IDs.
- [ ] Render vocabulary cards without requiring an image source.
- [ ] Run focused lesson-engine and presentation tests, then commit.

### Task 2: Unicode-safe answer and token identity

**Files:**
- Modify: `src/lessonEngine/patoisLessonSession.cjs`
- Modify: `src/lessonEngine/patoisLessonSteps.cjs`
- Modify: `src/components/mvp/PatoisLessonModal.js`
- Test: `tests/patoisLessonSession.test.cjs`

**Interfaces:**
- Produces: `normalizeAnswer(value, policy)` and word-bank tokens `{ id, value }`.

- [ ] Add failing tests for Arabic, accents, apostrophes, duplicate visible tokens, and deterministic shuffling.
- [ ] Preserve Unicode by default and make any diacritic folding explicit per course policy.
- [ ] Replace positional/string token assumptions with stable unique IDs.
- [ ] Run all lesson/session tests, then commit.

### Task 3: Versioned concept exposure persistence

**Files:**
- Create: `src/lessonEngine/conceptExposure.cjs`
- Modify: `src/lessonEngine/mvpProgressState.cjs`
- Modify: `src/services/firestore/userService.js`
- Modify: `src/screens/MvpHomeScreen.js`
- Test: `tests/conceptExposure.test.cjs`
- Test: `tests/mvpProgressState.test.cjs`

**Interfaces:**
- Produces: `migrateExposureSnapshot(snapshot)`, `advanceConceptExposure(state, event)`, and schema version 1 additive progress fields.

- [ ] Add failing transition, migration, merge, and offline-resume tests.
- [ ] Implement `unseen → introduced → practised → recall → review` state transitions scoped by course and concept.
- [ ] Persist exposure additively while retaining topic-only snapshots and Firestore merges.
- [ ] Gate graded generation on explicit exposure or an immediately preceding introduction.
- [ ] Run persistence/emulator-safe tests, then commit.

### Task 4: Compact family-friendly lesson shell

**Files:**
- Modify: `src/components/mvp/PatoisLessonModal.js`
- Modify: `src/lessonExperience/lessonFeedbackModel.cjs`
- Test: `tests/phoneShellVisualContract.test.cjs`
- Test: `tests/lessonFeedbackModel.test.cjs`

**Interfaces:**
- Consumes: sequenced exercises and exposure events from Tasks 1–3.

- [ ] Add tests for one-task layout, 44-point targets, supportive retry, reduced motion, large-text scrolling, and no punitive first-lesson lockout.
- [ ] Implement compact introduction/recognition/recall states and two-choice beginner recognition where enough concepts exist.
- [ ] Keep audio replay and text alternatives available; hide developer overlays in production.
- [ ] Run accessibility and Expo bundle checks, then commit.

### Task 5: Semantic 50-image library and inventory

**Files:**
- Modify: `src/data/scenarioCatalog.cjs`
- Modify: `src/data/scenarioImageRegistry.js`
- Create: `docs/handoff/scenario-asset-inventory.md`
- Modify: `tests/scenarioImageLibrary.test.cjs`

**Interfaces:**
- Produces: semantic scenario metadata with ID, alt text, provenance, version, review status, dimensions, and bytes.

- [ ] Audit the 21 retained assets and optimise bundle cost without degrading recognition.
- [ ] Generate only the missing concepts in visually reviewed batches of ten until the 50-concept inventory is complete.
- [ ] Add alias mapping so languages reuse semantic images without duplicating files.
- [ ] Run registry, alpha, bundle-size, and missing-image fallback tests, then commit.

### Task 6: Optional family mode and safety boundaries

**Files:**
- Create: `src/lessonExperience/familyMode.cjs`
- Modify: `src/context/GameContext.js`
- Modify: `src/screens/MvpHomeScreen.js`
- Modify: `src/services/firestore/userService.js`
- Test: `tests/familyMode.test.cjs`

**Interfaces:**
- Produces: `buildFamilyModeCapabilities(profile): CapabilitySet`.

- [ ] Add failing capability tests for timers, hearts, leaderboard, public profile, voice recording, external links, purchases, and adult gate.
- [ ] Implement local-first optional family preference and guarded navigation capabilities.
- [ ] Review Firebase rules, analytics, retention, and deletion paths; document unresolved legal review.
- [ ] Run privacy/safety and regression tests, then commit.

### Task 7: Course rollout and device acceptance

**Files:**
- Modify: `src/data/courseReadiness.cjs`
- Create: `docs/handoff/family-friendly-rollout.md`
- Test: `tests/courseReleaseReadiness.test.cjs`

**Interfaces:**
- Consumes: all prior task contracts.

- [ ] Pilot Haitian Creole using verified workbook rows, then audit every sourced course independently.
- [ ] Run full tests, content validation, image audit, environment check, iOS/Android Expo exports, offline/resume checks, and fresh-profile browser regression.
- [ ] Record small-iPhone, Android, large-text, and screen-reader evidence only when actually performed.
- [ ] Document changed files, coverage, unresolved languages, rollback flag, and exact verification results.
