const ALLOWED = 'allowed';
const DISABLED = 'disabled';
const ADULT_GATED = 'adult-gated';

function buildFamilyModeCapabilities(profile) {
  const familyModeEnabled = profile?.familyModeEnabled === true;
  return Object.freeze({
    familyModeEnabled,
    timers: familyModeEnabled ? DISABLED : ALLOWED,
    punitiveHearts: familyModeEnabled ? DISABLED : ALLOWED,
    leaderboard: familyModeEnabled ? DISABLED : ALLOWED,
    publicProfile: familyModeEnabled ? DISABLED : ALLOWED,
    voiceRecording: familyModeEnabled ? DISABLED : ALLOWED,
    externalLinks: familyModeEnabled ? ADULT_GATED : ALLOWED,
    purchases: familyModeEnabled ? ADULT_GATED : ALLOWED,
    accountSettings: familyModeEnabled ? ADULT_GATED : ALLOWED,
    directMessages: DISABLED,
    locationSharing: DISABLED,
    behaviouralAdvertising: DISABLED,
    adultGateRequired: familyModeEnabled,
  });
}

function canUseCapability(capabilities, capability, { adultGatePassed = false } = {}) {
  const state = capabilities?.[capability];
  if (state === ALLOWED) return true;
  if (state === ADULT_GATED) return adultGatePassed === true;
  return false;
}

function filterNavigationForCapabilities(tabs, capabilities) {
  if (!Array.isArray(tabs)) return [];
  return tabs.filter((tab) => (
    tab?.id !== 'leaderboard' || canUseCapability(capabilities, 'leaderboard')
  ));
}

function preferenceTimestamp(value) {
  if (typeof value?.toMillis === 'function') return Number(value.toMillis()) || 0;
  if (value instanceof Date) return value.getTime() || 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
}

function resolveFamilyModePreference({ localPreference, profile } = {}) {
  if (typeof localPreference?.enabled === 'boolean') {
    const localUpdatedAt = preferenceTimestamp(localPreference.updatedAt);
    const profileUpdatedAt = preferenceTimestamp(profile?.familyModeUpdatedAt);
    if (profileUpdatedAt > localUpdatedAt) return profile?.familyModeEnabled === true;
    return localPreference.enabled;
  }
  return profile?.familyModeEnabled === true;
}

function shouldApplyHeartPenalty(capabilities) {
  return canUseCapability(capabilities, 'punitiveHearts');
}

module.exports = {
  buildFamilyModeCapabilities,
  canUseCapability,
  filterNavigationForCapabilities,
  resolveFamilyModePreference,
  shouldApplyHeartPenalty,
};
