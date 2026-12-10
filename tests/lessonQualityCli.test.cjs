'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.join(__dirname, '..');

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
