const { byId } = require('../../data/catalog');
const { byId: fishById } = require('../../data/fish');
const { getLevelFromXp } = require('../utils/leveling');
const { parseLiveBaitSelection, LIVE_BAIT_AUTO_ID } = require('../utils/liveBait');

const UNEQUIP_ITEM_ID = '__unequip__';
const UNEQUIPABLE_SLOTS = new Set(['rod', 'reel', 'line', 'leader', 'rig', 'bucket']);

const equipmentSystem = (item) => item?.system || 'spinning';
const isHandlineRod = (rod, equippedId = null) =>
  rod?.system === 'handline' || rod?.id === 'handline' || equippedId === 'handline';

function getRodLineRating(rod) {
  const minKg = Number(rod?.minLineKg);
  const maxKg = Number(rod?.maxLineKg);
  if (Number.isFinite(minKg) && minKg > 0 && Number.isFinite(maxKg) && maxKg > 0) {
    return { minKg, maxKg };
  }
  return null;
}

function getRodReelMismatch(rod, reel) {
  if (!rod?.requiresReel || !reel) return null;
  if (equipmentSystem(rod) !== equipmentSystem(reel)) {
    return rod.system === 'overhead'
      ? `${rod.name} requires an overhead lever-drag game reel.`
      : `${rod.name} requires a spinning reel.`;
  }
  if (rod.system === 'overhead') {
    const minDragKg = Number(rod.minReelDragKg) || 0;
    if (minDragKg > 0 && Number(reel.maxDragKg || 0) < minDragKg) {
      return `${rod.name} requires a reel with at least ${minDragKg} kg maximum drag; ${reel.name} is rated to ${Number(reel.maxDragKg || 0).toFixed(1)} kg.`;
    }
    const minLineKg = Number(rod.minLineKg) || 0;
    const reelLineKg = Number(reel.maxGameLineKg) || 0;
    if (reelLineKg > 0 && minLineKg > 0 && reelLineKg < minLineKg) {
      return `${reel.name} is not rated for the ${minLineKg} kg game-line class required by ${rod.name}.`;
    }
  }
  return null;
}

function getRodLineMismatch(rod, line, reel) {
  if (!rod || !line) return null;
  const rating = getRodLineRating(rod);
  const strengthKg = Number(line.breakingStrainKg);
  if (!rating || !Number.isFinite(strengthKg) || strengthKg <= 0) return null;
  if (strengthKg < rating.minKg || strengthKg > rating.maxKg) {
    return `${rod.name} is rated for ${rating.minKg}–${rating.maxKg} kg line; ${line.name} is ${strengthKg.toFixed(1)} kg.`;
  }
  if (rod.system === 'overhead' && reel) {
    const reelLineKg = Number(reel.maxGameLineKg) || 0;
    if (reelLineKg > 0 && strengthKg > reelLineKg) {
      return `${reel.name} is game-rated for line up to ${reelLineKg} kg; ${line.name} is ${strengthKg.toFixed(1)} kg.`;
    }
    if (line.lineType === 'mono' && Number(reel.monoCapacityKg) > 0 && strengthKg > Number(reel.monoCapacityKg)) {
      return `${reel.name} is listed for up to ${reel.monoCapacityKg} kg monofilament; ${line.name} is ${strengthKg.toFixed(1)} kg.`;
    }
  }
  return null;
}

class EquipmentService {
  constructor(db) {
    this.db = db;
  }

