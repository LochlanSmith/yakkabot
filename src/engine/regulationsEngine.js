const profiles = require('../../data/regulations');
const { byId: fishById } = require('../../data/fish');
const { getDateKeyInTimeZone } = require('../utils/dates');

/**
 * Return total length (TL) for a fish record. Catalogue species with an explicit
 * FL weight model are converted using a NSW profile's species-specific relation.
 * For minimum-size checks without a conversion, raw FL is compared to the TL
 * minimum; because FL is no longer than TL, this is conservative (may release
 * some legal fish, but will not make an undersized fish eligible).
 */
function toTotalLengthCm(species, lengthCm, profile) {
  if (!species || !Number.isFinite(Number(lengthCm))) return null;
  const length = Number(lengthCm);
  if ((species.gameLengthBasis || species.weightLengthBasis) !== 'FL') return length;
  const conversion = profile.lengthConversions?.[species.id];
  if (!conversion) return null;
  return conversion.a * length + conversion.b;
}

function isLengthInGroup(entry, group, profile) {
  if (group.excludeSpeciesIds?.includes(entry.fishId)) return false;
  if (group.alwaysCountsSpeciesIds?.includes(entry.fishId)) return true;
  const species = fishById.get(entry.fishId);
  const totalLength = toTotalLengthCm(species, Number(entry.lengthCm), profile);
  // Unknown conversions are counted in the constrained group, never ignored.
  if (!Number.isFinite(totalLength)) return true;
  if (Number.isFinite(group.minLengthCm) && totalLength < group.minLengthCm) return false;
  if (Number.isFinite(group.minLengthCmExclusive) && totalLength <= group.minLengthCmExclusive) return false;
  if (Number.isFinite(group.maxLengthCm) && totalLength > group.maxLengthCm) return false;
  if (Number.isFinite(group.maxLengthCmExclusive) && totalLength >= group.maxLengthCmExclusive) return false;
  return true;
}

function evaluateRetention({ species, lengthCm, profileId = 'none', dailyRetainedCatches = [] }) {
  if (!profileId || profileId === 'none') {
    return {
      canKeep: true,
      applied: false,
      reason: null,
      note: 'No state/territory regulation profile is selected.',
    };
  }

  const profile = profiles[profileId];
  if (!profile) {
    return {
      canKeep: false,
      applied: false,
      reason: `Regulation profile "${profileId}" is not installed.`,
      note: 'Catch released because a configured profile could not be found.',
    };
  }

  const rule = profile.rules?.[species.id] || {};
  if (rule.protected) {
    return { canKeep: false, applied: true, reason: `${species.name} is protected or release-only under ${profile.name}.` };
  }

  const totalLengthCm = toTotalLengthCm(species, lengthCm, profile);
  const isForkLength = (species.gameLengthBasis || species.weightLengthBasis) === 'FL';
  const minimumLengthToCompare = isForkLength && Number.isFinite(rule.minCmFL)
    ? Number(lengthCm)
    : (Number.isFinite(totalLengthCm) ? totalLengthCm : Number(lengthCm));
  const minimumLimit = isForkLength && Number.isFinite(rule.minCmFL) ? rule.minCmFL : rule.minCm;

  if (Number.isFinite(minimumLimit) && minimumLengthToCompare < minimumLimit) {
    return {
      canKeep: false,
      applied: true,
      reason: `Undersized: ${Number(lengthCm).toFixed(1)} cm ${isForkLength ? 'FL' : 'TL'}; the NSW minimum is ${rule.minCm} cm TL${isForkLength ? ` (game threshold: ${minimumLimit} cm FL)` : ''}.`,
    };
  }

  if (Number.isFinite(rule.maxCm)) {
    // A maximum slot size must not be checked using unconverted FL, as that
    // could accidentally retain fish whose true TL exceeds the upper limit.
    if (isForkLength && !Number.isFinite(totalLengthCm)) {
      return {
        canKeep: false,
        applied: true,
        reason: `Released conservatively: the NSW maximum-size check for ${species.name} needs a verified FL-to-TL conversion.`,
      };
    }
    const maxLengthToCompare = Number.isFinite(totalLengthCm) ? totalLengthCm : Number(lengthCm);
    if (maxLengthToCompare > rule.maxCm) {
      return { canKeep: false, applied: true, reason: `Over maximum size: ${maxLengthToCompare.toFixed(1)} cm TL; maximum is ${rule.maxCm} cm TL.` };
    }
  }

  const earlierCatches = Array.isArray(dailyRetainedCatches) ? dailyRetainedCatches : [];
  for (const group of Object.values(profile.bagGroups || {})) {
    if (!group.speciesIds?.includes(species.id)) continue;
    const count = earlierCatches.filter((entry) =>
      group.speciesIds.includes(entry.fishId) && isLengthInGroup(entry, group, profile),
    ).length;

    if (isLengthInGroup({ fishId: species.id, lengthCm }, group, profile) && count >= group.dailyLimit) {
      return {
        canKeep: false,
        applied: true,
        reason: `Daily bag limit reached for ${group.name} (${group.dailyLimit}).`,
      };
    }
  }

  const individualLimit = Number.isFinite(rule.bagLimit)
    ? rule.bagLimit
    : (Object.values(profile.bagGroups || {}).some((group) => group.speciesIds?.includes(species.id))
      ? null
      : profile.defaultBagLimit);

  if (Number.isFinite(individualLimit)) {
    const count = earlierCatches.filter((entry) => entry.fishId === species.id).length;
    if (count >= individualLimit) {
      return {
        canKeep: false,
        applied: true,
        reason: `Daily bag limit reached for ${species.name} (${individualLimit}).`,
      };
    }
  }

  return {
    canKeep: true,
    applied: true,
    reason: null,
    note: rule.minCm || rule.minCmFL || rule.maxCm || Number.isFinite(rule.bagLimit)
      ? null
      : 'No species-specific size or bag limit is listed in this profile; the NSW default daily bag limit is applied.',
  };
}

function filterCatchableFish(fishList, profileId = 'none', now = new Date()) {
  if (!profileId || profileId === 'none') return fishList;
  const profile = profiles[profileId];
  if (!profile) return fishList;
  const today = getDateKeyInTimeZone(now, profile.timezone || 'Australia/Sydney');
  return fishList.filter((species) => {
    const rule = profile.rules?.[species.id];
    if (!rule?.lineFishingProhibited) return true;
    return Boolean(rule.lineFishingProhibitedUntil && today >= rule.lineFishingProhibitedUntil);
  });
}

module.exports = { evaluateRetention, filterCatchableFish, toTotalLengthCm };
