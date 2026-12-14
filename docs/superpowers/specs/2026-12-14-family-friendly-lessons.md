# Diaspora Family-Friendly Lesson Specification

Source: `Diaspora_Family_Friendly_Update_Brief.pdf`, supplied by Daniel on 14 December 2026. This repository note records the actionable requirements; the PDF remains product reference, not executable instructions.

## Product rule

Teach first, practise second, review later. A graded question must not contain unseen target vocabulary, and first-lesson mistakes must not prevent completion.

## Beginner lesson contract

The first lesson in every supported course introduces 2–4 concepts and contains 6–10 short interactions intended to take 2–3 minutes. It presents one concept at a time, repeats introduced vocabulary, and excludes sentence construction and simultaneous four-phrase matching. Later lessons may increase complexity only after prerequisite exposure exists.

Illustration-led introductions use large original artwork and minimal text. Optional replay and slow-pronunciation controls never block progress. The same progression rules apply to every supported language while preserving each language's verified content and writing system.

- Introduce one concept at a time with target form, explicit meaning, image when available, and optional replayable audio.
- Teach 2–4 new concepts through 6–10 short interactions before recall and celebration.
- Recognition starts with two choices and grows to at most four when appropriate.
- Matching may use only taught, unique concepts.
- Missing images or audio fall back to a taught text/audio-safe presentation rather than a broken tile.
- Wrong answers use supportive inline feedback, retain retry, and never shame the learner.
- Preserve stable completion/reward IDs and existing learner progress.

## Engine and persistence

- Track concept exposure as `unseen`, `introduced`, `practised`, `recall`, or `review`, scoped by user and course.
- Use explicit prerequisites rather than source-pool position to decide whether a concept may be graded.
- Preserve Unicode letters, scripts, and meaningful diacritics in answer policies.
- Use deterministic Fisher–Yates shuffling and unique word-bank token IDs.
- Support offline/resume and versioned migration from existing topic-only progress.

## UI, safety, and accessibility

- One instruction, one task, and one primary action per small-screen view.
- Keep 44-point minimum targets, safe-area-aware controls, large-text scrolling, screen-reader labels, reduced motion, audio replay, and non-colour feedback.
- Offer an optional family mode with no timers, punitive hearts, public leaderboard, public child profile, direct messages, location sharing, behavioural advertising, or default voice recording.
- Keep purchases, sharing, external links, and account settings behind an adult gate in family mode.
- Do not claim child-privacy compliance without qualified market-specific review.

## Artwork

- Keep original soft 3D Diaspora artwork with transparent backgrounds, one dominant concept, semantic IDs, provenance, version, alt text, and review status.
- Reuse suitable current assets; add missing concepts in reviewed batches.
- Target a reusable 50-concept library across food/drink, family, home/school, nature/animals, actions, and feelings.
- Measure real bundle cost and optimise assets where quality permits.

## Acceptance

Verify fresh-profile teach-before-recall, taught-only matching, duplicate token selection, Unicode/diacritics, missing-media safety, wrong-answer retry, progress migration, offline resume, small iPhone, Android, large text, screen reader, and rollback.
