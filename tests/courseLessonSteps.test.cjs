const test = require('node:test');
const assert = require('node:assert/strict');

const { GENERATED_CURRICULUM } = require('../src/data/generatedCurriculum.cjs');
const {
  LESSON_EXERCISE_TYPES,
  buildCourseTopicExercises,
  buildPatoisTopicExercises,
  materializeCourseLessonSteps,
} = require('../src/lessonEngine/patoisLessonSteps.cjs');

const swahiliVocabulary = GENERATED_CURRICULUM.courseVocabulary
  .filter(({ courseId }) => courseId === 'swahili');
const igboVocabulary = GENERATED_CURRICULUM.courseVocabulary
  .filter(({ courseId }) => courseId === 'igbo');

function assertCourseTeachesBeforePractice(courseId, topicId, exercises) {
  const introduced = new Set();
  for (const exercise of exercises) {
    if (exercise.type === LESSON_EXERCISE_TYPES.VOCABULARY_CARD) {
      introduced.add(exercise.conceptId);
      continue;
    }
    const conceptIds = exercise.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS
      ? exercise.pairs.map(({ conceptId }) => conceptId)
      : [exercise.conceptId].filter(Boolean);
    for (const conceptId of conceptIds) {
      assert.ok(introduced.has(conceptId), `${courseId}/${topicId} graded unseen ${conceptId}`);
    }
  }
}

test('every sourced course teaches each verified concept before grading it', () => {
  for (const courseId of ['jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo', 'aave']) {
    const curriculum = require('../src/data/runtimeCurriculum.cjs').getRuntimeCurriculum(courseId);
    for (const topic of curriculum.topics.filter(candidate => candidate.courseId === courseId)) {
      const exercises = buildCourseTopicExercises(courseId, topic.id, { hasAudio: () => false });
      assertCourseTeachesBeforePractice(courseId, topic.id, exercises);
    }
  }
});

test('every sourced course starts with a short one-concept-at-a-time beginner lesson', () => {
  for (const courseId of ['jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo', 'aave']) {
    const curriculum = require('../src/data/runtimeCurriculum.cjs').getRuntimeCurriculum(courseId);
    const firstTopic = curriculum.topics
      .filter(candidate => candidate.courseId === courseId)
      .sort((left, right) => left.order - right.order)[0];
    const exercises = buildCourseTopicExercises(courseId, firstTopic.id, {
      hasAudio: () => false,
      hasImage: () => true,
    });
    const conceptIds = exercises.flatMap(exercise => (
      exercise.pairs?.map(({ conceptId }) => conceptId) || [exercise.conceptId]
    )).filter(Boolean);
    const uniqueConceptIds = new Set(conceptIds);

    assert.ok(exercises.length >= 6 && exercises.length <= 10, `${courseId} has ${exercises.length} interactions`);
    assert.ok(uniqueConceptIds.size >= 2 && uniqueConceptIds.size <= 4, `${courseId} introduces ${uniqueConceptIds.size} concepts`);
    assert.equal(exercises.some(({ type }) => [
      LESSON_EXERCISE_TYPES.MATCH_PAIRS,
      LESSON_EXERCISE_TYPES.SENTENCE_BUILD,
      LESSON_EXERCISE_TYPES.WORD_TRAY,
    ].includes(type)), false, `${courseId} starts with a high-load exercise`);
    assert.ok(exercises.every(exercise => (
      exercise.type === LESSON_EXERCISE_TYPES.VOCABULARY_CARD
      || !Array.isArray(exercise.choices)
      || exercise.choices.length === 2
    )), `${courseId} recognition should have two choices`);
    for (const conceptId of uniqueConceptIds) {
      assert.ok(conceptIds.filter(id => id === conceptId).length >= 2, `${courseId}/${conceptId} lacks repeated exposure`);
    }
    assertCourseTeachesBeforePractice(courseId, firstTopic.id, exercises);
  }
});

