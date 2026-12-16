'use strict';

const {
  LESSON_EXERCISE_TYPES,
  buildCourseTopicExercises,
} = require('./patoisLessonSteps.cjs');
const { normalizeAnswer } = require('./patoisLessonSession.cjs');

const LOW_VALUE_STANDALONE_CONCEPT_IDS = new Set(['yes', 'no', 'maybe', 'okay', 'again']);
const CHOICE_TYPES = new Set([
  LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE,
  LESSON_EXERCISE_TYPES.LISTEN_CHOICE,
]);
const BUILD_TYPES = new Set([
  LESSON_EXERCISE_TYPES.SENTENCE_BUILD,
  LESSON_EXERCISE_TYPES.WORD_TRAY,
]);

function auditTopicExercises({ courseId, topicId, exercises, isFirstTopic = topicId === 'getting-started', localizedConceptIds }) {
  const failures = [];
  const addFailure = (rule, message, exerciseId) => failures.push({
    courseId,
    topicId,
    ...(exerciseId ? { exerciseId } : {}),
    rule,
    message,
  });
  const topicExercises = Array.isArray(exercises) ? exercises : [];

  if (topicExercises.length === 0) {
    addFailure('topic-empty', 'Topic renders no answerable exercises.');
    return failures;
  }

  if (isFirstTopic) {
    const conceptIds = new Set(topicExercises.flatMap(exercise => (
      exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS
        ? (exercise.pairs || []).map(pair => pair.conceptId)
        : [exercise?.conceptId]
    )).filter(Boolean));
    if (topicExercises.length < 6 || topicExercises.length > 10) {
      addFailure('starter-interaction-count', 'First lesson must contain 6–10 short interactions.');
    }
    if (conceptIds.size < 2 || conceptIds.size > 4) {
      addFailure('starter-concept-count', 'First lesson must introduce 2–4 concepts.');
    }
    if (topicExercises.some(exercise => (
      exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS || BUILD_TYPES.has(exercise?.type)
    ))) {
      addFailure('starter-high-load-exercise', 'First lesson must defer matching and phrase construction.');
    }
    const introduced = new Set();
    for (const exercise of topicExercises) {
      if (exercise?.type === LESSON_EXERCISE_TYPES.VOCABULARY_CARD) {
        if (exercise.conceptId) introduced.add(exercise.conceptId);
        continue;
      }
      if (exercise?.conceptId && !introduced.has(exercise.conceptId)) {
        addFailure('starter-unintroduced-concept', 'First lesson grades a concept before introducing it.', exercise.id);
      }
      if (CHOICE_TYPES.has(exercise?.type) && exercise.choices?.length !== 2) {
        addFailure('starter-choice-count', 'First-lesson recognition must render exactly two choices.', exercise.id);
      }
    }
  }

  const translationConceptIds = new Set();
  for (const exercise of topicExercises) {
    const exerciseId = exercise?.id;

    if (localizedConceptIds instanceof Set
      && exercise?.type !== LESSON_EXERCISE_TYPES.MATCH_PAIRS
      && exercise?.conceptId
      && !localizedConceptIds.has(exercise.conceptId)) {
      addFailure('localized-source-missing', 'Exercise has no verified target-language vocabulary row.', exerciseId);
    }

    if (exercise?.type === LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE) {
      if (LOW_VALUE_STANDALONE_CONCEPT_IDS.has(exercise.conceptId)) {
        addFailure('standalone-low-value', 'Silent standalone card uses a low-value starter concept.', exerciseId);
      }
      if (exercise.studyPhrase && exercise.studyTranslation
        && normalizeAnswer(exercise.studyPhrase) === normalizeAnswer(exercise.studyTranslation)) {
        addFailure('standalone-identical', 'Target phrase and meaning are identical after normalization.', exerciseId);
      }
      if (exercise.conceptId && translationConceptIds.has(exercise.conceptId)) {
        addFailure('translation-concept-duplicate', 'Translation concept repeats within this topic.', exerciseId);
      }
      if (exercise.conceptId) translationConceptIds.add(exercise.conceptId);
    }

    if (CHOICE_TYPES.has(exercise?.type)) {
      const choices = Array.isArray(exercise.choices) ? exercise.choices : [];
      if (!choices.includes(exercise.answer)) {
        addFailure('choice-answer-missing', 'Answer is not present in the rendered choices.', exerciseId);
      }
      if (new Set(choices).size !== choices.length) {
        addFailure('choice-duplicate', 'Rendered choices contain duplicate values.', exerciseId);
      }
    }

    if (BUILD_TYPES.has(exercise?.type) && (!Array.isArray(exercise.answerTokens) || exercise.answerTokens.length < 2)) {
      addFailure('build-too-short', 'Phrase-building exercise needs at least two answer tokens.', exerciseId);
    }

    if (exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS) {
      const pairs = Array.isArray(exercise.pairs) ? exercise.pairs : [];
      const pairConceptIds = pairs.map(pair => pair.conceptId).filter(Boolean);
      if (pairs.length < 2) {
        addFailure('match-pairs-too-few', 'Matching exercise needs at least two valid pairs.', exerciseId);
      }
      for (const pair of pairs) {
        if (LOW_VALUE_STANDALONE_CONCEPT_IDS.has(pair.conceptId)) {
          addFailure('match-pair-low-value', 'Matching exercise contains a low-value starter pair.', exerciseId);
        }
        if (pair.localized && pair.meaning
          && normalizeAnswer(pair.localized) === normalizeAnswer(pair.meaning)) {
          addFailure('match-pair-identical', 'Matching pair has identical target and meaning text.', exerciseId);
        }
      }
      if (new Set(pairConceptIds).size !== pairConceptIds.length) {
        addFailure('match-pair-duplicate', 'Matching exercise repeats a concept ID.', exerciseId);
      }
    }

    if (exercise?.type === LESSON_EXERCISE_TYPES.IMAGE_CHOICE) {
      const imageChoices = Array.isArray(exercise.imageChoices) ? exercise.imageChoices : [];
      const conceptIds = imageChoices.map(choice => choice.conceptId).filter(Boolean);
      if (imageChoices.length !== 4) {
        addFailure('image-choice-count', 'Image question must render exactly four choices.', exerciseId);
      }
      if (new Set(conceptIds).size !== conceptIds.length) {
        addFailure('image-choice-duplicate', 'Image question contains duplicate concepts.', exerciseId);
      }
      if (!conceptIds.includes(exercise.answer)) {
        addFailure('image-answer-missing', 'Image question does not include its answer.', exerciseId);
      }
      if (conceptIds.length !== imageChoices.length) {
        addFailure('image-choice-concept-missing', 'Every image choice must identify its source concept.', exerciseId);
      }
    }
  }

  return failures;
}

