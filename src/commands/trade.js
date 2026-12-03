const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { MAX_ASSETS_PER_SIDE } = require('../services/tradeService');

const moneySafeText = (value) => String(value || '').slice(0, 1000);

function buildOfferEmbed({ tradeId, sender, recipient, offerDescription, requestDescription, offerCount, requestCount }) {
  const requestText = requestDescription || 'No item requested · gift';
  return new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(`🔄 Trade offer #${tradeId}`)
    .setDescription(`${sender} has offered ${recipient} a trade containing **${offerCount} offered asset${offerCount === 1 ? '' : 's'}**${requestCount ? ` for **${requestCount} requested asset${requestCount === 1 ? '' : 's'}**` : ''}. Only the intended recipient can accept or decline.`)
    .addFields(
      { name: 'Offered by sender', value: moneySafeText(offerDescription), inline: false },
      { name: 'Requested from recipient', value: moneySafeText(requestText), inline: false },
    )
    .setFooter({ text: 'Up to 8 assets can be included on each side. Live-bait specimens and eligible retained baitfish go directly into the receiving player’s tank; recipient level, tank size and capacity are checked before the trade completes.' });
}

function buildLiveBaitReceiptText(receipts) {
  if (!Array.isArray(receipts) || !receipts.length) return '';
  return receipts.map((receipt) => {
    const fishLines = receipt.fish.map((fish) => `${fish.emoji} ${fish.name} · ${fish.lengthCm.toFixed(1)} cm · ${fish.weightKg.toFixed(2)} kg`);
    return `\n\n**Live-bait tank updated for <@${receipt.userId}>**\n${fishLines.join('\n')}\nTank now contains **${receipt.storedCount} fish** (${receipt.usedUnits} storage units used).`;
  }).join('');
}

const data = new SlashCommandBuilder()
  .setName('trade')
  .setDescription('Offer multiple tackle items, retained fish or live bait to another player.')
  .addUserOption((option) => option
    .setName('target')
    .setDescription('The player receiving your trade offer')
    .setRequired(true));

// Keep the original `offer` and `request` option names so the first asset
// remains familiar; add up to seven more selections on each side.
data.addStringOption((option) => option
  .setName('offer')
  .setDescription('First item, retained fish or live-bait specimen to offer')
  .setRequired(true)
  .setAutocomplete(true));
for (let index = 2; index <= MAX_ASSETS_PER_SIDE; index += 1) {
  data.addStringOption((option) => option
    .setName(`offer_${index}`)
    .setDescription(`Optional additional offered asset ${index}`)
    .setAutocomplete(true));
}
data.addIntegerOption((option) => option
  .setName('offer_quantity')
  .setDescription('Quantity of the first offered ordinary tackle item')
  .setMinValue(1)
  .setMaxValue(100));

data.addStringOption((option) => option
  .setName('request')
  .setDescription('Optional item, retained fish or live bait requested in exchange')
  .setAutocomplete(true));
for (let index = 2; index <= MAX_ASSETS_PER_SIDE; index += 1) {
  data.addStringOption((option) => option
    .setName(`request_${index}`)
    .setDescription(`Optional additional requested asset ${index}`)
    .setAutocomplete(true));
}
data.addIntegerOption((option) => option
  .setName('request_quantity')
  .setDescription('Quantity of the first requested ordinary tackle item')
  .setMinValue(1)
  .setMaxValue(100));

module.exports = {
  data,

  async autocomplete(interaction, services) {
    const focused = interaction.options.getFocused(true);
    const guildId = interaction.guildId || 'dm';
    let ownerId = interaction.user.id;
    if (focused.name === 'request' || focused.name.startsWith('request_')) {
      const target = interaction.options.getUser('target');
      if (!target || target.bot) return interaction.respond([]);
      ownerId = target.id;
    }
    const choices = services.trade.getAutocompleteChoices(guildId, ownerId, focused.value);
    return interaction.respond(choices);
  },

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const target = interaction.options.getUser('target');
    if (target.bot) return interaction.reply({ content: 'You cannot trade with a bot.', ephemeral: true });
    if (target.id === interaction.user.id) return interaction.reply({ content: 'You cannot trade with yourself.', ephemeral: true });

    const offerReferences = [
      interaction.options.getString('offer'),
      ...Array.from({ length: MAX_ASSETS_PER_SIDE - 1 }, (_, index) => interaction.options.getString(`offer_${index + 2}`)),
    ].filter(Boolean);
    const requestReferences = [
      interaction.options.getString('request'),
      ...Array.from({ length: MAX_ASSETS_PER_SIDE - 1 }, (_, index) => interaction.options.getString(`request_${index + 2}`)),
    ].filter(Boolean);

    const result = services.trade.createOffer(
      guildId,
      interaction.user.id,
      target.id,
      offerReferences,
      interaction.options.getInteger('offer_quantity') ?? 1,
      requestReferences,
      interaction.options.getInteger('request_quantity') ?? 1,
    );
    if (!result.ok) return interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });

    const embed = buildOfferEmbed({
      tradeId: result.tradeId,
      sender: interaction.user,
      recipient: target,
      offerDescription: result.offerDescription,
      requestDescription: result.requestDescription,
      offerCount: result.offerCount,
      requestCount: result.requestCount,
    });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`trade:accept:${result.tradeId}`)
        .setLabel('Accept trade')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`trade:decline:${result.tradeId}`)
        .setLabel('Decline')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`trade:cancel:${result.tradeId}`)
        .setLabel('Cancel offer')
        .setStyle(ButtonStyle.Danger),
    );
    return interaction.reply({ embeds: [embed], components: [row] });
  },

  async handleComponent(interaction, services) {
    const match = /^trade:(accept|decline|cancel):(\d+)$/.exec(interaction.customId || '');
    if (!match) return interaction.reply({ content: 'This trade action is no longer valid.', ephemeral: true });
    const [, action, tradeId] = match;
    const guildId = interaction.guildId || 'dm';

    if (action === 'accept') {
      const result = services.trade.accept(guildId, tradeId, interaction.user.id);
      if (!result.ok) return interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });
      const description = result.requestDescription
        ? `${interaction.user} accepted the trade. Both sides have exchanged their items.\n\n**Given by sender:** ${result.offerDescription}\n**Given by recipient:** ${result.requestDescription}`
        : `${interaction.user} accepted the gift.\n\n**Transferred:** ${result.offerDescription}`;
      const embed = new EmbedBuilder()
        .setColor(0x299d85)
        .setTitle(`✅ Trade #${tradeId} completed`)
        .setDescription(`${description}${buildLiveBaitReceiptText(result.liveBaitReceipts || [])}`)
        .setFooter({ text: 'All assets were transferred atomically. Live-bait specimens listed above are now stored in their new owner’s tank.' });
      return interaction.update({ embeds: [embed], components: [] });
    }

    const result = action === 'decline'
      ? services.trade.decline(guildId, tradeId, interaction.user.id)
      : services.trade.cancel(guildId, tradeId, interaction.user.id);
    if (!result.ok) return interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });
    const embed = interaction.message.embeds[0]
      ? EmbedBuilder.from(interaction.message.embeds[0])
      : new EmbedBuilder().setTitle(`Trade #${tradeId}`);
    embed
      .setColor(0x64748b)
      .setTitle(action === 'decline' ? `Trade #${tradeId} declined` : `Trade #${tradeId} cancelled`)
      .setDescription(action === 'decline'
        ? `${interaction.user} declined this trade. No items were moved.`
        : `${interaction.user} cancelled this offer. No items were moved.`);
    return interaction.update({ embeds: [embed], components: [] });
  },
};
