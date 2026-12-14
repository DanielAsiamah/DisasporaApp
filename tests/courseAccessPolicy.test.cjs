const assert = require('node:assert/strict');
const test = require('node:test');

const {
  canAccessRuntimeCourse,
  deriveCourseReleaseState,
  resolveFounderCourseId,
  resolveDeveloperPreviewCourseId,
} = require('../src/data/courseAccessPolicy.cjs');

test('workbook state alone never makes a course publicly published', () => {
  assert.deepEqual(
    deriveCourseReleaseState({ id: 'swahili', availability: 'preview' }),
    { available: false, published: false }
  );
  assert.deepEqual(
    deriveCourseReleaseState({ id: 'swahili', availability: 'published' }),
    { available: false, published: false }
  );
  assert.deepEqual(
    deriveCourseReleaseState(
      { id: 'swahili', availability: 'published' },
      { hasVerifiedRelease: true }
    ),
    { available: true, published: true }
  );
});

test('only the existing Jamaican Patois preview is grandfathered as accessible', () => {
  assert.deepEqual(
    deriveCourseReleaseState({ id: 'jamaican-patois', availability: 'preview' }),
    { available: true, published: false }
  );
  assert.deepEqual(
    deriveCourseReleaseState({ id: 'wolof', availability: 'preview' }),
    { available: false, published: false }
  );
});

test('developer preview requires development mode, explicit opt-in and an allowlisted course', () => {
  const request = { requestedCourseId: 'swahili', isDevelopment: true, previewOptIn: true };
  assert.equal(resolveDeveloperPreviewCourseId(request), 'swahili');
  assert.equal(resolveDeveloperPreviewCourseId({ ...request, isDevelopment: false }), null);
  assert.equal(resolveDeveloperPreviewCourseId({ ...request, previewOptIn: false }), null);
  for (const requestedCourseId of ['swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo', 'aave']) {
    assert.equal(resolveDeveloperPreviewCourseId({ ...request, requestedCourseId }), requestedCourseId);
    assert.equal(resolveDeveloperPreviewCourseId({ ...request, requestedCourseId, isDevelopment: false }), null);
    assert.equal(resolveDeveloperPreviewCourseId({ ...request, requestedCourseId, previewOptIn: false }), null);
  }
  for (const requestedCourseId of ['nobiin', 'belizean-kriol', 'unknown']) {
    assert.equal(resolveDeveloperPreviewCourseId({ ...request, requestedCourseId }), null);
    assert.equal(canAccessRuntimeCourse({ id: requestedCourseId }, requestedCourseId), false);
  }
});

test('founder access requires development mode and real answerable lessons, not a preview flag', () => {
  const playable = { playable: true };
  assert.equal(resolveFounderCourseId({ requestedCourseId: 'swahili', isDevelopment: true, readiness: playable }), 'swahili');
  assert.equal(resolveFounderCourseId({ requestedCourseId: 'swahili', isDevelopment: false, readiness: playable }), null);
  assert.equal(resolveFounderCourseId({ requestedCourseId: 'swahili', isDevelopment: true, readiness: { playable: false } }), null);
  assert.equal(resolveFounderCourseId({ requestedCourseId: '', isDevelopment: true, readiness: playable }), null);
});

test('Igbo preview opens its master-workbook lessons while ordinary access stays unavailable', () => {
  const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
  const { buildCourseTopicExercises } = require('../src/lessonEngine/patoisLessonSteps.cjs');
  const curriculum = getRuntimeCurriculum('igbo');
  const course = curriculum.courses.find(course => course.id === 'igbo');
  assert.equal(canAccessRuntimeCourse(course), false);
  assert.equal(canAccessRuntimeCourse(course, 'swahili'), false);
  assert.equal(canAccessRuntimeCourse(course, 'igbo'), true);
  const topics = curriculum.topics.filter(topic => topic.courseId === 'igbo');
  assert.equal(topics.length, 4);
  for (const topic of topics) {
    const exercises = buildCourseTopicExercises('igbo', topic.id, { hasAudio: () => false });
    assert.ok(exercises.length >= 4, topic.id);
    assert.ok(exercises.every(exercise => (
      exercise.prompt
      && (exercise.type === 'vocabulary-card' ? exercise.localized && exercise.meaning : exercise.answer)
    )), topic.id);
  }
});

test('runtime access fails closed for unreleased courses without the exact preview capability', () => {
  const swahili = { id: 'swahili', available: false, published: false };
  assert.equal(canAccessRuntimeCourse(swahili), false);
  assert.equal(canAccessRuntimeCourse(swahili, 'wolof'), false);
  assert.equal(canAccessRuntimeCourse(swahili, 'swahili'), true);
  assert.equal(
    canAccessRuntimeCourse({ id: 'jamaican-patois', available: true, published: false }),
    true
  );
});
