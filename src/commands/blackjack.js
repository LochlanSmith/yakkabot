const {
  SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags,
} = require('discord.js');
const db = require('../database.js');

const activeBlackjackGames = new Map();
const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const cardValue = (rank) => ['J', 'Q', 'K'].includes(rank) ? 10 : rank === 'A' ? 11 : Number(rank);
function createDeck(decks = 4) {
  const deck = [];
  for (let i = 0; i < decks; i++) for (const suit of suits) for (const rank of ranks) deck.push({ suit, rank, value: cardValue(rank) });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function handValue(cards) {
  let total = cards.reduce((sum, card) => sum + card.value, 0);
  let aces = cards.filter((card) => card.rank === 'A').length;
  while (total > 21 && aces-- > 0) total -= 10;
  return total;
}
function formatCards(cards, hidden = false) {
  if (hidden) return `\`${cards[0]?.rank || '?'}${cards[0]?.suit || ''}\` \`??\``;
  return cards.map((card) => `\`${card.rank}${card.suit}\``).join(' ');
}
function makeEmbed(game, activePlayerIndex = -1, activeHandIndex = -1, revealDealer = false) {
  const hidden = !revealDealer && ['playing', 'insurance'].includes(game.status);
  const dealerScore = handValue(game.dealer.cards);
  const embed = new EmbedBuilder().setColor(0x2b2d31)
    .setTitle(game.status === 'finished' ? '♠️ BLACKJACK · FINAL' : '♠️ BLACKJACK')
    .addFields({ name: `DEALER ${hidden ? '' : `(${dealerScore})`}`, value: formatCards(game.dealer.cards, hidden) || 'No cards' });
  for (let p = 0; p < game.players.length; p++) {
    const player = game.players[p];
    const lines = player.hands.map((hand, h) => {
      const status = hand.status === 'busted' ? ' · BUST' : hand.status === 'blackjack' ? ' · BLACKJACK' : hand.status === 'stood' ? ' · STAND' : hand.status === 'surrendered' ? ' · SURRENDER' : '';
      return `${p === activePlayerIndex && h === activeHandIndex ? '▶ ' : ''}${formatCards(hand.cards)} · **${handValue(hand.cards)}** · $${hand.bet.toLocaleString('en-AU')}${status}`;
    });
    embed.addFields({ name: player.username, value: lines.join('\n') || 'No active hand' });
  }
  return embed;
}
function actionRow(hand, playerId, guildId) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('bj_hit').setLabel('Hit').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('bj_stand').setLabel('Stand').setStyle(ButtonStyle.Danger),
  );
  const balance = db.getBalance(playerId, guildId);
  if (hand.cards.length === 2 && balance >= hand.bet) row.addComponents(new ButtonBuilder().setCustomId('bj_double').setLabel('Double').setStyle(ButtonStyle.Primary));
  if (hand.cards.length === 2 && hand.cards[0].rank === hand.cards[1].rank && balance >= hand.bet) row.addComponents(new ButtonBuilder().setCustomId('bj_split').setLabel('Split').setStyle(ButtonStyle.Secondary));
  if (hand.cards.length === 2) row.addComponents(new ButtonBuilder().setCustomId('bj_surrender').setLabel('Surrender').setStyle(ButtonStyle.Secondary));
  return row;
}

