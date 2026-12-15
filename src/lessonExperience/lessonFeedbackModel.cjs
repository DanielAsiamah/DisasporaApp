'use strict';

function buildCorrectFeedback({ xpAwardStatus, answerLabel }) {
  if (xpAwardStatus === 'pending') {
    return {
      animationTone: 'saving',
      canContinue: false,
      guideTone: 'celebrate',
      message: 'Hold tight while your XP saves.',
      state: 'correct',
      title: 'Correct!',
      xpLabel: 'Saving +10 XP',
      answerLabel,
    };
  }
  if (xpAwardStatus === 'error') {
    return {
      animationTone: 'retry',
      canContinue: true,
      guideTone: 'celebrate',
      message: 'Your answer is right. XP is not confirmed yet; retry or keep practising without confirmed XP.',
      state: 'correct',
      title: 'Correct!',
      xpLabel: 'Retry XP',
      answerLabel,
    };
  }
  if (xpAwardStatus === 'already-awarded') {
    return {
      animationTone: 'steady',
      canContinue: true,
      guideTone: 'celebrate',
      message: 'You already saved XP for this answer.',
      state: 'correct',
      title: 'Correct!',
      xpLabel: 'XP saved',
      answerLabel,
    };
  }
  return {
    animationTone: 'celebrate',
    canContinue: true,
    guideTone: 'celebrate',
    message: 'Nice work. Keep the streak moving.',
    state: 'correct',
    title: 'Correct!',
    xpLabel: xpAwardStatus === 'unavailable' ? '' : '+10 XP',
    answerLabel,
  };
}

function buildLessonFeedbackModel({
  answerLabel = '',
  feedback = null,
  finished = false,
  hasMorePlannedLessons = false,
  nextTopicTitle = '',
  topicTitle = '',
  xpAwardStatus = null,
} = {}) {
  if (finished) {
    return {
      animationTone: 'chapter-pop',
      canContinue: true,
      guideTone: 'celebrate',
      message: nextTopicTitle
        ? `You finished ${topicTitle}. Next up: ${nextTopicTitle}.`
        : hasMorePlannedLessons
          ? `You finished ${topicTitle} and completed the available draft lessons. More lessons are being prepared.`
          : `You finished ${topicTitle} and completed this chapter.`,
      state: 'complete',
      title: 'Lesson complete!',
      xpLabel: 'Path updated',
      answerLabel: '',
    };
  }
  if (feedback === 'correct') return buildCorrectFeedback({ xpAwardStatus, answerLabel });
  if (feedback === 'incorrect') {
    return {
      animationTone: 'shake',
      canContinue: true,
      guideTone: 'recover',
      message: 'That one is still new. Study the answer and try once more.',
      state: 'incorrect',
      title: 'Almost',
      xpLabel: '',
      answerLabel,
    };
  }
  return {
    animationTone: 'idle',
    canContinue: false,
    guideTone: 'none',
    message: '',
    state: 'idle',
    title: '',
    xpLabel: '',
    answerLabel,
  };
}

module.exports = {
  buildLessonFeedbackModel,
};
