const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { groups, byId } = require('../../data/catalog');
const { LIVE_BAIT_AUTO_ID } = require('../utils/liveBait');
const { UNEQUIP_ITEM_ID, UNEQUIPABLE_SLOTS } = require('../services/equipmentService');

const slots = [
  { name: 'Rod / handline', value: 'rod' },
  { name: 'Reel', value: 'reel' },
  { name: 'Line', value: 'line' },
  { name: 'Leader', value: 'leader' },
  { name: 'Rig', value: 'rig' },
  { name: 'Live-bait bucket', value: 'bucket' },
  { name: 'Bait', value: 'bait' },
  { name: 'Lure', value: 'lure' },
  { name: 'Live bait', value: 'livebait' },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('equip')
    .setDescription('Equip rods, reels, line, leaders, rigs and buckets, or select bait, lure or live bait.')
    .addStringOption((option) => option.setName('slot').setDescription('Equipment slot')
      .setRequired(true).addChoices(...slots))
    .addStringOption((option) => option.setName('item').setDescription('Item to equip or select')
      .setRequired(true).setAutocomplete(true)),

  async autocomplete(interaction, services) {
    const slot = interaction.options.getString('slot');
    if (!slot) return interaction.respond([]);
    const guildId = interaction.guildId || 'dm';
    const player = services.players.get(guildId, interaction.user.id);
    if (!player) return interaction.respond([]);
    const owned = services.db.getInventory(guildId, interaction.user.id);
    const ownedIds = new Set(owned.map((entry) => entry.itemId));
    const equipped = services.db.getEquipment(guildId, interaction.user.id);
    const activeId = slot === 'bait' || slot === 'lure' ? player.active_item_id : equipped[slot]?.itemId;
    if (activeId) ownedIds.add(activeId);
    const focused = interaction.options.getFocused().toLowerCase();
    if (slot === 'livebait') {
      const { byId: fishById } = require('../../data/fish');
      const choices = [{
        name: 'Live bait · Oldest stored fish first (automatic)',
        value: LIVE_BAIT_AUTO_ID,
      }];
      const specimens = services.db.getLiveBait(guildId, interaction.user.id)
        .map((entry) => {
          const fish = fishById.get(entry.fish_id);
          if (!fish) return null;
          const length = Number(entry.length_cm);
          const weight = Number(entry.weight_kg);
          const label = `Live ${fish.name} · ${length.toFixed(0)} cm · ${weight.toFixed(2)} kg`;
          return { name: label.slice(0, 100), value: `livebait:${fish.id}:${entry.id}` };
        })
        .filter(Boolean);
      choices.push(...specimens);
      return interaction.respond(choices
        .filter((choice) => choice.name.toLowerCase().includes(focused) || choice.value.toLowerCase().includes(focused))
        .slice(0, 25));
    }
    const choices = (groups[slot] || [])
      .filter((item) => ownedIds.has(item.id) && (item.name.toLowerCase().includes(focused) || item.id.includes(focused)))
      .slice(0, UNEQUIPABLE_SLOTS.has(slot) && equipped[slot] ? 24 : 25)
      .map((item) => ({ name: item.name, value: item.id }));
    if (UNEQUIPABLE_SLOTS.has(slot) && equipped[slot]) {
      const label = slot === 'line'
        ? 'Unequip current line · keep remaining spool'
        : `Unequip current ${slot}`;
      const clearChoice = { name: label, value: UNEQUIP_ITEM_ID };
      if (label.toLowerCase().includes(focused) || 'unequip'.includes(focused) || UNEQUIP_ITEM_ID.includes(focused)) {
        choices.unshift(clearChoice);
      }
    }
    return interaction.respond(choices);
  },

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const slot = interaction.options.getString('slot');
    const itemId = interaction.options.getString('item');
    const result = services.equipment.equip(guildId, interaction.user.id, slot, itemId);
    if (!result.ok) return interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });

    if (result.unequipped) {
      const spoolNote = slot === 'line'
        ? result.remainingM == null
          ? ' Your line spool was returned to your inventory.'
          : ` The remaining **${result.remainingM.toFixed(1)} m** was saved with the spool; unequipping does not refill it.`
        : '';
      const embed = new EmbedBuilder()
        .setColor(0x64748b)
        .setTitle('Equipment slot cleared')
        .setDescription(`**${result.item.name}** has been unequipped from your ${slot} slot and returned to your inventory.${spoolNote}`)
        .setFooter({ text: 'You can now equip a different item in this slot. Use /gear to inspect your setup.' });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setColor(0x299d85)
      .setTitle(['bait', 'lure', 'livebait'].includes(slot) ? '🎯 Presentation updated' : '🎣 Equipment updated')
      .setDescription(['bait', 'lure', 'livebait'].includes(slot)
        ? result.automatic
          ? `Live-bait mode is now active. Each cast uses the oldest fish in your bucket first, then automatically moves to the next-oldest fish on the following cast. It does not try to predict the target species. You will not need to re-equip after each cast.${result.unequippedSlots?.includes('rig') ? ' Your Sabiki rig was returned to your inventory; equip a normal bait rig for live-bait fishing.' : ''}`
          : `You will now fish with **${result.item.name}**. Any previous bait, lure or live-bait presentation has been replaced.${result.unequippedSlots?.includes('rig') ? ' The incompatible Sabiki/terminal rig has been returned to your inventory.' : ''}${slot === 'lure' && result.unequippedSlots?.includes('rig') ? ' Lure fishing does not use a bait rig.' : ''}`
        : slot === 'rig' && result.activePresentation?.mode === 'sabiki'
          ? `**${result.item.name}** is equipped. Your previous bait/lure presentation has been cleared. You are now set to catch small baitfish for your live-bait bucket.`
          : slot === 'rig' && result.activePresentation?.mode === 'bait'
            ? `**${result.item.name}** is equipped. Your previous lure/live-bait presentation has been cleared and your active presentation is now **${result.activePresentation.item?.name || 'bait'}**.`
            : `**${result.item.name}** is now equipped in your ${slot} slot.${result.unequippedSlots?.includes('rod') ? ' Your Basic Handline was automatically returned to your inventory because it does not use a reel. You can now equip your spinning rod.' : ''}`)
      .setFooter({ text: 'Use /gear to inspect your current setup. Automatic live-bait mode uses stored fish oldest first.' });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

module.exports.slots = slots;
