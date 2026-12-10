'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.join(__dirname, '..');
const { collectApprovedAudioConceptIds } = require('../scripts/check-lesson-quality.cjs');

test('lesson quality command passes seven source-backed courses and names translation blockers', () => {
  const result = spawnSync(process.execPath, ['scripts/check-lesson-quality.cjs'], {
    cwd: root,
    encoding: 'utf8',
  });

  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  for (const courseId of [
    'jamaican-patois',
    'swahili',
    'wolof',
    'haitian-creole',
    'sudanese-arabic',
    'igbo',
    'aave',
  ]) {
    assert.match(result.stdout, new RegExp(`^PASS ${courseId} topics=\\d+ exercises=\\d+`, 'm'));
  }
  for (const courseId of ['nobiin', 'belizean-kriol']) {
    assert.match(result.stdout, new RegExp(`^BLOCKED ${courseId} reason=translation-needed`, 'm'));
  }
  assert.match(result.stdout, /^SUMMARY playable=7 passed=7 blocked=2 failed=0$/m);
  assert.doesNotMatch(result.stdout, /preview/i);
});

test('lesson quality command discovers approved static audio without treating unrelated assets as lessons', (t) => {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'diaspora-quality-audio-'));
  t.after(() => fs.rmSync(projectRoot, { recursive: true, force: true }));
  fs.mkdirSync(path.join(projectRoot, 'src', 'audio'), { recursive: true });
  fs.mkdirSync(path.join(projectRoot, 'assets', 'audio', 'jamaican-patois'), { recursive: true });
  fs.writeFileSync(path.join(projectRoot, 'assets', 'audio', 'jamaican-patois', 'hello.mp3'), 'audio');
  fs.writeFileSync(path.join(projectRoot, 'src', 'audio', 'patoisProductionAudioRegistry.js'), [
    "export const PATOIS_PRODUCTION_AUDIO_REGISTRY = Object.freeze({",
    "  'hello': require('../../assets/audio/jamaican-patois/hello.mp3'),",
    "});",
    "export const LESSON_SFX_REGISTRY = Object.freeze({ incorrect: require('../../assets/sounds/wrong.mp3') });",
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(projectRoot, 'src', 'audio', 'swahiliProductionAudioRegistry.js'), 'export const SWAHILI_PRODUCTION_AUDIO_REGISTRY = Object.freeze({});\n');

  const approved = collectApprovedAudioConceptIds({ projectRoot });

  assert.deepEqual([...approved.get('jamaican-patois')], ['hello']);
  assert.equal(approved.has('swahili'), false);
});
