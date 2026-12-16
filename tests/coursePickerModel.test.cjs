const assert = require('node:assert/strict');
const test = require('node:test');
const { COURSE_CATALOG } = require('../src/data/courseCatalog.cjs');
const { buildCoursePickerOptions } = require('../src/lessonExperience/coursePickerModel.cjs');

test('the development founder picker offers every source-backed course without a preview opt-in', () => {
  const options = buildCoursePickerOptions(COURSE_CATALOG, { isDevelopment: true });
  assert.deepEqual(options.filter(option => option.selectable).map(option => option.id), [
    'jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo', 'aave',
  ]);
  assert.deepEqual(options.filter(option => !option.selectable).map(option => option.id), [
    'nobiin', 'belizean-kriol',
  ]);
  assert.equal(options.find(option => option.id === 'swahili').founderCourseId, 'swahili');
  assert.equal(options.find(option => option.id === 'swahili').statusLabel, '9 lessons available');
  assert.equal(options.find(option => option.id === 'nobiin').statusLabel, 'Translation pack needed');
  assert.equal(options.find(option => option.id === 'igbo').statusLabel, '4 lessons available');
  assert.equal(options.find(option => option.id === 'aave').statusLabel, '4 lessons available');
  assert.equal(options.find(option => option.id === 'jamaican-patois').previewCourseId, null);
});

test('release builds cannot select unfinished courses while ordinary development can', () => {
  for (const settings of [{}, { isDevelopment: false }, { isDevelopment: false, previewOptIn: true }]) {
    const options = buildCoursePickerOptions(COURSE_CATALOG, settings);
    assert.deepEqual(options.filter(option => option.selectable).map(option => option.id), ['jamaican-patois']);
    assert.ok(options.every(option => option.previewCourseId === null));
  }
});

test('verified published courses are selectable without a developer preview capability', () => {
  const options = buildCoursePickerOptions([
    { id: 'swahili', label: 'Swahili', published: true, available: true },
  ]);
  assert.equal(options[0].selectable, true);
  assert.equal(options[0].statusLabel, 'Ready to learn');
  assert.equal(options[0].previewCourseId, null);
  assert.equal(options[0].founderCourseId, null);
});

test('the founder picker forwards course-scoped runtime media availability to readiness', () => {
  const imageChecks = [];
  const audioChecks = [];
  buildCoursePickerOptions(COURSE_CATALOG, {
    isDevelopment: true,
    hasImage: (courseId, conceptId) => {
      imageChecks.push([courseId, conceptId]);
      return true;
    },
    hasAudio: (courseId, conceptId) => {
      audioChecks.push([courseId, conceptId]);
      return true;
    },
  });

  assert.ok(imageChecks.some(([courseId]) => courseId === 'jamaican-patois'));
  assert.ok(audioChecks.some(([courseId]) => courseId === 'jamaican-patois'));
  assert.ok(imageChecks.every(([, conceptId]) => typeof conceptId === 'string' && conceptId));
  assert.ok(audioChecks.every(([, conceptId]) => typeof conceptId === 'string' && conceptId));
});