module.exports = {
  data: new SlashCommandBuilder().setName('blackjack').setDescription('Open a multiplayer Blackjack table (up to four players).')
    .addIntegerOption((option) => option.setName('bet').setDescription('Base wager for the hand').setRequired(true).setMinValue(1).setMaxValue(10000000)),

  async execute(interaction) {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const channelId = interaction.channelId;
    const bet = interaction.options.getInteger('bet');
    if (activeBlackjackGames.has(channelId)) return interaction.reply({ content: 'A Blackjack game is already running in this channel.', flags: MessageFlags.Ephemeral });
    if (!db.playerExists(userId, guildId)) return interaction.reply({ content: 'Use `/start` before playing Blackjack.', flags: MessageFlags.Ephemeral });
    const sessionStart = db.beginGamblingSession(userId, guildId, bet);
    if (!sessionStart.ok) {
      const message = sessionStart.reason === 'busy' ? 'You are already active in another game or session.' : sessionStart.reason === 'not_started' ? 'Use `/start` before playing Blackjack.' : `Insufficient funds. Balance: $${db.getBalance(userId, guildId).toLocaleString('en-AU')}.`;
      return interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
    }
    const game = {
      channelId, guildId, status: 'lobby', deck: createDeck(), dealer: { cards: [] }, message: null,
      players: [{ id: userId, username: interaction.user.username, insuranceBet: 0, committed: bet,
        hands: [{ cards: [], bet, status: 'playing', isSplitAce: false, isDoubled: false }] }],
      finalized: false,
    };
    activeBlackjackGames.set(channelId, game);

    try {
      const embed = new EmbedBuilder().setColor(0x2b2d31).setTitle('♠️ BLACKJACK TABLE')
        .setDescription(`**Host:** ${interaction.user.username}\n**Stake:** $${bet.toLocaleString('en-AU')}\n\nJoin the table or the host can deal early. The table auto-starts in 20 seconds.`)
        .addFields({ name: 'Players (1/4)', value: `<@${userId}>` });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('bj_join').setLabel('Join table').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('bj_start').setLabel('Deal cards').setStyle(ButtonStyle.Success),
      );
      game.message = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });
      const collector = game.message.createMessageComponentCollector({ time: 20000 });
      collector.on('collect', async (button) => {
        try {
          if (button.customId === 'bj_join') {
            if (game.players.some((player) => player.id === button.user.id)) return button.reply({ content: 'You are already at this table.', flags: MessageFlags.Ephemeral });
            if (game.players.length >= 4) return button.reply({ content: 'This table is full (maximum four players).', flags: MessageFlags.Ephemeral });
            if (!db.playerExists(button.user.id, guildId)) return button.reply({ content: 'Use `/start` before joining a Blackjack table.', flags: MessageFlags.Ephemeral });
            const joinResult = db.beginGamblingSession(button.user.id, guildId, bet);
            if (!joinResult.ok) {
              const message = joinResult.reason === 'busy' ? 'You are already active in another game.' : 'You do not have enough money to match the stake.';
              return button.reply({ content: message, flags: MessageFlags.Ephemeral });
            }
            game.players.push({ id: button.user.id, username: button.user.username, insuranceBet: 0, committed: bet,
              hands: [{ cards: [], bet, status: 'playing', isSplitAce: false, isDoubled: false }] });
            await button.deferUpdate();
            embed.setFields({ name: `Players (${game.players.length}/4)`, value: game.players.map((p) => `<@${p.id}>`).join('\n') });
            await game.message.edit({ embeds: [embed], components: [row] });
          } else if (button.customId === 'bj_start') {
            if (button.user.id !== userId) return button.reply({ content: 'Only the host can deal early.', flags: MessageFlags.Ephemeral });
            await button.deferUpdate();
            collector.stop('host_started');
          }
        } catch (error) { console.error('[Blackjack lobby]', error); }
      });
      collector.on('end', () => this.startGame(game).catch((error) => this.cleanup(game, `Game error: ${error.message}`)));
    } catch (error) {
      await this.cleanup(game, 'The table could not be created. Your stake has been refunded.');
      throw error;
    }
  },

  async startGame(game) {
    if (game.finalized) return;
    game.status = 'playing';
    game.dealer.cards.push(game.deck.pop(), game.deck.pop());
    for (const player of game.players) {
      player.hands[0].cards.push(game.deck.pop(), game.deck.pop());
      if (handValue(player.hands[0].cards) === 21) player.hands[0].status = 'blackjack';
    }

    if (game.dealer.cards[0].rank === 'A') {
      game.status = 'insurance';
      for (const player of game.players) {
        if (player.hands[0].status === 'blackjack') continue;
        const cost = Math.floor(player.hands[0].bet / 2);
        if (db.getBalance(player.id, game.guildId) < cost) continue;
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('bj_ins_yes').setLabel(`Insurance $${cost}`).setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId('bj_ins_no').setLabel('Decline').setStyle(ButtonStyle.Secondary),
        );
        await game.message.edit({ embeds: [makeEmbed(game, -1, -1)], content: `<@${player.id}>: the dealer shows an Ace. Buy insurance?`, components: [row] });
        try {
          const answer = await game.message.awaitMessageComponent({
            filter: (i) => i.user.id === player.id && ['bj_ins_yes', 'bj_ins_no'].includes(i.customId), time: 10000,
          });
          await answer.deferUpdate();
          if (answer.customId === 'bj_ins_yes' && db.subtractBalance(player.id, game.guildId, cost)) {
            player.insuranceBet = cost;
            player.committed += cost;
          }
        } catch { /* Insurance times out as a decline. */ }
      }
      game.status = 'playing';
    }

    const dealerBlackjack = handValue(game.dealer.cards) === 21;
    if (!dealerBlackjack) {
      for (let pIndex = 0; pIndex < game.players.length; pIndex++) {
        const player = game.players[pIndex];
        for (let hIndex = 0; hIndex < player.hands.length; hIndex++) {
          let hand = player.hands[hIndex];
          if (hand.status !== 'playing') continue;
          if (hand.isSplitAce) {
            hand.cards.push(game.deck.pop());
            hand.status = 'stood';
            continue;
          }
          let active = true;
          while (active) {
            await game.message.edit({ embeds: [makeEmbed(game, pIndex, hIndex)], content: `<@${player.id}> — choose your move.`, components: [actionRow(hand, player.id, game.guildId)] });
            try {
              const button = await game.message.awaitMessageComponent({
                filter: (i) => i.user.id === player.id && ['bj_hit', 'bj_stand', 'bj_double', 'bj_split', 'bj_surrender'].includes(i.customId),
                time: 30000,
              });
              await button.deferUpdate();
              if (button.customId === 'bj_hit') {
                hand.cards.push(game.deck.pop());
                const total = handValue(hand.cards);
                if (total >= 21) { hand.status = total > 21 ? 'busted' : 'stood'; active = false; }
              } else if (button.customId === 'bj_stand') {
                hand.status = 'stood'; active = false;
              } else if (button.customId === 'bj_double') {
                if (!db.subtractBalance(player.id, game.guildId, hand.bet)) continue;
                player.committed += hand.bet;
                hand.bet *= 2;
                hand.isDoubled = true;
                hand.cards.push(game.deck.pop());
                hand.status = handValue(hand.cards) > 21 ? 'busted' : 'stood';
                active = false;
              } else if (button.customId === 'bj_split') {
                if (hand.cards[0].rank !== hand.cards[1].rank || player.hands.length >= 4) continue;
                if (!db.subtractBalance(player.id, game.guildId, hand.bet)) continue;
                player.committed += hand.bet;
                const aces = hand.cards[0].rank === 'A';
                const newHand = { cards: [hand.cards.pop()], bet: hand.bet, status: 'playing', isSplitAce: aces, isDoubled: false };
                hand.isSplitAce = aces;
                player.hands.push(newHand);
                hand.cards.push(game.deck.pop());
                newHand.cards.push(game.deck.pop());
                if (aces) { hand.status = 'stood'; newHand.status = 'stood'; active = false; }
              } else if (button.customId === 'bj_surrender') {
                hand.status = 'surrendered';
                active = false;
              }
            } catch {
              hand.status = 'stood';
              active = false;
            }
            hand = player.hands[hIndex];
          }
        }
      }
    }

    await this.dealerAndSettle(game);
  },

  async dealerAndSettle(game) {
    game.status = 'dealer_turn';
    await game.message.edit({ embeds: [makeEmbed(game, -1, -1)], content: 'Dealer reveals their hand...', components: [] }).catch(() => null);
    await new Promise((resolve) => setTimeout(resolve, 700));
    const allDone = game.players.every((player) => player.hands.every((hand) => ['busted', 'surrendered'].includes(hand.status)));
    if (!allDone && handValue(game.dealer.cards) !== 21) {
      while (handValue(game.dealer.cards) < 17) {
        game.dealer.cards.push(game.deck.pop());
        await game.message.edit({ embeds: [makeEmbed(game, -1, -1, true)], components: [] }).catch(() => null);
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
    await this.finalize(game);
  },

  async finalize(game) {
    if (game.finalized) return;
    game.finalized = true;
    game.status = 'finished';
    const dealer = handValue(game.dealer.cards);
    const dealerBust = dealer > 21;
    const dealerBlackjack = dealer === 21 && game.dealer.cards.length === 2;
    const outcomes = [];
    for (const player of game.players) {
      let totalPaid = 0;
      if (player.insuranceBet > 0 && dealerBlackjack) totalPaid += player.insuranceBet * 3;
      for (let index = 0; index < player.hands.length; index++) {
        const hand = player.hands[index];
        const value = handValue(hand.cards);
        const playerBlackjack = hand.status === 'blackjack' && player.hands.length === 1;
        let payout = 0;
        let label = 'LOSS';
        if (hand.status === 'surrendered') { payout = Math.floor(hand.bet / 2); label = 'SURRENDER'; }
        else if (hand.status === 'busted') label = 'BUST';
        else if (playerBlackjack && dealerBlackjack) { payout = hand.bet; label = 'PUSH'; }
        else if (playerBlackjack) { payout = hand.bet + Math.floor(hand.bet * 1.5); label = 'BLACKJACK'; }
        else if (dealerBlackjack) label = 'DEALER BLACKJACK';
        else if (dealerBust || value > dealer) { payout = hand.bet * 2; label = 'WIN'; }
        else if (value === dealer) { payout = hand.bet; label = 'PUSH'; }
        totalPaid += payout;
        if (payout) db.addBalance(player.id, game.guildId, payout);
        outcomes.push(`**${player.username}**${player.hands.length > 1 ? ` (Hand ${index + 1})` : ''}: ${label} · ${value} · ${payout ? `+$${payout.toLocaleString('en-AU')} payout` : 'No payout'}`);
      }
      const net = totalPaid - player.committed;
      db.trackGamblingStats(player.id, game.guildId, net);
      db.setFishingStatus(player.id, game.guildId, 0);
    }
    const embed = makeEmbed(game, -1, -1, true).setColor(outcomes.some((line) => line.includes('WIN') || line.includes('BLACKJACK')) ? 0x57f287 : 0x2b2d31)
      .addFields({ name: 'Results', value: outcomes.join('\n').slice(0, 1024) || 'No results.' })
      .setFooter({ text: 'Use /balance to check your updated funds.' });
    await game.message.edit({ embeds: [embed], content: '', components: [] }).catch(() => null);
    activeBlackjackGames.delete(game.channelId);
  },

  async cleanup(game, message) {
    if (game.finalized) return;
    game.finalized = true;
    for (const player of game.players) {
      if (player.committed > 0) db.addBalance(player.id, game.guildId, player.committed);
      db.setFishingStatus(player.id, game.guildId, 0);
    }
    activeBlackjackGames.delete(game.channelId);
    if (game.message) await game.message.edit({ content: `⚠️ ${message}`, embeds: [], components: [] }).catch(() => null);
  },
};
