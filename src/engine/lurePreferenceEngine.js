const { clamp } = require('./random');
const { getLureLengthMm } = require('./presentationSize');

// Accidental bycatch is disabled in the targeting model. If a species has no
// compatible style/size preference for the selected lure, it does not enter
// the bite pool.
const ACCIDENTAL_LURE_SCORE = 0;
const TROLLING_STYLES = new Set(['trolling_minnow', 'trolling_skirt', 'trolling_swimbait']);

// A lure's action and presentation impose an additional target-family filter.
// Species still need a matching species-level style/size preference below;
// this simply prevents a generic family profile from making an unrelated fish
// eligible (for example, a small estuary fish taking a heavy offshore jig).
const LURE_STYLE_TARGET_PROFILES = Object.freeze({
  blade: ['bream', 'flathead', 'jack', 'wrasse', 'reef', 'bottom'],
  crankbait: ['bream', 'flathead', 'jack', 'wrasse', 'whiting'],
  creature_bait: ['bream', 'jack', 'wrasse', 'reef', 'bottom'],
  grub: ['bream', 'whiting', 'flathead', 'jack', 'wrasse', 'threadfin'],
  hardbody: ['jack', 'tailor', 'pelagic', 'mackerel', 'snapper', 'reef'],
  jerk_shad: ['flathead', 'jack', 'threadfin', 'snapper', 'reef', 'bottom'],
  jerkbait: ['flathead', 'jack', 'tailor', 'pelagic', 'mackerel', 'threadfin', 'snapper', 'reef'],
  jig: ['pelagic', 'mackerel', 'snapper', 'reef', 'bottom', 'tuna', 'marlin', 'wrasse'],
  lipless_crank: ['flathead', 'jack', 'snapper', 'reef', 'bottom'],
  metal_slice: ['tailor', 'pelagic', 'mackerel', 'tuna', 'marlin'],
  micro_jig: ['pelagic', 'mackerel', 'snapper', 'reef', 'wrasse', 'tuna'],
  minnow: ['jack', 'tailor', 'pelagic', 'mackerel', 'threadfin', 'snapper', 'reef', 'tuna'],
  paddle_tail: ['flathead', 'jack', 'threadfin', 'snapper', 'reef', 'bottom'],
  popper: ['jack', 'tailor', 'pelagic', 'mackerel', 'tuna', 'marlin'],
  slow_pitch_jig: ['snapper', 'reef', 'bottom', 'pelagic', 'mackerel', 'tuna', 'wrasse'],
  soft_plastic: ['bream', 'flathead', 'jack', 'threadfin', 'snapper', 'reef', 'bottom', 'wrasse'],
  squid_jig: ['squid'],
  squid_vibe: ['flathead', 'threadfin', 'snapper', 'reef', 'bottom'],
  stickbait: ['jack', 'tailor', 'pelagic', 'mackerel', 'tuna', 'marlin'],
  surface: ['bream', 'whiting', 'jack', 'tailor', 'pelagic'],
  trolling_minnow: ['mackerel', 'tuna', 'marlin', 'pelagic'],
  trolling_skirt: ['tuna', 'marlin'],
  trolling_swimbait: ['tuna', 'marlin', 'pelagic'],
  twitchbait: ['flathead', 'jack', 'tailor', 'mackerel', 'pelagic', 'threadfin'],
  vibe: ['flathead', 'threadfin', 'snapper', 'reef', 'bottom'],
  walking_bait: ['bream', 'whiting', 'jack', 'tailor', 'pelagic'],
});

function lureTargetProfileMatches(species, lure) {
  const allowed = Array.isArray(lure.targetProfiles)
    ? lure.targetProfiles
    : LURE_STYLE_TARGET_PROFILES[lure.lureStyle];
  if (!Array.isArray(allowed) || !allowed.length) return false;
  const tags = species?.tags || [];
  return allowed.some((profile) => tags.includes(profile));
}

function getLureSizeMm(lure) {
  const explicit = Number(lure?.sizeMm);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  return getLureLengthMm(lure);
}

