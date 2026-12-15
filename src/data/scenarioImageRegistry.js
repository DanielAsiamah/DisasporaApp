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
  home: require('../../assets/images/scenarios/home.png'),
  water: require('../../assets/images/scenarios/water.png'),
  food: require('../../assets/images/scenarios/food.png'),
  car: require('../../assets/images/scenarios/car.png'),
  bus: require('../../assets/images/scenarios/bus.png'),
  rain: require('../../assets/images/scenarios/rain.png'),
  stop: require('../../assets/images/scenarios/stop.png'),
  tired: require('../../assets/images/scenarios/tired.png'),
  teacher: require('../../assets/images/scenarios/teacher.png'),
  baby: require('../../assets/images/scenarios/baby.png'),
});

// Aliases let verified course vocabulary reuse one semantic asset. Keep this
// registry limited to reviewed artwork; planned concepts deliberately resolve
// to no image until their files pass the visual and alpha audits.
export const SCENARIO_IMAGE_ALIAS_REGISTRY = Object.freeze({
  hello: SCENARIO_IMAGE_REGISTRY['hello-wave'],
  wave: SCENARIO_IMAGE_REGISTRY['hello-wave'],
  eating: SCENARIO_IMAGE_REGISTRY.eat,
  drinking: SCENARIO_IMAGE_REGISTRY.drink,
  bedtime: SCENARIO_IMAGE_REGISTRY.sleep,
  wake: SCENARIO_IMAGE_REGISTRY['wake-up'],
  morning: SCENARIO_IMAGE_REGISTRY['morning-sun'],
  night: SCENARIO_IMAGE_REGISTRY['night-moon'],
  mum: SCENARIO_IMAGE_REGISTRY.mother,
  mom: SCENARIO_IMAGE_REGISTRY.mother,
  dad: SCENARIO_IMAGE_REGISTRY.father,
  joyful: SCENARIO_IMAGE_REGISTRY.happy,
  unhappy: SCENARIO_IMAGE_REGISTRY.sad,
  running: SCENARIO_IMAGE_REGISTRY.run,
  reading: SCENARIO_IMAGE_REGISTRY.read,
  writing: SCENARIO_IMAGE_REGISTRY.write,
  listening: SCENARIO_IMAGE_REGISTRY.listen,
  speaking: SCENARIO_IMAGE_REGISTRY.speak,
  working: SCENARIO_IMAGE_REGISTRY.work,
  relatives: SCENARIO_IMAGE_REGISTRY.family,
  house: SCENARIO_IMAGE_REGISTRY.home,
  meal: SCENARIO_IMAGE_REGISTRY.food,
  automobile: SCENARIO_IMAGE_REGISTRY.car,
  coach: SCENARIO_IMAGE_REGISTRY.bus,
  raining: SCENARIO_IMAGE_REGISTRY.rain,
  halt: SCENARIO_IMAGE_REGISTRY.stop,
  sleepy: SCENARIO_IMAGE_REGISTRY.tired,
  educator: SCENARIO_IMAGE_REGISTRY.teacher,
  infant: SCENARIO_IMAGE_REGISTRY.baby,
});

export const getScenarioImage = (semanticId) => (
  SCENARIO_IMAGE_REGISTRY[semanticId]
  ?? SCENARIO_IMAGE_ALIAS_REGISTRY[semanticId]
  ?? null
);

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