test('Swahili starts with four source-backed phrases and simple two-choice recognition', () => {
  const exercises = buildCourseTopicExercises('swahili', 'getting-started', {
    vocabulary: swahiliVocabulary,
    hasAudio: () => false,
  });
  const graded = exercises.filter(({ type }) => type !== LESSON_EXERCISE_TYPES.VOCABULARY_CARD);

  assert.equal(graded.length, 4);
  assert.ok(graded.every(({ type }) => type === LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE));
  assert.ok(graded.every(({ choices }) => choices.length === 2));
  assert.deepEqual(graded.map(({ answer }) => answer), [
    'good afternoon',
    'nice to meet you',
    'long time no see',
    'how is your day',
  ]);
  assert.match(JSON.stringify(exercises), /Nimefurahi kukutana nawe/);
  assert.doesNotMatch(JSON.stringify(exercises), /\b(?:Nuh|Mebbe|Awright)\b/);
});

test('every conventional starter suppresses low-value silent cards and matching pairs', () => {
  const courseIds = [
    'jamaican-patois',
    'swahili',
    'wolof',
    'haitian-creole',
    'sudanese-arabic',
  ];
  const lowValueConceptIds = new Set(['yes', 'no', 'maybe', 'okay', 'again']);

  for (const courseId of courseIds) {
    const exercises = buildCourseTopicExercises(courseId, 'getting-started', {
      hasAudio: () => false,
    });

    assert.ok(exercises.length >= 2, `${courseId} should retain phrase practice`);
    for (const exercise of exercises) {
      if (exercise.type === LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE) {
        assert.equal(lowValueConceptIds.has(exercise.conceptId), false, `${courseId}/${exercise.id}`);
      }
      if (exercise.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS) {
        assert.ok(exercise.pairs.length >= 2, `${courseId}/${exercise.id}`);
        assert.ok(
          exercise.pairs.every(pair => !lowValueConceptIds.has(pair.conceptId)),
          `${courseId}/${exercise.id} contains a weak pair`,
        );
      }
    }
  }
});

test('approved audio turns a selected beginner concept into optional listening recognition', () => {
  const exercises = buildCourseTopicExercises('swahili', 'getting-started', {
    hasAudio: conceptId => conceptId === 'good-afternoon',
  });

  assert.ok(exercises.some(exercise => (
    exercise.type === LESSON_EXERCISE_TYPES.LISTEN_CHOICE
    && exercise.conceptId === 'good-afternoon'
    && exercise.choices.length === 2
  )));
  assert.equal(exercises.some(({ conceptId }) => conceptId === 'again'), false);
});

test('all nine Swahili topics are deterministic and contain exercises', () => {
  const topics = GENERATED_CURRICULUM.topics.filter(({ courseId }) => courseId === 'swahili');
  assert.equal(topics.length, 9);
  for (const topic of topics) {
    const first = buildCourseTopicExercises('swahili', topic.id, { vocabulary: swahiliVocabulary });
    const second = buildCourseTopicExercises('swahili', topic.id, { vocabulary: swahiliVocabulary });
    assert.ok(first.length > 0, topic.id);
    assert.deepEqual(first, second);
  }
});

test('silent course lessons do not repeat the same translation card when listening audio is unavailable', () => {
  const courseIds = [
    'jamaican-patois',
    'swahili',
    'wolof',
    'haitian-creole',
    'sudanese-arabic',
    'igbo',
  ];

  for (const courseId of courseIds) {
    const curriculum = require('../src/data/runtimeCurriculum.cjs').getRuntimeCurriculum(courseId);
    const topics = curriculum.topics.filter(topic => topic.courseId === courseId);

    for (const topic of topics) {
      const exercises = buildCourseTopicExercises(courseId, topic.id, {
        hasAudio: () => false,
      });
      const translationConceptIds = exercises
        .filter(({ type }) => type === LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE)
        .map(({ conceptId }) => conceptId);

      assert.equal(
        new Set(translationConceptIds).size,
        translationConceptIds.length,
        `${courseId}/${topic.id} repeats a silent translation card`,
      );
    }
  }
});

