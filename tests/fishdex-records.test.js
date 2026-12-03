const test = require('node:test');
const assert = require('node:assert/strict');
const { saltwaterFish, byId: fishById } = require('../data/fish');
const { groups: catalogue } = require('../data/catalog');
const fishdex = require('../src/commands/fishdex');
const records = require('../src/commands/records');
const pb = require('../src/commands/pb');

 test('Fishdex ranks species for a selected bait using fishing-engine bite weighting', () => {
  const worm = catalogue.bait.find((item) => item.baitType === 'worm');
  const matches = fishdex.getFishForPresentation('bait', worm, 12);
  assert.ok(matches.length > 0);
  assert.ok(matches.every((entry) => entry.score > 0));
  for (let index = 1; index < matches.length; index += 1) {
    assert.ok(matches[index - 1].score >= matches[index].score);
  }
});

test('Fishdex makes squid jigs exclusive to squid and cephalopods', () => {
  const jig = catalogue.lure.find((item) => item.lureStyle === 'squid_jig');
  const matches = fishdex.getFishForPresentation('lure', jig, 20);
  assert.ok(matches.length > 0);
  assert.ok(matches.every(({ fish }) => (fish.tags || []).includes('squid') || fish.gameLengthBasis === 'ML'));
  assert.equal(matches.some(({ fish }) => fish.id === 'yellowfin_bream'), false);
});

test('Fishdex species profile includes a best-bait and recommended-lure section', () => {
  const fish = fishById.get('dusky_flathead');
  const embed = fishdex.buildSpeciesEmbed(fish);
  assert.match(embed.data.description, /Best natural baits/);
  assert.match(embed.data.description, /Recommended shop lures/);
});

test('records list includes every fish and sorts recorded catches longest-first by default', () => {
  const species = saltwaterFish.slice(0, 3);
  const rows = [
    { fish: species[0], record: { length_cm: 70, weight_kg: 4, caught_at: '2026-01-01 00:00:00' } },
    { fish: species[1], record: null },
    { fish: species[2], record: { length_cm: 90, weight_kg: 3, caught_at: '2026-01-02 00:00:00' } },
  ];
  const sorted = records.sortRecordRows(rows);
  assert.equal(sorted[0].fish.id, species[2].id);
  assert.equal(sorted[1].fish.id, species[0].id);
  assert.equal(sorted[2].fish.id, species[1].id);
});

test('records supports heaviest, newest and alphabetical sorting', () => {
  const species = saltwaterFish.slice(0, 3);
  const rows = [
    { fish: species[0], record: { length_cm: 90, weight_kg: 5, caught_at: '2026-01-01 00:00:00' } },
    { fish: species[1], record: { length_cm: 70, weight_kg: 8, caught_at: '2026-01-03 00:00:00' } },
    { fish: species[2], record: null },
  ];
  assert.equal(records.sortRecordRows(rows, 'heaviest')[0].fish.id, species[1].id);
  assert.equal(records.sortRecordRows(rows, 'recent')[0].fish.id, species[1].id);
  assert.deepEqual(records.sortRecordRows(rows, 'name').map((row) => row.fish.name), rows.map((row) => row.fish.name).sort((a, b) => a.localeCompare(b)));
});

test('records message creates a public paginated view and longest-first default', () => {
  const message = records.buildRecordsMessage({
    guildId: 'guild',
    services: { db: { getServerRecords: () => [] } },
  });
  assert.equal(message.embeds.length, 1);
  assert.equal(message.components.length, 2);
  assert.equal(message.components[1].components[2].data.disabled, false, 'next-page button should be active when the catalogue spans multiple pages');
  assert.match(message.embeds[0].data.footer.text, /Longest first/);
  assert.match(message.embeds[0].data.footer.text, /Page 1\//);
  assert.equal('ephemeral' in message, false);
});


test('/pb replies publicly when the player has no saved catch yet', async () => {
  let response;
  const interaction = {
    guildId: 'guild',
    user: { id: 'user' },
    options: { getString: () => null },
    reply: async (payload) => { response = payload; },
  };
  await pb.execute(interaction, {
    players: { get: () => ({}) },
    db: { getPersonalBest: () => null },
  });
  assert.equal(response.ephemeral, undefined);
  assert.match(response.content, /haven't landed/);
});
