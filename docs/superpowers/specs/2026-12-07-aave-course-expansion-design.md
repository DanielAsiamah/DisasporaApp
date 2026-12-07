# AAVE Course Expansion Design

## Intent

Expand the developer-preview AAVE course from two to four substantial lessons using only the supplied Quizlet notes. The expansion should teach meaningful linguistic differences and social context without inventing translations, audio, images, or claims of native approval.

## Scope

- Add **Sound Patterns** using consonant cluster reduction, dental stopping, and the supplied plural-rule note.
- Add **Style, Prestige, and Context** using covert prestige, formal-style norms, and the supplied explanation of habitual invariant BE.
- Keep every item traceable to an exact adjacent prompt-and-response pair in `aave-notes.csv`.
- Generate six answerable interactions per topic through choice, matching, and word-building exercises.
- Keep AAVE unavailable in public release and available only through explicit developer-preview opt-in.
- Keep pronunciation audio and image questions absent until reviewed assets exist.

## Approach

Extend the existing manifest-driven generator. Add a declarative `buildMode` per topic so the generator can choose sentence-building or meaning-building without branching on hard-coded topic IDs. This preserves the current source-integrity checks and lets future reviewed topics use the same pipeline.

## Constraints

- Review state remains `needs-community-review`.
- Source checksum and exact source text remain unchanged.
- Nobiin and Belizean Kriol remain disabled.
- Existing six playable courses and the first two AAVE lessons must retain their behavior.