test('every available Igbo lesson uses only same-course mapped artwork for two visual questions', () => {
  const mappedConceptIds = new Set([
    'igbo_u01_01_hello',
    'igbo_u01_02_good_morning',
    'igbo_u01_03_good_afternoon',
    'igbo_u01_04_good_evening',
    'igbo_u01_05_good_night',
    'igbo_u01_06_goodbye',
    'igbo_u01_07_see_you_later',
    'igbo_u01_08_welcome',
    'igbo_u01_09_how_are_you',
    'igbo_u01_10_i_am_fine',
    'igbo_u01_11_whats_up',
    'igbo_u01_12_nice_to_meet_you',
  ]);
  for (const topicId of ['igbo_u01_l01', 'igbo_u01_l02', 'igbo_u01_l03', 'igbo_u01_l04']) {
    const exercises = buildCourseTopicExercises('igbo', topicId, {
      hasAudio: () => false,
      hasImage: conceptId => mappedConceptIds.has(conceptId),
    });
    const visuals = exercises.filter(({ type }) => type === LESSON_EXERCISE_TYPES.IMAGE_CHOICE);
    const studyCards = exercises.filter(({ type }) => type === LESSON_EXERCISE_TYPES.VOCABULARY_CARD);

    if (topicId === 'igbo_u01_l01') {
      assert.equal(visuals.length, 0, `${topicId} should reserve image quizzes until after the introduction`);
      assert.equal(studyCards.length, 3, `${topicId} should show one large illustrated card per concept`);
      assert.ok(studyCards.every(({ imageConceptId }) => mappedConceptIds.has(imageConceptId)));
      continue;
    }
    assert.equal(visuals.length, 2, `${topicId} should contain two visual questions`);
    assert.ok(studyCards.length >= visuals.length, `${topicId} should teach every graded concept`);
    assert.equal(new Set(visuals.map(({ answer }) => answer)).size, 2);
    for (const visual of visuals) {
      const visualIndex = exercises.indexOf(visual);
      assert.equal(exercises[visualIndex - 1]?.type, LESSON_EXERCISE_TYPES.VOCABULARY_CARD);
      assert.equal(exercises[visualIndex - 1]?.conceptId, visual.conceptId);
      assert.equal(exercises[visualIndex - 1]?.sourceStepId, visual.sourceStepId);
      assert.equal(visual.imageChoices.length, 4);
      assert.ok(visual.imageChoices.every(({ conceptId }) => mappedConceptIds.has(conceptId)));
      assert.equal(new Set(visual.imageChoices.map(({ conceptId }) => conceptId)).size, 4);
    }
  }
});

test('visual generation deduplicates repeated source steps for the same concept', () => {
  const concepts = [
    { id: 'one', meaning: 'one' },
    { id: 'two', meaning: 'two' },
    { id: 'three', meaning: 'three' },
    { id: 'four', meaning: 'four' },
  ];
  const vocabulary = concepts.map(({ id, meaning }) => ({
    courseId: 'fixture-course',
    conceptId: id,
    localized: `target ${meaning}`,
  }));
  const lessonSteps = [
    { courseId: 'fixture-course', topicId: 'fixture-topic', id: 'step-one-a', order: 1, exerciseType: 'translate-to-meaning', conceptId: 'one', conceptRefs: ['one'], answer: 'one', distractors: ['two', 'three', 'four'] },
    { courseId: 'fixture-course', topicId: 'fixture-topic', id: 'step-one-b', order: 2, exerciseType: 'translate-to-target', conceptId: 'one', conceptRefs: ['one'], answer: 'target one', distractors: ['target two', 'target three', 'target four'] },
    { courseId: 'fixture-course', topicId: 'fixture-topic', id: 'step-two', order: 3, exerciseType: 'translate-to-meaning', conceptId: 'two', conceptRefs: ['two'], answer: 'two', distractors: ['one', 'three', 'four'] },
  ];

  const visuals = buildCourseTopicExercises('fixture-course', 'fixture-topic', {
    concepts,
    vocabulary,
    lessonSteps,
    hasImage: () => true,
  }).filter(({ type }) => type === LESSON_EXERCISE_TYPES.IMAGE_CHOICE);

  assert.equal(visuals.length, 2);
  assert.equal(new Set(visuals.map(({ answer }) => answer)).size, 2);
});

