'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  runHumanVoiceDeliveryImport,
} = require('../scripts/import-human-voice-delivery.cjs');

function syntheticMp3(frameCount = 12, fill = 0) {
  const frameLength = 417;
  const frame = Buffer.alloc(frameLength, fill);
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
      { lineId: 'swahili--yes', conceptId: 'yes', text: 'Ndiyo', filename: 'assets/audio/swahili/yes.mp3' },
      { lineId: 'swahili--no', conceptId: 'no', text: 'Hapana', filename: 'assets/audio/swahili/no.mp3' },
    ],
  };
}

function delivery() {
  return {
    schemaVersion: 1,
    courseId: 'swahili',
    sourceHash: 'a'.repeat(64),
    actor: { name: 'Amina Actor', usageRightsStatus: 'granted', consentedAt: '2026-12-09T10:00:00.000Z' },
    nativeReview: { status: 'approved', reviewedBy: 'Baraka Reviewer', reviewedAt: '2026-12-09T11:00:00.000Z' },
    productionApproval: { status: 'approved', approvedBy: 'Daniel Asiamah', approvedAt: '2026-12-09T12:00:00.000Z' },
    lines: [
      { lineId: 'swahili--yes', filename: 'recordings/yes.mp3', status: 'approved' },
      { lineId: 'swahili--no', filename: 'recordings/no.mp3', status: 'approved' },
    ],
  };
}

function createFixture(t) {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'diaspora-human-import-'));
  t.after(() => fs.rmSync(projectRoot, { recursive: true, force: true }));
  const deliveryRoot = path.join(projectRoot, 'actor-return');
  fs.mkdirSync(path.join(projectRoot, 'content', 'voice-actor-packets'), { recursive: true });
  fs.mkdirSync(path.join(deliveryRoot, 'recordings'), { recursive: true });
  fs.writeFileSync(
    path.join(projectRoot, 'content', 'voice-actor-packets', 'swahili.json'),
    `${JSON.stringify(packet(), null, 2)}\n`
  );
  fs.writeFileSync(path.join(deliveryRoot, 'delivery.json'), `${JSON.stringify(delivery(), null, 2)}\n`);
  fs.writeFileSync(path.join(deliveryRoot, 'recordings', 'yes.mp3'), syntheticMp3(12, 1));
  fs.writeFileSync(path.join(deliveryRoot, 'recordings', 'no.mp3'), syntheticMp3(14, 2));
  return { projectRoot, deliveryRoot };
}

function options(deliveryRoot, overrides = {}) {
  return {
    apply: false,
    courseId: 'swahili',
    deliveryRoot,
    force: false,
    help: false,
    ...overrides,
  };
}

function evidencePath(projectRoot) {
  return path.join(
    projectRoot,
    'content',
    'release-evidence',
    'human-audio',
    'swahili',
    'a'.repeat(64),
    'manifest.json'
  );
}

test('default check validates the return and performs zero writes', (t) => {
  const fixture = createFixture(t);
  const result = runHumanVoiceDeliveryImport({
    options: options(fixture.deliveryRoot),
    projectRoot: fixture.projectRoot,
  });

  assert.deepEqual(result, {
    applied: false,
    clipCount: 2,
    courseId: 'swahili',
    evidencePath: `content/release-evidence/human-audio/swahili/${'a'.repeat(64)}/manifest.json`,
  });
  assert.equal(fs.existsSync(path.join(fixture.projectRoot, 'assets')), false);
  assert.equal(fs.existsSync(evidencePath(fixture.projectRoot)), false);
});

test('invalid deliveries fail before creating any asset or evidence directory', (t) => {
  const fixture = createFixture(t);
  const manifestPath = path.join(fixture.deliveryRoot, 'delivery.json');
  const invalid = { ...delivery(), sourceHash: 'b'.repeat(64) };
  fs.writeFileSync(manifestPath, `${JSON.stringify(invalid)}\n`);

  assert.throws(() => runHumanVoiceDeliveryImport({
    options: options(fixture.deliveryRoot, { apply: true }),
    projectRoot: fixture.projectRoot,
  }), /source hash/i);
  assert.equal(fs.existsSync(path.join(fixture.projectRoot, 'assets')), false);
  assert.equal(fs.existsSync(path.join(fixture.projectRoot, 'content', 'release-evidence')), false);
});

test('apply imports exact clips and canonical evidence without leaving temporary files', (t) => {
  const fixture = createFixture(t);
  const result = runHumanVoiceDeliveryImport({
    options: options(fixture.deliveryRoot, { apply: true }),
    projectRoot: fixture.projectRoot,
  });

  assert.equal(result.applied, true);
  assert.deepEqual(
    fs.readFileSync(path.join(fixture.projectRoot, 'assets', 'audio', 'swahili', 'yes.mp3')),
    fs.readFileSync(path.join(fixture.deliveryRoot, 'recordings', 'yes.mp3'))
  );
  const evidence = JSON.parse(fs.readFileSync(evidencePath(fixture.projectRoot), 'utf8'));
  assert.equal(evidence.courseId, 'swahili');
  assert.equal(evidence.sourceHash, 'a'.repeat(64));
  assert.equal(evidence.clips.length, 2);
  assert.ok(evidence.clips.every(clip => /^[a-f0-9]{64}$/.test(clip.fileSha256)));
  assert.deepEqual(
    fs.readdirSync(path.join(fixture.projectRoot, 'assets', 'audio', 'swahili')).sort(),
    ['no.mp3', 'yes.mp3']
  );
});

test('existing destination assets or evidence refuse import without force', (t) => {
  const fixture = createFixture(t);
  const destination = path.join(fixture.projectRoot, 'assets', 'audio', 'swahili', 'yes.mp3');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, Buffer.from('existing approved recording'));

  assert.throws(() => runHumanVoiceDeliveryImport({
    options: options(fixture.deliveryRoot, { apply: true }),
    projectRoot: fixture.projectRoot,
  }), /already exists.*--force/i);
  assert.equal(fs.readFileSync(destination, 'utf8'), 'existing approved recording');
  assert.equal(fs.existsSync(evidencePath(fixture.projectRoot)), false);
});

test('force atomically replaces collisions only after the whole delivery validates', (t) => {
  const fixture = createFixture(t);
  const destination = path.join(fixture.projectRoot, 'assets', 'audio', 'swahili', 'yes.mp3');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, Buffer.from('old recording'));

  const result = runHumanVoiceDeliveryImport({
    options: options(fixture.deliveryRoot, { apply: true, force: true }),
    projectRoot: fixture.projectRoot,
  });
  assert.equal(result.applied, true);
  assert.deepEqual(
    fs.readFileSync(destination),
    fs.readFileSync(path.join(fixture.deliveryRoot, 'recordings', 'yes.mp3'))
  );
  assert.equal(
    fs.readdirSync(path.dirname(destination)).some(filename => filename.includes('.tmp-') || filename.includes('.backup-')),
    false
  );
});
