const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder().setName('give-money').setDescription('Admin: add money to a player account.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Player to credit').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount to add').setRequired(true).setMinValue(1).setMaxValue(1000000000))
    .addStringOption((o) => o.setName('reason').setDescription('Audit reason').setRequired(false).setMaxLength(300)),
  async execute(interaction, services) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'You need Manage Server permission.', ephemeral: true });
    const user = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');
    const reason = reasonOrDefault(interaction.options.getString('reason'), 'Administrator credit');
    services.players.start(interaction.guildId, user.id, user.username);
    const credit = services.db.transferTreasuryToPlayer(interaction.guildId, user.id, amount, reason, interaction.user.id);
    if (!credit.ok) return interaction.reply({ content: credit.reason, ephemeral: true });
    await postModLog(interaction, services, { action: 'give-money', targetId: user.id, reason, details: `+$${amount.toLocaleString('en-AU')}` });
    const balance = services.players.get(interaction.guildId, user.id).balance;
    return interaction.reply({ content: `✅ Added **$${amount.toLocaleString('en-AU')}** to ${user}. New balance: **$${balance.toLocaleString('en-AU')}**.`, ephemeral: true });
  },
};
