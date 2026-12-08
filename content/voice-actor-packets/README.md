# Voice actor packets

These files are the human-recording briefs for every currently playable founder-build course. Each JSON and CSV pair contains the exact runtime text, pronunciation guide, learning context, casting requirement, and stable audio filename for one course.

- Record one clean clip per line without music or sound effects.
- Keep the wording exactly as supplied. Report wording concerns instead of improvising.
- Use the pronunciation and context columns as direction, not spoken text.
- Deliver MP3 files at the exact `filename` path.
- Do not place provider voice IDs, API keys, account details, or payment information in these files.
- A recording remains `human-casting-required` until the language reviewer and production owner approve the actor.

Regenerate with `npm run voices:packets:build`. Verify committed packets with `npm run voices:packets:check`.
