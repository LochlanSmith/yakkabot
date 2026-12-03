const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  EmbedBuilder,
} = require('discord.js');

// ==========================================
// State & User Tracking
// ==========================================

// Global active game tracking to prevent concurrent channel instances
const activeCasinoPokerGames = new Set();

// Simulated user status locks
const userLocks = new Set();

function isUserBusy(userId) {
  return userLocks.has(userId);
}

function setUserBusy(userId, busy) {
  if (busy) userLocks.add(userId);
  else userLocks.delete(userId);
}

// Simulated economy functions (Replace with database bindings e.g. db.getBalance / db.updateBalance)
async function getUserBalance(userId, guildId) {
  return 10000; // Mock balance
}

async function updateUserBalance(userId, guildId, amount) {
  // DB update logic here
}

// ==========================================
// Deck & Poker Logic
// ==========================================

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

class Deck {
  constructor() {
    this.cards = [];
    this.reset();
  }

  reset() {
    this.cards = [];
    for (const suit of SUITS) {
      for (let i = 0; i < RANKS.length; i++) {
        this.cards.push({
          suit,
          rank: RANKS[i],
          value: i + 2,
        });
      }
    }
    this.shuffle();
  }

  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }

  draw() {
    const card = this.cards.pop();
    if (!card) throw new Error('Deck is empty!');
    return card;
  }
}

function cardToString(card) {
  return `\`${card.rank}${card.suit}\``;
}

// ==========================================
// Hand Evaluator (Best 5 out of 7)
// ==========================================

function getCombinations(array, size) {
  const result = [];
  function helper(start, combo) {
    if (combo.length === size) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i < array.length; i++) {
      combo.push(array[i]);
      helper(i + 1, combo);
      combo.pop();
    }
  }
  helper(0, []);
  return result;
}

