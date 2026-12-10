'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  buildHumanVoiceEvidence,
  parseHumanVoiceDeliveryArgs,
  validateHumanVoiceDelivery,
} = require('../scripts/lib/human-voice-delivery.cjs');

function syntheticMp3(frameCount = 12) {
  const frameLength = 417;
  const frame = Buffer.alloc(frameLength);
  frame[0] = 0xff;
  frame[1] = 0xfb;
  frame[2] = 0x90;
  frame[3] = 0x00;
  return Buffer.concat(Array.from({ length: frameCount }, () => frame));
}

function packet() {
  return {
    schemaVersion: 1,
    courseId: 'swahili',
    sourceHash: 'a'.repeat(64),
    lines: [
      {
        lineId: 'swahili--yes',
        conceptId: 'yes',
        text: 'Ndiyo',
        filename: 'assets/audio/swahili/yes.mp3',
      },
      {
        lineId: 'swahili--no',
        conceptId: 'no',
        text: 'Hapana',
        filename: 'assets/audio/swahili/no.mp3',
      },
    ],
  };
}

function delivery(overrides = {}) {
  return {
    schemaVersion: 1,
    courseId: 'swahili',
    sourceHash: 'a'.repeat(64),
    actor: {
      name: 'Amina Voice Actor',
      creditName: 'Amina V.',
      usageRightsStatus: 'granted',
      consentedAt: '2026-12-09T10:00:00.000Z',
    },
    nativeReview: {
      status: 'approved',
      reviewedBy: 'Baraka Native Reviewer',
      reviewedAt: '2026-12-09T11:00:00.000Z',
    },
    productionApproval: {
      status: 'approved',
      approvedBy: 'Daniel Asiamah',
      approvedAt: '2026-12-09T12:00:00.000Z',
    },
    lines: [
      { lineId: 'swahili--yes', filename: 'recordings/yes.mp3', status: 'approved' },
      { lineId: 'swahili--no', filename: 'recordings/no.mp3', status: 'approved' },
    ],
    ...overrides,
  };
}

function makeDeliveryDirectory(t, manifest = delivery(), files = {
  'recordings/yes.mp3': syntheticMp3(),
  'recordings/no.mp3': syntheticMp3(14),
}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'diaspora-human-audio-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'delivery.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const [relative, bytes] of Object.entries(files)) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
  }
  return root;
}

test('a complete approved delivery validates and produces deterministic hash evidence', (t) => {
  const root = makeDeliveryDirectory(t);
  const result = validateHumanVoiceDelivery({
    packet: packet(),
    delivery: delivery(),
    deliveryRoot: root,
  });

  assert.deepEqual(result.failures, []);
  assert.equal(result.clips.length, 2);
  assert.deepEqual(result.clips.map(clip => clip.lineId), ['swahili--yes', 'swahili--no']);
  assert.equal(result.clips[0].destinationFilename, 'assets/audio/swahili/yes.mp3');
  assert.equal(
    result.clips[0].fileSha256,
    crypto.createHash('sha256').update(syntheticMp3()).digest('hex')
  );
  assert.ok(result.clips[0].durationSeconds > 0.1);

  const evidence = buildHumanVoiceEvidence({
    packet: packet(),
    delivery: delivery(),
    clips: result.clips,
  });
  assert.deepEqual(evidence, {
    schemaVersion: 1,
    courseId: 'swahili',
    sourceHash: 'a'.repeat(64),
    actor: delivery().actor,
    nativeReview: delivery().nativeReview,
    productionApproval: delivery().productionApproval,
    clips: result.clips,
  });
  assert.deepEqual(evidence, buildHumanVoiceEvidence({
    packet: packet(),
    delivery: delivery(),
    clips: [...result.clips].reverse(),
  }));
});

