# Cross-Course Lesson Quality Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every source-backed language course render phrase-first lessons and fail CI-style checks if weak or malformed exercises return.

**Architecture:** Generalize the lesson engine's existing Patois-only quality predicate, then audit the exact runtime exercises through a pure report model. A small CLI iterates the catalog, combines curriculum readiness with lesson-quality results, and exits non-zero only for regressions in answerable courses.

**Tech Stack:** Node.js CommonJS, `node:test`, Expo/React Native curriculum data.

**Spec:** `docs/superpowers/specs/2026-12-10-cross-course-lesson-quality-design.md`

## Global Constraints

- Never invent, machine-translate, or silently promote unverified lesson text.
- Preserve workbook-generated data as the curriculum source of truth.
- Missing audio or images must not make an answerable text course fail.
- Do not modify or stage `journalism/`, `.env`, or secret files.
- Push verified checkpoints atomically to `main` and `codex/implementation-plan`.

## Review Focus

- A low-value concept with approved audio remains available as listening practice while its silent fallback is suppressed.
- A match exercise that loses too many pairs is removed instead of rendering an unusable one-pair game.
- Duplicate or answer-less choices produce an audit failure naming the exact course/topic/exercise.
- Courses with missing verified translations are reported as blocked rather than passed or failed as playable.
- A course without images or audio still passes when its source-backed text interactions are valid.

---

### Task 1: Universal phrase-first lesson filtering

**Files:**
- Modify: `src/lessonEngine/patoisLessonSteps.cjs`
- Modify: `tests/courseLessonSteps.test.cjs`

**Interfaces:**
- Consumes: generated lesson steps and `hasAudio(conceptId, row)`.
- Produces: unchanged `buildCourseTopicExercises(courseId, topicId, options)` signature with universal silent-quality filtering.

- [ ] Write failing tests proving Swahili and every conventional starter omit low-value silent translation cards and weak matching pairs.
- [ ] Run `node --test tests/courseLessonSteps.test.cjs` and confirm the old Swahili expectations fail.
- [ ] Generalize the low-value standalone and match-pair predicates without suppressing approved listening exercises.
- [ ] Run the focused test and the full `node --test` suite.
- [ ] Commit the behavior and tests.

### Task 2: Runtime lesson quality audit

**Files:**
- Create: `src/lessonEngine/lessonQualityAudit.cjs`
- Create: `tests/lessonQualityAudit.test.cjs`

**Interfaces:**
- Consumes: `auditCourseLessonQuality({ courseId, curriculum, hasAudio, hasImage })`.
- Produces: `{ courseId, topicCount, exerciseCount, typeCounts, failures }`, where each failure contains `courseId`, `topicId`, optional `exerciseId`, `rule`, and `message`.

- [ ] Write failing tests for healthy runtime courses plus empty topics, weak standalone cards, duplicate choices/concepts, short builds, and malformed image grids.
- [ ] Run `node --test tests/lessonQualityAudit.test.cjs` and confirm the missing module failure.
- [ ] Implement the pure audit using the exact output of `buildCourseTopicExercises`.
- [ ] Run focused and full tests.
- [ ] Commit the audit model and tests.

### Task 3: All-course readiness and quality command

**Files:**
- Create: `scripts/check-lesson-quality.cjs`
- Modify: `package.json`
- Create: `tests/lessonQualityCli.test.cjs`

**Interfaces:**
- Consumes: course catalog, runtime curriculum, readiness model, lesson-quality audit, and on-disk media registries.
- Produces: `npm run lessons:quality:check`, a deterministic per-course report and process exit status.

- [ ] Write a failing CLI test asserting seven answerable courses pass and translation-blocked courses are named honestly.
- [ ] Run the focused test and confirm the command/script is missing.
- [ ] Implement the CLI and package script without requiring audio or images.
- [ ] Run the CLI, focused tests, and full tests.
- [ ] Commit the command and tests.

### Task 4: Verification, review, and remote checkpoint

**Files:**
- Modify only files required by review findings.

**Interfaces:**
- Consumes: completed Tasks 1-3.
- Produces: a reviewed commit pushed atomically to both required branches.

- [ ] Run `node --test`, `npm run lessons:quality:check`, `npm run content:validate`, `npm run images:audit`, and `npm run env:check`.
- [ ] Run TypeScript checking, Expo Doctor, and `npx expo export --platform ios --output-dir outputs/verify-transfer`.
- [ ] Request independent code review and fix Critical/Important findings test-first.
- [ ] Commit any review fixes and re-run affected plus full verification.
- [ ] Push atomically to `main` and `codex/implementation-plan`, then verify both remote refs.
