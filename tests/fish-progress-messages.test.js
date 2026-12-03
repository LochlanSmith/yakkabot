const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'commands', 'fish.js'),
  'utf8',
);

test('fish command shows a public casting progress message with outfit and presentation', () => {
  assert.match(source, /'🎣 Casting out\.\.\.'/);
  assert.match(source, /\*\*Outfit:\*\*/);
  assert.match(source, /\*\*Presentation:\*\*/);
});

test('a missed hook displays nibbling then bite-missed progress before the final result', () => {
  const nibble = source.indexOf("'👀 Something is nibbling...'");
  const missed = source.indexOf("'💨 BITE MISSED!'");
  const finalSwitch = source.indexOf('let embed;');
  assert.notEqual(nibble, -1);
  assert.notEqual(missed, -1);
  assert.ok(nibble < missed && missed < finalSwitch);
});

test('hooked fish display nibbling then FISH ON before the final catch, escape or break', () => {
  const nibble = source.indexOf("'👀 Something is nibbling...'");
  const fishOn = source.indexOf("'🎣 FISH ON!'");
  const finalSwitch = source.indexOf('let embed;');
  assert.notEqual(fishOn, -1);
  assert.ok(nibble < fishOn && fishOn < finalSwitch);
  assert.match(source, /\['line_snapped', 'fish_escaped', 'released', 'catch'\]/);
});

test('all progress edits are awaited and the final edit is the last message edit', () => {
  assert.match(source, /await interaction\.editReply\(\{\s*embeds: \[progressEmbed/);
  assert.match(source, /await wait\(650\)/);
  assert.match(source, /await wait\(850\)/);
  const finalEdit = source.lastIndexOf('return interaction.editReply({ embeds: [embed], components, files: speciesImage ? [speciesImage] : [] });');
  assert.notEqual(finalEdit, -1);
  assert.equal(source.indexOf('interaction.editReply(', finalEdit + 'return '.length + 'interaction.editReply('.length), -1);
});

test('live-bait recovery and catch transfer controls remain in the fish command', () => {
  assert.match(source, /resolveLiveBaitPresentation/);
  assert.match(source, /LIVE_BAIT_AUTO_ID/);
  assert.match(source, /fishcatch:transfer:/);
});
