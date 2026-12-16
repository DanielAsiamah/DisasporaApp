const assert = require('node:assert/strict');
const test = require('node:test');

const { deriveCourseReadiness } = require('../src/data/courseReadiness.cjs');
const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');

test('source-backed runtime courses are playable in the founder build', () => {
  const expected = {
    'jamaican-patois': { topics: 9, lines: 39 },
    swahili: { topics: 9, lines: 39 },
    wolof: { topics: 9, lines: 39 },
    'haitian-creole': { topics: 9, lines: 39 },
    'sudanese-arabic': { topics: 9, lines: 39 },
    igbo: { topics: 4, lines: 12 },
    aave: { topics: 4, lines: 12 },
  };

  for (const [courseId, counts] of Object.entries(expected)) {
    assert.deepEqual(deriveCourseReadiness(getRuntimeCurriculum(courseId), courseId), {
      state: 'playable',
      topicCount: counts.topics,
      answerableTopicCount: counts.topics,
      lineCount: counts.lines,
      sourceCoverageReady: true,
      lessonQualityFailureCount: 0,
      lessonQualityReady: true,
      playable: true,
    });
  }
});

test('topic shells without target text or answerable steps remain translation-needed', () => {
  for (const courseId of ['nobiin', 'belizean-kriol']) {
    assert.deepEqual(deriveCourseReadiness(getRuntimeCurriculum(courseId), courseId), {
      state: 'translation-needed',
      topicCount: 9,
      answerableTopicCount: 0,
      lineCount: 0,
      sourceCoverageReady: false,
      lessonQualityFailureCount: 0,
      lessonQualityReady: false,
      playable: false,
    });
  }
});

test('matching-only or blank-answer steps never make a course playable', () => {
  const curriculum = {
    topics: [{ courseId: 'empty', id: 'topic' }],
    courseVocabulary: [{ courseId: 'empty', localized: 'Text' }],
    lessonSteps: [
      { courseId: 'empty', topicId: 'topic', exerciseType: 'match-pairs', prompt: 'Match', answer: '__matched__' },
      { courseId: 'empty', topicId: 'topic', exerciseType: 'choice', prompt: 'Question', answer: '' },
    ],
  };
  assert.equal(deriveCourseReadiness(curriculum, 'empty').playable, false);
  assert.equal(deriveCourseReadiness(curriculum, 'empty').answerableTopicCount, 0);
});

test('readiness audits the same image and audio availability supplied by the runtime', () => {
  let imageChecks = 0;
  let audioChecks = 0;
  const readiness = deriveCourseReadiness(
    getRuntimeCurriculum('jamaican-patois'),
    'jamaican-patois',
    {
      hasImage: () => {
        imageChecks += 1;
        return true;
      },
      hasAudio: () => {
        audioChecks += 1;
        return true;
      },
    }
  );

  assert.equal(readiness.playable, true);
  assert.ok(imageChecks > 0, 'the runtime image resolver must be used by readiness');
  assert.ok(audioChecks > 0, 'the runtime audio resolver must be used by readiness');
});
