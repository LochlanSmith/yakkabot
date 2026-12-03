const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('economy-audit').setDescription('Admin: inspect the server economy and house ledger.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  async execute(interaction, services) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: 'You need Manage Server permission.', ephemeral: true });
    }
    const data = services.db.getEconomySummary(interaction.guildId);
    const money = (value) => `$${Number(value || 0).toLocaleString('en-AU')}`;
    const houseState = data.treasury < 0 ? `Debt / liability: ${money(Math.abs(data.treasury))}` : `Reserve: ${money(data.treasury)}`;
    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('📊 Server economy audit')
      .setDescription(`**House ledger:** ${houseState}\n**Player balances:** ${money(data.playerBalances)}\n**Combined balances (players + house):** ${money(data.combinedBalances)}`)
      .addFields(
        { name: 'Accounts', value: String(data.accounts), inline: true },
        { name: 'Fish-sale income', value: money(data.fishSales), inline: true },
        { name: 'Shop spending', value: money(data.shopSpending), inline: true },
        { name: 'Gambling stakes received', value: money(data.gamblingStaked), inline: true },
        { name: 'Gambling payouts', value: money(data.gamblingPaid), inline: true },
        { name: 'Admin credits', value: money(data.adminCredits), inline: true },
      )
      .setFooter({ text: 'Admin adjustments and negative house balance are recorded in the ledger.' });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
