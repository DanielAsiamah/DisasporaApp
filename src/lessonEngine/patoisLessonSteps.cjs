const { GENERATED_CURRICULUM } = require('../data/generatedCurriculum.cjs');
const { getRuntimeCurriculum } = require('../data/runtimeCurriculum.cjs');
const { normalizeAnswer } = require('./patoisLessonSession.cjs');

const LESSON_EXERCISE_TYPES = Object.freeze({
  VOCABULARY_CARD: 'vocabulary-card',
  TRANSLATE_CHOICE: 'translate-choice',
  MATCH_PAIRS: 'match-pairs',
  SENTENCE_BUILD: 'sentence-build',
  WORD_TRAY: 'word-tray',
  LISTEN_CHOICE: 'listen-choice',
  IMAGE_CHOICE: 'image-choice',
});

const LOW_VALUE_STANDALONE_CONCEPT_IDS = new Set(['yes', 'no', 'maybe', 'okay', 'again']);
const MAX_IMAGE_CHOICES_PER_TOPIC = 2;

const DEFAULT_CONCEPTS = GENERATED_CURRICULUM.concepts;
const DEFAULT_VOCABULARY = GENERATED_CURRICULUM.courseVocabulary.filter(({ courseId }) => courseId === 'jamaican-patois');
const DEFAULT_STEPS = GENERATED_CURRICULUM.lessonSteps;

function stableHash(value) {
  return String(value).split('').reduce((hash, character) => (
    (Math.imul(hash ^ character.charCodeAt(0), 16777619)) >>> 0
  ), 2166136261);
}

