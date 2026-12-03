const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

class FakeBuilder {
  constructor() { this.components = []; this.options = []; this.fields = []; }
  setName(value) { this.name = value; return this; }
  setDescription(value) { this.description = value; return this; }
  setRequired(value) { this.required = value; return this; }
  setAutocomplete(value) { this.autocomplete = value; return this; }
  addChoices(...values) { this.choices = values; return this; }
  setCustomId(value) { this.customId = value; return this; }
  setPlaceholder(value) { this.placeholder = value; return this; }
  addOptions(values) { this.options = values; return this; }
  setLabel(value) { this.label = value; return this; }
  setStyle(value) { this.style = value; return this; }
  setDisabled(value) { this.disabled = value; return this; }
  setColor(value) { this.color = value; return this; }
  setTitle(value) { this.title = value; return this; }
  setFooter(value) { this.footer = value; return this; }
  setFields(...values) { this.fields.push(...values); return this; }
  addFields(...values) { this.fields.push(...values); return this; }
  setDescription(value) { this.description = value; return this; }
  addComponents(...values) { this.components.push(...values); return this; }
}
class FakeSlashCommandBuilder extends FakeBuilder {
  addStringOption(callback) { callback(new FakeBuilder()); return this; }
}
const fakeDiscord = {
  SlashCommandBuilder: FakeSlashCommandBuilder,
  EmbedBuilder: FakeBuilder,
  ActionRowBuilder: FakeBuilder,
  ButtonBuilder: FakeBuilder,
  StringSelectMenuBuilder: FakeBuilder,
  ButtonStyle: { Secondary: 2, Success: 3 },
};

const originalLoad = Module._load;
Module._load = function loadWithDiscordStub(request, parent, isMain) {
  if (request === 'discord.js') return fakeDiscord;
  return originalLoad.call(this, request, parent, isMain);
};
let shop;
try {
  shop = require('../src/commands/shop');
} finally {
  Module._load = originalLoad;
}

const sampleItems = Array.from({ length: 12 }, (_, index) => ({
  id: `lure_${index + 1}`,
  name: `Lure ${index + 1}`,
  category: index < 3 ? 'lure' : 'custom',
  price: (12 - index) * 10,
  levelReq: 1,
  packSize: 1,
  weightG: index < 3 ? (3 - index) * 5 : null,
  sizeMm: 50,
  lureStyle: 'metal_slice',
}));
function makeServices() {
  return {
    players: { get: () => ({ fishing_xp: 10000, balance: 2500 }) },
    shop: {
      list: (_guildId, category) => category === 'all' || category === 'lure' ? sampleItems : [],
      buy: (_guildId, _userId, itemId, quantity) => ({
        ok: true,
        item: { id: itemId, name: 'Lure 1', packSize: 1 },
        itemQuantity: quantity,
        totalCost: 120,
      }),
    },
  };
}

test('shop weight sorting ranks recorded weights and leaves unknown weights last', () => {
  const sorted = shop.sortItems(sampleItems, 'weight_asc');
  assert.deepEqual(sorted.slice(0, 3).map((item) => item.weightG), [5, 10, 15]);
  assert.ok(sorted.slice(3).every((item) => item.weightG == null));
  const descending = shop.sortItems(sampleItems, 'weight_desc');
  assert.deepEqual(descending.slice(0, 3).map((item) => item.weightG), [15, 10, 5]);
  assert.ok(descending.slice(3).every((item) => item.weightG == null));
  assert.equal(shop.getWeightGrams({ weightG: null }), null);
});

test('shop price sorting works in both directions', () => {
  const ascending = shop.sortItems(sampleItems, 'price_asc');
  const descending = shop.sortItems(sampleItems, 'price_desc');
  assert.ok(ascending[0].price < ascending.at(-1).price);
  assert.ok(descending[0].price > descending.at(-1).price);
});

test('shop page has labelled category/sort menus, pagination and five item buy buttons', () => {
  const payload = shop.buildShopMessage({
    guildId: 'guild', userId: 'user', username: 'Tester', services: makeServices(), page: 1,
  });
  assert.equal(payload.components.length, 4);
  assert.equal(payload.components[0].components[0].options[0].label, 'Everything');
  assert.equal(payload.components[1].components[0].options.some((option) => option.value === 'weight_desc'), true);
  assert.equal(payload.components[3].components.length, 5);
  assert.equal(payload.components[2].components[0].disabled, true);
  assert.equal(payload.components[2].components[2].disabled, false);
  const customIds = payload.components.flatMap((row) => row.components.map((component) => component.customId));
  assert.equal(new Set(customIds).size, customIds.length, 'all shop component custom IDs must be unique');
});

test('shop category select uses the actual selected value', async () => {
  let requestedCategory;
  const services = makeServices();
  services.shop.list = (_guildId, category) => { requestedCategory = category; return sampleItems; };
  const interaction = {
    customId: 'shop:category:user:all:featured',
    values: ['lure'],
    user: { id: 'user', username: 'Tester' },
    guildId: 'guild',
    update: async (payload) => { interaction.payload = payload; },
    reply: async (payload) => { interaction.payload = payload; },
  };
  await shop.handleComponent(interaction, services);
  assert.equal(requestedCategory, 'lure');
  assert.match(interaction.payload.embeds[0].title, /Lures/);
});

test('shop sort select uses the actual selected sort value', async () => {
  const interaction = {
    customId: 'shop:sort:user:all:featured',
    values: ['price_asc'],
    user: { id: 'user', username: 'Tester' },
    guildId: 'guild',
    update: async (payload) => { interaction.payload = payload; },
  };
  await shop.handleComponent(interaction, makeServices());
  assert.match(interaction.payload.embeds[0].footer.text, /Price: low to high/);
});

test('shop buy button purchases one pack through the existing shop service', async () => {
  let bought;
  const services = makeServices();
  services.shop.buy = (_guildId, userId, itemId, packs) => {
    bought = { userId, itemId, packs };
    return { ok: true, item: { name: 'Lure 1', packSize: 1 }, itemQuantity: 1, totalCost: 120 };
  };
  const interaction = {
    customId: 'shop:buy:user:lure_1:all:1:featured',
    user: { id: 'user', username: 'Tester' },
    guildId: 'guild',
    update: async (payload) => { interaction.payload = payload; },
  };
  await shop.handleComponent(interaction, services);
  assert.deepEqual(bought, { userId: 'user', itemId: 'lure_1', packs: 1 });
  assert.match(interaction.payload.embeds[0].description, /Bought/);
});

test('source-checked rod and reel product weights are attached to catalogue entries', () => {
  const catalogue = require('../data/catalog');
  const measuredRods = catalogue.groups.rod.filter((item) => item.weightVerified);
  const measuredReels = catalogue.groups.reel.filter((item) => item.weightVerified);
  assert.equal(measuredRods.length, 12);
  assert.equal(measuredReels.length, 14);
  assert.equal(catalogue.byId.get('yamaga_ballistick_90ml_m').weightG, 132);
  assert.equal(catalogue.byId.get('daiwa_25_saltiga_18000h').weightG, 920);
  assert.ok(measuredRods.every((item) => item.weightG > 0 && item.weightSourceUrl));
  assert.ok(measuredReels.every((item) => item.weightG > 0 && item.weightSourceUrl));
});
