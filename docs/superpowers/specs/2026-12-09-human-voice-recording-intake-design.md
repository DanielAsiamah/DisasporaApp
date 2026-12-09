# Human Voice Recording Intake Design

## Intent

Turn the existing deterministic voice-actor packets into a safe, repeatable path from hired actor delivery to lesson audio. The workflow must let the founder validate recordings before import, preserve review and usage-rights evidence, and make approved clips available to Expo through static `require()` calls.

## Goals

- Support every currently playable founder course rather than only the ElevenLabs-configured Swahili course.
- Reject stale, cross-course, incomplete, duplicated, extra, malformed, or unreviewed deliveries.
- Validate real MP3 frame structure and sensible lesson-clip duration before any write.
- Require attributed actor consent, production-owner approval, and native-language review.
- Keep checking read-only by default and require an explicit apply flag for import.
- Copy approved recordings to exact packet paths, write SHA-256 evidence, and generate a deterministic Expo audio registry.
- Never store API keys, payment data, provider voice IDs, or other secrets in delivery artifacts.

## Non-goals

- Paying actors, collecting signatures, recording audio, or deciding whether a performance is linguistically correct.
- Automatically publishing a public course or bypassing the existing course release gates.
- Generating speech with ElevenLabs or spending provider credits.
- Accepting Nobiin or Belizean Kriol audio before those courses have approved source text and actor packets.

## Constraints

- Expo requires statically analyzable `require()` calls, so approved audio cannot be discovered dynamically at runtime.
- Actor packets and their source hashes are the immutable contract for wording and filenames.
- Existing lesson audio controls and per-course registry selection remain the runtime interface.
- Delivery paths must remain inside the selected delivery directory and destination paths inside `assets/audio/<courseId>`.
- Existing unrelated work, local environment files, and secrets must not be staged.

## Approaches

### Chosen: validated delivery plus generated registry

Each actor return contains a delivery manifest and one MP3 per packet line. A read-only check validates the entire set. An explicit import reruns validation, copies files atomically, writes tracked evidence, and regenerates a static registry module. This gives contributors a clear contract and gives Expo deterministic assets.

### Rejected: manually copy MP3s and edit registry files

This is simple initially but cannot detect stale scripts, missing clips, wrong-course recordings, unsafe paths, or unreviewed audio. It also makes audits and later actor replacements unreliable.

### Rejected: upload recordings directly to Firebase Storage

Remote audio would avoid static requires but adds network/offline behavior, cache policy, authorization, and deployment work before the recordings can be quality-checked. It does not fit the current Expo-first milestone.

## Delivery Contract

The selected delivery directory contains `delivery.json` and a `recordings` directory. `delivery.json` identifies schema version, course, packet source hash, actor identity, usage-rights consent timestamp, native reviewer identity/timestamp, production approver identity/timestamp, and an approved line record for every packet line. Each line record carries the immutable line ID and relative recording filename.

Validation requires an exact one-to-one match with the packet: no missing, duplicate, or extra lines or recording files. Every file must be a valid MP3 between 0.1 and 30 seconds. Delivery metadata may contain normal attribution but must reject secret-like fields.

## Import and Runtime

Checking never writes. Import requires `--apply`, validates again, refuses destination collisions unless `--force` is explicitly supplied, copies through temporary files with atomic renames, and writes `content/release-evidence/human-audio/<courseId>/<sourceHash>/manifest.json`. The manifest records actor/reviewer/approver attribution, source hash, destination filename, file SHA-256, duration, and approved status.

A deterministic generator reads only valid evidence manifests whose referenced assets still match their hashes. It emits one static registry module covering approved human recordings for every course. `courseProductionAudioRegistry.js` merges this generated registry with existing manually gated registries; duplicate concept entries fail closed.

## Failure Behavior

Any validation failure reports all discovered problems and performs zero writes. Import stops before mutation if the packet is stale, metadata is incomplete, any MP3 is invalid, any filename escapes its root, a destination collision exists, or an evidence/asset hash does not match.

