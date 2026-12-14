const assert = require('node:assert/strict');
const test = require('node:test');

const { buildAavePreview } = require('../scripts/lib/aave-preview-curriculum.cjs');
const { GENERATED_AAVE_PREVIEW } = require('../src/data/generatedAavePreview.cjs');

function sourceRowsFor(items) {
  return items.flatMap(item => [
    { Front: item.sourcePrompt, Back: item.sourcePrompt },
    { Front: item.sourceResponse, Back: item.sourceResponse },
  ]);
}

function item(id) {
  return {
    id,
    term: `term ${id}`,
    prompt: `prompt ${id}`,
    answer: `answer ${id}`,
    sourcePrompt: `term ${id}`,
    sourceResponse: `answer ${id}`,
  };
}

test('AAVE generator requires exactly three items so every topic has six interactions', () => {
  const items = [item('one'), item('two'), item('three'), item('four')];
  const manifest = {
    schemaVersion: 1,
    reviewStatus: 'needs-community-review',
    sourcePath: 'source.csv',
    sourceSha256: 'a'.repeat(64),
    guideCast: ['Nia'],
    topics: [{ id: 'topic', title: 'Topic', buildMode: 'meaning', items }],
  };

  assert.throws(
    () => buildAavePreview(manifest, sourceRowsFor(items)),
    /exactly three items/i
  );
});

test('AAVE generator accepts curated distractors and excludes equivalent sibling answers', () => {
  const items = [
    { ...item('one'), answer: 'Yes', distractors: ['Covert prestige', 'ongoing action'] },
    { ...item('two'), answer: 'They have rules' },
    item('three'),
  ];
  items[0].sourceResponse = 'Yes';
  const manifest = {
    schemaVersion: 1,
    reviewStatus: 'needs-community-review',
    sourcePath: 'source.csv',
    sourceSha256: 'b'.repeat(64),
    guideCast: ['Nia'],
    topics: [{ id: 'topic', title: 'Topic', buildMode: 'meaning', items }],
  };

  const curriculum = buildAavePreview(manifest, sourceRowsFor(items));
  const first = curriculum.lessonSteps.find(step => step.id === 'topic-meaning-one');
  assert.deepEqual(first.distractors, ['Covert prestige', 'ongoing action']);
  assert.equal(curriculum.lessonSteps.length, 6);
});

test('the opening AAVE study card presents a coherent question and answer', () => {
  const opening = GENERATED_AAVE_PREVIEW.courseVocabulary.find(
    row => row.conceptId === 'aave-rules-systematic'
  );

  assert.equal(opening.localized, 'Does AAVE have rules');
  assert.equal(
    GENERATED_AAVE_PREVIEW.concepts.find(concept => concept.id === opening.conceptId).meaning,
    'Yes'
  );
});
