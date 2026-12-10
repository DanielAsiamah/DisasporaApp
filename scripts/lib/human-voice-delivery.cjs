'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { auditMp3Buffer } = require('./audit-mp3.cjs');

const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SHA256 = /^[a-f0-9]{64}$/;
const PRIVATE_KEY = /(?:api[_-]?key|secret|password|token|email|phone|address|payment|card|bank|routing|account|tax|identity|date[_-]?of[_-]?birth|provider[_-]?voice[_-]?id|voice[_-]?id)/i;

const clean = value => String(value ?? '').normalize('NFC').trim();
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

function parseHumanVoiceDeliveryArgs(argv = []) {
  const options = {
    apply: false,
    courseId: '',
    deliveryRoot: '',
    force: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--apply') options.apply = true;
    else if (argument === '--course') options.courseId = clean(argv[++index]);
    else if (argument === '--delivery') options.deliveryRoot = clean(argv[++index]);
    else if (argument === '--force') options.force = true;
    else if (argument === '--help') options.help = true;
    else throw new Error(`Unknown argument: ${argument}`);
  }
  if (options.force && !options.apply) throw new Error('--force requires --apply.');
  if (!options.help) {
    if (!SAFE_ID.test(options.courseId)) throw new Error('A safe --course ID is required.');
    if (!options.deliveryRoot) throw new Error('--delivery is required.');
  }
  return options;
}

function isValidTimestamp(value) {
  const text = clean(value);
  return Boolean(text) && !Number.isNaN(Date.parse(text));
}

function isSafeRecordingPath(filename, conceptId) {
  const normalized = clean(filename).replaceAll('\\', '/');
  return normalized === `recordings/${conceptId}.mp3`
    && !path.posix.isAbsolute(normalized)
    && !normalized.split('/').includes('..');
}

function isSafeDestination(filename, courseId, conceptId) {
  return clean(filename).replaceAll('\\', '/') === `assets/audio/${courseId}/${conceptId}.mp3`;
}

function findPrivateKeys(value, prefix = '', found = []) {
  if (!value || typeof value !== 'object') return found;
  if (Array.isArray(value)) {
    value.forEach((item, index) => findPrivateKeys(item, `${prefix}[${index}]`, found));
    return found;
  }
  for (const [key, nested] of Object.entries(value)) {
    const location = prefix ? `${prefix}.${key}` : key;
    if (PRIVATE_KEY.test(key)) found.push(location);
    findPrivateKeys(nested, location, found);
  }
  return found;
}

function listRecordingFiles(recordingsRoot) {
  if (!fs.existsSync(recordingsRoot)) return [];
  const files = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else files.push(path.relative(path.dirname(recordingsRoot), absolute).replaceAll(path.sep, '/'));
    }
  };
  visit(recordingsRoot);
  return files.sort();
}

