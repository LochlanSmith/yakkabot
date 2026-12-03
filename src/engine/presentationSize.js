// Presentation-size selectivity for bait, live bait and hard/soft lures.
// Lengths are centimetres for fish and millimetres for lures.

const BAIT_MIN_TARGET_LENGTH_CM = Object.freeze({
  bread: 6,
  prawn: 12,
  pilchard: 18,
  squid: 20,
  whitebait: 12,
  worm: 7,
  green_weed: 8,
  yabbies: 12,
  cut_bait: 24,
  mullet: 28,
  pipi: 10,
  mussel: 11,
});

// Live-bait predator ratios are configured on each fish species in the fish
// factory (generally 2.5x–2.7x). The fallback remains deliberately strict.
const LIVE_BAIT_MIN_PREDATOR_LENGTH_MULTIPLIER = 2.6;

const WEIGHT_SIZED_LURE_STYLES = new Set([
  'metal_slice', 'jig', 'slow_pitch_jig', 'micro_jig', 'blade', 'vibe', 'squid_vibe',
]);
const TROLLING_LURE_STYLES = new Set(['trolling_minnow', 'trolling_skirt', 'trolling_swimbait']);

// Large specialist squid jigs should select adult-sized deepwater squid, not
// juveniles that happen to be inside the species' broad catalogue range.
// Values are mantle length (ML) and are gameplay selectivity thresholds.
const SQUID_JIG_MIN_TARGET_LENGTH_CM = Object.freeze({
  australian_squid_jig_deepsea_6_0: Object.freeze({ giant_squid: 100, colossal_squid: 125 }),
  australian_squid_jig_giant_7_0: Object.freeze({ giant_squid: 150, colossal_squid: 175 }),
});

function getLiveBaitLengthCm(presentation) {
  const specimen = presentation?.item?.liveBaitSpecimen;
  const value = Number(specimen?.lengthCm ?? specimen?.length_cm);
  return Number.isFinite(value) && value > 0 ? value : null;
}

// Metal slices and jigs often have no published body length in the catalogue.
// Estimate a conservative physical length from their mass so a heavy jig is
// not treated as a tiny presentation merely because sizeMm is null.
function getLureLengthMm(item) {
  const explicit = Number(item?.sizeMm);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;

  if (item?.lureStyle === 'squid_jig') return null;
  const weightG = Number(item?.weightG);
  if (!Number.isFinite(weightG) || weightG <= 0 || !WEIGHT_SIZED_LURE_STYLES.has(item?.lureStyle)) return null;
  return 45 + (10 * Math.sqrt(weightG));
}

function getMinimumTargetLengthCm(presentation, species = null) {
  if (!presentation?.item) return 0;

  if (presentation.mode === 'bait') {
    const explicit = Number(presentation.item.minTargetFishLengthCm);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    return BAIT_MIN_TARGET_LENGTH_CM[presentation.item.baitType] ?? 0;
  }

  if (presentation.mode === 'livebait') {
    const baitLengthCm = getLiveBaitLengthCm(presentation);
    // A predator should be appreciably longer than the baitfish it swallows.
    // This leaves room for tuna and sharks to take large baits while preventing
    // small fish from being selected for oversized live offerings.
    const configuredRatio = Number(species?.liveBaitMinPredatorLengthRatio);
    // Fish predators use the default 2.6x size rule (or a stricter
    // species-specific ratio). Large squid are measured by mantle length,
    // not total body length, so their explicit sub-2.5 ratios are intentional.
    const predatorRatio = Number.isFinite(configuredRatio)
      ? Math.max(0.5, configuredRatio)
      : LIVE_BAIT_MIN_PREDATOR_LENGTH_MULTIPLIER;
    return Number.isFinite(baitLengthCm) && baitLengthCm > 0
      ? baitLengthCm * predatorRatio
      : 0;
  }

  if (presentation.mode === 'lure') {
    // Large deepwater squid jigs use explicit mantle-length floors. Ordinary
    // EGI jigs retain the catalogue's normal size range.
    if (presentation.item.lureStyle === 'squid_jig') {
      return SQUID_JIG_MIN_TARGET_LENGTH_CM[presentation.item.id]?.[species?.id] ?? 0;
    }
    const lureLengthMm = getLureLengthMm(presentation.item);
    if (!lureLengthMm) return 0;
    // Offshore trolling presentations are not plausible targets for juvenile
    // fish. Require a substantially larger fish than the lure, with a 55 cm
    // floor for small trolling minnows. Other casting lures retain the more
    // permissive 3.2x ratio so finesse tackle remains useful.
    if (TROLLING_LURE_STYLES.has(presentation.item.lureStyle)) {
      return Math.max(55, (lureLengthMm / 10) * 4.0);
    }
    return (lureLengthMm / 10) * 3.2;
  }

  return 0;
}

function getSpeciesPresentationBounds(species, presentation) {
  if (!species?.lengthCm) return null;

  let min = Number(species.lengthCm.min);
  let max = Number(species.lengthCm.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) return null;

  if (presentation?.mode === 'sabiki') {
    // Both the species' safe/catchable Sabiki window and the rig's size tier
    // apply. Intersect them instead of allowing the rig to override the
    // species limits (which could otherwise generate undersized specimens).
    const speciesSabikiMin = Number(species.sabikiSizeCm?.min);
    const speciesSabikiMax = Number(species.sabikiSizeCm?.max);
    const rigSabikiMin = Number(presentation.item?.sabikiSizeCm?.min);
    const rigSabikiMax = Number(presentation.item?.sabikiSizeCm?.max);
    if (Number.isFinite(speciesSabikiMin)) min = Math.max(min, speciesSabikiMin);
    if (Number.isFinite(speciesSabikiMax)) max = Math.min(max, speciesSabikiMax);
    if (Number.isFinite(rigSabikiMin)) min = Math.max(min, rigSabikiMin);
    if (Number.isFinite(rigSabikiMax)) max = Math.min(max, rigSabikiMax);
  } else {
    min = Math.max(min, getMinimumTargetLengthCm(presentation, species));
    if (presentation?.mode === 'livebait') {
      const baitLengthCm = getLiveBaitLengthCm(presentation);
      const maximumPreyLengthCm = Number(species.liveBaitMaxPreyLengthCm);
      // Fish-specific prey ceilings are defined in the species factory. A
      // predator cannot select a whole live bait larger than it can swallow.
      if (baitLengthCm !== null && Number.isFinite(maximumPreyLengthCm)
        && maximumPreyLengthCm > 0 && baitLengthCm > maximumPreyLengthCm) return null;
    }
    const baitCeiling = presentation?.mode === 'bait' ? Number(presentation.item?.maxTargetFishLengthCm) : NaN;
    if (Number.isFinite(baitCeiling) && baitCeiling > 0) max = Math.min(max, baitCeiling);
  }

  if (max < min) return null;
  return { min, max };
}

function canSpeciesTakePresentation(species, presentation) {
  return getSpeciesPresentationBounds(species, presentation) !== null;
}

module.exports = {
  BAIT_MIN_TARGET_LENGTH_CM,
  LIVE_BAIT_MIN_PREDATOR_LENGTH_MULTIPLIER,
  SQUID_JIG_MIN_TARGET_LENGTH_CM,
  getLiveBaitLengthCm,
  getLureLengthMm,
  getMinimumTargetLengthCm,
  getSpeciesPresentationBounds,
  canSpeciesTakePresentation,
};