/**
 * Return the best configured species/lure match. A lure outside the species'
 * presentation band loses attraction and is eventually excluded completely;
 * there is no minimum 18% attraction floor for grossly mismatched sizes.
 */
function getLurePreferenceMatch(species, lure) {
  if (!species || !lure?.lureStyle) return null;
  if (!lureTargetProfileMatches(species, lure)) {
    return { preference: null, score: 0, sizeProgress: null, inPreferredSizeBand: false };
  }
  if (Array.isArray(lure.targetSpeciesIds) && !lure.targetSpeciesIds.includes(species.id)) {
    return { preference: null, score: 0, sizeProgress: null, inPreferredSizeBand: false };
  }

  const lureSizeMm = getLureSizeMm(lure);
  const matches = (species.lurePreferences || [])
    .filter((preference) => Array.isArray(preference.styles) && preference.styles.includes(lure.lureStyle))
    .map((preference) => {
      const attraction = Math.max(0, Number(preference.attraction) || 0);
      if (!attraction) return { preference, score: 0, sizeProgress: null, inPreferredSizeBand: false };
      if (lureSizeMm === null || !Number.isFinite(lureSizeMm)) {
        return { preference, score: attraction * 0.8, sizeProgress: null, inPreferredSizeBand: false };
      }

      const minMm = Number(preference.minMm);
      const maxMm = Number(preference.maxMm);
      if (!Number.isFinite(minMm) || !Number.isFinite(maxMm) || maxMm <= minMm) {
        return { preference, score: attraction * 0.8, sizeProgress: null, inPreferredSizeBand: false };
      }

      if (lureSizeMm >= minMm && lureSizeMm <= maxMm) {
        return {
          preference,
          score: attraction,
          sizeProgress: clamp((lureSizeMm - minMm) / (maxMm - minMm), 0, 1),
          inPreferredSizeBand: true,
        };
      }

      // Dedicated squid jigs are strictly size-banded. Trolling lures also
      // have a narrower tolerance because a 250 mm skirt should not catch a
      // juvenile baitfish simply because both entries share a broad profile.
      if (lure.lureStyle === 'squid_jig') {
        return { preference, score: 0, sizeProgress: null, inPreferredSizeBand: false };
      }
      const belowBand = lureSizeMm < minMm;
      const distance = belowBand ? minMm - lureSizeMm : lureSizeMm - maxMm;
      const bandWidth = Math.max(12, maxMm - minMm);
      const toleranceBands = TROLLING_STYLES.has(lure.lureStyle) ? 0.45 : 0.6;
      const maxDistance = bandWidth * toleranceBands;
      if (distance >= maxDistance) {
        return { preference, score: 0, sizeProgress: null, inPreferredSizeBand: false };
      }

      const fit = clamp(1 - distance / maxDistance, 0, 1);
      const score = attraction * (0.18 + 0.82 * fit);
      return {
        preference,
        score,
        sizeProgress: belowBand ? 0 : 1,
        inPreferredSizeBand: false,
      };
    })
    .sort((a, b) => b.score - a.score || Number(b.inPreferredSizeBand) - Number(a.inPreferredSizeBand));

  return matches[0] || null;
}

function scoreLurePreference(species, lure) {
  if (!species || !lure) return 0;
  if (lure.lureStyle === 'squid_jig' && !(species.tags || []).includes('squid')) return 0;
  const match = getLurePreferenceMatch(species, lure);
  let score = match?.score || 0;
  if (score <= 0) return 0;

  // The giant EGI is a specialist target for the two largest squid species.
  // Colossal Squid remains rare, but its attraction is intentionally weighted
  // up relative to ordinary giant-squid encounters on this particular jig.
  if (lure.id === 'australian_squid_jig_giant_7_0') {
    if (species.id === 'colossal_squid') score *= 2.0;
    else if (species.id === 'giant_squid') score *= 2.0;
  }
  return score;
}

module.exports = { ACCIDENTAL_LURE_SCORE, LURE_STYLE_TARGET_PROFILES, lureTargetProfileMatches, getLurePreferenceMatch, scoreLurePreference };
