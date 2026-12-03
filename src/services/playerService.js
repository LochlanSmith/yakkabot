const { getLevelFromXp, progressToNextLevel } = require('../utils/leveling');
const { byId } = require('../../data/catalog');
const { byId: fishById } = require('../../data/fish');
const { parseLiveBaitSelection } = require('../utils/liveBait');

class PlayerService {
  constructor(db) {
    this.db = db;
  }

  start(guildId, userId, username) {
    const isNew = this.db.createPlayer(guildId, userId, username);
    return { isNew, player: this.db.getPlayer(guildId, userId) };
  }

  get(guildId, userId) {
    return this.db.getPlayer(guildId, userId);
  }

  getProgress(player) {
    return progressToNextLevel(player.fishing_xp);
  }

  getLoadout(guildId, userId) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return null;
    const raw = this.db.getEquipment(guildId, userId);
    const loadout = {};
    for (const [slot, equipment] of Object.entries(raw)) {
      loadout[slot] = {
        ...equipment,
        item: byId.get(equipment.itemId) || null,
      };
    }
    return {
      player,
      equipment: loadout,
      presentation: {
        mode: player.active_presentation,
        item: player.active_presentation === 'livebait'
          ? (() => {
              const selection = parseLiveBaitSelection(player.active_item_id);
              const fish = selection ? fishById.get(selection.fishId) : null;
              const rows = selection ? this.db.getLiveBait(guildId, userId).filter((entry) => entry.fish_id === selection.fishId) : [];
              const specimen = selection?.recordId ? rows.find((entry) => Number(entry.id) === selection.recordId) : rows[0];
              return fish && specimen ? {
                id: player.active_item_id,
                name: `Live ${fish.name} · ${Number(specimen.length_cm).toFixed(0)} cm`,
                category: 'livebait', liveBaitFish: fish,
                liveBaitSpecimen: { recordId: specimen.id, lengthCm: Number(specimen.length_cm), weightKg: Number(specimen.weight_kg) },
              } : null;
            })()
          : (byId.get(player.active_item_id) || null),
        itemId: player.active_item_id,
      },
      level: getLevelFromXp(player.fishing_xp),
    };
  }
}

module.exports = PlayerService;
