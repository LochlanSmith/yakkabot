const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const db = require('../database.js'); 

// Global trackers
const activeChannels = new Map(); 
const channelQueues = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('crash')
        .setDescription('Bet and jump off before the rocket explodes!')
        .addIntegerOption(option => 
            option.setName('amount')
                .setDescription('The amount to bet')
                .setRequired(true)
                .setMinValue(1))
        .addNumberOption(option => 
            option.setName('auto_cashout')
                .setDescription('Automatically cash out at this multiplier (e.g. 2.5)')
                .setMinValue(1.01)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const channelId = interaction.channelId;
        
        let bet;
        let autoCashout = null;

        if (interaction.isChatInputCommand()) {
            bet = interaction.options.getInteger('amount');
            autoCashout = interaction.options.getNumber('auto_cashout');
        } else {
            const parts = interaction.customId.split('_');
            const ownerId = parts[2];
            
            if (interaction.user.id !== ownerId) {
                return interaction.reply({ content: "❌ You cannot rebet for someone else!", flags: MessageFlags.Ephemeral });
            }

            bet = parseInt(parts[3], 10);
            autoCashout = parts[4] !== 'null' && parts[4] !== 'undefined' ? parseFloat(parts[4]) : null;
        }

        const balance = db.getBalance(userId, guildId);
        if (balance < bet) {
            return interaction.reply({ content: `❌ Insufficient funds! Current balance: \`$${balance.toLocaleString()}\``, flags: MessageFlags.Ephemeral });
        }

        if (db.isUserBusy(userId, guildId)) {
            return interaction.reply({ content: "⚠️ You are already active in another game or session!", flags: MessageFlags.Ephemeral });
        }

        // --- QUEUE HANDLING ---
        if (activeChannels.has(channelId)) {
            if (!channelQueues.has(channelId)) channelQueues.set(channelId, []);
            const queue = channelQueues.get(channelId);

            try {
                db.setFishingStatus(userId, guildId, 1);
            } catch (err) {
                console.error('[Crash DB Error] Queue status lock failed:', err);
            }

            const waitEmbed = new EmbedBuilder()
                .setTitle("⏳ IN QUEUE")
                .setDescription(`The launchpad is currently busy. You are **#${queue.length + 1}** in line.\n\n**Locked Bet:** \`$${bet.toLocaleString()}\`${autoCashout ? `\n**Auto-Cashout:** \`${autoCashout}x\`` : ''}`)
                .setColor('#FEE75C');

            await interaction.reply({ embeds: [waitEmbed] });
            queue.push({ interaction, userId, username: interaction.user.username, bet, guildId, autoCashout });
            return;
        }

        const initialEmbed = new EmbedBuilder()
            .setTitle("🚀 PREPARING LAUNCH")
            .setDescription(`Initializing flight systems for **${interaction.user.username}**...`)
            .setColor('#5865F2');
        
        await interaction.reply({ embeds: [initialEmbed] });
        await this.startRocketGame(interaction, userId, guildId, bet, false, autoCashout);
    },

    async startRocketGame(interaction, userId, guildId, bet, wasQueued, autoCashout) {
        const channelId = interaction.channelId;
        activeChannels.set(channelId, { userId, username: interaction.user.username });
        
        try {
            db.setFishingStatus(userId, guildId, 1);
            db.subtractBalance(userId, guildId, bet);
        } catch (err) {
            console.error('[Crash DB Error] Game initialization failed:', err);
        }

        let multiplier = 1.00;
        let isEnded = false;
        let playerCashedOut = false;
        let finalPlayerMultiplier = 0;
        let isProcessingPayout = false;

        const getVisualizer = (m, status) => {
            const lineLength = 12;
            const filledSegments = Math.min(Math.floor((m - 1) * 2), lineLength);
            let line = "🟢" + "─".repeat(filledSegments);
            if (status === 'fly') line += "🚀";
            else if (status === 'win') line += "💰";
            else line += "💥";
            return `\`${line}\``;
        };

        const getEmbed = (m, status = 'fly', countdown = null) => {
            const currentPotential = Math.floor(bet * m);
            let title = countdown ? `🚀 LAUNCHING IN ${countdown}s` : "🚀 Rocket Flying...";
            let color = countdown ? '#FFFF00' : '#5865F2';

            if (status === 'crash') {
                title = "💥 KABOOM!";
                color = '#ED4245';
            } else if (playerCashedOut) {
                title = "💰 WATCHING FROM SAFETY...";
                color = '#E67E22'; 
            }

            let description;
            if (countdown) {
                description = `${getVisualizer(1.00, 'fly')}\n\n**Ready for takeoff!**\n**Bet:** \`$${bet.toLocaleString()}\`${autoCashout ? `\n**Auto-Cashout:** \`${autoCashout}x\`` : ''}`;
            } else if (playerCashedOut) {
                description = `${getVisualizer(m, status)}\n\n**Current Height:** \`${m.toFixed(2)}x\`\n**You bailed at:** \`${finalPlayerMultiplier.toFixed(2)}x\`\n**Potential if stayed:** \`$${currentPotential.toLocaleString()}\``;
            } else {
                description = `${getVisualizer(m, status)}\n\n**Multiplier:** \`${m.toFixed(2)}x\`\n**Potential Win:** \`$${currentPotential.toLocaleString()}\`${autoCashout ? `\n**Auto-Target:** \`${autoCashout}x\`` : ''}`;
            }

            return new EmbedBuilder()
                .setTitle(title)
                .setDescription(description)
                .setColor(color)
                .setFooter({ text: `Bet: $${bet.toLocaleString()} | Player:${interaction.user.username}` });
        };

        if (wasQueued) {
            for (let i = 3; i > 0; i--) {
                await interaction.editReply({ embeds: [getEmbed(1.00, 'fly', i)] }).catch(() => {});
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        // --- HOUSE EDGE & CRASH POINT FORMULA ---
        const houseEdge = 0.05; 
        let crashPoint = (1 - houseEdge) / (1 - Math.random());
        
        if (crashPoint < 1.00) crashPoint = 1.00;
        if (crashPoint > 500) crashPoint = 500; // Hard cap

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('cashout').setLabel('🚀 CASH OUT').setStyle(ButtonStyle.Success)
        );

        const responseMessage = await interaction.editReply({ embeds: [getEmbed(multiplier)], components: [row] });

        // --- ATOMIC CASHOUT HELPER ---
        const performCashout = async (targetMultiplier, isAuto = false) => {
            if (playerCashedOut || isEnded || isProcessingPayout) return false;
            isProcessingPayout = true;

            playerCashedOut = true;
            finalPlayerMultiplier = targetMultiplier;

            const payoutAmount = Math.floor(bet * finalPlayerMultiplier);
            const netProfit = payoutAmount - bet;

            try {
                db.addBalance(userId, guildId, payoutAmount);
                if (typeof db.trackGamblingStats === 'function') {
                    db.trackGamblingStats(userId, guildId, netProfit);
                }
            } catch (err) {
                console.error('[Crash DB Error] Cashout payout failed:', err);
            }

            const label = isAuto ? '🤖 AUTO-CASHED' : '💰 CASHED OUT';
            await interaction.editReply({
                embeds: [getEmbed(multiplier)],
                components: [new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('co').setLabel(label).setStyle(ButtonStyle.Secondary).setDisabled(true)
                )]
            }).catch(() => {});

            isProcessingPayout = false;
            return true;
        };

        // --- TICK LOOP (1.5s interval to prevent Discord API rate-limiting) ---
        const interval = setInterval(async () => {
            if (isEnded) {
                clearInterval(interval);
                return;
            }

            // Growth curve calculation
            let growth;
            if (multiplier < 2) {
                growth = 0.20;
            } else if (multiplier < 10) {
                growth = 0.75;
            } else {
                growth = multiplier * 0.12; 
            }
            
            if (growth > 30) growth = 30;

            let nextMultiplier = multiplier + growth;

            if (nextMultiplier >= crashPoint) {
                isEnded = true;
                clearInterval(interval);
                return this.finalizeGame(interaction, userId, guildId, bet, crashPoint, playerCashedOut, finalPlayerMultiplier, autoCashout);
            }

            multiplier = nextMultiplier;
            
            // Trigger Auto-Cashout
            if (!playerCashedOut && autoCashout && multiplier >= autoCashout) {
                await performCashout(autoCashout, true);
            }

            if (!isEnded) {
                await interaction.editReply({ embeds: [getEmbed(multiplier)] }).catch(() => {
                    isEnded = true;
                    clearInterval(interval);
                });
            }
        }, 1500);

        // --- BUTTON COLLECTOR ---
        const collector = responseMessage.createMessageComponentCollector({ 
            filter: i => i.customId === 'cashout', 
            time: 600000 
        });

        collector.on('collect', async i => {
            if (i.user.id !== userId) {
                return i.reply({ content: "❌ This is not your game session!", flags: MessageFlags.Ephemeral });
            }

            await i.deferUpdate().catch(() => {});

            if (!playerCashedOut && !isEnded) {
                await performCashout(multiplier, false);
            }
        });

        collector.on('end', () => {
            if (!isEnded) {
                clearInterval(interval);
            }
        });
    },

    async finalizeGame(interaction, userId, guildId, bet, multiplier, playerCashedOut, finalPlayerMultiplier, autoCashout) {
        const channelId = interaction.channelId;

        try {
            db.setFishingStatus(userId, guildId, 0);

            // Record loss stats if player failed to cash out
            if (!playerCashedOut && typeof db.trackGamblingStats === 'function') {
                db.trackGamblingStats(userId, guildId, -bet);
            }
        } catch (err) {
            console.error('[Crash DB Error] Finalize status reset failed:', err);
        }

        const actualPayout = playerCashedOut ? Math.floor(bet * finalPlayerMultiplier) : 0;
        const potentialPayout = Math.floor(bet * multiplier);

        const replayRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`crash_replay_${userId}_${bet}_${autoCashout ?? 'null'}`) 
                .setLabel(`Rebet $${bet.toLocaleString()}${autoCashout ? ` (${autoCashout}x)` : ''}`)
                .setStyle(ButtonStyle.Secondary)
        );

        const finalEmbed = new EmbedBuilder()
            .setTitle("💥 KABOOM!")
            .setDescription(`The rocket exploded at **${multiplier.toFixed(2)}x**!`)
            .addFields(
                { name: '👤 Player', value: `${interaction.user.username}`, inline: true },
                { name: '💰 Bet', value: `\`$${bet.toLocaleString()}\``, inline: true },
                { name: '💵 Payout', value: `\`$${actualPayout.toLocaleString()}\``, inline: true },
                { name: '💎 Max Potential', value: `\`$${potentialPayout.toLocaleString()}\``, inline: true }
            )
            .setColor(playerCashedOut ? '#57F287' : '#ED4245')
            .setFooter({ text: `Final Multiplier: ${multiplier.toFixed(2)}x` });

        await interaction.editReply({ embeds: [finalEmbed], components: [replayRow] }).catch(() => {});

        activeChannels.delete(channelId);

        // --- PROCESS NEXT IN QUEUE ---
        await module.exports.processQueue(channelId);
    },

    async processQueue(channelId) {
        const queue = channelQueues.get(channelId);
        if (!queue || queue.length === 0) return;

        const next = queue.shift();

        // Check if queued player has sufficient funds
        if (db.getBalance(next.userId, next.guildId) < next.bet) {
            try {
                db.setFishingStatus(next.userId, next.guildId, 0);
                await next.interaction.editReply({ content: `❌ **Queue Cancelled:** Insufficient funds for bet (\`$${next.bet.toLocaleString()}\`).`, embeds: [] }).catch(() => {});
            } catch (err) {
                console.error('[Crash Queue Error]:', err);
            }
            // Recursively process next person in queue
            return module.exports.processQueue(channelId);
        }

        module.exports.startRocketGame(next.interaction, next.userId, next.guildId, next.bet, true, next.autoCashout);
    }
};