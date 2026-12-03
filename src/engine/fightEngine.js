const { clamp } = require('./random');

function calculateFight({ species, lengthCm, rod, reel, line, leader = null, additionalRodLoadKg = 0, random = Math.random }) {
  const ratedMainlineKg = Number(line?.breakingStrainKg);
  if (!Number.isFinite(ratedMainlineKg) || ratedMainlineKg <= 0) {
    throw new Error('Fishing line must have a positive metric mainline breakingStrainKg (breaking-strain rating in kg).');
  }
  const mainlineStrengthKg = ratedMainlineKg * 0.90;
  const leaderStrengthKg = Number(leader?.breakingStrainKg) > 0 ? Number(leader.breakingStrainKg) * 0.92 : Infinity;
  const lineStrengthKg = Math.min(mainlineStrengthKg, leaderStrengthKg);
  const lineMetres = line.remainingM ?? 100;
  const rodStrengthKg = Number(rod?.maxLineKg) > 0 ? Number(rod.maxLineKg) : Infinity;
  // A handline cannot benefit from a reel; a combo rod may use its bundled reel.
  const reelDragKg = rod?.system === 'handline'
    ? (rod.handlineDragKg ?? lineStrengthKg * 0.65)
    : (reel?.maxDragKg ?? rod?.bundledReelMaxDragKg ?? lineStrengthKg * 0.65);
  const lineTypeFactor = line.lineType === 'mono' ? 1.045 : line.lineType === 'braid' ? 0.975 : 1;
  // Keep the same system limit used by the fight model, but retain each
  // component's individual limit so a break can identify the actual weak link.
  const safeMainlineLoadKg = mainlineStrengthKg * 0.90 * lineTypeFactor;
  const safeLeaderLoadKg = leaderStrengthKg * 0.90 * lineTypeFactor;
  const safeLineLoadKg = Math.min(safeMainlineLoadKg, safeLeaderLoadKg);
  const safeRodLoadKg = Number.isFinite(rodStrengthKg) ? rodStrengthKg * 0.92 : Infinity;
  const safeDragLoadKg = reelDragKg * 0.88;
  const staticRodLoadKg = Math.max(0, Number(additionalRodLoadKg) || 0);
  // Fish suspended on the extra Sabiki hooks add a constant load to the rod.
  // The water supports some of their weight, so the rig supplies a deliberately
  // conservative configurable fraction rather than treating them as dry cargo.
  const rodCapacityRemainingKg = Number.isFinite(safeRodLoadKg)
    ? Math.max(0.05, safeRodLoadKg - staticRodLoadKg)
    : Infinity;
  const nonRodSafeCapacityKg = Math.min(safeLineLoadKg, safeDragLoadKg);
  const safeCapacityKg = Math.max(0.05, Math.min(nonRodSafeCapacityKg, rodCapacityRemainingKg));

  const components = [
    { part: 'mainline', safeCapacityKg: safeMainlineLoadKg, ratedKg: Number(line.breakingStrainKg), itemName: line.name || 'Mainline' },
  ];
  if (Number.isFinite(leaderStrengthKg)) {
    components.push({ part: 'leader', safeCapacityKg: safeLeaderLoadKg, ratedKg: Number(leader.breakingStrainKg), itemName: leader.name || 'Leader' });
  }
  if (Number.isFinite(safeRodLoadKg)) {
    components.push({ part: 'rod', safeCapacityKg: safeRodLoadKg, ratedKg: rodStrengthKg, itemName: rod.name || 'Rod' });
  }
  if (Number.isFinite(safeDragLoadKg)) {
    const handline = rod?.system === 'handline';
    components.push({
      part: handline ? 'handline' : 'reel_drag',
      safeCapacityKg: safeDragLoadKg,
      ratedKg: reelDragKg,
      itemName: handline ? (rod.name || 'Handline') : (reel?.name || `${rod?.name || 'Combo'} integrated reel`),
    });
  }
  const weakestComponent = components.reduce((weakest, component) =>
    !weakest || component.safeCapacityKg < weakest.safeCapacityKg ? component : weakest, null);

  const sizeRatio = clamp(lengthCm / species.lengthCm.max, 0.05, 1.15);
  // Fight load rises more steeply as fish approach their adult size. The old
  // 1.22 exponent made juvenile fish unrealistically overload starter tackle.
  const fishLoadKg = species.fightStrengthKgAtMax * Math.pow(sizeRatio, 1.9) * (0.72 + random() * 0.48);
  const rodTotalLoadKg = fishLoadKg + staticRodLoadKg;
  const rodOverloadRatio = Number.isFinite(safeRodLoadKg) ? rodTotalLoadKg / Math.max(0.05, safeRodLoadKg) : 0;
  const lineAndDragOverloadRatio = fishLoadKg / Math.max(0.05, nonRodSafeCapacityKg);
  const overloadRatio = Math.max(rodOverloadRatio, lineAndDragOverloadRatio);
  const isToothy = (species.tags || []).includes('toothy');
  const toothProtection = Number(leader?.toothProtection || 0);
  const abrasionResistance = Number(leader?.abrasionResistance || 0);
  const structureRisk = (species.tags || []).some((tag) => ['reef', 'rocky_reef', 'structure'].includes(tag)) ? 0.006 : 0;
  const braidAbrasionPenalty = line.lineType === 'braid' ? structureRisk * 0.65 : 0;
  const abrasionRisk = isToothy
    ? (0.075 * (1 - toothProtection) + 0.018 * (1 - abrasionResistance) + braidAbrasionPenalty)
    : (0.003 * (1 - abrasionResistance) + structureRisk + braidAbrasionPenalty);
  // A healthy, correctly rated outfit should almost never snap on a small fish.
  // Overload risk ramps progressively as the fish load exceeds the weakest
  // component's safe capacity. The previous 92% ceiling let extreme mismatches
  // (for example, a 40+ kg Hapuku on a 2 kg kids-combo drag) land occasionally.
  const overloadExcess = Math.max(0, overloadRatio - 1.05);
  const overloadRisk = overloadExcess > 0
    ? clamp(0.008 + Math.pow(overloadExcess, 1.4) * 0.22, 0, 0.995)
    : 0;
  const randomFailureRisk = 0.001;

  // Hard safety cap: when the fish's modelled sustained load is at least three
  // times the entire outfit's safe capacity, the weakest component must fail.
  // This still allows a suitably rated outfit to hook large fish, while stopping
  // severely under-rated tackle from recording implausible landings.
  const forcedOverload = overloadRatio >= 3;
  const breakChance = forcedOverload
    ? 1
    : clamp(randomFailureRisk + overloadRisk + abrasionRisk, 0.001, 0.995);
  const breakCause = forcedOverload || (overloadRisk > abrasionRisk && overloadRisk > 0.015)
    ? 'overload'
    : abrasionRisk > 0.006 ? 'abrasion' : 'random_failure';

  if (forcedOverload || random() < breakChance) {
    const lineLostM = Math.round(6 + random() * 14);
    // Abrasion is normally terminal tackle failure (leader or mainline), while
    // a load-driven break is attributed to the weakest rated component.
    const leaderCanBeWornThrough = Number.isFinite(leaderStrengthKg)
      && (isToothy ? toothProtection < 0.85 : abrasionResistance < 0.72);
    const rodIsLimitingComponent = Number.isFinite(safeRodLoadKg)
      && rodOverloadRatio > 1.05
      && rodOverloadRatio >= lineAndDragOverloadRatio;
    const failurePart = breakCause === 'abrasion'
      ? (leaderCanBeWornThrough ? 'leader' : 'mainline')
      : breakCause === 'random_failure' ? 'knot'
        : rodIsLimitingComponent ? 'rod' : weakestComponent?.part || 'mainline';
    const failedComponent = components.find((component) => component.part === failurePart) || weakestComponent;
    return {
      landed: false, lineSnapped: true, fishEscaped: true, breakChance, fishLoadKg, staticRodLoadKg, rodTotalLoadKg, safeCapacityKg, overloadRatio, rodOverloadRatio, lineAndDragOverloadRatio, breakCause, forcedOverload,
      lineLostM, remainingM: Math.max(0, lineMetres - lineLostM), lureLost: true,
      abrasionRisk,
      failurePart,
      failureItemName: failedComponent?.itemName || line.name || 'Mainline',
      failureCapacityKg: Number.isFinite(failedComponent?.safeCapacityKg) ? failedComponent.safeCapacityKg : safeCapacityKg,
      failureRatedKg: Number.isFinite(failedComponent?.ratedKg) ? failedComponent.ratedKg : safeCapacityKg,
      leaderFailed: failurePart === 'leader',
      rodName: rod?.name || 'Rod',
      reelName: reel?.name || (rod?.bundledReelMaxDragKg ? 'Integrated combo reel' : 'Reel'),
      lineName: line.name || 'Mainline',
      leaderName: leader?.name || null,
    };
  }

  const escapeChance = clamp(0.035 + Math.max(0, overloadRatio - 0.6) * 0.13, 0.025, 0.3);
  if (random() < escapeChance) {
    return { landed: false, lineSnapped: false, fishEscaped: true, breakChance, fishLoadKg, staticRodLoadKg, rodTotalLoadKg, safeCapacityKg, overloadRatio, rodOverloadRatio, lineAndDragOverloadRatio, breakCause: null, forcedOverload: false, lineLostM: 0, remainingM: lineMetres, lureLost: false, abrasionRisk };
  }
  return { landed: true, lineSnapped: false, fishEscaped: false, breakChance, fishLoadKg, staticRodLoadKg, rodTotalLoadKg, safeCapacityKg, overloadRatio, rodOverloadRatio, lineAndDragOverloadRatio, breakCause: null, forcedOverload: false, lineLostM: 0, remainingM: lineMetres, lureLost: false, abrasionRisk };
}

module.exports = { calculateFight };
