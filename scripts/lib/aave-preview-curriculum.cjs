'use strict';

const normalize = value => String(value || '').normalize('NFC').trim();

function buildAavePreview(manifest, sourceRows) {
  if (manifest?.schemaVersion !== 1 || manifest?.reviewStatus !== 'needs-community-review') {
    throw new Error('AAVE preview requires schema 1 and pending community review.');
  }
  if (!Array.isArray(manifest.topics) || manifest.topics.length === 0) {
    throw new Error('AAVE preview requires at least one source-backed topic.');
  }

  const exactPairs = new Set();
  for (let index = 0; index < sourceRows.length - 1; index += 1) {
    const prompt = sourceRows[index];
    const response = sourceRows[index + 1];
    if (prompt.Front === prompt.Back && response.Front === response.Back) {
      exactPairs.add(`${normalize(prompt.Front)}\u001f${normalize(response.Front)}`);
    }
  }

  const seenIds = new Set();
  const topics = [];
  const concepts = [];
  const courseVocabulary = [];
  const lessonSteps = [];
  for (const [topicIndex, topic] of manifest.topics.entries()) {
    if (!topic.id || !topic.title || !Array.isArray(topic.items) || topic.items.length !== 3) {
      if (Array.isArray(topic?.items)) {
        throw new Error(`AAVE topic ${topic?.id || topicIndex} requires exactly three items.`);
      }
      throw new Error(`Invalid AAVE topic: ${topic?.id || topicIndex}`);
    }
    if (!['meaning', 'example'].includes(topic.buildMode)) {
      throw new Error(`Invalid AAVE build mode for ${topic.id}: ${topic.buildMode || 'missing'}`);
    }
    topics.push({
      courseId: 'aave',
      id: topic.id,
      title: topic.title,
      order: topicIndex + 1,
      type: 'lesson',
      unlockRequirement: topicIndex,
      guide: manifest.guideCast?.[topicIndex % manifest.guideCast.length] || 'Nia',
      conceptCount: topic.items.length,
    });

    const answers = topic.items.map(item => normalize(item.answer));
    const terms = topic.items.map(item => normalize(item.term));
    for (const [itemIndex, item] of topic.items.entries()) {
      if (!item.id || seenIds.has(item.id)) throw new Error(`Duplicate or missing AAVE item ID: ${item.id}`);
      seenIds.add(item.id);
      const sourcePrompt = normalize(item.sourcePrompt);
      const sourceResponse = normalize(item.sourceResponse);
      if (!exactPairs.has(`${sourcePrompt}\u001f${sourceResponse}`)) {
        throw new Error(`AAVE item is not traceable to an exact source pair: ${item.id}`);
      }
      const term = normalize(item.term);
      const answer = normalize(item.answer);
      const normalizedTerm = term.toLocaleLowerCase('en');
      if (!term || !answer
        || !sourcePrompt.toLocaleLowerCase('en').includes(normalizedTerm)
          && !sourceResponse.toLocaleLowerCase('en').includes(normalizedTerm)) {
        throw new Error(`AAVE item has no traceable study term: ${item.id}`);
      }
      concepts.push({ id: item.id, meaning: answer, topicId: topic.id, topicOrder: topicIndex + 1, order: itemIndex + 1 });
      courseVocabulary.push({
        courseId: 'aave',
        conceptId: item.id,
        localized: term,
        pronunciation: '',
        scriptAid: '',
        image: '',
        audio: '',
        voiceId: '',
        reviewStatus: manifest.reviewStatus,
        publicationState: 'unavailable',
        order: itemIndex + 1,
        source: { path: manifest.sourcePath, sha256: manifest.sourceSha256, prompt: sourcePrompt, response: sourceResponse },
      });
      const curatedDistractors = item.distractors?.map(normalize);
      if (curatedDistractors && (
        curatedDistractors.length < 2
        || curatedDistractors.some(value => !value || value === answer)
        || new Set(curatedDistractors).size !== curatedDistractors.length
      )) {
        throw new Error(`AAVE item has invalid curated distractors: ${item.id}`);
      }
      lessonSteps.push({
        courseId: 'aave',
        topicId: topic.id,
        id: `${topic.id}-meaning-${item.id}`,
        order: lessonSteps.filter(step => step.topicId === topic.id).length + 1,
        exerciseType: 'translate-to-meaning',
        prompt: normalize(item.prompt),
        answer,
        distractors: curatedDistractors || answers.filter(value => value !== answer),
        conceptId: item.id,
        conceptRefs: [item.id],
        voiceId: '',
        primary: true,
        publicationState: 'unavailable',
      });
    }
    lessonSteps.push({
      courseId: 'aave',
      topicId: topic.id,
      id: `${topic.id}-pairs`,
      order: topic.items.length + 1,
      exerciseType: 'match-pairs',
      prompt: topic.buildMode === 'example'
        ? 'Match each AAVE example to the meaning in the supplied notes.'
        : 'Match each AAVE study term to its source-backed meaning.',
      answer: '__matched__',
      distractors: [],
      conceptId: null,
      conceptRefs: topic.items.map(item => item.id),
      voiceId: '',
      primary: true,
      publicationState: 'unavailable',
    });
    const buildsExample = topic.buildMode === 'example';
    const buildItems = buildsExample ? topic.items.slice(0, 2) : topic.items.slice(1, 3);
    for (const [buildIndex, item] of buildItems.entries()) {
      lessonSteps.push({
        courseId: 'aave',
        topicId: topic.id,
        id: `${topic.id}-build-${item.id}`,
        order: topic.items.length + 2 + buildIndex,
        exerciseType: buildsExample ? 'sentence-build-target' : 'word-tray-meaning',
        prompt: buildsExample
          ? `Build the AAVE example for “${normalize(item.answer)}”.`
          : `Build the supplied meaning of “${normalize(item.term)}”.`,
        answer: normalize(buildsExample ? item.term : item.answer),
        distractors: buildsExample
          ? terms.filter(value => value !== normalize(item.term))
          : answers.filter(value => value !== normalize(item.answer)),
        conceptId: item.id,
        conceptRefs: [item.id],
        voiceId: '',
        primary: false,
        publicationState: 'unavailable',
      });
    }
  }

  return {
    courses: [{ id: 'aave', displayName: 'AAVE', baseLanguage: 'English', writingSystem: 'Latin', availability: 'unavailable' }],
    concepts,
    courseVocabulary,
    chapters: [{
      courseId: 'aave',
      id: 'aave-grammar',
      title: 'Grammar and Meaning',
      heroAsset: '',
      topicCount: topics.length,
      plannedTopicCount: topics.length,
      wordCount: concepts.length,
      publicationState: 'unavailable',
      coverageNote: `${topics.length} source-backed draft lessons. Community review and pronunciation audio are pending.`,
    }],
    topics,
    lessonSteps,
  };
}

module.exports = { buildAavePreview };
