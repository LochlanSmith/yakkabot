const { byId: catalogById } = require('../../data/catalog');
const { byId: fishById } = require('../../data/fish');
const { formatLength } = require('../utils/formatLength');
const { formatWeight } = require('../utils/formatWeight');
const { isLiveBaitEligible } = require('../utils/liveBait');

const ASSET_TYPES = new Set(['item', 'catch', 'livebait']);
const MAX_ASSETS_PER_SIDE = 8;

function parseAssetReference(value) {
  const match = /^(item|catch|livebait):([a-zA-Z0-9_]+)$/.exec(String(value || ''));
  if (!match || !ASSET_TYPES.has(match[1])) return null;
  const [, type, rawId] = match;
  if (type === 'item') return { type, id: rawId };
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? { type, id } : null;
}

function normalizeAsset(spec, quantity = 1) {
  if (!spec || !ASSET_TYPES.has(spec.type)) return null;
  const count = Number(quantity ?? 1);
  if (!Number.isSafeInteger(count) || count < 1 || count > 100) return null;
  if (spec.type !== 'item' && count !== 1) return null;
  if (spec.type === 'item' && (typeof spec.id !== 'string' || !spec.id.length || spec.id.length > 100)) return null;
  if (spec.type !== 'item' && (!Number.isSafeInteger(Number(spec.id)) || Number(spec.id) <= 0)) return null;
  return { type: spec.type, id: spec.type === 'item' ? spec.id : Number(spec.id), quantity: count };
}

function normalizeAssetList(references, firstQuantity = 1) {
  const refs = (Array.isArray(references) ? references : [references])
    .filter((value) => value !== null && value !== undefined && String(value).trim());
  if (!refs.length || refs.length > MAX_ASSETS_PER_SIDE) return null;

  const assets = [];
  const positions = new Map();
  for (let index = 0; index < refs.length; index += 1) {
    const asset = normalizeAsset(parseAssetReference(refs[index]), index === 0 ? firstQuantity : 1);
    if (!asset) return null;

    const key = `${asset.type}:${asset.id}`;
    if (positions.has(key)) {
      // Selecting the same tackle stack in multiple slots is treated as one
      // larger quantity. Individual catches/live-bait specimens cannot repeat.
      if (asset.type !== 'item') return null;
      const existing = assets[positions.get(key)];
      existing.quantity += asset.quantity;
      if (existing.quantity > 100) return null;
      continue;
    }

    positions.set(key, assets.length);
    assets.push(asset);
  }
  return assets;
}

