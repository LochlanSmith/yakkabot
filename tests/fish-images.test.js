const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { EmbedBuilder } = require('discord.js');
const { saltwaterFish, byId } = require('../data/fish');
const { getFishImagePath, attachFishImage, keepAttachedFishImage } = require('../src/utils/fishImage');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('every catchable species has a bundled PNG photo', () => {
  const missing = saltwaterFish.filter((species) => !getFishImagePath(species)).map((species) => species.id);
  assert.deepEqual(missing, []);
  for (const species of saltwaterFish) {
    const header = fs.readFileSync(getFishImagePath(species)).subarray(0, 8);
    assert.ok(header.equals(PNG_SIGNATURE), `${species.id}.png is not a PNG`);
  }
});

test('a landed fish embed shows its species photo as an attachment', () => {
  const embed = new EmbedBuilder().setTitle('Tailor caught!');
  const attachment = attachFishImage(embed, byId.get('tailor'));
  assert.equal(attachment.name, 'tailor.png');
  assert.equal(embed.data.image.url, 'attachment://tailor.png');
});

test('species without a bundled photo leave the embed unchanged', () => {
  const embed = new EmbedBuilder().setTitle('Mystery fish caught!');
  assert.equal(attachFishImage(embed, { id: 'not_a_real_species' }), null);
  assert.equal(embed.data.image, undefined);
});

test('catch choice edits point the image back at the retained attachment', () => {
  const embed = new EmbedBuilder().setImage('https://cdn.discordapp.com/attachments/1/2/tailor.png?ex=abc');
  const message = { attachments: { first: () => ({ name: 'tailor.png' }) } };
  keepAttachedFishImage(embed, message);
  assert.equal(embed.data.image.url, 'attachment://tailor.png');
});
