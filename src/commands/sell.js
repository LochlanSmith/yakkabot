const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('sell').setDescription('Sell all retained fish in your catch inventory.'),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const result = services.economy.sellAll(guildId, interaction.user.id);
    if (result.reason) return interaction.reply({ content: result.reason, ephemeral: true });
    if (!result.count) return interaction.reply({ content: 'You have no retained fish to sell. Go fishing with `/fish` first.', ephemeral: true });
    const player = services.players.get(guildId, interaction.user.id);
    const embed = new EmbedBuilder()
      .setColor(0x299d85)
      .setTitle('💰 Fish sold')
      .setDescription(`You sold **${result.count} fish** for **$${result.total.toLocaleString('en-AU')}**.`)
      .addFields({ name: 'New balance', value: `$${player.balance.toLocaleString('en-AU')}`, inline: true })
      .setFooter({ text: 'Selling fish is the only way to generate money in this version.' });
    return interaction.reply({ embeds: [embed] });
  },
};
