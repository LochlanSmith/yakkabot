const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Check your balance or another player’s balance.')
    .addUserOption((option) => option.setName('user').setDescription('Player to check').setRequired(false)),
  async execute(interaction, services) {
    const target = interaction.options.getUser('user') || interaction.user;
    const player = services.players.get(interaction.guildId, target.id);
    if (!player) return interaction.reply({ content: `${target.username} has not started fishing yet.`, ephemeral: true });
    return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x299d85)
      .setTitle(`💰 ${target.username}'s balance`)
      .setDescription(`**$${player.balance.toLocaleString('en-AU')}**`)] });
  },
};
