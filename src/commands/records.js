const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} = require('discord.js');
const { saltwaterFish } = require('../../data/fish');
const { formatWeight } = require('../utils/formatWeight');
const { formatLength } = require('../utils/formatLength');

const PAGE_SIZE = 9;
const sortOptions = [
  { name: 'Longest first', value: 'longest', description: 'Rank server records by fish length' },
  { name: 'Heaviest first', value: 'heaviest', description: 'Rank server records by fish weight' },
  { name: 'Species A to Z', value: 'name', description: 'Alphabetical species list' },
  { name: 'Most recently caught', value: 'recent', description: 'Newest species records first' },
];

function dateTimestamp(sqliteDate) {
  if (!sqliteDate) return 0;
  const parsed = new Date(`${String(sqliteDate).replace(' ', 'T')}Z`).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildRecordRows(serverRecords) {
  const bySpecies = new Map((serverRecords || []).map((record) => [record.fish_id, record]));
  return saltwaterFish.map((fish) => ({ fish, record: bySpecies.get(fish.id) || null }));
}

function sortRecordRows(rows, sort = 'longest') {
  const validSort = sortOptions.some((option) => option.value === sort) ? sort : 'longest';
  return [...rows].sort((a, b) => {
    if (validSort === 'name') return a.fish.name.localeCompare(b.fish.name);
    if (!a.record && b.record) return 1;
    if (a.record && !b.record) return -1;
    if (!a.record && !b.record) return a.fish.name.localeCompare(b.fish.name);

    if (validSort === 'heaviest') {
      return Number(b.record.weight_kg) - Number(a.record.weight_kg)
        || Number(b.record.length_cm) - Number(a.record.length_cm)
        || a.fish.name.localeCompare(b.fish.name);
    }
    if (validSort === 'recent') {
      return dateTimestamp(b.record.caught_at) - dateTimestamp(a.record.caught_at)
        || Number(b.record.length_cm) - Number(a.record.length_cm)
        || a.fish.name.localeCompare(b.fish.name);
    }
    return Number(b.record.length_cm) - Number(a.record.length_cm)
      || Number(b.record.weight_kg) - Number(a.record.weight_kg)
      || a.fish.name.localeCompare(b.fish.name);
  });
}

function makeComponentId(action, guildId, ...parts) {
  const id = ['records', action, guildId, ...parts].join(':');
  if (id.length > 100) throw new Error('Records component ID exceeds Discord’s 100-character limit.');
  return id;
}

function buildRecordsMessage({ guildId, services, page = 1, sort = 'longest' }) {
  const rawRecords = services.db.getServerRecords(guildId, Math.max(500, saltwaterFish.length + 10));
  const recordRows = sortRecordRows(buildRecordRows(rawRecords), sort);
  const selectedSort = sortOptions.some((option) => option.value === sort) ? sort : 'longest';
  const pageCount = Math.max(1, Math.ceil(recordRows.length / PAGE_SIZE));
  const safePage = Math.max(1, Math.min(Number(page) || 1, pageCount));
  const visible = recordRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const lines = visible.map(({ fish, record }, index) => {
    const rank = (safePage - 1) * PAGE_SIZE + index + 1;
    if (!record) return `**${rank}. ${fish.emoji || '🐟'} ${fish.name}**\n_No server record yet_`;
    const quality = [record.catch_quality === 'unique' ? ' 💠 UNIQUE' : '', record.is_oversized ? ' 📏 OVERSIZED' : '', record.is_trophy ? ' 🏆' : ''].join('');
    const date = dateTimestamp(record.caught_at);
    const caught = date ? ` · <t:${Math.floor(date / 1000)}:d>` : '';
    return `**${rank}. ${fish.emoji || '🐟'} ${fish.name}${quality}**\n**${formatLength(record.length_cm, fish)}** · **${formatWeight(record.weight_kg)}** · <@${record.user_id}>${caught}`;
  });

  const recordCount = recordRows.filter((entry) => entry.record).length;
  const sortLabel = sortOptions.find((option) => option.value === selectedSort)?.name || 'Longest first';
  const embed = new EmbedBuilder()
    .setColor(0xe1b12c)
    .setTitle('🏆 Server Fish Records')
    .setDescription(lines.join('\n\n') || 'No fish records have been set yet.')
    .setFooter({ text: `${recordRows.length} species · ${recordCount} records set · Page ${safePage}/${pageCount} · Sort: ${sortLabel}` });

  const sortRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(makeComponentId('sort', guildId, selectedSort))
      .setPlaceholder('Sort records')
      .addOptions(sortOptions.map((option) => ({
        label: option.name,
        value: option.value,
        description: option.description,
        default: option.value === selectedSort,
      })))
  );

  const pageRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      // The direction suffix keeps IDs unique even when a button is disabled
      // and its target page is the same as the current page (first/last page).
      .setCustomId(makeComponentId('page', guildId, selectedSort, Math.max(1, safePage - 1), 'previous'))
      .setLabel('Previous')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage <= 1),
    new ButtonBuilder()
      .setCustomId(makeComponentId('page', guildId, selectedSort, safePage, 'current'))
      .setLabel(`Page ${safePage}/${pageCount}`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(makeComponentId('page', guildId, selectedSort, Math.min(pageCount, safePage + 1), 'next'))
      .setLabel('Next')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage >= pageCount),
  );

  return { embeds: [embed], components: [sortRow, pageRow] };
}

module.exports = {
  PAGE_SIZE,
  sortOptions,
  buildRecordRows,
  sortRecordRows,
  buildRecordsMessage,

  data: new SlashCommandBuilder()
    .setName('records')
    .setDescription('Browse this server’s fish records with pagination and sorting.')
    .addStringOption((option) => option
      .setName('sort')
      .setDescription('How to sort the server records')
      .addChoices(...sortOptions)
      .setRequired(false)),

  async execute(interaction, services) {
    // Acknowledge before reading records and building the paginated embed.
    // This prevents Discord's 3-second initial-response timeout on busy hosts.
    await interaction.deferReply();
    const guildId = interaction.guildId || 'dm';
    const sort = interaction.options.getString('sort') || 'longest';
    return interaction.editReply(buildRecordsMessage({ guildId, services, page: 1, sort }));
  },

  async handleComponent(interaction, services) {
    const [prefix, action, componentGuildId, selectedSort, selectedPage] = interaction.customId.split(':');
    if (prefix !== 'records') return;
    const guildId = interaction.guildId || 'dm';
    if (componentGuildId !== guildId) {
      return interaction.reply({ content: 'These records controls belong to a different server.', ephemeral: true });
    }

    let sort = selectedSort;
    let page = 1;
    if (action === 'sort') {
      sort = interaction.values?.[0] || selectedSort || 'longest';
    } else if (action === 'page') {
      page = Number(selectedPage) || 1;
    } else {
      return interaction.reply({ content: 'That records control is no longer valid. Run `/records` again.', ephemeral: true });
    }
    if (!sortOptions.some((option) => option.value === sort)) sort = 'longest';

    // Defer the component interaction before querying and rebuilding the page.
    // editReply updates the original records message after the acknowledgement.
    await interaction.deferUpdate();
    return interaction.editReply(buildRecordsMessage({ guildId, services, page, sort }));
  },
};
