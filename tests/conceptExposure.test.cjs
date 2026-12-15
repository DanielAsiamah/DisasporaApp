const assert = require('node:assert/strict');
const test = require('node:test');

const {
  EXPOSURE_SCHEMA_VERSION,
  advanceConceptExposure,
  getIntroducedConceptIds,
  mergeExposureSnapshots,
  migrateExposureSnapshot,
} = require('../src/lessonEngine/conceptExposure.cjs');

test('missing and topic-only progress migrate to an empty versioned exposure snapshot', () => {
  assert.deepEqual(migrateExposureSnapshot(null, 'swahili'), {
    schemaVersion: EXPOSURE_SCHEMA_VERSION,
    courseId: 'swahili',
    concepts: {},
  });
  assert.deepEqual(migrateExposureSnapshot(['getting-started'], 'swahili').concepts, {});
});

test('concept exposure advances monotonically through the learning lifecycle', () => {
  let state = migrateExposureSnapshot(null, 'swahili');
  state = advanceConceptExposure(state, { conceptId: 'good-afternoon', type: 'introduced', at: 10 });
  state = advanceConceptExposure(state, { conceptId: 'good-afternoon', type: 'practised', at: 20 });
  state = advanceConceptExposure(state, { conceptId: 'good-afternoon', type: 'recall', at: 30 });
  state = advanceConceptExposure(state, { conceptId: 'good-afternoon', type: 'review', at: 40 });
  state = advanceConceptExposure(state, { conceptId: 'good-afternoon', type: 'introduced', at: 50 });

  assert.deepEqual(state.concepts['good-afternoon'], {
    stage: 'review',
    introducedCount: 2,
    practisedCount: 1,
    recallCount: 1,
    reviewCount: 1,
    updatedAt: 50,
  });
  assert.deepEqual(getIntroducedConceptIds(state), ['good-afternoon']);
});

test('offline and remote exposure merge without losing either device progress', () => {
  const local = advanceConceptExposure(
    migrateExposureSnapshot(null, 'igbo'),
    { conceptId: 'hello', type: 'practised', at: 20 }
  );
  const remote = advanceConceptExposure(
    migrateExposureSnapshot(null, 'igbo'),
    { conceptId: 'good-night', type: 'review', at: 30 }
  );
  const merged = mergeExposureSnapshots(local, remote, 'igbo');

  assert.equal(merged.concepts.hello.stage, 'practised');
  assert.equal(merged.concepts['good-night'].stage, 'review');
  assert.equal(merged.concepts['good-night'].updatedAt, 30);
});

test('course mismatches and malformed events fail closed', () => {
  const swahili = migrateExposureSnapshot(null, 'swahili');
  const igbo = migrateExposureSnapshot(null, 'igbo');
  assert.throws(() => mergeExposureSnapshots(swahili, igbo, 'swahili'), /course/i);
  assert.throws(() => advanceConceptExposure(swahili, { conceptId: '', type: 'introduced' }), /concept/i);
  assert.throws(() => advanceConceptExposure(swahili, { conceptId: 'hello', type: 'guessed' }), /event/i);
});
