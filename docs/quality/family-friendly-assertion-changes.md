# Family-friendly lesson assertion changes

This log distinguishes obsolete representation assumptions from genuine product regressions while implementing the family-friendly lesson brief. Assertions are changed only when the former assertion encoded an implementation detail that the approved product contract explicitly replaces.

## Unicode-safe token identity

- `tests/patoisLessonSteps.test.cjs`: changed membership checks from `wordBank.includes(string)` to finding a token whose `value` matches. The learning invariant is unchanged: every answer word must be available. The obsolete assumption was that a word-bank item is a bare string.
- `tests/swahiliLessonJourney.test.cjs`: changed the answer-building helper from array indexes to stable token IDs. The invariant is stronger: every answer token must exist, repeated visible words must be independently selectable, and the completed response must still evaluate correctly.
- `tests/lessonInteractionAccessibilityContract.test.cjs`: changed duplicate-label inspection from comparing bare strings to comparing token `value`, and added a stable `key={id}` requirement. Existing accessible add/remove labels and disabled/selected states remain required.

No learning-quality, answerability, accessibility, or deterministic-generation assertion was removed.

## Fresh-profile first-three audit

- `tests/browserLessonPlayer.test.cjs`: added a source contract requiring the browser audit to accept an explicit topic count, save per-topic visual evidence, and select repeated word-bank values by stable token ID. No former assertion was removed or weakened.
- `tests/aavePreviewCurriculum.test.cjs`: added a regression assertion that the opening AAVE teaching card forms a coherent source-backed question and answer (`Does AAVE have rules` → `Yes`). This was a genuine visual/learning regression discovered during manual inspection, not an outdated test assumption.
- The browser runner no longer assumes every teaching card is followed immediately by an image-choice radio. That assumption became obsolete when teach-before-practice introduced consecutive study cards and text-safe fallbacks. The replacement assertion waits for the learner-visible progress counter to advance, preserving the stronger invariant that Continue must move to the next interaction.
- `tests/runtimeCurriculum.test.cjs`: changed the opening AAVE prompt assertion from the generated but incoherent `What does "AAVE" mean?` to the exact source-backed question `Does AAVE have rules?`. The preserved invariant is that AAVE uses its own source material rather than greeting templates; the obsolete assumption was that every beginner recognition item must use a translation-shaped prompt.

## Absolute-beginner first lesson

- `tests/courseLessonSteps.test.cjs` Swahili starter: replaced the former exact expectation of one four-pair match plus two construction exercises with exact source-backed phrase and two-choice recognition expectations. The preserved invariant is that the starter uses real workbook phrases and excludes weak isolated words; the obsolete assumption was that advanced interaction types belong in lesson one.
- `tests/courseLessonSteps.test.cjs` starter audio: moved the approved-audio assertion from the excluded low-value `again` concept to selected `good-afternoon`. The preserved invariant is that approved audio creates listening practice; the strengthened invariant is that it cannot expand the first lesson beyond four concepts.
- `tests/courseLessonSteps.test.cjs` Igbo visuals: the first topic now requires three mapped, illustrated study cards and no image quiz, while topics two through four still require two image questions. The preserved invariant is same-course artwork coverage; the obsolete assumption was that a fresh learner should immediately choose among four pictures.
- `tests/patoisLessonSteps.test.cjs` teach-before-practice starter: replaced the requirement that lesson one contain a match grid with exact four-card/four-recognition sequencing. The preserved invariant is that every graded concept is introduced first; the stronger beginner invariant limits every recognition to two choices.
- `tests/patoisLessonSteps.test.cjs` silent starter interaction mix: replaced mandatory matching and sentence construction with mandatory study plus recognition and explicit exclusion of high-load types. This intentionally changes pedagogy, not answer correctness.
- `tests/patoisLessonSteps.test.cjs` workbook phrase progression: replaced the minimum-two-build assertion with exact workbook-backed phrase order and a recognition repetition for every phrase. The preserved invariant is progression to useful multiword phrases without `again` or trivial `yes` drills.
- `tests/patoisLessonSteps.test.cjs` visual coverage: lesson one now requires four mapped introduction cards and defers four-picture quizzes; every later Patois topic retains its two distinct four-choice visual questions and construction coverage. The preserved invariant is audited artwork use, with lower first-session cognitive load.
- `tests/lessonQualityAudit.test.cjs`: replaced audit rules requiring starter matching/building with enforceable first-lesson limits: 2–4 concepts, 6–10 interactions, introductions before grading, exactly two recognition choices, and no matching or construction. This strengthens the quality gate around the revised beginner objective. The AAVE deterministic totals changed only because its first lesson now has six instead of nine interactions.
- `tests/phraseWordHint.test.cjs`: moved advanced bidirectional build/match hint coverage from `getting-started` to `easy-greetings`. The hint assertions are unchanged; only the progression stage changed.
- `tests/runtimeCurriculum.test.cjs`: updated Igbo and AAVE exact totals for their bounded first lessons and now asserts Igbo lesson one is exactly six interactions. All later AAVE topics retain six graded exercises. Word-bank validation now inspects token `value`, preserving the punctuation safety invariant after token IDs were introduced.
- `tests/workbookRuntimeSource.test.cjs`: beginner recognition derived from a workbook match source now verifies its answer against the exact workbook concept meaning while retaining `sourceStepId` traceability. All other exercises still require exact source answers; no generated translation is accepted.
