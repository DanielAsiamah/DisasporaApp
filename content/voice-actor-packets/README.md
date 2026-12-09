# Voice actor packets

These files are the human-recording briefs for every currently playable founder-build course. Each JSON and CSV pair contains the exact runtime text, pronunciation guide, learning context, casting requirement, and stable audio filename for one course.

- Record one clean clip per line without music or sound effects.
- Keep the wording exactly as supplied. Report wording concerns instead of improvising.
- Use the pronunciation and context columns as direction, not spoken text.
- Deliver MP3 files at the exact `filename` path.
- Do not place provider voice IDs, API keys, account details, or payment information in these files.
- A recording remains `human-casting-required` until the language reviewer and production owner approve the actor.

Regenerate with `npm run voices:packets:build`. Verify committed packets with `npm run voices:packets:check`.

## Returning recordings

Return one directory containing `delivery.json` plus `recordings/<concept-id>.mp3` for every line in the packet. The delivery manifest must identify the exact course and packet `sourceHash`, the actor and usage-rights consent timestamp, an attributed native-language approval, an attributed production approval, and one approved line record per recording. Do not include API keys, provider voice IDs, payment data, or secrets.

The producer checks a return without writing anything:

```sh
npm run voices:recordings:check -- --course swahili --delivery /path/to/actor-return
```

After a clean check, import the exact approved files and evidence:

```sh
npm run voices:recordings:import -- --course swahili --delivery /path/to/actor-return
```

Existing approved recordings are never replaced unless the producer repeats the import with `--force`. Importing recordings does not publish a course or bypass any release gate.
