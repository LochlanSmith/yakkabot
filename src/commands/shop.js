const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} = require('discord.js');
const { getLevelFromXp } = require('../utils/leveling');

const categories = [
  { name: 'Everything', value: 'all' },
  { name: 'Rods', value: 'rod' },
  { name: 'Reels', value: 'reel' },
  { name: 'Fishing line', value: 'line' },
  { name: 'Leaders', value: 'leader' },
  { name: 'Rigs', value: 'rig' },
  { name: 'Live-bait buckets', value: 'bucket' },
  { name: 'Premium live baitfish', value: 'livebait' },
  { name: 'Bait', value: 'bait' },
  { name: 'Lures', value: 'lure' },
  { name: 'Server items', value: 'custom' },
];

const sortOptions = [
  { label: 'Featured order', value: 'featured', description: 'Use the catalogue order' },
  { label: 'Price: low to high', value: 'price_asc', description: 'Cheapest items first' },
  { label: 'Price: high to low', value: 'price_desc', description: 'Most expensive items first' },
  { label: 'Weight rating: low to high', value: 'weight_asc', description: 'Sort by the relevant fishing rating' },
  { label: 'Weight rating: high to low', value: 'weight_desc', description: 'Highest fishing ratings first' },
  { label: 'Level requirement: low to high', value: 'level_asc', description: 'Lowest unlock level first' },
  { label: 'Level requirement: high to low', value: 'level_desc', description: 'Highest unlock level first' },
  { label: 'Name: A to Z', value: 'name_asc', description: 'Alphabetical order' },
];

const PAGE_SIZE = 5;
const money = (value) => `$${Number(value || 0).toLocaleString('en-AU')}`;

// Returns the item's relevant fishing rating, not its physical product mass.
// Ratings are only compared within the same category because grams of lure
// weight, kilograms of drag and kilograms of line strength are not equivalent.
function getWeightInfo(item) {
  if (!item || typeof item !== 'object') return null;

  const positive = (value) =>
    Number.isFinite(Number(value)) && Number(value) > 0
      ? Number(value)
      : null;

  const first = (...values) =>
    values.map(positive).find((value) => value !== null) ?? null;

  // Explicit fishing-rating fields for custom/admin-created catalogue items.
  if (item.fishingWeightG !== undefined) {
    const value = positive(item.fishingWeightG);
    if (value !== null) {
      return {
        value,
        unit: 'g',
        label: 'fishing weight',
        estimated: false,
      };
    }
  }

  if (item.fishingWeightKg !== undefined) {
    const value = positive(item.fishingWeightKg);
    if (value !== null) {
      return {
        value,
        unit: 'kg',
        label: 'fishing weight',
        estimated: false,
      };
    }
  }

  switch (item.category) {
    case 'rod': {
      if (item.system === 'handline') {
        const value = first(item.maxLineKg);

        return value === null
          ? null
          : {
              value,
              unit: 'kg',
              label: 'max line rating',
              estimated: false,
            };
      }

      const value =
        item.system === 'overhead'
          ? first(item.maxTrollWeightG, item.maxLureWeightG)
          : first(item.maxLureWeightG, item.maxTrollWeightG);

      return value === null
        ? null
        : {
            value,
            unit: 'g',
            label:
              item.system === 'overhead'
                ? 'max trolling weight'
                : 'max casting weight',
            estimated: false,
          };
    }

    case 'reel': {
      const value = first(item.maxDragKg);

      return value === null
        ? null
        : {
            value,
            unit: 'kg',
            label: 'max drag',
            estimated: false,
          };
    }

    case 'line':
    case 'leader': {
      const value = first(item.breakingStrainKg);

      return value === null
        ? null
        : {
            value,
            unit: 'kg',
            label: 'breaking strain',
            estimated: false,
          };
    }

    case 'lure': {
      const value = first(item.weightG, item.lureWeightG);

      return value === null
        ? null
        : {
            value,
            unit: 'g',
            label: 'lure weight',
            estimated: item.weightEstimated === true,
          };
    }

    case 'rig': {
      const value = first(
        item.maxSinkerWeightG,
        item.maxWeightG,
        item.weightG
      );

      return value === null
        ? null
        : {
            value,
            unit: 'g',
            label: 'sinker/rig weight',
            estimated: false,
          };
    }

    default:
      return null;
  }
}

// Compatibility helper for existing tests or imports.
function getWeightGrams(item) {
  return getWeightInfo(item)?.value ?? null;
}

function formatItemWeight(info) {
  if (!info) return '';

  const value = `${Number(info.value).toLocaleString('en-AU', {
    maximumFractionDigits: 2,
  })} ${info.unit}`;

  return ` · ${info.estimated ? 'approx. ' : ''}${info.label}: ${value}`;
}

