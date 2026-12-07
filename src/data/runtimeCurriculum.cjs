'use strict';

const { GENERATED_CURRICULUM } = require('./generatedCurriculum.cjs');
const { GENERATED_MASTER_PREVIEW } = require('./generatedMasterPreview.cjs');
const { GENERATED_AAVE_PREVIEW } = require('./generatedAavePreview.cjs');

// Course access is still checked by the runtime preview/publication policy.
function getRuntimeCurriculum(courseId) {
  if (courseId === 'aave') return GENERATED_AAVE_PREVIEW;
  return GENERATED_MASTER_PREVIEW.courses.some(course => course.id === courseId)
    ? GENERATED_MASTER_PREVIEW
    : GENERATED_CURRICULUM;
}

module.exports = { getRuntimeCurriculum };