function evaluate5Cards(cards) {
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const values = sorted.map((c) => c.value);
  const suits = sorted.map((c) => c.suit);

  const isFlush = suits.every((s) => s === suits[0]);

  // Check straight
  let isStraight = false;
  let straightHigh = 0;

  if (
    values[0] - values[1] === 1 &&
    values[1] - values[2] === 1 &&
    values[2] - values[3] === 1 &&
    values[3] - values[4] === 1
  ) {
    isStraight = true;
    straightHigh = values[0];
  } else if (
    values[0] === 14 &&
    values[1] === 5 &&
    values[2] === 4 &&
    values[3] === 3 &&
    values[4] === 2
  ) {
    // Ace-low straight (A-2-3-4-5)
    isStraight = true;
    straightHigh = 5;
  }

  // Value frequency counting
  const counts = {};
  values.forEach((v) => (counts[v] = (counts[v] || 0) + 1));

  const countPairs = Object.entries(counts)
    .map(([val, cnt]) => ({ value: Number(val), count: cnt }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  // 1. Royal Flush / Straight Flush
  if (isFlush && isStraight) {
    if (straightHigh === 14) {
      return { score: 9000000, rankName: 'Royal Flush', tiebreakers: [14] };
    }
    return { score: 8000000 + straightHigh, rankName: 'Straight Flush', tiebreakers: [straightHigh] };
  }

  // 2. Four of a Kind
  if (countPairs[0].count === 4) {
    const kicker = countPairs[1].value;
    return {
      score: 7000000 + countPairs[0].value * 100 + kicker,
      rankName: 'Four of a Kind',
      tiebreakers: [countPairs[0].value, kicker],
    };
  }

  // 3. Full House
  if (countPairs[0].count === 3 && countPairs[1].count === 2) {
    return {
      score: 6000000 + countPairs[0].value * 100 + countPairs[1].value,
      rankName: 'Full House',
      tiebreakers: [countPairs[0].value, countPairs[1].value],
    };
  }

  // 4. Flush
  if (isFlush) {
    const flushScore = values.reduce((acc, v, i) => acc + v * Math.pow(15, 4 - i), 0);
    return { score: 5000000 + flushScore, rankName: 'Flush', tiebreakers: values };
  }

  // 5. Straight
  if (isStraight) {
    return { score: 4000000 + straightHigh, rankName: 'Straight', tiebreakers: [straightHigh] };
  }

  // 6. Three of a Kind
  if (countPairs[0].count === 3) {
    const kickers = [countPairs[1].value, countPairs[2].value];
    return {
      score: 3000000 + countPairs[0].value * 225 + kickers[0] * 15 + kickers[1],
      rankName: 'Three of a Kind',
      tiebreakers: [countPairs[0].value, ...kickers],
    };
  }

  // 7. Two Pair
  if (countPairs[0].count === 2 && countPairs[1].count === 2) {
    const kicker = countPairs[2].value;
    return {
      score: 2000000 + countPairs[0].value * 225 + countPairs[1].value * 15 + kicker,
      rankName: 'Two Pair',
      tiebreakers: [countPairs[0].value, countPairs[1].value, kicker],
    };
  }

  // 8. One Pair
  if (countPairs[0].count === 2) {
    const kickers = [countPairs[1].value, countPairs[2].value, countPairs[3].value];
    const kickerScore = kickers.reduce((acc, v, i) => acc + v * Math.pow(15, 2 - i), 0);
    return {
      score: 1000000 + countPairs[0].value * 3375 + kickerScore,
      rankName: 'One Pair',
      tiebreakers: [countPairs[0].value, ...kickers],
    };
  }

  // 9. High Card
  const highCardScore = values.reduce((acc, v, i) => acc + v * Math.pow(15, 4 - i), 0);
  return { score: highCardScore, rankName: 'High Card', tiebreakers: values };
}

function evaluate7Cards(cards) {
  const combinations = getCombinations(cards, 5);
  let bestHand = null;

  for (const combo of combinations) {
    const evalResult = evaluate5Cards(combo);
    if (!bestHand || evalResult.score > bestHand.score) {
      bestHand = evalResult;
    }
  }

  return bestHand;
}

// Dealer Qualification: Pair of 4s or better
function doesDealerQualify(dealerEval) {
  if (dealerEval.score >= 2000000) return true; // Two pair or higher always qualifies
  if (dealerEval.rankName === 'One Pair') {
    return dealerEval.tiebreakers[0] >= 4; // Pair of 4s or better
  }
  return false;
}

// Ante Payout Schedule
function getAntePayoutMultiplier(rankName) {
  switch (rankName) {
    case 'Royal Flush': return 100;
    case 'Straight Flush': return 20;
    case 'Four of a Kind': return 10;
    case 'Full House': return 3;
    case 'Flush': return 2;
    default: return 1; // Straight or lower pays 1:1
  }
}

// ==========================================
// Main Casino Hold'em Game Logic
// ==========================================

async function startCasinoHoldemGame(channel, playerUser, anteBet, guildId) {
  const channelId = channel.id;

  if (activeCasinoPokerGames.has(channelId)) {
    await channel.send('A poker game is already active in this channel! Please wait for it to finish.').catch(() => {});
    return;
  }

  if (isUserBusy(playerUser.id)) {
    await channel.send(`${playerUser}, you are already in another game or activity!`).catch(() => {});
    return;
  }

  // Lock state
  activeCasinoPokerGames.add(channelId);
  setUserBusy(playerUser.id, true);

  try {
    const userBalance = await getUserBalance(playerUser.id, guildId);
    if (userBalance < anteBet * 3) {
      await channel.send(
        `${playerUser}, you need at least **$${(anteBet * 3).toLocaleString()}** (1 Ante + 2 Call) to start a game.`
      ).catch(() => {});
      activeCasinoPokerGames.delete(channelId);
      setUserBusy(playerUser.id, false);
      return;
    }

    // Deduct initial Ante bet
    await updateUserBalance(playerUser.id, guildId, -anteBet);

    const deck = new Deck();

    const player = {
      user: playerUser,
      holeCards: [deck.draw(), deck.draw()],
      ante: anteBet,
      call: 0,
      folded: false,
      actionTaken: false,
    };

    const dealerHoleCards = [deck.draw(), deck.draw()];
    const flopCards = [deck.draw(), deck.draw(), deck.draw()];

    // Embed Construction
    const buildGameEmbed = (statusMessage, showDealer = false) => {
      const callCost = player.ante * 2;
      return new EmbedBuilder()
        .setTitle('🎰 Casino Hold\'em')
        .setColor(0x2b2d31)
        .setDescription(statusMessage)
        .addFields(
          {
            name: 'Dealer Hand',
            value: showDealer
              ? dealerHoleCards.map(cardToString).join(' ')
              : '🂠 🂠 *(Hidden)*',
            inline: true,
          },
          {
            name: `${player.user.username}'s Hand`,
            value: player.holeCards.map(cardToString).join(' '),
            inline: true,
          },
          {
            name: 'Flop',
            value: flopCards.map(cardToString).join(' '),
            inline: false,
          },
          {
            name: 'Pot Information',
            value: `**Ante:** $${player.ante.toLocaleString()}\n**Call Required:** $${callCost.toLocaleString()}`,
            inline: false,
          }
        )
        .setTimestamp();
    };

    const callButton = new ButtonBuilder()
      .setCustomId('poker_call')
      .setLabel(`Call ($${(player.ante * 2).toLocaleString()})`)
      .setStyle(ButtonStyle.Success);

    const foldButton = new ButtonBuilder()
      .setCustomId('poker_fold')
      .setLabel('Fold')
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder().addComponents(callButton, foldButton);

    const gameMessage = await channel.send({
      content: `${player.user}`,
      embeds: [buildGameEmbed('Will you **Call** (2x Ante) or **Fold**?')],
      components: [row],
    });

    const collector = gameMessage.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 30000,
    });

    collector.on('collect', async (interaction) => {
      if (interaction.user.id !== player.user.id) {
        await interaction.reply({
          content: 'This is not your Casino Hold\'em game!',
          flags: 64, // Ephemeral
        }).catch(() => {});
        return;
      }

      if (interaction.customId === 'poker_call') {
        const currentBal = await getUserBalance(player.user.id, guildId);
        const callCost = player.ante * 2;

        if (currentBal < callCost) {
          await interaction.reply({
            content: `You don't have enough balance to Call ($${callCost.toLocaleString()})!`,
            flags: 64, // Ephemeral
          }).catch(() => {});
          return;
        }

        await interaction.deferUpdate().catch(() => {});
        await updateUserBalance(player.user.id, guildId, -callCost);
        player.call = callCost;
        player.actionTaken = true;
        collector.stop('called');
      } else if (interaction.customId === 'poker_fold') {
        await interaction.deferUpdate().catch(() => {});
        player.folded = true;
        player.actionTaken = true;
        collector.stop('folded');
      }
    });

    collector.on('end', async (_, reason) => {
      if (!player.actionTaken || reason === 'time') {
        player.folded = true;
        await gameMessage.edit({
          embeds: [buildGameEmbed('⏳ **Time expired!** You automatically folded.')],
          components: [],
        }).catch(() => {});
        return;
      }

      if (player.folded) {
        await gameMessage.edit({
          embeds: [
            buildGameEmbed(
              `❌ **You folded.** You lost your **$${player.ante.toLocaleString()}** Ante bet.`,
              true
            ),
          ],
          components: [],
        }).catch(() => {});
        return;
      }

      // Deal Turn and River
      const turnCard = deck.draw();
      const riverCard = deck.draw();
      const communityCards = [...flopCards, turnCard, riverCard];

      // Evaluate hands
      const player7 = [...player.holeCards, ...communityCards];
      const dealer7 = [...dealerHoleCards, ...communityCards];

      const playerEval = evaluate7Cards(player7);
      const dealerEval = evaluate7Cards(dealer7);
      const dealerQualifies = doesDealerQualify(dealerEval);

      let netPayout = 0;
      let outcomeSummary = '';

      if (!dealerQualifies) {
        const anteMultiplier = getAntePayoutMultiplier(playerEval.rankName);
        const anteWinnings = player.ante * (1 + anteMultiplier);
        netPayout = anteWinnings + player.call;

        outcomeSummary =
          `⚠️ **Dealer does not qualify** (Requires Pair of 4s or better).\n` +
          `• **Ante Win:** $${(player.ante * anteMultiplier).toLocaleString()} (${anteMultiplier}:1)\n` +
          `• **Call Bet:** Returned ($${player.call.toLocaleString()})\n` +
          `💰 **Total Returned:** $${netPayout.toLocaleString()}`;
      } else if (playerEval.score > dealerEval.score) {
        const anteMultiplier = getAntePayoutMultiplier(playerEval.rankName);
        const anteWinnings = player.ante * (1 + anteMultiplier);
        const callWinnings = player.call * 2;
        netPayout = anteWinnings + callWinnings;

        const profit = netPayout - (player.ante + player.call);

        outcomeSummary =
          `🎉 **YOU WIN!**\n` +
          `• **Ante Payout:** $${(player.ante * anteMultiplier).toLocaleString()} (${anteMultiplier}:1)\n` +
          `• **Call Payout:** $${player.call.toLocaleString()} (1:1)\n` +
          `💰 **Total Net Profit:** $${profit.toLocaleString()}`;
      } else if (playerEval.score < dealerEval.score) {
        outcomeSummary = `💥 **Dealer wins.** You lost your **$${(player.ante + player.call).toLocaleString()}** total bet.`;
      } else {
        netPayout = player.ante + player.call;
        outcomeSummary = `🤝 **Push (Tie)!** Your bets ($${netPayout.toLocaleString()}) have been returned.`;
      }

      if (netPayout > 0) {
        await updateUserBalance(player.user.id, guildId, netPayout);
      }

      const finalEmbed = new EmbedBuilder()
        .setTitle('🎰 Casino Hold\'em — Final Showdown')
        .setColor(
          playerEval.score > dealerEval.score || !dealerQualifies
            ? 0x57f287
            : playerEval.score === dealerEval.score
            ? 0xfee75c
            : 0xed4245
        )
        .setDescription(outcomeSummary)
        .addFields(
          {
            name: `Dealer Hand (${dealerEval.rankName})`,
            value: `${dealerHoleCards.map(cardToString).join(' ')}`,
            inline: true,
          },
          {
            name: `${player.user.username}'s Hand (${playerEval.rankName})`,
            value: `${player.holeCards.map(cardToString).join(' ')}`,
            inline: true,
          },
          {
            name: 'Community Board',
            value: communityCards.map(cardToString).join(' '),
            inline: false,
          }
        )
        .setTimestamp();

      await gameMessage.edit({
        embeds: [finalEmbed],
        components: [],
      }).catch(() => {});
    });
  } catch (error) {
    console.error('Error in startCasinoHoldemGame:', error);
    await channel.send('An unexpected error occurred while running the game. Please try again.').catch(() => {});
  } finally {
    // Guaranteed channel and user lock cleanup
    activeCasinoPokerGames.delete(channelId);
    setUserBusy(playerUser.id, false);
  }
}

// ==========================================
// Slash Command Export
// ==========================================

module.exports = {
  data: new SlashCommandBuilder()
    .setName('casinopoker')
    .setDescription('Play a round of Casino Hold\'em against the dealer!')
    .addIntegerOption((option) =>
      option
        .setName('ante')
        .setDescription('Amount to bet for your initial Ante (min 10)')
        .setRequired(true)
        .setMinValue(10)
    ),

  async execute(interaction) {
    const ante = interaction.options.getInteger('ante');

    await interaction.deferReply();

    const userBalance = await getUserBalance(interaction.user.id, interaction.guildId);
    if (userBalance < ante * 3) {
      return interaction.editReply({
        content: `❌ You need at least **$${(ante * 3).toLocaleString()}** in your balance (1 Ante + 2 Call) to play this hand.`,
      });
    }

    // Clean up initial reply deferral before starting board instance
    await interaction.deleteReply().catch(() => {});
    await startCasinoHoldemGame(interaction.channel, interaction.user, ante, interaction.guildId);
  },

  // Export internal helpers
  Deck,
  evaluate7Cards,
  startCasinoHoldemGame,
  activeCasinoPokerGames,
};