/**
 * Live-bait storage uses capacity units rather than a simple fish count.
 * Any catalogued fish or squid can be transferred when the individual
 * specimen fits the largest tank's length limit and its own species size band.
 * All fish lengths are centimetres.
 */
const bucketCatalogue = require('../../data/catalog/buckets');

function bucketMaxBaitLengthCm(bucket) {
  const max = Number(bucket?.maxBaitLengthCm);
  return Number.isFinite(max) && max > 0 ? max : Infinity;
}

const MAX_LIVE_BAIT_LENGTH_CM = bucketCatalogue.reduce(
  (largest, bucket) => Math.max(largest, bucketMaxBaitLengthCm(bucket)),
  0,
);

function liveBaitStorageUnits(lengthCm) {
  const length = Math.max(0, Number(lengthCm) || 0);
  if (length <= 20) return 1;
  if (length <= 35) return 2;
  if (length <= 55) return 3;
  if (length <= 75) return 5;
  if (length <= 100) return 8;
  if (length <= MAX_LIVE_BAIT_LENGTH_CM) return 12;
  return Infinity;
}

function bucketCapacityUnits(bucket) {
  return Math.max(0, Number(bucket?.capacityUnits ?? bucket?.capacity) || 0);
}

/**
 * Return the overlap between the species' possible caught-length range and
 * the largest bucket's maximum specimen length. Legacy isLiveBaitFish and
 * liveBaitSizeCm flags remain as descriptive/preference metadata only; they
 * are no longer an eligibility whitelist.
 */
function getLiveBaitEligibleRangeCm(species, maximumLengthCm = MAX_LIVE_BAIT_LENGTH_CM) {
  const speciesMin = Number(species?.lengthCm?.min);
  const speciesMax = Number(species?.lengthCm?.max);
  const tankMax = Number(maximumLengthCm);
  if (!species?.id || !Number.isFinite(speciesMin) || !Number.isFinite(speciesMax)
    || speciesMin <= 0 || speciesMax < speciesMin
    || !Number.isFinite(tankMax) || tankMax <= 0) return null;

  const min = speciesMin;
  const max = Math.min(speciesMax, tankMax);
  return max >= min ? { min, max } : null;
}

function isLiveBaitEligible(species, lengthCm, maximumLengthCm = MAX_LIVE_BAIT_LENGTH_CM) {
  const length = Number(lengthCm);
  const range = getLiveBaitEligibleRangeCm(species, maximumLengthCm);
  return Boolean(range && Number.isFinite(length) && length >= range.min && length <= range.max);
}

function canStoreLiveBait(bucket, usedUnits, lengthCm) {
  if (!bucket) return false;
  const length = Number(lengthCm) || 0;
  const requiredUnits = liveBaitStorageUnits(length);
  return length > 0
    && Number.isFinite(requiredUnits)
    && length <= bucketMaxBaitLengthCm(bucket)
    && Number(usedUnits || 0) + requiredUnits <= bucketCapacityUnits(bucket);
}

const LIVE_BAIT_AUTO_ID = 'livebait:auto';

// Storage rows are inserted in catch order. The lowest database ID is the
// oldest fish, so automatic mode always uses FIFO order, never predator-aware
// bait selection.
function getOldestLiveBait(specimens = []) {
  if (!Array.isArray(specimens) || !specimens.length) return null;
  return [...specimens]
    .filter((entry) => entry && Number.isFinite(Number(entry.id)))
    .sort((a, b) => Number(a.id) - Number(b.id))[0] || null;
}

function isLiveBaitAutoSelection(value) {
  return String(value || '') === LIVE_BAIT_AUTO_ID;
}

function parseLiveBaitSelection(value) {
  const match = /^livebait:([a-z0-9_]+)(?::(\d+))?$/.exec(String(value || ''));
  return match ? { fishId: match[1], recordId: match[2] ? Number(match[2]) : null } : null;
}

module.exports = {
  LIVE_BAIT_AUTO_ID,
  MAX_LIVE_BAIT_LENGTH_CM,
  isLiveBaitAutoSelection,
  getOldestLiveBait,
  liveBaitStorageUnits,
  bucketCapacityUnits,
  bucketMaxBaitLengthCm,
  getLiveBaitEligibleRangeCm,
  isLiveBaitEligible,
  canStoreLiveBait,
  parseLiveBaitSelection,
};
