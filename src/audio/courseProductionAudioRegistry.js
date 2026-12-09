import { PATOIS_PRODUCTION_AUDIO_REGISTRY } from './patoisProductionAudioRegistry';
import { SWAHILI_PRODUCTION_AUDIO_REGISTRY } from './swahiliProductionAudioRegistry';
import { HUMAN_PRODUCTION_AUDIO_REGISTRIES } from './humanProductionAudioRegistry';

const {
  getCourseProductionAudioRegistry: resolveCourseRegistry,
  hasApprovedCourseAudio: resolveCourseAudioAvailability,
  mergeCourseProductionAudioRegistries,
} = require('./courseProductionAudioRegistry.cjs');

const MANUAL_PRODUCTION_AUDIO_REGISTRIES = Object.freeze({
  'jamaican-patois': PATOIS_PRODUCTION_AUDIO_REGISTRY,
  swahili: SWAHILI_PRODUCTION_AUDIO_REGISTRY,
});

export const COURSE_PRODUCTION_AUDIO_REGISTRIES = Object.freeze(
  mergeCourseProductionAudioRegistries(
    MANUAL_PRODUCTION_AUDIO_REGISTRIES,
    HUMAN_PRODUCTION_AUDIO_REGISTRIES
  )
);

export function getCourseProductionAudioRegistry(courseId) {
  return resolveCourseRegistry(courseId, COURSE_PRODUCTION_AUDIO_REGISTRIES);
}

export function hasApprovedCourseAudio(courseId, conceptId) {
  return resolveCourseAudioAvailability(
    courseId,
    conceptId,
    COURSE_PRODUCTION_AUDIO_REGISTRIES
  );
}
