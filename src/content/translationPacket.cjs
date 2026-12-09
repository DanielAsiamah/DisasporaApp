'use strict';

const XLSX = require('xlsx');

const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_TEXT = /^[^=+\-@]/;
const REQUIRED_ROW_COUNT = 39;
const APPROVAL_STATUSES = new Set(['', 'approved', 'changes-requested']);

const TRANSLATION_COLUMNS = Object.freeze([
  'course_id',
  'course_name',
  'source_hash',
  'concept_id',
  'source_english',
  'topic_id',
  'topic_title',
  'target_text',
  'pronunciation',
  'script_aid',
  'contributor_name',
  'contributor_contact',
  'reviewer_name',
  'approval_status',
  'notes',
]);

const IMMUTABLE_COLUMNS = Object.freeze([
  'course_id',
  'course_name',
  'source_hash',
  'concept_id',
  'source_english',
  'topic_id',
  'topic_title',
]);

function clean(value) {
  return String(value ?? '').trim();
}

function getCourse(curriculum, courseId) {
  return curriculum?.courses?.find(course => course.id === courseId) || null;
}

function getCourseRows(curriculum, courseId) {
  return (curriculum?.courseVocabulary || [])
    .filter(row => row.courseId === courseId)
    .slice()
    .sort((left, right) => Number(left.order || 0) - Number(right.order || 0));
}

function assertTranslationShell(curriculum, courseId) {
  if (!SAFE_ID.test(clean(courseId))) throw new Error(`Unsafe course ID: ${courseId}`);
  const course = getCourse(curriculum, courseId);
  const vocabulary = getCourseRows(curriculum, courseId);
  const untranslated = vocabulary.every(row => !clean(row.localized));
  const unique = new Set(vocabulary.map(row => clean(row.conceptId)));
  if (!course || vocabulary.length !== REQUIRED_ROW_COUNT || unique.size !== REQUIRED_ROW_COUNT || !untranslated) {
    throw new Error(`${courseId} is not an untranslated 39-concept course.`);
  }
  return { course, vocabulary };
}

function buildTranslationPacket(curriculum, courseId) {
  const normalizedCourseId = clean(courseId);
  const { course, vocabulary } = assertTranslationShell(curriculum, normalizedCourseId);
  const sourceHash = clean(curriculum?.meta?.courseContentSha256?.[normalizedCourseId]);
  if (!/^[a-f0-9]{64}$/.test(sourceHash)) throw new Error(`${normalizedCourseId} has no valid source hash.`);

  const concepts = new Map((curriculum?.concepts || []).map(concept => [concept.id, concept]));
  const topics = new Map((curriculum?.topics || []).map(topic => [topic.id, topic]));
  const rows = vocabulary.map(vocabularyRow => {
    const concept = concepts.get(vocabularyRow.conceptId);
    if (!concept) throw new Error(`${normalizedCourseId}/${vocabularyRow.conceptId} has no source concept.`);
    const topic = topics.get(concept.topicId);
    return Object.freeze({
      course_id: normalizedCourseId,
      course_name: clean(course.displayName),
      source_hash: sourceHash,
      concept_id: clean(vocabularyRow.conceptId),
      source_english: clean(concept.meaning),
      topic_id: clean(concept.topicId),
      topic_title: clean(topic?.title || concept.topicId),
      target_text: '',
      pronunciation: '',
      script_aid: '',
      contributor_name: '',
      contributor_contact: '',
      reviewer_name: '',
      approval_status: '',
      notes: '',
    });
  });

  return Object.freeze({
    schemaVersion: 1,
    courseId: normalizedCourseId,
    courseName: clean(course.displayName),
    sourceHash,
    metadata: Object.freeze({
      schema_version: 1,
      course_id: normalizedCourseId,
      course_name: clean(course.displayName),
      source_hash: sourceHash,
      row_count: REQUIRED_ROW_COUNT,
      instructions: 'Edit contributor fields only. Do not change source columns or add formulas.',
    }),
    rows: Object.freeze(rows),
  });
}

