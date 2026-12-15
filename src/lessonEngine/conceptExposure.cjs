'use strict';

const EXPOSURE_SCHEMA_VERSION = 1;
const EXPOSURE_STAGES = Object.freeze(['unseen', 'introduced', 'practised', 'recall', 'review']);
const EVENT_TO_COUNTER = Object.freeze({
  introduced: 'introducedCount',
  practised: 'practisedCount',
  recall: 'recallCount',
  review: 'reviewCount',
});

const emptySnapshot = courseId => ({
  schemaVersion: EXPOSURE_SCHEMA_VERSION,
  courseId: String(courseId || '').trim(),
  concepts: {},
});

function normalizeEntry(value) {
  if (typeof value === 'string' && EXPOSURE_STAGES.includes(value)) value = { stage: value };
  const stage = EXPOSURE_STAGES.includes(value?.stage) ? value.stage : 'unseen';
  return {
    stage,
    introducedCount: Math.max(0, Number(value?.introducedCount) || 0),
    practisedCount: Math.max(0, Number(value?.practisedCount) || 0),
    recallCount: Math.max(0, Number(value?.recallCount) || 0),
    reviewCount: Math.max(0, Number(value?.reviewCount) || 0),
    updatedAt: Math.max(0, Number(value?.updatedAt) || 0),
  };
}

function migrateExposureSnapshot(snapshot, courseId) {
  const expectedCourseId = String(courseId || snapshot?.courseId || '').trim();
  const migrated = emptySnapshot(expectedCourseId);
  if (!snapshot || Array.isArray(snapshot)) return migrated;
  if (snapshot.schemaVersion != null && snapshot.schemaVersion !== EXPOSURE_SCHEMA_VERSION) {
    throw new Error(`Unsupported concept exposure schema: ${snapshot.schemaVersion}`);
  }
  if (snapshot.courseId && expectedCourseId && snapshot.courseId !== expectedCourseId) {
    throw new Error('Concept exposure course does not match the active course.');
  }
  if (!snapshot.concepts || typeof snapshot.concepts !== 'object' || Array.isArray(snapshot.concepts)) return migrated;
  migrated.concepts = Object.fromEntries(Object.entries(snapshot.concepts)
    .filter(([conceptId]) => conceptId.trim())
    .map(([conceptId, entry]) => [conceptId, normalizeEntry(entry)]));
  return migrated;
}

function advanceConceptExposure(snapshot, event) {
  const state = migrateExposureSnapshot(snapshot, snapshot?.courseId);
  const conceptId = String(event?.conceptId || '').trim();
  if (!conceptId) throw new Error('Concept exposure event requires a concept ID.');
  if (!EVENT_TO_COUNTER[event?.type]) throw new Error('Unknown concept exposure event.');
  const current = normalizeEntry(state.concepts[conceptId]);
  const requestedStage = EXPOSURE_STAGES.indexOf(event.type);
  const currentStage = EXPOSURE_STAGES.indexOf(current.stage);
  const counter = EVENT_TO_COUNTER[event.type];
  return {
    ...state,
    concepts: {
      ...state.concepts,
      [conceptId]: {
        ...current,
        stage: EXPOSURE_STAGES[Math.max(currentStage, requestedStage)],
        [counter]: current[counter] + 1,
        updatedAt: Math.max(current.updatedAt, Number(event.at) || Date.now()),
      },
    },
  };
}

function mergeExposureSnapshots(local, remote, courseId) {
  const left = migrateExposureSnapshot(local, courseId);
  const right = migrateExposureSnapshot(remote, courseId);
  const concepts = {};
  for (const conceptId of new Set([...Object.keys(left.concepts), ...Object.keys(right.concepts)])) {
    const a = normalizeEntry(left.concepts[conceptId]);
    const b = normalizeEntry(right.concepts[conceptId]);
    concepts[conceptId] = {
      stage: EXPOSURE_STAGES[Math.max(EXPOSURE_STAGES.indexOf(a.stage), EXPOSURE_STAGES.indexOf(b.stage))],
      introducedCount: Math.max(a.introducedCount, b.introducedCount),
      practisedCount: Math.max(a.practisedCount, b.practisedCount),
      recallCount: Math.max(a.recallCount, b.recallCount),
      reviewCount: Math.max(a.reviewCount, b.reviewCount),
      updatedAt: Math.max(a.updatedAt, b.updatedAt),
    };
  }
  return { ...left, concepts };
}

function getIntroducedConceptIds(snapshot) {
  const migrated = migrateExposureSnapshot(snapshot, snapshot?.courseId);
  return Object.entries(migrated.concepts)
    .filter(([, entry]) => EXPOSURE_STAGES.indexOf(entry.stage) >= EXPOSURE_STAGES.indexOf('introduced'))
    .map(([conceptId]) => conceptId)
    .sort();
}

module.exports = {
  EXPOSURE_SCHEMA_VERSION,
  EXPOSURE_STAGES,
  advanceConceptExposure,
  getIntroducedConceptIds,
  mergeExposureSnapshots,
  migrateExposureSnapshot,
};
