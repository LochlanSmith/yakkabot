const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('moneyhistory').setDescription('View recent balance transactions for an account.')
    .addUserOption((o) => o.setName('user').setDescription('Account to inspect (moderators only for other users)').setRequired(false)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('user') || interaction.user;
    const isOther = user.id !== interaction.user.id;
    if (isOther && !interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'You can only view your own transaction history.', ephemeral: true });
    const rows = services.db.getTransactionHistory(interaction.guildId, user.id, 12);
    const lines = rows.map((row) => `${row.amount >= 0 ? '🟢' : '🔴'} **${row.entry_type}** · ${row.amount >= 0 ? '+' : ''}$${row.amount.toLocaleString('en-AU')}\n_${row.description.slice(0, 140)}_ · <t:${Math.floor(new Date(row.created_at + ' UTC').getTime() / 1000)}:R>`);
    return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`💳 Transaction history · ${user.username}`)
      .setDescription(lines.join('\n\n').slice(0, 4000) || 'No balance transactions recorded.')], ephemeral: true });
  },
};