function unpackAssets(value) {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

function packAssets(assets) {
  return assets.length === 1 ? assets[0] : assets;
}

class TradeService {
  constructor(db) {
    this.db = db;
  }

  getAutocompleteChoices(guildId, ownerId, query = '') {
    if (!this.db.getPlayer(guildId, ownerId)) return [];
    const focused = String(query || '').trim().toLowerCase();
    const groups = [[], [], []];

    for (const entry of this.db.getInventory(guildId, ownerId)) {
      const item = catalogById.get(entry.itemId)
        || this.db.getCustomShopItemByInventoryId(guildId, entry.itemId);
      const name = item?.name || entry.itemId;
      const label = `Item · ${name} × ${entry.quantity}`;
      if (!focused || label.toLowerCase().includes(focused) || entry.itemId.toLowerCase().includes(focused)) {
        groups[0].push({ name: label.slice(0, 100), value: `item:${entry.itemId}` });
      }
    }

    for (const entry of this.db.getKeptCatches(guildId, ownerId)) {
      const fish = fishById.get(entry.fish_id);
      const name = fish?.name || entry.fish_id;
      const goesToTank = isLiveBaitEligible(fish, entry.length_cm);
      const destination = goesToTank ? 'Live bait → tank' : 'Retained fish → inventory';
      const label = `${destination} · ${name} · ${Number(entry.length_cm).toFixed(1)} cm · ${formatWeight(entry.weight_kg)}`;
      if (!focused || label.toLowerCase().includes(focused) || entry.fish_id.toLowerCase().includes(focused)) {
        groups[1].push({ name: label.slice(0, 100), value: `catch:${entry.id}` });
      }
    }

    for (const entry of this.db.getLiveBait(guildId, ownerId)) {
      const fish = fishById.get(entry.fish_id);
      const name = fish?.name || entry.fish_id;
      const label = `Live bait · ${name} · ${Number(entry.length_cm).toFixed(1)} cm · ${formatWeight(entry.weight_kg)}`;
      if (!focused || label.toLowerCase().includes(focused) || entry.fish_id.toLowerCase().includes(focused)) {
        groups[2].push({ name: label.slice(0, 100), value: `livebait:${entry.id}` });
      }
    }

    // Discord exposes at most 25 autocomplete choices. Interleave categories
    // so tackle does not hide every retained fish/live-bait row.
    const choices = [];
    const offsets = [0, 0, 0];
    while (choices.length < 25 && groups.some((group, index) => offsets[index] < group.length)) {
      for (let index = 0; index < groups.length && choices.length < 25; index += 1) {
        if (offsets[index] < groups[index].length) choices.push(groups[index][offsets[index]++]);
      }
    }
    return choices;
  }

  getAssetDescription(guildId, ownerId, spec) {
    if (Array.isArray(spec)) {
      return spec.map((asset, index) => `${index + 1}. ${this.getAssetDescription(guildId, ownerId, asset)}`).join('\n');
    }
    if (!spec) return 'No item requested (gift)';
    if (spec.type === 'item') {
      const item = catalogById.get(spec.id)
        || this.db.getCustomShopItemByInventoryId(guildId, spec.id);
      const name = item?.name || spec.id;
      return `**${name}**${spec.quantity > 1 ? ` × ${spec.quantity}` : ''}`;
    }
    if (spec.type === 'catch') {
      const entry = this.db.getKeptCatchById(guildId, ownerId, spec.id);
      if (!entry) return 'A retained fish (no longer available)';
      const fish = fishById.get(entry.fish_id);
      const goesToTank = isLiveBaitEligible(fish, entry.length_cm);
      const destination = goesToTank
        ? '🪣 Will be stored in the receiving player’s live-bait tank'
        : '🎒 Will remain in the receiving player’s retained-fish inventory';
      return `${fish?.emoji || '🐟'} **${fish?.name || entry.fish_id}** · ${formatLength(entry.length_cm, fish)} · ${formatWeight(entry.weight_kg)}
${destination}`;
    }
    if (spec.type === 'livebait') {
      const entry = this.db.getLiveBaitById(guildId, ownerId, spec.id);
      if (!entry) return 'A live-bait fish (no longer available)';
      const fish = fishById.get(entry.fish_id);
      return `🪣 **Live ${fish?.name || entry.fish_id}** · ${Number(entry.length_cm).toFixed(1)} cm · ${formatWeight(entry.weight_kg)}`;
    }
    return 'Unknown item';
  }

  _validateAsset(guildId, ownerId, asset) {
    if (asset.type === 'item') {
      const quantity = Number(this.db.getItemQuantity(guildId, ownerId, asset.id)) || 0;
      if (quantity < asset.quantity) return { ok: false, reason: `You only have ${quantity} of that item available.` };
      const player = this.db.getPlayer(guildId, ownerId);
      if (player?.active_item_id === asset.id
        && ['bait', 'lure', 'sabiki'].includes(player.active_presentation)
        && quantity - asset.quantity < 1) {
        return { ok: false, reason: 'That is your last copy of the bait, lure or Sabiki rig currently selected for fishing. Select something else before trading it.' };
      }
      return { ok: true };
    }
    if (asset.type === 'catch') {
      return this.db.getKeptCatchById(guildId, ownerId, asset.id)
        ? { ok: true }
        : { ok: false, reason: 'That retained fish is no longer available. It may have been sold or moved.' };
    }
    if (asset.type === 'livebait') {
      return this.db.getLiveBaitById(guildId, ownerId, asset.id)
        ? { ok: true }
        : { ok: false, reason: 'That live-bait fish is no longer in your tank.' };
    }
    return { ok: false, reason: 'Choose a tackle item, retained fish or live-bait specimen.' };
  }

  createOffer(guildId, senderId, recipientId, offerReferences, offerQuantity = 1, requestReferences = null, requestQuantity = 1) {
    if (!recipientId || senderId === recipientId) return { ok: false, reason: 'Choose another player to trade with.' };
    const sender = this.db.getPlayer(guildId, senderId);
    const recipient = this.db.getPlayer(guildId, recipientId);
    if (!sender || !recipient) return { ok: false, reason: 'Both players must use `/start` before they can trade.' };
    if (sender.is_busy || recipient.is_busy) return { ok: false, reason: 'Both players must finish their current fishing or game activity before trading.' };

    const offerAssets = normalizeAssetList(offerReferences, offerQuantity);
    if (!offerAssets) {
      return { ok: false, reason: `Choose between 1 and ${MAX_ASSETS_PER_SIDE} valid offered assets. Fish and live bait must be selected individually; only ordinary tackle stacks accept quantities.` };
    }
    for (const asset of offerAssets) {
      const offered = this._validateAsset(guildId, senderId, asset);
      if (!offered.ok) return offered;
    }

    const requestRefs = unpackAssets(requestReferences).filter(Boolean);
    let requestAssets = [];
    if (requestRefs.length) {
      requestAssets = normalizeAssetList(requestRefs, requestQuantity);
      if (!requestAssets) {
        return { ok: false, reason: `Choose up to ${MAX_ASSETS_PER_SIDE} valid requested assets. Fish and live bait must be selected individually; only ordinary tackle stacks accept quantities.` };
      }
      for (const asset of requestAssets) {
        const requested = this._validateAsset(guildId, recipientId, asset);
        if (!requested.ok) return { ok: false, reason: `The requested player does not currently have that asset: ${requested.reason}` };
      }
    } else if (Number(requestQuantity) !== 1) {
      return { ok: false, reason: 'Choose a requested item before setting a request quantity.' };
    }

    const offer = packAssets(offerAssets);
    const request = requestAssets.length ? packAssets(requestAssets) : null;
    const tradeId = this.db.createTradeOffer(guildId, senderId, recipientId, offer, request);
    return {
      ok: true,
      tradeId,
      offer,
      request,
      offerCount: offerAssets.length,
      requestCount: requestAssets.length,
      offerDescription: this.getAssetDescription(guildId, senderId, offer),
      requestDescription: request ? this.getAssetDescription(guildId, recipientId, request) : null,
    };
  }

  _buildLiveBaitReceipts(guildId, transferredRows = []) {
    const byUser = new Map();
    for (const entry of transferredRows) {
      const userId = entry.userId;
      if (!userId) continue;
      if (!byUser.has(userId)) byUser.set(userId, []);
      const fish = fishById.get(entry.fish_id);
      byUser.get(userId).push({
        name: fish?.name || entry.fish_id,
        emoji: fish?.emoji || '🐟',
        lengthCm: Number(entry.length_cm),
        weightKg: Number(entry.weight_kg),
      });
    }

    return [...byUser.entries()].map(([userId, fish]) => ({
      userId,
      count: fish.length,
      fish,
      storedCount: this.db.getLiveBaitCount(guildId, userId),
      usedUnits: this.db.getLiveBaitStorageUnits(guildId, userId),
    }));
  }

  accept(guildId, tradeId, recipientId) {
    const trade = this.db.getTradeOffer(guildId, tradeId);
    if (!trade) return { ok: false, reason: 'That trade offer no longer exists.' };
    if (trade.status !== 'pending') return { ok: false, reason: `This trade has already been ${trade.status}.` };
    if (trade.recipient_id !== recipientId) return { ok: false, reason: 'Only the intended recipient can accept this trade.' };

    const offerDescription = this.getAssetDescription(guildId, trade.sender_id, trade.offer);
    const requestDescription = trade.request
      ? this.getAssetDescription(guildId, trade.recipient_id, trade.request)
      : null;
    const completed = this.db.completeTradeOffer(guildId, tradeId, recipientId);
    if (!completed.ok) return completed;

    // The database returns only specimens verified in their new owner's tank.
    // This includes both already-live-bait rows and eligible retained catches
    // converted directly into live-bait storage during this trade.
    const liveBaitReceipts = this._buildLiveBaitReceipts(guildId, completed.liveBaitTransfers || []);

    return { ...completed, offerDescription, requestDescription, liveBaitReceipts };
  }

  decline(guildId, tradeId, recipientId) {
    const ok = this.db.declineTradeOffer(guildId, tradeId, recipientId);
    return ok ? { ok: true } : { ok: false, reason: 'This trade is no longer pending or you are not its intended recipient.' };
  }

  cancel(guildId, tradeId, senderId) {
    const ok = this.db.cancelTradeOffer(guildId, tradeId, senderId);
    return ok ? { ok: true } : { ok: false, reason: 'This trade is no longer pending or you did not create it.' };
  }
}

module.exports = TradeService;
module.exports.parseAssetReference = parseAssetReference;
module.exports.normalizeAsset = normalizeAsset;
module.exports.normalizeAssetList = normalizeAssetList;
module.exports.MAX_ASSETS_PER_SIDE = MAX_ASSETS_PER_SIDE;
