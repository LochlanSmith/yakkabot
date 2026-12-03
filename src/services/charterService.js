const { runFishingSimulation } = require('../engine/fishingEngine');
const { getDateKeyInTimeZone } = require('../utils/dates');
const { applyCharterRewards } = require('../engine/charterRewards');

class CharterService {
  constructor(db) {
    this.db = db;
  }

  book(guildId, userId, username, charter) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return { ok: false, reason: 'not_started' };
    this.db.updateUsername(guildId, userId, username);
    return this.db.beginCharterSession(guildId, userId, charter.fee, charter.name);
  }

  cast(guildId, userId, charter, remainingLineM = charter.equipment.line.remainingM) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player || !player.is_busy || player.busy_reason !== 'charter') {
      return { type: 'session_error', reason: 'Your charter session is no longer active.' };
    }

    const virtualPlayer = {
      ...player,
      active_presentation: charter.presentation.mode,
      active_item_id: charter.presentation.item.id,
    };
    const equipment = {
      rod: charter.equipment.rod,
      reel: charter.equipment.reel,
      line: { item: charter.equipment.line.item, remainingM: remainingLineM },
      rig: charter.equipment.rig,
    };
    const quantities = { [charter.presentation.item.id]: charter.iterations + 1 };

    let result;
    try {
      result = runFishingSimulation({
        player: virtualPlayer,
        equipment,
        quantities,
        regulationProfile: 'none',
        dailyRetainedCatches: [],
        fishPool: charter.fishPool,
        biteChanceMultiplier: charter.biteChanceMultiplier,
        hookChanceMultiplier: charter.hookChanceMultiplier,
      });
    } catch (error) {
      return { type: 'engine_error', error };
    }

    if (result.type === 'invalid_setup' || result.type === 'out_of_presentation') {
      return result;
    }

    // Apply charter-only reward modifiers before the database stores catch XP
    // and sale value. Ordinary /fish results are never modified.
    result = applyCharterRewards(result, charter);
    result.caughtLocalDate = getDateKeyInTimeZone(new Date(), 'Australia/Sydney');
    result.catchEquipment = charter.gearRecord;
    if (result.type === 'catch' || result.type === 'released') {
      const overall = this.db.getPersonalBest(guildId, userId);
      const speciesBest = this.db.getPersonalBest(guildId, userId, result.species.id);
      const serverBest = this.db.getServerBest(guildId, result.species.id);
      const beats = (record) => !record
        || result.lengthCm > record.length_cm
        || (result.lengthCm === record.length_cm && result.weightKg > record.weight_kg);
      result.personalBest = {
        overall: beats(overall),
        species: beats(speciesBest),
        isServerBest: beats(serverBest),
      };
      result.isServerBest = result.personalBest.isServerBest;
    }
    const committed = this.db.commitCharterCast(guildId, userId, result);
    if (!committed.ok) return { type: 'session_error', reason: 'The charter result could not be saved. Please contact an administrator.' };
    return result;
  }

  finish(guildId, userId) {
    return this.db.finishCharterSession(guildId, userId);
  }
}

module.exports = CharterService;
