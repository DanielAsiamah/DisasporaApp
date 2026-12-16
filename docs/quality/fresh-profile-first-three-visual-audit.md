# Fresh-profile first-three lesson audit

Date: 2026-12-15

## Scope and method

- Created a disposable Firebase-emulator learner for each playable founder course.
- Completed the first three topics for Jamaican Patois, Swahili, Wolof, Haitian Creole, Sudanese Arabic, Igbo, and AAVE.
- Captured and manually inspected one teaching state and one practice state for every topic: 21 journeys and 42 screenshots in `outputs/browser-smoke/beginner-audit/`.
- Checked the experience as both a seven-year-old beginner and an adult with no prior exposure.
- Confirmed topic completion, XP, reload persistence, sign-out/sign-in persistence, isolated per-course progress, leaderboard opt-in/out, and safe exit/restart.

## Course observations

| Course | Lessons inspected | Child-newcomer view | Adult-newcomer view | Result |
| --- | --- | --- | --- | --- |
| Jamaican Patois | Getting Started; Easy Greetings; Introducing Yourself | Clear first card, large characters, and recognisable answer pictures. | Useful phrases and restrained visual style; repeated exposure is obvious. | Pass |
| Swahili | Getting Started; Easy Greetings; Introducing Yourself | Clear sun/wave and name-question scenarios; pronunciation aid is readable. | Strong hierarchy and practical phrase progression. | Pass |
| Wolof | Getting Started; Easy Greetings; Introducing Yourself | Flow is understandable, but the older miniature figure is less expressive than the newer people. | Text is clear; artwork style and scale feel inconsistent. | Pass with visual debt |
| Haitian Creole | Getting Started; Easy Greetings; Introducing Yourself | Instructions are simple, but several answer illustrations are too small to read emotionally at a glance. | Practical progression; mixed artwork styles reduce polish. | Pass with visual debt |
| Sudanese Arabic | Getting Started; Easy Greetings; Introducing Yourself | The repeated picture support helps, but mixed English/Arabic prompt lines need careful bidi review. | Arabic glyphs render and answers remain selectable; prompt punctuation can look visually awkward. | Pass with bidi debt |
| Igbo | Greetings 1; Greetings 2; Greetings 3 | Strongest child-friendly sequence: large expressive people, one idea at a time, short first lesson. | Polished and culturally specific without appearing childish. | Pass |
| AAVE | AAVE Has Rules; Habitual and Ongoing Action; Sound Patterns | First lesson is short, but later grammar terminology is naturally more abstract than the phrase courses. | Content is legible and concise. The incoherent opening card `AAVE → Yes` was a genuine regression and was corrected to `Does AAVE have rules → Yes`. | Pass after correction |

## Beginner-load findings

- Every first lesson uses 2–4 concepts and 6–10 interactions. The generated counts observed were 8 for the five shared phrase courses and 6 for Igbo and AAVE.
- First lessons introduce one concept at a time, then use two-choice recognition. They contain no sentence construction and no four-pair unfamiliar matching.
- Later lessons intentionally expand to 9–11 interactions and four-picture recognition after the learner has seen the concepts.
- Teaching cards use minimal text, a fixed Continue action, optional pronunciation text, and no heart loss.
- Feedback remains encouraging; no guilt, countdown, or punitive language was observed.

## Asset findings

- All 21 retained scenario PNGs remain present and registered.
- The newer human cutouts used by Jamaican Patois, Swahili, and Igbo read clearly at phone size.
- Several legacy/shared miniature figures used in Wolof, Haitian Creole, and Sudanese Arabic have excessive transparent space and weaker visual consistency. They remain functional but should be replaced or recropped during the 50-asset expansion, not silently deleted.
- AAVE currently has no concept illustration on the inspected study cards. This is usable as a text lesson but does not yet meet the same visual standard as the language courses.

## Follow-up priorities

1. Replace or recrop the miniature legacy figure family while preserving the original 21 approved scenario assets and the expanded 50-asset catalog.
2. Add original visual explanations for abstract AAVE grammar scenes.
3. Add focused mixed-direction visual contracts for Arabic prompts and quoted target phrases.
4. Remove `preview`, `draft`, and `pending` learner-facing copy only when each course clears its translation/community/audio release gate; do not disguise unreviewed material as production-ready.

## Evidence boundary

This audit used a 390 × 844 headless browser viewport backed by local Firebase emulators, plus a 320 × 568 first-card capture. The 42 PNGs under `outputs/browser-smoke/beginner-audit/` are local, ignored verification artifacts and are not durable repository evidence; this tracked document records the inspection outcome. It does not claim physical iPhone, Android, screen-reader, large-text, offline-device, or native-audio acceptance. Those remain part of device acceptance.
