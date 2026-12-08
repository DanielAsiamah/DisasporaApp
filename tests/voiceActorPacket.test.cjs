const assert = require('node:assert/strict');
const test = require('node:test');

const { COURSE_CATALOG } = require('../src/data/courseCatalog.cjs');
const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
const { deriveCourseReadiness } = require('../src/data/courseReadiness.cjs');
const {
  buildVoiceActorPacket,
  serializeVoiceActorPacketCsv,
} = require('../src/audio/voiceActorPacket.cjs');

const playableCourseIds = COURSE_CATALOG
  .filter(course => deriveCourseReadiness(getRuntimeCurriculum(course.id), course.id).playable)
  .map(course => course.id);

test('every playable founder course produces a deterministic actor packet from exact runtime text', () => {
  assert.deepEqual(playableCourseIds, [
    'jamaican-patois',
    'swahili',
    'wolof',
    'haitian-creole',
    'sudanese-arabic',
    'igbo',
    'aave',
  ]);

  for (const courseId of playableCourseIds) {
    const course = COURSE_CATALOG.find(item => item.id === courseId);
    const curriculum = getRuntimeCurriculum(courseId);
    const packet = buildVoiceActorPacket({ course, curriculum });
    const runtimeRows = curriculum.courseVocabulary.filter(row => (
      row.courseId === courseId && String(row.localized || '').trim()
    ));

    assert.equal(packet.schemaVersion, 1);
    assert.equal(packet.courseId, courseId);
    assert.match(packet.sourceHash, /^[a-f0-9]{64}$/);
    assert.equal(packet.lines.length, runtimeRows.length);
    assert.equal(new Set(packet.lines.map(line => line.lineId)).size, packet.lines.length);
    assert.equal(new Set(packet.lines.map(line => line.filename)).size, packet.lines.length);
    assert.deepEqual(packet, buildVoiceActorPacket({ course, curriculum }));

    const runtimeText = new Map(runtimeRows.map(row => [row.conceptId, row.localized]));
    for (const line of packet.lines) {
      assert.equal(line.text, runtimeText.get(line.conceptId));
      assert.ok(line.text.trim());
      assert.ok(line.context.trim());
      assert.ok(line.roleRequirement.trim());
      assert.equal(line.status, 'human-casting-required');
      assert.equal(line.filename, `assets/audio/${courseId}/${line.conceptId}.mp3`);
      assert.match(line.lineId, new RegExp(`^${courseId}--`));
      assert.doesNotMatch(JSON.stringify(line), /api[_-]?key|voice[_-]?id|env[_-]?var|secret/i);
    }

    const csv = serializeVoiceActorPacketCsv(packet);
    assert.match(csv, /^line_id,concept_id,text,pronunciation,context,role_requirement,filename,status\n/);
    assert.equal(csv.split('\n').length, packet.lines.length + 2);
  }
});

test('actor packets fail closed for translation-only course shells', () => {
  for (const courseId of ['nobiin', 'belizean-kriol']) {
    const course = COURSE_CATALOG.find(item => item.id === courseId);
    assert.throws(
      () => buildVoiceActorPacket({ course, curriculum: getRuntimeCurriculum(courseId) }),
      /not playable/i
    );
  }
});

test('actor packets reject unsafe IDs before creating output paths', () => {
  assert.throws(
    () => buildVoiceActorPacket({
      course: { id: '../unsafe', displayName: 'Unsafe', baseLanguage: 'English' },
      curriculum: {
        meta: { sourceSha256: 'a'.repeat(64) },
        topics: [{ courseId: '../unsafe', id: 'topic', title: 'Topic', order: 1 }],
        concepts: [{ id: 'line', meaning: 'Meaning', topicId: 'topic', order: 1 }],
        courseVocabulary: [{ courseId: '../unsafe', conceptId: 'line', localized: 'Text' }],
        lessonSteps: [{ courseId: '../unsafe', topicId: 'topic', exerciseType: 'choice', prompt: 'Prompt', answer: 'Text' }],
      },
    }),
    /safe course ID/i
  );
});
