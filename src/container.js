const config = require('./config');
const FishingDatabase = require('./db');
const PlayerService = require('./services/playerService');
const EquipmentService = require('./services/equipmentService');
const ShopService = require('./services/shopService');
const FishingService = require('./services/fishingService');
const CharterService = require('./services/charterService');
const EconomyService = require('./services/economyService');
const InventoryService = require('./services/inventoryService');
const PanelService = require('./services/panelService');
const TradeService = require('./services/tradeService');

const db = new FishingDatabase(config.databasePath);
const services = {
  db,
  players: new PlayerService(db),
  equipment: new EquipmentService(db),
  shop: new ShopService(db),
  fishing: new FishingService(db),
  charters: new CharterService(db),
  economy: new EconomyService(db),
  inventory: new InventoryService(db),
  panels: new PanelService(db),
  trade: new TradeService(db),
};

module.exports = services;
