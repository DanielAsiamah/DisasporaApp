const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('the white MVP shell requests a light system appearance with a dark status bar', () => {
  const appConfig = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  const appSource = fs.readFileSync(path.join(root, 'App.js'), 'utf8');

  assert.equal(appConfig.expo.userInterfaceStyle, 'light');
  assert.match(appSource, /import\s+\{\s*StatusBar\s*\}\s+from\s+['"]expo-status-bar['"]/);
  assert.match(appSource, /<StatusBar\s+style=['"]dark['"]\s*\/>/);
});

test('the Learn hero uses crafted field-note motifs instead of decorative clouds', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /styles\.heroSun/);
  assert.match(source, /styles\.heroStamp/);
  assert.match(source, /styles\.heroRule/);
  assert.doesNotMatch(source, /function Cloud\(/);
  assert.doesNotMatch(source, /<Cloud\b/);
});

test('leaderboard podium uses animated guide characters on tiered podium blocks while rank rows keep contained PNG avatars', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /function Leaderboard\(\{\s*profile,\s*reducedMotion\s*\}\)/);
  assert.match(source, /<BreathingGuide[^>]+accessible=\{false\}[^>]+name=\{entry\.guide\}[^>]+reducedMotion=\{reducedMotion\}[^>]+style=\{styles\.podiumGuide\}/s);
  assert.match(source, /styles\.podiumTierFirst/);
  assert.match(source, /styles\.podiumTierSecond/);
  assert.match(source, /styles\.podiumTierThird/);
  assert.match(source, /<Image\s+accessible=\{false\}\s+resizeMode=['"]contain['"]\s+source=\{guideArt\[entry\.guide\]\}\s+style=\{styles\.rankAvatar\}\s*\/>/s);
});

test('leaderboard rankings below the podium live in their own card with a section title and supportive copy', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /<View style=\{styles\.rankCard\}>[\s\S]*?<Text accessibilityRole=['"]header['"] style=\{styles\.rankCardTitle\}>Your position<\/Text>[\s\S]*?<Text style=\{styles\.rankCardBody\}>\{progressCopy\}<\/Text>[\s\S]*?<View style=\{styles\.rankList\}>/s);
  assert.match(source, /rankCard:\s*\{[^}]*backgroundColor:\s*['"]#FFF9ED['"]/s);
  assert.match(source, /rankCard:\s*\{[^}]*borderRadius:\s*2\d/s);
  assert.match(source, /rankCard:\s*\{[^}]*padding:\s*1\d/s);
  assert.match(source, /rankCardTitle:\s*\{/);
  assert.match(source, /rankCardBody:\s*\{/);
});

test('leaderboard uses live entries and exposes membership and connection states', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /buildLiveLeaderboard\(entries, user\?\.uid\)/);
  assert.doesNotMatch(source, /\[learner,\s*600/);
  assert.doesNotMatch(source, /name === learner/);
  assert.match(source, /Diaspora League/);
  assert.doesNotMatch(source, /example practice opponents/);
  assert.match(source, /subscribeLeaderboard\(/);
  assert.match(source, /Join leaderboard/);
  assert.match(source, /Leave leaderboard/);
  assert.match(source, /Retry connection/);
  assert.match(source, /Unranked/);
  assert.match(source, /leaderboardSummaryRow:\s*\{/);
  assert.match(source, /leaderboardSummaryPill:\s*\{/);
  assert.match(source, /leaderboardSummaryLabel:\s*\{/);
  assert.match(source, /leaderboardSummaryValue:\s*\{/);
});

test('leaderboard entries expose rank, name, XP, and current-user context as one accessible item', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /key=\{entry\.id\}/);
  assert.match(source, /accessible\s+accessibilityLabel=\{formatLeaderboardEntryAccessibilityLabel\(entry\)\}/);
  assert.match(source, /entry\.isCurrentUser && styles\.rankRowYou/);
  assert.match(source, /showsVerticalScrollIndicator=\{false\}/);
});

test('the Learn screen keeps the final topic row clear of the fixed bottom tab bar on phone screens', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /learnContent:\s*\{\s*paddingBottom:\s*(?:12\d|1[3-9]\d|[2-9]\d{2,})\s*\}/s);
});

test('hero guide uses slow intentional motion without ambient cloud loops', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /function ChapterHero\([^)]*reducedMotion/);
  assert.match(source, /Animated\.loop\(Animated\.sequence/);
  assert.doesNotMatch(source, /CLOUD_/);
});

test('lesson prompts render inside a dedicated learning card with helper copy and inline audio controls', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /function getExerciseHelperText\(exercise\)/);
  assert.match(source, /<View style=\{styles\.promptCard\}>[\s\S]*?<Text style=\{styles\.prompt\}>\{exercise\?\.prompt\}<\/Text>[\s\S]*?<AudioControls/s);
  assert.match(source, /<Text style=\{styles\.promptHelper\}>\{getExerciseHelperText\(exercise\)\}<\/Text>/);
  assert.match(source, /promptCard:\s*\{/);
  assert.match(source, /promptHelper:\s*\{/);
});

test('vocabulary study cards compact their artwork and type on short phones', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /useWindowDimensions/);
  assert.match(source, /const compactStudyCard = height <= 600/);
  assert.match(source, /compact=\{compactStudyCard\}/);
  assert.match(source, /compact && styles\.studyCardCompact/);
  assert.match(source, /compact && styles\.studyImageCompact/);
  assert.match(source, /compact && styles\.studyWordCompact/);
  assert.match(source, /compact && styles\.studyMeaningCompact/);
  assert.match(source, /compact && styles\.studyPronunciationCompact/);
});

test('leaderboard podium uses warm graphic shapes rather than the removed cloud treatment', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /styles\.podiumSun/);
  assert.doesNotMatch(source, /<Cloud\b/);
});

test('review and challenge topics get their own Learn-grid treatment instead of looking like generic numbered lessons', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /function getTopicDisplayGlyph\(topic\)/);
  assert.match(source, /function getTopicBadgeLabel\(topic\)/);
  assert.match(source, /topic\.type === ['"]review['"]/);
  assert.match(source, /topic\.type === ['"]challenge['"]/);
  assert.match(source, /const topicGlyph = getTopicDisplayGlyph\(topic\)/);
  assert.match(source, /const topicBadgeLabel = getTopicBadgeLabel\(topic\)/);
  assert.match(source, /isLocked \? \(<Ionicons accessible=\{false\} color=['"]#91A1AC['"] name=['"]lock-closed['"] size=\{21\} \/>\) : \(<Text style=\{styles\.topicIcon\}>\{isComplete \? ['"]✓['"] : topicGlyph\}<\/Text>\)/);
  assert.match(source, /topicBadgeLabel \? <Text style=\{styles\.topicBadge\}>\{topicBadgeLabel\}<\/Text> : null/);
  assert.match(source, /topicBadge:\s*\{/);
});

test('the Learn topic grid uses centered spacing with enough width and bottom padding for tidy phone rows', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /topicGrid:\s*\{[^}]*justifyContent:\s*['"]space-evenly['"]/s);
  assert.match(source, /topicGrid:\s*\{[^}]*paddingBottom:\s*2\d/s);
  assert.match(source, /topicWrap:\s*\{[^}]*width:\s*['"]30%['"]/s);
  assert.match(source, /topicWrap:\s*\{[^}]*marginBottom:\s*2\d/s);
});

test('the Learn chapter header summarizes real progress and the next topic above the grid', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /const \{ buildCoreLoopViewModel \} = require\(['"]\.\.\/lessonExperience\/coreLoopPresentation\.cjs['"]\)/);
  assert.match(source, /const coreLoopView = useMemo\(\(\) => buildCoreLoopViewModel\(\{/);
  assert.match(source, /const completedTopicCount = coreLoopView\.progress\.completed/);
  assert.match(source, /const nextUpTopic = topicStates\.find\(\(topic\) => topic\.state === ['"]active['"]\) \|\| null/);
  assert.match(source, /const chapterProgressLabel = !progressReady[\s\S]*?`\$\{coreLoopView\.progress\.completed\} of \$\{coreLoopView\.progress\.total\} topics complete`/);
  assert.match(source, /const nextUpLabel = !progressReady[\s\S]*?completedTopicCount >= topicStates\.length[\s\S]*?completionLabel[\s\S]*?`Next up: \$\{nextUpTopic\?\.title \|\| ['"]Getting Started['"]\}`/);
  assert.match(source, /accessibilityLabel=\{`Course progress \$\{coreLoopView\.progress\.percent\} percent`\}/);
  assert.match(source, /<View style=\{styles\.chapterSummaryRow\}>[\s\S]*?<Text style=\{styles\.chapterSummaryText\}>\{chapterProgressLabel\}<\/Text>[\s\S]*?<Text style=\{styles\.chapterSummaryText\}>\{nextUpLabel\}<\/Text>/s);
  assert.match(source, /chapterSummaryRow:\s*\{/);
  assert.match(source, /chapterSummaryPill:\s*\{/);
  assert.match(source, /chapterSummaryText:\s*\{/);
});

test('the Learn chapter section sits in a floating cream card that overlaps the hero instead of merging flatly into the page', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /<View style=\{styles\.chapterCard\}>[\s\S]*?<View style=\{styles\.chapterHeader\}>/s);
  assert.match(source, /chapterCard:\s*\{[^}]*backgroundColor:\s*['"]#FFF9ED['"]/s);
  assert.match(source, /chapterCard:\s*\{[^}]*borderTopLeftRadius:\s*3\d/s);
  assert.match(source, /chapterCard:\s*\{[^}]*borderTopRightRadius:\s*3\d/s);
  assert.match(source, /chapterCard:\s*\{[^}]*marginTop:\s*-?[2-9]\d/s);
  assert.match(source, /chapterCard:\s*\{[^}]*paddingTop:\s*2\d/s);
  assert.match(source, /chapterHeader:\s*\{[^}]*paddingHorizontal:\s*20/s);
});

test('the lesson completion screen names the unlocked next topic instead of using only generic copy', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /const courseTopics = useMemo\(\(\) => \(/);
  assert.match(source, /const curriculum = getRuntimeCurriculum\(runtimeCourseId\)/);
  assert.match(source, /curriculum\.topics/);
  assert.match(source, /const nextTopic = useMemo\(\(\) => \{/);
  assert.match(source, /topic\?\.isAdaptiveReview && topic\?\.nextTopicId[\s\S]*?candidate\.id === topic\.nextTopicId/s);
  assert.match(source, /candidate\.order === \(topic\?\.order \?\? 0\) \+ 1/);
  assert.match(source, /`You finished \$\{topic\.title\}\. Next up: \$\{nextTopic\.title\}\.`/);
  assert.match(source, /`You finished \$\{topic\.title\} and completed this chapter\.`/);
  assert.match(source, /nextTopic \? <View style=\{styles\.completeNextPill\}><Text style=\{styles\.completeNextPillText\}>Next up: \{nextTopic\.title\}<\/Text><\/View> : null/);
  assert.match(source, /completeNextPill:\s*\{/);
  assert.match(source, /completeNextPillText:\s*\{/);
});

test('the lesson completion screen can launch the next unlocked topic directly from its completion card', () => {
  const modalSource = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');
  const homeSource = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(modalSource, /export default function PatoisLessonModal\(\{[\s\S]*onAdvance[\s\S]*topic,\s*visible\s*\}\)/);
  assert.match(modalSource, /<View style=\{styles\.completeActions\}>/);
  assert.match(modalSource, /nextTopic \? \([\s\S]*?<Pressable[\s\S]*?accessibilityLabel=\{`Start next topic: \$\{nextTopic\.title\}`\}[\s\S]*?onPress=\{\(\) => onAdvance\?\.\(nextTopic\)\}[\s\S]*?style=\{styles\.primaryButton\}[\s\S]*?<Text style=\{styles\.primaryButtonText\}>START NEXT TOPIC<\/Text>[\s\S]*?<\/Pressable>[\s\S]*?\) : null/s);
  assert.match(modalSource, /const completionBackButtonStyle = nextTopic \? styles\.secondaryButton : styles\.primaryButton/);
  assert.match(modalSource, /const completionBackButtonTextStyle = nextTopic \? styles\.secondaryButtonText : styles\.primaryButtonText/);
  assert.match(modalSource, /<Pressable[\s\S]*?accessibilityLabel=['"]Back to chapter['"][\s\S]*?onPress=\{closeLesson\}[\s\S]*?style=\{completionBackButtonStyle\}[\s\S]*?<Text style=\{completionBackButtonTextStyle\}>BACK TO CHAPTER<\/Text>[\s\S]*?<\/Pressable>/s);
  assert.match(modalSource, /completeActions:\s*\{/);
  assert.match(modalSource, /secondaryButton:\s*\{/);
  assert.match(modalSource, /secondaryButtonText:\s*\{/);
  assert.match(homeSource, /const openTopic = useCallback\(\(topic\) => \{[\s\S]*exerciseOverrides: topic\.exerciseOverrides \|\| exercisesByTopic\.get\(topic\.id\)[\s\S]*\}, \[exercisesByTopic\]\)/);
  assert.match(homeSource, /<PatoisLessonModal[\s\S]*onAdvance=\{openTopic\}[\s\S]*visible=\{Boolean\(activeTopic\) && progressReady\}/);
});

test('the lesson completion screen scrolls safely on short phones while preserving a centered celebration card', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /<ScrollView contentContainerStyle=\{styles\.completeScrollContent\} showsVerticalScrollIndicator=\{false\} style=\{styles\.completeScroll\}>[\s\S]*?<View style=\{styles\.completeScreen\}>[\s\S]*?<Text style=\{styles\.completeTitle\}>\{completionTitle\}<\/Text>[\s\S]*?<View style=\{styles\.completeActions\}>/s);
  assert.match(source, /completeScroll:\s*\{[^}]*flex:\s*1/s);
  assert.match(source, /completeScrollContent:\s*\{[^}]*flexGrow:\s*1[^}]*justifyContent:\s*['"]center['"]/s);
  assert.match(source, /completeScreen:\s*\{[^}]*paddingBottom:\s*(?:2[4-9]|[3-9]\d)/s);
});

test('review and challenge lessons carry their own mode label and completion title inside the modal', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /function getTopicModeLabel\(topic\)/);
  assert.match(source, /topic\.type === ['"]review['"]/);
  assert.match(source, /topic\.type === ['"]challenge['"]/);
  assert.match(source, /const topicModeLabel = getTopicModeLabel\(topic\)/);
  assert.match(source, /const completionTitle = topic\.type === ['"]challenge['"] \? ['"]Challenge complete!['"] : topic\.type === ['"]review['"] \? ['"]Review complete!['"] : ['"]Topic complete!['"]/);
  assert.match(source, /<View style=\{styles\.topicModePill\}><Text style=\{styles\.topicModePillText\}>\{topicModeLabel\}<\/Text><\/View>/);
  assert.match(source, /<Text style=\{styles\.completeTitle\}>\{completionTitle\}<\/Text>/);
  assert.match(source, /topicModePill:\s*\{/);
  assert.match(source, /topicModePillText:\s*\{/);
});

test('the lesson modal keeps the current topic title visible above every exercise prompt', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /<Text style=\{styles\.topicTitle\}>\{topic\.title\}<\/Text>/);
  assert.match(source, /topicTitle:\s*\{/);
});

test('the lesson modal adds a compact summary row so learners can see the current step and exercise mode at a glance', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /const currentStepLabel = isMistakePractice/);
  assert.match(source, /`RECALL \$\{index - exercises.length \+ 1\} OF \$\{reviewExercises.length\}`/);
  assert.match(source, /`STEP \$\{Math\.min\(index \+ 1, exercises\.length\)\} OF \$\{exercises\.length\}`/);
  assert.match(source, /const currentExerciseLabel = exercise\?\.title \|\| ['"]Lesson step['"]/);
  assert.match(source, /<View style=\{styles\.lessonSummaryRow\}>[\s\S]*?<View style=\{styles\.lessonSummaryPill\}>[\s\S]*?<Text style=\{styles\.lessonSummaryLabel\}>\{currentStepLabel\}<\/Text>[\s\S]*?<\/View>[\s\S]*?<View style=\{styles\.lessonSummaryPill\}>[\s\S]*?<Text style=\{styles\.lessonSummaryValue\}>\{currentExerciseLabel\}<\/Text>[\s\S]*?<\/View>/s);
  assert.match(source, /lessonSummaryRow:\s*\{/);
  assert.match(source, /lessonSummaryPill:\s*\{/);
  assert.match(source, /lessonSummaryLabel:\s*\{/);
  assert.match(source, /lessonSummaryValue:\s*\{/);
});

test('the lesson modal structures feedback into an outcome header and dedicated answer reveal card', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /const \{ buildLessonFeedbackModel \} = require\(['"]\.\.\/\.\.\/lessonExperience\/lessonFeedbackModel\.cjs['"]\)/);
  assert.match(source, /const feedbackModel = buildLessonFeedbackModel\(\{[\s\S]*?answerLabel: exerciseAnswerLabel,[\s\S]*?feedback,[\s\S]*?xpAwardStatus,[\s\S]*?\}\)/s);
  assert.match(source, /<View style=\{styles\.feedbackHeader\}>[\s\S]*?<Text style=\{styles\.feedbackEyebrow\}>\{feedback === ['"]correct['"] \? ['"]NICE WORK['"] : ['"]KEEP GOING['"]\}<\/Text>[\s\S]*?<Text style=\{styles\.feedbackTitle\}>\{feedbackModel\.title\}<\/Text>[\s\S]*?<\/View>/s);
  assert.match(source, /\{feedbackModel\.xpLabel \? \([\s\S]*?<Text style=\{styles\.feedbackXpPillText\}>\{feedbackModel\.xpLabel\}<\/Text>/s);
  assert.match(source, /\{feedbackModel\.message \? \([\s\S]*?<Text style=\{styles\.feedbackStatus\}>\{feedbackModel\.message\}<\/Text>/s);
  assert.match(source, /const exerciseAnswerLabel = getExerciseAnswerLabel\(exercise\)/);
  assert.match(source, /<View style=\{styles\.feedbackAnswerCard\}>[\s\S]*?<Text style=\{styles\.feedbackAnswerLabel\}>ANSWER<\/Text>[\s\S]*?<Text style=\{styles\.feedbackAnswer\}>\{feedbackModel\.answerLabel\}<\/Text>[\s\S]*?<\/View>/s);
  assert.match(source, /feedbackHeader:\s*\{/);
  assert.match(source, /feedbackEyebrow:\s*\{/);
  assert.match(source, /feedbackXpPill:\s*\{/);
  assert.match(source, /feedbackAnswerCard:\s*\{/);
  assert.match(source, /feedbackAnswerLabel:\s*\{/);
});

test('word-tray lessons add compact headers so learners can track progress and understand how to use the bank', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /response\.builtWords\.length === 1\s*\? '1 word placed'\s*: `\$\{response\.builtWords\.length\} words placed`/);
  assert.doesNotMatch(source, /\$\{exercise\.wordBank\.length\} words placed/);
  assert.match(source, /<View style=\{styles\.sectionHeader\}>[\s\S]*?<Text style=\{styles\.sectionLabel\}>YOUR ANSWER<\/Text>[\s\S]*?<Text style=\{styles\.sectionMeta\}>\{answerProgressLabel\}<\/Text>[\s\S]*?<\/View>/s);
  assert.match(source, /<Text style=\{styles\.sectionLabel\}>WORD BANK<\/Text>[\s\S]*?Tap a word to add it<\/Text>/);
  assert.match(source, /sectionHeader:\s*\{/);
  assert.match(source, /sectionMeta:\s*\{/);
});

test('matching lessons explain both columns, surface pair progress, and announce interaction state accessibly', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /const matchedPairCount = response\.matchedPairIds\.length/);
  assert.match(source, /const matchProgressLabel = `\$\{matchedPairCount\} \/ \$\{exercise\.pairs\.length\} pairs matched`/);
  assert.match(source, /<View style=\{styles\.matchHeader\}>[\s\S]*?<Text style=\{styles\.sectionLabel\}>MATCH THE PAIRS<\/Text>[\s\S]*?<Text style=\{styles\.sectionMeta\}>\{matchProgressLabel\}<\/Text>[\s\S]*?<\/View>/s);
  assert.match(source, /<Text style=\{styles\.matchColumnLabel\}>PHRASE<\/Text>[\s\S]*?\{column\(exercise\.leftItems, ['"]left['"]\)\}/s);
  assert.match(source, /<Text style=\{styles\.matchColumnLabel\}>MEANING<\/Text>[\s\S]*?\{column\(exercise\.rightItems, ['"]right['"]\)\}/s);
  assert.match(source, /const matchStateLabel = matched \? ['"]matched['"] : rejected \? ['"]incorrect match['"] : selected \? ['"]selected['"] : ['"]not selected['"]/);
  assert.match(source, /accessibilityLabel=\{`\$\{side === ['"]left['"] \? ['"]Phrase['"] : ['"]Meaning['"]\}: \$\{item\.value\}, \$\{matchStateLabel\}`\}/);
  assert.match(source, /accessibilityRole=['"]button['"]/);
  assert.match(source, /accessibilityState=\{\{ disabled: Boolean\(feedback\) \|\| matched, selected, checked: matched \}\}/);
  assert.match(source, /AccessibilityInfo\.announceForAccessibility\(matchMessage\)/);
  assert.match(source, /accessibilityLiveRegion=['"]polite['"][\s\S]*?style=\{\[styles\.matchMessage,/s);
  assert.match(source, /matchHeader:\s*\{/);
  assert.match(source, /matchColumnLabel:\s*\{/);
});

test('lesson prompts have a human guide and show vocabulary stages only when their course has artwork', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /function getExerciseVisualConceptId\(exercise\)/);
  assert.match(source, /exercise\?\.imageConceptId \|\| exercise\?\.conceptId \|\| exercise\?\.pairs\?\.\[0\]\?\.conceptId \|\| null/);
  assert.match(source, /const exerciseVisualConceptId = getExerciseVisualConceptId\(exercise\);/);
  assert.match(source, /!isMatch && !isImageChoice && !isMistakePractice && imageRegistry\[exerciseVisualConceptId\] \? <View style=\{styles\.scene\}>/);
  assert.match(source, /<BreathingVocabularyImage conceptId=\{exerciseVisualConceptId\}/);
  assert.match(source, /<BreathingGuidePortrait guideName=\{promptGuide\} reducedMotion=\{reducedMotion\} style=\{\[styles\.promptGuide, isMistakePractice && styles\.promptGuideRecall\]\} tone=['"]prompt['"]/);
  assert.match(source, /promptGuide:\s*\{[^}]*width:\s*(?:1\d\d|[2-9]\d\d)[^}]*height:\s*(?:1[3-9]\d|[2-9]\d\d)/s);
  assert.match(source, /LOOK • LISTEN • SPEAK/);
  assert.doesNotMatch(source, /<LessonClouds/);
});

test('wrong-answer feedback keeps the active human guide visible with the recovery message', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /feedbackModel\.guideTone !== ['"]none['"]/);
  assert.match(source, /<BreathingGuidePortrait[^>]+guideName=\{promptGuide\}[^>]+style=\{styles\.feedbackGuide\}/s);
  assert.match(source, /tone=\{feedbackModel\.guideTone\}/);
});

test('the Learn shell surfaces the active topic in a dedicated current-focus card above the grid', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /function getTopicFocusDescription\(topic\)/);
  assert.match(source, /const activeLearnTopic = \(hasAdaptiveReview \? adaptiveReviewTopic : null\)[\s\S]*?\|\| topicStates\.find\(\(topic\) => topic\.id === coreLoopView\.activeCard\?\.id\)[\s\S]*?\|\| topicStates\.find\(\(topic\) => topic\.state === ['"]active['"]\)[\s\S]*?\|\| topicStates\[0\][\s\S]*?\|\| null/s);
  assert.match(source, /<Pressable\s+accessibilityHint=\{currentFocusHint\}[\s\S]*?disabled=\{!progressReady \|\| !activeLearnTopic\}[\s\S]*?onPress=\{\(\) => progressReady && activeLearnTopic && openTopic\(activeLearnTopic\)\}[\s\S]*?style=\{styles\.currentFocusCard\}\s*>/s);
  assert.match(source, /<Text style=\{styles\.currentFocusEyebrow\}>CURRENT FOCUS<\/Text>/);
  assert.match(source, /<Text style=\{styles\.currentFocusTitle\}>\{currentFocusTitle\}<\/Text>/);
  assert.match(source, /<Text style=\{styles\.currentFocusBody\}>\{currentFocusBody\}<\/Text>/);
  assert.match(source, /currentFocusCard:\s*\{/);
  assert.match(source, /currentFocusEyebrow:\s*\{/);
  assert.match(source, /currentFocusTitle:\s*\{/);
  assert.match(source, /currentFocusBody:\s*\{/);
});

test('the current-focus card spells out lesson position and a continue cue for the active topic', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /const activeTopicIndex = activeLearnTopic \? topicStates\.findIndex\(\(topic\) => topic\.id === activeLearnTopic\.id\) \+ 1 : 1/);
  assert.match(source, /<View style=\{styles\.currentFocusFooter\}>/);
  assert.match(source, /<Text style=\{styles\.currentFocusMeta\}>\{currentFocusMetaLabel\}<\/Text>/);
  assert.match(source, /<Text style=\{styles\.currentFocusCta\}>\{currentFocusCtaLabel\}<\/Text>/);
  assert.match(source, /currentFocusFooter:\s*\{/);
  assert.match(source, /currentFocusMeta:\s*\{/);
  assert.match(source, /currentFocusCta:\s*\{/);
});

test('the current-focus card switches to a chapter-complete state instead of pretending there is another active lesson', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /const chapterComplete = coreLoopView\.chapterComplete/);
  assert.match(source, /const completionLabel = hasMorePlannedLessons \? 'Available drafts complete' : 'Chapter complete'/);
  assert.match(source, /const currentFocusTitle = !progressReady[\s\S]*?chapterComplete \? completionLabel : activeLearnTopic\?\.title \|\| ['"]Getting Started['"]/);
  assert.match(source, /const currentFocusBody = !progressReady[\s\S]*?chapterComplete \? hasMorePlannedLessons[\s\S]*?You finished the available drafts[\s\S]*?getTopicFocusDescription\(activeLearnTopic\)/);
  assert.match(source, /const currentFocusMetaLabel = !progressReady[\s\S]*?chapterComplete \? `\$\{coreLoopView\.progress\.total\} topics complete` : `\$\{coreLoopView\.activeCard\?\.modeLabel \|\| ['"]Lesson['"]\} \$\{activeTopicIndex\} of \$\{topicStates\.length\}`/);
  assert.match(source, /const currentFocusHint = !progressReady[\s\S]*?chapterComplete[\s\S]*?`Opens \$\{activeLearnTopic\?\.title \|\| ['"]the first topic['"]\} for review`[\s\S]*?: ['"]Opens your current lesson['"]/s);
  assert.match(source, /const currentFocusCtaLabel = !progressReady[\s\S]*?`\$\{coreLoopView\.activeCard\?\.ctaLabel \|\| ['"]Start lesson['"]\} →`/s);
  assert.match(source, /<Text style=\{styles\.currentFocusTitle\}>\{currentFocusTitle\}<\/Text>/);
  assert.match(source, /<Text style=\{styles\.currentFocusBody\}>\{currentFocusBody\}<\/Text>/);
  assert.match(source, /<Text style=\{styles\.currentFocusMeta\}>\{currentFocusMetaLabel\}<\/Text>/);
  assert.match(source, /<Text style=\{styles\.currentFocusCta\}>\{currentFocusCtaLabel\}<\/Text>/);
});

test('Learn topics, current focus, and bottom tabs expose clear accessible roles and states', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /<Text accessibilityRole=['"]header['"] style=\{styles\.chapterTitle\}>/);
  assert.match(source, /const topicStateLabel = !progressReady \? ['"]progress loading['"] : isLocked \? ['"]locked['"] : isComplete \? ['"]completed['"] : ['"]ready to learn['"]/);
  assert.match(source, /accessibilityLabel=\{`\$\{topic\.title\}, \$\{topicStateLabel\}`\}/);
  assert.match(source, /accessibilityRole=['"]button['"][\s\S]*?accessibilityState=\{\{ disabled: interactionDisabled, selected: isActive \}\}/s);
  assert.match(source, /accessibilityLabel=\{`\$\{currentFocusTitle\}\. \$\{currentFocusMetaLabel\}`\}/);
  assert.match(source, /accessibilityHint=\{currentFocusHint\}[\s\S]*?accessibilityLabel=\{`\$\{currentFocusTitle\}\. \$\{currentFocusMetaLabel\}`\}[\s\S]*?accessibilityRole=['"]button['"][\s\S]*?accessibilityState=\{\{ disabled: !progressReady \|\| !activeLearnTopic \}\}/s);
  assert.match(source, /visibleTabs\.map\(\(\{ activeIcon, icon, id, label \}, index\) => \(/);
  assert.match(source, /accessibilityLabel=\{`\$\{label\}, \$\{index \+ 1\} of \$\{visibleTabs\.length\}, main navigation`\}/);
  assert.match(source, /accessibilityRole=['"]tab['"][\s\S]*?accessibilityState=\{\{ selected: activeTab === id \}\}/s);
  assert.match(source, /tabButton:\s*\{[^}]*minHeight:\s*(?:4[8-9]|[5-9]\d)/s);
});

test('Learn, Progress, and Leaderboard use responsive vector icons and compact-phone podium sizing', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /import\s+Ionicons\s+from\s+['"]@expo\/vector-icons\/Ionicons['"]/);
  assert.match(source, /<Text accessible accessibilityLabel=\{streakPresentation\.accessibilityLabel\} accessibilityRole=['"]header['"]/);
  assert.match(source, /getLearningProgressPresentation\(\{ ready: progressReady, completed: completedTopicCount, total: topicStates\.length, hasMorePlannedLessons \}\)/);
  assert.match(source, /getStreakPresentation\(\{ streak: profile\?\.streak, dailyGoalMinutes: profile\?\.dailyGoalMinutes \}\)/);
  assert.match(source, /\{streakPresentation\.countLabel\}/);
  assert.match(source, /accessibilityLabel=\{`\$\{profile\?\.xp \|\| 0\} experience points`\}/);
  assert.match(source, /name=\{activeTab === id \? activeIcon : icon\}/);
  assert.match(source, /<Text numberOfLines=\{1\} style=\{styles\.podiumName\}>\{entry\.name\}<\/Text>/);
  assert.match(source, /podiumGuide:\s*\{[^}]*aspectRatio:\s*1[^}]*maxWidth:\s*96[^}]*width:\s*['"]100%['"]/s);
});

test('Progress presents honest achievements as accessible original badge cards', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/ProgressDashboard.js'), 'utf8');

  assert.match(source, /ACHIEVEMENTS/);
  assert.match(source, /presentation\.achievements\.map\(\(achievement\)/);
  assert.match(source, /accessibilityLabel=\{`\$\{achievement\.label\}, \$\{achievement\.state\}\. \$\{achievement\.progressLabel\}`\}/);
  assert.match(source, /accessibilityState=\{\{ disabled: achievement\.state !== ['"]unlocked['"] \}\}/);
  assert.match(source, /styles\.achievementBadge/);
  assert.match(source, /styles\.achievementFacet/);
  assert.doesNotMatch(source, /name=['"]trophy(?:-outline)?['"]/);
});

test('lesson completion saves a retryable daily streak without blocking topic progress', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');
  const completeBlock = source.slice(
    source.indexOf('const completeTopic = useCallback'),
    source.indexOf('const recordLessonMistake = useCallback')
  );

  assert.match(source, /recordDailyLearning/);
  assert.match(source, /const saveDailyStreak = useCallback/);
  assert.match(completeBlock, /saveDailyStreak\(\)/);
  assert.match(completeBlock, /setProgressSnapshot/);
  assert.match(source, /Your lesson progress is safe, but the daily streak could not sync\./);
  assert.match(source, /Retry streak save/);
  assert.match(source, /onPress=\{saveDailyStreak\}/);
});

test('the MVP Learn loop presents persisted recoverable hearts without a paywall', () => {
  const homeSource = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');
  const modalSource = fs.readFileSync(path.join(root, 'src/components/OutOfHeartsModal.js'), 'utf8');
  const heartsSource = fs.readFileSync(path.join(root, 'src/components/HeartsBar.js'), 'utf8');

  assert.match(homeSource, /import \{ useGame \} from ['"]\.\.\/context\/GameContext['"]/);
  assert.match(homeSource, /const game = useGame\(\)/);
  assert.match(homeSource, /buildHeartsPresentation\(game\)/);
  assert.match(homeSource, /accessibilityLabel=\{heartsPresentation\.accessibilityLabel\}[\s\S]*?name=['"]heart['"][\s\S]*?\{heartsPresentation\.countLabel\}/s);
  assert.match(homeSource, /<PatoisLessonModal[\s\S]*heartsPresentation=\{heartsPresentation\}[\s\S]*onCloseOutOfHearts=\{game\.closeOutOfHearts\}[\s\S]*onRefillHearts=\{game\.refillHearts\}[\s\S]*onWrongAnswer=\{game\.loseHeart\}[\s\S]*showOutOfHearts=\{game\.showOutOfHearts\}[\s\S]*timeUntilNextHeartMs=\{game\.timeUntilNextHeartMs\}/s);
  assert.match(modalSource, /embedded \? content : \([\s\S]*<Modal[\s\S]*onRequestClose=\{onClose\}/s);
  assert.match(modalSource, /onRequestClose=\{onClose\}/);
  assert.match(modalSource, /accessibilityViewIsModal/);
  assert.match(modalSource, /Beta refill · No charge during early access/);
  assert.match(modalSource, /CURRENT BALANCE/);
  assert.match(modalSource, /0 hearts ready/);
  assert.match(modalSource, /Refill to 5 hearts/);
  assert.doesNotMatch(modalSource, /5 fresh tries/);
  assert.doesNotMatch(modalSource, /purchase|subscribe|payment|checkout/i);
  assert.match(heartsSource, /Ionicons/);
  assert.doesNotMatch(heartsSource, /\u2764|\ud83e|❤️|🩶/);
  assert.match(modalSource, /name=['"]heart['"]/);
  assert.doesNotMatch(modalSource, /💔/);
});

test('the local browser journey proves beginner grace and stable heart use across retry', () => {
  const verifierSource = fs.readFileSync(path.join(root, 'scripts/verify-local-core-loop.cjs'), 'utf8');

  assert.match(verifierSource, /const initialHeartLabel = ['"]5 of 5 hearts remaining['"]/);
  assert.match(verifierSource, /const heartLabelPattern = expected => new RegExp/);
  assert.match(verifierSource, /page\.getByLabel\(heartLabelPattern\(expected\)\)/);
  assert.match(verifierSource, /await page\.getByLabel\(initialHeartLabel,[\s\S]*?\.waitFor\(\)/s);
  assert.match(verifierSource, /const expectedHeartsAfterWrong = topicIndex === 0 \? 5 : 4/);
  assert.match(verifierSource, /await page\.getByRole\(['"]button['"], \{ name: ['"]Check answer['"][\s\S]*?await currentHeartCount\(expectedHeartsAfterWrong\)[\s\S]*?name: ['"]Try again['"][\s\S]*?await currentHeartCount\(expectedHeartsAfterWrong\)/s);
  assert.match(verifierSource, /async function refillHeartsIfEmpty\(\)[\s\S]*?name: ['"]Refill to 5 hearts['"][\s\S]*?await currentHeartCount\(5\)/s);
});

test('the first lesson uses beginner grace without disabling wrong-answer feedback', () => {
  const homeSource = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');
  const modalSource = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(homeSource, /const mistakeProtection = game\.capabilities\.familyModeEnabled[\s\S]*?activeTopic\?\.order === 1 && !activeTopic\?\.isAdaptiveReview[\s\S]*?['"]beginner-grace['"][\s\S]*?['"]standard['"]/);
  assert.match(homeSource, /<PatoisLessonModal[\s\S]*mistakeProtection=\{mistakeProtection\}/);
  assert.match(modalSource, /const spendsHearts = mistakeProtection !== ['"]beginner-grace['"]/);
  assert.match(modalSource, /if \(spendsHearts\) onWrongAnswer\?\.\(\)/);
  assert.match(modalSource, /playLessonHaptic\(\{ event: ['"]answer-checked['"], correct \}\)/);
  assert.match(modalSource, /feedback === ['"]correct['"] \? styles\.feedbackCorrect : styles\.feedbackWrong/);
});

test('mistake recall stays compact and does not reveal the translation hint', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /style=\{\[styles\.promptConversation, isMistakePractice && styles\.promptConversationRecall\]\}/);
  assert.match(source, /style=\{\[styles\.promptGuide, isMistakePractice && styles\.promptGuideRecall\]\}/);
  assert.match(source, /\{!isMistakePractice \? <PhraseWordHint exercise=\{exercise\} courseId=\{runtimeCourseId\} key=\{exercise\?\.id\} \/> : null\}/);
  assert.match(source, /promptGuideRecall:\s*\{[^}]*height:\s*(?:[6-9]\d|1[01]\d)[^}]*width:\s*(?:[6-9]\d|1[01]\d)/s);
});

test('loading progress stays visually neutral and small labels use accessible text tokens', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /const SKY_TEXT = ['"]#245F55['"]/);
  assert.match(source, /const MUTED = ['"]#65716C['"]/);
  assert.match(source, /const INACTIVE_TEXT = ['"]#65716C['"]/);
  assert.match(source, /const isActive = progressReady && topic\.state === ['"]active['"]/);
  assert.match(source, /const isLoading = !progressReady/);
  assert.match(source, /if \(!isActive \|\| reducedMotion\)/);
  assert.match(source, /isActive && styles\.topicCircleActive/);
  assert.match(source, /isLoading && styles\.topicCircleLoading/);
  assert.match(source, /isLoading \? \(<Ionicons[^>]*name=['"]ellipsis-horizontal['"]/s);
  assert.match(source, /const chapterProgressLabel = !progressReady\s*\? ['"]Loading saved progress['"]/s);
  assert.match(source, /const currentFocusTitle = !progressReady\s*\? ['"]Loading your learning path['"]/s);
  assert.match(source, /topicLabelActive:\s*\{\s*color:\s*SKY_TEXT/);
  assert.match(source, /topicIcon:\s*\{\s*color:\s*NAVY/);
  assert.match(source, /tabActive:\s*\{\s*color:\s*SKY_TEXT/);
  assert.match(source, /leaderboardSummaryLabel:\s*\{\s*color:\s*SKY_TEXT/);
  assert.doesNotMatch(source, /color=\{activeTab === id \? SKY_TEXT : ['"]#8294A2['"]\}/);
  assert.match(source, /color=\{activeTab === id \? SKY_TEXT : INACTIVE_TEXT\}/);
});

test('current-focus footer wraps and shrinks on compact phones', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/MvpHomeScreen.js'), 'utf8');

  assert.match(source, /currentFocusFooter:\s*\{[^}]*flexWrap:\s*['"]wrap['"][^}]*gap:\s*8/s);
  assert.match(source, /currentFocusMeta:\s*\{[^}]*flexShrink:\s*1/s);
  assert.match(source, /currentFocusCta:\s*\{[^}]*flexShrink:\s*1/s);
});

test('lesson summary pills wrap instead of overflowing compact phones', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mvp/PatoisLessonModal.js'), 'utf8');

  assert.match(source, /lessonSummaryRow:\s*\{[^}]*flexWrap:\s*['"]wrap['"]/s);
  assert.match(source, /lessonSummaryPill:\s*\{[^}]*flexShrink:\s*1/s);
  assert.match(source, /lessonSummaryValue:\s*\{[^}]*flexShrink:\s*1/s);
});
