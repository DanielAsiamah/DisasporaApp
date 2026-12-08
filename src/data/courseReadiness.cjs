'use strict';

const text = value => String(value || '').normalize('NFC').trim();

function deriveCourseReadiness(curriculum, courseId) {
  const normalizedCourseId = text(courseId);
  const topics = (curriculum?.topics || [])
    .filter(topic => topic?.courseId === normalizedCourseId);
  const topicIds = new Set(topics.map(topic => text(topic.id)).filter(Boolean));
  const lineIds = new Set(
    (curriculum?.courseVocabulary || [])
      .filter(row => row?.courseId === normalizedCourseId && text(row.localized))
      .map(row => text(row.conceptId))
      .filter(Boolean)
  );
  const answerableTopicIds = new Set(
    (curriculum?.lessonSteps || [])
      .filter(step => (
        step?.courseId === normalizedCourseId
        && topicIds.has(text(step.topicId))
        && step.exerciseType !== 'match-pairs'
        && text(step.prompt)
        && text(step.answer)
        && text(step.answer) !== '__matched__'
      ))
      .map(step => text(step.topicId))
  );
  const playable = lineIds.size > 0 && answerableTopicIds.size > 0;

  return Object.freeze({
    state: playable ? 'playable' : 'translation-needed',
    topicCount: topics.length,
    answerableTopicCount: answerableTopicIds.size,
    lineCount: lineIds.size,
    playable,
  });
}

module.exports = { deriveCourseReadiness };
