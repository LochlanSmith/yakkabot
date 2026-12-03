const { saltwaterFish, byId: fishById } = require('../../data/fish');
const { byId: itemById } = require('../../data/catalog');
const { rollBite, scoreSpecies } = require('./biteEngine');
const { weightedChoice } = require('./random');
const { canSpeciesTakePresentation } = require('./presentationSize');
const { isLiveBaitAutoSelection, parseLiveBaitSelection } = require('../utils/liveBait');
const { generateFishLength, rollUniqueLength, estimateFishWeight, isTrophy } = require('./sizeEngine');
const { calculateFight } = require('./fightEngine');
const { evaluateRetention, filterCatchableFish } = require('./regulationsEngine');
const { calculateFishValue, calculateFishingXp, getCatchQuality } = require('./valuationEngine');

function buildPresentation(player) {
  if (player.active_presentation === 'sabiki') {
    const rig = itemById.get(player.active_item_id);
    if (!rig || rig.category !== 'rig' || rig.rigType !== 'sabiki') {
      throw new Error('Your selected Sabiki rig is invalid. Equip a Sabiki baitcatcher rig with /equip slot:rig.');
    }
    return { mode: 'sabiki', item: rig };
  }
  if (player.active_presentation === 'livebait') {
    const selectedId = String(player.active_item_id || '');
    const selection = parseLiveBaitSelection(selectedId);
    const specimen = player.active_livebait_specimen || null;
    const automatic = isLiveBaitAutoSelection(selectedId);

    if (!specimen) {
      return {
        mode: 'livebait',
        item: {
          id: selectedId,
          name: automatic ? 'Live bait · oldest first (bucket empty)' : 'Selected live bait (no longer stored)',
          category: 'livebait',
          liveBaitAuto: automatic,
          liveBaitFish: null,
          liveBaitSpecimen: null,
        },
      };
    }

    const fishId = specimen.fish_id || player.active_livebait_fish_id || selection?.fishId;
    const fish = fishById.get(fishId);
    if (!fish) throw new Error('Your stored live-bait fish is not in the fish catalogue.');
    const lengthCm = Number(specimen.length_cm);
    const weightKg = Number(specimen.weight_kg);
    const specimenText = Number.isFinite(lengthCm) ? ` · ${lengthCm.toFixed(0)} cm` : '';
    const name = automatic
      ? `Live bait · oldest first: ${fish.name}${specimenText}`
      : `Live ${fish.name}${specimenText}`;

    return {
      mode: 'livebait',
      item: {
        id: selectedId,
        name,
        category: 'livebait',
        liveBaitAuto: automatic,
        liveBaitFish: fish,
        liveBaitSpecimen: {
          recordId: Number(specimen.id),
          lengthCm,
          weightKg,
        },
      },
    };
  }
  const item = itemById.get(player.active_item_id);
  if (!item) throw new Error('Your active bait or lure is not configured. Use /equip to select one.');
  if (player.active_presentation === 'bait' && item.category !== 'bait') throw new Error('Your active bait selection is invalid. Use /equip slot:bait to select bait.');
  if (player.active_presentation === 'lure' && item.category !== 'lure') throw new Error('Your active lure selection is invalid. Use /equip slot:lure to select a lure.');
  return { mode: player.active_presentation, item };
}