const weightCategoryOrder = [
  'rod',
  'reel',
  'line',
  'leader',
  'lure',
  'rig',
  'bucket',
  'bait',
  'livebait',
  'custom',
];

function sortItems(items, sort) {
  const indexed = items.map((item, index) => ({ item, index }));

  if (sort === 'price_asc') {
    indexed.sort(
      (a, b) => a.item.price - b.item.price || a.index - b.index
    );
  }

  if (sort === 'price_desc') {
    indexed.sort(
      (a, b) => b.item.price - a.item.price || a.index - b.index
    );
  }

  if (sort === 'name_asc') {
    indexed.sort(
      (a, b) =>
        a.item.name.localeCompare(b.item.name) || a.index - b.index
    );
  }

  if (sort === 'level_asc' || sort === 'level_desc') {
    indexed.sort((a, b) => {
      const al = Number(a.item.levelReq) || 1;
      const bl = Number(b.item.levelReq) || 1;

      return (
        (sort === 'level_asc' ? al - bl : bl - al) ||
        a.index - b.index
      );
    });
  }

  if (sort === 'weight_asc' || sort === 'weight_desc') {
    indexed.sort((a, b) => {
      const ac = weightCategoryOrder.indexOf(a.item.category);
      const bc = weightCategoryOrder.indexOf(b.item.category);

      const categoryOrderA =
        ac === -1 ? weightCategoryOrder.length : ac;
      const categoryOrderB =
        bc === -1 ? weightCategoryOrder.length : bc;

      // Keep different tackle categories separate.
      if (categoryOrderA !== categoryOrderB) {
        return categoryOrderA - categoryOrderB;
      }

      const aw = getWeightInfo(a.item)?.value ?? null;
      const bw = getWeightInfo(b.item)?.value ?? null;

      // Items without a relevant fishing rating go last.
      if (aw === null && bw !== null) return 1;
      if (aw !== null && bw === null) return -1;

      if (aw === null && bw === null) {
        return a.index - b.index;
      }

      return (
        (sort === 'weight_asc' ? aw - bw : bw - aw) ||
        a.index - b.index
      );
    });
  }

  return indexed.map((entry) => entry.item);
}

function itemSpecs(item) {
  switch (item.category) {
    case 'rod': {
      if (item.system === 'handline') {
        return `Handline · ${item.minLineKg}–${item.maxLineKg} kg line · no reel`;
      }

      const line =
        item.lineRatingText ||
        `${item.minLineKg}–${item.maxLineKg} kg`;

      const lure =
        item.system === 'overhead'
          ? `trolling lures to ${item.maxTrollWeightG || 0} g`
          : item.lureRatingText || `up to ${item.maxLureWeightG} g`;

      const system =
        item.system === 'overhead'
          ? 'overhead game rod'
          : 'spinning rod';

      const reelRequirement =
        item.system === 'overhead' && item.minReelDragKg
          ? ` · reel drag ${item.minReelDragKg} kg minimum`
          : '';

      return `${item.lengthCm} cm · ${system} · ${line} · ${lure}${reelRequirement}`;
    }

    case 'reel': {
      const system =
        item.system === 'overhead'
          ? 'overhead game reel'
          : `${item.size}-size spinning reel`;

      const speed = item.twoSpeed
        ? ' · two-speed lever drag'
        : '';

      const capacity =
        item.monoCapacityKg && item.monoCapacityM
          ? ` · ${item.monoCapacityKg} kg mono / ${item.monoCapacityM} m`
          : item.monoLineDiameterMm && item.monoCapacityM
            ? ` · ${item.monoLineDiameterMm.toFixed(2)} mm mono / ${item.monoCapacityM} m`
            : '';

      return `${system} · ${item.maxDragKg} kg max drag${speed}${capacity}`;
    }

    case 'line':
      return `${Number(item.breakingStrainKg).toFixed(1)} kg ${item.lineType} · ${item.spoolLengthM} m`;

    case 'leader':
      return `${Number(item.breakingStrainKg).toFixed(1)} kg ${item.leaderType} leader · bite penalty ${(item.bitePenalty * 100).toFixed(0)}%`;

    case 'bucket':
      return `${item.capacityUnits || item.capacity} storage units · baitfish up to ${item.maxBaitLengthCm || 'unlimited'} cm${item.aerated ? ' · aerated' : ''}`;

    case 'livebait':
      return `${item.fishName} · ${item.lengthCm} cm · approx. ${Number(item.weightKg).toFixed(2)} kg · occupies ${item.storageUnits} bucket units`;

    case 'rig':
      return String(item.rigType || item.name).replace(/_/g, ' ');

    case 'bait':
      return `${item.baitType} · pack of ${item.packSize}`;

    case 'lure':
      return `${String(item.lureStyle || 'lure').replace(/_/g, ' ')}${item.sizeMm ? ` · ${item.sizeMm} mm` : ''}${item.weightG ? ` · ${item.weightEstimated ? 'approx. ' : ''}${item.weightG} g` : ''}${item.minLineClassKg ? ` · ${item.minLineClassKg} kg min line` : ''}`;

    default:
      return item.description || 'Server-created shop item';
  }
}

