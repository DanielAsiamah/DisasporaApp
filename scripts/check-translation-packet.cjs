#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { GENERATED_CURRICULUM } = require('../src/data/generatedCurriculum.cjs');
const { validateTranslationPacket } = require('../src/content/translationPacket.cjs');

function valueAfter(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : '';
}

const courseId = valueAfter('--course');
const filePath = valueAfter('--file');
if (!courseId || !filePath) {
  console.error('Usage: node scripts/check-translation-packet.cjs --course <course-id> --file <completed-packet.xlsx>');
  process.exit(2);
}

const absolutePath = path.resolve(process.cwd(), filePath);
const result = validateTranslationPacket({
  workbookBytes: fs.readFileSync(absolutePath),
  curriculum: GENERATED_CURRICULUM,
  courseId,
});
if (!result.valid) {
  console.error(result.errors.join('\n'));
  process.exit(1);
}
console.log(`${courseId} translation packet is valid (${result.approvedRows.length} approved rows).`);
