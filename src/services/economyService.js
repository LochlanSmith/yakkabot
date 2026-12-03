class EconomyService {
  constructor(db) {
    this.db = db;
  }

  sellAll(guildId, userId) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return { count: 0, total: 0, reason: 'Use /start first.' };
    return this.db.sellAllKeptCatches(guildId, userId);
  }
}

module.exports = EconomyService;
