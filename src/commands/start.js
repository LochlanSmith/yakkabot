const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('start')
    .setDescription('Start your Australian saltwater fishing career.'),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const result = services.players.start(guildId, interaction.user.id, interaction.user.username);
    const embed = new EmbedBuilder()
      .setColor(0x238b73)
      .setTitle(result.isNew ? '🎣 Welcome to Australian Saltwater Fishing!' : '🎣 Your fishing account')
      .setDescription(result.isNew
        ? 'You are starting from the absolute basics. Catch fish, sell your retained catches and reinvest the money into better tackle.'
        : 'Your account already exists. Your gear, catches, XP and balance have been kept.')
      .addFields(
        { name: 'Starting handline', value: 'Basic handline', inline: true },
        { name: 'Main line', value: '1.8 kg monofilament · 100 m', inline: true },
        { name: 'Rig', value: 'Running sinker rig', inline: true },
        { name: 'Starting bait', value: '20 pieces of bread', inline: true },
        { name: 'Starting cash', value: '$0', inline: true },
        { name: 'First steps', value: '`/fish` → `/inventory` → `/sell` → `/shop`', inline: false },
      )
      .setFooter({ text: 'All money is earned by selling fish. Fishing locations are intentionally abstracted in this version.' });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
