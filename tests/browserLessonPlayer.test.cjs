const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowserLessonPlayer } = require('../src/audio/browserLessonPlayer.cjs');
const { createLessonAudioController } = require('../src/audio/lessonAudioController.cjs');
const fs = require('node:fs');
const path = require('node:path');
const packageJson = require('../package.json');

const root = path.join(__dirname, '..');

test('interrupted browser playback reaches the controller error handler', async () => {
  const interruption = new Error('play interrupted by pause');
  const errors = [];
  let created = 0;
  const media = { pause() {}, load() {}, removeAttribute() {}, play: () => Promise.reject(interruption) };
  const player = createBrowserLessonPlayer({ createAudio: () => { created++; return media; }, resolveSource: (source) => source });
  const controller = createLessonAudioController({ player, resolveSfxSource: () => '/correct.mp3', onError: error => errors.push(error) });
  controller.dispatch({ event: 'answer-accepted', correct: false });
  controller.stop();
  await Promise.resolve();
  assert.deepEqual(errors, [interruption]);
  assert.equal(created, 1);
  assert.equal(media.playbackRate, 1);
  assert.equal(media.preservesPitch, true);
});

test('cleanup before playback creates no media and replacement reuses the player', () => {
  let created = 0;
  const media = { pause() {}, load() {}, removeAttribute() {} };
  const player = createBrowserLessonPlayer({ createAudio: () => { created++; return media; }, resolveSource: source => source.uri });
  player.replace(null);
  assert.equal(created, 0);
  player.replace({ uri: '/one.mp3' });
  player.replace({ uri: '/two.mp3' });
  assert.equal(created, 1);
  assert.equal(media.src, '/two.mp3');
});

test('the browser founder regression completes all seven sourced courses without a preview opt-in', () => {
  assert.equal(packageJson.scripts['test:app:browser'], 'node scripts/verify-all-founder-courses.cjs');
  const orchestrator = fs.readFileSync(path.join(root, 'scripts', 'verify-all-founder-courses.cjs'), 'utf8');
  const runner = fs.readFileSync(path.join(root, 'scripts', 'verify-local-core-loop.cjs'), 'utf8');

  for (const courseId of [
    'jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo', 'aave',
  ]) {
    assert.match(orchestrator, new RegExp(`['\"]${courseId}['\"]`));
  }
  assert.match(orchestrator, /DIASPORA_TEST_COURSE_PICKER/);
  assert.match(orchestrator, /DIASPORA_TEST_PERFECT/);
  assert.match(runner, /Translation pack needed/);
  assert.doesNotMatch(orchestrator, /ENABLE_UNRELEASED_COURSE_PREVIEW/);
  assert.doesNotMatch(runner, /ENABLE_UNRELEASED_COURSE_PREVIEW/);
});

test('matching regression waits for both cards to settle into their accessible matched state', () => {
  const runner = fs.readFileSync(path.join(root, 'scripts', 'verify-local-core-loop.cjs'), 'utf8');

  assert.match(runner, /Phrase: \$\{pair\.localized\}, matched/);
  assert.match(runner, /Meaning: \$\{pair\.meaning\}, matched/);
  assert.match(runner, /continueButton\.waitFor\(\{ state: 'visible' \}\)/);
  assert.match(runner, /button\.getAttribute\('aria-disabled'\) !== 'true'/);
  assert.match(runner, /continueButton\.evaluate\(button => button\.click\(\)\)/);
  assert.match(runner, /continueButton\.waitFor\(\{ state: 'hidden' \}\)/);
  assert.match(runner, /name: 'Refill to 5 hearts'/);
});

test('fresh-profile browser audit can inspect three lessons and selects word tokens by stable id', () => {
  const runner = fs.readFileSync(path.join(root, 'scripts', 'verify-local-core-loop.cjs'), 'utf8');

  assert.match(runner, /DIASPORA_TEST_TOPIC_COUNT/);
  assert.match(runner, /beginner-audit/);
  assert.match(runner, /word\.value === token/);
  assert.match(runner, /used\.has\(word\.id\)/);
  assert.match(runner, /used\.add\(bankToken\.id\)/);
  assert.doesNotMatch(runner, /word === token/);
});

test('browser regression follows the returning learner sequence after an interrupted lesson', () => {
  const runner = fs.readFileSync(path.join(root, 'scripts', 'verify-local-core-loop.cjs'), 'utf8');

  assert.match(runner, /introducedConceptIds: leadingCards\.map\(card => card\.conceptId\)/);
  assert.match(runner, /const returningFirstHintExercise = returningSteps\[returningFirstScoredIndex\]/);
  assert.match(runner, /topicIndex === 0 \? returningSteps/);
  assert.match(runner, /consumedReturningCardIds\.has\(exercise\.id\)/);
  assert.match(runner, /const auditIntroducedConceptIds = new Set/);
  assert.match(runner, /introducedConceptIds: \[\.\.\.auditIntroducedConceptIds\]/);
  assert.match(runner, /auditIntroducedConceptIds\.add\(completedExercise\.conceptId\)/);
  assert.match(runner, /Unexpected study card/);
});