function validateHumanVoiceDelivery({
  packet,
  delivery,
  deliveryRoot,
  listFiles = listRecordingFiles,
  readFile = fs.readFileSync,
  realpath = fs.realpathSync,
} = {}) {
  const failures = [];
  const clips = [];
  const packetCourseId = clean(packet?.courseId);
  const packetSourceHash = clean(packet?.sourceHash).toLowerCase();
  const root = path.resolve(clean(deliveryRoot) || '.');
  let realRoot;
  try {
    realRoot = realpath(root);
  } catch (error) {
    failures.push(`Delivery directory could not be resolved: ${error.message}`);
    return Object.freeze({ failures: Object.freeze(failures), clips: Object.freeze(clips) });
  }

  if (packet?.schemaVersion !== 1 || delivery?.schemaVersion !== 1) {
    failures.push('Actor packet and delivery must use schema version 1.');
  }
  if (!SAFE_ID.test(packetCourseId)) failures.push('Actor packet has an unsafe course ID.');
  if (!SHA256.test(packetSourceHash)) failures.push('Actor packet has an invalid source hash.');
  if (clean(delivery?.courseId) !== packetCourseId) {
    failures.push('Delivery course does not match the actor packet course.');
  }
  if (clean(delivery?.sourceHash).toLowerCase() !== packetSourceHash) {
    failures.push('Delivery source hash does not match the current actor packet source hash.');
  }

  const actor = delivery?.actor || {};
  if (!clean(actor.name)) failures.push('Actor name is required.');
  if (actor.usageRightsStatus !== 'granted' || !isValidTimestamp(actor.consentedAt)) {
    failures.push('Actor usage rights require granted status and an attributed consent timestamp.');
  }
  const nativeReview = delivery?.nativeReview || {};
  if (
    nativeReview.status !== 'approved'
    || !clean(nativeReview.reviewedBy)
    || !isValidTimestamp(nativeReview.reviewedAt)
  ) {
    failures.push('Native-language review requires approved status, reviewer, and review timestamp.');
  }
  const productionApproval = delivery?.productionApproval || {};
  if (
    productionApproval.status !== 'approved'
    || !clean(productionApproval.approvedBy)
    || !isValidTimestamp(productionApproval.approvedAt)
  ) {
    failures.push('Production approval requires approved status, approver, and approval timestamp.');
  }
  for (const privateKey of findPrivateKeys(delivery)) {
    failures.push(`Delivery contains private or secret-like metadata field ${privateKey}.`);
  }

  const packetLines = Array.isArray(packet?.lines) ? packet.lines : [];
  const deliveryLines = Array.isArray(delivery?.lines) ? delivery.lines : [];
  const packetById = new Map();
  for (const line of packetLines) {
    const lineId = clean(line?.lineId);
    const conceptId = clean(line?.conceptId);
    if (
      lineId !== `${packetCourseId}--${conceptId}`
      || !SAFE_ID.test(conceptId)
      || !isSafeDestination(line?.filename, packetCourseId, conceptId)
      || packetById.has(lineId)
    ) {
      failures.push(`Actor packet contains an invalid or duplicate line ${lineId || '(blank)'}.`);
      continue;
    }
    packetById.set(lineId, line);
  }

  const deliveryById = new Map();
  for (const line of deliveryLines) {
    const lineId = clean(line?.lineId);
    if (deliveryById.has(lineId)) failures.push(`Delivery contains duplicate line ${lineId || '(blank)'}.`);
    else deliveryById.set(lineId, line);
    if (!packetById.has(lineId)) failures.push(`Delivery contains unexpected line ${lineId || '(blank)'}.`);
  }
  for (const lineId of packetById.keys()) {
    if (!deliveryById.has(lineId)) failures.push(`Delivery is missing required line ${lineId}.`);
  }

  let actualFiles = [];
  try {
    actualFiles = listFiles(path.join(root, 'recordings')).map(filename => clean(filename).replaceAll('\\', '/'));
  } catch (error) {
    failures.push(`Recording directory could not be listed: ${error.message}`);
  }
  const expectedFiles = new Set();
  for (const packetLine of packetLines) {
    const lineId = clean(packetLine?.lineId);
    const conceptId = clean(packetLine?.conceptId);
    const deliveredLine = deliveryById.get(lineId);
    if (!deliveredLine) continue;
    const relativeFilename = clean(deliveredLine.filename).replaceAll('\\', '/');
    if (!isSafeRecordingPath(relativeFilename, conceptId)) {
      failures.push(`${lineId} must use the safe relative recording path recordings/${conceptId}.mp3.`);
      continue;
    }
    expectedFiles.add(relativeFilename);
    if (deliveredLine.status !== 'approved') {
      failures.push(`${lineId} must be approved before import.`);
      continue;
    }

    const absolute = path.resolve(root, ...relativeFilename.split('/'));
    try {
      if (fs.lstatSync(absolute).isSymbolicLink()) {
        failures.push(`${relativeFilename} must not be a symlink.`);
        continue;
      }
    } catch (error) {
      failures.push(`${relativeFilename} could not be inspected: ${error.message}`);
      continue;
    }
    let realFile;
    try {
      realFile = realpath(absolute);
    } catch (error) {
      failures.push(`${relativeFilename} could not be resolved: ${error.message}`);
      continue;
    }
    if (realFile !== realRoot && !realFile.startsWith(`${realRoot}${path.sep}`)) {
      failures.push(`${relativeFilename} resolves outside the delivery directory.`);
      continue;
    }
    let bytes;
    try {
      bytes = readFile(realFile);
    } catch (error) {
      failures.push(`${relativeFilename} could not be read: ${error.message}`);
      continue;
    }
    const audit = auditMp3Buffer(bytes, { label: relativeFilename });
    if (audit.failures.length) {
      failures.push(...audit.failures);
      continue;
    }
    clips.push(Object.freeze({
      lineId,
      conceptId,
      sourceFilename: relativeFilename,
      destinationFilename: clean(packetLine.filename).replaceAll('\\', '/'),
      fileSha256: sha256(bytes),
      durationSeconds: Number(audit.durationSeconds.toFixed(6)),
      frameCount: audit.frameCount,
      status: 'approved-for-learning',
    }));
  }
  for (const filename of actualFiles) {
    if (!expectedFiles.has(filename)) failures.push(`Unexpected recording file ${filename}.`);
  }

  return Object.freeze({
    failures: Object.freeze(failures),
    clips: Object.freeze(clips),
  });
}

function buildHumanVoiceEvidence({ packet, delivery, clips = [] } = {}) {
  const order = new Map((packet?.lines || []).map((line, index) => [clean(line?.lineId), index]));
  const sortedClips = [...clips].sort((left, right) => (
    (order.get(clean(left?.lineId)) ?? Number.MAX_SAFE_INTEGER)
      - (order.get(clean(right?.lineId)) ?? Number.MAX_SAFE_INTEGER)
  ));
  return Object.freeze({
    schemaVersion: 1,
    courseId: clean(packet?.courseId),
    sourceHash: clean(packet?.sourceHash).toLowerCase(),
    actor: Object.freeze({
      name: clean(delivery?.actor?.name),
      ...(clean(delivery?.actor?.creditName) ? { creditName: clean(delivery.actor.creditName) } : {}),
      usageRightsStatus: clean(delivery?.actor?.usageRightsStatus),
      consentedAt: clean(delivery?.actor?.consentedAt),
    }),
    nativeReview: Object.freeze({
      status: clean(delivery?.nativeReview?.status),
      reviewedBy: clean(delivery?.nativeReview?.reviewedBy),
      reviewedAt: clean(delivery?.nativeReview?.reviewedAt),
    }),
    productionApproval: Object.freeze({
      status: clean(delivery?.productionApproval?.status),
      approvedBy: clean(delivery?.productionApproval?.approvedBy),
      approvedAt: clean(delivery?.productionApproval?.approvedAt),
    }),
    clips: Object.freeze(sortedClips),
  });
}

module.exports = {
  buildHumanVoiceEvidence,
  parseHumanVoiceDeliveryArgs,
  validateHumanVoiceDelivery,
};
