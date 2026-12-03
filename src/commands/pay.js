const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('pay').setDescription('Transfer money to another player in this server.')
    .addUserOption((o) => o.setName('user').setDescription('Who to pay').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount to transfer').setRequired(true).setMinValue(1).setMaxValue(1000000000)),
  async execute(interaction, services) {
    const target = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');
    if (target.bot) return interaction.reply({ content: 'You cannot transfer money to a bot.', ephemeral: true });
    const sender = services.players.get(interaction.guildId, interaction.user.id);
    if (!sender) return interaction.reply({ content: 'Use /start before transferring money.', ephemeral: true });
    if (!services.players.get(interaction.guildId, target.id)) return interaction.reply({ content: 'That player needs to use /start first.', ephemeral: true });
    const result = services.db.transferBalance(interaction.guildId, interaction.user.id, target.id, amount, `Player transfer from ${interaction.user.id}`);
    if (!result.ok) return interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });
    const [senderAfter, targetAfter] = [services.players.get(interaction.guildId, interaction.user.id), services.players.get(interaction.guildId, target.id)];
    return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x299d85).setTitle('💸 Transfer complete')
      .setDescription(`${interaction.user} paid ${target} **$${amount.toLocaleString('en-AU')}**.`)
      .addFields(
        { name: 'Your balance', value: `$${senderAfter.balance.toLocaleString('en-AU')}`, inline: true },
        { name: 'Recipient balance', value: `$${targetAfter.balance.toLocaleString('en-AU')}`, inline: true },
      )] });
  },
};