test('argument parsing keeps checks read-only and requires force to accompany apply', () => {
  assert.deepEqual(
    parseHumanVoiceDeliveryArgs(['--course', 'swahili', '--delivery', '/tmp/return']),
    { apply: false, courseId: 'swahili', deliveryRoot: '/tmp/return', force: false, help: false }
  );
  assert.deepEqual(
    parseHumanVoiceDeliveryArgs(['--course', 'swahili', '--delivery', '/tmp/return', '--apply', '--force']),
    { apply: true, courseId: 'swahili', deliveryRoot: '/tmp/return', force: true, help: false }
  );
  assert.throws(() => parseHumanVoiceDeliveryArgs(['--force']), /requires --apply/i);
  assert.throws(() => parseHumanVoiceDeliveryArgs(['--wat']), /unknown argument/i);
});

test('stale source hashes and cross-course deliveries fail closed', (t) => {
  const stale = delivery({ sourceHash: 'b'.repeat(64) });
  const root = makeDeliveryDirectory(t, stale);
  assert.match(validateHumanVoiceDelivery({ packet: packet(), delivery: stale, deliveryRoot: root }).failures.join('\n'), /source hash/i);

  const wrong = delivery({ courseId: 'wolof' });
  assert.match(validateHumanVoiceDelivery({ packet: packet(), delivery: wrong, deliveryRoot: root }).failures.join('\n'), /course/i);
});

test('missing duplicate and extra line records are all reported', (t) => {
  const malformed = delivery({
    lines: [
      { lineId: 'swahili--yes', filename: 'recordings/yes.mp3', status: 'approved' },
      { lineId: 'swahili--yes', filename: 'recordings/yes.mp3', status: 'approved' },
      { lineId: 'swahili--extra', filename: 'recordings/extra.mp3', status: 'approved' },
    ],
  });
  const root = makeDeliveryDirectory(t, malformed, {
    'recordings/yes.mp3': syntheticMp3(),
    'recordings/extra.mp3': syntheticMp3(),
  });
  const failures = validateHumanVoiceDelivery({ packet: packet(), delivery: malformed, deliveryRoot: root }).failures.join('\n');
  assert.match(failures, /duplicate.*swahili--yes/i);
  assert.match(failures, /missing.*swahili--no/i);
  assert.match(failures, /unexpected.*swahili--extra/i);
});

test('unlisted recording files are rejected', (t) => {
  const root = makeDeliveryDirectory(t, delivery(), {
    'recordings/yes.mp3': syntheticMp3(),
    'recordings/no.mp3': syntheticMp3(),
    'recordings/outtake.mp3': syntheticMp3(),
  });
  assert.match(
    validateHumanVoiceDelivery({ packet: packet(), delivery: delivery(), deliveryRoot: root }).failures.join('\n'),
    /unexpected recording.*outtake/i
  );
});

test('recording traversal and symlink escape attempts are rejected', (t) => {
  const traversal = delivery({
    lines: [
      { lineId: 'swahili--yes', filename: '../yes.mp3', status: 'approved' },
      { lineId: 'swahili--no', filename: 'recordings/no.mp3', status: 'approved' },
    ],
  });
  const traversalRoot = makeDeliveryDirectory(t, traversal);
  assert.match(
    validateHumanVoiceDelivery({ packet: packet(), delivery: traversal, deliveryRoot: traversalRoot }).failures.join('\n'),
    /safe relative recording path/i
  );

  const symlinkRoot = makeDeliveryDirectory(t, delivery(), {
    'recordings/no.mp3': syntheticMp3(),
  });
  const outside = path.join(os.tmpdir(), `diaspora-outside-${crypto.randomUUID()}.mp3`);
  fs.writeFileSync(outside, syntheticMp3());
  t.after(() => fs.rmSync(outside, { force: true }));
  fs.symlinkSync(outside, path.join(symlinkRoot, 'recordings', 'yes.mp3'));
  assert.match(
    validateHumanVoiceDelivery({ packet: packet(), delivery: delivery(), deliveryRoot: symlinkRoot }).failures.join('\n'),
    /must not be a symlink|outside.*delivery/i
  );
});

