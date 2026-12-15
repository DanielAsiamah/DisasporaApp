# Scenario asset inventory

Updated: 2026-12-15

## Contract

The scenario library is a semantic, language-neutral layer for absolute-beginner lessons. A course may use an image only after its word or phrase has a verified translation. The catalog contains 50 concepts, but the runtime registry exposes only artwork marked `approved`.

- Approved: visually reviewed, transparent 768×768 PNG, registered for use.
- Candidate: generated and structurally valid, but still awaiting human visual review.
- Planned: semantic slot only; no file path and therefore impossible to serve in the app.
- Provenance: all entries are original Diaspora project assets or planned original commissions. No third-party app artwork is included.
- Version: `1` for the current visual meaning and composition contract.

## Inventory

| ID | Category | Status | Dimensions | Bytes | Primary meaning |
|---|---|---:|---:|---:|---|
| hello-wave | greeting | approved | 768×768 | 608227 | Person waving hello |
| eat | daily-action | approved | 768×768 | 768802 | Person eating |
| drink | daily-action | approved | 768×768 | 684792 | Person drinking water |
| sleep | daily-action | approved | 768×768 | 759989 | Person sleeping |
| wake-up | daily-action | approved | 768×768 | 838019 | Person waking up |
| morning-sun | time | approved | 768×768 | 828691 | Morning sunrise |
| night-moon | time | approved | 768×768 | 749311 | Moon and night |
| mother | family | approved | 768×768 | 764226 | Mother |
| father | family | approved | 768×768 | 728324 | Father |
| daughter | family | approved | 768×768 | 784991 | Daughter |
| son | family | approved | 768×768 | 699972 | Son |
| happy | emotion | approved | 768×768 | 327539 | Feeling happy |
| sad | emotion | approved | 768×768 | 544432 | Feeling sad |
| run | movement | approved | 768×768 | 379027 | Person running |
| read | learning | approved | 768×768 | 556604 | Person reading |
| write | learning | approved | 768×768 | 521940 | Person writing |
| listen | communication | approved | 768×768 | 588063 | Person listening |
| speak | communication | approved | 768×768 | 604222 | Person speaking |
| work | daily-action | approved | 768×768 | 600957 | Person working |
| school | place | approved | 768×768 | 572693 | School |
| family | family | approved | 768×768 | 901778 | Family group |
| walk | movement | approved | 768×768 | 312462 | Person walking |
| sit | movement | approved | 768×768 | 344660 | Person sitting |
| stand | movement | approved | 768×768 | 289563 | Person standing |
| play | daily-action | approved | 768×768 | 369561 | Friends playing |
| cook | daily-action | approved | 768×768 | 373505 | Person cooking |
| wash | daily-action | approved | 768×768 | 445685 | Washing hands |
| open | daily-action | approved | 768×768 | 413907 | Opening a door |
| close | daily-action | approved | 768×768 | 404797 | Closing a door |
| stop | direction | approved | 768×768 | 462232 | Stop gesture |
| go | direction | approved | 768×768 | 257710 | Moving forward |
| come | direction | approved | 768×768 | 421452 | Come-here gesture |
| home | place | approved | 768×768 | 595346 | Home |
| water | everyday-object | approved | 768×768 | 345731 | Drinking water |
| food | everyday-object | approved | 768×768 | 601849 | Plate of food |
| friend | people | approved | 768×768 | 384806 | Friends greeting |
| baby | family | approved | 768×768 | 427679 | Baby |
| brother | family | approved | 768×768 | 388801 | Brother |
| sister | family | approved | 768×768 | 399191 | Sister |
| teacher | people | approved | 768×768 | 353200 | Teacher |
| student | people | approved | 768×768 | 540908 | Student |
| doctor | people | approved | 768×768 | 227185 | Doctor |
| tired | emotion | approved | 768×768 | 426199 | Feeling tired |
| angry | emotion | approved | 768×768 | 475100 | Feeling angry |
| scared | emotion | approved | 768×768 | 491054 | Feeling scared |
| hot | sensation | approved | 768×768 | 558396 | Feeling hot |
| cold | sensation | approved | 768×768 | 539692 | Feeling cold |
| rain | weather | approved | 768×768 | 389532 | Rain and umbrella |
| car | transport | approved | 768×768 | 557072 | Car |
| bus | transport | approved | 768×768 | 547940 | Bus |

The authoritative alt text and aliases live in `src/data/scenarioCatalog.cjs`. Exact file sizes are asserted against disk so stale metadata fails CI.

## Review and generation log

The 21 retained files passed the PNG structure, 768×768 dimension, alpha, opaque-subject, antialiasing, and transparent-breathing-room checks on 2026-12-15. The first batch of ten original concepts (`home`, `water`, `food`, `car`, `bus`, `rain`, `stop`, `tired`, `teacher`, and `baby`) was then generated, visually reviewed, resized to 768×768, cleaned with the repository's existing tested chroma-edge utility, and passed the same unchanged audit.

Batch two added `walk`, `sit`, `stand`, `cook`, `wash`, `open`, `close`, `go`, `come`, and `play`. The initial `cook` draft was rejected for a decorative paint-cloud backdrop; only the clean replacement was approved.

The final batch added `friend`, `brother`, `sister`, `student`, `doctor`, `angry`, `scared`, `hot`, and `cold`. The first `friend` draft was rejected as relationship-ambiguous and replaced with a clear high-five. The first `hot` draft was rejected for a decorative colour smear and replaced with a clean cutout.

A first `walk` draft was generated as an original Diaspora illustration using `hello-wave.png`, `eat.png`, and `morning-sun.png` as style references. It was rejected because it was 1024×1536 and rendered an opaque dark background. Square cleanup and fresh-generation variants were also rejected because the existing, unchanged chroma-halo audit detected coloured fringe pixels at the transparent edge. All drafts remain outside the repository and are not registered. This is deliberate: production status is earned by the asset, not inferred from generation success.

Future batches should contain at most ten concepts and use this production brief:

> A single instantly readable beginner-language concept, warm polished 3D Diaspora character style, Black African or Caribbean people where a person is needed, centred strong silhouette, generous transparent breathing room, no text, no logo, no watermark, no decorative scenery, square transparent cutout.

Each candidate must be visually checked at phone size before it can move to `approved`.

## Changed test assertions

No assertion was weakened to hide a regression.

1. The old `20–30 visuals` upper bound was an outdated assumption from the initial brief. It was replaced with an exact 50-concept library plus preservation of the original 21 files. Every one of the 50 concepts now has reviewed artwork.
2. The old test assumed every catalog row had a file. Planned rows now must have `null` path, dimensions, and bytes, which prevents unfinished art from leaking into Metro.
3. Available files retain all previous structural PNG checks and now additionally require truthful dimensions and byte counts.
4. New assertions require alt text, provenance, version, review status, unique aliases, translation gating, semantic alias resolution, and a safe `null` fallback.
5. During test development, a dynamically built regular expression incorrectly escaped property-access aliases. The assertion itself was corrected to compare the two valid static source forms; production code was not changed to satisfy that test bug.

## Bundle policy

The registry contains 50 static `require` calls. The full scenario directory is 25 MB on disk and the verified iOS export includes all 50 reviewed assets. Optimisation must not resize or recompress an approved file unless visual recognition is compared before and after and all image audits remain green.
