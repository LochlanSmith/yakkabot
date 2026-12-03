const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('View the server money and fishing XP leaderboards.'),

  async execute(interaction, services) {
    await interaction.deferReply();

    const guildId = interaction.guildId || 'dm';
    const entries = services.db.getLeaderboard(guildId, 10);

    if (!entries.length) {
      return interaction.editReply({
        content: 'No fishing accounts have been created yet. Use `/start`.',
        embeds: [],
      });
    }

    // Independently rank players by balance and fishing XP.
    const moneyRanking = [...entries]
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 10);

    const xpRanking = [...entries]
      .sort((a, b) => b.fishingXp - a.fishingXp)
      .slice(0, 10);

    const medals = ['🥇', '🥈', '🥉'];

    const moneyLines = moneyRanking.map((entry, index) => {
      const rank = medals[index] || `**${index + 1}.**`;

      return `${rank} **${entry.username}**\n$${entry.balance.toLocaleString('en-AU')}`;
    });

    const xpLines = xpRanking.map((entry, index) => {
      const rank = medals[index] || `**${index + 1}.**`;
      const progress = services.players.getProgress({
        fishing_xp: entry.fishingXp,
      });

      return `${rank} **${entry.username}**\n${entry.fishingXp.toLocaleString('en-AU')} XP · Lv ${progress.level}`;
    });

    const embed = new EmbedBuilder()
      .setColor(0xe1b12c)
      .setTitle('🏆 Server Fishing Leaderboards')
      .addFields(
        {
          name: '💰 Money',
          value: moneyLines.join('\n\n') || 'No players',
          inline: true,
        },
        {
          name: '🎣 Fishing XP',
          value: xpLines.join('\n\n') || 'No players',
          inline: true,
        },
      )
      .setFooter({
        text: 'Money is earned from fish sales · XP is earned by fishing.',
      })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};