test('actor rights native review production approval and line approval are mandatory', (t) => {
  const unapproved = delivery({
    actor: { name: '', usageRightsStatus: 'pending', consentedAt: '' },
    nativeReview: { status: 'pending', reviewedBy: '', reviewedAt: '' },
    productionApproval: { status: 'pending', approvedBy: '', approvedAt: '' },
    lines: [
      { lineId: 'swahili--yes', filename: 'recordings/yes.mp3', status: 'pending' },
      { lineId: 'swahili--no', filename: 'recordings/no.mp3', status: 'approved' },
    ],
  });
  const root = makeDeliveryDirectory(t, unapproved);
  const failures = validateHumanVoiceDelivery({ packet: packet(), delivery: unapproved, deliveryRoot: root }).failures.join('\n');
  assert.match(failures, /actor.*name/i);
  assert.match(failures, /usage rights/i);
  assert.match(failures, /native.*review/i);
  assert.match(failures, /production.*approval/i);
  assert.match(failures, /swahili--yes.*approved/i);
});

test('secret-like delivery metadata is rejected without rejecting normal attribution', (t) => {
  const unsafe = delivery({ apiKey: 'do-not-store-this' });
  const root = makeDeliveryDirectory(t, unsafe);
  assert.match(
    validateHumanVoiceDelivery({ packet: packet(), delivery: unsafe, deliveryRoot: root }).failures.join('\n'),
    /secret-like.*apiKey/i
  );
});

test('public attribution is retained while contact banking and nested private fields are rejected', (t) => {
  const safeRoot = makeDeliveryDirectory(t);
  const safeResult = validateHumanVoiceDelivery({
    packet: packet(),
    delivery: delivery(),
    deliveryRoot: safeRoot,
  });
  const evidence = buildHumanVoiceEvidence({ packet: packet(), delivery: delivery(), clips: safeResult.clips });
  assert.deepEqual(evidence.actor, {
    name: 'Amina Voice Actor',
    creditName: 'Amina V.',
    usageRightsStatus: 'granted',
    consentedAt: '2026-12-09T10:00:00.000Z',
  });

  for (const actorPatch of [
    { email: 'actor@example.com' },
    { phone: '+44 0000 000000' },
    { address: 'Private address' },
    { bankAccount: '12345678' },
    { payment: { routingNumber: '000000' } },
  ]) {
    const unsafe = delivery({ actor: { ...delivery().actor, ...actorPatch } });
    const root = makeDeliveryDirectory(t, unsafe);
    assert.match(
      validateHumanVoiceDelivery({ packet: packet(), delivery: unsafe, deliveryRoot: root }).failures.join('\n'),
      /private|secret-like|email|phone|address|bank|routing/i
    );
  }
});

test('malformed too-short and too-long MP3 recordings are rejected', (t) => {
  const malformedRoot = makeDeliveryDirectory(t, delivery(), {
    'recordings/yes.mp3': Buffer.from('not an mp3'),
    'recordings/no.mp3': syntheticMp3(),
  });
  assert.match(
    validateHumanVoiceDelivery({ packet: packet(), delivery: delivery(), deliveryRoot: malformedRoot }).failures.join('\n'),
    /yes\.mp3.*MP3|yes\.mp3.*small/i
  );

  const durationRoot = makeDeliveryDirectory(t, delivery(), {
    'recordings/yes.mp3': syntheticMp3(3),
    'recordings/no.mp3': syntheticMp3(1200),
  });
  const failures = validateHumanVoiceDelivery({ packet: packet(), delivery: delivery(), deliveryRoot: durationRoot }).failures.join('\n');
  assert.match(failures, /yes\.mp3.*too short/i);
  assert.match(failures, /no\.mp3.*unexpectedly long/i);
});
