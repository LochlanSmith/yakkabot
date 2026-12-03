const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('Show the fishing bot command guide.'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(0x2878a8)
      .setTitle('🎣 Australian Saltwater Fishing · Commands')
      .setDescription([
        '**Fishing**',
        '`/start` — create your profile and receive starter gear.',
        '`/fish` — make one cast with your current setup.',
        '`/charter` — book a 10-cast targeted expedition using supplied rental tackle (Estuary, Coastal, Reef, Kingfish, Tuna, Shark or Billfish). Your own gear and consumables are not used.',
        '`/fishdex` — browse species, best baits, lure styles, recommended lures and live-bait preferences.',
        '`/tackledex` — browse baits, lures, rigs and live-bait fish/squid, then see likely targets or predators. Use `type:rig` to filter rigs.',
        '`/gear` — inspect your rod, reel, line, leader, rig, bucket and active presentation.',
        '`/inventory` — view tackle, retained catches and stored live bait.',
        '`/shop` and `/buy` — browse and purchase tackle.',
        '`/equip` — equip rods, reels, line, leaders, rigs and buckets, or select bait, lure or live bait. Choose the automatic live-bait category to use stored fish oldest-first on each cast; it stays equipped as the bucket is consumed. A Sabiki rig targets small baitfish; after a catch, choose whether to keep it or transfer it to your bucket.',
        '`/sell` — sell retained fish for money.',
        '`/pb` — publicly show your overall or species personal best.',
        '`/records` — browse every species’ server record with pagination and length, weight, date or name sorting.',
        '`/stats` and `/leaderboard` — track progression, biggest catches and server species records.',
        '',
        '**Economy and games**',
        '`/balance` — view your balance.',
        '`/pay` — transfer money to another player.',
        '`/moneyhistory` — view balance transactions.',
        '`/blackjack` — multiplayer Blackjack.',
        '',
        '**Moderation and server tools**',
        '`/warn`, `/warnings`, `/clearwarnings` — warning management.',
        '`/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` — member moderation.',
        '`/purge`, `/slowmode`, `/lock`, `/unlock` — channel tools.',
        '`/setnick`, `/setmodlog`, `/modlogs`, `/announce` — admin tools.',
        '`/buttonbuilder` — create interactive role/message/link panels.',
        '`/createroleassigner` — create role assignment panels.',
        '`/addshopitem`, `/removeshopitem`, `/give-money`, `/set-money`, `/economy-audit` — economy admin tools.',
      ].join('\n'))
      .addFields({
        name: 'Getting started',
        value: 'Use `/start`, then `/fish`. Fit a live-bait bucket to store eligible fish. Sabiki collects small baitfish without consuming the reusable rig. After any eligible catch, choose **Keep catch** or **Transfer to live bait**; larger fish use more storage and need larger tanks. Use `/equip slot:livebait` with the automatic oldest-first option to cycle through your bucket without re-equipping each cast, or select an individual fish. Sell retained catches with `/sell`, then upgrade tackle in `/shop`.',
      })
      .setFooter({ text: 'This release covers Australian saltwater fishing. Freshwater can be added as a separate module later.' });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