function buildTranslationWorkbook(packet) {
  const workbook = XLSX.utils.book_new();
  const translationSheet = XLSX.utils.json_to_sheet(packet.rows, { header: TRANSLATION_COLUMNS });
  translationSheet['!freeze'] = { xSplit: 0, ySplit: 1 };
  translationSheet['!autofilter'] = { ref: translationSheet['!ref'] };
  translationSheet['!cols'] = TRANSLATION_COLUMNS.map(column => ({
    wch: column === 'source_english' || column === 'target_text' || column === 'notes' ? 28 : 20,
  }));
  XLSX.utils.book_append_sheet(workbook, translationSheet, 'Translations');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([packet.metadata]), 'Packet');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx', compression: true });
}

function workbookFormulaLocations(workbook) {
  const locations = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    for (const [address, cell] of Object.entries(sheet || {})) {
      if (address.startsWith('!')) continue;
      if (cell?.f || /^[=+\-@]/.test(clean(cell?.v))) locations.push(`${sheetName}!${address}`);
    }
  }
  return locations;
}

function workbookHyperlinkLocations(workbook) {
  const locations = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    for (const [address, cell] of Object.entries(sheet || {})) {
      if (!address.startsWith('!') && cell?.l) locations.push(`${sheetName}!${address}`);
    }
  }
  return locations;
}

