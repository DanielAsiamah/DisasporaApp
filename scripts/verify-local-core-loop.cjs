const { chromium } = require(process.env.DIASPORA_PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const { isUnscoredExercise } = require('../src/lessonEngine/patoisLessonSession.cjs');
const placedWordsLabel = count => count === 1 ? '1 word placed' : `${count} words placed`;
const heartLabelPattern = expected => new RegExp('^' + expected + ' of 5 hearts remaining(?:\\.|$)');
const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
(async () => {
  const appUrl = new URL(process.env.DIASPORA_APP_URL || 'http://localhost:8086');
  if (!['localhost', '127.0.0.1'].includes(appUrl.hostname) || appUrl.protocol !== 'http:') throw new Error('Only local emulator previews may be tested.');
  const courseId = process.env.DIASPORA_TEST_COURSE || 'jamaican-patois';
  const makeMistakes = process.env.DIASPORA_TEST_PERFECT !== 'true';
  const muteEffects = process.env.DIASPORA_TEST_MUTED === 'true';
  const useCoursePicker = process.env.DIASPORA_TEST_COURSE_PICKER === 'true';
  const requestedTopicCount = Number.parseInt(process.env.DIASPORA_TEST_TOPIC_COUNT || '1', 10);
  if (!Number.isInteger(requestedTopicCount) || requestedTopicCount < 1) throw new Error('DIASPORA_TEST_TOPIC_COUNT must be a positive integer.');
  const founderCourses = ['jamaican-patois', 'swahili', 'wolof', 'haitian-creole', 'sudanese-arabic', 'igbo', 'aave'];
  if (!founderCourses.includes(courseId)) throw new Error('This course does not have source-backed founder lessons.');
  const { COURSE_CATALOG, getCourseById } = require('../src/data/courseCatalog.cjs');
  const { buildCoursePickerOptions } = require('../src/lessonExperience/coursePickerModel.cjs');
  const { buildCourseTopicExercises } = require('../src/lessonEngine/patoisLessonSteps.cjs');
  const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
  const { getPromptGuideName } = require('../src/lessonExperience/lessonGuidePresentation.cjs');
  const pickerOptions = buildCoursePickerOptions(COURSE_CATALOG, { isDevelopment: true });
  const pickerOption = id => pickerOptions.find(option => option.id === id);
  const courseTopics = id => getRuntimeCurriculum(id).topics.filter(topic => topic.courseId === id).sort((a, b) => a.order - b.order);
  const curriculum = getRuntimeCurriculum(courseId);
  const topics = courseTopics(courseId);
  const hasCourseImage = conceptId => fs.existsSync(path.join(
    __dirname,
    '..',
    'assets',
    'images',
    'vocab',
    courseId,
    `${conceptId}.png`
  ));
  const firstLessonName = new RegExp(`${escapePattern(topics[0].title)}\\. Lesson`);
  require('node:fs').mkdirSync('outputs/browser-smoke', { recursive: true });
  require('node:fs').mkdirSync('outputs/browser-smoke/beginner-audit', { recursive: true });
  const hub = await fetch('http://127.0.0.1:4400/emulators', { signal: AbortSignal.timeout(5000) }).then(response => response.json());
  if (!hub.auth || !hub.firestore) throw new Error('Start the local Firebase emulators first.');
  const browser = await chromium.launch({ headless: true, executablePath: process.env.DIASPORA_CHROMIUM_EXECUTABLE || undefined });
  let page;
  const initialHeartLabel = '5 of 5 hearts remaining';
  const errors = [];
  const networkFailures = [];
  const pendingRequests = new Map();
  const requestSummary = request => {
    const url = new URL(request.url());
    return { host: url.host, path: url.pathname, type: request.resourceType() };
  };
  try {
    page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    async function currentHeartCount(expected) {
      await page.getByLabel(heartLabelPattern(expected)).last().waitFor();
    }
    let capturedStudyCard = false;
    let activeAuditTopicId = null;
    const capturedStudyTopics = new Set();
    const capturedPracticeTopics = new Set();
    async function studyCard(exercise) {
      const card = page.getByTestId('vocabulary-study-card');
      await card.getByText(exercise.localized, { exact: true }).first().waitFor();
      await card.getByText(exercise.meaning, { exact: true }).first().waitFor();
      const expectsImage = hasCourseImage(exercise.imageConceptId);
      if (expectsImage) {
        await page.waitForFunction(() => {
          const image = document.querySelector('[data-testid="vocabulary-study-card"] img');
          return image?.complete && image.naturalWidth > 0;
        });
      }
      const next = page.getByRole('button', { name: 'Continue learning', exact: true });
      const hearts = await page.getByLabel(/^\d+ of 5 hearts remaining/).last().getAttribute('aria-label');
      if (!capturedStudyCard) {
        await page.setViewportSize({ width: 320, height: 568 });
        await next.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `outputs/browser-smoke/vocabulary-${courseId}.png` });
        const footer = await next.boundingBox();
        const art = expectsImage ? await card.locator('img').boundingBox() : { width: 1, x: 0 };
        const meaning = await card.getByText(exercise.meaning, { exact: true }).first().boundingBox();
        if (!art || art.width <= 0 || art.x < 0 || art.x + art.width > 320
          || !meaning || !footer || meaning.y + meaning.height > footer.y) {
          throw new Error('The first study illustration and its meaning must fit above Continue at 320px.');
        }
        await page.setViewportSize({ width: 390, height: 844 });
        capturedStudyCard = true;
      }
      if (activeAuditTopicId && !capturedStudyTopics.has(activeAuditTopicId)) {
        await next.scrollIntoViewIfNeeded();
        await page.screenshot({
          path: `outputs/browser-smoke/beginner-audit/${courseId}-${activeAuditTopicId}-study.png`,
          fullPage: true,
        });
        capturedStudyTopics.add(activeAuditTopicId);
      }
      const progressLabel = page.getByText(/^\d+\/\d+$/, { exact: true }).first();
      const currentStep = await progressLabel.textContent();
      await next.click();
      await page.getByText(currentStep, { exact: true }).waitFor({ state: 'detached' });
      await currentHeartCount(parseInt(hearts, 10));
    }
    async function studyVisibleCards(candidates) {
      const card = page.getByTestId('vocabulary-study-card');
      await Promise.race([
        card.waitFor({ state: 'visible' }),
        page.getByRole('radio').first().waitFor({ state: 'visible' }),
      ]);
      while (await card.isVisible().catch(() => false)) {
        const text = await card.innerText();
        const exercise = candidates.find(candidate => (
          text.includes(candidate.localized) && text.includes(candidate.meaning)
        ));
        if (!exercise) throw new Error(`Unexpected study card: ${text.slice(0, 120)}`);
        await studyCard(exercise);
      }
    }
    async function refillHeartsIfEmpty() {
      const emptyDialog = page.getByRole('heading', { name: 'Your hearts need a refill', exact: true });
      if (!await emptyDialog.isVisible().catch(() => false)) return;
      await page.setViewportSize({ width: 320, height: 568 });
      await page.screenshot({ path: `outputs/browser-smoke/refill-${courseId}.png` });
      const kicker = page.getByText('TAKE A BREATH', { exact: true });
      await kicker.scrollIntoViewIfNeeded();
      const topBounds = await kicker.boundingBox();
      if (!topBounds || topBounds.y < 0) throw new Error('The top of the refill card must remain reachable on a short phone.');
      const refillNote = page.getByText('Beta refill · No charge during early access', { exact: true });
      await refillNote.scrollIntoViewIfNeeded();
      const bottomBounds = await refillNote.boundingBox();
      if (!bottomBounds || bottomBounds.y + bottomBounds.height > 568) throw new Error('The bottom of the refill card must remain reachable on a short phone.');
      await page.getByRole('button', { name: 'Refill to 5 hearts', exact: true }).click();
      await currentHeartCount(5);
      await page.setViewportSize({ width: 390, height: 844 });
      console.log('Refill restored five hearts on a 320px phone without leaving the lesson.');
    }
    async function checkGuideImage(testId) {
      const guide = page.getByTestId(testId);
      await guide.waitFor();
      await page.waitForFunction(id => {
        const root = document.querySelector(`[data-testid="${id}"]`);
        const image = root?.querySelector('img');
        return image?.complete && image.naturalWidth > 0;
      }, testId);
      return guide.getAttribute('aria-label');
    }
    async function sampleGuideMotion() {
      return page.getByTestId('lesson-prompt-guide-image').evaluate(node => new Promise(resolve => {
        const transforms = new Set();
        const start = performance.now();
        function frame() {
          transforms.add(getComputedStyle(node).transform);
          if (performance.now() - start > 500) resolve([...transforms]);
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }));
    }
    async function selectCourse(id) {
      const label = getCourseById(id).label;
      const activeCourse = page.getByRole('button', {
        name: `Change language, current course ${label}`,
        exact: true,
      });
      if (await activeCourse.isVisible().catch(() => false)) return;
      await page.getByRole('button', { name: /^Change language, current course / }).click({ timeout: 60000 });
      await page.getByRole('button', { name: `${label}, ${pickerOption(id).statusLabel}`, exact: true }).click();
      await activeCourse.waitFor();
    }
    await page.addInitScript(() => {
      window.__lessonAudioPlays = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...args) {
        window.__lessonAudioPlays.push(this.src);
        return play.apply(this, args);
      };
    });
    const blocked = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', request => pendingRequests.set(request, requestSummary(request)));
    page.on('requestfinished', request => pendingRequests.delete(request));
    page.on('requestfailed', request => {
      pendingRequests.delete(request);
      networkFailures.push({ ...requestSummary(request), error: request.failure()?.errorText });
      if (networkFailures.length > 30) networkFailures.shift();
    });
    await page.route(/https:\/\/(identitytoolkit|firestore|securetoken)\.googleapis\.com\//, (route) => {
      blocked.push(new URL(route.request().url()).hostname);
      return route.abort();
    });
    await page.goto(appUrl.href, { timeout: 120000 });
    await page.getByRole('button', { name: 'START YOUR PATH', exact: true }).waitFor({ timeout: 120000 });
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every(image => image.complete && image.naturalWidth > 0));
    await page.screenshot({ path: 'outputs/browser-smoke/welcome.png' });
    await page.getByText('START YOUR PATH', { exact: true }).click({ timeout: 120000 });
    await page.getByLabel('Preferred name', { exact: true }).fill('Local Learner');
    await page.getByRole('button', { name: 'CONTINUE', exact: true }).click();
    for (const choice of ['English', 'Jamaican Patois', 'Heritage', '10 minutes', 'New learner']) {
      await page.getByText(choice, { exact: true }).click();
      await page.screenshot({ path: `outputs/browser-smoke/onboarding-${choice.replace(/\s+/g, '-').toLowerCase()}.png` });
      await page.getByRole('button', { name: 'CONTINUE', exact: true }).click();
    }
    await page.getByRole('button', { name: 'START LEARNING.', exact: true }).click();
    await page.getByText('CONTINUE WITH EMAIL', { exact: true }).click();
    await page.screenshot({ path: 'outputs/browser-smoke/signup.png' });
    const email = `local-${Date.now()}@example.test`;
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill('LocalOnly123!');
    await page.getByLabel('Confirm password', { exact: true }).fill('LocalOnly123!');
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.getByText('Verify your email', { exact: true }).waitFor({ timeout: 60000 });
    await page.getByText('Continue for now', { exact: true }).click();
    await page.getByRole('tab', { name: /^Learn,/ }).waitFor({ timeout: 60000 });
    await page.getByLabel(initialHeartLabel, { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Account', exact: true }).click();
    const soundSwitch = page.getByRole('switch', { name: 'Sound effects', exact: true });
    if (!await soundSwitch.isChecked()) throw new Error('New learners must get sound effects by default.');
    await soundSwitch.uncheck();
    await page.getByText('Sound preference saved to your account.', { exact: true }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Account', exact: true }).click({ timeout: 60000 });
    if (await soundSwitch.isChecked()) throw new Error('Muted sound preference must survive reload.');
    if (!muteEffects) {
      await soundSwitch.check();
      await page.getByText('Sound preference saved to your account.', { exact: true }).waitFor();
    }
    await page.getByRole('button', { name: 'Close account', exact: true }).click();
    console.log(`Sound preference saved, reloaded, and ${muteEffects ? 'kept off' : 're-enabled'}.`);
    if (useCoursePicker) {
      await page.getByRole('button', { name: /^Change language, current course / }).click();
      for (const id of ['nobiin', 'belizean-kriol']) {
        const option = page.getByRole('button', { name: `${getCourseById(id).label}, Translation pack needed`, exact: true });
        if (await option.isEnabled()) throw new Error(`Incomplete course ${id} must stay disabled.`);
      }
      await page.screenshot({ path: 'outputs/browser-smoke/language-picker.png' });
      await page.getByRole('button', { name: 'Close language picker', exact: true }).click();
      for (const id of founderCourses) {
        await selectCourse(id);
        const available = courseTopics(id);
        await page.getByText(`0 of ${available.length} topics complete`, { exact: true }).waitFor();
        await page.getByRole('button', { name: new RegExp(`${escapePattern(available[0].title)}\\. Lesson`) }).click();
        const first = buildCourseTopicExercises(id, available[0].id, {
          hasAudio: () => false,
          hasImage: conceptId => fs.existsSync(path.join(__dirname, '..', 'assets', 'images', 'vocab', id, `${conceptId}.png`)),
        })[0];
        await page.getByText(isUnscoredExercise(first) ? first.localized : first.prompt, { exact: true }).first().waitFor();
        await page.getByRole('button', { name: 'Close lesson', exact: true }).click();
        await page.getByRole('button', { name: 'Leave lesson', exact: true }).click();
      }
      await selectCourse(courseId);
      console.log('All seven founder courses opened their own lesson; two translation-needed courses stayed disabled.');
    }
    console.log(JSON.stringify({ stage: 'learn', text: await page.locator('body').innerText() }));
    if (courseId === 'igbo') {
      await page.getByTestId('master-preview-coverage').filter({ hasText: '4 of 4 planned lessons' }).waitFor();
      await page.getByRole('button', { name: /Igbo full course path/ }).click();
      await page.getByRole('button', { name: /1 Foundations Greetings 4 planned lessons/ }).click();
      await page.getByRole('button', { name: 'Greetings 1, Play draft lesson', exact: true }).click();
    } else await page.getByRole('button', { name: firstLessonName }).click();
    const introductorySteps = buildCourseTopicExercises(courseId, topics[0].id, {
      concepts: curriculum.concepts,
      vocabulary: curriculum.courseVocabulary.filter(row => row.courseId === courseId),
      hasAudio: () => false,
      hasImage: hasCourseImage,
    });
    const firstScoredIndex = introductorySteps.findIndex(exercise => !isUnscoredExercise(exercise));
    const firstHintExercise = introductorySteps[firstScoredIndex];
    const leadingCards = introductorySteps.slice(0, firstScoredIndex);
    activeAuditTopicId = topics[0].id;
    await studyVisibleCards(leadingCards);
    let selectedResponse;
    if (firstHintExercise.choices || firstHintExercise.imageChoices) {
      const radio = page.getByRole('radio').first();
      await radio.click();
      selectedResponse = { kind: 'radio', label: await radio.getAttribute('aria-label') };
      await page.waitForFunction(() => document.querySelector('[role="radio"][aria-checked="true"]'));
    } else if (firstHintExercise.pairs) {
      const phrase = firstHintExercise.leftItems[0].value;
      await page.getByRole('button', { name: `Phrase: ${phrase}, not selected`, exact: true }).click();
      selectedResponse = { kind: 'match', phrase };
      await page.getByRole('button', { name: `Phrase: ${phrase}, selected`, exact: true }).waitFor();
    } else {
      const word = firstHintExercise.answerTokens[0];
      await page.getByRole('button', { name: `Add word: ${word}`, exact: true }).click();
      selectedResponse = { kind: 'word', word };
      await page.getByText('1 word placed', { exact: true }).waitFor();
    }
    await page.getByRole('button', { name: 'Close lesson', exact: true }).click();
    await page.getByText('Leave this lesson?', { exact: true }).waitFor();
    await page.screenshot({ path: `outputs/browser-smoke/exit-${courseId}.png` });
    await page.getByRole('button', { name: 'Keep learning', exact: true }).click();
    if (selectedResponse.kind === 'radio'
      && await page.getByRole('radio', { name: selectedResponse.label, exact: true }).getAttribute('aria-checked') !== 'true') {
      throw new Error('Cancelling exit must preserve the selected answer.');
    }
    if (selectedResponse.kind === 'match') {
      await page.getByRole('button', { name: `Phrase: ${selectedResponse.phrase}, selected`, exact: true }).waitFor();
    }
    if (selectedResponse.kind === 'word') await page.getByText('1 word placed', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close lesson', exact: true }).click();
    await page.getByRole('button', { name: 'Leave lesson', exact: true }).click();
    await page.getByText(`0 of ${topics.length} topics complete`, { exact: true }).waitFor();
    await page.getByLabel('0 experience points', { exact: true }).waitFor();
    await page.getByRole('button', { name: firstLessonName }).click();
    const returningSteps = buildCourseTopicExercises(courseId, topics[0].id, {
      concepts: curriculum.concepts,
      vocabulary: curriculum.courseVocabulary.filter(row => row.courseId === courseId),
      hasAudio: () => false,
      hasImage: hasCourseImage,
      introducedConceptIds: leadingCards.map(card => card.conceptId),
    });
    const returningFirstScoredIndex = returningSteps.findIndex(exercise => !isUnscoredExercise(exercise));
    const returningFirstHintExercise = returningSteps[returningFirstScoredIndex];
    const returningLeadingCards = returningSteps.slice(0, returningFirstScoredIndex);
    const consumedReturningCardIds = new Set(returningLeadingCards.map(card => card.id));
    await studyVisibleCards(returningLeadingCards);
    if (await page.getByRole('radio', { checked: true }).count()
      || await page.getByRole('button', { name: /, selected$/ }).count()
      || await page.getByText('1 word placed', { exact: true }).count()) {
      throw new Error('An intentionally exited lesson must restart with a fresh response.');
    }
    if (!returningFirstHintExercise?.studyPhrase || !returningFirstHintExercise?.studyTranslation) {
      throw new Error('The first lesson exercise must expose a verified phrase hint.');
    }
    const firstHintButton = page.getByRole('button', {
      name: `Show translation of ${returningFirstHintExercise.studyPhrase}`,
      exact: true,
    });
    await firstHintButton.click();
    const phraseHintBubble = page.getByTestId('phrase-translation-bubble');
    await phraseHintBubble.getByText(returningFirstHintExercise.studyTranslation, { exact: true }).waitFor();
    await phraseHintBubble.getByText('Full meaning', { exact: true }).waitFor();
    await page.screenshot({ path: `outputs/browser-smoke/phrase-hint-${courseId}.png` });
    await firstHintButton.click();
    await phraseHintBubble.waitFor({ state: 'detached' });
    if (await page.getByRole('radio', { checked: true }).count()) {
      throw new Error('Opening a phrase hint must not select an answer.');
    }
    console.log('Opened the complete phrase meaning without selecting an answer.');
    console.log('Lesson exit cancelled without losing selection; confirmed exit left the topic incomplete.');
    if (process.env.DIASPORA_TEST_GUIDE_MOTION === 'true') {
      await checkGuideImage('lesson-prompt-guide');
      if ((await sampleGuideMotion()).length !== 1) throw new Error('Reduced motion must keep the guide still.');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const activeMotionSamples = await sampleGuideMotion();
      if (activeMotionSamples.length < 2) {
        const motionState = await page.getByTestId('lesson-prompt-guide-image').evaluate(node => {
          return {
            mediaMatches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            computedTransform: getComputedStyle(node).transform,
            inlineStyle: node.getAttribute('style'),
          };
        });
        throw new Error(`The guide must animate when motion is enabled: ${JSON.stringify({ activeMotionSamples, motionState })}`);
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="lesson-prompt-guide-image"]');
        const matrix = new DOMMatrixReadOnly(getComputedStyle(node).transform);
        return matrix.isIdentity;
      });
      console.log('Guide breathing animates and stops at rest when reduced motion is enabled.');
    }
    const { CORRECT_ANSWER_XP } = require('../src/lessonEngine/lessonXpReward.cjs');
    const testedTopics = process.env.DIASPORA_TEST_FULL_CHAPTER === 'true'
      ? topics
      : topics.slice(0, Math.min(requestedTopicCount, topics.length));
    let totalXp = 0;
    const seenGuides = new Set();
    const auditIntroducedConceptIds = new Set(leadingCards.map(card => card.conceptId));
    for (const [topicIndex, topic] of testedTopics.entries()) {
    activeAuditTopicId = topic.id;
    const exercises = topicIndex === 0 ? returningSteps : buildCourseTopicExercises(courseId, topic.id, {
        concepts: curriculum.concepts,
        vocabulary: curriculum.courseVocabulary.filter(row => row.courseId === courseId),
        hasAudio: () => false,
        hasImage: hasCourseImage,
        introducedConceptIds: [...auditIntroducedConceptIds],
      });
    const scoredExercises = exercises.filter(exercise => !isUnscoredExercise(exercise));
    const expectedXp = scoredExercises.length * CORRECT_ANSWER_XP;
    const first = scoredExercises[0];
    const injectWrongChoice = makeMistakes && topicIndex === 0 && Boolean(first.choices || first.imageChoices);
    const missedExercises = makeMistakes ? scoredExercises.filter(exercise => exercise.pairs || (injectWrongChoice && exercise === first)) : [];
    const testSequence = [...exercises, ...missedExercises];
    const correctAnswers = scoredExercises.length + missedExercises.length;
    const checkedAnswers = correctAnswers + (makeMistakes
      ? Number(injectWrongChoice) + exercises.filter(exercise => exercise.pairs).length
      : 0);
    const expectedAccuracy = Math.round(correctAnswers / checkedAnswers * 100);
    if (injectWrongChoice) {
    const wrongIndex = first.choices
      ? first.choices.findIndex(choice => choice !== first.answer)
      : first.imageChoices.findIndex(choice => choice.conceptId !== first.answer);
    const wrongLabel = first.choices
      ? `${first.choices[wrongIndex]}, answer ${wrongIndex + 1} of ${first.choices.length}`
      : `${first.imageChoices[wrongIndex].label}, image answer ${wrongIndex + 1} of ${first.imageChoices.length}`;
    await page.getByRole('radio', { name: wrongLabel, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    const expectedHeartsAfterWrong = topicIndex === 0 ? 5 : 4;
    await currentHeartCount(expectedHeartsAfterWrong);
    const wrongGuide = await checkGuideImage('lesson-feedback-guide');
    if (wrongGuide !== await page.getByTestId('lesson-prompt-guide').getAttribute('aria-label')) {
      throw new Error('Wrong-answer encouragement must keep the same speaking guide.');
    }
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await currentHeartCount(expectedHeartsAfterWrong);
    }
    for (const [stepIndex, exercise] of testSequence.entries()) {
      if (isUnscoredExercise(exercise)) {
        if (topicIndex !== 0 || !consumedReturningCardIds.has(exercise.id)) await studyCard(exercise);
        continue;
      }
      const speakingGuide = await checkGuideImage('lesson-prompt-guide');
      seenGuides.add(speakingGuide);
      if (!capturedPracticeTopics.has(topic.id)) {
        await page.screenshot({
          path: `outputs/browser-smoke/beginner-audit/${courseId}-${topic.id}-practice.png`,
          fullPage: true,
        });
        capturedPracticeTopics.add(topic.id);
      }
      if (speakingGuide === 'Ayo guide' || speakingGuide === 'Safiya guide') {
        await page.getByTestId('lesson-prompt-guide').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `outputs/browser-smoke/guide-${speakingGuide.split(' ')[0].toLowerCase()}.png` });
      }
      const isRecall = stepIndex >= exercises.length;
      if (isRecall) {
        await page.getByText('Mistake practice', { exact: true }).waitFor();
        await page.waitForFunction(() => {
          const rect = document.querySelector('[data-testid="mistake-practice-banner"]')?.getBoundingClientRect();
          return rect && rect.top >= 0 && rect.bottom <= innerHeight;
        });
        if (stepIndex === exercises.length && exercise.choices) {
          const secondChoice = await page.getByRole('radio').nth(1).boundingBox();
          if (!secondChoice || secondChoice.y + secondChoice.height > 750) throw new Error('Recall prompt should leave at least two answer choices visible above the phone footer.');
        }
        if (stepIndex === exercises.length) await page.screenshot({ path: `outputs/browser-smoke/recall-${courseId}.png` });
      }
      if (exercise.choices) {
        await page.getByRole('radio', { name: `${exercise.answer}, answer ${exercise.choices.indexOf(exercise.answer) + 1} of ${exercise.choices.length}`, exact: true }).click();
      } else if (exercise.imageChoices) {
        const answerIndex = exercise.imageChoices.findIndex(choice => choice.conceptId === exercise.answer);
        const answerChoice = exercise.imageChoices[answerIndex];
        await page.getByRole('radio', {
          name: `${answerChoice.label}, image answer ${answerIndex + 1} of ${exercise.imageChoices.length}`,
          exact: true,
        }).click();
      } else if (exercise.answerTokens) {
        const used = new Set();
        const selected = [];
        for (const token of exercise.answerTokens) {
          const index = exercise.wordBank.findIndex((word) => word.value === token && !used.has(word.id));
          if (index < 0) throw new Error(`Missing word-bank token: ${token}`);
          const bankToken = exercise.wordBank[index];
          used.add(bankToken.id);
          const duplicate = exercise.wordBank.filter(word => word.value === token).length > 1;
          const name = `Add word: ${token}${duplicate ? `, option ${index + 1}` : ''}`;
          await page.getByRole('button', { name, exact: true }).click();
          selected.push({ token, name });
          await page.getByText(placedWordsLabel(selected.length), { exact: true }).waitFor();
          if (courseId === 'jamaican-patois' && selected.length === 1 && exercise.studyPhrase === 'nice to meet you') {
            const toHint = page.getByRole('button', { name: 'Meaning of to', exact: true });
            await toHint.click();
            await phraseHintBubble.getByText('fi', { exact: true }).waitFor();
            await page.getByRole('button', { name: 'Meaning of you', exact: true }).click();
            await phraseHintBubble.getByText('yuh', { exact: true }).waitFor();
            await page.getByRole('button', { name: `Remove word: ${token}, position 1 of 1`, exact: true }).waitFor();
            await page.screenshot({ path: 'outputs/browser-smoke/patois-word-hint.png' });
            await page.getByRole('button', { name: 'Meaning of you', exact: true }).click();
            await phraseHintBubble.waitFor({ state: 'detached' });
            console.log('Patois word hints showed fi and yuh with the first answer word still in the tray.');
          }
        }
        const last = selected.at(-1);
        await page.getByRole('button', { name: `Remove word: ${last.token}, position ${selected.length} of ${selected.length}`, exact: true }).click();
        await page.getByText(placedWordsLabel(selected.length - 1), { exact: true }).waitFor();
        await page.getByRole('button', { name: last.name, exact: true }).click();
        await page.getByText(placedWordsLabel(selected.length), { exact: true }).waitFor();
        const rtl = /[\u0600-\u06ff]/u.test(exercise.answer);
        const wordBounds = [];
        for (const [index, word] of selected.entries()) {
          wordBounds.push(await page.getByRole('button', {
            name: `Remove word: ${word.token}, position ${index + 1} of ${selected.length}`, exact: true,
          }).boundingBox());
        }
        for (let index = 1; index < wordBounds.length; index++) {
          const previous = wordBounds[index - 1];
          const current = wordBounds[index];
          if (!previous || !current) throw new Error('Selected words must remain visible.');
          if (Math.abs(previous.y - current.y) < 3 && (rtl ? previous.x <= current.x : previous.x >= current.x)) {
            throw new Error(`Answer words must flow ${rtl ? 'right-to-left' : 'left-to-right'}: ${exercise.answer}`);
          }
        }
        if (rtl) await page.screenshot({ path: `outputs/browser-smoke/rtl-${courseId}.png` });
      } else {
        if (!isRecall && makeMistakes) {
        const firstPair = exercise.pairs[0];
        const wrongPair = exercise.pairs[1];
        await page.getByRole('button', { name: new RegExp(`^Phrase: ${escapePattern(firstPair.localized)},`) }).click();
        const playsBefore = await page.evaluate(() => window.__lessonAudioPlays.length);
        await page.getByRole('button', { name: new RegExp(`^Meaning: ${escapePattern(wrongPair.meaning)},`) }).click();
        const rejected = page.getByRole('button', { name: /incorrect match$/ });
        if (await rejected.count() !== 2) throw new Error('Both mismatched cards must stay visibly rejected.');
        const rejectedColor = await rejected.first().evaluate(node => getComputedStyle(node).backgroundColor);
        if (rejectedColor !== 'rgb(255, 240, 240)') throw new Error(`Expected red mismatch background, got ${rejectedColor}`);
        const font = await page.getByText('Not a match', { exact: true }).first().evaluate(node => getComputedStyle(node).fontFamily);
        if (!font.includes('Inter')) throw new Error(`Expected readable Inter UI font, got ${font}`);
        const playsAfter = await page.evaluate(() => window.__lessonAudioPlays);
        if (muteEffects) {
          if (playsAfter.length !== playsBefore) throw new Error('Muted mismatch must not trigger a sound.');
        } else if (playsAfter.length !== playsBefore + 1 || !playsAfter.at(-1).includes('wrong')) throw new Error('Mismatch must trigger the wrong-answer sound once.');
        await refillHeartsIfEmpty();
        await rejected.first().scrollIntoViewIfNeeded();
        await page.screenshot({ path: `outputs/browser-smoke/mismatch-${courseId}.png` });
        await page.setViewportSize({ width: 1440, height: 900 });
        const desktopBounds = await rejected.first().boundingBox();
        if (!desktopBounds || desktopBounds.width > 400) throw new Error('Desktop lesson cards must remain in a readable centered column.');
        const fontLoaded = await page.evaluate(() => document.fonts.check('16px "Inter_700Bold"'));
        if (!fontLoaded) throw new Error('Inter must actually load, not fall back to a browser font.');
        await page.screenshot({ path: `outputs/browser-smoke/mismatch-desktop-${courseId}.png` });
        await page.setViewportSize({ width: 390, height: 844 });
        console.log(`Rejected pair: two red cards, Inter font, incorrect sound ${muteEffects ? 'muted' : 'triggered once'}.`);
        }
        for (const pair of exercise.pairs) {
          const phraseButton = page.getByRole('button', { name: new RegExp(`^Phrase: ${escapePattern(pair.localized)},`) });
          const meaningButton = page.getByRole('button', { name: new RegExp(`^Meaning: ${escapePattern(pair.meaning)},`) });
          await phraseButton.scrollIntoViewIfNeeded();
          await phraseButton.click();
          await meaningButton.scrollIntoViewIfNeeded();
          await meaningButton.click();
          await page.getByRole('button', {
            name: `Phrase: ${pair.localized}, matched`,
            exact: true,
          }).waitFor();
          await page.getByRole('button', {
            name: `Meaning: ${pair.meaning}, matched`,
            exact: true,
          }).waitFor();
        }
      }
      await page.getByRole('button', { name: 'Check answer', exact: true }).click();
      if (await checkGuideImage('lesson-feedback-guide') !== speakingGuide) {
        throw new Error('Correct-answer celebration must keep the same speaking guide.');
      }
      if (topicIndex === 0 && stepIndex === firstScoredIndex) {
        if (process.env.DIASPORA_TEST_EXIT_AFTER_XP === 'true') {
          await page.getByText('+10 XP', { exact: true }).waitFor();
          await page.getByRole('button', { name: 'Close lesson', exact: true }).click();
          await page.getByRole('button', { name: 'Leave lesson', exact: true }).click();
          await page.getByText(`0 of ${topics.length} topics complete`, { exact: true }).waitFor();
          await page.getByLabel('10 experience points', { exact: true }).waitFor();
          await page.reload();
          if (useCoursePicker) await selectCourse(courseId);
          await page.getByText(`0 of ${topics.length} topics complete`, { exact: true }).waitFor({ timeout: 60000 });
          await page.getByLabel('10 experience points', { exact: true }).waitFor();
          if (errors.length || blocked.length) throw new Error('Browser errors or production request attempted');
          console.log('Confirmed exit preserved 10 saved XP after reload without completing the topic.');
          return;
        }
        await page.getByRole('button', { name: 'Close lesson', exact: true }).click();
        await page.getByRole('button', { name: 'Keep learning', exact: true }).click();
        await page.getByText('Correct!', { exact: true }).waitFor();
      }
      if (isRecall) await page.getByText('You already saved XP for this answer.', { exact: true }).waitFor();
      const continueButton = page.getByRole('button', { name: 'Continue lesson', exact: true });
      await continueButton.waitFor({ state: 'visible' });
      await page.waitForFunction(() => {
        const button = [...document.querySelectorAll('button')]
          .find(candidate => candidate.getAttribute('aria-label') === 'Continue lesson');
        return button && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
      });
      // The feedback tray enters with a transform animation. Invoke the visible
      // control's native click without relying on moving screen coordinates, then
      // prove the app actually advanced before interacting with the next exercise.
      await continueButton.evaluate(button => button.click());
      await continueButton.waitFor({ state: 'hidden' });
    }
    await page.getByText(/^(Topic|Review|Challenge) complete!$/).waitFor();
    await checkGuideImage('lesson-complete-guide');
    await page.getByLabel(`${expectedXp} XP saved this lesson`, { exact: true }).waitFor();
    await page.getByLabel(`${expectedAccuracy} percent accuracy across ${checkedAnswers} checked answers`, { exact: true }).waitFor();
    console.log(JSON.stringify({ stage: 'completion', text: await page.locator('body').innerText() }));
    exercises.forEach((completedExercise) => {
      if (completedExercise.conceptId) auditIntroducedConceptIds.add(completedExercise.conceptId);
      completedExercise.pairs?.forEach(({ conceptId }) => auditIntroducedConceptIds.add(conceptId));
    });
    totalXp += expectedXp;
    console.log(`Completed ${topic.id}: ${exercises.length} exercises + ${missedExercises.length} recall questions, ${expectedXp} XP saved.`);
    if (topicIndex + 1 < testedTopics.length) {
      await page.getByRole('button', { name: `Start next topic: ${testedTopics[topicIndex + 1].title}`, exact: true }).click();
    }
    }
    const expectedGuides = new Set(testedTopics.flatMap(topic => {
      const steps = buildCourseTopicExercises(courseId, topic.id, {
        concepts: curriculum.concepts,
        vocabulary: curriculum.courseVocabulary.filter(row => row.courseId === courseId),
        hasAudio: () => false,
        hasImage: hasCourseImage,
      });
      return steps.flatMap((exercise, index) => isUnscoredExercise(exercise) ? [] : [`${getPromptGuideName(topic.guide, index, courseId)} guide`]);
    }));
    for (const expectedGuide of expectedGuides) {
      if (!seenGuides.has(expectedGuide)) throw new Error(`Expected lesson guide was not shown: ${expectedGuide}`);
    }
    await page.getByRole('button', { name: 'Back to chapter', exact: true }).click();
    if (courseId === 'igbo' && testedTopics.length === topics.length) {
      await page.getByText(/^Chapter complete\./).first().waitFor();
      if (await page.getByText('Available drafts complete', { exact: true }).count()) throw new Error('A fully available planned chapter must use the complete state.');
    }
    if (useCoursePicker) {
      const untouchedCourseId = founderCourses.find(id => id !== courseId);
      await selectCourse(untouchedCourseId);
      await page.getByText(`0 of ${courseTopics(untouchedCourseId).length} topics complete`, { exact: true }).waitFor();
      await selectCourse(courseId);
      await page.getByText(`${testedTopics.length} of ${topics.length} topics complete`, { exact: true }).waitFor();
      console.log('Switching languages preserved separate topic progress.');
    }
    await page.reload();
    if (useCoursePicker) await selectCourse(courseId);
    await page.getByText(`${testedTopics.length} of ${topics.length} topics complete`, { exact: true }).waitFor({ timeout: 60000 });
    await page.getByLabel(`${totalXp} experience points`, { exact: true }).waitFor();
    console.log(`Reload preserved ${totalXp} XP and ${testedTopics.length} completed topics for ${courseId}.`);
    await page.getByRole('tab', { name: /^Progress,/ }).click();
    const progressPercent = Math.round((testedTopics.length / topics.length) * 100);
    await page.getByRole('heading', { name: 'Progress', exact: true }).waitFor();
    await page.getByLabel(`${testedTopics.length} of ${topics.length} topics complete, ${progressPercent} percent`, { exact: true }).waitFor();
    await page.getByLabel(`Total XP: ${totalXp}`, { exact: true }).waitFor();
    await page.getByText('Words covered', { exact: true }).waitFor();
    await page.screenshot({ path: `outputs/browser-smoke/progress-${courseId}.png`, fullPage: true });
    console.log(`Progress dashboard verified at ${progressPercent}% with ${totalXp} saved XP.`);
    await page.getByRole('tab', { name: /^Leaderboard,/ }).click();
    await page.getByRole('button', { name: 'Join leaderboard', exact: true }).click();
    await page.getByRole('button', { name: 'Leave leaderboard', exact: true }).waitFor();
    await page.getByText('Local Learner', { exact: true }).first().waitFor();
    console.log(JSON.stringify({ stage: 'leaderboard-joined', text: await page.locator('body').innerText() }));
    await page.getByRole('button', { name: 'Leave leaderboard', exact: true }).click();
    await page.getByRole('button', { name: 'Join leaderboard', exact: true }).waitFor();
    console.log('Leaderboard opt-in and opt-out completed.');
    await page.getByRole('tab', { name: /^Learn,/ }).click();
    await page.getByRole('button', { name: 'Account', exact: true }).click();
    await page.getByText(email, { exact: true }).waitFor();
    if (await soundSwitch.isChecked() === muteEffects) throw new Error('Sound preference changed after completing a lesson.');
    await page.screenshot({ path: `outputs/browser-smoke/account-${courseId}.png` });
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.getByText('I already have an account', { exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill('LocalOnly123!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    if (useCoursePicker) await selectCourse(courseId);
    await page.getByText(`${testedTopics.length} of ${topics.length} topics complete`, { exact: true }).waitFor({ timeout: 60000 });
    await page.getByLabel(`${totalXp} experience points`, { exact: true }).waitFor();
    console.log(`Sign-out and sign-in preserved ${totalXp} XP and ${testedTopics.length} completed topics.`);
    await page.getByRole('button', { name: 'Account', exact: true }).click();
    if (await soundSwitch.isChecked() === muteEffects) throw new Error('Sound preference must survive sign-out and sign-in.');
    await page.getByRole('button', { name: 'Close account', exact: true }).click();
    console.log(JSON.stringify({ text: await page.locator('body').innerText(), errors, blocked }));
    await page.screenshot({ path: `outputs/browser-smoke/core-loop-${courseId}.png`, fullPage: true });
    if (errors.length || blocked.length) throw new Error('Browser errors or production request attempted');
  } catch (error) {
    if (page) {
      console.error(JSON.stringify({
        stage: 'failure', errors, networkFailures,
        pendingRequests: [...pendingRequests.values()],
        document: await page.evaluate(() => ({
          readyState: document.readyState,
          rootChildren: document.getElementById('root')?.childElementCount,
          progressIndicators: document.querySelectorAll('[role="progressbar"]').length,
          fontStatus: document.fonts.status,
        })).catch(() => null),
        text: await page.locator('body').innerText().catch(() => ''),
      }));
      await page.screenshot({ path: `outputs/browser-smoke/failure-${courseId}.png` }).catch(() => {});
    }
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
