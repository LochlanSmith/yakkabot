const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getLevelFromXp } = require('../utils/leveling');

module.exports = {
  data: new SlashCommandBuilder().setName('buy').setDescription('Purchase fishing tackle or server shop items.')
    .addStringOption((option) => option.setName('item').setDescription('Item to purchase').setRequired(true).setAutocomplete(true))
    .addIntegerOption((option) => option.setName('quantity').setDescription('Packs or units to purchase').setRequired(false).setMinValue(1).setMaxValue(20)),

  async autocomplete(interaction, services) {
    const focused = interaction.options.getFocused().toLowerCase();
    const guildId = interaction.guildId || 'dm';
    const player = services.players.get(guildId, interaction.user.id);
    const level = player ? getLevelFromXp(player.fishing_xp) : 1;
    const choices = services.shop.list(guildId, 'all')
      .filter((item) => (item.custom || level >= (item.levelReq || 1))
        && (item.name.toLowerCase().includes(focused) || String(item.id).toLowerCase().includes(focused)))
      .slice(0, 25)
      .map((item) => ({ name: `${item.name} · $${item.price.toLocaleString('en-AU')}`, value: String(item.id) }));
    return interaction.respond(choices);
  },

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const result = services.shop.buy(guildId, interaction.user.id,
      interaction.options.getString('item'), interaction.options.getInteger('quantity') || 1);
    if (!result.ok) return interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });
    const name = result.item.name;
    const count = result.itemQuantity ?? result.quantity ?? result.packCount;
    const packText = result.item.packSize > 1
      ? `You added **${count} ${result.item.unitName || 'units'}** to your inventory.`
      : `You added **${count} × ${name}** to your inventory.`;
    const player = services.players.get(guildId, interaction.user.id);
    const embed = new EmbedBuilder().setColor(0x299d85).setTitle('✅ Purchase complete')
      .setDescription(`Purchased **${result.packCount ?? result.quantity} × ${name}**.\n${packText}`)
      .addFields(
        { name: 'Spent', value: `$${result.totalCost.toLocaleString('en-AU')}`, inline: true },
        { name: 'Remaining balance', value: `$${player.balance.toLocaleString('en-AU')}`, inline: true },
      );
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
