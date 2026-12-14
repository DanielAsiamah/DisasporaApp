function normalizeAnswer(value, policy = {}) {
  let normalized = String(value ?? '')
    .normalize('NFKC')
    .replace(/[‘’ʼ]/g, "'");
  if (policy.foldDiacritics === true) {
    normalized = normalized.normalize('NFKD').replace(/\p{M}/gu, '').normalize('NFC');
  }
  return normalized
    .replace(/[.,!?;:…،؛؟]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isUnscoredExercise(exercise) {
  return exercise?.type === 'vocabulary-card';
}

function createExerciseResponse(exercise = {}) {
  if (exercise.type === 'match-pairs') {
    return { selectedMatch: null, matchedPairIds: [], rejectedMatchIds: [] };
  }
  if (exercise.type === 'sentence-build' || exercise.type === 'word-tray') {
    return { builtWords: [] };
  }
  return { selectedChoice: null };
}

function selectMatchItem(response, item) {
  const current = {
    selectedMatch: response?.selectedMatch || null,
    matchedPairIds: [...(response?.matchedPairIds || [])],
    rejectedMatchIds: [...(response?.rejectedMatchIds || [])],
  };
  if (!item || current.matchedPairIds.includes(item.pairId)) {
    return { response: current, status: 'ignored' };
  }
  if (!current.selectedMatch || current.selectedMatch.side === item.side) {
    return { response: { ...current, selectedMatch: item, rejectedMatchIds: [] }, status: 'selected' };
  }
  if (current.selectedMatch.pairId !== item.pairId) {
    return {
      response: { ...current, selectedMatch: null, rejectedMatchIds: [current.selectedMatch.id, item.id] },
      status: 'mismatch',
    };
  }
  return {
    response: {
      selectedMatch: null,
      matchedPairIds: [...new Set([...current.matchedPairIds, item.pairId])],
      rejectedMatchIds: [],
    },
    status: 'matched',
    matchedPairId: item.pairId,
  };
}

function toggleWordBankItem(response, item) {
  const builtWords = [...(response?.builtWords || [])];
  const tokenId = item?.id ?? (Number.isInteger(item?.index) ? `legacy-${item.index}` : null);
  if (!tokenId) return { ...response, builtWords };
  const existingIndex = builtWords.findIndex(({ id }) => id === tokenId);
  if (existingIndex >= 0) builtWords.splice(existingIndex, 1);
  else builtWords.push({ id: tokenId, value: item.value });
  return { ...response, builtWords };
}

function isResponseReady(exercise, response) {
  if (!exercise || !response || isUnscoredExercise(exercise)) return false;
  if (exercise.type === 'match-pairs') {
    return response.matchedPairIds.length === exercise.pairs.length;
  }
  if (exercise.type === 'sentence-build' || exercise.type === 'word-tray') {
    return response.builtWords.length > 0;
  }
  return Boolean(response.selectedChoice);
}

function evaluateExerciseResponse(exercise, response = {}) {
  if (!exercise || isUnscoredExercise(exercise)) return false;
  if (exercise.type === 'match-pairs') {
    const expected = new Set((exercise.pairs || []).map(({ conceptId }) => conceptId));
    const matched = new Set(response.matchedPairIds || []);
    return expected.size > 0 && expected.size === matched.size && [...expected].every((id) => matched.has(id));
  }
  if (exercise.type === 'sentence-build' || exercise.type === 'word-tray') {
    const answer = (response.builtWords || []).map(({ value }) => value).join(' ');
    return normalizeAnswer(answer, exercise.answerPolicy) === normalizeAnswer(exercise.answer, exercise.answerPolicy);
  }
  return normalizeAnswer(response.selectedChoice, exercise.answerPolicy) === normalizeAnswer(exercise.answer, exercise.answerPolicy);
}

module.exports = {
  createExerciseResponse,
  evaluateExerciseResponse,
  isUnscoredExercise,
  isResponseReady,
  normalizeAnswer,
  selectMatchItem,
  toggleWordBankItem,
};