function validateFishingSetup({ player, equipment, quantities }) {
  const rod = equipment.rod?.item;
  const line = equipment.line?.item ? { ...equipment.line.item, remainingM: equipment.line.remainingM } : null;
  const reel = equipment.reel?.item || null;
  const rig = equipment.rig?.item || null;
  const bucket = equipment.bucket?.item || null;

  if (!rod) return { type: 'invalid_setup', reason: 'You do not have a rod or handline equipped.' };
  if (!line) return { type: 'invalid_setup', reason: 'You have no fishing line equipped. Buy a spool and equip it with /equip.' };
  const ratedMainlineKg = Number(line.breakingStrainKg);
  if (!Number.isFinite(ratedMainlineKg) || ratedMainlineKg <= 0) {
    return { type: 'invalid_setup', reason: 'Your fishing line must have a positive metric mainline breaking-strain rating in kg (breakingStrainKg). Replace it before fishing.' };
  }
  if (rod.requiresReel && !reel) return { type: 'invalid_setup', reason: 'This rod requires a reel. Equip one with /equip.' };
  const rodSystem = rod.system || 'spinning';
  const reelSystem = reel?.system || 'spinning';
  if (rod.requiresReel && reel && rodSystem !== reelSystem) {
    return {
      type: 'invalid_setup',
      reason: rodSystem === 'overhead'
        ? 'This is an overhead game rod. Equip a matching overhead lever-drag reel, not a spinning reel.'
        : 'This is a spinning rod. Equip a compatible spinning reel; overhead game reels do not fit this rod.',
    };
  }
  // Respect the manufacturer's line class on every rod, not just overhead
  // game rods. This prevents both under-classed mainline on heavy rods and
  // over-classed line on light rods.
  const lineStrengthKg = Number(line.breakingStrainKg);
  const minLineKg = Number(rod.minLineKg);
  const maxLineKg = Number(rod.maxLineKg);
  if (Number.isFinite(minLineKg) && minLineKg > 0 && lineStrengthKg < minLineKg) {
    return { type: 'invalid_setup', reason: `${rod.name} is rated for ${minLineKg}–${maxLineKg || minLineKg} kg line. Your ${lineStrengthKg.toFixed(1)} kg mainline is too light.` };
  }
  if (Number.isFinite(maxLineKg) && maxLineKg > 0 && lineStrengthKg > maxLineKg) {
    return { type: 'invalid_setup', reason: `${rod.name} is rated up to ${maxLineKg} kg line. Your ${lineStrengthKg.toFixed(1)} kg mainline is above its rated class.` };
  }

  if (rodSystem === 'overhead') {
    const minReelDragKg = Number(rod.minReelDragKg);
    if (Number.isFinite(minReelDragKg) && minReelDragKg > 0 && Number(reel?.maxDragKg) < minReelDragKg) {
      return { type: 'invalid_setup', reason: `${rod.name} needs a game reel with at least ${minReelDragKg} kg maximum drag. ${reel?.name || 'Your reel'} is rated to ${Number(reel?.maxDragKg || 0).toFixed(1)} kg.` };
    }
    const maxGameLineKg = Number(reel?.maxGameLineKg);
    if (Number.isFinite(maxGameLineKg) && maxGameLineKg > 0 && lineStrengthKg > maxGameLineKg) {
      return { type: 'invalid_setup', reason: `${reel.name} is game-rated for line up to ${maxGameLineKg} kg. Your ${lineStrengthKg.toFixed(1)} kg mainline is too heavy for this reel.` };
    }
    if (line.lineType === 'mono' && Number(reel?.monoCapacityKg) > 0 && lineStrengthKg > Number(reel.monoCapacityKg)) {
      return { type: 'invalid_setup', reason: `${reel.name} is listed for up to ${reel.monoCapacityKg} kg monofilament. Choose a suitable spool class or larger game reel.` };
    }
  }
  if (line.remainingM !== undefined && line.remainingM < 5) {
    return { type: 'invalid_setup', code: 'line_depleted', remainingM: line.remainingM, reason: `Your line had only ${Number(line.remainingM).toFixed(0)} m remaining, below the 5 m minimum. The spool has been discarded. Equip a fresh spool before fishing again.` };
  }
  let presentation;
  try { presentation = buildPresentation(player); } catch (error) { return { type: 'invalid_setup', reason: error.message }; }

  if (presentation.mode === 'lure') {
    const lureStyle = presentation.item.lureStyle;
    const overheadTrollingStyles = new Set(['trolling_minnow', 'trolling_skirt', 'trolling_swimbait']);
    const deepwaterSquidJig = rod.deepwaterJigging === true && lureStyle === 'squid_jig';
    if (rodSystem === 'overhead' && !overheadTrollingStyles.has(lureStyle) && !deepwaterSquidJig) {
      return { type: 'invalid_setup', reason: 'Overhead game rods are for trolling lures. Specialist deepwater rods can also use squid jigs. Choose a compatible lure in /equip slot:lure.' };
    }
    if (rodSystem !== 'spinning' && rodSystem !== 'overhead') {
      return { type: 'invalid_setup', reason: 'This rod system is not configured for lure fishing.' };
    }
    const lureWeightG = Number(presentation.item.weightG);
    if (Number.isFinite(lureWeightG) && lureWeightG > 0) {
      const isJig = ['jig', 'squid_jig', 'slow_pitch_jig', 'micro_jig'].includes(lureStyle);
      const applicableMax = rodSystem === 'overhead'
        ? Number(rod.maxTrollWeightG)
        : isJig ? Number(rod.maxJigWeightG || rod.maxLureWeightG) : Number(rod.maxLureWeightG);
      if (applicableMax > 0 && lureWeightG > applicableMax) {
        const ratingLabel = rodSystem === 'overhead' ? 'trolling-lure rating' : isJig ? 'jig rating' : 'casting rating';
        return { type: 'invalid_setup', reason: `${presentation.item.name} weighs ${lureWeightG} g, above your rod's ${applicableMax} g ${ratingLabel}. Equip a more suitable rod.` };
      }
    }
    const minLineClassKg = Number(presentation.item.minLineClassKg);
    if (rodSystem === 'overhead' && Number.isFinite(minLineClassKg) && minLineClassKg > Number(line.breakingStrainKg)) {
      return { type: 'invalid_setup', reason: `${presentation.item.name} requires at least ${minLineClassKg} kg game line. Your mainline is ${Number(line.breakingStrainKg).toFixed(1)} kg.` };
    }
  }

  if (presentation.mode === 'livebait' && !bucket) return { type: 'invalid_setup', reason: 'Live-bait fishing needs a live-bait bucket equipped. Buy and equip one with /equip.' };
  if (presentation.mode === 'livebait' && !presentation.item.liveBaitSpecimen) {
    const automatic = presentation.item.liveBaitAuto;
    return {
      type: 'out_of_presentation',
      reason: automatic
        ? 'Your live-bait bucket is empty. Live-bait mode remains equipped; transfer eligible catches into your bucket and your next cast will use the oldest stored fish.'
        : 'Your selected live-bait fish is no longer in storage. Choose another fish or switch to automatic oldest-first live-bait mode.',
      presentation,
    };
  }
  if (presentation.mode === 'sabiki') {
    if (!bucket) return { type: 'invalid_setup', reason: 'Sabiki fishing needs a live-bait bucket equipped. Buy and equip one with /equip.' };
    if (!rig || rig.rigType !== 'sabiki' || rig.id !== presentation.item.id) return { type: 'invalid_setup', reason: 'Equip your Sabiki baitcatcher rig in the rig slot.' };
    const requiredRodClassKg = Number(rig.minRodLineKg) || 0;
    const requiredLineKg = Number(rig.minLineKg) || 0;
    const requiredDragKg = Number(rig.minReelDragKg) || 0;
    if (requiredRodClassKg > 0 && Number(rod.maxLineKg) < requiredRodClassKg) {
      return { type: 'invalid_setup', reason: `${rig.name} needs a rod rated for at least ${requiredRodClassKg.toFixed(1)} kg line. Your rod is rated to ${Number(rod.maxLineKg || 0).toFixed(1)} kg.` };
    }
    if (requiredLineKg > 0 && lineStrengthKg < requiredLineKg) {
      return { type: 'invalid_setup', reason: `${rig.name} needs at least ${requiredLineKg.toFixed(1)} kg mainline. Your line is ${lineStrengthKg.toFixed(1)} kg.` };
    }
    if (requiredDragKg > 0 && Number(reel?.maxDragKg || 0) < requiredDragKg) {
      return { type: 'invalid_setup', reason: `${rig.name} needs a reel with at least ${requiredDragKg.toFixed(1)} kg maximum drag.` };
    }
  }
  if (['bait', 'livebait'].includes(presentation.mode) && !rig) return { type: 'invalid_setup', reason: 'Bait fishing needs a rig equipped. Buy and equip a rig with /equip.' };
  if (presentation.mode !== 'sabiki' && (quantities[presentation.item.id] || 0) < 1) {
    const label = presentation.mode === 'bait' ? 'bait' : presentation.mode === 'livebait' ? 'live baitfish' : 'that lure';
    return { type: 'out_of_presentation', reason: `You are out of ${label}. Buy more or equip another option.`, presentation };
  }
  return null;
}

