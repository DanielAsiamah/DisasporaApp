'use strict';

const { auditCourseLessonQuality } = require('../lessonEngine/lessonQualityAudit.cjs');

const text = value => String(value || '').normalize('NFC').trim();

function deriveCourseReadiness(curriculum, courseId, {
  hasAudio = () => false,
  hasImage = () => false,
} = {}) {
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
  const sourceCoverageReady = (
    lineIds.size > 0
    && topics.length > 0
    && answerableTopicIds.size === topics.length
  );
  const lessonQuality = sourceCoverageReady
    ? auditCourseLessonQuality({
        courseId: normalizedCourseId,
        curriculum,
        hasAudio,
        hasImage,
      })
    : { failures: [] };
  const lessonQualityFailureCount = lessonQuality.failures.length;
  const lessonQualityReady = sourceCoverageReady && lessonQualityFailureCount === 0;
  const playable = lessonQualityReady;
  const state = playable
    ? 'playable'
    : lineIds.size === 0
      ? 'translation-needed'
      : !sourceCoverageReady
        ? 'lesson-content-needed'
        : 'lesson-quality-needed';

  return Object.freeze({
    state,
    topicCount: topics.length,
    answerableTopicCount: answerableTopicIds.size,
    lineCount: lineIds.size,
    sourceCoverageReady,
    lessonQualityFailureCount,
    lessonQualityReady,
    playable,
  });
}

module.exports = { deriveCourseReadiness };
