# Native translation intake packets

These workbooks are the safe handoff for completing the Nobiin and Belizean Kriol course shells with native speakers. Each workbook owns exactly 39 concepts from the current curriculum.

## Contributor workflow

1. Open the workbook for the language you speak natively.
2. Do not edit `course_id`, `course_name`, `source_hash`, `concept_id`, `source_english`, `topic_id`, or `topic_title`.
3. Complete `target_text`, `pronunciation`, and (where useful) `script_aid` and `notes`.
4. Add `contributor_name` and `contributor_contact` to every completed row.
5. A separate native reviewer adds `reviewer_name` and sets `approval_status` to `approved` or `changes-requested`.
6. Do not add formulas, links, macros, extra rows, or copy rows between course files.

Before delivery, validate a completed workbook:

```sh
node scripts/check-translation-packet.cjs --course nobiin --file path/to/nobiin.xlsx
node scripts/check-translation-packet.cjs --course belizean-kriol --file path/to/belizean-kriol.xlsx
```

Delivery validation requires all 39 rows to be approved and fails closed if source text or IDs changed, the source hash is stale, rows are missing or duplicated, formulas, hyperlinks, external workbook relationships, or macros are present, review evidence is incomplete, or data belongs to another course. A valid intake file does not automatically publish a course; import and release review are separate controlled steps.
