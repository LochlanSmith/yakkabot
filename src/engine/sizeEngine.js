const { clamp } = require('./random');
const { getLurePreferenceMatch } = require('./lurePreferenceEngine');
const { getSpeciesPresentationBounds } = require('./presentationSize');

/**
 * Generate a fish length inside the size band that can realistically take the
 * selected presentation. The eligibility filter and the final length roll
 * must use the same bounds; otherwise a species can qualify because its upper
 * range is large enough, then the generator can still produce a tiny specimen.
 */
function generateFishLength(species, presentation, random = Math.random) {
  const bounds = getSpeciesPresentationBounds(species, presentation);
  if (!bounds) return NaN;

  const { min, max } = bounds;
  if (max <= min) return Math.round(min * 10) / 10;

  let bias = species.sizeBias ?? 2.5;

  if (presentation?.mode === 'lure' && presentation.item?.sizeMm) {
    const match = getLurePreferenceMatch(species, presentation.item);
    if (match && match.sizeProgress !== null) {
      const preference = match.preference;
      const smallLureFactor = preference.smallSizeBiasFactor ?? 1.08;
      const largeLureFactor = preference.largeSizeBiasFactor ?? 0.9;
      const lureSizeFactor = smallLureFactor + (largeLureFactor - smallLureFactor) * match.sizeProgress;
      bias *= clamp(lureSizeFactor, 0.82, 1.12);
    }
  }

  // Deepwater squid jigs are very large presentations. They should skew the
  // catch distribution toward larger mantle lengths rather than repeatedly
  // producing specimens just above the minimum size gate.
  if (presentation?.mode === 'lure' && presentation.item?.lureStyle === 'squid_jig') {
    const jigSizeMm = Number(presentation.item.sizeMm);
    if (jigSizeMm >= 200) bias = Math.min(bias, 1.25);
    else if (jigSizeMm >= 175) bias = Math.min(bias, 1.65);
  }

  bias = clamp(bias, 1.05, 5);
  const fraction = Math.pow(random(), bias);
  const rawLength = min + (max - min) * fraction;
  return Math.round(rawLength * 10) / 10;
}

// Unique fish are the only catches allowed to exceed the species' configured
// maximum. Their length is rolled 1.5–15% above that maximum, which guarantees
// they are larger than every normal or Trophy specimen of the same species.
function rollUniqueLength(species, random = Math.random) {
  const max = Number(species?.lengthCm?.max);
  if (!Number.isFinite(max) || max <= 0) {
    throw new Error(`Cannot generate a Unique size for ${species?.id || species?.name || 'a species'} without a valid lengthCm.max.`);
  }

  const extension = 1.015 + Math.pow(clamp(random(), 0, 1), 1.35) * 0.135;
  const rolledLength = Math.round(max * extension * 10) / 10;
  // Keep the result strictly above max after rounding to the game's 0.1 cm
  // display precision, including species whose maximum has decimal places.
  const firstTenthAboveMaximum = (Math.floor(max * 10 + 1e-9) + 1) / 10;
  return {
    lengthCm: Math.max(rolledLength, firstTenthAboveMaximum),
    isOversized: true,
  };
}

function estimateFishWeight(species, lengthCm) {
  const coefficient = species.weightCoefficient ?? 0.00001;
  const exponent = species.weightExponent ?? 3;
  const weight = coefficient * Math.pow(lengthCm, exponent);
  return Math.max(0.03, Math.round(weight * 100) / 100);
}

function isTrophy(species, lengthCm) {
  const min = Number(species?.lengthCm?.min);
  const max = Number(species?.lengthCm?.max);
  const length = Number(lengthCm);
  if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(length) || max < min) return false;
  const range = max - min;
  return length >= max - range * 0.08 && length <= max;
}

module.exports = { generateFishLength, rollUniqueLength, estimateFishWeight, isTrophy };
