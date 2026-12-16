'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
const {
  auditCourseLessonQuality,
  auditTopicExercises,
} = require('../src/lessonEngine/lessonQualityAudit.cjs');

const choice = (overrides = {}) => ({
  id: 'choice-1',
  type: 'translate-choice',
  conceptId: 'greeting',
  answer: 'hello',
  choices: ['hello', 'goodbye'],
  studyPhrase: 'jambo',
  studyTranslation: 'hello',
  ...overrides,
});

function rulesFor(exercises, topicId = 'topic-1') {
  return auditTopicExercises({ courseId: 'fixture', topicId, exercises })
    .map(failure => failure.rule);
}

test('all seven answerable runtime courses pass the rendered lesson quality rules', () => {
  const courseIds = [
    'jamaican-patois',
    'swahili',
    'wolof',
    'haitian-creole',
    'sudanese-arabic',
    'igbo',
    'aave',
  ];

  for (const courseId of courseIds) {
    const report = auditCourseLessonQuality({
      courseId,
      curriculum: getRuntimeCurriculum(courseId),
      hasAudio: () => false,
      hasImage: () => false,
    });

    assert.ok(report.topicCount > 0, courseId);
    assert.ok(report.exerciseCount > 0, courseId);
    assert.deepEqual(report.failures, [], `${courseId}: ${JSON.stringify(report.failures)}`);
  }
});

test('empty topics and overloaded or incomplete first lessons fail clearly', () => {
  assert.deepEqual(rulesFor([], 'topic-1'), ['topic-empty']);
  assert.deepEqual(
    rulesFor([choice()], 'getting-started'),
    ['starter-interaction-count', 'starter-concept-count', 'starter-unintroduced-concept'],
  );
});

test('weak or repeated standalone translation cards are rejected', () => {
  const exercises = [
    choice({ id: 'weak', conceptId: 'again', answer: 'again', choices: ['again', 'later'] }),
    choice({ id: 'same', conceptId: 'same', studyPhrase: 'Okay', studyTranslation: ' okay ' }),
    choice({ id: 'duplicate-a', conceptId: 'repeat' }),
    choice({ id: 'duplicate-b', conceptId: 'repeat' }),
  ];

  assert.deepEqual(rulesFor(exercises), [
    'standalone-low-value',
    'standalone-identical',
    'translation-concept-duplicate',
  ]);
});

test('choice, build, matching, and image interaction shapes are validated', () => {
  const exercises = [
    choice({ id: 'missing-answer', conceptId: 'missing-answer', answer: 'hello', choices: ['goodbye'] }),
    choice({ id: 'duplicate-choice', conceptId: 'duplicate-choice', choices: ['hello', 'hello'] }),
    { id: 'short-build', type: 'sentence-build', answerTokens: ['hello'] },
    { id: 'short-tray', type: 'word-tray', answerTokens: ['hello'] },
    {
      id: 'weak-match',
      type: 'match-pairs',
      pairs: [{ conceptId: 'again', localized: 'again', meaning: 'again' }],
    },
    {
      id: 'duplicate-match',
      type: 'match-pairs',
      pairs: [
        { conceptId: 'hello', localized: 'Jambo', meaning: 'hello' },
        { conceptId: 'hello', localized: 'Habari', meaning: 'greetings' },
      ],
    },
    {
      id: 'bad-image',
      type: 'image-choice',
      answer: 'coffee',
      imageChoices: [
        { conceptId: 'tea' },
        { conceptId: 'tea' },
        { conceptId: 'taco' },
      ],
    },
    {
      id: 'missing-image-id',
      type: 'image-choice',
      answer: 'coffee',
      imageChoices: [
        { conceptId: 'coffee' },
        { conceptId: 'tea' },
        { conceptId: 'taco' },
        {},
      ],
    },
  ];

  assert.deepEqual(rulesFor(exercises), [
    'choice-answer-missing',
    'choice-duplicate',
    'build-too-short',
    'build-too-short',
    'match-pairs-too-few',
    'match-pair-low-value',
    'match-pair-identical',
    'match-pair-duplicate',
    'image-choice-count',
    'image-choice-duplicate',
    'image-answer-missing',
    'image-choice-concept-missing',
  ]);
});

