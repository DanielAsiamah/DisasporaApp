'use strict';

const { resolveFounderCourseId } = require('../data/courseAccessPolicy.cjs');
const { deriveCourseReadiness } = require('../data/courseReadiness.cjs');
const { getRuntimeCurriculum } = require('../data/runtimeCurriculum.cjs');

function buildCoursePickerOptions(courses, settings = {}) {
  return courses.map(course => {
    const publiclyAvailable = course.available === true || course.published === true;
    const readiness = deriveCourseReadiness(getRuntimeCurriculum(course.id), course.id, {
      hasAudio: conceptId => settings.hasAudio?.(course.id, conceptId) === true,
      hasImage: conceptId => settings.hasImage?.(course.id, conceptId) === true,
    });
    const founderCourseId = publiclyAvailable ? null : resolveFounderCourseId({
      ...settings,
      requestedCourseId: course.id,
      readiness,
    });
    const selectable = publiclyAvailable || founderCourseId !== null;
    return {
      id: course.id,
      label: course.label || course.displayName,
      flag: course.flag,
      selectable,
      founderCourseId,
      previewCourseId: founderCourseId,
      readiness,
      statusLabel: course.published === true ? 'Ready to learn'
        : readiness.playable
          ? `${readiness.answerableTopicCount} ${readiness.answerableTopicCount === 1 ? 'lesson' : 'lessons'} available`
          : 'Translation pack needed',
    };
  });
}

module.exports = { buildCoursePickerOptions };
