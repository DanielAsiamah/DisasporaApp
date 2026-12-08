'use strict';

const { deriveCourseReadiness } = require('../data/courseReadiness.cjs');

const SAFE_ID = /^[a-z0-9][a-z0-9_-]*$/i;
const ROLE_REQUIREMENTS = Object.freeze({
  'jamaican-patois': 'Native Jamaican Patois speaker; warm, natural conversational delivery',
  swahili: 'Native Kiswahili speaker; natural East African conversational delivery',
  wolof: 'Native Wolof speaker; natural Senegalese conversational delivery',
  'haitian-creole': 'Native Haitian Creole speaker; warm, natural conversational delivery',
  'sudanese-arabic': 'Native Sudanese Arabic speaker; natural Khartoum conversational delivery',
  igbo: 'Native Igbo speaker; clear, natural conversational delivery with correct tones',
  aave: 'Native AAVE community speaker; natural contemporary delivery without caricature',
});

const clean = value => String(value || '').normalize('NFC').trim();

function resolveSourceHash(curriculum, courseId) {
  return clean(curriculum?.meta?.courseContentSha256?.[courseId])
    || clean(curriculum?.meta?.manifestSha256)
    || clean(curriculum?.meta?.candidateSha256)
    || clean(curriculum?.meta?.sourceSha256);
}

function buildVoiceActorPacket({ course, curriculum } = {}) {
  const courseId = clean(course?.id);
  if (!SAFE_ID.test(courseId)) throw new Error('A safe course ID is required for an actor packet.');
  const readiness = deriveCourseReadiness(curriculum, courseId);
  if (!readiness.playable) throw new Error(`${courseId} is not playable and cannot produce an actor packet.`);
  const sourceHash = resolveSourceHash(curriculum, courseId);
  if (!/^[a-f0-9]{64}$/.test(sourceHash)) throw new Error(`${courseId} has no valid source hash.`);

  const topics = new Map(
    (curriculum.topics || [])
      .filter(topic => topic.courseId === courseId)
      .map(topic => [clean(topic.id), topic])
  );
  const concepts = new Map(
    (curriculum.concepts || []).map(concept => [clean(concept.id), concept])
  );
  const rows = (curriculum.courseVocabulary || [])
    .filter(row => row.courseId === courseId && clean(row.localized))
    .map((row, index) => {
      const conceptId = clean(row.conceptId);
      if (!SAFE_ID.test(conceptId)) throw new Error(`Unsafe concept ID in ${courseId}: ${conceptId || '(blank)'}.`);
      const concept = concepts.get(conceptId);
      const topic = topics.get(clean(concept?.topicId));
      return { row, concept, topic, index };
    })
    .sort((left, right) => (
      Number(left.topic?.order || left.concept?.topicOrder || 0)
        - Number(right.topic?.order || right.concept?.topicOrder || 0)
      || Number(left.concept?.order || left.row.order || left.index)
        - Number(right.concept?.order || right.row.order || right.index)
      || clean(left.row.conceptId).localeCompare(clean(right.row.conceptId), 'en')
    ));

  const roleRequirement = ROLE_REQUIREMENTS[courseId]
    || `Native ${clean(course.displayName) || courseId} speaker; natural conversational delivery`;
  const lines = rows.map(({ row, concept, topic }) => {
    const conceptId = clean(row.conceptId);
    const meaning = clean(concept?.meaning);
    return Object.freeze({
      lineId: `${courseId}--${conceptId}`,
      conceptId,
      text: clean(row.localized),
      pronunciation: clean(row.pronunciation),
      context: [clean(topic?.title), meaning].filter(Boolean).join(' — '),
      roleRequirement,
      filename: `assets/audio/${courseId}/${conceptId}.mp3`,
      status: 'human-casting-required',
    });
  });
  if (new Set(lines.map(line => line.lineId)).size !== lines.length) {
    throw new Error(`${courseId} contains duplicate actor line IDs.`);
  }
  if (new Set(lines.map(line => line.filename)).size !== lines.length) {
    throw new Error(`${courseId} contains duplicate actor filenames.`);
  }

  return Object.freeze({
    schemaVersion: 1,
    courseId,
    courseName: clean(course.displayName || course.label),
    baseLanguage: clean(course.baseLanguage),
    sourceHash,
    roleRequirement,
    lines: Object.freeze(lines),
  });
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function serializeVoiceActorPacketCsv(packet) {
  const header = [
    'line_id', 'concept_id', 'text', 'pronunciation', 'context',
    'role_requirement', 'filename', 'status',
  ];
  const rows = (packet?.lines || []).map(line => [
    line.lineId,
    line.conceptId,
    line.text,
    line.pronunciation,
    line.context,
    line.roleRequirement,
    line.filename,
    line.status,
  ].map(csvCell).join(','));
  return `${[header.join(','), ...rows].join('\n')}\n`;
}

module.exports = { buildVoiceActorPacket, serializeVoiceActorPacketCsv };
