'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const XLSX = require('xlsx');

const { GENERATED_CURRICULUM } = require('../src/data/generatedCurriculum.cjs');
const {
  TRANSLATION_COLUMNS,
  buildTranslationPacket,
  buildTranslationWorkbook,
  validateTranslationPacket,
  validateTranslationTemplate,
} = require('../src/content/translationPacket.cjs');

function workbookBytes(rows, metadata, { mutateWorkbook, bookType = 'xlsx' } = {}) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows, {
    header: TRANSLATION_COLUMNS,
  }), 'Translations');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([metadata]), 'Packet');
  mutateWorkbook?.(workbook);
  return XLSX.write(workbook, { type: 'buffer', bookType, bookVBA: true, compression: true });
}

function completedRows(packet) {
  return packet.rows.map((row, index) => ({
    ...row,
    target_text: `reviewed target ${index + 1}`,
    pronunciation: `pronunciation ${index + 1}`,
    contributor_name: 'Native Contributor',
    contributor_contact: 'contributor@example.test',
    reviewer_name: 'Native Reviewer',
    approval_status: 'approved',
  }));
}

function withExternalWorkbookRelationship(bytes) {
  const archive = XLSX.CFB.read(bytes, { type: 'buffer' });
  XLSX.CFB.utils.cfb_add(
    archive,
    'xl/externalLinks/externalLink1.xml',
    Buffer.from('<?xml version="1.0"?><externalLink xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><externalBook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/></externalLink>')
  );
  XLSX.CFB.utils.cfb_add(
    archive,
    'xl/externalLinks/_rels/externalLink1.xml.rels',
    Buffer.from('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLinkPath" Target="file:///tmp/untrusted.xlsx" TargetMode="External"/></Relationships>')
  );
  return XLSX.CFB.write(archive, { type: 'buffer', fileType: 'zip' });
}

for (const courseId of ['nobiin', 'belizean-kriol']) {
  test(`${courseId} packet owns exactly 39 blank contributor rows`, () => {
    const packet = buildTranslationPacket(GENERATED_CURRICULUM, courseId);

    assert.equal(packet.courseId, courseId);
    assert.match(packet.sourceHash, /^[a-f0-9]{64}$/);
    assert.equal(packet.rows.length, 39);
    assert.equal(new Set(packet.rows.map(row => row.concept_id)).size, 39);
    assert.ok(packet.rows.every(row => row.course_id === courseId));
    assert.ok(packet.rows.every(row => row.source_hash === packet.sourceHash));
    assert.ok(packet.rows.every(row => row.source_english));
    assert.ok(packet.rows.every(row => row.target_text === ''));
    assert.ok(packet.rows.every(row => row.pronunciation === ''));
    assert.ok(packet.rows.every(row => row.contributor_name === ''));
    assert.ok(packet.rows.every(row => row.contributor_contact === ''));
    assert.ok(packet.rows.every(row => row.reviewer_name === ''));
    assert.ok(packet.rows.every(row => row.approval_status === ''));

    const bytes = buildTranslationWorkbook(packet);
    const workbook = XLSX.read(bytes, { type: 'buffer' });
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets.Translations, { defval: '' });
    assert.equal(rows.length, 39);
    assert.deepEqual(Object.keys(rows[0]), TRANSLATION_COLUMNS);

    const templateResult = validateTranslationTemplate({
      workbookBytes: bytes,
      curriculum: GENERATED_CURRICULUM,
      courseId,
    });
    assert.equal(templateResult.valid, true);
    assert.equal(templateResult.approvedRows.length, 0);
  });
}

test('a complete native-reviewed packet validates and returns approved rows', () => {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, 'nobiin');
  const rows = completedRows(packet);
  const result = validateTranslationPacket({
    workbookBytes: workbookBytes(rows, packet.metadata),
    curriculum: GENERATED_CURRICULUM,
    courseId: 'nobiin',
  });

  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
  assert.equal(result.approvedRows.length, 39);
});

test('delivery validation rejects blank, partial, and changes-requested packets', () => {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, 'nobiin');
  const blank = validateTranslationPacket({
    workbookBytes: buildTranslationWorkbook(packet),
    curriculum: GENERATED_CURRICULUM,
    courseId: 'nobiin',
  });
  assert.equal(blank.valid, false);
  assert.equal(blank.approvedRows.length, 0);
  assert.match(blank.errors.join('\n'), /all 39 rows must be approved/i);

  const rows = completedRows(packet);
  rows[0].approval_status = '';
  rows[1].approval_status = 'changes-requested';
  const partial = validateTranslationPacket({
    workbookBytes: workbookBytes(rows, packet.metadata),
    curriculum: GENERATED_CURRICULUM,
    courseId: 'nobiin',
  });
  assert.equal(partial.valid, false);
  assert.equal(partial.approvedRows.length, 0);
  assert.match(partial.errors.join('\n'), /all 39 rows must be approved/i);
});

