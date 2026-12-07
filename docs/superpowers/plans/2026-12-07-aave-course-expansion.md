# AAVE Course Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand AAVE from two to four source-backed developer-preview lessons.

**Architecture:** Keep `aave-grammar.json` as the reviewed manifest and generate runtime curriculum through `buildAavePreview`. Add declarative topic build modes so exercise generation does not depend on topic IDs.

**Tech Stack:** Node.js CommonJS, Expo/React Native runtime data, Node test runner

**Spec:** `docs/superpowers/specs/2026-12-07-aave-course-expansion-design.md`

## Global Constraints

- Every concept must match an exact adjacent source pair in `aave-notes.csv`.
- AAVE remains developer-preview only and community-review pending.
- No AAVE audio or image references may be generated.
- Existing course behavior must remain unchanged.

## Review Focus

- Source paraphrases must not weaken exact-pair provenance checks.
- New topic IDs must not require generator branches.
- Every generated topic must materialize six answerable exercises.
- Choice distractors and word banks must contain valid alternatives.
- Public access must remain unavailable.

---

### Task 1: Specify four-topic runtime behavior

**Files:**
- Modify: `tests/runtimeCurriculum.test.cjs`
- Modify: `tests/swahiliLessonJourney.test.cjs`

**Interfaces:**
- Consumes: `getRuntimeCurriculum({ courseId: 'aave', isDevelopment: true, previewOptIn: true })`
- Produces: contract coverage for four topics, 24 lesson steps, source provenance, silence, and answerability

- [x] Add failing assertions for `aave-sound-patterns` and `aave-style-context`.
- [x] Run the focused tests and record the expected failure.

### Task 2: Extend the manifest and generator

**Files:**
- Modify: `content/aave-preview/aave-grammar.json`
- Modify: `scripts/lib/aave-preview-curriculum.cjs`
- Regenerate: `src/data/generatedAavePreview.cjs`

**Interfaces:**
- Consumes: topic `buildMode` values `meaning` or `example`
- Produces: `buildAavePreview(manifest, sourceRows)` with four topics and 24 source-backed steps

- [x] Add three exact-pair items to each new topic.
- [x] Replace topic-ID branching with validated `buildMode` behavior.
- [x] Regenerate the runtime artifact.
- [x] Run focused tests until green.

### Task 3: Verify, document, and publish

**Files:**
- Modify: `docs/handoff/aave-source-preview.md`
- Modify: `docs/superpowers/plans/2026-12-07-aave-course-expansion.md`

**Interfaces:**
- Consumes: four-topic generated curriculum
- Produces: reproducible handoff evidence and synchronized GitHub branches

- [x] Update documentation to four lessons and 24 exercises.
- [x] Run `npm run content:aave:check`, full `node --test`, Expo Doctor, TypeScript, and iOS export.
- [x] Verify the public Expo tunnel contains the new topic titles.
- [x] Commit and atomically push `main` and `codex/implementation-plan`.

