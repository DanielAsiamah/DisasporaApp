#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('xlsx');

const { GENERATED_CURRICULUM } = require('../src/data/generatedCurriculum.cjs');
const {
  TRANSLATION_COLUMNS,
  buildTranslationPacket,
  buildTranslationWorkbook,
  validateTranslationTemplate,
} = require('../src/content/translationPacket.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIRECTORY = path.join(ROOT, 'content', 'translation-packets');
const COURSE_IDS = Object.freeze(['nobiin', 'belizean-kriol']);
const CHECK_MODE = process.argv.includes('--check');

function normalizedRows(bytes) {
  const workbook = XLSX.read(bytes, { type: 'buffer' });
  return XLSX.utils.sheet_to_json(workbook.Sheets.Translations, { defval: '', raw: false })
    .map(row => Object.fromEntries(TRANSLATION_COLUMNS.map(column => [column, String(row[column] ?? '')])));
}

function checkPacket(courseId, packet, expectedBytes) {
  const outputPath = path.join(OUTPUT_DIRECTORY, `${courseId}.xlsx`);
  if (!fs.existsSync(outputPath)) throw new Error(`Missing translation packet: ${path.relative(ROOT, outputPath)}`);
  const actualBytes = fs.readFileSync(outputPath);
  const result = validateTranslationTemplate({
    workbookBytes: actualBytes,
    curriculum: GENERATED_CURRICULUM,
    courseId,
  });
  if (!result.valid) throw new Error(`${courseId} packet is invalid:\n${result.errors.join('\n')}`);
  if (result.approvedRows.length) throw new Error(`${courseId} generated intake packet must not contain approved translations.`);
  const actualRows = normalizedRows(actualBytes);
  const expectedRows = normalizedRows(expectedBytes);
  if (JSON.stringify(actualRows) !== JSON.stringify(expectedRows)) {
    throw new Error(`${courseId} translation packet is stale or has edited contributor fields.`);
  }
  if (actualRows.length !== packet.rows.length || actualRows.some(row => row.target_text || row.pronunciation)) {
    throw new Error(`${courseId} translation packet must contain 39 blank contributor rows.`);
  }
}

fs.mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
for (const courseId of COURSE_IDS) {
  const packet = buildTranslationPacket(GENERATED_CURRICULUM, courseId);
  const bytes = buildTranslationWorkbook(packet);
  if (CHECK_MODE) checkPacket(courseId, packet, bytes);
  else fs.writeFileSync(path.join(OUTPUT_DIRECTORY, `${courseId}.xlsx`), bytes);
}

const expectedNames = new Set([...COURSE_IDS.map(courseId => `${courseId}.xlsx`), 'README.md']);
if (CHECK_MODE) {
  const extras = fs.readdirSync(OUTPUT_DIRECTORY).filter(name => !expectedNames.has(name));
  if (extras.length) throw new Error(`Unexpected translation packet files: ${extras.join(', ')}`);
}

console.log(`Translation packets ${CHECK_MODE ? 'verified' : 'generated'}: ${COURSE_IDS.length} courses.`);