function stableShuffle(values, seed) {
  const items = [...values];
  let state = stableHash(seed);
  for (let index = items.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swapIndex = state % (index + 1);
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

function tokenizeAnswer(answer) {
  return String(answer || '')
    .replace(/[.,!?;:…]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function buildChoices(answer, distractors, seed) {
  return stableShuffle(
    [answer, ...unique(distractors).filter((value) => value !== answer).slice(0, 3)],
    `${seed}-choices`
  );
}

function buildWordBank(answer, distractors, seed) {
  const answerTokens = tokenizeAnswer(answer);
  const answerKeys = new Set(answerTokens.map((token) => token.toLowerCase()));
  const extras = unique(distractors.flatMap(tokenizeAnswer))
    .filter((token) => !answerKeys.has(token.toLowerCase()))
    .slice(0, Math.max(2, 7 - answerTokens.length));
  const tokens = [
    ...answerTokens.map((value, index) => ({ id: `${seed}-answer-${index}`, value })),
    ...extras.map((value, index) => ({ id: `${seed}-distractor-${index}`, value })),
  ];
  return stableShuffle(tokens, `${seed}-bank`);
}

function createMatchExercise(step, conceptById, vocabularyById) {
  const pairs = step.conceptRefs.map((conceptId) => ({
    conceptId,
    localized: vocabularyById.get(conceptId)?.localized,
    meaning: conceptById.get(conceptId)?.meaning,
  })).filter(({ conceptId, localized, meaning }) => {
    if (!localized || !meaning) return false;
    return !LOW_VALUE_STANDALONE_CONCEPT_IDS.has(conceptId)
      && normalizeAnswer(localized) !== normalizeAnswer(meaning);
  });
  if (pairs.length < 2) return null;
  return {
    id: step.id,
    sourceStepId: step.id,
    type: LESSON_EXERCISE_TYPES.MATCH_PAIRS,
    title: 'Match each phrase',
    prompt: step.prompt,
    answer: '__matched__',
    primary: step.primary,
    pairs,
    studyPhrase: pairs[0]?.localized,
    studyTranslation: pairs[0]?.meaning,
    leftItems: stableShuffle(pairs.map((pair) => ({
      id: `left-${pair.conceptId}`,
      pairId: pair.conceptId,
      value: pair.localized,
    })), `${step.id}-left`),
    rightItems: stableShuffle(pairs.map((pair) => ({
      id: `right-${pair.conceptId}`,
      pairId: pair.conceptId,
      value: pair.meaning,
    })), `${step.id}-right`),
  };
}

function createChoiceExercise(step, row, type, prompt = step.prompt) {
  return {
    id: step.id,
    sourceStepId: step.id,
    type,
    title: type === LESSON_EXERCISE_TYPES.LISTEN_CHOICE ? 'Listen and choose' : 'Choose the correct answer',
    prompt,
    answer: step.answer,
    choices: buildChoices(step.answer, step.distractors, step.id),
    conceptId: step.conceptId,
    imageConceptId: step.conceptId,
    primary: step.primary,
    pronunciation: row?.pronunciation,
    voiceId: row?.voiceId || step.voiceId,
    audioPath: row?.audio,
  };
}

function createImageChoiceExercise(step, row, concept, imageConceptIds, conceptById) {
  const distractorIds = stableShuffle(
    imageConceptIds.filter(conceptId => conceptId !== step.conceptId),
    `${step.id}-image-distractors`
  ).slice(0, 3);
  if (distractorIds.length < 3) return null;
  const selectedIds = stableShuffle([step.conceptId, ...distractorIds], `${step.id}-image-choices`);

  return {
    id: `${step.id}-image`,
    sourceStepId: step.sourceStepId || step.id,
    type: LESSON_EXERCISE_TYPES.IMAGE_CHOICE,
    title: 'Choose the matching picture',
    prompt: `Which picture matches “${row.localized}”?`,
    studyPhrase: row.localized,
    studyTranslation: concept.meaning,
    answer: step.conceptId,
    answerLabel: concept.meaning,
    conceptId: step.conceptId,
    primary: step.primary,
    pronunciation: row.pronunciation,
    voiceId: row.voiceId || step.voiceId,
    audioPath: row.audio,
    imageChoices: selectedIds.map(conceptId => ({
      conceptId,
      imageConceptId: conceptId,
      label: conceptById.get(conceptId).meaning,
    })),
  };
}

function createVocabularyCardExercise(step, row, concept) {
  const sourceStepId = step.sourceStepId || step.id;
  return {
    id: `${step.id}-${step.conceptId}-study`,
    sourceStepId,
    type: LESSON_EXERCISE_TYPES.VOCABULARY_CARD,
    title: 'New word',
    prompt: `Learn “${row.localized}”`,
    conceptId: step.conceptId,
    imageConceptId: step.conceptId,
    localized: row.localized,
    meaning: concept.meaning,
    pronunciation: row.pronunciation,
    voiceId: row.voiceId || step.voiceId,
    audioPath: row.audio,
    primary: false,
  };
}

function ensureConceptsIntroduced(exercises, { conceptById, introducedConceptIds = [], vocabularyById }) {
  const introduced = new Set(introducedConceptIds);
  const sequenced = [];

  for (const exercise of exercises) {
    if (exercise.type === LESSON_EXERCISE_TYPES.VOCABULARY_CARD) {
      if (!introduced.has(exercise.conceptId)) {
        introduced.add(exercise.conceptId);
        sequenced.push(exercise);
      }
      continue;
    }

    const conceptIds = exercise.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS
      ? exercise.pairs.map(({ conceptId }) => conceptId)
      : [exercise.conceptId].filter(Boolean);
    for (const conceptId of unique(conceptIds)) {
      if (introduced.has(conceptId)) continue;
      const row = vocabularyById.get(conceptId);
      const concept = conceptById.get(conceptId);
      if (!row?.localized?.trim() || !concept?.meaning?.trim()) continue;
      sequenced.push(createVocabularyCardExercise({
        id: exercise.id,
        sourceStepId: exercise.sourceStepId || exercise.id,
        conceptId,
        primary: false,
        voiceId: exercise.voiceId,
      }, row, concept));
      introduced.add(conceptId);
    }
    sequenced.push(exercise);
  }

  return sequenced;
}

function isFirstCourseTopic(courseId, topicId) {
  try {
    const firstTopic = getRuntimeCurriculum(courseId).topics
      .filter((topic) => topic.courseId === courseId)
      .sort((left, right) => left.order - right.order)[0];
    return firstTopic?.id === topicId;
  } catch (_error) {
    return false;
  }
}

function buildBeginnerFirstLesson(exercises, { conceptById, hasAudio = () => false, introducedConceptIds = [], vocabularyById }) {
  const previouslyIntroduced = new Set(introducedConceptIds);
  const orderedConceptIds = unique(exercises.flatMap((exercise) => (
    exercise.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS
      ? exercise.pairs.map(({ conceptId }) => conceptId)
      : [exercise.conceptId]
  ))).filter((conceptId) => (
    conceptById.get(conceptId)?.meaning?.trim()
    && vocabularyById.get(conceptId)?.localized?.trim()
  )).slice(0, 4);

  if (orderedConceptIds.length < 2) return exercises;

  return orderedConceptIds.flatMap((conceptId, conceptIndex) => {
    const concept = conceptById.get(conceptId);
    const row = vocabularyById.get(conceptId);
    const referencesConcept = (exercise) => (
      exercise.conceptId === conceptId
      || exercise.pairs?.some((pair) => pair.conceptId === conceptId)
    );
    const sourceExercise = exercises.find((exercise) => (
      exercise.type !== LESSON_EXERCISE_TYPES.VOCABULARY_CARD && referencesConcept(exercise)
    )) || exercises.find(referencesConcept);
    const sourceStepId = sourceExercise?.sourceStepId || sourceExercise?.id || `beginner-${conceptId}`;
    const studyCard = exercises.find((exercise) => (
      exercise.type === LESSON_EXERCISE_TYPES.VOCABULARY_CARD
      && exercise.conceptId === conceptId
    )) || createVocabularyCardExercise({
      id: sourceStepId,
      sourceStepId,
      conceptId,
      primary: false,
      voiceId: sourceExercise?.voiceId,
    }, row, concept);
    const distractorConceptId = orderedConceptIds[(conceptIndex + 1) % orderedConceptIds.length];
    const sourceDistractor = sourceExercise?.choices?.find((choice) => (
      normalizeAnswer(choice) !== normalizeAnswer(concept.meaning)
    ));
    const distractor = sourceDistractor || conceptById.get(distractorConceptId)?.meaning;
    const recognitionId = `${sourceStepId}-${conceptId}-beginner-check`;
    const recognitionType = hasAudio(conceptId, row)
      ? LESSON_EXERCISE_TYPES.LISTEN_CHOICE
      : LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE;
    const recognition = {
      id: recognitionId,
      sourceStepId,
      type: recognitionType,
      title: recognitionType === LESSON_EXERCISE_TYPES.LISTEN_CHOICE ? 'Listen and choose' : 'Choose the meaning',
      prompt: sourceExercise?.prompt || `What does "${row.localized}" mean?`,
      answer: concept.meaning,
      choices: stableShuffle([concept.meaning, distractor], `${recognitionId}-choices`),
      conceptId,
      imageConceptId: conceptId,
      primary: Boolean(sourceExercise?.primary),
      pronunciation: row.pronunciation,
      voiceId: row.voiceId || sourceExercise?.voiceId,
      audioPath: row.audio,
      studyPhrase: row.localized,
      studyTranslation: concept.meaning,
    };
    return previouslyIntroduced.has(conceptId) ? [recognition] : [studyCard, recognition];
  });
}

function isLowValueStandaloneTranslation(courseId, step, row, concept, isListening) {
  if (isListening || !row || !concept) return false;
  if (normalizeAnswer(row.localized) === normalizeAnswer(concept.meaning)) return true;
  return LOW_VALUE_STANDALONE_CONCEPT_IDS.has(step.conceptId);
}

function createExercise(step, conceptById, vocabularyById, hasAudio, courseDisplayName = 'Jamaican Patois', courseId = 'jamaican-patois') {
  if (step.exerciseType === 'match-pairs') {
    return createMatchExercise(step, conceptById, vocabularyById, courseId);
  }

  const row = vocabularyById.get(step.conceptId);
  const common = {
    id: step.id,
    sourceStepId: step.id,
    conceptId: step.conceptId,
    imageConceptId: step.conceptId,
    primary: step.primary,
    pronunciation: row?.pronunciation,
    voiceId: row?.voiceId || step.voiceId,
    audioPath: row?.audio,
  };

  if (step.exerciseType === 'sentence-build-target') {
    return {
      ...common,
      type: LESSON_EXERCISE_TYPES.SENTENCE_BUILD,
      title: `Build the ${courseDisplayName} phrase`,
      prompt: step.prompt,
      answer: step.answer,
      answerTokens: tokenizeAnswer(step.answer),
      wordBank: buildWordBank(step.answer, step.distractors, step.id),
    };
  }

  if (step.exerciseType === 'word-tray-meaning') {
    return {
      ...common,
      type: LESSON_EXERCISE_TYPES.WORD_TRAY,
      title: 'Build the English meaning',
      prompt: step.prompt,
      answer: step.answer,
      answerTokens: tokenizeAnswer(step.answer),
      wordBank: buildWordBank(step.answer, step.distractors, step.id),
    };
  }

  if (step.exerciseType === 'listen-choice') {
    if (hasAudio(step.conceptId, row)) {
      return createChoiceExercise(step, row, LESSON_EXERCISE_TYPES.LISTEN_CHOICE);
    }
    const localized = row?.localized || conceptById.get(step.conceptId)?.meaning || '';
    return createChoiceExercise(
      step,
      row,
      LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE,
      `What does "${localized}" mean?`
    );
  }

  return createChoiceExercise(step, row, LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE);
}

function localizedDistractors(conceptIds, vocabularyById, excludedId, seed) {
  return stableShuffle(
    conceptIds
      .filter((conceptId) => conceptId !== excludedId)
      .map((conceptId) => vocabularyById.get(conceptId)?.localized)
      .filter(Boolean),
    `${seed}-localized-distractors`
  ).slice(0, 3);
}

function meaningDistractors(conceptIds, conceptById, excludedId, seed) {
  return stableShuffle(
    conceptIds
      .filter((conceptId) => conceptId !== excludedId)
      .map((conceptId) => conceptById.get(conceptId)?.meaning)
      .filter(Boolean),
    `${seed}-meaning-distractors`
  ).slice(0, 3);
}

function buildStudyHint(step, row, concept) {
  if (step.exerciseType === 'match-pairs') return {};
  const localized = String(row?.localized || '').trim();
  const meaning = String(concept?.meaning || '').trim();
  if (!localized || !meaning) return {};
  const expectsTargetLanguage = ['sentence-build-target', 'translate-to-target'].includes(step.exerciseType);
  return expectsTargetLanguage
    ? { studyPhrase: meaning, studyTranslation: localized }
    : { studyPhrase: localized, studyTranslation: meaning };
}

function materializeCourseStep(template, {
  conceptById,
  courseDisplayName,
  courseId,
  topicConceptIds,
  vocabularyById,
}) {
  if (template.courseId === courseId) return template;

  const concept = conceptById.get(template.conceptId);
  const row = vocabularyById.get(template.conceptId);
  const meaning = concept?.meaning || template.answer;
  const localized = row?.localized || '';
  const usesTargetAnswer = ['sentence-build-target', 'translate-to-target'].includes(template.exerciseType);
  const distractors = usesTargetAnswer
    ? localizedDistractors(topicConceptIds, vocabularyById, template.conceptId, template.id)
    : meaningDistractors(topicConceptIds, conceptById, template.conceptId, template.id);
  let prompt = template.prompt;
  if (template.exerciseType === 'translate-to-meaning') prompt = `What does "${localized}" mean?`;
  if (template.exerciseType === 'sentence-build-target') prompt = `Build the ${courseDisplayName} phrase for "${meaning}".`;
  if (template.exerciseType === 'match-pairs') prompt = `Match each ${courseDisplayName} phrase to its English meaning.`;
  if (template.exerciseType === 'word-tray-meaning') prompt = `Build the English meaning of "${localized}".`;
  if (template.exerciseType === 'translate-to-target') prompt = `Choose the ${courseDisplayName} for "${meaning}".`;

  return {
    ...template,
    courseId,
    id: template.id.replace(/^jamaican-patois-/, `${courseId}-`),
    prompt,
    answer: template.exerciseType === 'match-pairs' ? '__matched__' : usesTargetAnswer ? localized : meaning,
    distractors: template.exerciseType === 'match-pairs' ? [] : distractors,
    voiceId: '',
    publicationState: 'unavailable',
  };
}

function materializeCourseLessonSteps(courseId, {
  concepts = getRuntimeCurriculum(courseId).concepts,
  vocabulary = getRuntimeCurriculum(courseId).courseVocabulary.filter((row) => row.courseId === courseId),
  lessonSteps = getRuntimeCurriculum(courseId).lessonSteps,
} = {}) {
  const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));
  const vocabularyById = new Map(vocabulary.map((row) => [row.conceptId, row]));
  const courseDisplayName = GENERATED_CURRICULUM.courses.find((course) => course.id === courseId)?.displayName || courseId;
  const courseSteps = lessonSteps.filter((step) => step.courseId === courseId);
  const conceptIdsByTopic = new Map();

  for (const step of courseSteps) {
    const ids = conceptIdsByTopic.get(step.topicId) || [];
    conceptIdsByTopic.set(step.topicId, unique([...ids, ...(step.conceptRefs || [])]));
  }

  return courseSteps.map((step) => materializeCourseStep(step, {
    conceptById,
    courseDisplayName,
    courseId,
    topicConceptIds: conceptIdsByTopic.get(step.topicId) || [],
    vocabularyById,
  }));
}

function buildCourseTopicExercises(courseId, topicId, {
  concepts = getRuntimeCurriculum(courseId).concepts,
  vocabulary = getRuntimeCurriculum(courseId).courseVocabulary.filter((row) => row.courseId === courseId),
  lessonSteps = getRuntimeCurriculum(courseId).lessonSteps,
  hasAudio = () => false,
  hasImage = () => false,
  introducedConceptIds = [],
} = {}) {
  const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));
  const vocabularyById = new Map(vocabulary.map((row) => [row.conceptId, row]));
  const courseDisplayName = GENERATED_CURRICULUM.courses.find((course) => course.id === courseId)?.displayName || courseId;
  const materialized = materializeCourseLessonSteps(courseId, { concepts, vocabulary, lessonSteps });
  let steps = materialized.filter((step) => step.topicId === topicId)
    .sort((left, right) => left.order - right.order)
    .map(step => ({ ...step }));

  // Introduce real conversational phrases immediately using existing workbook rows.
  if (topicId === 'getting-started') {
    const greetings = materialized.filter(step => step.topicId === 'easy-greetings');
    const phraseMatch = greetings.find(step => step.exerciseType === 'match-pairs');
    if (phraseMatch) steps = steps.map(step => step.exerciseType === 'match-pairs'
      ? { ...phraseMatch, id: `${phraseMatch.id}-intro`, sourceStepId: phraseMatch.id, primary: false }
      : step);
    steps.push(...greetings.filter(step => (
      ['sentence-build-target', 'word-tray-meaning'].includes(step.exerciseType)
      && tokenizeAnswer(step.answer).length >= 3
    )).slice(0, 2).map(step => ({
      ...step, id: `${step.id}-intro`, sourceStepId: step.id, primary: false,
    })));
  }

  if (steps.length === 0) return [];

  const availableImageConceptIds = unique([
    ...steps.flatMap(step => step.conceptRefs || [step.conceptId]),
    ...vocabulary.map(row => row.conceptId),
  ]).filter(id => vocabularyById.get(id)?.localized?.trim() && conceptById.get(id)?.meaning?.trim() && hasImage(id));
  const imageChoiceConceptIds = new Set();
  const finalizeExercises = (candidateExercises) => {
    const sequenced = ensureConceptsIntroduced(candidateExercises, { conceptById, introducedConceptIds, vocabularyById });
    return isFirstCourseTopic(courseId, topicId)
      ? buildBeginnerFirstLesson(sequenced, { conceptById, hasAudio, introducedConceptIds, vocabularyById })
      : sequenced;
  };

  const exercises = steps.flatMap(step => {
    const row = vocabularyById.get(step.conceptId);
    const concept = conceptById.get(step.conceptId);
    const isListening = step.exerciseType === 'listen-choice' && hasAudio(step.conceptId, row);
    const becomesStandaloneChoice = [
      'translate-to-meaning',
      'translate-to-target',
      'listen-choice',
    ].includes(step.exerciseType) || tokenizeAnswer(step.answer).length === 1;
    if (becomesStandaloneChoice && isLowValueStandaloneTranslation(courseId, step, row, concept, isListening)) return [];
    if (imageChoiceConceptIds.size < MAX_IMAGE_CHOICES_PER_TOPIC
      && ['translate-to-meaning', 'translate-to-target'].includes(step.exerciseType)
      && row
      && concept
      && !imageChoiceConceptIds.has(step.conceptId)
      && !isLowValueStandaloneTranslation(courseId, step, row, concept, false)
      && availableImageConceptIds.includes(step.conceptId)
      && availableImageConceptIds.length >= 4) {
      const imageExercise = createImageChoiceExercise(step, row, concept, availableImageConceptIds, conceptById);
      if (imageExercise) {
        imageChoiceConceptIds.add(step.conceptId);
        return [
          createVocabularyCardExercise(step, row, concept),
          imageExercise,
        ];
      }
    }
    let exercise = createExercise(
      step,
      conceptById,
      vocabularyById,
      hasAudio,
      courseDisplayName,
      courseId
    );
    if (!exercise) return [];
    if (exercise.answerTokens?.length === 1) {
      const target = step.exerciseType === 'sentence-build-target';
      exercise = createChoiceExercise(step, row, LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE,
        target ? `Choose the ${courseDisplayName} for "${concept.meaning}".` : `What does "${row.localized}" mean?`);
    }
    return [{
      ...exercise,
      ...buildStudyHint(step, row, concept),
      sourceStepId: step.sourceStepId || step.id,
    }];
  });

  const seenTranslationConceptIds = new Set();
  const distinctExercises = exercises.filter((exercise) => {
    if (exercise.type !== LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE) return true;
    if (!exercise.conceptId || seenTranslationConceptIds.has(exercise.conceptId)) return false;
    seenTranslationConceptIds.add(exercise.conceptId);
    return true;
  });

  if (imageChoiceConceptIds.size >= MAX_IMAGE_CHOICES_PER_TOPIC || availableImageConceptIds.length < 4) {
    return finalizeExercises(distinctExercises);
  }

  const visualConceptIds = availableImageConceptIds.filter((conceptId) => {
    const row = vocabularyById.get(conceptId);
    const concept = conceptById.get(conceptId);
    return !imageChoiceConceptIds.has(conceptId)
      && !isLowValueStandaloneTranslation(courseId, { conceptId }, row, concept, false);
  });
  const fallbackImageExercises = [];
  for (const visualConceptId of visualConceptIds) {
    if (imageChoiceConceptIds.size >= MAX_IMAGE_CHOICES_PER_TOPIC) break;
    const sourceStep = steps.find(step => (
      step.conceptId === visualConceptId || step.conceptRefs?.includes(visualConceptId)
    ));
    const sourceStepId = sourceStep?.sourceStepId || sourceStep?.id || `${courseId}-${topicId}-course-visual`;
    const visualStep = {
      ...sourceStep,
      id: `${sourceStepId}-${visualConceptId}-visual`,
      sourceStepId,
      conceptId: visualConceptId,
      exerciseType: 'translate-to-meaning',
      primary: false,
    };
    const row = vocabularyById.get(visualConceptId);
    const concept = conceptById.get(visualConceptId);
    const imageExercise = createImageChoiceExercise(
      visualStep,
      row,
      concept,
      availableImageConceptIds,
      conceptById
    );
    if (!imageExercise) continue;
    imageChoiceConceptIds.add(visualConceptId);
    fallbackImageExercises.push(
      createVocabularyCardExercise(visualStep, row, concept),
      imageExercise
    );
  }

  return finalizeExercises([...distinctExercises, ...fallbackImageExercises]);
}

function buildPatoisTopicExercises(topicId, options = {}) {
  return buildCourseTopicExercises('jamaican-patois', topicId, {
    concepts: options.concepts || DEFAULT_CONCEPTS,
    vocabulary: options.vocabulary || DEFAULT_VOCABULARY,
    lessonSteps: options.lessonSteps || DEFAULT_STEPS,
    hasAudio: options.hasAudio || (() => false),
    hasImage: options.hasImage || (() => false),
    introducedConceptIds: options.introducedConceptIds || [],
  });
}

module.exports = {
  LESSON_EXERCISE_TYPES,
  buildWordBank,
  buildCourseTopicExercises,
  buildBeginnerFirstLesson,
  buildPatoisTopicExercises,
  ensureConceptsIntroduced,
  materializeCourseLessonSteps,
  stableShuffle,
  tokenizeAnswer,
};