test('validation fails closed for duplicate IDs, changed source text, stale hashes, and cross-course rows', () => {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, 'nobiin');
  const rows = completedRows(packet);
  rows[1].concept_id = rows[0].concept_id;
  rows[2].source_english = 'changed source text';
  rows[3].source_hash = '0'.repeat(64);
  rows[4].course_id = 'belizean-kriol';

  const result = validateTranslationPacket({
    workbookBytes: workbookBytes(rows, packet.metadata),
    curriculum: GENERATED_CURRICULUM,
    courseId: 'nobiin',
  });

  assert.equal(result.valid, false);
  assert.equal(result.approvedRows.length, 0);
  assert.match(result.errors.join('\n'), /duplicate concept_id/i);
  assert.match(result.errors.join('\n'), /source_english/i);
  assert.match(result.errors.join('\n'), /source_hash/i);
  assert.match(result.errors.join('\n'), /course_id/i);
});

test('validation rejects unsafe formulas and incomplete approval evidence', () => {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, 'belizean-kriol');
  const rows = completedRows(packet);
  rows[0].target_text = '=HYPERLINK("https://example.test")';
  rows[1].contributor_name = '';
  rows[2].reviewer_name = '';
  rows[3].approval_status = 'maybe';

  const result = validateTranslationPacket({
    workbookBytes: workbookBytes(rows, packet.metadata),
    curriculum: GENERATED_CURRICULUM,
    courseId: 'belizean-kriol',
  });

  assert.equal(result.valid, false);
  assert.equal(result.approvedRows.length, 0);
  assert.match(result.errors.join('\n'), /formula/i);
  assert.match(result.errors.join('\n'), /contributor_name/i);
  assert.match(result.errors.join('\n'), /reviewer_name/i);
  assert.match(result.errors.join('\n'), /approval_status/i);
});

test('validation rejects hyperlinks and macro-enabled workbooks', () => {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, 'belizean-kriol');
  const rows = completedRows(packet);
  const linkedBytes = workbookBytes(rows, packet.metadata, {
    mutateWorkbook(workbook) {
      workbook.Sheets.Translations.H2.l = { Target: 'https://example.test/untrusted' };
    },
  });
  const linked = validateTranslationPacket({
    workbookBytes: linkedBytes,
    curriculum: GENERATED_CURRICULUM,
    courseId: 'belizean-kriol',
  });
  assert.equal(linked.valid, false);
  assert.match(linked.errors.join('\n'), /hyperlink/i);

  const macroBytes = workbookBytes(rows, packet.metadata, {
    bookType: 'xlsm',
    mutateWorkbook(workbook) {
      workbook.vbaraw = Buffer.from('untrusted-vba-payload');
    },
  });
  const macro = validateTranslationPacket({
    workbookBytes: macroBytes,
    curriculum: GENERATED_CURRICULUM,
    courseId: 'belizean-kriol',
  });
  assert.equal(macro.valid, false);
  assert.match(macro.errors.join('\n'), /macro|vba/i);
});

test('validation rejects raw OOXML external workbook relationships before SheetJS discards them', () => {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, 'nobiin');
  const safeBytes = workbookBytes(completedRows(packet), packet.metadata);
  const externalBytes = withExternalWorkbookRelationship(safeBytes);
  const parsed = XLSX.read(externalBytes, { type: 'buffer' });
  assert.deepEqual(parsed.SheetNames, ['Translations', 'Packet']);

  const result = validateTranslationPacket({
    workbookBytes: externalBytes,
    curriculum: GENERATED_CURRICULUM,
    courseId: 'nobiin',
  });
  assert.equal(result.valid, false);
  assert.equal(result.approvedRows.length, 0);
  assert.match(result.errors.join('\n'), /external workbook relationship/i);
});

test('translation packets are restricted to untranslated 39-concept course shells', () => {
  assert.throws(
    () => buildTranslationPacket(GENERATED_CURRICULUM, 'jamaican-patois'),
    /not an untranslated 39-concept course/i
  );
  assert.throws(
    () => buildTranslationPacket(GENERATED_CURRICULUM, '../nobiin'),
    /unsafe course id|not an untranslated/i
  );
});
