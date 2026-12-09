const EMPTY_PRODUCTION_AUDIO_REGISTRY = Object.freeze({});

function mergeCourseProductionAudioRegistries(...registrySets) {
  const merged = {};
  for (const registrySet of registrySets) {
    if (!registrySet || typeof registrySet !== 'object') continue;
    for (const courseId of Object.keys(registrySet)) {
      const courseRegistry = registrySet[courseId];
      if (!courseRegistry || typeof courseRegistry !== 'object') continue;
      if (!Object.prototype.hasOwnProperty.call(merged, courseId)) merged[courseId] = {};
      for (const conceptId of Object.keys(courseRegistry)) {
        if (Object.prototype.hasOwnProperty.call(merged[courseId], conceptId)) {
          throw new Error(`Duplicate production audio registry entry for ${courseId}/${conceptId}.`);
        }
        merged[courseId][conceptId] = courseRegistry[conceptId];
      }
    }
  }
  return Object.fromEntries(Object.entries(merged).map(([courseId, registry]) => [
    courseId,
    Object.freeze(registry),
  ]));
}

function getCourseProductionAudioRegistry(courseId, registries = EMPTY_PRODUCTION_AUDIO_REGISTRY) {
  if (!courseId || !Object.prototype.hasOwnProperty.call(registries, courseId)) {
    return EMPTY_PRODUCTION_AUDIO_REGISTRY;
  }
  const registry = registries[courseId];
  return registry && typeof registry === 'object'
    ? registry
    : EMPTY_PRODUCTION_AUDIO_REGISTRY;
}

function hasApprovedCourseAudio(courseId, conceptId, registries = EMPTY_PRODUCTION_AUDIO_REGISTRY) {
  if (!conceptId) return false;
  const registry = getCourseProductionAudioRegistry(courseId, registries);
  return Object.prototype.hasOwnProperty.call(registry, conceptId) && Boolean(registry[conceptId]);
}

module.exports = {
  EMPTY_PRODUCTION_AUDIO_REGISTRY,
  getCourseProductionAudioRegistry,
  hasApprovedCourseAudio,
  mergeCourseProductionAudioRegistries,
};
