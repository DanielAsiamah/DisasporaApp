import * as Haptics from 'expo-haptics';
import * as Crypto from 'expo-crypto';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AccessibilityInfo,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getCourseProductionAudioRegistry,
  hasApprovedCourseAudio,
} from '../../audio/courseProductionAudioRegistry';
import { useControlledLessonAudio } from '../../audio/useControlledLessonAudio';
import { getCourseImageRegistry } from '../../data/courseImageRegistry';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { fonts } from '../../theme';
import OutOfHeartsModal from '../OutOfHeartsModal';
import AnimatedGuide from './AnimatedGuide';

const { getRuntimeCurriculum } = require('../../data/runtimeCurriculum.cjs');
const { getCourseById } = require('../../data/courseCatalog.cjs');
const { canAccessRuntimeCourse } = require('../../data/courseAccessPolicy.cjs');
const {
  LESSON_EXERCISE_TYPES,
  buildCourseTopicExercises,
} = require('../../lessonEngine/patoisLessonSteps.cjs');
const {
  createExerciseResponse,
  evaluateExerciseResponse,
  isResponseReady,
  isUnscoredExercise,
  selectMatchItem,
  toggleWordBankItem,
} = require('../../lessonEngine/patoisLessonSession.cjs');
const { createLessonAudioEventGate } = require('../../audio/lessonAudioEventGate.cjs');
const {
  buildCorrectAnswerRewardId,
  buildCorrectAnswerRewardRecord,
  isRetryableXpAwardError,
} = require('../../lessonEngine/lessonXpReward.cjs');
const { buildLessonFeedbackModel } = require('../../lessonExperience/lessonFeedbackModel.cjs');
const { getLessonHapticFeedback } = require('../../lessonExperience/lessonHapticFeedback.cjs');
const { saveXpWithDeadline } = require('../../lessonExperience/xpSaveAttempt.cjs');
const { createLessonSummary, recordCheckedAnswer, recordSavedReward, presentLessonSummary } = require('../../lessonExperience/lessonSummary.cjs');
const { recordMistake, buildMistakeReview } = require('../../lessonExperience/mistakeReview.cjs');
const { getAnswerTextDirection } = require('../../lessonExperience/answerTextDirection.cjs');
const { getPromptGuideName } = require('../../lessonExperience/lessonGuidePresentation.cjs');
const { buildPhraseWordHintModel } = require('../../lessonExperience/phraseWordHint.cjs');
const { buildVocabularyCardPresentation } = require('../../lessonExperience/vocabularyCardPresentation.cjs');

const SKY = '#2D7668';
const NAVY = '#1D2925';
const PALE = '#F4E9D4';
const BORDER = '#D8CDBA';
const MUTED = '#65716C';
const GREEN = '#2D7668';
const RED = '#D64F4F';

function playLessonHaptic(event) {
  const feedback = getLessonHapticFeedback(event);
  if (feedback === 'selection') {
    Haptics.selectionAsync().catch(() => {});
    return;
  }
  const type = feedback === 'success'
    ? Haptics.NotificationFeedbackType.Success
    : feedback === 'error'
      ? Haptics.NotificationFeedbackType.Error
      : null;
  if (type) Haptics.notificationAsync(type).catch(() => {});
}

function BreathingVocabularyImage({ conceptId, imageRegistry, reducedMotion }) {
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reducedMotion) {
      breathe.setValue(0);
      return undefined;
    }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 1700, useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 1700, useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [breathe, reducedMotion]);

  const source = imageRegistry[conceptId];
  if (!source) return null;
  return (
    <Animated.Image
      accessibilityLabel="Vocabulary illustration"
      resizeMode="contain"
      source={source}
      style={[
        styles.vocabularyImage,
        {
          transform: [
            { translateY: breathe.interpolate({ inputRange: [0, 1], outputRange: [2, -3] }) },
            { scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] }) },
          ],
        },
      ]}
    />
  );
}

function BreathingGuidePortrait({ guideName = 'Kai', reducedMotion, style, tone = 'idle', testID }) {
  return (
    <AnimatedGuide name={guideName} reducedMotion={reducedMotion} style={style} tone={tone} testID={testID} />
  );
}

function getExerciseVisualConceptId(exercise) {
  return exercise?.imageConceptId || exercise?.conceptId || exercise?.pairs?.[0]?.conceptId || null;
}

function getExerciseHelperText(exercise) {
  if (!exercise) return '';
  if (exercise.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS) return 'Tap one phrase and then tap its matching meaning.';
  if (exercise.type === LESSON_EXERCISE_TYPES.SENTENCE_BUILD) return 'Build the target-language phrase from the word bank below.';
  if (exercise.type === LESSON_EXERCISE_TYPES.WORD_TRAY) return 'Tap the words below to build the English answer in the tray.';
  if (exercise.type === LESSON_EXERCISE_TYPES.LISTEN_CHOICE) return 'Listen carefully, then choose the meaning that matches what you heard.';
  if (exercise.type === LESSON_EXERCISE_TYPES.IMAGE_CHOICE) return 'Use the picture and label together, then choose the best match.';
  return 'Choose the answer that best matches the prompt before you continue.';
}

function getTopicModeLabel(topic) {
  if (topic.type === 'review') return 'WORDS REVIEW';
  if (topic.type === 'challenge') return 'FINAL CHALLENGE';
  return 'CORE LESSON';
}

function getExerciseAnswerLabel(exercise) {
  if (exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS) return 'All pairs matched';
  return exercise?.answerLabel || exercise?.answer || 'Unknown';
}

function getFeedbackAnnouncement(correct, exercise) {
  const answerCopy = exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS
    ? 'All pairs matched.'
    : `Answer: ${getExerciseAnswerLabel(exercise)}.`;
  const incorrectCopy = exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS
    ? 'Match every phrase with its meaning.'
    : `Correct answer: ${getExerciseAnswerLabel(exercise)}.`;
  return correct
    ? `Correct. ${answerCopy}`
    : `Incorrect. ${incorrectCopy}`;
}

function PhraseWordHint({ exercise, courseId }) {
  const phraseHint = useMemo(() => buildPhraseWordHintModel(exercise, courseId), [exercise, courseId]);
  const [selectedIndex, setSelectedIndex] = useState(null);

  if (!phraseHint) return null;
  const hasWordHints = phraseHint.segments.length > 1;
  const phraseIndex = phraseHint.segments.length;
  const fullPhrase = { text: phraseHint.phrase, meaning: phraseHint.translation };
  const selected = selectedIndex === phraseIndex ? fullPhrase : phraseHint.segments[selectedIndex];
  const wholePhraseLabel = `Show translation of ${phraseHint.phrase}`;

  function toggleHint(index, segment) {
    const opening = selectedIndex !== index;
    setSelectedIndex(opening ? index : null);
    Haptics.selectionAsync().catch(() => {});
    if (opening) AccessibilityInfo.announceForAccessibility(`${segment.text}. ${segment.meaning}.`);
  }

  return (
    <View style={styles.phraseHintWrap}>
      <Text style={styles.phraseHintLabel}>{hasWordHints ? 'TAP AN UNDERLINED WORD' : 'TAP FOR THE MEANING'}</Text>
      <View
        accessibilityLabel={`Study phrase: ${phraseHint.phrase}`}
        style={[
          styles.phraseHintTokens,
          phraseHint.direction === 'rtl' && styles.phraseHintTokensRtl,
        ]}
      >
        {phraseHint.segments.map((segment, index) => segment.meaning ? (
          <Pressable
            accessibilityLabel={hasWordHints ? `Meaning of ${segment.text}` : wholePhraseLabel}
            accessibilityRole="button"
            accessibilityState={{ expanded: selectedIndex === index }}
            key={index}
            onPress={() => toggleHint(index, segment)}
            style={({ pressed }) => [
              styles.phraseHintToken,
              selectedIndex === index && styles.phraseHintTokenSelected,
              pressed && styles.phraseHintTokenPressed,
            ]}
          >
            <Text style={[
              styles.phraseHintTokenText,
              { writingDirection: phraseHint.direction },
            ]}>{segment.text}</Text>
          </Pressable>
        ) : (
          <Text key={index} style={[styles.phraseHintTokenText, { writingDirection: phraseHint.direction }]}>{segment.text}</Text>
        ))}
      </View>
      {hasWordHints && (
        <Pressable accessibilityRole="button" accessibilityLabel={wholePhraseLabel}
          accessibilityState={{ expanded: selectedIndex === phraseIndex }}
          onPress={() => toggleHint(phraseIndex, fullPhrase)} style={styles.phraseMeaningButton}>
          <Text style={styles.phraseMeaningButtonText}>Phrase meaning</Text>
        </Pressable>
      )}
      {selected ? (
        <View accessibilityLiveRegion="polite" style={styles.phraseHintBubble} testID="phrase-translation-bubble">
          <Text style={styles.phraseHintSelectedWord}>{hasWordHints && selectedIndex !== phraseIndex ? selected.text : 'Full meaning'}</Text>
          <Text style={[styles.phraseHintTranslation, { writingDirection: getAnswerTextDirection(selected.meaning) }]}>{selected.meaning}</Text>
        </View>
      ) : null}
    </View>
  );
}

