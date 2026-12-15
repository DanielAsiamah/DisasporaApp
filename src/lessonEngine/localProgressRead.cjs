'use strict';

async function readLocalProgress(read) {
  return (await readLocalProgressSnapshot(read)).completedTopicIds;
}

async function readLocalProgressSnapshot(read) {
  const raw = await read();
  if (raw === null) return { completedTopicIds: [], conceptExposure: null };
  const parsed = JSON.parse(raw);
  const ids = Array.isArray(parsed) ? parsed : parsed?.completedTopicIds;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
    throw new Error('Saved device progress is unreadable.');
  }
  return {
    completedTopicIds: ids,
    conceptExposure: Array.isArray(parsed) ? null : parsed.conceptExposure || null,
  };
}

module.exports = { readLocalProgress, readLocalProgressSnapshot };
