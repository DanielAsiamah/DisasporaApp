#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const {
  buildHumanVoiceEvidence,
  parseHumanVoiceDeliveryArgs,
  validateHumanVoiceDelivery,
} = require('./lib/human-voice-delivery.cjs');
const { buildHumanAudioRegistrySource } = require('./generate-human-audio-registry.cjs');
const {
  assertSafeDestination,
  canonicalRoot,
  ensureSafeDestinationParent,
  resolveContainedFile,
} = require('./lib/safe-local-path.cjs');

const clean = value => String(value ?? '').trim();
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

function readJson(filename, label, fsImpl) {
  try {
    return JSON.parse(fsImpl.readFileSync(filename, 'utf8'));
  } catch (error) {
    throw new Error(`${label} could not be read as JSON: ${error.message}`);
  }
}

function relativeEvidencePath(courseId, sourceHash) {
  return path.posix.join(
    'content',
    'release-evidence',
    'human-audio',
    courseId,
    sourceHash,
    'manifest.json'
  );
}

function runHumanVoiceDeliveryImport({
  options,
  projectRoot = path.resolve(__dirname, '..'),
  fsImpl = fs,
} = {}) {
  if (!options || !clean(options.courseId) || !clean(options.deliveryRoot)) {
    throw new Error('A parsed --course and --delivery are required.');
  }
  const courseId = clean(options.courseId);
  const root = canonicalRoot(projectRoot, 'Project', fsImpl);
  const deliveryRoot = canonicalRoot(options.deliveryRoot, 'Delivery directory', fsImpl);
  const packetRelative = path.join('content', 'voice-actor-packets', `${courseId}.json`);
  const packetPath = resolveContainedFile(root, packetRelative, 'Voice actor packet', fsImpl);
  const deliveryPath = resolveContainedFile(deliveryRoot, 'delivery.json', 'Actor delivery manifest', fsImpl);
  const packet = readJson(packetPath, 'Voice actor packet', fsImpl);
  const delivery = readJson(deliveryPath, 'Actor delivery manifest', fsImpl);
  const validation = validateHumanVoiceDelivery({ packet, delivery, deliveryRoot });
  if (validation.failures.length) {
    throw new Error(`Human voice delivery failed validation:\n- ${validation.failures.join('\n- ')}`);
  }
  const evidence = buildHumanVoiceEvidence({ packet, delivery, clips: validation.clips });
  const evidenceRelative = relativeEvidencePath(courseId, evidence.sourceHash);
  const result = Object.freeze({
    applied: Boolean(options.apply),
    clipCount: evidence.clips.length,
    courseId,
    evidencePath: evidenceRelative,
  });
  if (!options.apply) return result;

  const targets = evidence.clips.map(clip => ({
    clip,
    destination: assertSafeDestination(root, clip.destinationFilename, clip.destinationFilename, fsImpl),
  }));
  const evidenceDestination = assertSafeDestination(root, evidenceRelative, 'Human-audio evidence', fsImpl);
  const registryRelative = path.join('src', 'audio', 'humanProductionAudioRegistry.js');
  const registryDestination = assertSafeDestination(root, registryRelative, 'Human audio registry', fsImpl);
  const collisions = [...targets.map(item => item.destination), evidenceDestination]
    .filter(filename => fsImpl.existsSync(filename));
  if (collisions.length && !options.force) {
    throw new Error(`${path.relative(root, collisions[0])} already exists; use --force to replace approved audio.`);
  }

  const stagingRoot = fsImpl.mkdtempSync(path.join(root, '.human-voice-import-'));
  const staged = [];
  const backups = [];
  const committed = [];
  try {
    for (const [index, item] of targets.entries()) {
      const source = resolveContainedFile(
        deliveryRoot,
        item.clip.sourceFilename,
        item.clip.sourceFilename,
        fsImpl
      );
      const bytes = fsImpl.readFileSync(source);
      if (sha256(bytes) !== item.clip.fileSha256) {
        throw new Error(`${item.clip.sourceFilename} changed after validation; import stopped.`);
      }
      const stagedPath = path.join(stagingRoot, `clip-${String(index).padStart(3, '0')}.mp3`);
      fsImpl.writeFileSync(stagedPath, bytes, { flag: 'wx' });
      staged.push({ stagedPath, destination: item.destination });
    }
    const stagedEvidence = path.join(stagingRoot, 'manifest.json');
    fsImpl.writeFileSync(stagedEvidence, `${JSON.stringify(evidence, null, 2)}\n`, { flag: 'wx' });
    staged.push({ stagedPath: stagedEvidence, destination: evidenceDestination });

    const commitStaged = (item, index) => {
      ensureSafeDestinationParent(
        root,
        path.relative(root, item.destination),
        path.relative(root, item.destination),
        fsImpl
      );
      if (fsImpl.existsSync(item.destination)) {
        const backup = path.join(stagingRoot, `.backup-${String(index).padStart(3, '0')}`);
        fsImpl.renameSync(item.destination, backup);
        backups.push({ backup, destination: item.destination });
      }
      fsImpl.renameSync(item.stagedPath, item.destination);
      committed.push(item.destination);
    };
    staged.forEach(commitStaged);

    const registrySource = buildHumanAudioRegistrySource({ projectRoot: root });
    const stagedRegistry = path.join(stagingRoot, 'humanProductionAudioRegistry.js');
    fsImpl.writeFileSync(stagedRegistry, registrySource, { flag: 'wx' });
    commitStaged({ stagedPath: stagedRegistry, destination: registryDestination }, staged.length);
  } catch (error) {
    for (const filename of [...committed].reverse()) {
      if (fsImpl.existsSync(filename)) fsImpl.rmSync(filename, { force: true });
    }
    for (const item of [...backups].reverse()) {
      if (fsImpl.existsSync(item.backup)) fsImpl.renameSync(item.backup, item.destination);
    }
    throw error;
  } finally {
    if (fsImpl.existsSync(stagingRoot)) fsImpl.rmSync(stagingRoot, { recursive: true, force: true });
  }
  return result;
}

function printHelp() {
  console.log(`Validate or import a reviewed human voice delivery.

Read-only check:
  node scripts/import-human-voice-delivery.cjs --course <course-id> --delivery <actor-return-directory>

Import after a clean check:
  node scripts/import-human-voice-delivery.cjs --course <course-id> --delivery <actor-return-directory> --apply [--force]

The actor-return directory must contain delivery.json and recordings/<concept-id>.mp3.`);
}

function main() {
  const options = parseHumanVoiceDeliveryArgs(process.argv.slice(2));
  if (options.help) return printHelp();
  const result = runHumanVoiceDeliveryImport({ options });
  console.log(
    result.applied
      ? `Imported ${result.clipCount} approved ${result.courseId} recordings; evidence: ${result.evidencePath}`
      : `Validated ${result.clipCount} ${result.courseId} recordings; no files were written.`
  );
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { runHumanVoiceDeliveryImport };
