# Human Voice Recording Intake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Validate and import reviewed human voice recordings for every playable course, preserving evidence and generating Expo-safe static audio registries.

**Architecture:** A pure validation library compares a delivery manifest and MP3 folder to the committed actor packet. A CLI performs read-only checks by default and explicit atomic imports, while a deterministic registry generator exposes only hash-verified approved assets to the existing lesson audio runtime.

**Tech Stack:** Node.js CommonJS, `node:test`, existing MP3 auditor, React Native/Expo static assets.

**Spec:** `docs/superpowers/specs/2026-12-09-human-voice-recording-intake-design.md`

## Global Constraints

- Check mode performs zero writes; import requires `--apply`.
- Accept only exact current actor-packet course, source hash, line IDs, and filenames.
- Require attributed actor consent, native-language review, and production approval.
- Reject unsafe paths, extras, duplicates, malformed MP3s, stale hashes, and secret-like metadata.
- Do not publish courses, spend provider credits, or accept courses without actor packets.
- Runtime audio must use static Expo `require()` calls.

## Review Focus

- Symlink or traversal attempts must never escape delivery or destination roots.
- A failure late in validation must leave assets, evidence, and registry unchanged.
- Replacing an approved recording must require `--force` and produce new matching evidence.
- Generated registries must fail on asset hash drift or duplicate course/concept ownership.
- Delivery metadata must preserve useful attribution while rejecting secret-bearing fields.

---

### Task 1: Pure delivery validation

**Files:**
- Create: `scripts/lib/human-voice-delivery.cjs`
- Create: `tests/humanVoiceDelivery.test.cjs`

**Interfaces:**
- Consumes: actor packet JSON and the existing `auditMp3Buffer(buffer, options)`.
- Produces: `parseHumanVoiceDeliveryArgs(argv)`, `validateHumanVoiceDelivery({ packet, delivery, deliveryRoot, listFiles, readFile, realpath })`, and `buildHumanVoiceEvidence({ packet, delivery, clips })`.

- [ ] Write failing tests for a complete approved delivery, stale source hash, wrong course, missing/duplicate/extra lines, extra files, path traversal/symlink escape, missing consent/review/approval, secret-like metadata, invalid MP3, and duration limits.
- [ ] Run `node --test tests/humanVoiceDelivery.test.cjs` and confirm failures are due to missing interfaces.
- [ ] Implement validation and deterministic evidence construction with no filesystem writes.
- [ ] Run the focused test and confirm it passes.
- [ ] Commit the task with exact file staging.

### Task 2: Read-only check and atomic import CLI

**Files:**
- Create: `scripts/import-human-voice-delivery.cjs`
- Modify: `package.json`
- Modify: `content/voice-actor-packets/README.md`
- Test: `tests/humanVoiceDeliveryCli.test.cjs`

**Interfaces:**
- Consumes: Task 1 validation/evidence interfaces and committed `content/voice-actor-packets/<courseId>.json`.
- Produces: `voices:recordings:check` and `voices:recordings:import` scripts; approved assets and evidence only when `--apply` succeeds.

- [ ] Write failing CLI tests proving default dry-run, required arguments, zero writes on any failure, collision refusal, explicit force replacement, atomic copy behavior, and canonical evidence location.
- [ ] Run `node --test tests/humanVoiceDeliveryCli.test.cjs` and confirm expected failures.
- [ ] Implement the CLI with dependency-injectable `runHumanVoiceDeliveryImport()` and a thin executable entry point.
- [ ] Run both focused voice-delivery test files and confirm they pass.
- [ ] Commit the task with exact file staging.

### Task 3: Deterministic Expo registry generation

**Files:**
- Create: `scripts/generate-human-audio-registry.cjs`
- Create: `src/audio/humanProductionAudioRegistry.js`
- Modify: `src/audio/courseProductionAudioRegistry.js`
- Modify: `package.json`
- Test: `tests/humanAudioRegistry.test.cjs`

**Interfaces:**
- Consumes: approved evidence manifests and hash-matching MP3 assets from Task 2.
- Produces: `HUMAN_PRODUCTION_AUDIO_REGISTRIES`, plus `voices:registry:build` and `voices:registry:check`.

- [ ] Write failing tests for deterministic static requires, multiple courses, empty repository state, duplicate collision rejection, manifest schema mismatch, unsafe filenames, missing assets, and hash drift.
- [ ] Run `node --test tests/humanAudioRegistry.test.cjs` and confirm expected failures.
- [ ] Implement registry source generation and merge it into course registry resolution without cross-course fallback.
- [ ] Run focused audio registry/runtime tests and confirm they pass.
- [ ] Commit the task with exact file staging.

### Task 4: Full verification and handoff documentation

**Files:**
- Modify: `docs/superpowers/specs/2026-12-09-human-voice-recording-intake-design.md` only if verified behavior differs.

**Interfaces:**
- Consumes: all prior task outputs.
- Produces: verified commands an actor/producer can use without provider secrets.

- [ ] Run `node --test` and report every failure by name.
- [ ] Run `npm run voices:packets:check`, `npm run voices:registry:check`, `npm run content:validate`, `npm run images:audit`, and `npm run env:check`.
- [ ] Run `npx tsc --noEmit` and `npx expo-doctor`.
- [ ] Request an independent code review focused on path safety, fail-closed import semantics, evidence integrity, and Expo static assets; fix findings with failing regression tests first.
- [ ] Commit any review fixes, push atomically to `main` and `codex/implementation-plan`, and verify both remote refs.

