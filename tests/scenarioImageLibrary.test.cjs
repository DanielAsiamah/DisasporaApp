const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  buildCourseImageRegistry,
  SCENARIO_CATALOG,
  getCourseScenarioConceptMap,
} = require('../src/data/scenarioCatalog.cjs');
const { auditPngBuffer } = require('../scripts/lib/audit-vocab-images.cjs');

const projectRoot = path.resolve(__dirname, '..');

test('scenario roadmap defines 50 unique beginner concepts and grows the approved original library', () => {
  assert.equal(SCENARIO_CATALOG.length, 50);
  assert.equal(new Set(SCENARIO_CATALOG.map(({ id }) => id)).size, SCENARIO_CATALOG.length);
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'hello-wave'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'eat'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'sleep'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'sad'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'family'));
  assert.equal(SCENARIO_CATALOG.filter(({ reviewStatus }) => reviewStatus === 'approved').length, 50);
  assert.equal(SCENARIO_CATALOG.filter(({ imagePath }) => imagePath !== null).length, 50);
  for (const id of ['home', 'water', 'food', 'car', 'bus', 'rain', 'stop', 'tired', 'teacher', 'baby', 'walk', 'sit', 'stand', 'cook', 'wash', 'open', 'close', 'go', 'come', 'play', 'friend', 'brother', 'sister', 'student', 'doctor', 'angry', 'scared', 'hot', 'cold']) {
    assert.equal(SCENARIO_CATALOG.find((scenario) => scenario.id === id)?.reviewStatus, 'approved');
  }
});

test('every catalog entry has semantic metadata and translation gating', () => {
  const allAliases = [];
  for (const scenario of SCENARIO_CATALOG) {
    assert.ok(scenario.altText.length >= 12, `${scenario.id} alt text`);
    assert.equal(scenario.provenance, 'diaspora-original-project-asset');
    assert.ok(Number.isInteger(scenario.version) && scenario.version >= 1);
    assert.ok(['approved', 'candidate', 'planned'].includes(scenario.reviewStatus));
    assert.ok(Array.isArray(scenario.aliases));
    allAliases.push(...scenario.aliases);
    assert.equal(scenario.requiresVerifiedTranslation, true);
  }
  assert.equal(new Set(allAliases).size, allAliases.length, 'aliases must resolve unambiguously');
});

test('diversity refresh records object-only scenes and distinct reviewed characters', () => {
  const expected = {
    sleep: ['object-only', null],
    rain: ['object-only', null],
    walk: ['character', 'milo-mixed-heritage-boy'],
    sit: ['character', 'amina-north-african-elder'],
    stand: ['character', 'ruby-white-red-haired-girl'],
    cook: ['character', 'kwame-dark-skinned-cook'],
    teacher: ['character', 'tesfaye-east-african-teacher'],
    student: ['character', 'nia-black-student-with-albinism'],
    doctor: ['character', 'arun-indo-caribbean-doctor'],
  };
  const characterIds = [];

  for (const [id, [subjectKind, characterId]] of Object.entries(expected)) {
    const scenario = SCENARIO_CATALOG.find((entry) => entry.id === id);
    assert.equal(scenario?.version, 2, `${id} asset version`);
    assert.equal(scenario?.subjectKind, subjectKind, `${id} subject kind`);
    assert.equal(scenario?.characterId, characterId, `${id} character identity`);
    assert.equal(scenario?.manualReviewStatus, 'approved', `${id} manual review`);
    assert.ok(scenario?.reviewNotes?.length >= 24, `${id} review notes`);
    if (characterId) characterIds.push(characterId);
  }

  assert.equal(new Set(characterIds).size, characterIds.length, 'refreshed people must not repeat a character');
});

test('every available scenario visual is a transparent 768px PNG with truthful file metadata', () => {
  for (const scenario of SCENARIO_CATALOG.filter(({ imagePath }) => imagePath !== null)) {
    const filePath = path.join(projectRoot, scenario.imagePath);
    assert.ok(fs.existsSync(filePath), `${scenario.id} image is missing`);
    const audit = auditPngBuffer(fs.readFileSync(filePath), {
      label: scenario.id,
      expectedWidth: 768,
      expectedHeight: 768,
    });
    const structuralFailures = audit.failures.filter(({ code }) => [
      'INVALID_PNG', 'INVALID_DIMENSIONS', 'INVALID_PNG_MODE', 'INVALID_PIXEL_DATA',
      'NO_TRANSPARENCY', 'NO_OPAQUE_SUBJECT', 'NO_ANTIALIASED_ALPHA',
    ].includes(code));
    assert.deepEqual(structuralFailures, [], `${scenario.id} must be a valid transparent cutout`);
    assert.equal(audit.stats.width, 768, `${scenario.id} width`);
    assert.equal(audit.stats.height, 768, `${scenario.id} height`);
    assert.ok(audit.stats.transparentPixels > 0, `${scenario.id} alpha`);
    assert.ok(audit.stats.transparentPixels / audit.stats.pixelCount >= 0.15, `${scenario.id} transparent breathing room`);
    assert.equal(scenario.width, audit.stats.width);
    assert.equal(scenario.height, audit.stats.height);
    assert.equal(scenario.bytes, fs.statSync(filePath).size);
  }
});

