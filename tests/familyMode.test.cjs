const assert = require('node:assert/strict');
const test = require('node:test');

const {
  buildFamilyModeCapabilities,
  canUseCapability,
  filterNavigationForCapabilities,
  resolveFamilyModePreference,
  shouldApplyHeartPenalty,
} = require('../src/lessonExperience/familyMode.cjs');
const { filterUserProgressFields } = require('../src/lessonEngine/userProgressPolicy.cjs');

const STANDARD_CAPABILITIES = {
  familyModeEnabled: false,
  timers: 'allowed',
  punitiveHearts: 'allowed',
  leaderboard: 'allowed',
  publicProfile: 'allowed',
  voiceRecording: 'allowed',
  externalLinks: 'allowed',
  purchases: 'allowed',
  accountSettings: 'allowed',
  directMessages: 'disabled',
  locationSharing: 'disabled',
  behaviouralAdvertising: 'disabled',
  adultGateRequired: false,
};

test('standard learner capabilities remain unchanged unless family mode is explicitly enabled', () => {
  assert.deepEqual(buildFamilyModeCapabilities(null), STANDARD_CAPABILITIES);
  assert.deepEqual(buildFamilyModeCapabilities({ familyModeEnabled: false }), STANDARD_CAPABILITIES);
  assert.deepEqual(buildFamilyModeCapabilities({ familyModeEnabled: 'true' }), STANDARD_CAPABILITIES);
});

test('family mode removes timers, punitive hearts, public competition, profiles, and default recording', () => {
  const capabilities = buildFamilyModeCapabilities({ familyModeEnabled: true });

  assert.deepEqual(capabilities, {
    familyModeEnabled: true,
    timers: 'disabled',
    punitiveHearts: 'disabled',
    leaderboard: 'disabled',
    publicProfile: 'disabled',
    voiceRecording: 'disabled',
    externalLinks: 'adult-gated',
    purchases: 'adult-gated',
    accountSettings: 'adult-gated',
    directMessages: 'disabled',
    locationSharing: 'disabled',
    behaviouralAdvertising: 'disabled',
    adultGateRequired: true,
  });
});

test('adult-gated capabilities stay blocked until the gate succeeds', () => {
  const capabilities = buildFamilyModeCapabilities({ familyModeEnabled: true });

  for (const capability of ['externalLinks', 'purchases', 'accountSettings']) {
    assert.equal(canUseCapability(capabilities, capability), false);
    assert.equal(canUseCapability(capabilities, capability, { adultGatePassed: true }), true);
  }
  assert.equal(canUseCapability(capabilities, 'leaderboard', { adultGatePassed: true }), false);
  assert.equal(canUseCapability(capabilities, 'timers', { adultGatePassed: true }), false);
});

test('standard mode allows ordinary capabilities but never enables absent social tracking features', () => {
  const capabilities = buildFamilyModeCapabilities({ familyModeEnabled: false });

  for (const capability of ['timers', 'punitiveHearts', 'leaderboard', 'publicProfile', 'voiceRecording', 'externalLinks', 'purchases', 'accountSettings']) {
    assert.equal(canUseCapability(capabilities, capability), true);
  }
  for (const capability of ['directMessages', 'locationSharing', 'behaviouralAdvertising']) {
    assert.equal(canUseCapability(capabilities, capability, { adultGatePassed: true }), false);
  }
  assert.equal(canUseCapability(capabilities, 'unknown-capability'), false);
});

test('family-safe navigation removes the public leaderboard without mutating the shared tab list', () => {
  const tabs = [
    { id: 'learn' },
    { id: 'practice' },
    { id: 'progress' },
    { id: 'leaderboard' },
  ];

  const visibleTabs = filterNavigationForCapabilities(
    tabs,
    buildFamilyModeCapabilities({ familyModeEnabled: true })
  );

  assert.deepEqual(visibleTabs.map(({ id }) => id), ['learn', 'practice', 'progress']);
  assert.deepEqual(tabs.map(({ id }) => id), ['learn', 'practice', 'progress', 'leaderboard']);
});

test('local family preference takes effect immediately and otherwise falls back to the saved profile', () => {
  assert.equal(resolveFamilyModePreference({
    localPreference: { enabled: true },
    profile: { familyModeEnabled: false },
  }), true);
  assert.equal(resolveFamilyModePreference({
    localPreference: { enabled: false },
    profile: { familyModeEnabled: true },
  }), false);
  assert.equal(resolveFamilyModePreference({
    localPreference: null,
    profile: { familyModeEnabled: true },
  }), true);
  assert.equal(resolveFamilyModePreference({
    localPreference: { enabled: 'true' },
    profile: { familyModeEnabled: false },
  }), false);
});

test('the newest dated family preference wins across devices', () => {
  assert.equal(resolveFamilyModePreference({
    localPreference: { enabled: true, updatedAt: 200 },
    profile: { familyModeEnabled: false, familyModeUpdatedAt: 100 },
  }), true);
  assert.equal(resolveFamilyModePreference({
    localPreference: { enabled: false, updatedAt: 100 },
    profile: { familyModeEnabled: true, familyModeUpdatedAt: 200 },
  }), true);
  assert.equal(resolveFamilyModePreference({
    localPreference: { enabled: false, updatedAt: 300 },
    profile: { familyModeEnabled: true, familyModeUpdatedAt: { toMillis: () => 200 } },
  }), false);
});

test('wrong answers never spend a heart in family mode', () => {
  assert.equal(shouldApplyHeartPenalty(buildFamilyModeCapabilities({ familyModeEnabled: true })), false);
  assert.equal(shouldApplyHeartPenalty(buildFamilyModeCapabilities({ familyModeEnabled: false })), true);
});

test('the generic profile policy persists only the explicit family preference fields', () => {
  assert.deepEqual(filterUserProgressFields({
    familyModeEnabled: true,
    familyModeUpdatedAt: 1734230400000,
    publicChildProfile: true,
    voiceRecordingEnabled: true,
  }), {
    familyModeEnabled: true,
    familyModeUpdatedAt: 1734230400000,
  });
});