function rollSabikiSchoolCount(rig, random = Math.random) {
  const maxHooks = Math.max(1, Math.min(6, Math.floor(Number(rig?.maxCatchCount || rig?.hookCount || 6))));
  const weights = [0.34, 0.28, 0.18, 0.11, 0.06, 0.03].slice(0, maxHooks);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < weights.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return index + 1;
  }
  return maxHooks;
}

function chooseSabikiSpecies(eligibleFish, presentation, rig, usedSpeciesIds, random = Math.random) {
  const unused = eligibleFish.filter((fish) => !usedSpeciesIds.has(fish.id));
  const candidates = unused.length ? unused : eligibleFish;
  return weightedChoice(candidates, (fish) => scoreSpecies(fish, presentation, rig), random);
}

function rollUniqueCatch(species, random = Math.random) {
  const chance = ({ common: 0.0007, uncommon: 0.0011, rare: 0.0018, legendary: 0.0028 }[species?.rarity] || 0.0007);
  return random() < chance;
}

// Apply special size and quality only after a fish has been landed. This keeps
// the existing bite/fight sequence intact while ensuring Unique XP, weight,
// value, retention and records all use the Unique specimen's actual size.
function finaliseLandedFish(specimen, random = Math.random) {
  const isUnique = rollUniqueCatch(specimen.species, random);
  const uniqueSize = isUnique
    ? rollUniqueLength(specimen.species, random)
    : { lengthCm: specimen.lengthCm, isOversized: false };
  const lengthCm = uniqueSize.lengthCm;
  const trophy = isUnique ? false : specimen.trophy;
  const weightKg = isUnique
    ? estimateFishWeight(specimen.species, lengthCm)
    : specimen.weightKg;

  return {
    ...specimen,
    lengthCm,
    weightKg,
    trophy,
    isUnique,
    isOversized: uniqueSize.isOversized,
    catchQuality: getCatchQuality({ isUnique, isTrophy: trophy, isOversized: uniqueSize.isOversized }),
  };
}

