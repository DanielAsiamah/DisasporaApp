const APPROVED_ASSETS = Object.freeze({
  'hello-wave': 608227,
  eat: 768802,
  drink: 684792,
  sleep: 542688,
  'wake-up': 838019,
  'morning-sun': 828691,
  'night-moon': 749311,
  mother: 764226,
  father: 728324,
  daughter: 784991,
  son: 699972,
  happy: 327539,
  sad: 544432,
  run: 379027,
  read: 556604,
  write: 521940,
  listen: 588063,
  speak: 604222,
  work: 600957,
  school: 572693,
  family: 901778,
  home: 595346,
  water: 345731,
  food: 601849,
  car: 557072,
  bus: 547940,
  rain: 376399,
  stop: 462232,
  tired: 426199,
  teacher: 318097,
  baby: 427679,
  walk: 240877,
  sit: 342965,
  stand: 207035,
  cook: 459312,
  wash: 445685,
  open: 413907,
  close: 404797,
  go: 257710,
  come: 421452,
  play: 369561,
  friend: 384806,
  brother: 388801,
  sister: 399191,
  student: 495096,
  doctor: 251458,
  angry: 475100,
  scared: 491054,
  hot: 558396,
  cold: 539692,
});

// The roadmap is semantic rather than course-specific. Each language can map
// verified vocabulary to the same visual meaning without duplicating artwork.
const SCENARIO_DEFINITIONS = Object.freeze([
  ['hello-wave', 'greeting', 'A smiling person waving hello with one hand', ['hello', 'wave', 'greet']],
  ['eat', 'daily-action', 'A person eating a meal with a spoon', ['eating', 'meal-action']],
  ['drink', 'daily-action', 'A person drinking water from a cup', ['drinking', 'sip']],
  ['sleep', 'daily-action', 'A cosy empty bed beneath a moon and stars at bedtime', ['sleeping', 'bedtime']],
  ['wake-up', 'daily-action', 'A person waking up and stretching in bed', ['wake', 'waking']],
  ['morning-sun', 'time', 'A bright sunrise showing the start of morning', ['morning', 'sunrise']],
  ['night-moon', 'time', 'A moon and stars showing quiet night-time', ['night', 'nighttime']],
  ['mother', 'family', 'A warm portrait of a mother smiling', ['mum', 'mom']],
  ['father', 'family', 'A warm portrait of a father smiling', ['dad', 'papa']],
  ['daughter', 'family', 'A cheerful daughter standing with confidence', ['girl-child']],
  ['son', 'family', 'A cheerful son standing with confidence', ['boy-child']],
  ['happy', 'emotion', 'A joyful person smiling with open body language', ['joyful', 'glad']],
  ['sad', 'emotion', 'A sad person with gentle downcast expression', ['unhappy', 'sorrow']],
  ['run', 'movement', 'A person running forward with energetic movement', ['running', 'jog']],
  ['read', 'learning', 'A person reading an open book attentively', ['reading', 'book-action']],
  ['write', 'learning', 'A person writing carefully with a pencil', ['writing', 'pencil-action']],
  ['listen', 'communication', 'A person listening closely with a hand near one ear', ['listening', 'hear']],
  ['speak', 'communication', 'A person speaking clearly in conversation', ['speaking', 'talk']],
  ['work', 'daily-action', 'An adult concentrating while doing their work', ['working', 'job']],
  ['school', 'place', 'A welcoming school building for learners', ['classroom-place']],
  ['family', 'family', 'A loving family standing together as a group', ['family-group', 'relatives']],
  ['walk', 'movement', 'A person walking forward at a relaxed pace', ['walking', 'stroll']],
  ['sit', 'movement', 'A person sitting comfortably on a simple chair', ['sitting', 'take-a-seat']],
  ['stand', 'movement', 'A person standing upright with relaxed posture', ['standing', 'upright']],
  ['play', 'daily-action', 'Two friends happily playing a simple ball game', ['playing', 'game-action']],
  ['cook', 'daily-action', 'A person cooking food in a pot', ['cooking', 'make-food']],
  ['wash', 'daily-action', 'A person washing both hands with soap and water', ['washing', 'clean-hands']],
  ['open', 'daily-action', 'A person opening a clearly visible door', ['opening', 'open-door']],
  ['close', 'daily-action', 'A person closing a clearly visible door', ['closing', 'close-door']],
  ['stop', 'direction', 'A person holding up one hand to signal stop', ['halt', 'stop-signal']],
  ['go', 'direction', 'A person moving forward after a clear go signal', ['move', 'go-forward']],
  ['come', 'direction', 'A person beckoning someone to come closer', ['come-here', 'beckon']],
  ['home', 'place', 'A warm and welcoming family home', ['house', 'at-home']],
  ['water', 'everyday-object', 'A clear glass of fresh drinking water', ['glass-water', 'fresh-water']],
  ['food', 'everyday-object', 'A simple plate of colourful nourishing food', ['meal', 'dish']],
  ['friend', 'people', 'Two friends greeting each other warmly', ['friends', 'friendship']],
  ['baby', 'family', 'A happy baby sitting safely and smiling', ['infant', 'little-baby']],
  ['brother', 'family', 'A friendly brother smiling in a family portrait', ['male-sibling']],
  ['sister', 'family', 'A friendly sister smiling in a family portrait', ['female-sibling']],
  ['teacher', 'people', 'A welcoming teacher guiding a learner', ['educator', 'class-teacher']],
  ['student', 'people', 'A student learning with a book and pencil', ['learner', 'pupil']],
  ['doctor', 'people', 'A friendly doctor wearing a stethoscope', ['physician', 'health-worker']],
  ['tired', 'emotion', 'A tired person yawning and rubbing one eye', ['sleepy', 'exhausted']],
  ['angry', 'emotion', 'An upset person showing a clear but safe angry expression', ['mad', 'upset-angry']],
  ['scared', 'emotion', 'A worried person showing a gentle frightened expression', ['afraid', 'frightened']],
  ['hot', 'sensation', 'A person feeling hot and cooling their face', ['feeling-hot', 'heat']],
  ['cold', 'sensation', 'A person feeling cold and wrapping up warmly', ['feeling-cold', 'chilly']],
  ['rain', 'weather', 'An open umbrella beneath a rain cloud above a puddle', ['raining', 'rainy']],
  ['car', 'transport', 'A simple modern car shown clearly from the side', ['automobile', 'vehicle-car']],
  ['bus', 'transport', 'A friendly city bus shown clearly from the side', ['coach', 'vehicle-bus']],
]);

