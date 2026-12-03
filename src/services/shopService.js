const { byId, items } = require('../../data/catalog');
const { getLevelFromXp } = require('../utils/leveling');
const liveBaitShop = require('../../data/catalog/liveBaitForSale');
const { byId: fishById } = require('../../data/fish');
const catalogById = byId;

class ShopService {
  constructor(db) { this.db = db; }

  list(guildId, category = 'all') {
    if (category === 'livebait') return liveBaitShop.items;
    const catalogue = items.filter((item) => item.shop !== false && (category === 'all' || item.category === category));
    const liveBait = category === 'all' ? liveBaitShop.items : [];
    if (category !== 'all' && category !== 'custom') return catalogue;
    const custom = this.db.listCustomShopItems(guildId).map((item) => ({
      id: `custom_shop_${item.id}`, customId: item.id, name: item.name, description: item.description,
      price: item.price, category: 'custom', levelReq: 1, stock: item.stock, packSize: 1,
      unitName: 'unit', custom: true,
    }));
    return category === 'custom' ? custom : [...catalogue, ...liveBait, ...custom];
  }

  buy(guildId, userId, itemId, packCount = 1) {
    const liveBaitOffer = liveBaitShop.byId.get(itemId);
    if (liveBaitOffer) {
      if (packCount !== 1) return { ok: false, reason: 'Live bait is sold one specimen at a time.' };
      const player = this.db.getPlayer(guildId, userId);
      if (!player) return { ok: false, reason: 'Use /start before shopping.' };
      const level = getLevelFromXp(player.fishing_xp);
      if (level < liveBaitOffer.levelReq) {
        return { ok: false, reason: `You need Fishing Level ${liveBaitOffer.levelReq} to purchase this ${liveBaitOffer.lengthCm} cm live-bait specimen.` };
      }

      const equipment = this.db.getEquipment(guildId, userId);
      const bucketId = equipment.bucket?.itemId;
      const bucket = bucketId ? catalogById.get(bucketId) : null;
      if (!bucket || bucket.category !== 'bucket') {
        return { ok: false, reason: 'Buy and equip a live-bait bucket before purchasing live bait. Purchased specimens are placed directly into that bucket.' };
      }
      if (liveBaitOffer.lengthCm > Number(bucket.maxBaitLengthCm || 0)) {
        return { ok: false, reason: `${bucket.name} can only hold live bait up to ${bucket.maxBaitLengthCm} cm. This specimen is ${liveBaitOffer.lengthCm} cm; equip a larger tank first.` };
      }

      const species = fishById.get(liveBaitOffer.fishId);
      if (!species) return { ok: false, reason: 'That live-bait species is no longer in the fish catalogue.' };
      const purchase = this.db.purchaseLiveBaitSpecimen(guildId, userId, {
        fishId: liveBaitOffer.fishId,
        lengthCm: liveBaitOffer.lengthCm,
        weightKg: liveBaitOffer.weightKg,
        totalCost: liveBaitOffer.price,
        bucketId,
        capacityUnits: Number(bucket.capacityUnits ?? bucket.capacity) || 0,
        maxBaitLengthCm: Number(bucket.maxBaitLengthCm) || 0,
      });
      if (!purchase.ok) {
        const reason = purchase.reason === 'not_started'
          ? 'Use /start before shopping.'
          : purchase.reason === 'no_bucket'
            ? 'Equip a live-bait bucket first.'
            : purchase.reason === 'bucket_changed'
              ? 'Your equipped bucket changed during the purchase. Check /gear and try again.'
              : purchase.reason === 'specimen_too_large'
                ? `${bucket.name} cannot hold a ${liveBaitOffer.lengthCm} cm specimen. Equip a larger tank.`
                : purchase.reason === 'bucket_full'
                  ? `Your live-bait bucket is full. This specimen needs ${purchase.requiredUnits} storage units; only ${purchase.availableUnits} are available.`
                  : purchase.reason === 'insufficient_funds'
                    ? `Insufficient funds. This live-bait specimen costs $${liveBaitOffer.price.toLocaleString('en-AU')}.`
                    : 'The live-bait purchase could not be completed. Your balance was not changed; check your bucket and try again.';
        return { ok: false, reason };
      }

      return {
        ok: true,
        item: liveBaitOffer,
        packCount: 1,
        itemQuantity: 1,
        totalCost: liveBaitOffer.price,
        liveBait: {
          fishName: species.name,
          lengthCm: liveBaitOffer.lengthCm,
          weightKg: liveBaitOffer.weightKg,
          fishCount: purchase.fishCount,
          usedUnits: purchase.usedUnits,
          capacityUnits: purchase.capacityUnits,
          requiredUnits: purchase.requiredUnits,
        },
      };
    }
    if (itemId.startsWith('custom_shop_')) {
      const customId = Number(itemId.slice('custom_shop_'.length));
      const result = this.db.buyCustomShopItem(guildId, userId, customId, packCount);
      if (!result.ok) return result;
      return { ...result, itemQuantity: result.quantity, packCount: result.quantity, item: { ...result.item, category: 'custom', packSize: 1, unitName: 'unit' } };
    }
    const item = byId.get(itemId);
    if (!item || item.shop === false) return { ok: false, reason: 'That item is not available in the shop.' };
    if (!Number.isInteger(packCount) || packCount < 1 || packCount > 20) return { ok: false, reason: 'Choose between 1 and 20 packs per purchase.' };
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return { ok: false, reason: 'Use /start before shopping.' };
    const level = getLevelFromXp(player.fishing_xp);
    if (level < (item.levelReq || 1)) return { ok: false, reason: `You need Fishing Level ${item.levelReq} to buy ${item.name}.` };
    const totalCost = item.price * packCount;
    const itemQuantity = packCount * (item.packSize || 1);
    const purchased = this.db.purchaseItem(guildId, userId, itemId, itemQuantity, totalCost);
    if (!purchased) return { ok: false, reason: `Insufficient funds or balance changed. Cost: $${totalCost.toLocaleString('en-AU')}.` };
    return { ok: true, item, packCount, itemQuantity, totalCost };
  }
}

module.exports = ShopService;
