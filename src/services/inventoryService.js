const { byId } = require('../../data/catalog');
const { byId: fishById } = require('../../data/fish');

class InventoryService {
  constructor(db) { this.db = db; }

  get(guildId, userId) {
    const items = this.db.getInventory(guildId, userId).map((entry) => {
      const item = byId.get(entry.itemId) || this.db.getCustomShopItemByInventoryId(guildId, entry.itemId);
      return { ...entry, item: item ? { ...item, category: item.category || 'custom' } : null };
    }).filter((entry) => entry.item);
    const catches = this.db.getKeptCatches(guildId, userId).map((entry) => ({
      ...entry, fish: fishById.get(entry.fish_id) || { name: entry.fish_id, emoji: '🐟' },
    }));
    const liveBait = this.db.getLiveBait(guildId, userId).map((entry) => ({
      ...entry, fish: fishById.get(entry.fish_id) || { name: entry.fish_id, emoji: '🐟' },
    }));
    return { items, catches, liveBait };
  }
}

module.exports = InventoryService;
