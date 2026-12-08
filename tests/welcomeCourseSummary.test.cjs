const test = require('node:test');
const assert = require('node:assert/strict');
const { COURSE_CATALOG } = require('../src/data/courseCatalog.cjs');

function build(courses) {
  return require('../src/data/welcomeCourseSummary.cjs').buildWelcomeCourseSummary(courses);
}

test('actual public catalog names Patois without a preview marketing label', () => {
  const result = build(COURSE_CATALOG);
  assert.equal(result.headline, '1 course to explore');
  assert.match(result.description, /Start with Jamaican Patois\./);
  assert.match(result.description, /Language review and voice recording are pending/);
  assert.doesNotMatch(result.description, /preview/i);
  assert.doesNotMatch(result.description, /Swahili/);
  assert.match(result.lanes[0].detail, /Explore: Jamaican Patois\./);
  assert.match(result.lanes[0].detail, /In preparation: Swahili/);
  assert.match(result.lanes[1].detail, /In preparation/);
  assert.match(result.lanes[2].detail, /In preparation/);
});

test('newly available courses update counts without preview labels', () => {
  const result = build([
    { id: 'one', label: 'One', baseLanguage: 'english', onboarding: true, available: true, published: true },
    { id: 'two', label: 'Two', baseLanguage: 'french', onboarding: true, available: true, published: false },
    { id: 'hidden', label: 'Hidden', baseLanguage: 'english', onboarding: false, available: true },
  ]);
  assert.equal(result.headline, '2 courses to explore');
  assert.match(result.description, /One, Two/);
  assert.match(result.description, /Language review and voice recording are pending/);
  assert.doesNotMatch(result.description, /Hidden|preview/i);
});

test('empty catalogs make no playable-course promises', () => {
  const result = build([]);
  assert.equal(result.headline, 'Courses in preparation');
  assert.doesNotMatch(result.description, /Start with/);
  assert.equal(result.lanes.length, 0);
});

test('fully published catalogs do not imply pending course work', () => {
  const result = build([
    { label: 'Ready', onboarding: true, available: true, published: true, baseLanguage: 'english' },
  ]);
  assert.equal(result.description, 'Start with Ready.');
});