// These fields make the founder-reviewed diversity intent auditable. Character
// identities describe this original asset set; they are not bound to a course
// or used to imply that one appearance represents an entire language.
const DIVERSITY_ASSET_METADATA = Object.freeze({
  sleep: Object.freeze({
    subjectKind: 'object-only',
    characterId: null,
    manualReviewStatus: 'approved',
    reviewNotes: 'Object-only bedtime scene reviewed for a clear, calm sleep silhouette.',
  }),
  rain: Object.freeze({
    subjectKind: 'object-only',
    characterId: null,
    manualReviewStatus: 'approved',
    reviewNotes: 'Object-only weather scene reviewed for an immediate rain association.',
  }),
  walk: Object.freeze({
    subjectKind: 'character',
    characterId: 'milo-mixed-heritage-boy',
    manualReviewStatus: 'approved',
    reviewNotes: 'Child walking pose, hands, feet, expression, and silhouette manually reviewed.',
  }),
  sit: Object.freeze({
    subjectKind: 'character',
    characterId: 'amina-north-african-elder',
    manualReviewStatus: 'approved',
    reviewNotes: 'Older North African woman seated naturally; hands and clothing manually reviewed.',
  }),
  stand: Object.freeze({
    subjectKind: 'character',
    characterId: 'ruby-white-red-haired-girl',
    manualReviewStatus: 'approved',
    reviewNotes: 'Relaxed standing pose, hands, feet, and child-friendly expression manually reviewed.',
  }),
  cook: Object.freeze({
    subjectKind: 'character',
    characterId: 'kwame-dark-skinned-cook',
    manualReviewStatus: 'approved',
    reviewNotes: 'Adult cooking action, hand placement, utensil, and pot interaction manually reviewed.',
  }),
  teacher: Object.freeze({
    subjectKind: 'character',
    characterId: 'tesfaye-east-african-teacher',
    manualReviewStatus: 'approved',
    reviewNotes: 'Older teacher, pointing hand, book, and blank teaching board manually reviewed.',
  }),
  student: Object.freeze({
    subjectKind: 'character',
    characterId: 'nia-black-student-with-albinism',
    manualReviewStatus: 'approved',
    reviewNotes: 'Student with albinism, glasses, hands, book, and school context manually reviewed.',
  }),
  doctor: Object.freeze({
    subjectKind: 'character',
    characterId: 'arun-indo-caribbean-doctor',
    manualReviewStatus: 'approved',
    reviewNotes: 'Indo-Caribbean doctor, hands, stethoscope, clipboard, and clothing manually reviewed.',
  }),
});

const EARLY_COURSE_SCENARIO_IDS = Object.freeze(new Set([
  'wolof',
  'haitian-creole',
  'sudanese-arabic',
]));

const EARLY_COURSE_SCENARIO_CONCEPTS = Object.freeze({
  'good-afternoon': 'morning-sun',
  'nice-to-meet-you': 'friend',
  'how-is-your-day': 'listen',
  'have-a-good-day': 'hello-wave',
  'what-is-your-name': 'speak',
  'my-name-is': 'speak',
});

const SCENARIO_CATALOG = Object.freeze(SCENARIO_DEFINITIONS.map(([id, category, altText, aliases]) => {
  const bytes = APPROVED_ASSETS[id] ?? null;
  const hasApprovedAsset = bytes !== null;
  const diversityMetadata = DIVERSITY_ASSET_METADATA[id] ?? null;
  return Object.freeze({
    id,
    category,
    altText,
    aliases: Object.freeze([...aliases]),
    provenance: 'diaspora-original-project-asset',
    version: diversityMetadata ? 2 : 1,
    reviewStatus: hasApprovedAsset ? 'approved' : 'planned',
    imagePath: hasApprovedAsset ? `assets/images/scenarios/${id}.png` : null,
    width: hasApprovedAsset ? 768 : null,
    height: hasApprovedAsset ? 768 : null,
    bytes,
    requiresVerifiedTranslation: true,
    ...(diversityMetadata ?? {}),
  });
}));

function getCourseScenarioConceptMap(courseId) {
  if (!EARLY_COURSE_SCENARIO_IDS.has(courseId)) return {};
  return { ...EARLY_COURSE_SCENARIO_CONCEPTS };
}

function buildCourseImageRegistry(courseId, courseImages = {}, scenarioImages = {}, sharedImages = {}) {
  const scenarioOverrides = Object.fromEntries(
    Object.entries(getCourseScenarioConceptMap(courseId))
      .filter(([, scenarioId]) => scenarioImages[scenarioId] != null)
      .map(([conceptId, scenarioId]) => [conceptId, scenarioImages[scenarioId]])
  );
  return {
    ...courseImages,
    ...scenarioOverrides,
    ...sharedImages,
  };
}

module.exports = {
  buildCourseImageRegistry,
  SCENARIO_CATALOG,
  getCourseScenarioConceptMap,
};
