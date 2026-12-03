const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder().setName('set-money').setDescription('Admin: set a player’s exact balance.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Player account').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription('New balance').setRequired(true).setMinValue(0).setMaxValue(1000000000))
    .addStringOption((o) => o.setName('reason').setDescription('Audit reason').setRequired(false).setMaxLength(300)),
  async execute(interaction, services) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'You need Manage Server permission.', ephemeral: true });
    const user = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');
    const reason = reasonOrDefault(interaction.options.getString('reason'), 'Administrator balance reset');
    services.players.start(interaction.guildId, user.id, user.username);
    const result = services.db.setPlayerBalance(interaction.guildId, user.id, amount, `${reason} · by ${interaction.user.id}`, interaction.user.id);
    if (!result.ok) return interaction.reply({ content: result.reason, ephemeral: true });
    await postModLog(interaction, services, { action: 'set-money', targetId: user.id, reason, details: `$${result.previous.toLocaleString('en-AU')} → $${result.balance.toLocaleString('en-AU')}` });
    return interaction.reply({ content: `✅ Set ${user}'s balance to **$${amount.toLocaleString('en-AU')}**. Adjustment: **${result.delta >= 0 ? '+' : '-'}$${Math.abs(result.delta).toLocaleString('en-AU')}**.`, ephemeral: true });
  },
};
