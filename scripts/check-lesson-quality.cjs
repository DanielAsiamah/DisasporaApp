#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { COURSE_CATALOG } = require('../src/data/courseCatalog.cjs');
const { deriveCourseReadiness } = require('../src/data/courseReadiness.cjs');
const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
const { auditCourseLessonQuality } = require('../src/lessonEngine/lessonQualityAudit.cjs');

const projectRoot = path.join(__dirname, '..');

function runLessonQualityCheck({ write = line => process.stdout.write(`${line}\n`) } = {}) {
  let playable = 0;
  let passed = 0;
  let blocked = 0;
  let failed = 0;

  for (const course of COURSE_CATALOG) {
    const curriculum = getRuntimeCurriculum(course.id);
    const readiness = deriveCourseReadiness(curriculum, course.id);
    if (!readiness.playable) {
      blocked += 1;
      write(`BLOCKED ${course.id} reason=${readiness.state} topics=${readiness.topicCount} translated-lines=${readiness.lineCount}`);
      continue;
    }

    playable += 1;
    const report = auditCourseLessonQuality({
      courseId: course.id,
      curriculum,
      hasAudio: () => false,
      hasImage: conceptId => fs.existsSync(path.join(
        projectRoot,
        'assets',
        'images',
        'vocab',
        course.id,
        `${conceptId}.png`,
      )),
    });

    if (report.failures.length === 0) {
      passed += 1;
      write(`PASS ${course.id} topics=${report.topicCount} exercises=${report.exerciseCount}`);
      continue;
    }

    failed += 1;
    write(`FAIL ${course.id} topics=${report.topicCount} exercises=${report.exerciseCount} failures=${report.failures.length}`);
    for (const failure of report.failures) {
      const location = [failure.courseId, failure.topicId, failure.exerciseId].filter(Boolean).join('/');
      write(`  ${location} ${failure.rule}: ${failure.message}`);
    }
  }

  write(`SUMMARY playable=${playable} passed=${passed} blocked=${blocked} failed=${failed}`);
  return failed === 0 ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = runLessonQualityCheck();
}

module.exports = { runLessonQualityCheck };
