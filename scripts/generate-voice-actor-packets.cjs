'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { buildVoiceActorPacket, serializeVoiceActorPacketCsv } = require('../src/audio/voiceActorPacket.cjs');
const { COURSE_CATALOG } = require('../src/data/courseCatalog.cjs');
const { deriveCourseReadiness } = require('../src/data/courseReadiness.cjs');
const { getRuntimeCurriculum } = require('../src/data/runtimeCurriculum.cjs');

const root = path.resolve(__dirname, '..');
const outputDirectory = path.join(root, 'content', 'voice-actor-packets');
const check = process.argv.includes('--check');

function expectedFiles() {
  const outputs = new Map();
  for (const course of COURSE_CATALOG) {
    const curriculum = getRuntimeCurriculum(course.id);
    if (!deriveCourseReadiness(curriculum, course.id).playable) continue;
    const packet = buildVoiceActorPacket({ course, curriculum });
    outputs.set(`${course.id}.json`, `${JSON.stringify(packet, null, 2)}\n`);
    outputs.set(`${course.id}.csv`, serializeVoiceActorPacketCsv(packet));
  }
  return outputs;
}

const outputs = expectedFiles();
if (check) {
  for (const [filename, expected] of outputs) {
    const target = path.join(outputDirectory, filename);
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) {
      throw new Error(`Voice actor packet is stale or missing: content/voice-actor-packets/${filename}`);
    }
  }
  const generated = fs.existsSync(outputDirectory)
    ? fs.readdirSync(outputDirectory).filter(filename => /\.(?:csv|json)$/.test(filename)).sort()
    : [];
  const expectedNames = [...outputs.keys()].sort();
  if (JSON.stringify(generated) !== JSON.stringify(expectedNames)) {
    throw new Error('Voice actor packet directory contains stale generated files.');
  }
  console.log(`Voice actor packets verified: ${outputs.size / 2} courses, ${outputs.size} files.`);
} else {
  fs.mkdirSync(outputDirectory, { recursive: true });
  for (const [filename, content] of outputs) {
    fs.writeFileSync(path.join(outputDirectory, filename), content, 'utf8');
  }
  console.log(`Voice actor packets generated: ${outputs.size / 2} courses, ${outputs.size} files.`);
}