  equip(guildId, userId, slot, itemId) {
    const player = this.db.getPlayer(guildId, userId);
    if (!player) return { ok: false, reason: 'Use /start before equipping anything.' };
    const unequippedSlots = [];
    const returnEquippedToInventory = (equipment, targetSlot) => {
      const equipped = equipment[targetSlot];
      if (!equipped) return;
      const returnedId = this.db.unequipEquipment(guildId, userId, targetSlot);
      if (!returnedId) return;
      delete equipment[targetSlot];
      unequippedSlots.push(targetSlot);
    };

    // Emptying a gear slot is an explicit player action. In particular, a
    // line spool is returned with its remaining metres preserved by the DB;
    // players do not receive a fresh full spool simply for taking it off.
    if (String(itemId) === UNEQUIP_ITEM_ID) {
      if (!UNEQUIPABLE_SLOTS.has(slot)) {
        return { ok: false, reason: 'Only rod, reel, line, leader, rig and bucket slots can be emptied.' };
      }
      const equipment = this.db.getEquipment(guildId, userId);
      const equipped = equipment[slot];
      if (!equipped) return { ok: false, reason: `You do not have anything equipped in the ${slot} slot.` };
      const item = byId.get(equipped.itemId) || { id: equipped.itemId, name: equipped.itemId, category: slot };
      const remainingM = slot === 'line' && Number.isFinite(Number(equipped.remainingM))
        ? Number(equipped.remainingM)
        : null;
      const returnedId = this.db.unequipEquipment(guildId, userId, slot);
      if (!returnedId) return { ok: false, reason: `The ${slot} slot was already empty. Nothing was changed.` };
      return { ok: true, unequipped: true, item, slot, remainingM };
    }
    if (slot === 'livebait') {
      const equipment = this.db.getEquipment(guildId, userId);
      if (!equipment.bucket) return { ok: false, reason: 'Buy and equip a live-bait bucket first.' };

      // Persistent category mode: each cast uses the oldest stored specimen
      // first (FIFO), then the next oldest on the following cast. The target
      // predator is not known yet and is never used to choose the baitfish.
      if (String(itemId) === LIVE_BAIT_AUTO_ID || String(itemId) === 'auto') {
        if (equipment.rig && byId.get(equipment.rig.itemId)?.rigType === 'sabiki') {
          returnEquippedToInventory(equipment, 'rig');
        }
        this.db.setActivePresentation(guildId, userId, 'livebait', LIVE_BAIT_AUTO_ID);
        return {
          ok: true,
          item: {
            id: LIVE_BAIT_AUTO_ID,
            name: 'Live bait · automatic bucket selection',
            category: 'livebait',
            liveBaitAuto: true,
          },
          active: true,
          automatic: true,
          unequippedSlots,
        };
      }

      const selection = parseLiveBaitSelection(itemId);
      const fish = selection ? fishById.get(selection.fishId) : null;
      if (!fish) return { ok: false, reason: 'Choose automatic live bait or an individual live-bait fish from your bucket.' };
      const specimen = selection.recordId
        ? this.db.getLiveBaitById(guildId, userId, selection.recordId)
        : this.db.getLiveBait(guildId, userId).find((entry) => entry.fish_id === fish.id);
      if (!specimen || specimen.fish_id !== fish.id) return { ok: false, reason: `That live ${fish.name} is no longer in your bucket. Choose another specimen.` };
      if (equipment.rig && byId.get(equipment.rig.itemId)?.rigType === 'sabiki') returnEquippedToInventory(equipment, 'rig');
      const selectedId = `livebait:${fish.id}:${specimen.id}`;
      this.db.setActivePresentation(guildId, userId, 'livebait', selectedId);
      return {
        ok: true,
        item: { id: selectedId, name: `Live ${fish.name} · ${Number(specimen.length_cm).toFixed(0)} cm`, category: 'livebait', liveBaitFish: fish, liveBaitSpecimen: specimen },
        active: true,
        automatic: false,
        unequippedSlots,
      };
    }

    const item = byId.get(itemId);
    if (!item) return { ok: false, reason: 'That item does not exist in the tackle catalogue.' };

    if (slot === 'bait' || slot === 'lure') {
      if (item.category !== slot) return { ok: false, reason: `That item is not ${slot === 'bait' ? 'bait' : 'a lure'}.` };
      if (this.db.getItemQuantity(guildId, userId, itemId) < 1) return { ok: false, reason: `You do not have any ${item.name}.` };
      const equipment = this.db.getEquipment(guildId, userId);
      if (slot === 'lure' && equipment.rig) returnEquippedToInventory(equipment, 'rig');
      if (slot === 'bait' && equipment.rig && byId.get(equipment.rig.itemId)?.rigType === 'sabiki') {
        returnEquippedToInventory(equipment, 'rig');
      }
      this.db.setActivePresentation(guildId, userId, slot, itemId);
      return { ok: true, item, active: true, unequippedSlots };
    }

    if (!['rod', 'reel', 'line', 'leader', 'rig', 'bucket'].includes(slot)) {
      return { ok: false, reason: 'Choose rod, reel, line, leader, rig, bucket, bait, lure or live bait.' };
    }
    if (item.category !== slot) return { ok: false, reason: `That item belongs in the ${item.category} slot, not ${slot}.` };
    const currentEquipment = this.db.getEquipment(guildId, userId);
    if (slot === 'rig' && item.rigType === 'sabiki' && !currentEquipment.bucket) {
      return { ok: false, reason: 'The Sabiki rig is for collecting live baitfish. Buy and equip a live-bait bucket first.' };
    }
    const activateRigPresentation = () => {
      if (item.rigType === 'sabiki' || item.presentation === 'sabiki') {
        this.db.setActivePresentation(guildId, userId, 'sabiki', item.id);
        return { mode: 'sabiki', item };
      }
      if (player.active_presentation === 'livebait') {
        // Changing the ordinary bait rig should not silently disable the
        // player's persistent live-bait category selection.
        return { mode: 'livebait', item: { id: player.active_item_id, name: 'Live bait · oldest first', category: 'livebait', liveBaitAuto: player.active_item_id === LIVE_BAIT_AUTO_ID } };
      }
      const inventory = this.db.getInventory(guildId, userId) || [];
      const activeBait = player.active_presentation === 'bait'
        && byId.get(player.active_item_id)?.category === 'bait'
        && this.db.getItemQuantity(guildId, userId, player.active_item_id) > 0
        ? player.active_item_id
        : null;
      const nextBait = activeBait || inventory.find((entry) => byId.get(entry.itemId)?.category === 'bait' && entry.quantity > 0)?.itemId || 'bread_bait';
      this.db.setActivePresentation(guildId, userId, 'bait', nextBait);
      return { mode: 'bait', item: byId.get(nextBait) || null };
    };
    if (currentEquipment[slot]?.itemId === itemId) {
      // If the player has re-selected their already equipped spinning reel
      // while a handline is active, treat that as an intentional switch to a
      // reel-based setup and return the handline to inventory.
      if (slot === 'reel' && currentEquipment.rod) {
        const currentRod = byId.get(currentEquipment.rod.itemId);
        if (isHandlineRod(currentRod, currentEquipment.rod.itemId)) {
          returnEquippedToInventory(currentEquipment, 'rod');
        }
      }
      return {
        ok: true,
        item,
        unchanged: true,
        activePresentation: slot === 'rig' ? activateRigPresentation() : null,
        unequippedSlots,
      };
    }
    if (this.db.getItemQuantity(guildId, userId, itemId) < 1) return { ok: false, reason: `You do not own ${item.name}.` };

    const level = getLevelFromXp(player.fishing_xp);
    if (level < (item.levelReq || 1)) return { ok: false, reason: `You need Fishing Level ${item.levelReq} to equip ${item.name}.` };
    const pairedEquipment = this.db.getEquipment(guildId, userId);

    // A handline has no reel seat. When the player equips a real reel, return
    // the starter handline to inventory automatically. This breaks the
    // otherwise circular flow where a spinning rod requires a reel, but the
    // reel appears incompatible with the currently equipped handline.
    if (slot === 'reel' && pairedEquipment.rod) {
      const currentRod = byId.get(pairedEquipment.rod.itemId);
      if (isHandlineRod(currentRod, pairedEquipment.rod.itemId)) {
        returnEquippedToInventory(pairedEquipment, 'rod');
      }
    }

    // Keep rods, reels and mainline in a usable rating class. Never silently
    // remove a player's existing equipment to make a new combination fit:
    // reject the second half of a mismatched setup and let the player clear
    // the relevant slot explicitly with /equip.
    if (slot === 'rod') {
      if (item.requiresReel && pairedEquipment.reel) {
        const currentReel = byId.get(pairedEquipment.reel.itemId);
        const mismatch = currentReel ? getRodReelMismatch(item, currentReel) : null;
        if (mismatch) {
          return { ok: false, reason: `${mismatch} Unequip your current reel first, then equip a reel that matches this rod.` };
        }
      }
      if (pairedEquipment.line) {
        const currentLine = byId.get(pairedEquipment.line.itemId);
        const currentReel = pairedEquipment.reel ? byId.get(pairedEquipment.reel.itemId) : null;
        const mismatch = currentLine ? getRodLineMismatch(item, currentLine, currentReel) : null;
        if (mismatch) {
          return { ok: false, reason: `${mismatch} Unequip your current line first, then fit line within this rod's rating. Your remaining spool will be kept in your inventory.` };
        }
      }
    }
    if (slot === 'reel' && pairedEquipment.rod) {
      const currentRod = byId.get(pairedEquipment.rod.itemId);
      const mismatch = currentRod?.requiresReel ? getRodReelMismatch(currentRod, item) : null;
      if (mismatch) {
        return { ok: false, reason: `${mismatch} Unequip your current rod first, then equip a reel that matches the replacement rod.` };
      }
      if (currentRod && pairedEquipment.line) {
        const currentLine = byId.get(pairedEquipment.line.itemId);
        const lineMismatch = currentLine ? getRodLineMismatch(currentRod, currentLine, item) : null;
        if (lineMismatch) return { ok: false, reason: `${lineMismatch} Change to a compatible line before fitting this reel.` };
      }
    }
    if (slot === 'line' && pairedEquipment.rod) {
      const currentRod = byId.get(pairedEquipment.rod.itemId);
      const currentReel = pairedEquipment.reel ? byId.get(pairedEquipment.reel.itemId) : null;
      const mismatch = currentRod ? getRodLineMismatch(currentRod, item, currentReel) : null;
      if (mismatch) return { ok: false, reason: `${mismatch} Choose line within the rod's stated range, or unequip the rod before changing line class.` };
    }

    if (slot === 'rod' && item.system === 'handline') {
      // Handlines do not use a reel; any previously equipped reel remains unused.
    }

    const remainingM = slot === 'line' ? item.spoolLengthM : null;
    const result = this.db.swapEquipment(guildId, userId, slot, itemId, remainingM);
    if (!result.ok) return result;

    // A rig determines the fishing presentation. Switching to a bait rig clears
    // a previously selected lure/live-bait presentation and activates owned bait.
    // A Sabiki rig is its own reusable presentation and consumes no bait item.
    const activePresentation = slot === 'rig' ? activateRigPresentation() : null;
    return { ok: true, item, previousItemId: result.previousItemId || null, activePresentation, unequippedSlots };
  }
}

module.exports = EquipmentService;
module.exports.getRodReelMismatch = getRodReelMismatch;
module.exports.getRodLineMismatch = getRodLineMismatch;
module.exports.UNEQUIP_ITEM_ID = UNEQUIP_ITEM_ID;
module.exports.UNEQUIPABLE_SLOTS = UNEQUIPABLE_SLOTS;