function ChoiceExercise({ exercise, feedback, response, setResponse }) {
  return (
    <View accessibilityLabel="Answer choices" accessibilityRole="radiogroup" style={styles.choiceList}>
      {exercise.choices.map((choice, index) => {
        const selected = response.selectedChoice === choice;
        const correct = Boolean(feedback) && choice === exercise.answer;
        const wrong = feedback === 'incorrect' && selected;
        const choiceStateLabel = feedback
          ? correct
            ? ', correct answer'
            : wrong
              ? ', incorrect selection'
              : ''
          : '';
        const choiceLabel = `${choice}, answer ${index + 1} of ${exercise.choices.length}${choiceStateLabel}`;
        return (
          <Pressable
            accessibilityLabel={choiceLabel}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: Boolean(feedback) }}
            aria-checked={selected}
            disabled={Boolean(feedback)}
            key={choice}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setResponse({ selectedChoice: choice });
            }}
            style={({ pressed }) => [
              styles.choiceCard,
              selected && styles.selectedCard,
              correct && styles.correctCard,
              wrong && styles.wrongCard,
              pressed && !feedback && styles.pressedCard,
            ]}
          >
            <Text style={styles.choiceText}>{choice}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ImageChoiceExercise({ exercise, feedback, imageRegistry, response, setResponse }) {
  return (
    <View accessibilityLabel="Picture answers" accessibilityRole="radiogroup" style={styles.imageChoiceGrid}>
      {exercise.imageChoices.map((choice, index) => {
        const selected = response.selectedChoice === choice.conceptId;
        const correct = Boolean(feedback) && choice.conceptId === exercise.answer;
        const wrong = feedback === 'incorrect' && selected;
        const stateLabel = correct ? ', correct answer' : wrong ? ', incorrect selection' : '';
        return (
          <Pressable
            accessibilityLabel={`${choice.label}, image answer ${index + 1} of ${exercise.imageChoices.length}${stateLabel}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: Boolean(feedback) }}
            aria-checked={selected}
            disabled={Boolean(feedback)}
            key={choice.conceptId}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setResponse({ selectedChoice: choice.conceptId });
            }}
            style={({ pressed }) => [
              styles.imageChoiceCard,
              selected && styles.selectedCard,
              correct && styles.correctCard,
              wrong && styles.wrongCard,
              pressed && !feedback && styles.pressedCard,
            ]}
          >
            <Image
              accessible={false}
              resizeMode="contain"
              source={imageRegistry[choice.imageConceptId]}
              style={styles.imageChoiceArt}
            />
            <Text style={styles.imageChoiceLabel}>{choice.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MatchExercise({
  exercise,
  feedback,
  onMatchAccepted,
  onMatchRejected,
  onMatchSelection,
  response,
  setResponse,
  setMatchMessage,
}) {
  const matchedPairCount = response.matchedPairIds.length;
  const matchProgressLabel = `${matchedPairCount} / ${exercise.pairs.length} pairs matched`;

  function choose(side, item) {
    const result = selectMatchItem(response, { ...item, side });
    setResponse(result.response);
    if (result.status === 'mismatch') {
      setMatchMessage('Those do not match yet. Try another pair.');
      onMatchRejected();
    } else {
      setMatchMessage(result.status === 'matched' ? 'Pair matched!' : 'Now choose its partner.');
      if (result.status === 'selected') {
        playLessonHaptic({ event: 'match-selected' });
        onMatchSelection();
      }
      if (result.status === 'matched') onMatchAccepted(result.matchedPairId);
    }
  }

  function column(items, side) {
    return (
      <View style={styles.matchColumn}>
        {items.map((item) => {
          const matched = response.matchedPairIds.includes(item.pairId);
          const selected = response.selectedMatch?.id === item.id;
          const rejected = response.rejectedMatchIds?.includes(item.id);
          const matchStateLabel = matched ? 'matched' : rejected ? 'incorrect match' : selected ? 'selected' : 'not selected';
          return (
            <Pressable
              accessibilityLabel={`${side === 'left' ? 'Phrase' : 'Meaning'}: ${item.value}, ${matchStateLabel}`}
              accessibilityRole="button"
              accessibilityState={{ disabled: Boolean(feedback) || matched, selected, checked: matched }}
              disabled={Boolean(feedback) || matched}
              key={item.id}
              onPress={() => choose(side, item)}
              style={[styles.matchCard, selected && styles.selectedCard, matched && styles.correctCard, rejected && styles.wrongCard]}
            >
              <Text style={styles.matchText}>{item.value}</Text>
              {matched ? <Text style={styles.matchCheck}>✓</Text> : null}
              {rejected ? <Text style={styles.matchError}>Not a match</Text> : null}
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View>
      <View style={styles.matchHeader}>
        <Text style={styles.sectionLabel}>MATCH THE PAIRS</Text>
        <Text style={styles.sectionMeta}>{matchProgressLabel}</Text>
      </View>
      <View style={styles.matchGrid}>
        <View style={styles.matchColumnGroup}>
          <Text style={styles.matchColumnLabel}>PHRASE</Text>
          {column(exercise.leftItems, 'left')}
        </View>
        <View style={styles.matchColumnGroup}>
          <Text style={styles.matchColumnLabel}>MEANING</Text>
          {column(exercise.rightItems, 'right')}
        </View>
      </View>
    </View>
  );
}

function AudioControls({ conceptId, controller, hasAudio }) {
  if (!hasAudio(conceptId)) return null;
  return (
    <View style={styles.audioControls}>
      <Pressable
        accessibilityLabel="Play phrase"
        accessibilityRole="button"
        onPress={() => controller.dispatch({ event: 'manual-play', phraseId: conceptId })}
        style={styles.speakerButton}
      >
        <Text style={styles.speakerIcon}>🔊</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Play phrase slowly"
        accessibilityRole="button"
        onPress={() => controller.dispatch({ event: 'manual-slow-play', phraseId: conceptId })}
        style={styles.slowButton}
      >
        <Text style={styles.slowButtonText}>SLOW</Text>
      </Pressable>
    </View>
  );
}

function VocabularyCardExercise({ compact, exercise, imageRegistry, controller, hasAudio }) {
  const presentation = buildVocabularyCardPresentation(exercise);
  return (
    <View style={[styles.studyCard, compact && styles.studyCardCompact]} testID="vocabulary-study-card">
      <View accessible accessibilityLabel={presentation.accessibilityLabel} style={[styles.studyContent, compact && styles.studyContentCompact]}>
        <Text style={[styles.speakerName, styles.studyCaptionColor]}>{presentation.eyebrow}</Text>
        {imageRegistry[exercise.imageConceptId] ? (
          <Image accessible={false} resizeMode="contain" source={imageRegistry[exercise.imageConceptId]} style={[styles.studyImage, compact && styles.studyImageCompact]} />
        ) : null}
        <Text style={[styles.studyWord, compact && styles.studyWordCompact, { writingDirection: getAnswerTextDirection(presentation.localized) }]}>
          {presentation.localized}
        </Text>
        <Text style={[styles.studyMeaning, compact && styles.studyMeaningCompact]}>{presentation.meaningLabel}</Text>
        {presentation.pronunciationLabel ? <Text style={[styles.studyPronunciation, compact && styles.studyPronunciationCompact, styles.studyCaptionColor]}>{presentation.pronunciationLabel}</Text> : null}
      </View>
      <AudioControls conceptId={exercise.conceptId} controller={controller} hasAudio={hasAudio} />
    </View>
  );
}

function WordTrayExercise({ exercise, feedback, response, setResponse }) {
  const usedTokenIds = new Set(response.builtWords.map(({ id }) => id));
  const answerProgressLabel = response.builtWords.length === 1 ? '1 word placed' : `${response.builtWords.length} words placed`;
  const writingDirection = getAnswerTextDirection(exercise.answer);
  const wordLayout = { direction: 'ltr', flexDirection: writingDirection === 'rtl' ? 'row-reverse' : 'row' };
  return (
    <View style={styles.buildArea}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>YOUR ANSWER</Text>
        <Text style={styles.sectionMeta}>{answerProgressLabel}</Text>
      </View>
      <View style={[styles.answerTray, wordLayout]}>
        {response.builtWords.length ? response.builtWords.map((word, position) => (
          <Pressable
            accessibilityHint="Removes this word from your answer"
            accessibilityLabel={`Remove word: ${word.value}, position ${position + 1} of ${response.builtWords.length}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: Boolean(feedback) }}
            disabled={Boolean(feedback)}
            key={`built-${word.id}`}
            onPress={() => setResponse(toggleWordBankItem(response, word))}
            style={styles.selectedWord}
          >
            <Text style={[styles.selectedWordText, { writingDirection }]}>{word.value}</Text>
          </Pressable>
        )) : <Text style={styles.answerPlaceholder}>Tap words below to build your answer</Text>}
      </View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>WORD BANK</Text>
        <Text style={styles.sectionMeta}>Tap a word to add it</Text>
      </View>
      <View style={[styles.wordBank, wordLayout]}>
        {exercise.wordBank.map((token, index) => {
          const { id, value } = token;
          const used = usedTokenIds.has(id);
          const duplicateCount = exercise.wordBank.filter((candidate) => candidate.value === value).length;
          const duplicateLabel = duplicateCount > 1 ? `, option ${index + 1}` : '';
          const bankWordLabel = `Add word: ${value}${duplicateLabel}`;
          return (
            <Pressable
              accessibilityHint={used ? 'Already placed in your answer' : 'Adds this word to your answer'}
              accessibilityLabel={used ? `${bankWordLabel}, already used` : bankWordLabel}
              accessibilityRole="button"
              accessibilityState={{ disabled: Boolean(feedback) || used, selected: used }}
              disabled={Boolean(feedback) || used}
              key={id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setResponse(toggleWordBankItem(response, token));
              }}
              style={[styles.wordChip, used && styles.wordChipUsed]}
            >
              <Text style={[styles.wordChipText, { writingDirection }, used && styles.wordChipTextUsed]}>{value}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function PatoisLessonModal({ courseId = 'jamaican-patois', heartsPresentation = { accessibilityLabel: '5 of 5 hearts remaining', countLabel: '5', segments: [true, true, true, true, true] }, introducedConceptIds = [], mistakeProtection = 'standard', onAdvance, onAwardCorrectAnswerXp, onClose, onCloseOutOfHearts, onComplete, onExposure, onMistake, onRefillHearts, onWrongAnswer, previewCourseId = null, showOutOfHearts = false, soundEffectsEnabled = true, timeUntilNextHeartMs = 0, topic, visible }) {
  const { height } = useWindowDimensions();
  const compactStudyCard = height <= 600;
  const requestedCourse = getCourseById(courseId);
  const runtimeCourseId = canAccessRuntimeCourse(requestedCourse, previewCourseId)
    ? requestedCourse.id
    : null;
  const phraseRegistry = getCourseProductionAudioRegistry(runtimeCourseId);
  const audio = useControlledLessonAudio({ phraseRegistry, soundEffectsEnabled });
  const reducedMotion = useReducedMotion();
  const imageRegistry = useMemo(() => getCourseImageRegistry(runtimeCourseId), [runtimeCourseId]);
  const curriculum = getRuntimeCurriculum(runtimeCourseId);
  const courseTopics = useMemo(() => (
    curriculum.topics
      .filter((candidate) => candidate.courseId === runtimeCourseId)
      .sort((left, right) => left.order - right.order)
  ), [curriculum, runtimeCourseId]);
  const vocabulary = useMemo(() => (
    curriculum.courseVocabulary.filter((row) => row.courseId === runtimeCourseId)
  ), [curriculum, runtimeCourseId]);
  const hasCourseAudio = useMemo(
    () => (conceptId) => hasApprovedCourseAudio(runtimeCourseId, conceptId),
    [runtimeCourseId]
  );
  const initialIntroducedConceptIds = useRef(introducedConceptIds).current;
  const exercises = useMemo(() => {
    if (!topic || !runtimeCourseId) return [];
    if (Array.isArray(topic?.exerciseOverrides)) return topic.exerciseOverrides;
    return buildCourseTopicExercises(runtimeCourseId, topic.id, {
      concepts: curriculum.concepts,
      lessonSteps: curriculum.lessonSteps,
      vocabulary,
      hasAudio: hasCourseAudio,
      hasImage: conceptId => Boolean(imageRegistry[conceptId]),
      introducedConceptIds: initialIntroducedConceptIds,
    });
  }, [curriculum, hasCourseAudio, imageRegistry, initialIntroducedConceptIds, runtimeCourseId, topic, vocabulary]);
  const [mistakeIds, setMistakeIds] = useState([]);
  const [reviewStarted, setReviewStarted] = useState(false);
  const reviewExercises = useMemo(() => buildMistakeReview(exercises, mistakeIds), [exercises, mistakeIds]);
  const lessonExercises = useMemo(() => reviewStarted ? [...exercises, ...reviewExercises] : exercises, [exercises, reviewExercises, reviewStarted]);
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState(() => createExerciseResponse(exercises[0]));
  const [feedback, setFeedback] = useState(null);
  const [finished, setFinished] = useState(false);
  const [exitRequested, setExitRequested] = useState(false);
  const [matchMessage, setMatchMessage] = useState('');
  const [xpAwardStatus, setXpAwardStatus] = useState(null);
  const [lessonSummary, setLessonSummary] = useState(createLessonSummary);
  const lessonScrollRef = useRef(null);
  const celebration = useRef(new Animated.Value(0)).current;
  const audioEventGate = useRef(createLessonAudioEventGate()).current;
  const audioSessionId = useRef(0);
  const openTopicId = useRef(null);
  const matchAttempt = useRef(0);
  const lessonAttemptId = useRef(null);
  const pendingXpReward = useRef(null);
  const pendingExposureEvents = useRef([]);
  const xpRequestGeneration = useRef(0);
  const exercise = lessonExercises[index];
  const isMistakePractice = index >= exercises.length && reviewStarted;
  const spendsHearts = mistakeProtection !== 'beginner-grace';
  const promptGuide = getPromptGuideName(topic?.guide, index, runtimeCourseId);
  const nextTopic = useMemo(() => {
    if (topic?.isAdaptiveReview && topic?.nextTopicId) {
      return courseTopics.find((candidate) => candidate.id === topic.nextTopicId) || null;
    }
    return courseTopics.find((candidate) => candidate.order === (topic?.order ?? 0) + 1) || null;
  }, [courseTopics, topic?.isAdaptiveReview, topic?.nextTopicId, topic?.order]);

  useEffect(() => {
    if (visible && !finished) lessonScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [index, visible, finished]);

  useEffect(() => {
    if (!visible) {
      openTopicId.current = null;
      xpRequestGeneration.current += 1;
      pendingXpReward.current = null;
      audioEventGate.clear();
      audio.dispatch({ event: 'lesson-exit' });
      return;
    }
    if (openTopicId.current === topic?.id) return;
    openTopicId.current = topic?.id || null;
    lessonAttemptId.current = topic?.isAdaptiveReview
      ? `adaptive-review-${runtimeCourseId}`
      : Crypto.randomUUID();
    audioSessionId.current += 1;
    xpRequestGeneration.current += 1;
    matchAttempt.current = 0;
    audioEventGate.clear();
    audio.dispatch({ event: 'lesson-restart' });
    const firstExercise = exercises[0];
    setIndex(0);
    setResponse(createExerciseResponse(firstExercise));
    setFeedback(null);
    setFinished(false);
    setExitRequested(false);
    setMistakeIds([]);
    setReviewStarted(false);
    setLessonSummary(createLessonSummary());
    setMatchMessage('');
    setXpAwardStatus(null);
    pendingExposureEvents.current = [];
    celebration.setValue(0);
  }, [audio, audioEventGate, celebration, exercises, topic?.id, visible]);

  useEffect(() => {
    if (!visible || !exercise) return;
    audio.dispatch({ event: 'step-change' });
    if (exercise.type === LESSON_EXERCISE_TYPES.LISTEN_CHOICE) {
      const autoplayKey = `${audioSessionId.current}:${exercise.id}`;
      if (audioEventGate.claim('autoplay', autoplayKey)) {
        audio.dispatch({ event: 'listening-step-enter', phraseId: exercise.conceptId });
      }
    }
  }, [audio, audioEventGate, exercise, visible]);

  useEffect(() => {
    if (visible && matchMessage) AccessibilityInfo.announceForAccessibility(matchMessage);
  }, [matchMessage, visible]);

  function closeLesson() {
    setExitRequested(false);
    xpRequestGeneration.current += 1;
    audio.dispatch({ event: 'lesson-exit' });
    pendingExposureEvents.current.forEach((event) => onExposure?.(event));
    pendingExposureEvents.current = [];
    onClose();
  }

  function requestCloseLesson() {
    if (finished) {
      closeLesson();
      return;
    }
    audio.dispatch({ event: 'lesson-exit' });
    setExitRequested(true);
  }

  function saveCorrectAnswerXp(rewardFields) {
    if (!onAwardCorrectAnswerXp) {
      setXpAwardStatus('unavailable');
      return;
    }

    const requestGeneration = ++xpRequestGeneration.current;
    setXpAwardStatus('pending');
    saveXpWithDeadline(() => onAwardCorrectAnswerXp(rewardFields))
      .then((result) => {
        if (xpRequestGeneration.current !== requestGeneration) return;
        if (result?.currentAccount === false) {
          setXpAwardStatus('unavailable');
          AccessibilityInfo.announceForAccessibility(
            'Your account changed. This lesson answer did not add XP to the current account.'
          );
          return;
        }
        const nextStatus = result?.awarded ? 'awarded' : 'already-awarded';
        if (result && typeof result.awarded === 'boolean') {
          setLessonSummary((current) => recordSavedReward(current, rewardFields.rewardId, rewardFields.amount));
        }
        setXpAwardStatus(nextStatus);
        AccessibilityInfo.announceForAccessibility(
          result?.awarded ? '10 XP added.' : 'This answer’s XP was already saved.'
        );
      })
      .catch((error) => {
        if (xpRequestGeneration.current !== requestGeneration) return;
        const retryable = isRetryableXpAwardError(error);
        setXpAwardStatus(retryable ? 'error' : 'unavailable');
        AccessibilityInfo.announceForAccessibility(
          retryable
            ? 'XP has not been confirmed. Retry, or continue without confirmed XP.'
            : 'XP is unavailable for this answer. You can continue the lesson.'
        );
      });
  }

  useEffect(() => () => {
    xpRequestGeneration.current += 1;
    pendingXpReward.current = null;
  }, []);

  function retryXpAward() {
    if (!pendingXpReward.current || xpAwardStatus === 'pending') return;
    saveCorrectAnswerXp(pendingXpReward.current);
  }

  function recordCurrentMistake() {
    setMistakeIds(current => recordMistake(current, exercise.id));
    onMistake?.({
      exerciseId: exercise.id,
      occurredAt: Date.now(),
      topicId: topic.isAdaptiveReview
        ? topic.sourceTopicIdByExerciseId?.[exercise.id] || topic.id
        : topic.id,
    });
  }

  function checkAnswer() {
    if (!isResponseReady(exercise, response) || feedback) return;
    const answerKey = `${audioSessionId.current}:${exercise.id}`;
    if (!audioEventGate.claim('answer', answerKey)) return;
    const correct = evaluateExerciseResponse(exercise, response);
    if (!correct && spendsHearts) onWrongAnswer?.();
    if (!correct && !reviewStarted) recordCurrentMistake();
    setLessonSummary((current) => recordCheckedAnswer(current, correct));
    setFeedback(correct ? 'correct' : 'incorrect');
    AccessibilityInfo.announceForAccessibility(getFeedbackAnnouncement(correct, exercise));
    if (correct) {
      const exposureType = topic.isAdaptiveReview ? 'review' : isMistakePractice ? 'recall' : 'practised';
      const conceptIds = exercise.pairs?.map(({ conceptId }) => conceptId)
        || [exercise.conceptId].filter(Boolean);
      conceptIds.forEach((conceptId) => pendingExposureEvents.current.push({ conceptId, type: exposureType, at: Date.now() }));
      const rewardFields = {
        ...buildCorrectAnswerRewardRecord({
          attemptId: lessonAttemptId.current,
          conceptId: exercise.conceptId,
          courseId: runtimeCourseId,
          exerciseId: exercise.id,
          topicId: topic.id,
        }),
        rewardId: buildCorrectAnswerRewardId({
          attemptId: lessonAttemptId.current,
          exerciseId: exercise.id,
        }),
      };
      if (Object.hasOwn(lessonSummary.rewards, rewardFields.rewardId)) {
        pendingXpReward.current = null;
        setXpAwardStatus('already-awarded');
      } else {
        pendingXpReward.current = rewardFields;
        saveCorrectAnswerXp(rewardFields);
      }
    }
    audio.dispatch({ event: 'answer-accepted', correct, phraseId: exercise.conceptId });
    playLessonHaptic({ event: 'answer-checked', correct });
    if (correct && !reducedMotion) Animated.spring(celebration, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    else if (correct) celebration.setValue(1);
  }

  function continueLesson() {
    if (feedback === 'incorrect') {
      lessonScrollRef.current?.scrollTo({ y: 0, animated: false });
      audio.dispatch({ event: 'lesson-restart' });
      audioEventGate.release('answer', `${audioSessionId.current}:${exercise.id}`);
      setResponse(createExerciseResponse(exercise));
      setFeedback(null);
      setMatchMessage('');
      setXpAwardStatus(null);
      return;
    }
    if (isUnscoredExercise(exercise) && exercise.conceptId) {
      pendingExposureEvents.current.push({ conceptId: exercise.conceptId, type: 'introduced', at: Date.now() });
    }
    audio.dispatch({ event: 'step-change' });
    let nextSequence = lessonExercises;
    if (!reviewStarted && index === exercises.length - 1 && reviewExercises.length) {
      nextSequence = [...exercises, ...reviewExercises];
      setReviewStarted(true);
      audioSessionId.current += 1;
      audioEventGate.clear();
      AccessibilityInfo.announceForAccessibility('Mistake practice. Try the questions you missed once more from memory.');
    }
    if (index >= nextSequence.length - 1) {
      setFinished(true);
      pendingExposureEvents.current.forEach((event) => onExposure?.(event));
      pendingExposureEvents.current = [];
      onComplete(topic.id, { mistakeExerciseIds: mistakeIds });
      return;
    }
    const nextIndex = index + 1;
    xpRequestGeneration.current += 1;
    pendingXpReward.current = null;
    matchAttempt.current = 0;
    setIndex(nextIndex);
    setResponse(createExerciseResponse(nextSequence[nextIndex]));
    setFeedback(null);
    setMatchMessage('');
    setXpAwardStatus(null);
    celebration.setValue(0);
  }

  if (!topic) return null;
  const topicModeLabel = getTopicModeLabel(topic);
  const summary = presentLessonSummary(lessonSummary);
  const completionTitle = topic.type === 'challenge' ? 'Challenge complete!' : topic.type === 'review' ? 'Review complete!' : 'Topic complete!';
  const completeBody = topic.isAdaptiveReview
    ? nextTopic
      ? `You finished ${topic.title}. Next up: ${nextTopic.title}.`
      : `You finished ${topic.title}. Your practice queue is up to date.`
    : nextTopic
      ? `You finished ${topic.title}. Next up: ${nextTopic.title}.`
      : `You finished ${topic.title} and completed this chapter.`;
  const completionBackButtonStyle = nextTopic ? styles.secondaryButton : styles.primaryButton;
  const completionBackButtonTextStyle = nextTopic ? styles.secondaryButtonText : styles.primaryButtonText;
  const isChoice = [LESSON_EXERCISE_TYPES.TRANSLATE_CHOICE, LESSON_EXERCISE_TYPES.LISTEN_CHOICE].includes(exercise?.type);
  const isImageChoice = exercise?.type === LESSON_EXERCISE_TYPES.IMAGE_CHOICE;
  const isStudyCard = isUnscoredExercise(exercise);
  const isMatch = exercise?.type === LESSON_EXERCISE_TYPES.MATCH_PAIRS;
  const isBuild = [LESSON_EXERCISE_TYPES.SENTENCE_BUILD, LESSON_EXERCISE_TYPES.WORD_TRAY].includes(exercise?.type);
  const ready = isStudyCard || isResponseReady(exercise, response);
  const xpAwardPending = feedback === 'correct' && xpAwardStatus === 'pending';
  const xpAwardFailed = feedback === 'correct' && xpAwardStatus === 'error';
  const footerReady = ready && !xpAwardPending;
  const exerciseVisualConceptId = getExerciseVisualConceptId(exercise);
  const exerciseAnswerLabel = getExerciseAnswerLabel(exercise);
  const feedbackModel = buildLessonFeedbackModel({
    answerLabel: exerciseAnswerLabel,
    feedback,
    xpAwardStatus,
  });
  const completionFeedbackModel = buildLessonFeedbackModel({
    finished,
    hasMorePlannedLessons: curriculum.chapters.some(chapter => chapter.courseId === runtimeCourseId && chapter.plannedTopicCount > chapter.topicCount),
    nextTopicTitle: nextTopic?.title || '',
    topicTitle: topic.title,
  });
  const currentStepLabel = isMistakePractice
    ? `RECALL ${index - exercises.length + 1} OF ${reviewExercises.length}`
    : `STEP ${Math.min(index + 1, exercises.length)} OF ${exercises.length}`;
  const currentExerciseLabel = exercise?.title || 'Lesson step';
  const footerActionLabel = isStudyCard ? 'Continue learning' : xpAwardFailed
    ? 'Retry saving XP'
    : feedback === 'incorrect'
    ? 'Try again'
    : feedback
      ? 'Continue lesson'
      : 'Check answer';

  if (exitRequested) {
    return (
      <Modal animationType="none" onRequestClose={() => setExitRequested(false)} visible={visible}>
        <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
          <ScrollView contentContainerStyle={styles.exitContent}>
            <View accessibilityViewIsModal style={styles.exitCard}>
              <Text style={styles.exitEyebrow}>YOUR LESSON</Text>
              <Text accessibilityRole="header" style={styles.exitTitle}>Leave this lesson?</Text>
              <Text style={styles.exitBody}>This unfinished lesson will restart from the first question. XP already saved stays in your account.</Text>
              {xpAwardStatus === 'pending' ? (
                <Text accessibilityLiveRegion="polite" style={styles.exitNotice}>An XP save is still running. Keep learning to wait for confirmation.</Text>
              ) : null}
              {xpAwardStatus === 'error' ? (
                <Text accessibilityLiveRegion="polite" style={styles.exitNotice}>Your latest XP is not confirmed. Keep learning to retry saving it.</Text>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Keep learning" onPress={() => setExitRequested(false)} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>KEEP LEARNING</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Leave lesson" onPress={closeLesson} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>LEAVE LESSON</Text>
              </Pressable>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal animationType={reducedMotion ? 'none' : 'slide'} onRequestClose={requestCloseLesson} visible={visible}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityHint="Asks before leaving an unfinished lesson"
            accessibilityLabel="Close lesson"
            accessibilityRole="button"
            hitSlop={12}
            onPress={requestCloseLesson}
          >
            <Text style={styles.closeText}>×</Text>
          </Pressable>
          <View style={styles.statusRail}>
            <View
              accessible
              accessibilityLabel="Lesson progress"
              accessibilityRole="progressbar"
              accessibilityValue={{
                max: Math.max(lessonExercises.length, 1),
                min: 0,
                now: finished ? lessonExercises.length : index + 1,
                text: `${finished ? lessonExercises.length : index + 1} of ${lessonExercises.length}`,
              }}
              style={styles.progressTrack}
            >
              <View style={[styles.progressFill, { width: `${finished ? 100 : ((index + 1) / Math.max(lessonExercises.length, 1)) * 100}%` }]} />
            </View>
            <Text style={styles.count}>{finished ? lessonExercises.length : index + 1}/{lessonExercises.length}</Text>
            <View accessible accessibilityLabel={heartsPresentation.accessibilityLabel} style={styles.lessonHeartPill}>
              <Ionicons accessible={false} color={RED} name="heart" size={16} />
              <View accessible={false} style={styles.lessonHealthSegments}>
                {heartsPresentation.segments.map((filled, segmentIndex) => (
                  <View
                    key={`lesson-health-${segmentIndex}`}
                    style={[styles.lessonHealthSegment, filled && styles.lessonHealthSegmentFilled]}
                  />
                ))}
              </View>
              <Text style={styles.lessonHeartCount}>{heartsPresentation.countLabel}</Text>
            </View>
          </View>
        </View>

        {finished ? (
          <ScrollView contentContainerStyle={styles.completeScrollContent} showsVerticalScrollIndicator={false} style={styles.completeScroll}>
            <View style={styles.completeScreen}>
              <Text style={styles.confetti}>✦  ✧  ✦</Text>
              <BreathingGuidePortrait guideName={topic.guide || 'Kai'} reducedMotion={reducedMotion} style={styles.completeGuide} tone="celebrate" testID="lesson-complete-guide" />
              {imageRegistry[exercises[0]?.conceptId] ? <Image accessible={false} resizeMode="contain" source={imageRegistry[exercises[0]?.conceptId]} style={styles.completeImage} /> : null}
              <Text style={styles.completeTitle}>{completionTitle}</Text>
              <View style={styles.completeXpPill}><Text style={styles.completeXpPillText}>{completionFeedbackModel.xpLabel}</Text></View>
              <View style={styles.resultGrid}>
                <View accessible accessibilityLabel={`${summary.savedXp} XP saved this lesson`} style={styles.resultCard}>
                  <Text style={styles.resultValue}>{summary.savedXp}</Text>
                  <Text style={styles.resultLabel}>XP SAVED</Text>
                </View>
                <View accessible accessibilityLabel={`${summary.accuracy ?? 0} percent accuracy across ${summary.checkedAnswers} checked answers`} style={styles.resultCard}>
                  <Text style={styles.resultValue}>{summary.accuracy === null ? '-' : `${summary.accuracy}%`}</Text>
                  <Text style={styles.resultLabel}>ACCURACY</Text>
                </View>
              </View>
              <Text style={styles.completeBody}>
                {summary.mistakes > 0
                  ? `${summary.mistakes} ${summary.mistakes === 1 ? 'mistake' : 'mistakes'} reviewed. Every retry is practice.`
                  : 'Every checked answer was correct. Keep going!'}
              </Text>
              <Text style={styles.completeBody}>{completionFeedbackModel.message || completeBody}</Text>
              {nextTopic ? <View style={styles.completeNextPill}><Text style={styles.completeNextPillText}>Next up: {nextTopic.title}</Text></View> : null}
              <View style={styles.completeActions}>
                {nextTopic ? (
                  <Pressable
                    accessibilityLabel={`Start next topic: ${nextTopic.title}`}
                    accessibilityRole="button"
                    onPress={() => onAdvance?.(nextTopic)}
                    style={styles.primaryButton}
                  >
                    <Text style={styles.primaryButtonText}>START NEXT TOPIC</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityLabel="Back to chapter"
                  accessibilityRole="button"
                  onPress={closeLesson}
                  style={completionBackButtonStyle}
                >
                  <Text style={completionBackButtonTextStyle}>BACK TO CHAPTER</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        ) : (
          <>
          <ScrollView
            ref={lessonScrollRef}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              if (feedback) lessonScrollRef.current?.scrollToEnd({ animated: !reducedMotion });
            }}
          >
                {!isStudyCard && <View style={styles.topicModePill}><Text style={styles.topicModePillText}>{topicModeLabel}</Text></View>}
                <Text style={styles.topicTitle}>{topic.title}</Text>
                {isMistakePractice ? (
                  <View testID="mistake-practice-banner" accessibilityLiveRegion="polite" style={styles.recallBanner}>
                    <Text style={styles.recallTitle}>Mistake practice</Text>
                    <Text style={styles.recallBody}>Try it once more from memory. XP already saved will not be awarded twice.</Text>
                  </View>
                ) : null}
                {!isStudyCard && <View style={styles.lessonSummaryRow}>
                  <View style={styles.lessonSummaryPill}>
                    <Text style={styles.lessonSummaryLabel}>{currentStepLabel}</Text>
                  </View>
                  <View style={styles.lessonSummaryPill}>
                    <Text style={styles.lessonSummaryValue}>{currentExerciseLabel}</Text>
                  </View>
                </View>}
              {isStudyCard ? (
                <VocabularyCardExercise compact={compactStudyCard} exercise={exercise} imageRegistry={imageRegistry} controller={audio} hasAudio={hasCourseAudio} />
              ) : <>
              {!isMatch && !isImageChoice && !isMistakePractice && imageRegistry[exerciseVisualConceptId] ? <View style={styles.scene}>
                <View style={styles.sceneHalo} />
                <Text style={styles.sceneMode}>LOOK • LISTEN • SPEAK</Text>
                <BreathingVocabularyImage conceptId={exerciseVisualConceptId} imageRegistry={imageRegistry} reducedMotion={reducedMotion} />
              </View> : null}
              <View style={[styles.promptConversation, isMistakePractice && styles.promptConversationRecall]}>
                <BreathingGuidePortrait guideName={promptGuide} reducedMotion={reducedMotion} style={[styles.promptGuide, isMistakePractice && styles.promptGuideRecall]} tone="prompt" testID="lesson-prompt-guide" />
                <View style={styles.promptCard}>
                <Text style={styles.speakerName}>{promptGuide.toUpperCase()}</Text>
                <Text style={styles.prompt}>{exercise?.prompt}</Text>
                {!isMistakePractice ? <PhraseWordHint exercise={exercise} courseId={runtimeCourseId} key={exercise?.id} /> : null}
                <AudioControls conceptId={exercise?.conceptId} controller={audio} hasAudio={hasCourseAudio} />
                </View>
              </View>
              <Text style={styles.promptHelper}>{getExerciseHelperText(exercise)}</Text>
              </>}
              {isChoice ? <ChoiceExercise exercise={exercise} feedback={feedback} response={response} setResponse={setResponse} /> : null}
              {isImageChoice ? <ImageChoiceExercise exercise={exercise} feedback={feedback} imageRegistry={imageRegistry} response={response} setResponse={setResponse} /> : null}
              {isMatch ? (
                <MatchExercise
                  exercise={exercise}
                  feedback={feedback}
                  onMatchAccepted={(phraseId) => {
                    const matchKey = `${audioSessionId.current}:${exercise.id}:${phraseId}`;
                    if (audioEventGate.claim('match', matchKey)) {
                      audio.dispatch({ event: 'match-accepted', phraseId });
                      playLessonHaptic({ event: 'match-accepted' });
                    }
                  }}
                  onMatchRejected={() => {
                    const mismatchKey = `${audioSessionId.current}:${exercise.id}:${matchAttempt.current}`;
                    if (audioEventGate.claim('mismatch', mismatchKey)) {
                      if (spendsHearts) onWrongAnswer?.();
                      audio.dispatch({ event: 'answer-accepted', correct: false });
                      playLessonHaptic({ event: 'match-rejected' });
                      setLessonSummary(current => recordCheckedAnswer(current, false));
                      if (!reviewStarted) recordCurrentMistake();
                    }
                  }}
                  onMatchSelection={() => { matchAttempt.current += 1; }}
                  response={response}
                  setMatchMessage={setMatchMessage}
                  setResponse={setResponse}
                />
              ) : null}
              {isBuild ? <WordTrayExercise exercise={exercise} feedback={feedback} response={response} setResponse={setResponse} /> : null}
              {isMatch && matchMessage ? <Text accessibilityLiveRegion="polite" style={[styles.matchMessage, response.rejectedMatchIds?.length > 0 && styles.matchMessageWrong]}>{matchMessage}</Text> : null}
              {feedback ? (
                <Animated.View style={[
                  styles.feedbackCard,
                  feedback === 'correct' ? styles.feedbackCorrect : styles.feedbackWrong,
                  feedback === 'correct' && { transform: [{ scale: celebration.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] },
                ]}>
                  {feedback === 'correct' && <Text style={styles.feedbackConfetti}>✦  ✧  ✦</Text>}
                  {feedbackModel.guideTone !== 'none' && (
                    <BreathingGuidePortrait
                      guideName={promptGuide}
                      reducedMotion={reducedMotion}
                      style={styles.feedbackGuide}
                      tone={feedbackModel.guideTone}
                      testID="lesson-feedback-guide"
                    />
                  )}
                  <View style={styles.feedbackHeader}>
                    <Text style={styles.feedbackEyebrow}>{feedback === 'correct' ? 'NICE WORK' : 'KEEP GOING'}</Text>
                    <Text style={styles.feedbackTitle}>{feedbackModel.title}</Text>
                  </View>
                  {feedbackModel.xpLabel ? (
                    <View style={styles.feedbackXpPill}><Text style={styles.feedbackXpPillText}>{feedbackModel.xpLabel}</Text></View>
                  ) : null}
                  {feedbackModel.message ? (
                    <Text style={styles.feedbackStatus}>{feedbackModel.message}</Text>
                  ) : null}
                  <View style={styles.feedbackAnswerCard}>
                    <Text style={styles.feedbackAnswerLabel}>ANSWER</Text>
                    <Text style={styles.feedbackAnswer}>{feedbackModel.answerLabel}</Text>
                  </View>
                </Animated.View>
              ) : null}
            </ScrollView>
            <View style={styles.footer}>
              <Pressable
                accessibilityLabel={footerActionLabel}
                accessibilityRole="button"
                accessibilityState={{ disabled: !footerReady }}
                disabled={!footerReady}
                onPress={xpAwardFailed ? retryXpAward : (isStudyCard || feedback) ? continueLesson : checkAnswer}
                style={[styles.primaryButton, !footerReady && styles.primaryButtonDisabled]}
              >
                <Text style={styles.primaryButtonText}>{xpAwardFailed ? 'RETRY XP' : feedback === 'incorrect' ? 'TRY AGAIN' : (isStudyCard || feedback) ? 'CONTINUE' : 'CHECK'}</Text>
              </Pressable>
              {xpAwardFailed ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Continue without confirmed XP"
                  accessibilityHint="Moves on without counting this answer's XP in your lesson summary. A pending save may still complete later."
                  onPress={continueLesson}
                  style={styles.unconfirmedContinue}
                >
                  <Text style={styles.unconfirmedContinueText}>Continue without confirmed XP</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        )}
        <OutOfHeartsModal
          embedded
          onClose={onCloseOutOfHearts}
          onRefill={onRefillHearts}
          timeUntilNextHeartMs={timeUntilNextHeartMs}
          visible={showOutOfHearts}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  studyCard: { alignSelf: 'center', width: '100%', maxWidth: 440, backgroundColor: PALE, borderRadius: 24, padding: 20, marginVertical: 10 },
  studyCardCompact: { borderRadius: 20, padding: 12, marginVertical: 4 },
  studyContent: { alignItems: 'center', gap: 6 },
  studyContentCompact: { gap: 3 },
  studyImage: { width: '100%', height: 148 },
  studyImageCompact: { height: 90 },
  studyWord: { color: NAVY, fontFamily: fonts.bold, fontSize: 30, textAlign: 'center' },
  studyWordCompact: { fontSize: 24, lineHeight: 28 },
  studyMeaning: { color: NAVY, fontFamily: fonts.editorial, fontSize: 22, textAlign: 'center' },
  studyMeaningCompact: { fontSize: 18, lineHeight: 22 },
  studyCaptionColor: { color: '#32584C' },
  studyPronunciation: { fontFamily: fonts.medium, fontSize: 14, textAlign: 'center' },
  studyPronunciationCompact: { fontSize: 11, lineHeight: 14 },
  exitContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  exitCard: { alignSelf: 'center', width: '100%', maxWidth: 440, gap: 16 },
  exitEyebrow: { color: SKY, fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 1, textAlign: 'center' },
  exitTitle: { color: NAVY, fontFamily: fonts.display, fontSize: 34, lineHeight: 40, textAlign: 'center', textTransform: 'uppercase' },
  exitBody: { color: MUTED, fontFamily: fonts.editorial, fontSize: 17, lineHeight: 25, textAlign: 'center' },
  exitNotice: { color: NAVY, backgroundColor: PALE, borderRadius: 16, padding: 16, fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  unconfirmedContinue: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  unconfirmedContinueText: { color: MUTED, fontFamily: fonts.bold, fontSize: 13, textAlign: 'center' },
  resultGrid: { flexDirection: 'row', gap: 12, width: '100%', maxWidth: 360 },
  resultCard: { flex: 1, alignItems: 'center', padding: 16, borderRadius: 20, backgroundColor: PALE, borderWidth: 1, borderColor: BORDER },
  resultValue: { fontFamily: fonts.display, fontSize: 34, color: NAVY },
  resultLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: MUTED, marginTop: 4 },
  root: { backgroundColor: '#FFF9ED', flex: 1 },
  topBar: { alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: 900, flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingVertical: 12 },
  statusRail: { alignItems: 'center', backgroundColor: '#F4E9D4', borderColor: BORDER, borderRadius: 999, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 9, paddingLeft: 10, paddingRight: 6, paddingVertical: 5 },
  closeText: { color: NAVY, fontFamily: fonts.medium, fontSize: 35, lineHeight: 36 },
  progressTrack: { backgroundColor: '#DED6C8', borderRadius: 8, flex: 1, height: 9, overflow: 'hidden' },
  progressFill: { backgroundColor: SKY, borderRadius: 8, height: 10 },
  count: { color: MUTED, fontFamily: fonts.bold, fontSize: 12 },
  lessonHeartPill: { alignItems: 'center', backgroundColor: '#FFE2DF', borderColor: '#E9B7B2', borderRadius: 999, borderWidth: 1, flexDirection: 'row', gap: 5, paddingHorizontal: 8, paddingVertical: 6 },
  lessonHealthSegments: { flexDirection: 'row', gap: 2 },
  lessonHealthSegment: { backgroundColor: '#E8BDB9', borderRadius: 3, height: 6, width: 5 },
  lessonHealthSegmentFilled: { backgroundColor: RED },
  lessonHeartCount: { color: NAVY, fontFamily: fonts.extraBold, fontSize: 12 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 800, padding: 22, paddingBottom: 132 },
  eyebrow: { color: SKY, fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 0.7, textAlign: 'center' },
  topicModePill: { alignSelf: 'center', backgroundColor: '#F2B84B', borderColor: NAVY, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 5, transform: [{ rotate: '-2deg' }] },
  topicModePillText: { color: NAVY, fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1 },
  topicTitle: { color: NAVY, fontFamily: fonts.display, fontSize: 31, lineHeight: 37, marginTop: 8, textAlign: 'center', textTransform: 'uppercase' },
  recallBanner: { backgroundColor: PALE, borderColor: SKY, borderWidth: 1, borderRadius: 18, padding: 10, marginTop: 10 },
  recallTitle: { color: NAVY, fontFamily: fonts.extraBold, fontSize: 16, textAlign: 'center' },
  recallBody: { color: MUTED, fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 4 },
  lessonSummaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 8 },
  lessonSummaryPill: { backgroundColor: PALE, borderColor: BORDER, borderRadius: 999, borderWidth: 1, flexShrink: 1, paddingHorizontal: 12, paddingVertical: 8 },
  lessonSummaryLabel: { color: SKY, fontFamily: fonts.extraBold, fontSize: 10, letterSpacing: 0.7 },
  lessonSummaryValue: { color: NAVY, flexShrink: 1, fontFamily: fonts.bold, fontSize: 12 },
  promptConversation: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  promptConversationRecall: { marginTop: 4 },
  promptGuide: { width: 132, height: 184, flexShrink: 0, marginLeft: -10 },
  promptGuideRecall: { height: 96, marginLeft: -4, width: 82 },
  speakerName: { color: SKY, fontFamily: fonts.extraBold, fontSize: 11, letterSpacing: 1, marginBottom: 6 },
  promptCard: { flex: 1, backgroundColor: '#FFFFFF', borderColor: NAVY, borderRadius: 22, borderBottomLeftRadius: 5, borderWidth: 1.5, padding: 14 },
  prompt: { color: NAVY, fontFamily: fonts.semiBold, fontSize: 19, lineHeight: 27 },
  phraseHintWrap: { marginTop: 12 },
  phraseHintLabel: { color: MUTED, fontFamily: fonts.extraBold, fontSize: 9, letterSpacing: 0.8, marginBottom: 7 },
  phraseHintTokens: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  phraseHintTokensRtl: { flexDirection: 'row-reverse' },
  phraseHintToken: { borderBottomColor: '#8CA4B4', borderBottomWidth: 2, borderStyle: 'dotted', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, maxWidth: '100%' },
  phraseHintTokenSelected: { backgroundColor: PALE, borderBottomColor: SKY, borderRadius: 8, borderStyle: 'solid' },
  phraseHintTokenPressed: { opacity: 0.7 },
  phraseHintTokenText: { color: NAVY, fontFamily: fonts.bold, fontSize: 16 },
  phraseHintBubble: { backgroundColor: PALE, borderColor: SKY, borderRadius: 14, borderWidth: 1, marginTop: 9, paddingHorizontal: 12, paddingVertical: 10 },
  phraseHintSelectedWord: { color: '#32584C', fontFamily: fonts.extraBold, fontSize: 12 },
  phraseMeaningButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  phraseMeaningButtonText: { color: SKY, fontFamily: fonts.semiBold, fontSize: 13 },
  phraseHintTranslation: { color: NAVY, fontFamily: fonts.extraBold, fontSize: 17, lineHeight: 23, marginTop: 2 },
  promptHelper: { color: MUTED, fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, marginTop: 8, marginBottom: 14, textAlign: 'center' },
  reviewBanner: { backgroundColor: '#FFF7E8', borderColor: '#FFD38A', borderRadius: 16, borderWidth: 1, marginBottom: 8, marginTop: 8, paddingHorizontal: 12, paddingVertical: 8 },
  reviewBannerTitle: { color: NAVY, fontFamily: fonts.bold, fontSize: 11, textAlign: 'center' },
  reviewBannerBody: { color: '#6E5A22', fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, marginTop: 4, textAlign: 'center' },
  scene: { backgroundColor: '#F4E9D4', borderColor: BORDER, borderRadius: 24, borderWidth: 1, height: 142, flexShrink: 0, marginVertical: 10, overflow: 'hidden' },
  sceneHalo: { backgroundColor: '#F2B84B', borderRadius: 100, height: 180, opacity: 0.55, position: 'absolute', right: -28, top: -78, width: 180 },
  sceneMode: { color: SKY, fontFamily: fonts.extraBold, fontSize: 10, left: 16, letterSpacing: 0.8, position: 'absolute', top: 13, zIndex: 3 },
  vocabularyImage: { alignSelf: 'center', height: 105, marginTop: 5, width: '86%', zIndex: 2 },
  lessonGuide: { bottom: -4, height: 120, position: 'absolute', right: -8, width: 120, zIndex: 3 },
  choiceList: { gap: 10 },
  audioControls: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'center', marginBottom: 16 },
  speakerButton: { alignItems: 'center', backgroundColor: NAVY, borderRadius: 18, height: 54, justifyContent: 'center', width: 54 },
  speakerIcon: { fontSize: 23 },
  slowButton: { alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: SKY, borderRadius: 16, borderWidth: 2, justifyContent: 'center', minHeight: 44, paddingHorizontal: 17 },
  slowButtonText: { color: SKY, fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 0.5 },
  choiceCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: BORDER, borderRadius: 18, borderWidth: 1.5, justifyContent: 'center', minHeight: 62, padding: 14 },
  selectedCard: { backgroundColor: '#F2B84B', borderColor: NAVY },
  correctCard: { backgroundColor: '#E7F9EE', borderColor: GREEN },
  wrongCard: { backgroundColor: '#FFF0F0', borderColor: RED },
  pressedCard: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  choiceText: { color: NAVY, fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  imageChoiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  imageChoiceCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: BORDER, borderRadius: 20, borderWidth: 1.5, justifyContent: 'space-between', minHeight: 168, padding: 10, width: '48%' },
  imageChoiceArt: { height: 112, width: '100%' },
  imageChoiceLabel: { color: NAVY, fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, paddingTop: 5, textAlign: 'center' },
  matchHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 8, paddingTop: 4 },
  matchGrid: { flexDirection: 'row', gap: 10 },
  matchColumnGroup: { flex: 1, gap: 7 },
  matchColumnLabel: { color: MUTED, fontFamily: fonts.extraBold, fontSize: 10, letterSpacing: 0.8, textAlign: 'center' },
  matchColumn: { flex: 1, gap: 10 },
  matchCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: BORDER, borderRadius: 17, borderWidth: 1.5, justifyContent: 'center', minHeight: 67, padding: 10 },
  matchText: { color: NAVY, fontFamily: fonts.bold, fontSize: 14, textAlign: 'center' },
  matchCheck: { color: GREEN, fontFamily: fonts.extraBold, paddingTop: 3 },
  matchError: { color: RED, fontFamily: fonts.extraBold, fontSize: 12, paddingTop: 3 },
  matchMessageWrong: { backgroundColor: '#FFF0F0', borderColor: RED, color: RED },
  matchMessage: { alignSelf: 'center', backgroundColor: PALE, borderColor: BORDER, borderRadius: 999, borderWidth: 1, color: NAVY, fontFamily: fonts.semiBold, marginTop: 14, overflow: 'hidden', paddingHorizontal: 14, paddingVertical: 9, textAlign: 'center' },
  buildArea: { paddingTop: 4 },
  sectionHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 7, paddingTop: 14 },
  sectionLabel: { color: MUTED, fontFamily: fonts.extraBold, fontSize: 11, letterSpacing: 0.8 },
  sectionMeta: { color: '#9AAAB4', fontFamily: fonts.semiBold, fontSize: 11 },
  answerTray: { alignContent: 'flex-start', backgroundColor: '#F8F1E5', borderColor: BORDER, borderRadius: 18, borderStyle: 'dashed', borderWidth: 2, flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 92, padding: 12 },
  answerPlaceholder: { color: '#9AAAB4', fontFamily: fonts.medium, padding: 8 },
  selectedWord: { backgroundColor: NAVY, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10 },
  selectedWordText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 15 },
  wordBank: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  wordChip: { backgroundColor: '#FFFFFF', borderColor: BORDER, borderRadius: 12, borderWidth: 2, paddingHorizontal: 13, paddingVertical: 10 },
  wordChipUsed: { backgroundColor: '#F3F6F8', borderColor: '#EDF2F5' },
  wordChipText: { color: NAVY, fontFamily: fonts.bold, fontSize: 15 },
  wordChipTextUsed: { color: '#C1CBD1' },
  feedbackCard: { borderRadius: 22, borderWidth: 2, marginTop: 18, overflow: 'hidden', padding: 16 },
  feedbackCorrect: { backgroundColor: '#E7F9EE' },
  feedbackWrong: { backgroundColor: '#FFF0F0' },
  feedbackConfetti: { color: '#FFB936', fontSize: 18, letterSpacing: 6, marginBottom: 4, textAlign: 'center' },
  feedbackGuide: { alignSelf: 'center', height: 112, marginBottom: 4, width: 112 },
  feedbackHeader: { alignItems: 'center', gap: 4 },
  feedbackEyebrow: { color: SKY, fontFamily: fonts.extraBold, fontSize: 11, letterSpacing: 0.8, textAlign: 'center' },
  feedbackTitle: { color: NAVY, fontFamily: fonts.display, fontSize: 29, lineHeight: 34, textAlign: 'center', textTransform: 'uppercase' },
  feedbackXpPill: { alignSelf: 'center', backgroundColor: '#FFFFFF', borderColor: '#BFEED0', borderRadius: 999, borderWidth: 1, marginTop: 10, paddingHorizontal: 14, paddingVertical: 8 },
  feedbackXpPillText: { color: GREEN, fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 0.4 },
  feedbackStatus: { color: MUTED, fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 18, marginTop: 8, textAlign: 'center' },
  feedbackAnswerCard: { backgroundColor: '#FFFFFF', borderColor: '#DCEBF5', borderRadius: 18, borderWidth: 1, marginTop: 14, paddingHorizontal: 14, paddingVertical: 12 },
  feedbackAnswerLabel: { color: MUTED, fontFamily: fonts.extraBold, fontSize: 10, letterSpacing: 0.8, textAlign: 'center' },
  feedbackAnswer: { color: NAVY, fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, paddingTop: 6, textAlign: 'center' },
  footer: { backgroundColor: '#FFF9ED', borderTopColor: BORDER, borderTopWidth: 1, bottom: 0, left: 0, padding: 18, position: 'absolute', right: 0 },
  primaryButton: { alignItems: 'center', backgroundColor: NAVY, borderRadius: 20, justifyContent: 'center', minHeight: 58, paddingHorizontal: 24 },
  primaryButtonDisabled: { backgroundColor: '#D9E5EB' },
  primaryButtonText: { color: '#FFFFFF', fontFamily: fonts.extraBold, fontSize: 16 },
  secondaryButton: { alignItems: 'center', backgroundColor: '#FFF9ED', borderColor: NAVY, borderRadius: 20, borderWidth: 2, justifyContent: 'center', minHeight: 58, paddingHorizontal: 24 },
  secondaryButtonText: { color: NAVY, fontFamily: fonts.extraBold, fontSize: 16 },
  completeScroll: { flex: 1 },
  completeScrollContent: { flexGrow: 1, justifyContent: 'center' },
  completeScreen: { alignItems: 'center', paddingBottom: 32, paddingHorizontal: 28, paddingTop: 20 },
  confetti: { color: '#FFB936', fontSize: 36, letterSpacing: 8 },
  completeGuide: { height: 170, marginBottom: -10, width: 170 },
  completeImage: { height: 250, width: 250 },
  completeActions: { gap: 12, width: '100%' },
  completeTitle: { color: GREEN, fontFamily: fonts.display, fontSize: 40, paddingTop: 8, textTransform: 'uppercase' },
  completeXpPill: { backgroundColor: PALE, borderColor: BORDER, borderRadius: 999, borderWidth: 1, marginTop: 12, paddingHorizontal: 14, paddingVertical: 9 },
  completeXpPillText: { color: NAVY, fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 0.4 },
  completeNextPill: { backgroundColor: PALE, borderColor: BORDER, borderRadius: 999, borderWidth: 1, marginBottom: 18, paddingHorizontal: 14, paddingVertical: 9 },
  completeNextPillText: { color: NAVY, fontFamily: fonts.extraBold, fontSize: 12 },
  completeBody: { color: MUTED, fontFamily: fonts.editorial, fontSize: 17, lineHeight: 25, paddingBottom: 28, paddingTop: 8, textAlign: 'center' },
});