test('course audit rejects rendered exercises whose target-language row is missing', () => {
  const report = auditCourseLessonQuality({
    courseId: 'fixture',
    curriculum: {
      concepts: [{ id: 'hello', meaning: 'hello' }, { id: 'unrelated', meaning: 'other' }],
      topics: [{ courseId: 'fixture', id: 'lesson-1', order: 1 }],
      courseVocabulary: [{ courseId: 'fixture', conceptId: 'unrelated', localized: 'verified' }],
      lessonSteps: [{
        courseId: 'fixture',
        topicId: 'lesson-1',
        id: 'missing-row',
        order: 1,
        exerciseType: 'translate-to-meaning',
        conceptId: 'hello',
        conceptRefs: ['hello'],
        prompt: 'Translate this.',
        answer: 'hello',
        distractors: ['other'],
      }],
    },
  });

  assert.deepEqual(report.failures.map(failure => failure.rule), [
    'starter-interaction-count',
    'starter-concept-count',
    'starter-unintroduced-concept',
    'localized-source-missing',
  ]);
});

test('course audit scopes empty-topic failures to topics with answerable source steps', () => {
  const report = auditCourseLessonQuality({
    courseId: 'fixture',
    curriculum: {
      concepts: [{ id: 'hello', meaning: 'hello' }],
      topics: [
        { courseId: 'fixture', id: 'lesson-1', order: 1 },
        { courseId: 'fixture', id: 'future-shell', order: 2 },
      ],
      courseVocabulary: [{ courseId: 'fixture', conceptId: 'hello', localized: 'Jambo' }],
      lessonSteps: [{
        courseId: 'fixture',
        topicId: 'lesson-1',
        id: 'hello-step',
        order: 1,
        exerciseType: 'translate-to-meaning',
        conceptId: 'hello',
        conceptRefs: ['hello'],
        prompt: 'Translate this.',
        answer: 'hello',
        distractors: ['goodbye'],
      }],
    },
  });

  assert.equal(report.topicCount, 1);
  assert.deepEqual(report.failures.map(failure => failure.rule), [
    'starter-interaction-count',
    'starter-concept-count',
  ]);
  assert.equal(report.failures.some(failure => failure.rule === 'topic-empty'), false);
});

test('course audit fails closed on missing or duplicate playable topic order', () => {
  const curriculum = {
    concepts: [
      { id: 'hello', meaning: 'hello' },
      { id: 'goodbye', meaning: 'goodbye' },
    ],
    topics: [
      { courseId: 'fixture', id: 'missing-order' },
      { courseId: 'fixture', id: 'duplicate-a', order: 2 },
      { courseId: 'fixture', id: 'duplicate-b', order: 2 },
    ],
    courseVocabulary: [
      { courseId: 'fixture', conceptId: 'hello', localized: 'Jambo' },
      { courseId: 'fixture', conceptId: 'goodbye', localized: 'Kwaheri' },
    ],
    lessonSteps: [
      {
        courseId: 'fixture', topicId: 'missing-order', id: 'missing-step', order: 1,
        exerciseType: 'translate-to-meaning', conceptId: 'hello', conceptRefs: ['hello'],
        prompt: 'Translate Jambo.', answer: 'hello', distractors: ['goodbye'],
      },
      {
        courseId: 'fixture', topicId: 'duplicate-a', id: 'duplicate-a-step', order: 1,
        exerciseType: 'translate-to-meaning', conceptId: 'hello', conceptRefs: ['hello'],
        prompt: 'Translate Jambo.', answer: 'hello', distractors: ['goodbye'],
      },
      {
        courseId: 'fixture', topicId: 'duplicate-b', id: 'duplicate-b-step', order: 1,
        exerciseType: 'translate-to-meaning', conceptId: 'goodbye', conceptRefs: ['goodbye'],
        prompt: 'Translate Kwaheri.', answer: 'goodbye', distractors: ['hello'],
      },
    ],
  };

  const report = auditCourseLessonQuality({ courseId: 'fixture', curriculum });
  const orderRules = report.failures
    .map(failure => failure.rule)
    .filter(rule => rule.startsWith('topic-order-'));
  assert.deepEqual(orderRules, [
    'topic-order-invalid',
    'topic-order-duplicate',
    'topic-order-duplicate',
  ]);
});

test('course reports count topics, exercises, and interaction types deterministically', () => {
  const report = auditCourseLessonQuality({
    courseId: 'aave',
    curriculum: getRuntimeCurriculum('aave'),
    hasAudio: () => false,
    hasImage: () => false,
  });

  assert.equal(report.topicCount, 4);
  assert.equal(report.exerciseCount, 33);
  assert.deepEqual(report.typeCounts, {
    'match-pairs': 3,
    'sentence-build': 2,
    'translate-choice': 12,
    'vocabulary-card': 12,
    'word-tray': 4,
  });
});