function makeComponentId(action, userId, ...parts) {
  const customId = ['shop', action, userId, ...parts].join(':');

  if (customId.length > 100) {
    throw new Error(
      `Shop component ID exceeds Discord's 100-character limit: ${customId}`
    );
  }

  return customId;
}

function buildShopMessage({
  guildId,
  userId,
  username,
  services,
  category = 'all',
  page = 1,
  sort = 'featured',
  notice = '',
}) {
  const player = services.players.get(guildId, userId);

  if (!player) {
    return {
      content: 'Use `/start` before shopping.',
      embeds: [],
      components: [],
      ephemeral: true,
    };
  }

  const allItems = sortItems(
    services.shop.list(guildId, category),
    sort
  );

  const pageCount = Math.max(
    1,
    Math.ceil(allItems.length / PAGE_SIZE)
  );

  const safePage = Math.max(
    1,
    Math.min(Number(page) || 1, pageCount)
  );

  const visibleItems = allItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const level = getLevelFromXp(player.fishing_xp);

  const lines = visibleItems
    .map((item, index) => {
      const number = (safePage - 1) * PAGE_SIZE + index + 1;

      const locked =
        !item.custom && level < (item.levelReq || 1);

      const stockOut = Boolean(
        item.custom && item.stock !== null && item.stock <= 0
      );

      const levelText =
        item.levelReq > 1
          ? ` · Fishing Lv ${item.levelReq}${locked ? ' 🔒' : ''}`
          : '';

      const stockText =
        item.custom && item.stock !== null
          ? ` · Stock: ${item.stock}`
          : '';

      const packText =
        item.packSize > 1
          ? ` · Pack of ${item.packSize}`
          : '';

      const weightText = formatItemWeight(getWeightInfo(item));

      const detail =
        item.category === 'custom'
          ? item.description
          : itemSpecs(item);

      const stateText = locked
        ? ' · **Locked**'
        : stockOut
          ? ' · **Out of stock**'
          : '';

      return `**${number}. ${item.name} — ${money(item.price)}**${levelText}${packText}${stockText}${stateText}\n_${String(detail || '').slice(0, 145)}_${weightText}\n\u200b`;
    })
    .join('\n') || 'There are no items in this category yet.';

  const sortLabel =
    sortOptions.find((entry) => entry.value === sort)?.label ||
    'Featured order';

  const categoryLabel =
    categories.find((entry) => entry.value === category)?.name ||
    'Everything';

  const description = [
    notice ? `**${notice}**\n` : '',
    lines,
  ].join('');

  const embed = new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(
      `🛒 ${username ? `${username}'s ` : ''}Fishing Shop · ${categoryLabel}`
    )
    .setDescription(description.slice(0, 4000))
    .setFooter({
      text: `Page ${safePage}/${pageCount} · Sort: ${sortLabel} · Balance: ${money(player.balance)} · Buy buttons purchase one pack`,
    });

  const categoryRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(
        makeComponentId('category', userId, category, sort)
      )
      .setPlaceholder('Browse a category')
      .addOptions(
        categories.map((entry) => ({
          label: entry.name,
          value: entry.value,
          default: entry.value === category,
        }))
      )
  );

  const sortRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(makeComponentId('sort', userId, category, sort))
      .setPlaceholder('Sort items')
      .addOptions(
        sortOptions.map((entry) => ({
          ...entry,
          default: entry.value === sort,
        }))
      )
  );

  const pageRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(
        makeComponentId(
          'page',
          userId,
          category,
          Math.max(1, safePage - 1),
          sort,
          'previous'
        )
      )
      .setLabel('Previous')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage <= 1),

    new ButtonBuilder()
      .setCustomId(
        makeComponentId(
          'page',
          userId,
          category,
          safePage,
          sort,
          'current'
        )
      )
      .setLabel(`Page ${safePage}/${pageCount}`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true),

    new ButtonBuilder()
      .setCustomId(
        makeComponentId(
          'page',
          userId,
          category,
          Math.min(pageCount, safePage + 1),
          sort,
          'next'
        )
      )
      .setLabel('Next')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage >= pageCount)
  );

  const components = [
    categoryRow,
    sortRow,
    pageRow,
  ];

  if (visibleItems.length) {
    const buyRow = new ActionRowBuilder();

    visibleItems.forEach((item, index) => {
      const locked =
        !item.custom && level < (item.levelReq || 1);

      const stockOut = Boolean(
        item.custom && item.stock !== null && item.stock <= 0
      );

      buyRow.addComponents(
        new ButtonBuilder()
          .setCustomId(
            makeComponentId(
              'buy',
              userId,
              item.id,
              category,
              safePage,
              sort
            )
          )
          .setLabel(`Buy #${index + 1}`)
          .setStyle(ButtonStyle.Success)
          .setDisabled(Boolean(locked || stockOut))
      );
    });

    components.push(buyRow);
  }

  if (sort.startsWith('weight_')) {
    embed.addFields({
      name: 'Fishing weight ratings',
      value:
        'Sorted by the relevant fishing rating within each tackle category: rods by casting/trolling weight, reels by max drag, line and leaders by breaking strain, and lures/rigs by their stated weight. Categories are kept separate because their units and ratings are not directly comparable. Items without a relevant rating appear last in their category.',
    });
  }

  return {
    embeds: [embed],
    components,
    ephemeral: true,
  };
}