function runFishingSimulation({ player, equipment, quantities, random = Math.random, regulationProfile = 'none', dailyRetainedCatches = [], fishPool = saltwaterFish, biteChanceMultiplier = 1, hookChanceMultiplier = 1 }) {
  const validation = validateFishingSetup({ player, equipment, quantities });
  if (validation) return validation;
  const rod = equipment.rod?.item;
  const line = equipment.line?.item ? { ...equipment.line.item, remainingM: equipment.line.remainingM } : null;
  const reel = equipment.reel?.item || null;
  const rig = equipment.rig?.item || null;
  const leader = equipment.leader?.item || null;
  const bucket = equipment.bucket?.item || null;
  const presentation = buildPresentation(player);

  let eligibleFish = filterCatchableFish(fishPool, regulationProfile);
  if (presentation.mode === 'sabiki') {
    eligibleFish = eligibleFish.filter((fish) => fish.isLiveBaitFish
      && fish.liveBaitSizeCm
      && fish.sabikiEligible === true
      && fish.sabikiSizeCm);
  }
  // Remove species whose entire size range is incompatible with the active
  // presentation before rolling a bite. Sabiki only considers baitfish species.
  eligibleFish = eligibleFish.filter((fish) => canSpeciesTakePresentation(fish, presentation));
  const bite = rollBite({ fish: eligibleFish, presentation, rig, line, leader, random, biteChanceMultiplier, hookChanceMultiplier });
  if (bite.type === 'no_bite') return { type: 'no_bite', presentation, biteChance: bite.biteChance };
  if (bite.type === 'missed_hook') return { type: 'missed_hook', presentation, species: bite.species, biteChance: bite.biteChance };

  const species = bite.species;
  const schoolSpecies = [species];
  let sabikiSchoolCount = 1;
  if (presentation.mode === 'sabiki') {
    sabikiSchoolCount = rollSabikiSchoolCount(rig, random);
    const usedSpeciesIds = new Set([species.id]);
    while (schoolSpecies.length < sabikiSchoolCount) {
      const next = chooseSabikiSpecies(eligibleFish, presentation, rig, usedSpeciesIds, random);
      if (!next) break;
      schoolSpecies.push(next);
      usedSpeciesIds.add(next.id);
    }
  }

  const schoolFish = schoolSpecies.map((fish) => {
    // All ordinary specimens stay inside the species' configured size range.
    // The Unique roll happens only after a fish is landed, and is the sole way
    // a catch can exceed lengthCm.max.
    const length = generateFishLength(fish, presentation, random);
    const trophy = isTrophy(fish, length);
    return {
      species: fish,
      lengthCm: length,
      weightKg: estimateFishWeight(fish, length),
      trophy,
      isUnique: false,
      isOversized: false,
    };
  });
  const lengthCm = schoolFish[0].lengthCm;
  const weightKg = schoolFish[0].weightKg;
  const trophy = schoolFish[0].trophy;
  const sabikiLoadFactor = presentation.mode === 'sabiki'
    ? Math.max(0, Number(rig?.sabikiLoadFactor ?? 0.55) || 0)
    : 0;
  const initialAdditionalRodLoadKg = presentation.mode === 'sabiki'
    ? schoolFish.slice(1).reduce((sum, fish) => sum + fish.weightKg, 0) * sabikiLoadFactor
    : 0;

  if (presentation.mode === 'sabiki') {
    // Each hook fights independently. A fish that throws its hook is removed
    // from the school, reducing the suspended load for the remaining fights.
    // A line snap still loses the whole rig and everything attached to it.
    const hooked = [...schoolFish];
    const landed = [];
    const escaped = [];
    const fights = [];

    while (hooked.length) {
      const activeFish = hooked.shift();
      const otherHookedLoadKg = [...hooked, ...landed]
        .reduce((sum, entry) => sum + entry.weightKg, 0) * sabikiLoadFactor;
      const fight = calculateFight({
        species: activeFish.species,
        lengthCm: activeFish.lengthCm,
        rod,
        reel,
        line,
        leader,
        additionalRodLoadKg: otherHookedLoadKg,
        random,
      });
      fights.push(fight);

      if (fight.lineSnapped) {
        return {
          type: 'line_snapped',
          presentation,
          species: activeFish.species,
          lengthCm: activeFish.lengthCm,
          weightKg: activeFish.weightKg,
          trophy: activeFish.trophy,
          isOversized: activeFish.isOversized,
          fight,
          lureLost: fight.lureLost,
          sabikiSchoolCount: schoolFish.length,
          sabikiSchool: schoolFish,
          combinedWeightKg: schoolFish.reduce((sum, entry) => sum + entry.weightKg, 0),
          additionalRodLoadKg: initialAdditionalRodLoadKg,
          lostFishCount: schoolFish.length,
        };
      }
      if (fight.fishEscaped) {
        escaped.push(activeFish);
        continue;
      }

      landed.push(finaliseLandedFish(activeFish, random));
    }

    if (!landed.length) {
      return {
        type: 'fish_escaped', presentation, species, lengthCm, weightKg, trophy,
        fight: fights[0] || null,
        sabikiSchoolCount: schoolFish.length,
        sabikiSchool: schoolFish,
        combinedWeightKg: schoolFish.reduce((sum, entry) => sum + entry.weightKg, 0),
        additionalRodLoadKg: initialAdditionalRodLoadKg,
        escapedCount: escaped.length,
        lostFishCount: escaped.length,
      };
    }

    const updatedDaily = [...dailyRetainedCatches];
    const sabikiCatches = landed.map((entry) => {
      const xp = calculateFishingXp(entry.species, entry.lengthCm, entry.trophy, entry.isUnique);
      const retention = evaluateRetention({
        species: entry.species,
        lengthCm: entry.lengthCm,
        profileId: regulationProfile,
        dailyRetainedCatches: updatedDaily,
      });
      const value = retention.canKeep ? calculateFishValue(entry.species, entry.weightKg, entry.trophy, entry.isUnique) : 0;
      if (retention.canKeep) updatedDaily.push({ fishId: entry.species.id, lengthCm: entry.lengthCm });
      return {
        species: entry.species,
        lengthCm: entry.lengthCm,
        weightKg: entry.weightKg,
        trophy: entry.trophy,
        isUnique: entry.isUnique,
        isOversized: entry.isOversized,
        catchQuality: entry.catchQuality,
        xp,
        value,
        retention,
        status: retention.canKeep ? 'kept' : 'released',
      };
    });
    const retainedCount = sabikiCatches.filter((entry) => entry.status === 'kept').length;
    const totalXp = sabikiCatches.reduce((sum, entry) => sum + entry.xp, 0);
    const totalValue = sabikiCatches.reduce((sum, entry) => sum + entry.value, 0);
    const combinedWeightKg = landed.reduce((sum, entry) => sum + entry.weightKg, 0);
    const leadCatch = sabikiCatches[0];
    return {
      type: retainedCount > 0 ? 'catch' : 'released',
      presentation,
      species: leadCatch.species,
      lengthCm: leadCatch.lengthCm,
      weightKg: leadCatch.weightKg,
      trophy: leadCatch.trophy,
      isUnique: leadCatch.isUnique,
      isOversized: leadCatch.isOversized,
      catchQuality: leadCatch.catchQuality,
      xp: totalXp,
      value: totalValue,
      retention: leadCatch.retention,
      fight: fights[0] || null,
      sabikiCatches,
      sabikiSchoolCount: sabikiCatches.length,
      totalSchoolCount: schoolFish.length,
      escapedCount: escaped.length,
      combinedWeightKg,
      additionalRodLoadKg: initialAdditionalRodLoadKg,
      keptCount: retainedCount,
      releasedCount: sabikiCatches.length - retainedCount,
    };
  }

  const fight = calculateFight({ species, lengthCm, rod, reel, line, leader, random });
  if (!fight.landed) {
    return {
      type: fight.lineSnapped ? 'line_snapped' : 'fish_escaped',
      presentation,
      species,
      lengthCm,
      weightKg,
      trophy,
      isOversized: schoolFish[0].isOversized,
      fight,
      lureLost: fight.lureLost,
    };
  }

  const caughtFish = finaliseLandedFish(schoolFish[0], random);
  const xp = calculateFishingXp(species, caughtFish.lengthCm, caughtFish.trophy, caughtFish.isUnique);
  const retention = evaluateRetention({ species, lengthCm: caughtFish.lengthCm, profileId: regulationProfile, dailyRetainedCatches });
  const value = retention.canKeep ? calculateFishValue(species, caughtFish.weightKg, caughtFish.trophy, caughtFish.isUnique) : 0;
  return {
    type: retention.canKeep ? 'catch' : 'released',
    presentation,
    species,
    lengthCm: caughtFish.lengthCm,
    weightKg: caughtFish.weightKg,
    trophy: caughtFish.trophy,
    isUnique: caughtFish.isUnique,
    isOversized: caughtFish.isOversized,
    catchQuality: caughtFish.catchQuality,
    xp,
    value,
    retention,
    fight,
  };
}

module.exports = { runFishingSimulation, buildPresentation, validateFishingSetup, rollSabikiSchoolCount, chooseSabikiSpecies, rollUniqueCatch, finaliseLandedFish };
