const test = require('node:test');
const assert = require('node:assert/strict');
const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
const { GENERATED_CURRICULUM } = require('../src/data/generatedCurriculum.cjs');
const { buildCourseTopicExercises } = require('../src/lessonEngine/patoisLessonSteps.cjs');
const { buildTopicStates } = require('../src/lessonEngine/topicProgress.cjs');

test('master drafts do not replace canonical curricula for other courses', () => {
  for (const courseId of ['jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'unknown']) {
    assert.equal(getRuntimeCurriculum(courseId), GENERATED_CURRICULUM);
  }
  assert.notEqual(getRuntimeCurriculum('igbo'), GENERATED_CURRICULUM);
  assert.deepEqual(buildCourseTopicExercises('unknown', 'igbo_u01_l01'), []);
  assert.deepEqual(buildCourseTopicExercises('igbo', 'getting-started'), []);
});

test('Igbo master lessons unlock sequentially without inheriting another course progress', () => {
  const { topics } = getRuntimeCurriculum('igbo');
  assert.equal(topics.length, 4);
  assert.deepEqual(buildTopicStates(topics, ['getting-started']).map(t => t.state), ['active', 'locked', 'locked', 'locked']);
  assert.deepEqual(buildTopicStates(topics, ['igbo_u01_l01']).map(t => t.state), ['complete', 'active', 'locked', 'locked']);
  assert.equal(topics.flatMap(topic => buildCourseTopicExercises('igbo', topic.id)).length, 27);
});

test('AAVE source lessons teach rules and aspect contrasts without borrowing greeting templates', () => {
  const curriculum = getRuntimeCurriculum('aave');
  const topics = curriculum.topics.filter(topic => topic.courseId === 'aave');

  assert.deepEqual(topics.map(topic => topic.id), [
    'aave-rules',
    'aave-aspect',
    'aave-sound-patterns',
    'aave-style-context',
  ]);
  assert.deepEqual(buildTopicStates(topics, []).map(topic => topic.state), [
    'active', 'locked', 'locked', 'locked',
  ]);

  const rules = buildCourseTopicExercises('aave', 'aave-rules');
  const aspect = buildCourseTopicExercises('aave', 'aave-aspect');
  const soundPatterns = buildCourseTopicExercises('aave', 'aave-sound-patterns');
  const styleContext = buildCourseTopicExercises('aave', 'aave-style-context');
  assert.equal(rules.length, 6);
  assert.equal(aspect.length, 6);
  assert.equal(soundPatterns.length, 6);
  assert.equal(styleContext.length, 6);
  assert.equal(rules[0].prompt, 'Does AAVE have rules?');
  assert.equal(rules[0].answer, 'Yes');
  assert.equal(aspect[0].prompt, 'What does “She BE working” communicate?');
  assert.equal(aspect[0].answer, 'habitual state');
  assert.equal(aspect[1].prompt, 'What does “She working” communicate?');
  assert.equal(aspect[1].answer, 'ongoing (current)');
  assert.equal(soundPatterns[0].prompt, 'What is consonant cluster reduction?');
  assert.equal(soundPatterns[0].answer, 'Reducing a combination of consonant sounds to one');
  assert.equal(styleContext[0].prompt, 'Why do people use AAVE?');
  assert.equal(styleContext[0].answer, 'Covert prestige');
  const exercises = [...rules, ...aspect, ...soundPatterns, ...styleContext];
  assert.equal(curriculum.lessonSteps.filter(step => step.courseId === 'aave').length, 24);
  assert.equal(curriculum.courseVocabulary.filter(row => row.courseId === 'aave').length, 12);
  assert.ok(exercises.every(exercise => !exercise.audioPath && !exercise.voiceId));
  assert.ok(exercises.every(exercise => !/hello|good morning|nice to meet/i.test(exercise.prompt || '')));
  assert.equal(rules[0].choices.includes('They have rules'), false);
  assert.ok(
    exercises
      .filter(exercise => Array.isArray(exercise.wordBank))
      .flatMap(exercise => exercise.wordBank)
      .every(token => /[\p{L}\p{N}]/u.test(token)),
    'word banks must not expose punctuation-only tokens'
  );
  assert.equal(
    styleContext.find(exercise => exercise.answer.includes('socio-cultural norm'))?.answer,
    'There is a socio-cultural norm that AAVE is not used in these formal circumstances'
  );
});

test('the Learn progress message distinguishes available drafts from a complete planned chapter', () => {
  const { getLearningProgressPresentation } = require('../src/screens/mvpHomePresentation.cjs');
  const result = getLearningProgressPresentation({ ready: true, completed: 2, total: 2, hasMorePlannedLessons: true });
  assert.match(result.subtitle, /available draft lessons/);
  assert.doesNotMatch(result.subtitle, /Chapter complete/);
});