function auditCourseLessonQuality({
  courseId,
  curriculum,
  hasAudio = () => false,
  hasImage = () => false,
}) {
  const declaredTopics = (curriculum?.topics || []).filter(topic => topic.courseId === courseId);
  const declaredTopicIds = new Set(declaredTopics.map(topic => topic.id));
  const answerableTopicIds = new Set((curriculum?.lessonSteps || [])
    .filter(step => (
      step.courseId === courseId
      && declaredTopicIds.has(step.topicId)
      && step.exerciseType !== 'match-pairs'
      && String(step.prompt || '').trim()
      && String(step.answer || '').trim()
      && step.answer !== '__matched__'
    ))
    .map(step => step.topicId));
  const topics = declaredTopics.filter(topic => answerableTopicIds.has(topic.id));
  const vocabulary = (curriculum?.courseVocabulary || []).filter(row => row.courseId === courseId);
  const localizedConceptIds = new Set(vocabulary
    .filter(row => String(row.localized || '').trim())
    .map(row => row.conceptId));
  const typeCounts = {};
  const failures = [];
  let exerciseCount = 0;

  const orderCounts = new Map();
  for (const topic of topics) {
    if (!Number.isFinite(topic.order)) {
      failures.push({
        courseId,
        topicId: topic.id,
        rule: 'topic-order-invalid',
        message: 'Every playable topic needs a finite numeric order.',
      });
      continue;
    }
    orderCounts.set(topic.order, (orderCounts.get(topic.order) || 0) + 1);
  }
  for (const topic of topics) {
    if (Number.isFinite(topic.order) && orderCounts.get(topic.order) > 1) {
      failures.push({
        courseId,
        topicId: topic.id,
        rule: 'topic-order-duplicate',
        message: 'Playable topic order values must be unique.',
      });
    }
  }

  const orderedTopics = [...topics].sort((left, right) => {
    const leftOrder = Number.isFinite(left.order) ? left.order : Number.POSITIVE_INFINITY;
    const rightOrder = Number.isFinite(right.order) ? right.order : Number.POSITIVE_INFINITY;
    return leftOrder - rightOrder || String(left.id || '').localeCompare(String(right.id || ''));
  });
  for (const topic of orderedTopics) {
    const exercises = buildCourseTopicExercises(courseId, topic.id, {
      concepts: curriculum?.concepts || [],
      vocabulary,
      lessonSteps: curriculum?.lessonSteps || [],
      hasAudio,
      hasImage,
    });
    exerciseCount += exercises.length;
    for (const exercise of exercises) {
      typeCounts[exercise.type] = (typeCounts[exercise.type] || 0) + 1;
    }
    failures.push(...auditTopicExercises({
      courseId,
      topicId: topic.id,
      exercises,
      isFirstTopic: topic.id === orderedTopics[0]?.id,
      localizedConceptIds,
    }));
  }

  return {
    courseId,
    topicCount: topics.length,
    exerciseCount,
    typeCounts: Object.fromEntries(Object.entries(typeCounts).sort(([left], [right]) => left.localeCompare(right))),
    failures,
  };
}

module.exports = {
  auditCourseLessonQuality,
  auditTopicExercises,
};
