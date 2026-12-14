const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createExerciseResponse,
  evaluateExerciseResponse,
  isResponseReady,
  isUnscoredExercise,
  normalizeAnswer,
  selectMatchItem,
  toggleWordBankItem,
} = require('../src/lessonEngine/patoisLessonSession.cjs');

const {
  buildWordBank,
  stableShuffle,
} = require('../src/lessonEngine/patoisLessonSteps.cjs');

test('answer normalization preserves scripts and meaningful diacritics by default', () => {
  assert.equal(normalizeAnswer('  مَرْحَبًا!  '), 'مَرْحَبًا');
  assert.notEqual(normalizeAnswer('مَرْحَبًا'), normalizeAnswer('مرحبا'));
  assert.equal(normalizeAnswer('Café'), 'café');
  assert.notEqual(normalizeAnswer('Café'), normalizeAnswer('Cafe'));
  assert.equal(normalizeAnswer('Café', { foldDiacritics: true }), normalizeAnswer('Cafe'));
});

test('answer normalization keeps apostrophes meaningful while accepting typographic variants', () => {
  assert.equal(normalizeAnswer('’Sak pase?’'), "'sak pase'");
  assert.equal(normalizeAnswer('Mwen pa konnen'), 'mwen pa konnen');
  assert.notEqual(normalizeAnswer("don't"), normalizeAnswer('dont'));
  assert.equal(normalizeAnswer('don’t'), normalizeAnswer("don't"));
});

test('word-bank tokens have stable unique identities even when visible values repeat', () => {
  const first = buildWordBank('go go', ['now'], 'repeat-seed');
  const second = buildWordBank('go go', ['now'], 'repeat-seed');
  const repeated = first.filter(({ value }) => value === 'go');

  assert.deepEqual(first, second);
  assert.equal(repeated.length, 2);
  assert.equal(new Set(first.map(({ id }) => id)).size, first.length);
  assert.notEqual(repeated[0].id, repeated[1].id);
  assert.deepEqual(stableShuffle(['a', 'b', 'c', 'd'], 'course-topic'), stableShuffle(['a', 'b', 'c', 'd'], 'course-topic'));
});

test('only vocabulary study cards bypass scoring', () => {
  assert.equal(isUnscoredExercise({ type: 'vocabulary-card' }), true);
  for (const type of ['translate-choice', 'listen-choice', 'image-choice', 'match-pairs', 'sentence-build', 'word-tray']) {
    assert.equal(isUnscoredExercise({ type }), false, `${type} must remain scored`);
  }
  assert.equal(isUnscoredExercise(null), false);
});

test('choice responses are correct only when the selected answer matches', () => {
  const exercise = { type: 'translate-choice', answer: 'Tank yuh' };
  assert.equal(evaluateExerciseResponse(exercise, { selectedChoice: 'Tank yuh' }), true);
  assert.equal(evaluateExerciseResponse(exercise, { selectedChoice: 'Please' }), false);
});

test('study cards cannot submit or score an answer', () => {
  const card = { type: 'vocabulary-card', localized: 'Tank yuh', meaning: 'thank you' };
  for (const response of [createExerciseResponse(card), { selectedChoice: card.localized }]) {
    assert.equal(evaluateExerciseResponse(card, response), false);
    assert.equal(isResponseReady(card, response), false);
  }
});

test('matching accepts only opposite sides of the same pair', () => {
  const initial = createExerciseResponse({ type: 'match-pairs' });
  const left = selectMatchItem(initial, { side: 'left', id: 'left-yes', pairId: 'yes' });
  const mismatch = selectMatchItem(left.response, { side: 'right', id: 'right-no', pairId: 'no' });
  const retryLeft = selectMatchItem(mismatch.response, { side: 'left', id: 'left-yes', pairId: 'yes' });
  const accepted = selectMatchItem(retryLeft.response, { side: 'right', id: 'right-yes', pairId: 'yes' });

  assert.equal(left.status, 'selected');
  assert.equal(mismatch.status, 'mismatch');
  assert.deepEqual(mismatch.response.matchedPairIds, []);
  assert.deepEqual(mismatch.response.rejectedMatchIds, ['left-yes', 'right-no']);
  assert.deepEqual(retryLeft.response.rejectedMatchIds, []);
  assert.equal(accepted.status, 'matched');
  assert.deepEqual(accepted.response.matchedPairIds, ['yes']);
});

test('a matching response completes only after every pair is accepted', () => {
  const exercise = { type: 'match-pairs', pairs: [{ conceptId: 'yes' }, { conceptId: 'no' }] };
  assert.equal(evaluateExerciseResponse(exercise, { matchedPairIds: ['yes'] }), false);
  assert.equal(evaluateExerciseResponse(exercise, { matchedPairIds: ['yes', 'no'] }), true);
});

test('word-bank items move into and out of the answer tray by stable token id', () => {
  const initial = createExerciseResponse({ type: 'sentence-build' });
  const first = toggleWordBankItem(initial, { id: 'token-name', value: 'name' });
  const second = toggleWordBankItem(first, { id: 'token-mi', value: 'Mi' });
  const removed = toggleWordBankItem(second, { id: 'token-name', value: 'name' });

  assert.deepEqual(second.builtWords, [
    { id: 'token-name', value: 'name' },
    { id: 'token-mi', value: 'Mi' },
  ]);
  assert.deepEqual(removed.builtWords, [{ id: 'token-mi', value: 'Mi' }]);
});

test('sentence and word-tray evaluation uses the learner order fairly', () => {
  const exercise = { type: 'sentence-build', answer: 'Mi name' };
  assert.equal(evaluateExerciseResponse(exercise, {
    builtWords: [{ id: 'mi', value: 'Mi' }, { id: 'name', value: 'name' }],
  }), true);
  assert.equal(evaluateExerciseResponse(exercise, {
    builtWords: [{ id: 'name', value: 'name' }, { id: 'mi', value: 'Mi' }],
  }), false);
});
