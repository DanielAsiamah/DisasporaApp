const SCENARIO_CATALOG = Object.freeze([
  ['hello-wave', 'greeting'], ['eat', 'daily-action'], ['drink', 'daily-action'],
  ['sleep', 'daily-action'], ['wake-up', 'daily-action'], ['morning-sun', 'time'],
  ['night-moon', 'time'], ['mother', 'family'], ['father', 'family'],
  ['daughter', 'family'], ['son', 'family'], ['happy', 'emotion'], ['sad', 'emotion'],
  ['run', 'movement'], ['read', 'learning'], ['write', 'learning'],
  ['listen', 'communication'], ['speak', 'communication'], ['work', 'daily-action'],
  ['school', 'place'], ['family', 'family'],
].map(([id, category]) => Object.freeze({
  id,
  category,
  imagePath: `assets/images/scenarios/${id}.png`,
  requiresVerifiedTranslation: true,
})));

module.exports = { SCENARIO_CATALOG };
