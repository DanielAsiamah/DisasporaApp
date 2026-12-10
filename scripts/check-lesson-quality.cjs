#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { COURSE_CATALOG } = require('../src/data/courseCatalog.cjs');
const { deriveCourseReadiness } = require('../src/data/courseReadiness.cjs');
const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');
const { auditCourseLessonQuality } = require('../src/lessonEngine/lessonQualityAudit.cjs');
const { collectHumanAudioEntries } = require('./generate-human-audio-registry.cjs');

const projectRoot = path.join(__dirname, '..');

function collectApprovedAudioConceptIds({ projectRoot: root = projectRoot } = {}) {
  const approved = new Map();
  const add = (courseId, conceptId) => {
    if (!approved.has(courseId)) approved.set(courseId, new Set());
    approved.get(courseId).add(conceptId);
  };

  for (const entry of collectHumanAudioEntries({ projectRoot: root })) {
    add(entry.courseId, entry.conceptId);
  }

  const manualRegistries = [
    ['jamaican-patois', 'patoisProductionAudioRegistry.js'],
    ['swahili', 'swahiliProductionAudioRegistry.js'],
  ];
  for (const [expectedCourseId, filename] of manualRegistries) {
    const registryPath = path.join(root, 'src', 'audio', filename);
    if (!fs.existsSync(registryPath)) continue;
    const source = fs.readFileSync(registryPath, 'utf8');
    const entries = source.matchAll(/['"]([a-z0-9]+(?:-[a-z0-9]+)*)['"]\s*:\s*require\(\s*['"]\.\.\/\.\.\/assets\/audio\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.mp3['"]\s*\)/g);
    for (const match of entries) {
      const [, keyConceptId, courseId, pathConceptId] = match;
      const assetPath = path.join(root, 'assets', 'audio', courseId, `${pathConceptId}.mp3`);
      if (courseId === expectedCourseId && keyConceptId === pathConceptId && fs.existsSync(assetPath)) {
        add(courseId, keyConceptId);
      }
    }
  }

  return approved;
}

function runLessonQualityCheck({ write = line => process.stdout.write(`${line}\n`) } = {}) {
  let playable = 0;
  let passed = 0;
  let blocked = 0;
  let failed = 0;
  const approvedAudio = collectApprovedAudioConceptIds({ projectRoot });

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
      hasAudio: conceptId => approvedAudio.get(course.id)?.has(conceptId) === true,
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

module.exports = {
  collectApprovedAudioConceptIds,
  runLessonQualityCheck,
};
