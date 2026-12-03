// Backward-compatible facade for legacy commands that used require('../database.js').
// Legacy signatures use (userId, guildId); the new internal DB uses (guildId, userId).
const { db } = require('./container');

function ensureUser(userId, guildId, username = 'Unknown') {
  return db.createPlayer(String(guildId || 'dm'), String(userId), username);
}

const legacy = {
  ensureUser,
  getBalance: (userId, guildId) => db.getPlayer(String(guildId || 'dm'), String(userId))?.balance ?? 0,
  getGold: (userId, guildId) => db.getPlayer(String(guildId || 'dm'), String(userId))?.balance ?? 0,
  getCoins: (userId, guildId) => db.getPlayer(String(guildId || 'dm'), String(userId))?.balance ?? 0,
  addBalance: (userId, guildId, amount) => db.payPlayerFromTreasury(String(guildId || 'dm'), String(userId), amount, 'Legacy gambling payout'),
  addGold: (userId, guildId, amount) => db.payPlayerFromTreasury(String(guildId || 'dm'), String(userId), amount, 'Legacy gold payout', 'legacy_gold_payout'),
  addCoins: (userId, guildId, amount) => db.payPlayerFromTreasury(String(guildId || 'dm'), String(userId), amount, 'Legacy coin payout', 'legacy_coin_payout'),
  subtractBalance: (userId, guildId, amount) => db.moveWagerToTreasury(String(guildId || 'dm'), String(userId), amount, 'Legacy gambling wager'),
  beginGamblingSession: (userId, guildId, amount) => db.beginGamblingSession(String(guildId || 'dm'), String(userId), amount),
  trySetBusy: (userId, guildId, reason = 'game session') => db.trySetBusy(String(guildId || 'dm'), String(userId), reason),
  playerExists: (userId, guildId) => Boolean(db.getPlayer(String(guildId || 'dm'), String(userId))),
  deductBalance: (userId, guildId, amount) => db.tryDebitBalance(String(guildId || 'dm'), String(userId), amount, 'debit', 'Legacy balance debit'),
  removeGold: (userId, guildId, amount) => db.tryDebitBalance(String(guildId || 'dm'), String(userId), amount, 'gold_spend', 'Legacy gold spend'),
  removeCoins: (userId, guildId, amount) => db.tryDebitBalance(String(guildId || 'dm'), String(userId), amount, 'coin_spend', 'Legacy coin spend'),
  setBalance: (userId, guildId, amount) => db.setPlayerBalance(String(guildId || 'dm'), String(userId), amount, 'Legacy set balance').ok,
  setFishingStatus: (userId, guildId, status) => status
    ? db.trySetBusy(String(guildId || 'dm'), String(userId), 'legacy game session')
    : db.setBusy(String(guildId || 'dm'), String(userId), false),
  setBusyStatus: (userId, guildId, status) => status
    ? db.trySetBusy(String(guildId || 'dm'), String(userId), 'legacy activity')
    : db.setBusy(String(guildId || 'dm'), String(userId), false),
  isUserBusy: (userId, guildId) => db.isBusy(String(guildId || 'dm'), String(userId)),
  trackGamblingStats: (userId, guildId, profit) => db.trackGamblingStats(String(guildId || 'dm'), String(userId), profit),
  getSkillXP: (userId, guildId, skill) => skill === 'fishing' ? (db.getPlayer(String(guildId || 'dm'), String(userId))?.fishing_xp ?? 0) : 0,
  getEquipped: (userId, guildId) => db.getEquipment(String(guildId || 'dm'), String(userId)).rod?.itemId ?? null,
  getInventory: (userId, guildId) => db.getInventory(String(guildId || 'dm'), String(userId)).map((row) => ({
    item_id: row.itemId, id: row.itemId, item_name: row.itemId, name: row.itemId,
    quantity: row.quantity, amount: row.quantity,
  })),
  getUserInventoryItemById: (userId, guildId, itemId) => {
    const quantity = db.getItemQuantity(String(guildId || 'dm'), String(userId), itemId);
    return quantity > 0 ? { item_id: itemId, quantity, amount: quantity } : null;
  },
  addItemToInventory: (userId, guildId, item, quantity = 1) => {
    const itemId = typeof item === 'string' ? item : item?.id || item?.item_id;
    if (!itemId) return false;
    db.addItem(String(guildId || 'dm'), String(userId), itemId, quantity);
    return true;
  },
  saveCatch: (userId, guildId, item, quantity = 1) => {
    for (let i = 0; i < quantity; i++) db.saveCatch(String(guildId || 'dm'), String(userId), {
      fishId: item.id || item.item_id || item.name, lengthCm: Number(item.lengthCm || item.length_cm || 1),
      weightKg: Number(item.weightKg || item.weight_kg || 0.1), value: Number(item.value || 0),
      xp: Number(item.xp || 0), rarity: item.rarity || 'common', isTrophy: Boolean(item.isTrophy), status: 'kept',
    });
  },
  recordExpenditure: (userId, guildId, amount, description) => {
    db.insertLedger(String(guildId || 'dm'), String(userId), 'expenditure_record', -Math.abs(Number(amount) || 0), String(description || 'Legacy expenditure'));
  },
  getBalanceRecord: (userId, guildId) => db.getPlayer(String(guildId || 'dm'), String(userId)),
};

module.exports = legacy;
