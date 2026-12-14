# Family-friendly lesson assertion changes

This log distinguishes obsolete representation assumptions from genuine product regressions while implementing the family-friendly lesson brief. Assertions are changed only when the former assertion encoded an implementation detail that the approved product contract explicitly replaces.

## Unicode-safe token identity

- `tests/patoisLessonSteps.test.cjs`: changed membership checks from `wordBank.includes(string)` to finding a token whose `value` matches. The learning invariant is unchanged: every answer word must be available. The obsolete assumption was that a word-bank item is a bare string.
- `tests/swahiliLessonJourney.test.cjs`: changed the answer-building helper from array indexes to stable token IDs. The invariant is stronger: every answer token must exist, repeated visible words must be independently selectable, and the completed response must still evaluate correctly.
- `tests/lessonInteractionAccessibilityContract.test.cjs`: changed duplicate-label inspection from comparing bare strings to comparing token `value`, and added a stable `key={id}` requirement. Existing accessible add/remove labels and disabled/selected states remain required.

No learning-quality, answerability, accessibility, or deterministic-generation assertion was removed.
