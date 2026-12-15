const test = require('node:test');
const assert = require('node:assert/strict');
const { readLocalProgress, readLocalProgressSnapshot } = require('../src/lessonEngine/localProgressRead.cjs');

test('only a missing key means the learner has no saved progress', async () => {
  assert.deepEqual(await readLocalProgress(async () => null), []);
  assert.deepEqual(await readLocalProgress(async () => '["greetings"]'), ['greetings']);
});

test('versioned local snapshots retain legacy topic arrays and additive concept exposure', async () => {
  assert.deepEqual(await readLocalProgressSnapshot(async () => '["greetings"]'), {
    completedTopicIds: ['greetings'],
    conceptExposure: null,
  });
  const conceptExposure = { schemaVersion: 1, courseId: 'igbo', concepts: { hello: { stage: 'introduced' } } };
  assert.deepEqual(await readLocalProgressSnapshot(async () => JSON.stringify({
    completedTopicIds: ['greetings'],
    conceptExposure,
  })), { completedTopicIds: ['greetings'], conceptExposure });
});

test('storage failures are not converted into an empty progress list', async () => {
  await assert.rejects(readLocalProgress(async () => { throw new Error('device unavailable'); }), /device unavailable/);
});

test('malformed or unexpected stored data is retained for recovery instead of treated as empty', async () => {
  for (const raw of ['', '{broken', '{}', 'null', '[1]', '["greetings",null]']) {
    await assert.rejects(readLocalProgress(async () => raw));
  }
});
