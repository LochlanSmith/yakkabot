const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('stats').setDescription('View your fishing level, XP and career stats.'),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const player = services.players.get(guildId, interaction.user.id);
    if (!player) return interaction.reply({ content: 'Use `/start` to create your fishing account.', ephemeral: true });
    const progress = services.players.getProgress(player);
    const cash = `$${player.balance.toLocaleString('en-AU')}`;
    const progressBarCount = 12;
    const filled = Math.round(progress.progress * progressBarCount);
    const bar = '█'.repeat(filled) + '░'.repeat(progressBarCount - filled);
    const embed = new EmbedBuilder()
      .setColor(0x2878a8)
      .setTitle(`📊 ${interaction.user.username}'s fishing stats`)
      .addFields(
        { name: 'Fishing level', value: `${progress.level}`, inline: true },
        { name: 'Balance', value: cash, inline: true },
        { name: 'Fishing XP', value: player.fishing_xp.toLocaleString('en-AU'), inline: true },
        { name: 'Casts', value: `${player.total_casts}`, inline: true },
        { name: 'Bites', value: `${player.total_bites}`, inline: true },
        { name: 'Fish landed', value: `${player.total_catches}`, inline: true },
        { name: 'Fish lost', value: `${player.total_lost_fish}`, inline: true },
        { name: 'Next level', value: `${bar}\n${progress.remaining.toLocaleString('en-AU')} XP remaining`, inline: false },
      );
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
