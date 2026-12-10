'use strict';

const fs = require('node:fs');
const path = require('node:path');

function canonicalRoot(root, label = 'Root', fsImpl = fs) {
  const absolute = path.resolve(String(root || ''));
  let real;
  try {
    real = fsImpl.realpathSync(absolute);
  } catch (error) {
    throw new Error(`${label} could not be resolved: ${error.message}`);
  }
  if (!fsImpl.lstatSync(real).isDirectory()) throw new Error(`${label} must be a directory.`);
  return real;
}

function relativeParts(root, filename, label) {
  const absolute = path.resolve(root, String(filename || ''));
  const relative = path.relative(root, absolute);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`${label} must stay inside its selected root.`);
  }
  return { absolute, parts: relative.split(path.sep) };
}

function inspectExistingPath(root, filename, {
  expectedType,
  fsImpl = fs,
  label = 'Path',
  requireExists = true,
} = {}) {
  const realRoot = canonicalRoot(root, `${label} root`, fsImpl);
  const { absolute, parts } = relativeParts(realRoot, filename, label);
  let current = realRoot;
  let missing = false;
  for (const part of parts) {
    current = path.join(current, part);
    if (!fsImpl.existsSync(current)) {
      missing = true;
      break;
    }
    const stat = fsImpl.lstatSync(current);
    if (stat.isSymbolicLink()) throw new Error(`${label} must not use a symlink.`);
    const realCurrent = fsImpl.realpathSync(current);
    if (realCurrent !== realRoot && !realCurrent.startsWith(`${realRoot}${path.sep}`)) {
      throw new Error(`${label} resolves outside its selected root.`);
    }
  }
  if (missing) {
    if (requireExists) throw new Error(`${label} is missing.`);
    return absolute;
  }
  const stat = fsImpl.lstatSync(absolute);
  if (expectedType === 'file' && !stat.isFile()) throw new Error(`${label} must be a regular file.`);
  if (expectedType === 'directory' && !stat.isDirectory()) throw new Error(`${label} must be a directory.`);
  return absolute;
}

function resolveContainedFile(root, filename, label, fsImpl = fs) {
  return inspectExistingPath(root, filename, { expectedType: 'file', fsImpl, label });
}

function resolveContainedDirectory(root, filename, label, fsImpl = fs) {
  return inspectExistingPath(root, filename, { expectedType: 'directory', fsImpl, label });
}

function assertSafeDestination(root, filename, label, fsImpl = fs) {
  return inspectExistingPath(root, filename, { fsImpl, label, requireExists: false });
}

function ensureSafeDestinationParent(root, filename, label, fsImpl = fs) {
  const realRoot = canonicalRoot(root, `${label} root`, fsImpl);
  const { absolute } = relativeParts(realRoot, filename, label);
  const relativeParent = path.relative(realRoot, path.dirname(absolute));
  let current = realRoot;
  for (const part of relativeParent ? relativeParent.split(path.sep) : []) {
    current = path.join(current, part);
    if (!fsImpl.existsSync(current)) fsImpl.mkdirSync(current);
    const stat = fsImpl.lstatSync(current);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`${label} parent must be a real directory, not a symlink.`);
    }
    const realCurrent = fsImpl.realpathSync(current);
    if (realCurrent !== realRoot && !realCurrent.startsWith(`${realRoot}${path.sep}`)) {
      throw new Error(`${label} parent resolves outside the project.`);
    }
  }
  return assertSafeDestination(realRoot, path.relative(realRoot, absolute), label, fsImpl);
}

module.exports = {
  assertSafeDestination,
  canonicalRoot,
  ensureSafeDestinationParent,
  resolveContainedDirectory,
  resolveContainedFile,
};