function workbookPackageSafetyErrors(workbookBytes) {
  const errors = [];
  try {
    const archive = XLSX.CFB.read(workbookBytes, { type: 'buffer' });
    for (let index = 0; index < (archive.FullPaths || []).length; index += 1) {
      const packagePath = clean(archive.FullPaths[index]).toLowerCase();
      const content = archive.FileIndex?.[index]?.content;
      if (packagePath.includes('/xl/externallinks/')) {
        errors.push(`External workbook relationship package entry is not allowed: ${packagePath}.`);
      }
      if (packagePath.endsWith('/xl/vbaproject.bin')) {
        errors.push('Macro/VBA package payloads are not allowed.');
      }
      if (content?.length && /\.rels$|\[content_types\]\.xml$/i.test(packagePath)) {
        const xml = Buffer.from(content).toString('utf8');
        if (/relationships\/externalLink(?:Path)?["']/i.test(xml)) {
          errors.push(`External workbook relationship metadata is not allowed: ${packagePath}.`);
        }
      }
    }
  } catch {
    // The workbook parser below reports malformed or unsupported packages.
  }
  return [...new Set(errors)];
}

function validateTranslationWorkbook({ workbookBytes, curriculum, courseId, requireCompleteApproval }) {
  const errors = workbookPackageSafetyErrors(workbookBytes);
  let workbook;
  try {
    workbook = XLSX.read(workbookBytes, { type: 'buffer', cellFormula: true, bookVBA: true });
  } catch (error) {
    return { valid: false, errors: [`Workbook could not be read: ${error.message}`], approvedRows: [] };
  }

  const formulaLocations = workbookFormulaLocations(workbook);
  if (formulaLocations.length) errors.push(`Formula values are not allowed: ${formulaLocations.join(', ')}`);
  const hyperlinkLocations = workbookHyperlinkLocations(workbook);
  if (hyperlinkLocations.length) errors.push(`Hyperlinks are not allowed: ${hyperlinkLocations.join(', ')}`);
  if (workbook.vbaraw?.length) errors.push('Macro/VBA payloads are not allowed.');
  const externalNames = (workbook.Workbook?.Names || []).filter(name => /\[[^\]]+\]/.test(clean(name?.Ref)));
  if (externalNames.length) errors.push('External workbook relationships are not allowed.');
  const sheet = workbook.Sheets.Translations;
  const metadataSheet = workbook.Sheets.Packet;
  if (!sheet) errors.push('Translations sheet is required.');
  if (!metadataSheet) errors.push('Packet sheet is required.');
  if (!sheet || !metadataSheet) return { valid: false, errors, approvedRows: [] };

  let expected;
  try {
    expected = buildTranslationPacket(curriculum, courseId);
  } catch (error) {
    return { valid: false, errors: [...errors, error.message], approvedRows: [] };
  }

  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  const metadataRows = XLSX.utils.sheet_to_json(metadataSheet, { defval: '', raw: false });
  const metadata = metadataRows[0] || {};
  const headers = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', range: 0 })[0] || [];
  if (headers.length !== TRANSLATION_COLUMNS.length || TRANSLATION_COLUMNS.some((column, index) => headers[index] !== column)) {
    errors.push('Translations columns are missing, reordered, or changed.');
  }
  if (rows.length !== REQUIRED_ROW_COUNT) errors.push(`Expected exactly ${REQUIRED_ROW_COUNT} translation rows; found ${rows.length}.`);
  if (clean(metadata.course_id) !== expected.courseId) errors.push('Packet course_id does not match the requested course.');
  if (clean(metadata.source_hash) !== expected.sourceHash) errors.push('Packet source_hash is stale or changed.');
  if (Number(metadata.row_count) !== REQUIRED_ROW_COUNT) errors.push('Packet row_count is stale or changed.');

  const expectedByConcept = new Map(expected.rows.map(row => [row.concept_id, row]));
  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2;
    const conceptId = clean(row.concept_id);
    if (seen.has(conceptId)) errors.push(`Row ${rowNumber}: duplicate concept_id ${conceptId}.`);
    seen.add(conceptId);
    const expectedRow = expectedByConcept.get(conceptId);
    if (!expectedRow) {
      errors.push(`Row ${rowNumber}: concept_id ${conceptId || '(blank)'} does not belong to ${expected.courseId}.`);
      continue;
    }
    for (const column of IMMUTABLE_COLUMNS) {
      if (clean(row[column]) !== clean(expectedRow[column])) errors.push(`Row ${rowNumber}: ${column} was changed.`);
    }
    for (const column of TRANSLATION_COLUMNS) {
      const value = clean(row[column]);
      if (value && !SAFE_TEXT.test(value)) errors.push(`Row ${rowNumber}: ${column} contains a formula-like value.`);
    }
    const approvalStatus = clean(row.approval_status).toLowerCase();
    if (!APPROVAL_STATUSES.has(approvalStatus)) errors.push(`Row ${rowNumber}: approval_status must be blank, approved, or changes-requested.`);
    if (approvalStatus === 'approved') {
      for (const column of ['target_text', 'pronunciation', 'contributor_name', 'contributor_contact', 'reviewer_name']) {
        if (!clean(row[column])) errors.push(`Row ${rowNumber}: ${column} is required for approval.`);
      }
    }
  }
  for (const conceptId of expectedByConcept.keys()) {
    if (!seen.has(conceptId)) errors.push(`Missing concept_id ${conceptId}.`);
  }

  const approvalCandidates = rows.filter(row => clean(row.approval_status).toLowerCase() === 'approved');
  if (requireCompleteApproval && approvalCandidates.length !== REQUIRED_ROW_COUNT) {
    errors.push(`All ${REQUIRED_ROW_COUNT} rows must be approved; found ${approvalCandidates.length}.`);
  }
  const approvedRows = errors.length ? [] : approvalCandidates.map(row => ({ ...row }));
  return { valid: errors.length === 0, errors, approvedRows };
}

function validateTranslationTemplate(options) {
  return validateTranslationWorkbook({ ...options, requireCompleteApproval: false });
}

function validateTranslationPacket(options) {
  return validateTranslationWorkbook({ ...options, requireCompleteApproval: true });
}

module.exports = {
  TRANSLATION_COLUMNS,
  buildTranslationPacket,
  buildTranslationWorkbook,
  validateTranslationPacket,
  validateTranslationTemplate,
};
