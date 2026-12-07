# AAVE source-backed preview

The developer preview includes two AAVE grammar lessons generated from the staged Quizlet notes in `content/source-intake/quizlet/raw/aave-notes.csv`.

## Included lessons

- **AAVE Has Rules** teaches that AAVE is systematic, introduces double negatives, and explains contrastive analysis.
- **Habitual and Ongoing Action** contrasts habitual `She BE working` with ongoing `She working` and introduces aspect.

The generator verifies every lesson concept against an exact adjacent prompt-and-response pair in the source CSV. It produces 12 answerable exercises across the two lessons. Content is generated through `npm run content:aave:build` and checked through `npm run content:aave:check`.

## Publication boundary

The lessons are available only through the opted-in developer preview. They remain labelled **Native review pending** and are not treated as publicly published curriculum.

- Community review is still required before release.
- Pronunciation audio is intentionally absent until approved recordings exist.
- The supplied `.apkg` archive contains the same 44 notes as the CSV and has a malformed SQLite schema, so the checked CSV is the reproducible source.
- Nobiin and Belizean Kriol remain unavailable because their supplied workbook rows do not contain target-language lesson text.

## Verification

The runtime tests verify source provenance, lesson answerability, course isolation, and the absence of unapproved audio. The browser journey also verifies course switching, incorrect-answer feedback, mistake recall, XP persistence, progress, and leaderboard participation.
