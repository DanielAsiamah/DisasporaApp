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
const requireApproved = process.argv.includes('--require-approved');
if (!courseId || !filePath) {
  console.error('Usage: node scripts/check-translation-packet.cjs --course <course-id> --file <packet.xlsx> [--require-approved]');
  process.exit(2);
}

const absolutePath = path.resolve(process.cwd(), filePath);
const result = validateTranslationPacket({
  workbookBytes: fs.readFileSync(absolutePath),
  curriculum: GENERATED_CURRICULUM,
  courseId,
});
if (!result.valid || (requireApproved && result.approvedRows.length !== 39)) {
  const errors = [...result.errors];
  if (requireApproved && result.approvedRows.length !== 39) {
    errors.push(`Expected 39 approved rows; found ${result.approvedRows.length}.`);
  }
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`${courseId} translation packet is valid (${result.approvedRows.length} approved rows).`);
