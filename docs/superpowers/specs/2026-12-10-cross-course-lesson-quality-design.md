# Cross-Course Lesson Quality Design

## Goal

Make every source-backed course produce useful, deterministic lessons while preventing weak isolated starter questions such as translating “yes”, “no”, “maybe”, “okay”, or “again”. Expose an automated report that distinguishes genuinely playable courses from courses still missing verified target-language content.

## Scope

- Apply one phrase-first quality rule to Jamaican Patois, Swahili, Wolof, Haitian Creole, Sudanese Arabic, Igbo, and AAVE.
- Keep all curriculum text sourced from the generated workbook data. Do not invent translations.
- Preserve useful short words in the curriculum and allow them in future listening exercises when approved audio exists; suppress only low-value silent standalone and matching questions.
- Keep phrase matching, sentence building, word trays, visual questions, pronunciation metadata, and deterministic ordering intact.
- Add a pure audit model and a command-line quality gate covering all runtime courses.
- Report Nobiin and Belizean Kriol as blocked when their imported curriculum is not answerable; do not label fabricated or untranslated content as playable.

## Approach

The lesson engine will use a universal quality predicate instead of its current Jamaican-Patois-only exception. The runtime builder remains the single source of rendered exercises, so filtering happens after source materialization and before presentation. A separate audit module will inspect the exact exercises the app can render and return structured course/topic counts, exercise-type counts, and actionable failures.

The CLI will derive readiness from each runtime curriculum and audit only answerable lessons. It will print a compact status for every catalog course and exit non-zero if a playable course regresses. Translation-blocked courses remain visible in the report with their true blocker.

## Alternatives Rejected

- Hand-editing generated curriculum files: this would diverge from the workbook pipeline and be overwritten on regeneration.
- Per-course exception lists: the current inconsistency came from exactly this pattern and would not scale.
- Automatically translating Nobiin or Belizean Kriol: machine-generated text cannot be treated as verified learning content.
- Requiring images or audio for course playability: these enrich lessons, but missing media should not invalidate otherwise answerable source-backed lessons.

## Quality Rules

- Silent standalone translation questions must not use `yes`, `no`, `maybe`, `okay`, or `again`.
- Silent standalone translation questions must not ask learners to translate identical normalized target and meaning text.
- Matching pairs must exclude the same low-value or identical pairs and contain at least two valid pairs.
- Translation choices must contain the answer, contain no duplicate choices, and not repeat the same concept within a topic.
- Sentence-build and word-tray exercises must contain at least two answer tokens.
- Image questions must contain four unique concepts and include the answer.
- Every answerable topic must render at least one exercise.
- The conventional `getting-started` topic must contain matching plus phrase-building interactions; visual study steps may extend it when artwork exists.

## Verification

- Focused lesson-engine tests prove universal starter filtering and preserve audio behavior.
- Audit-model tests cover malformed choices, duplicate concepts, short builds, malformed image grids, empty topics, and healthy runtime courses.
- `npm run lessons:quality:check` must pass.
- Existing Node, content, image, environment, TypeScript, Expo Doctor, and iOS export checks must remain green.

