const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { SCENARIO_CATALOG } = require('../src/data/scenarioCatalog.cjs');
const { auditPngBuffer } = require('../scripts/lib/audit-vocab-images.cjs');

const projectRoot = path.resolve(__dirname, '..');

test('scenario library ships 20-30 unique beginner teaching visuals', () => {
  assert.ok(SCENARIO_CATALOG.length >= 20);
  assert.ok(SCENARIO_CATALOG.length <= 30);
  assert.equal(new Set(SCENARIO_CATALOG.map(({ id }) => id)).size, SCENARIO_CATALOG.length);
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'hello-wave'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'eat'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'sleep'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'sad'));
  assert.ok(SCENARIO_CATALOG.some(({ id }) => id === 'family'));
});

test('every scenario visual is a transparent 768px PNG and remains translation-gated', () => {
  for (const scenario of SCENARIO_CATALOG) {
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
    assert.equal(scenario.requiresVerifiedTranslation, true);
  }
});

test('Metro registry statically requires every scenario image', () => {
  const source = fs.readFileSync(path.join(projectRoot, 'src/data/scenarioImageRegistry.js'), 'utf8');
  for (const { id } of SCENARIO_CATALOG) {
    assert.match(source, new RegExp(`['\"]?${id}['\"]?.*require\\(['\"]\\.\\.\\/\\.\\.\\/assets\\/images\\/scenarios\\/${id}\\.png['\"]\\)`));
  }
});

test('verified curriculum concepts opt into the shared scenario layer', () => {
  const source = fs.readFileSync(path.join(projectRoot, 'src/data/scenarioImageRegistry.js'), 'utf8');
  const courseRegistry = fs.readFileSync(path.join(projectRoot, 'src/data/courseImageRegistry.js'), 'utf8');
  for (const conceptId of ['family', 'son', 'daughter', 'i-speak', 'i-am-a-student', 'i-am-learning', 'she-works-here']) {
    assert.ok(source.includes(`${conceptId}:`) || source.includes(`'${conceptId}':`));
  }
  assert.match(courseRegistry, /\.\.\.courseRegistry,\s+\.\.\.SCENARIO_CONCEPT_IMAGE_REGISTRY/s);
});
