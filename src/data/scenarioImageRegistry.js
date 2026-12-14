export const SCENARIO_IMAGE_REGISTRY = Object.freeze({
  'hello-wave': require('../../assets/images/scenarios/hello-wave.png'),
  eat: require('../../assets/images/scenarios/eat.png'),
  drink: require('../../assets/images/scenarios/drink.png'),
  sleep: require('../../assets/images/scenarios/sleep.png'),
  'wake-up': require('../../assets/images/scenarios/wake-up.png'),
  'morning-sun': require('../../assets/images/scenarios/morning-sun.png'),
  'night-moon': require('../../assets/images/scenarios/night-moon.png'),
  mother: require('../../assets/images/scenarios/mother.png'),
  father: require('../../assets/images/scenarios/father.png'),
  daughter: require('../../assets/images/scenarios/daughter.png'),
  son: require('../../assets/images/scenarios/son.png'),
  happy: require('../../assets/images/scenarios/happy.png'),
  sad: require('../../assets/images/scenarios/sad.png'),
  run: require('../../assets/images/scenarios/run.png'),
  read: require('../../assets/images/scenarios/read.png'),
  write: require('../../assets/images/scenarios/write.png'),
  listen: require('../../assets/images/scenarios/listen.png'),
  speak: require('../../assets/images/scenarios/speak.png'),
  work: require('../../assets/images/scenarios/work.png'),
  school: require('../../assets/images/scenarios/school.png'),
  family: require('../../assets/images/scenarios/family.png'),
});

// Shared visual fallbacks use canonical curriculum concept IDs. A course may
// override any of these with artwork tailored to its own lesson context.
export const SCENARIO_CONCEPT_IMAGE_REGISTRY = Object.freeze({
  family: SCENARIO_IMAGE_REGISTRY.family,
  son: SCENARIO_IMAGE_REGISTRY.son,
  daughter: SCENARIO_IMAGE_REGISTRY.daughter,
  'i-speak': SCENARIO_IMAGE_REGISTRY.speak,
  'we-speak': SCENARIO_IMAGE_REGISTRY.speak,
  'i-am-a-student': SCENARIO_IMAGE_REGISTRY.school,
  'i-am-learning': SCENARIO_IMAGE_REGISTRY.read,
  'she-works-here': SCENARIO_IMAGE_REGISTRY.work,
});
