const { byId } = require('../../data/catalog');
const { byId: fishById } = require('../../data/fish');
const { LIVE_BAIT_AUTO_ID, parseLiveBaitSelection, isLiveBaitAutoSelection, getOldestLiveBait, liveBaitStorageUnits, bucketCapacityUnits, bucketMaxBaitLengthCm, getLiveBaitEligibleRangeCm, MAX_LIVE_BAIT_LENGTH_CM, isLiveBaitEligible, canStoreLiveBait } = require('../utils/liveBait');
const { runFishingSimulation, validateFishingSetup } = require('../engine/fishingEngine');
const config = require('../config');
const { getDateKeyInTimeZone } = require('../utils/dates');

class FishingService {
  constructor(db) { this.db = db; }

  _load(guildId, userId) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return null;
    const equipmentRows = this.db.getEquipment(guildId, userId);
    const equipment = {};
    for (const [slot, row] of Object.entries(equipmentRows)) {
      equipment[slot] = { item: byId.get(row.itemId) || null, remainingM: row.remainingM };
    }
    const inventoryRows = this.db.getInventory(guildId, userId);
    const quantities = Object.fromEntries(inventoryRows.map((entry) => [entry.itemId, entry.quantity]));
    if (player.active_presentation === 'livebait') {
      const selection = parseLiveBaitSelection(player.active_item_id);
      const storedLiveBait = this.db.getLiveBait(guildId, userId);
      let specimen = null;

      if (isLiveBaitAutoSelection(player.active_item_id)) {
        // Automatic live-bait mode is deliberately FIFO. The baitfish is
        // selected before the bite roll; it does not try to guess the future
        // predator species or skip ahead to a supposedly better bait.
        specimen = getOldestLiveBait(storedLiveBait);
      } else if (selection?.fishId) {
        const matchingSpecies = storedLiveBait.filter((entry) => entry.fish_id === selection.fishId);
        specimen = selection.recordId
          ? matchingSpecies.find((entry) => Number(entry.id) === selection.recordId) || null
          : getOldestLiveBait(matchingSpecies);
      }

      player.active_livebait_specimen = specimen;
      player.active_livebait_fish_id = specimen?.fish_id || selection?.fishId || null;
      quantities[player.active_item_id] = specimen ? 1 : 0;
    }
    quantities.__liveBaitCount = typeof this.db.getLiveBaitCount === 'function' ? this.db.getLiveBaitCount(guildId, userId) : 0;
    return { player, equipmentRows, equipment, quantities };
  }

  checkSupplies(guildId, userId) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return { type: 'not_started' };
    if (this.db.isBusy(guildId, userId)) return { type: 'busy' };
    const loaded = this._load(guildId, userId);
    const validation = validateFishingSetup(loaded);
    if (validation?.code === 'line_depleted') {
      this.db.clearEquipment(guildId, userId, 'line');
      return validation;
    }
    if (validation?.type === 'out_of_presentation') {
      if (player.active_presentation !== 'livebait' && typeof this.db.deleteEmptyInventoryItem === 'function') {
        this.db.deleteEmptyInventoryItem(guildId, userId, player.active_item_id);
      }
      return validation;
    }
    return validation;
  }

  cast(guildId, userId, username, now = Date.now(), presentationRetry = 0) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return { type: 'not_started' };
    if (this.db.isBusy(guildId, userId)) return { type: 'busy' };
    this.db.updateUsername(guildId, userId, username);
    const cooldownRemaining = Math.max(0, config.fishingCooldownMs - (now - (player.last_cast_at || 0)));
    if (cooldownRemaining > 0) return { type: 'cooldown', remainingMs: cooldownRemaining };
    const supplyCheck = this.checkSupplies(guildId, userId);
    if (supplyCheck) return supplyCheck;

    const loaded = this._load(guildId, userId);
    const fishingDay = getDateKeyInTimeZone(new Date(now), 'Australia/Sydney');
    const dailyRetainedCatches = config.regulationProfile === 'none' ? [] : this.db.getDailyRetainedCatches(guildId, userId, fishingDay);
    let result;
    try {
      result = runFishingSimulation({ ...loaded, regulationProfile: config.regulationProfile, dailyRetainedCatches });
    } catch (error) {
      return { type: 'engine_error', error };
    }

    const validCastTypes = ['no_bite', 'missed_hook', 'line_snapped', 'fish_escaped', 'catch', 'released'];
    if (!validCastTypes.includes(result.type)) return result;
    result.caughtLocalDate = fishingDay;
    result.catchEquipment = {
      rodId: loaded.equipmentRows.rod?.itemId || null,
      reelId: loaded.equipmentRows.reel?.itemId || null,
      rigId: loaded.equipmentRows.rig?.itemId || null,
      leaderId: loaded.equipmentRows.leader?.itemId || null,
    };

    let recordFlags = null;
    if (result.type === 'catch' || result.type === 'released') {
      const recordEntries = Array.isArray(result.sabikiCatches)
        ? result.sabikiCatches
        : [{ species: result.species, lengthCm: result.lengthCm, weightKg: result.weightKg }];
      const overallBest = this.db.getPersonalBest(guildId, userId);
      const beats = (length, weight, record) => !record || length > Number(record.length_cm)
        || (length === Number(record.length_cm) && weight > Number(record.weight_kg));
      const bestSchoolFish = recordEntries.reduce((best, entry) => {
        if (!best || entry.lengthCm > best.lengthCm
          || (entry.lengthCm === best.lengthCm && entry.weightKg > best.weightKg)) return entry;
        return best;
      }, null);
      for (const entry of recordEntries) {
        const speciesBest = this.db.getPersonalBest(guildId, userId, entry.species.id);
        const serverBest = this.db.getServerBest(guildId, entry.species.id);
        entry.personalBest = {
          isSpeciesPersonalBest: beats(entry.lengthCm, entry.weightKg, speciesBest),
          // Only the largest fish in a multi-fish school can take the overall PB.
          isOverallPersonalBest: entry === bestSchoolFish && beats(entry.lengthCm, entry.weightKg, overallBest),
          isServerBest: beats(entry.lengthCm, entry.weightKg, serverBest),
        };
      }
      recordFlags = recordEntries[0]?.personalBest || null;
    }

    const committed = this.db.commitFishingCast(guildId, userId, result, now, config.fishingCooldownMs);
    if (!committed.ok && committed.reason === 'busy') return { type: 'busy' };
    if (!committed.ok && committed.reason === 'cooldown') return { type: 'cooldown', remainingMs: committed.remainingMs };
    if (!committed.ok && committed.reason === 'out_of_presentation') {
      if (committed.detail) {
        console.warn(`[Fishing] Presentation transaction rolled back for ${guildId}/${userId}: ${committed.detail}`);
      }
      const mode = result.presentation?.mode;
      const itemId = result.presentation?.item?.id;

      if (mode === 'livebait') {
        const remainingLiveBait = this.db.getLiveBait(guildId, userId) || [];
        if (remainingLiveBait.length > 0 && presentationRetry < 1) {
          // Re-resolve the oldest stored fish and rerun the simulation. The
          // failed database transaction rolls back its cooldown claim, so the
          // retry cannot consume a cast or bait twice.
          this.db.setActivePresentation(guildId, userId, 'livebait', LIVE_BAIT_AUTO_ID);
          return this.cast(guildId, userId, username, now, presentationRetry + 1);
        }
        return {
          type: 'out_of_presentation',
          reason: remainingLiveBait.length
            ? 'Your live-bait selection could not be matched to a stored fish. Automatic oldest-first mode is still equipped; try `/fish` again.'
            : 'Your live-bait bucket is now empty. Transfer another eligible catch into your bucket to continue.',
        };
      }

      const remainingQuantity = itemId
        ? Number(this.db.getItemQuantity(guildId, userId, itemId)) || 0
        : 0;
      if (remainingQuantity > 0 && presentationRetry < 1) {
        // Rebuild the presentation and simulation from the latest inventory
        // snapshot. This is a safe recovery if an item row changed between
        // preflight validation and the transaction commit.
        return this.cast(guildId, userId, username, now, presentationRetry + 1);
      }

      const itemName = result.presentation?.item?.name || (mode === 'bait' ? 'your bait' : 'your lure');
      if (mode === 'bait' && remainingQuantity < 1) {
        if (typeof this.db.deleteEmptyInventoryItem === 'function' && itemId) {
          this.db.deleteEmptyInventoryItem(guildId, userId, itemId);
        }
        return {
          type: 'out_of_presentation',
          reason: `You're out of ${itemName}. That cast used your last piece; equip another bait or buy more from /shop.`,
        };
      }
      if (mode === 'lure' && remainingQuantity < 1) {
        return {
          type: 'out_of_presentation',
          reason: `Your ${itemName} is no longer in your tackle inventory. Equip another lure or buy another from /shop.`,
        };
      }
      return {
        type: 'out_of_presentation',
        reason: `The cast could not reserve ${itemName}. Your bait or lure was not consumed; please try /fish again.`,
      };
    }
    if (committed.ok) {
      result.catchId = committed.catchId || null;
      result.catchIds = committed.catchIds || (committed.catchId ? [committed.catchId] : []);
      result.catchGroupId = committed.catchGroupId || null;
      result.allCatchIds = committed.allCatchIds || result.catchIds;
      if (Array.isArray(result.sabikiCatches)) {
        for (const [index, entry] of result.sabikiCatches.entries()) {
          const savedId = result.allCatchIds[index];
          entry.catchId = savedId || null;
          const confirmed = savedId ? this.db.getServerBest(guildId, entry.species.id) : null;
          entry.isServerBest = savedId
            ? Number(confirmed?.id) === Number(savedId)
            : Boolean(entry.personalBest?.isServerBest);
          if (entry.personalBest) entry.personalBest.isServerBest = entry.isServerBest;
        }
        result.isServerBest = result.sabikiCatches.some((entry) => entry.isServerBest);
        result.isOverallPersonalBest = result.sabikiCatches.some((entry) => entry.personalBest?.isOverallPersonalBest);
        result.isSpeciesPersonalBest = result.sabikiCatches.some((entry) => entry.personalBest?.isSpeciesPersonalBest);
      }
      if (recordFlags && !Array.isArray(result.sabikiCatches)) {
        Object.assign(result, {
          isSpeciesPersonalBest: recordFlags.isSpeciesPersonalBest,
          isOverallPersonalBest: recordFlags.isOverallPersonalBest,
          isServerBest: Boolean(recordFlags.isServerBest),
        });
      }
    }

    if (result.presentation.mode === 'sabiki') {
      result.presentationRemaining = null;
      result.presentationDepleted = false;
    } else if (result.presentation.mode === 'livebait') {
      const selection = parseLiveBaitSelection(result.presentation.item.id);
      const allRemaining = this.db.getLiveBait(guildId, userId);
      const automatic = isLiveBaitAutoSelection(result.presentation.item.id);
      const remaining = automatic
        ? allRemaining
        : selection?.fishId
          ? allRemaining.filter((entry) => entry.fish_id === selection.fishId)
          : [];

      if (!automatic && selection?.recordId
        && !remaining.some((entry) => Number(entry.id) === selection.recordId)
        && remaining.length) {
        // Manual single-species mode advances to the next specimen of that
        // species. Automatic mode never changes its saved category selection.
        this.db.setActivePresentation(guildId, userId, 'livebait', `livebait:${selection.fishId}:${getOldestLiveBait(remaining).id}`);
      }
      result.presentationRemaining = remaining.length;
      result.presentationDepleted = remaining.length === 0;
      result.nextLiveBait = getOldestLiveBait(allRemaining);
    } else {
      result.presentationRemaining = this.db.getItemQuantity(guildId, userId, result.presentation.item.id);
      result.presentationDepleted = result.presentationRemaining < 1;
    }
    if (result.type === 'livebait') {
      const bucket = loaded.equipment.bucket?.item;
      result.bucketCount = this.db.getLiveBaitCount(guildId, userId);
      result.bucketCapacity = bucket?.capacity || 0;
    }
    return result;
  }

  keepCatch(guildId, userId, catchId) {
    const catchRow = this.db.getKeptCatchById(guildId, userId, catchId);
    if (!catchRow) return { ok: false, reason: 'That catch is no longer available in your retained fish inventory.' };
    return { ok: true, catchId: Number(catchRow.id), fishId: catchRow.fish_id };
  }

  transferCatchToLiveBait(guildId, userId, catchId) {
    const catchRow = this.db.getKeptCatchById(guildId, userId, catchId);
    if (!catchRow) return { ok: false, reason: 'That catch is no longer available to transfer. It may already have been sold or moved.' };
    const species = fishById.get(catchRow.fish_id);
    const caughtLengthCm = Number(catchRow.length_cm);
    const eligibleRange = getLiveBaitEligibleRangeCm(species);
    if (!isLiveBaitEligible(species, caughtLengthCm)) {
      const reason = !eligibleRange
        ? `${species?.name || 'This species'} has no possible caught size within the largest live-bait tank limit of ${MAX_LIVE_BAIT_LENGTH_CM} cm.`
        : `This ${species.name} was ${caughtLengthCm.toFixed(0)} cm. Live bait must be within its species size range (${eligibleRange.min.toFixed(0)}–${eligibleRange.max.toFixed(0)} cm) and no longer than ${MAX_LIVE_BAIT_LENGTH_CM} cm.`;
      return { ok: false, reason };
    }
    const equipment = this.db.getEquipment(guildId, userId);
    const bucket = byId.get(equipment.bucket?.itemId);
    if (!bucket) return { ok: false, reason: 'Equip a live-bait bucket first with `/equip`.' };
    const usedUnits = this.db.getLiveBaitStorageUnits(guildId, userId);
    const requiredUnits = liveBaitStorageUnits(catchRow.length_cm);
    if (Number(catchRow.length_cm) > bucketMaxBaitLengthCm(bucket)) {
      return { ok: false, reason: `That ${Number(catchRow.length_cm).toFixed(0)} cm ${species.name} is too long for your ${bucket.name}. You need a larger live-bait tank (maximum ${bucket.maxBaitLengthCm} cm).` };
    }
    if (!canStoreLiveBait(bucket, usedUnits, catchRow.length_cm)) {
      return { ok: false, reason: `Your live-bait bucket is too full. This fish needs ${requiredUnits} storage units and you have ${Math.max(0, bucketCapacityUnits(bucket) - usedUnits)} available.` };
    }
    const converted = this.db.convertCatchToLiveBait(
      guildId, userId, catchId, bucketCapacityUnits(bucket), bucketMaxBaitLengthCm(bucket),
    );
    if (!converted.ok) {
      return { ok: false, reason: converted.reason === 'catch_unavailable'
        ? 'That catch has already been moved or is no longer available.'
        : 'Your bucket changed before the transfer completed. Check /gear and try again.' };
    }
    return {
      ok: true,
      fishName: species.name,
      lengthCm: Number(converted.lengthCm),
      weightKg: Number(converted.weightKg),
      usedUnits: converted.usedUnits,
      capacityUnits: converted.capacityUnits,
      requiredUnits: converted.requiredUnits,
      fishCount: this.db.getLiveBaitCount(guildId, userId),
    };
  }

  keepCatchGroup(guildId, userId, catchGroupId) {
    const catches = this.db.getKeptCatchGroup(guildId, userId, catchGroupId);
    if (!catches.length) return { ok: false, reason: 'No retained catches from that Sabiki school remain available.' };
    return { ok: true, count: catches.length };
  }

  transferCatchGroupToLiveBait(guildId, userId, catchGroupId) {
    const catches = this.db.getKeptCatchGroup(guildId, userId, catchGroupId);
    if (!catches.length) return { ok: false, reason: 'No retained catches from that Sabiki school remain available to transfer.' };

    const equipment = this.db.getEquipment(guildId, userId);
    const bucket = byId.get(equipment.bucket?.itemId);
    if (!bucket || bucket.category !== 'bucket') return { ok: false, reason: 'Equip a live-bait bucket first with `/equip`.' };

    const maximumLength = bucketMaxBaitLengthCm(bucket);
    const requiredUnits = catches.reduce((sum, entry) => sum + liveBaitStorageUnits(entry.length_cm), 0);
    const usedUnits = this.db.getLiveBaitStorageUnits(guildId, userId);
    for (const catchRow of catches) {
      const species = fishById.get(catchRow.fish_id);
      const length = Number(catchRow.length_cm);
      const eligibleRange = getLiveBaitEligibleRangeCm(species);
      if (!isLiveBaitEligible(species, length)) {
        return { ok: false, reason: `${species?.name || 'A fish in this Sabiki school'} at ${length.toFixed(1)} cm is not eligible for live-bait storage.` };
      }
      if (length > maximumLength) {
        return { ok: false, reason: `Your ${bucket.name} can only hold live bait up to ${maximumLength.toFixed(0)} cm. The ${species.name} is ${length.toFixed(1)} cm; none of this school was transferred.` };
      }
      if (!eligibleRange) return { ok: false, reason: `${species?.name || 'A fish in this school'} cannot be stored as live bait.` };
    }
    if (usedUnits + requiredUnits > bucketCapacityUnits(bucket)) {
      return {
        ok: false,
        reason: `Your ${bucket.name} does not have enough room for the whole Sabiki school. It needs ${requiredUnits} storage units, but only ${Math.max(0, bucketCapacityUnits(bucket) - usedUnits)} are available. The catches remain in your catch inventory.`,
      };
    }

    const converted = this.db.convertCatchGroupToLiveBait(
      guildId,
      userId,
      catchGroupId,
      bucket.id,
      bucketCapacityUnits(bucket),
      maximumLength,
    );
    if (!converted.ok) {
      const reason = converted.reason === 'bucket_full'
        ? `Your bucket changed or filled before the whole school could be transferred. None of the fish were moved.`
        : converted.reason === 'specimen_too_large'
          ? 'Your current tank cannot hold every fish in that Sabiki school. None of them were moved.'
          : converted.reason === 'no_bucket' || converted.reason === 'bucket_changed'
            ? 'Your equipped live-bait tank changed before the transfer completed. No fish were moved.'
            : 'One or more catches were no longer available. No fish were moved.';
      return { ok: false, reason };
    }
    return {
      ok: true,
      count: converted.count,
      fish: converted.fish.map((entry) => ({
        ...entry,
        name: fishById.get(entry.fishId)?.name || entry.fishId,
        emoji: fishById.get(entry.fishId)?.emoji || '🐟',
      })),
      usedUnits: converted.usedUnits,
      requiredUnits: converted.requiredUnits,
      capacityUnits: converted.capacityUnits,
      fishCount: converted.fishCount,
      bucketName: bucket.name,
    };
  }

}

module.exports = FishingService;