module.exports = {
  categories,
  sortOptions,
  getWeightGrams,
  getWeightInfo,
  formatItemWeight,
  sortItems,
  buildShopMessage,

  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription(
      'Browse fishing tackle and server shop items with interactive buying buttons.'
    )
    .addStringOption((option) =>
      option
        .setName('category')
        .setDescription('Start in a category')
        .setRequired(false)
        .addChoices(
          ...categories.filter(
            (entry) => entry.value !== 'livebait'
          )
        )
    ),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const category =
      interaction.options.getString('category') || 'all';

    const player = services.players.get(
      guildId,
      interaction.user.id
    );

    if (!player) {
      return interaction.reply({
        content: 'Use `/start` before shopping.',
        ephemeral: true,
      });
    }

    return interaction.reply(
      buildShopMessage({
        guildId,
        userId: interaction.user.id,
        username: interaction.user.username,
        services,
        category,
        page: 1,
        sort: 'featured',
      })
    );
  },

  async handleComponent(interaction, services) {
    const [
      prefix,
      action,
      ownerId,
      ...parts
    ] = interaction.customId.split(':');

    if (prefix !== 'shop') return;

    if (interaction.user.id !== ownerId) {
      return interaction.reply({
        content:
          'This shop menu belongs to another player. Run `/shop` to open your own.',
        ephemeral: true,
      });
    }

    const guildId = interaction.guildId || 'dm';

    let category = 'all';
    let page = 1;
    let sort = 'featured';
    let notice = '';

    if (action === 'category') {
      [category, sort] = parts;

      category = interaction.values?.[0] || category;

      if (!categories.some((entry) => entry.value === category)) {
        category = 'all';
      }

      if (!sortOptions.some((entry) => entry.value === sort)) {
        sort = 'featured';
      }

      page = 1;
    } else if (action === 'sort') {
      [category, sort] = parts;

      sort = interaction.values?.[0] || sort;

      if (!categories.some((entry) => entry.value === category)) {
        category = 'all';
      }

      if (!sortOptions.some((entry) => entry.value === sort)) {
        sort = 'featured';
      }

      page = 1;
    } else if (action === 'page') {
      [category, page, sort] = parts;
      page = Number(page) || 1;
    } else if (action === 'buy') {
      const [
        itemId,
        selectedCategory,
        selectedPage,
        selectedSort,
      ] = parts;

      category = selectedCategory || 'all';
      page = Number(selectedPage) || 1;
      sort = selectedSort || 'featured';

      const result = services.shop.buy(
        guildId,
        interaction.user.id,
        itemId,
        1
      );

      if (!result.ok) {
        notice = `❌ ${result.reason}`;
      } else {
        const player = services.players.get(
          guildId,
          interaction.user.id
        );

        if (result.liveBait) {
          const bait = result.liveBait;

          notice =
            `✅ Purchased ${bait.lengthCm} cm ${bait.fishName} for ${money(result.totalCost)}. Added directly to your live-bait bucket (${bait.usedUnits}/${bait.capacityUnits} storage units; ${bait.fishCount} specimens stored). Remaining balance: ${money(player.balance)}.`;
        } else {
          const quantity =
            result.itemQuantity ??
            result.quantity ??
            result.packCount ??
            1;

          const amountText =
            result.item.packSize > 1
              ? `${quantity} ${result.item.unitName || 'units'}`
              : `${quantity} × ${result.item.name}`;

          notice =
            `✅ Bought ${amountText} for ${money(result.totalCost)}. Remaining balance: ${money(player.balance)}.`;
        }
      }
    } else {
      return interaction.reply({
        content:
          'That shop control is no longer valid. Run `/shop` again.',
        ephemeral: true,
      });
    }

    return interaction.update(
      buildShopMessage({
        guildId,
        userId: interaction.user.id,
        username: interaction.user.username,
        services,
        category,
        page,
        sort,
        notice,
      })
    );
  },
};