test('planned concepts cannot leak unfinished artwork into the app', () => {
  for (const scenario of SCENARIO_CATALOG.filter(({ reviewStatus }) => reviewStatus === 'planned')) {
    assert.equal(scenario.imagePath, null, `${scenario.id} planned path`);
    assert.equal(scenario.width, null, `${scenario.id} planned width`);
    assert.equal(scenario.height, null, `${scenario.id} planned height`);
    assert.equal(scenario.bytes, null, `${scenario.id} planned bytes`);
  }
});

test('Metro registry statically requires every scenario image', () => {
  const source = fs.readFileSync(path.join(projectRoot, 'src/data/scenarioImageRegistry.js'), 'utf8');
  for (const { id } of SCENARIO_CATALOG.filter(({ imagePath }) => imagePath !== null)) {
    assert.match(source, new RegExp(`['\"]?${id}['\"]?.*require\\(['\"]\\.\\.\\/\\.\\.\\/assets\\/images\\/scenarios\\/${id}\\.png['\"]\\)`));
  }
});

test('reviewed aliases resolve semantically and unknown images fall back safely', () => {
  const source = fs.readFileSync(path.join(projectRoot, 'src/data/scenarioImageRegistry.js'), 'utf8');
  for (const [alias, canonicalId] of [
    ['hello', 'hello-wave'],
    ['morning', 'morning-sun'],
    ['mum', 'mother'],
    ['reading', 'read'],
    ['speaking', 'speak'],
    ['house', 'home'],
    ['meal', 'food'],
    ['automobile', 'car'],
    ['coach', 'bus'],
    ['raining', 'rain'],
    ['halt', 'stop'],
    ['sleepy', 'tired'],
    ['educator', 'teacher'],
    ['infant', 'baby'],
    ['walking', 'walk'],
    ['sitting', 'sit'],
    ['standing', 'stand'],
    ['cooking', 'cook'],
    ['washing', 'wash'],
    ['opening', 'open'],
    ['closing', 'close'],
    ['move', 'go'],
    ['beckon', 'come'],
    ['playing', 'play'],
    ['friends', 'friend'],
    ['learner', 'student'],
    ['physician', 'doctor'],
    ['mad', 'angry'],
    ['afraid', 'scared'],
    ['heat', 'hot'],
    ['chilly', 'cold'],
  ]) {
    const bracketAccess = `${alias}: SCENARIO_IMAGE_REGISTRY['${canonicalId}']`;
    const propertyAccess = `${alias}: SCENARIO_IMAGE_REGISTRY.${canonicalId}`;
    assert.ok(
      source.includes(bracketAccess) || source.includes(propertyAccess),
      `${alias} must resolve to ${canonicalId}`,
    );
  }
  assert.match(source, /export const getScenarioImage/);
  assert.match(source, /\?\? null/);
});

test('verified curriculum concepts opt into the shared scenario layer', () => {
  const source = fs.readFileSync(path.join(projectRoot, 'src/data/scenarioImageRegistry.js'), 'utf8');
  const conceptIds = ['family', 'son', 'daughter', 'i-speak', 'i-am-a-student', 'i-am-learning', 'she-works-here'];
  for (const conceptId of conceptIds) {
    assert.ok(source.includes(`${conceptId}:`) || source.includes(`'${conceptId}':`));
  }
  const sharedImages = Object.fromEntries(conceptIds.map(conceptId => [conceptId, `shared-${conceptId}`]));
  for (const courseId of ['jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo']) {
    const registry = buildCourseImageRegistry(courseId, { family: 'legacy-family' }, {}, sharedImages);
    assert.equal(registry.family, 'shared-family', `${courseId} shared family art`);
    assert.equal(registry['i-am-learning'], 'shared-i-am-learning', `${courseId} shared learning art`);
  }
});

test('weak early-course art resolves to approved scenario concepts without replacing stronger course art', () => {
  const expected = {
    'good-afternoon': 'morning-sun',
    'nice-to-meet-you': 'friend',
    'how-is-your-day': 'listen',
    'have-a-good-day': 'hello-wave',
    'what-is-your-name': 'speak',
    'my-name-is': 'speak',
  };

  for (const courseId of ['wolof', 'haitian-creole', 'sudanese-arabic']) {
    assert.deepEqual(getCourseScenarioConceptMap?.(courseId), expected, courseId);
  }
  for (const courseId of ['jamaican-patois', 'swahili', 'igbo', 'aave']) {
    assert.deepEqual(getCourseScenarioConceptMap?.(courseId), {}, courseId);
  }
});

test('course image composition swaps only mapped weak art and keeps safe fallbacks', () => {
  const courseImages = {
    'good-afternoon': 'legacy-afternoon',
    'nice-to-meet-you': 'legacy-meeting',
    custom: 'course-custom',
  };
  const scenarioImages = {
    'morning-sun': 'scenario-sun',
    friend: 'scenario-friends',
  };
  const sharedImages = { family: 'scenario-family' };

  assert.deepEqual(buildCourseImageRegistry?.('wolof', courseImages, scenarioImages, sharedImages), {
    'good-afternoon': 'scenario-sun',
    'nice-to-meet-you': 'scenario-friends',
    custom: 'course-custom',
    family: 'scenario-family',
  });
  assert.deepEqual(buildCourseImageRegistry?.('swahili', courseImages, scenarioImages, sharedImages), {
    'good-afternoon': 'legacy-afternoon',
    'nice-to-meet-you': 'legacy-meeting',
    custom: 'course-custom',
    family: 'scenario-family',
  });
});
