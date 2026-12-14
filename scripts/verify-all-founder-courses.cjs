#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { spawn } = require('node:child_process');

const FOUNDER_COURSES = Object.freeze([
  'jamaican-patois',
  'swahili',
  'wolof',
  'haitian-creole',
  'sudanese-arabic',
  'igbo',
  'aave',
]);

function runCourse(courseId) {
  return new Promise((resolve, reject) => {
    console.log(`\n=== Founder browser regression: ${courseId} ===`);
    const child = spawn(process.execPath, [path.join(__dirname, 'verify-local-core-loop.cjs')], {
      cwd: path.resolve(__dirname, '..'),
      env: {
        ...process.env,
        DIASPORA_TEST_COURSE: courseId,
        DIASPORA_TEST_COURSE_PICKER: 'true',
        DIASPORA_TEST_PERFECT: 'true',
        DIASPORA_TEST_TOPIC_COUNT: process.env.DIASPORA_TEST_TOPIC_COUNT || '1',
      },
      stdio: 'inherit',
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${courseId} browser regression ${signal ? `stopped by ${signal}` : `failed with exit ${code}`}.`));
    });
  });
}

(async () => {
  for (const courseId of FOUNDER_COURSES) await runCourse(courseId);
  console.log(`\nAll ${FOUNDER_COURSES.length} founder courses completed a lesson with isolated progress.`);
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { FOUNDER_COURSES };
