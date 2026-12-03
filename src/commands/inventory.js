const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { formatWeight } = require('../utils/formatWeight');
const { formatLength } = require('../utils/formatLength');

module.exports = {
  data: new SlashCommandBuilder().setName('inventory').setDescription('View your tackle and retained fish.'),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    if (!services.players.get(guildId, interaction.user.id)) {
      return interaction.reply({ content: 'Use `/start` to create your fishing account.', ephemeral: true });
    }
    const inventory = services.inventory.get(guildId, interaction.user.id);
    const itemLines = inventory.items.map(({ item, quantity }) => `**${item.name}** × ${quantity}`);
    const liveBaitLines = inventory.liveBait.slice(0, 10).map((entry) => `${entry.fish.emoji || '🐟'} **${entry.fish.name}** · ${formatLength(entry.length_cm, entry.fish)} · ${formatWeight(entry.weight_kg)}`);
    const fishLines = inventory.catches.slice(0, 15).map((entry) => {
      const trophy = entry.is_trophy ? ' 🏆' : '';
      return `${entry.fish.emoji || '🐟'} **${entry.fish.name}** · ${formatLength(entry.length_cm, entry.fish)} · ${formatWeight(entry.weight_kg)} · $${entry.value}${trophy}`;
    });
    const embed = new EmbedBuilder()
      .setColor(0x2878a8)
      .setTitle(`🎒 ${interaction.user.username}'s inventory`)
      .addFields(
        { name: `Tackle (${inventory.items.length} item types)`, value: itemLines.join('\n').slice(0, 1024) || 'No spare tackle in your inventory.', inline: false },
        { name: `Live bait (${inventory.liveBait.length})`, value: liveBaitLines.join('\n').slice(0, 1024) || 'No live bait stored. Equip a bucket and transfer eligible retained catches after landing.', inline: false },
        { name: `Retained fish (${inventory.catches.length})`, value: fishLines.join('\n').slice(0, 1024) || 'No fish waiting to be sold.', inline: false },
      )
      .setFooter({ text: 'Use /equip to select an individual live-bait fish. Eligible catches can be transferred to your bucket after landing; other retained catches can be sold with /sell.' });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