test('a small topic can reinforce a second verified course image without inventing content', () => {
  const concepts = [
    { id: 'one', meaning: 'one' },
    { id: 'two', meaning: 'two' },
    { id: 'three', meaning: 'three' },
    { id: 'four', meaning: 'four' },
  ];
  const vocabulary = concepts.map(({ id, meaning }) => ({
    courseId: 'fixture-course',
    conceptId: id,
    localized: `target ${meaning}`,
  }));
  const lessonSteps = [
    { courseId: 'fixture-course', topicId: 'fixture-topic', id: 'step-one', order: 1, exerciseType: 'translate-to-meaning', conceptId: 'one', conceptRefs: ['one'], answer: 'one', distractors: ['two', 'three', 'four'] },
  ];

  const visuals = buildCourseTopicExercises('fixture-course', 'fixture-topic', {
    concepts,
    vocabulary,
    lessonSteps,
    hasImage: () => true,
  }).filter(({ type }) => type === LESSON_EXERCISE_TYPES.IMAGE_CHOICE);

  assert.equal(visuals.length, 2);
  assert.equal(new Set(visuals.map(({ answer }) => answer)).size, 2);
  assert.ok(visuals.every(({ answer }) => vocabulary.some(({ conceptId }) => conceptId === answer)));
});

test('an unknown topic cannot synthesize visual lessons from course-wide artwork', () => {
  const concepts = [
    { id: 'one', meaning: 'one' },
    { id: 'two', meaning: 'two' },
    { id: 'three', meaning: 'three' },
    { id: 'four', meaning: 'four' },
  ];
  const vocabulary = concepts.map(({ id, meaning }) => ({
    courseId: 'fixture-course',
    conceptId: id,
    localized: `target ${meaning}`,
  }));

  assert.deepEqual(buildCourseTopicExercises('fixture-course', 'missing-topic', {
    concepts,
    vocabulary,
    lessonSteps: [],
    hasImage: () => true,
  }), []);
});

test('Swahili lesson-step materialization is deterministic and workbook-ready', () => {
  const first = materializeCourseLessonSteps('swahili', { vocabulary: swahiliVocabulary });
  const second = materializeCourseLessonSteps('swahili', { vocabulary: swahiliVocabulary });

  assert.equal(first.length, 64);
  assert.deepEqual(first, second);
  assert.equal(new Set(first.map(({ topicId }) => topicId)).size, 9);
  assert.ok(first.every(({ id }) => id.startsWith('swahili-')));
  assert.ok(first.every(({ voiceId, publicationState }) => voiceId === '' && publicationState === 'unavailable'));
});

test('the Patois compatibility builder keeps its existing behaviour', () => {
  assert.deepEqual(
    buildPatoisTopicExercises('easy-greetings'),
    buildCourseTopicExercises('jamaican-patois', 'easy-greetings')
  );
});

test('a course without workbook lesson steps fails closed instead of inheriting Patois templates', () => {
  assert.deepEqual(
    materializeCourseLessonSteps('igbo', { vocabulary: igboVocabulary, lessonSteps: GENERATED_CURRICULUM.lessonSteps }),
    []
  );
  assert.deepEqual(
    buildCourseTopicExercises('igbo', 'getting-started', { vocabulary: igboVocabulary }),
    []
  );
});
