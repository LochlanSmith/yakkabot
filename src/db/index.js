const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { getDateKeyInTimeZone } = require('../utils/dates');
const { liveBaitStorageUnits, bucketCapacityUnits, bucketMaxBaitLengthCm, isLiveBaitEligible } = require('../utils/liveBait');
const { byId: catalogById, groups: catalogGroups } = require('../../data/catalog');
const { byId: fishById } = require('../../data/fish');
const { getLevelFromXp } = require('../utils/leveling');

const assertMoney = (amount) => {
  const value = Number(amount);
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Money amounts must be non-negative whole numbers.');
  return value;
};

class FishingDatabase {
  constructor(filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    this.sqlite = new Database(filePath);
    this.sqlite.pragma('journal_mode = WAL');
    this.sqlite.pragma('synchronous = NORMAL');
    this.sqlite.pragma('foreign_keys = ON');
    this.sqlite.pragma('busy_timeout = 5000');
    this.sqlite.pragma('temp_store = MEMORY');
    this.migrate();
  }

  hasColumn(table, column) {
    return this.sqlite.prepare(`PRAGMA table_info(${table})`).all().some((row) => row.name === column);
  }

  addColumnIfMissing(table, column, declaration) {
    if (!this.hasColumn(table, column)) this.sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${declaration}`);
  }

  migrate() {
    this.sqlite.exec(`
      CREATE TABLE IF NOT EXISTS players (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
        fishing_xp INTEGER NOT NULL DEFAULT 0 CHECK (fishing_xp >= 0),
        total_casts INTEGER NOT NULL DEFAULT 0,
        total_bites INTEGER NOT NULL DEFAULT 0,
        total_catches INTEGER NOT NULL DEFAULT 0,
        total_lost_fish INTEGER NOT NULL DEFAULT 0,
        active_presentation TEXT NOT NULL DEFAULT 'bait',
        active_item_id TEXT NOT NULL DEFAULT 'bread_bait',
        last_cast_at INTEGER,
        is_busy INTEGER NOT NULL DEFAULT 0,
        busy_reason TEXT,
        gambling_net_profit INTEGER NOT NULL DEFAULT 0,
        gambling_wins INTEGER NOT NULL DEFAULT 0,
        gambling_losses INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guild_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS live_bait (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        fish_id TEXT NOT NULL,
        length_cm REAL NOT NULL,
        weight_kg REAL NOT NULL,
        caught_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (guild_id, user_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_live_bait_player ON live_bait(guild_id, user_id, fish_id, id);

      CREATE TABLE IF NOT EXISTS inventory (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
        PRIMARY KEY (guild_id, user_id, item_id),
        FOREIGN KEY (guild_id, user_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS equipment (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        slot TEXT NOT NULL,
        item_id TEXT NOT NULL,
        remaining_m REAL,
        equipped_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guild_id, user_id, slot),
        FOREIGN KEY (guild_id, user_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );

      -- Unequipped line is returned as a spool with its remaining length.
      -- Inventory still stores the item count; this table stores the partial
      -- spool state so taking line off a reel cannot silently refill it.
      CREATE TABLE IF NOT EXISTS line_spools (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        remaining_m REAL NOT NULL CHECK (remaining_m > 0),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (guild_id, user_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_line_spools_player_item
        ON line_spools(guild_id, user_id, item_id, id);

      CREATE TABLE IF NOT EXISTS catches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        fish_id TEXT NOT NULL,
        length_cm REAL NOT NULL,
        weight_kg REAL NOT NULL,
        value INTEGER NOT NULL,
        xp_awarded INTEGER NOT NULL DEFAULT 0,
        rarity TEXT NOT NULL,
        is_trophy INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'kept' CHECK (status IN ('kept', 'sold', 'released')),
        caught_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (guild_id, user_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_catches_player_status ON catches(guild_id, user_id, status);

      CREATE TABLE IF NOT EXISTS economy_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        entry_type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        description TEXT NOT NULL,
        reference TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (guild_id, user_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_ledger_player ON economy_ledger(guild_id, user_id, created_at DESC);

      -- The house account receives player wagers and pays gambling prizes.
      -- It may become negative; that is recorded as a house liability, not new player currency.
      CREATE TABLE IF NOT EXISTS guild_treasury (
        guild_id TEXT PRIMARY KEY,
        balance INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS treasury_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT,
        entry_type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_treasury_ledger_guild ON treasury_ledger(guild_id, id DESC);

      CREATE TABLE IF NOT EXISTS custom_shop_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price INTEGER NOT NULL CHECK (price >= 0),
        stock INTEGER,
        active INTEGER NOT NULL DEFAULT 1,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_custom_shop_guild_active ON custom_shop_items(guild_id, active);

      CREATE TABLE IF NOT EXISTS warnings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        moderator_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_warnings_member ON warnings(guild_id, user_id, active, created_at DESC);

      CREATE TABLE IF NOT EXISTS moderation_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        target_id TEXT,
        moderator_id TEXT NOT NULL,
        action TEXT NOT NULL,
        reason TEXT NOT NULL,
        details TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_modlog_target ON moderation_log(guild_id, target_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS guild_settings (
        guild_id TEXT NOT NULL,
        setting_key TEXT NOT NULL,
        setting_value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guild_id, setting_key)
      );

      CREATE TABLE IF NOT EXISTS button_panels (
        id TEXT PRIMARY KEY,
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        message_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        single_select INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS button_panel_buttons (
        custom_id TEXT PRIMARY KEY,
        panel_id TEXT NOT NULL,
        label TEXT NOT NULL,
        action_type TEXT NOT NULL,
        action_value TEXT NOT NULL,
        style TEXT NOT NULL DEFAULT 'Primary',
        row_index INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (panel_id) REFERENCES button_panels(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_panel_buttons_panel ON button_panel_buttons(panel_id);

      CREATE TABLE IF NOT EXISTS item_trade_offers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        recipient_id TEXT NOT NULL,
        offer_json TEXT NOT NULL,
        request_json TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at TEXT,
        FOREIGN KEY (guild_id, sender_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE,
        FOREIGN KEY (guild_id, recipient_id) REFERENCES players(guild_id, user_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_item_trade_recipient_status ON item_trade_offers(guild_id, recipient_id, status, id DESC);
    `);

    // Upgrade databases created by earlier releases without destroying player data.
    this.addColumnIfMissing('players', 'is_busy', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumnIfMissing('players', 'busy_reason', 'TEXT');
    this.addColumnIfMissing('players', 'gambling_net_profit', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumnIfMissing('players', 'gambling_wins', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumnIfMissing('players', 'gambling_losses', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumnIfMissing('economy_ledger', 'reference', 'TEXT');

    // Catch metadata used by /pb. Existing catches remain valid; their gear fields stay NULL.
    this.addColumnIfMissing('catches', 'presentation_mode', 'TEXT');
    this.addColumnIfMissing('catches', 'presentation_item_id', 'TEXT');
    this.addColumnIfMissing('catches', 'rod_item_id', 'TEXT');
    this.addColumnIfMissing('catches', 'reel_item_id', 'TEXT');
    this.addColumnIfMissing('catches', 'caught_local_date', 'TEXT');
    this.addColumnIfMissing('catches', 'rig_item_id', 'TEXT');
    this.addColumnIfMissing('catches', 'leader_item_id', 'TEXT');
    // Keeps a live-bait conversion in the catch history for PB/server records,
    // while excluding it from the retained-fish inventory and sale flow.
    this.addColumnIfMissing('catches', 'converted_to_livebait', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumnIfMissing('catches', 'catch_group_id', 'INTEGER');
    this.addColumnIfMissing('catches', 'catch_quality', "TEXT NOT NULL DEFAULT 'standard'");
    this.addColumnIfMissing('catches', 'is_oversized', 'INTEGER NOT NULL DEFAULT 0');
    this.sqlite.prepare("UPDATE catches SET catch_quality = 'trophy' WHERE is_trophy = 1 AND catch_quality = 'standard'").run();
    // Ownership can change through /trade, but personal/server records and
    // daily retention limits must remain attributed to the original angler.
    this.addColumnIfMissing('catches', 'caught_by_user_id', 'TEXT');
    this.sqlite.prepare('UPDATE catches SET caught_by_user_id = user_id WHERE caught_by_user_id IS NULL').run();
    this.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_catches_group ON catches(guild_id, user_id, catch_group_id)');
    this.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_catches_caught_by ON catches(guild_id, caught_by_user_id, fish_id)');
    this.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_catches_caught_by_day ON catches(guild_id, caught_by_user_id, caught_local_date, status)');
    this.backfillCatchLocalDates();
    this.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_catches_player_day_status ON catches(guild_id, user_id, caught_local_date, status)');
    this.sqlite.pragma('user_version = 11');
  }

  backfillCatchLocalDates() {
    const missing = this.sqlite.prepare('SELECT id, caught_at FROM catches WHERE caught_local_date IS NULL').all();
    const update = this.sqlite.prepare('UPDATE catches SET caught_local_date = ? WHERE id = ?');
    const tx = this.sqlite.transaction((rows) => {
      for (const row of rows) {
        // SQLite CURRENT_TIMESTAMP values are UTC. Parse them explicitly as UTC,
        // then derive the date in NSW so daylight-saving changes are respected.
        const utcDate = new Date(`${String(row.caught_at).replace(' ', 'T')}Z`);
        if (!Number.isNaN(utcDate.getTime())) update.run(getDateKeyInTimeZone(utcDate, 'Australia/Sydney'), row.id);
      }
    });
    if (missing.length) tx(missing);
  }

  createPlayer(guildId, userId, username) {
    const tx = this.sqlite.transaction(() => {
      const inserted = this.sqlite.prepare(`
        INSERT OR IGNORE INTO players (guild_id, user_id, username) VALUES (?, ?, ?)
      `).run(guildId, userId, username);

      if (inserted.changes > 0) {
        const starter = this.sqlite.prepare(`
          INSERT INTO inventory (guild_id, user_id, item_id, quantity) VALUES (?, ?, ?, ?)
        `);
        starter.run(guildId, userId, 'handline', 1);
        starter.run(guildId, userId, 'mono_4lb', 1);
        starter.run(guildId, userId, 'running_sinker_rig', 3);
        starter.run(guildId, userId, 'bread_bait', 20);
        this.sqlite.prepare(`UPDATE inventory SET quantity = 0 WHERE guild_id = ? AND user_id = ? AND item_id IN ('handline','mono_4lb')`)
          .run(guildId, userId);
        this.sqlite.prepare(`UPDATE inventory SET quantity = quantity - 1 WHERE guild_id = ? AND user_id = ? AND item_id = 'running_sinker_rig'`)
          .run(guildId, userId);
        const equip = this.sqlite.prepare(`
          INSERT INTO equipment (guild_id, user_id, slot, item_id, remaining_m) VALUES (?, ?, ?, ?, ?)
        `);
        equip.run(guildId, userId, 'rod', 'handline', null);
        equip.run(guildId, userId, 'line', 'mono_4lb', 100);
        equip.run(guildId, userId, 'rig', 'running_sinker_rig', null);
      } else {
        this.sqlite.prepare('UPDATE players SET username = ? WHERE guild_id = ? AND user_id = ?')
          .run(username, guildId, userId);
      }
      return inserted.changes > 0;
    });
    return tx.immediate();
  }

  getPlayer(guildId, userId) {
    return this.sqlite.prepare('SELECT * FROM players WHERE guild_id = ? AND user_id = ?').get(guildId, userId) || null;
  }

  updateUsername(guildId, userId, username) {
    this.sqlite.prepare('UPDATE players SET username = ? WHERE guild_id = ? AND user_id = ?').run(username, guildId, userId);
  }

  setLastCast(guildId, userId, timestamp) {
    this.sqlite.prepare('UPDATE players SET last_cast_at = ?, total_casts = total_casts + 1 WHERE guild_id = ? AND user_id = ?')
      .run(timestamp, guildId, userId);
  }

  commitFishingCast(guildId, userId, result, now, cooldownMs) {
    const tx = this.sqlite.transaction(() => {
      let catchId = null;
      const catchIds = [];
      let allCatchIds = [];
      let catchGroupId = null;
      const claim = this.sqlite.prepare(`
        UPDATE players SET last_cast_at = ?, total_casts = total_casts + 1
        WHERE guild_id = ? AND user_id = ? AND is_busy = 0
          AND (last_cast_at IS NULL OR last_cast_at <= ?)
      `).run(now, guildId, userId, now - cooldownMs);
      if (!claim.changes) {
        const player = this.getPlayer(guildId, userId);
        if (player?.is_busy) return { ok: false, reason: 'busy' };
        return { ok: false, reason: 'cooldown', remainingMs: Math.max(0, cooldownMs - (now - (player?.last_cast_at || 0))) };
      }

      const itemId = result.presentation?.item?.id;
      if (!itemId) throw new Error('Fishing result is missing its presentation item.');
      const consumesLiveBait = result.presentation.mode === 'livebait';
      const consumesInventory = result.presentation.mode === 'bait' || (result.type === 'line_snapped' && result.presentation.mode === 'lure');
      if (consumesLiveBait) {
        const selection = /^livebait:([a-z0-9_]+)(?::(\d+))?$/.exec(String(itemId));
        const liveBaitItem = result.presentation?.item || {};
        const specimen = liveBaitItem.liveBaitSpecimen || {};
        const automatic = liveBaitItem.liveBaitAuto === true || itemId === 'livebait:auto';
        let specimenRecordId = Number(specimen.recordId || specimen.id)
          || (selection?.[2] ? Number(selection[2]) : null);

        if (!specimenRecordId) {
          const stored = this.getLiveBait(guildId, userId);
          const selectedFishId = automatic
            ? null
            : (liveBaitItem.liveBaitFish?.id || specimen.fish_id || selection?.[1] || null);
          const fallback = selectedFishId
            ? stored.find((entry) => entry.fish_id === selectedFishId)
            : stored[0];
          specimenRecordId = Number(fallback?.id) || null;
        }

        if (!specimenRecordId || !this.consumeLiveBaitById(guildId, userId, specimenRecordId)) {
          const fishName = liveBaitItem.liveBaitFish?.name || selection?.[1] || itemId;
          throw new Error(`The selected live bait (${fishName}) was no longer available.`);
        }
      } else if (consumesInventory) {
        const removed = this.sqlite.prepare(`UPDATE inventory SET quantity = quantity - 1
          WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity >= 1`)
          .run(guildId, userId, itemId);
        if (!removed.changes) throw new Error(`The selected item (${itemId}) was no longer available.`);
        this.sqlite.prepare('DELETE FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity <= 0')
          .run(guildId, userId, itemId);
      }

      if (result.type === 'line_snapped') {
        if (result.fight.remainingM >= 5) {
          this.sqlite.prepare("UPDATE equipment SET remaining_m = ? WHERE guild_id = ? AND user_id = ? AND slot = 'line'")
            .run(result.fight.remainingM, guildId, userId);
          result.fight.lineDiscarded = false;
        } else {
          this.sqlite.prepare("DELETE FROM equipment WHERE guild_id = ? AND user_id = ? AND slot = 'line'")
            .run(guildId, userId);
          result.fight.lineDiscarded = true;
        }
        if (result.presentation.mode === 'lure') {
          const hasSelectedLure = this.sqlite.prepare('SELECT quantity FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = ?')
            .get(guildId, userId, itemId)?.quantity || 0;
          if (hasSelectedLure < 1) {
            const hasBread = this.sqlite.prepare("SELECT quantity FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = 'bread_bait'")
              .get(guildId, userId)?.quantity || 0;
            if (hasBread > 0) this.sqlite.prepare("UPDATE players SET active_presentation = 'bait', active_item_id = 'bread_bait' WHERE guild_id = ? AND user_id = ?")
              .run(guildId, userId);
          }
        }
        this.addFishingStats(guildId, userId, { bites: 1, lostFish: Math.max(1, Number(result.lostFishCount) || 1) });
      } else if (result.type === 'fish_escaped') {
        this.addFishingStats(guildId, userId, { bites: 1, lostFish: Math.max(1, Number(result.lostFishCount || result.escapedCount) || 1) });
      } else if (result.type === 'livebait') {
        this.addLiveBait(guildId, userId, result.species.id, result.lengthCm, result.weightKg);
        this.addFishingStats(guildId, userId, { bites: 1, catches: 1, xp: result.xp });
      } else if ((result.type === 'catch' || result.type === 'released') && Array.isArray(result.sabikiCatches)) {
        allCatchIds = [];
        for (const fish of result.sabikiCatches) {
          const id = this.saveCatch(guildId, userId, {
            fishId: fish.species.id,
            lengthCm: fish.lengthCm,
            weightKg: fish.weightKg,
            value: fish.value,
            xp: fish.xp,
            rarity: fish.species.rarity,
            isTrophy: fish.trophy,
            catchQuality: fish.catchQuality,
            isOversized: fish.isOversized,
            status: fish.status === 'kept' ? 'kept' : 'released',
            presentationMode: 'sabiki',
            presentationItemId: itemId,
            rodItemId: result.catchEquipment?.rodId || null,
            reelItemId: result.catchEquipment?.reelId || null,
            caughtLocalDate: result.caughtLocalDate || null,
            rigItemId: result.catchEquipment?.rigId || itemId,
            leaderItemId: result.catchEquipment?.leaderId || null,
          });
          allCatchIds.push(id);
          if (fish.status === 'kept') catchIds.push(id);
        }
        if (allCatchIds.length) {
          catchGroupId = allCatchIds[0];
          const placeholders = allCatchIds.map(() => '?').join(',');
          this.sqlite.prepare(`UPDATE catches SET catch_group_id = ? WHERE guild_id = ? AND user_id = ? AND id IN (${placeholders})`)
            .run(catchGroupId, guildId, userId, ...allCatchIds);
        }
        catchId = catchIds[0] || null;
        this.addFishingStats(guildId, userId, { bites: 1, catches: allCatchIds.length, lostFish: Math.max(0, Number(result.escapedCount) || 0), xp: result.xp });
      } else if (result.type === 'catch' || result.type === 'released') {
        catchId = this.saveCatch(guildId, userId, {
          fishId: result.species.id, lengthCm: result.lengthCm, weightKg: result.weightKg,
          value: result.value, xp: result.xp, rarity: result.species.rarity,
          isTrophy: result.trophy, catchQuality: result.catchQuality, isOversized: result.isOversized, status: result.type === 'released' ? 'released' : 'kept',
          presentationMode: result.presentation?.mode || null,
          presentationItemId: result.presentation?.item?.id || null,
          rodItemId: result.catchEquipment?.rodId || null,
          reelItemId: result.catchEquipment?.reelId || null,
          caughtLocalDate: result.caughtLocalDate || null,
          rigItemId: result.catchEquipment?.rigId || null,
          leaderItemId: result.catchEquipment?.leaderId || null,
        });
        if (result.type === 'catch') catchIds.push(catchId);
        this.addFishingStats(guildId, userId, { bites: 1, catches: 1, xp: result.xp });
      } else if (result.type === 'missed_hook') {
        this.addFishingStats(guildId, userId, { bites: 1 });
      }
      return { ok: true, catchId, catchIds, catchGroupId, allCatchIds: catchGroupId ? allCatchIds : catchIds };
    });
    try {
      return tx.immediate();
    } catch (error) {
      if (/no longer available/.test(error.message)) {
        return { ok: false, reason: 'out_of_presentation', detail: error.message };
      }
      throw error;
    }
  }

  // CharterService.book() depends on this database method. Keep the fee debit
  // and activity lock in one immediate transaction so two simultaneous bookings
  // cannot both reserve the same player or spend the same balance.
  beginCharterSession(guildId, userId, fee, charterName) {
    fee = assertMoney(fee);
    const tx = this.sqlite.transaction(() => {
      const player = this.getPlayer(guildId, userId);
      if (!player) return { ok: false, reason: 'not_started' };
      if (player.is_busy) return { ok: false, reason: 'busy' };
      if (player.balance < fee) {
        return { ok: false, reason: 'insufficient_funds', balance: player.balance };
      }

      const debit = this.sqlite.prepare(`
        UPDATE players
        SET balance = balance - ?, is_busy = 1, busy_reason = 'charter'
        WHERE guild_id = ? AND user_id = ? AND balance >= ? AND is_busy = 0
      `).run(fee, guildId, userId, fee);

      if (!debit.changes) {
        const current = this.getPlayer(guildId, userId);
        if (current?.is_busy) return { ok: false, reason: 'busy' };
        return { ok: false, reason: 'insufficient_funds', balance: current?.balance ?? 0 };
      }

      if (fee > 0) {
        this.insertLedger(guildId, userId, 'charter_fee', -fee, `Booked ${charterName}`);
      }

      return { ok: true, balance: this.getPlayer(guildId, userId).balance };
    });

    return tx.immediate();
  }

  // Persist each charter cast through the same catch/statistics methods used by
  // normal fishing. Charter gear and bait are supplied, so this intentionally
  // does not consume the player's personal tackle inventory.
  commitCharterCast(guildId, userId, result) {
    const tx = this.sqlite.transaction(() => {
      const player = this.getPlayer(guildId, userId);
      if (!player) return { ok: false, reason: 'not_started' };
      if (!player.is_busy || player.busy_reason !== 'charter') {
        return { ok: false, reason: 'not_in_charter' };
      }

      this.sqlite.prepare(`
        UPDATE players SET total_casts = total_casts + 1
        WHERE guild_id = ? AND user_id = ?
      `).run(guildId, userId);

      if (result.type === 'line_snapped' || result.type === 'fish_escaped') {
        this.addFishingStats(guildId, userId, { bites: 1, lostFish: Math.max(1, Number(result.lostFishCount || result.escapedCount) || 1) });
      } else if (result.type === 'missed_hook') {
        this.addFishingStats(guildId, userId, { bites: 1 });
      } else if (result.type === 'catch' || result.type === 'released') {
        this.saveCatch(guildId, userId, {
          fishId: result.species.id,
          lengthCm: result.lengthCm,
          weightKg: result.weightKg,
          value: 0,
          xp: result.xp,
          rarity: result.species.rarity,
          isTrophy: result.trophy,
          catchQuality: result.catchQuality,
          isOversized: result.isOversized,
          status: 'released',
          presentationMode: result.presentation?.mode || null,
          presentationItemId: result.presentation?.item?.id || null,
          rodItemId: result.catchEquipment?.rodId || null,
          reelItemId: result.catchEquipment?.reelId || null,
          caughtLocalDate: result.caughtLocalDate || null,
          rigItemId: result.catchEquipment?.rigId || null,
          leaderItemId: result.catchEquipment?.leaderId || null,
        });
        this.addFishingStats(guildId, userId, { bites: 1, catches: 1, xp: result.xp });
      } else if (result.type !== 'no_bite') {
        return { ok: false, reason: `invalid_result:${result.type}` };
      }

      return { ok: true };
    });

    return tx.immediate();
  }

  finishCharterSession(guildId, userId) {
    const result = this.sqlite.prepare(`UPDATE players SET is_busy = 0, busy_reason = NULL
      WHERE guild_id = ? AND user_id = ? AND is_busy = 1 AND busy_reason = 'charter'`).run(guildId, userId);
    return result.changes === 1;
  }

  addFishingStats(guildId, userId, { bites = 0, catches = 0, lostFish = 0, xp = 0 } = {}) {
    this.sqlite.prepare(`
      UPDATE players SET total_bites = total_bites + ?, total_catches = total_catches + ?,
        total_lost_fish = total_lost_fish + ?, fishing_xp = fishing_xp + ?
      WHERE guild_id = ? AND user_id = ?
    `).run(bites, catches, lostFish, xp, guildId, userId);
  }

  getDailyRetainedCatches(guildId, userId, localDate) {
    return this.sqlite.prepare(`
      SELECT fish_id AS fishId, length_cm AS lengthCm
      FROM catches
      WHERE guild_id = ? AND COALESCE(caught_by_user_id, user_id) = ? AND caught_local_date = ?
        AND status IN ('kept', 'sold') AND COALESCE(converted_to_livebait, 0) = 0
      ORDER BY id ASC
    `).all(guildId, userId, localDate);
  }

  addLiveBait(guildId, userId, fishId, lengthCm, weightKg) {
    this.sqlite.prepare(`INSERT INTO live_bait (guild_id, user_id, fish_id, length_cm, weight_kg)
      VALUES (?, ?, ?, ?, ?)`).run(guildId, userId, fishId, lengthCm, weightKg);
  }

  getLiveBait(guildId, userId) {
    return this.sqlite.prepare(`SELECT id, fish_id, length_cm, weight_kg, caught_at
      FROM live_bait WHERE guild_id = ? AND user_id = ? ORDER BY id ASC`).all(guildId, userId);
  }

  getLiveBaitById(guildId, userId, recordId) {
    return this.sqlite.prepare(`SELECT id, fish_id, length_cm, weight_kg, caught_at
      FROM live_bait WHERE guild_id = ? AND user_id = ? AND id = ?`).get(guildId, userId, Number(recordId)) || null;
  }

  getLiveBaitStorageUnits(guildId, userId) {
    const rows = this.sqlite.prepare(`SELECT length_cm FROM live_bait WHERE guild_id = ? AND user_id = ?`).all(guildId, userId);
    return rows.reduce((sum, row) => sum + liveBaitStorageUnits(row.length_cm), 0);
  }

  convertCatchToLiveBait(guildId, userId, catchId, capacityUnits, maxBaitLengthCm) {
    const tx = this.sqlite.transaction(() => {
      const catchRow = this.sqlite.prepare(`SELECT id, fish_id, length_cm, weight_kg
        FROM catches WHERE id = ? AND guild_id = ? AND user_id = ? AND status = 'kept'
          AND COALESCE(converted_to_livebait, 0) = 0`).get(Number(catchId), guildId, userId);
      if (!catchRow) return { ok: false, reason: 'catch_unavailable' };
      const bucket = this.sqlite.prepare(`SELECT item_id FROM equipment
        WHERE guild_id = ? AND user_id = ? AND slot = 'bucket'`).get(guildId, userId);
      if (!bucket) return { ok: false, reason: 'no_bucket' };
      const usedUnits = this.getLiveBaitStorageUnits(guildId, userId);
      const requiredUnits = liveBaitStorageUnits(catchRow.length_cm);
      if (Number(catchRow.length_cm) > Number(maxBaitLengthCm || 0)
        || usedUnits + requiredUnits > Number(capacityUnits || 0)) {
        return { ok: false, reason: 'bucket_full', usedUnits, requiredUnits, capacityUnits: Number(capacityUnits || 0) };
      }
      const updated = this.sqlite.prepare(`UPDATE catches SET converted_to_livebait = 1
        WHERE id = ? AND guild_id = ? AND user_id = ? AND converted_to_livebait = 0`).run(catchRow.id, guildId, userId);
      if (!updated.changes) return { ok: false, reason: 'catch_unavailable' };
      this.addLiveBait(guildId, userId, catchRow.fish_id, catchRow.length_cm, catchRow.weight_kg);
      return { ok: true, fishId: catchRow.fish_id, lengthCm: catchRow.length_cm, weightKg: catchRow.weight_kg,
        usedUnits: usedUnits + requiredUnits, requiredUnits, capacityUnits: Number(capacityUnits || 0) };
    });
    return tx.immediate();
  }

  getLiveBaitQuantity(guildId, userId, fishId) {
    return this.sqlite.prepare('SELECT COUNT(*) AS count FROM live_bait WHERE guild_id = ? AND user_id = ? AND fish_id = ?')
      .get(guildId, userId, fishId).count;
  }

  getLiveBaitCount(guildId, userId) {
    return this.sqlite.prepare('SELECT COUNT(*) AS count FROM live_bait WHERE guild_id = ? AND user_id = ?')
      .get(guildId, userId).count;
  }

  consumeLiveBaitById(guildId, userId, recordId) {
    const id = Number(recordId);
    if (!Number.isSafeInteger(id) || id <= 0) return false;
    return this.sqlite.prepare('DELETE FROM live_bait WHERE id = ? AND guild_id = ? AND user_id = ?')
      .run(id, guildId, userId).changes === 1;
  }

  consumeLiveBait(guildId, userId, fishId, recordId = null) {
    const row = recordId
      ? this.getLiveBaitById(guildId, userId, recordId)
      : this.sqlite.prepare(`SELECT id FROM live_bait WHERE guild_id = ? AND user_id = ? AND fish_id = ? ORDER BY id ASC LIMIT 1`).get(guildId, userId, fishId);
    if (!row || (fishId && row.fish_id && row.fish_id !== fishId)) return false;
    return this.consumeLiveBaitById(guildId, userId, row.id);
  }

  getInventory(guildId, userId) {
    return this.sqlite.prepare(`
      SELECT item_id AS itemId, quantity FROM inventory
      WHERE guild_id = ? AND user_id = ? AND quantity > 0 ORDER BY item_id
    `).all(guildId, userId);
  }

  getItemQuantity(guildId, userId, itemId) {
    return this.sqlite.prepare('SELECT quantity FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = ?')
      .get(guildId, userId, itemId)?.quantity ?? 0;
  }

  deleteEmptyInventoryItem(guildId, userId, itemId) {
    return this.sqlite.prepare(`DELETE FROM inventory
      WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity <= 0`)
      .run(guildId, userId, itemId).changes > 0;
  }

  addItem(guildId, userId, itemId, quantity = 1) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('Quantity must be a positive whole number.');
    this.sqlite.prepare(`
      INSERT INTO inventory (guild_id, user_id, item_id, quantity) VALUES (?, ?, ?, ?)
      ON CONFLICT(guild_id, user_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity
    `).run(guildId, userId, itemId, quantity);
  }

  removeItem(guildId, userId, itemId, quantity = 1) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('Quantity must be a positive whole number.');
    const tx = this.sqlite.transaction(() => {
      const update = this.sqlite.prepare(`
        UPDATE inventory SET quantity = quantity - ?
        WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity >= ?
      `).run(quantity, guildId, userId, itemId, quantity);
      if (!update.changes) return false;
      if (catalogById.get(itemId)?.category === 'line') {
        const storedSpools = this.sqlite.prepare(`SELECT id FROM line_spools
          WHERE guild_id = ? AND user_id = ? AND item_id = ? ORDER BY id LIMIT ?`)
          .all(guildId, userId, itemId, quantity);
        const deleteSpool = this.sqlite.prepare('DELETE FROM line_spools WHERE id = ?');
        for (const spool of storedSpools) deleteSpool.run(spool.id);
      }
      this.sqlite.prepare('DELETE FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity <= 0')
        .run(guildId, userId, itemId);
      return true;
    });
    return tx.immediate();
  }

  purchaseItem(guildId, userId, itemId, quantity, totalCost) {
    assertMoney(totalCost);
    if (!Number.isInteger(quantity) || quantity <= 0) throw new TypeError('Quantity must be a positive whole number.');
    const tx = this.sqlite.transaction(() => {
      const debit = this.sqlite.prepare(`
        UPDATE players SET balance = balance - ?
        WHERE guild_id = ? AND user_id = ? AND balance >= ?
      `).run(totalCost, guildId, userId, totalCost);
      if (!debit.changes) return false;
      this.addItem(guildId, userId, itemId, quantity);
      this.insertLedger(guildId, userId, 'purchase', -totalCost, `Purchased ${quantity} x ${itemId}`);
      return true;
    });
    return tx.immediate();
  }

  purchaseLiveBaitSpecimen(guildId, userId, {
    fishId, lengthCm, weightKg, totalCost, bucketId, capacityUnits, maxBaitLengthCm,
  }) {
    assertMoney(totalCost);
    const length = Number(lengthCm);
    const weight = Number(weightKg);
    const capacity = Number(capacityUnits);
    const maximumLength = Number(maxBaitLengthCm);
    const requiredUnits = liveBaitStorageUnits(length);
    if (!fishId || !Number.isFinite(length) || length <= 0
      || !Number.isFinite(weight) || weight <= 0
      || !Number.isFinite(capacity) || capacity <= 0
      || !Number.isFinite(maximumLength) || maximumLength <= 0
      || !Number.isFinite(requiredUnits)) {
      return { ok: false, reason: 'invalid_specimen' };
    }

    const tx = this.sqlite.transaction(() => {
      if (!this.getPlayer(guildId, userId)) return { ok: false, reason: 'not_started' };
      const equippedBucket = this.sqlite.prepare(`SELECT item_id FROM equipment
        WHERE guild_id = ? AND user_id = ? AND slot = 'bucket'`).get(guildId, userId);
      if (!equippedBucket) return { ok: false, reason: 'no_bucket' };
      if (equippedBucket.item_id !== bucketId) return { ok: false, reason: 'bucket_changed' };
      if (length > maximumLength) return { ok: false, reason: 'specimen_too_large' };

      const usedUnits = this.getLiveBaitStorageUnits(guildId, userId);
      const availableUnits = Math.max(0, capacity - usedUnits);
      if (usedUnits + requiredUnits > capacity) {
        return { ok: false, reason: 'bucket_full', usedUnits, requiredUnits, availableUnits, capacityUnits: capacity };
      }

      const debit = this.sqlite.prepare(`UPDATE players SET balance = balance - ?
        WHERE guild_id = ? AND user_id = ? AND balance >= ?`).run(totalCost, guildId, userId, totalCost);
      if (!debit.changes) return { ok: false, reason: 'insufficient_funds' };

      this.addLiveBait(guildId, userId, fishId, length, weight);
      this.insertLedger(guildId, userId, 'purchase', -totalCost,
        `Purchased live bait: ${fishId} · ${length.toFixed(1)} cm`);
      return {
        ok: true,
        fishCount: this.getLiveBaitCount(guildId, userId),
        usedUnits: usedUnits + requiredUnits,
        capacityUnits: capacity,
        requiredUnits,
        availableUnits: availableUnits - requiredUnits,
        balance: this.getPlayer(guildId, userId).balance,
      };
    });
    return tx.immediate();
  }

  swapEquipment(guildId, userId, slot, itemId, remainingM = null) {
    const tx = this.sqlite.transaction(() => {
      const owned = this.sqlite.prepare(`
        UPDATE inventory SET quantity = quantity - 1
        WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity >= 1
      `).run(guildId, userId, itemId);
      if (!owned.changes) return { ok: false, reason: 'You do not own that item.' };
      this.sqlite.prepare('DELETE FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity <= 0')
        .run(guildId, userId, itemId);
      const current = this.sqlite.prepare('SELECT item_id AS itemId, remaining_m AS remainingM FROM equipment WHERE guild_id = ? AND user_id = ? AND slot = ?')
        .get(guildId, userId, slot);
      if (current?.itemId === itemId) {
        this.addItem(guildId, userId, itemId, 1);
        return { ok: true, unchanged: true };
      }
      if (current) {
        this.addItem(guildId, userId, current.itemId, 1);
        if (slot === 'line') this.storeLineSpool(guildId, userId, current.itemId, current.remainingM);
      }
      const storedRemainingM = slot === 'line' ? this.takeLineSpool(guildId, userId, itemId) : null;
      const equippedRemainingM = storedRemainingM ?? remainingM;
      this.setEquipment(guildId, userId, slot, itemId, equippedRemainingM);
      return { ok: true, previousItemId: current?.itemId || null, remainingM: equippedRemainingM };
    });
    return tx.immediate();
  }

  getEquipment(guildId, userId) {
    const rows = this.sqlite.prepare(`
      SELECT slot, item_id AS itemId, remaining_m AS remainingM
      FROM equipment WHERE guild_id = ? AND user_id = ?
    `).all(guildId, userId);
    return Object.fromEntries(rows.map((row) => [row.slot, row]));
  }

  setEquipment(guildId, userId, slot, itemId, remainingM = null) {
    this.sqlite.prepare(`
      INSERT INTO equipment (guild_id, user_id, slot, item_id, remaining_m) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(guild_id, user_id, slot) DO UPDATE SET item_id = excluded.item_id,
        remaining_m = excluded.remaining_m, equipped_at = CURRENT_TIMESTAMP
    `).run(guildId, userId, slot, itemId, remainingM);
  }

  clearEquipment(guildId, userId, slot) {
    this.sqlite.prepare('DELETE FROM equipment WHERE guild_id = ? AND user_id = ? AND slot = ?').run(guildId, userId, slot);
  }

  unequipEquipment(guildId, userId, slot) {
    const tx = this.sqlite.transaction(() => {
      const current = this.sqlite.prepare(
        'SELECT item_id AS itemId, remaining_m AS remainingM FROM equipment WHERE guild_id = ? AND user_id = ? AND slot = ?',
      ).get(guildId, userId, slot);
      if (!current) return null;
      this.addItem(guildId, userId, current.itemId, 1);
      if (slot === 'line') this.storeLineSpool(guildId, userId, current.itemId, current.remainingM);
      this.clearEquipment(guildId, userId, slot);
      return current.itemId;
    });
    return tx.immediate();
  }

  storeLineSpool(guildId, userId, itemId, remainingM) {
    const metres = Number(remainingM);
    if (!Number.isFinite(metres) || metres <= 0) return false;
    this.sqlite.prepare(`INSERT INTO line_spools (guild_id, user_id, item_id, remaining_m)
      VALUES (?, ?, ?, ?)`)
      .run(guildId, userId, itemId, metres);
    return true;
  }

  takeLineSpool(guildId, userId, itemId) {
    const spool = this.sqlite.prepare(`SELECT id, remaining_m AS remainingM FROM line_spools
      WHERE guild_id = ? AND user_id = ? AND item_id = ? ORDER BY id LIMIT 1`)
      .get(guildId, userId, itemId);
    if (!spool) return null;
    this.sqlite.prepare('DELETE FROM line_spools WHERE id = ?').run(spool.id);
    return Number(spool.remainingM);
  }

  setActivePresentation(guildId, userId, presentation, itemId) {
    this.sqlite.prepare('UPDATE players SET active_presentation = ?, active_item_id = ? WHERE guild_id = ? AND user_id = ?')
      .run(presentation, itemId, guildId, userId);
  }

  updateLineRemaining(guildId, userId, remainingM) {
    if (remainingM <= 0) return this.clearEquipment(guildId, userId, 'line');
    this.sqlite.prepare("UPDATE equipment SET remaining_m = ? WHERE guild_id = ? AND user_id = ? AND slot = 'line'")
      .run(remainingM, guildId, userId);
  }

  saveCatch(guildId, userId, catchData) {
    const result = this.sqlite.prepare(`
      INSERT INTO catches (
        guild_id, user_id, caught_by_user_id, fish_id, length_cm, weight_kg, value, xp_awarded, rarity, is_trophy, status,
        presentation_mode, presentation_item_id, rod_item_id, reel_item_id, caught_local_date, rig_item_id, leader_item_id,
        catch_quality, is_oversized
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      guildId, userId, catchData.caughtByUserId || userId, catchData.fishId, catchData.lengthCm, catchData.weightKg,
      catchData.value, catchData.xp, catchData.rarity, catchData.isTrophy ? 1 : 0, catchData.status || 'kept',
      catchData.presentationMode || null, catchData.presentationItemId || null,
      catchData.rodItemId || null, catchData.reelItemId || null, catchData.caughtLocalDate || null,
      catchData.rigItemId || null, catchData.leaderItemId || null,
      catchData.catchQuality || (catchData.isTrophy ? 'trophy' : 'standard'), catchData.isOversized ? 1 : 0,
    );
    return Number(result.lastInsertRowid);
  }

  getPersonalBest(guildId, userId, fishId = null) {
    // A PB is based on length. Sold and released fish remain eligible because they were landed.
    if (fishId) {
      return this.sqlite.prepare(`
        SELECT * FROM catches
        WHERE guild_id = ? AND COALESCE(caught_by_user_id, user_id) = ? AND fish_id = ?
        ORDER BY length_cm DESC, weight_kg DESC, caught_at ASC, id ASC
        LIMIT 1
      `).get(guildId, userId, fishId) || null;
    }
    return this.sqlite.prepare(`
      SELECT * FROM catches
      WHERE guild_id = ? AND COALESCE(caught_by_user_id, user_id) = ?
      ORDER BY length_cm DESC, weight_kg DESC, caught_at ASC, id ASC
      LIMIT 1
    `).get(guildId, userId) || null;
  }

  getServerBest(guildId, fishId) {
    return this.sqlite.prepare(`
      SELECT c.*, p.username
      FROM catches c JOIN players p ON p.guild_id = c.guild_id AND p.user_id = COALESCE(c.caught_by_user_id, c.user_id)
      WHERE c.guild_id = ? AND c.fish_id = ?
      ORDER BY c.length_cm DESC, c.weight_kg DESC, c.caught_at ASC, c.id ASC
      LIMIT 1
    `).get(guildId, fishId) || null;
  }

  getServerLeaderboard(guildId, limit = 10) {
    return this.sqlite.prepare(`
      SELECT c.*, p.username
      FROM catches c JOIN players p ON p.guild_id = c.guild_id AND p.user_id = COALESCE(c.caught_by_user_id, c.user_id)
      WHERE c.guild_id = ?
      ORDER BY c.length_cm DESC, c.weight_kg DESC, c.caught_at ASC, c.id ASC
      LIMIT ?
    `).all(guildId, limit);
  }

  getServerRecords(guildId, limit = 25) {
    return this.sqlite.prepare(`
      SELECT c.*, p.username
      FROM catches c JOIN players p ON p.guild_id = c.guild_id AND p.user_id = COALESCE(c.caught_by_user_id, c.user_id)
      WHERE c.guild_id = ? AND c.id = (
        SELECT c2.id FROM catches c2
        WHERE c2.guild_id = c.guild_id AND c2.fish_id = c.fish_id
        ORDER BY c2.length_cm DESC, c2.weight_kg DESC, c2.caught_at ASC, c2.id ASC LIMIT 1
      )
      ORDER BY c.length_cm DESC, c.weight_kg DESC, c.caught_at ASC, c.id ASC
      LIMIT ?
    `).all(guildId, limit);
  }

  getKeptCatches(guildId, userId) {
    return this.sqlite.prepare(`
      SELECT * FROM catches WHERE guild_id = ? AND user_id = ? AND status = 'kept' AND COALESCE(converted_to_livebait, 0) = 0
      ORDER BY caught_at ASC, id ASC
    `).all(guildId, userId);
  }

  getKeptCatchById(guildId, userId, catchId) {
    return this.sqlite.prepare(`
      SELECT * FROM catches
      WHERE id = ? AND guild_id = ? AND user_id = ? AND status = 'kept'
        AND COALESCE(converted_to_livebait, 0) = 0
    `).get(Number(catchId), guildId, userId) || null;
  }

  getKeptCatchGroup(guildId, userId, catchGroupId) {
    return this.sqlite.prepare(`
      SELECT * FROM catches
      WHERE guild_id = ? AND user_id = ? AND catch_group_id = ?
        AND status = 'kept' AND COALESCE(converted_to_livebait, 0) = 0
      ORDER BY id ASC
    `).all(guildId, userId, Number(catchGroupId));
  }

  convertCatchGroupToLiveBait(guildId, userId, catchGroupId, bucketId, capacityUnits, maxBaitLengthCm) {
    const capacity = Number(capacityUnits) || 0;
    const maximumLength = Number(maxBaitLengthCm) || 0;
    const tx = this.sqlite.transaction(() => {
      const bucket = this.sqlite.prepare(`SELECT item_id FROM equipment
        WHERE guild_id = ? AND user_id = ? AND slot = 'bucket'`).get(guildId, userId);
      if (!bucket) return { ok: false, reason: 'no_bucket' };
      if (bucket.item_id !== bucketId) return { ok: false, reason: 'bucket_changed' };
      const catches = this.getKeptCatchGroup(guildId, userId, catchGroupId);
      if (!catches.length) return { ok: false, reason: 'catch_unavailable' };
      if (catches.some((entry) => Number(entry.length_cm) > maximumLength)) {
        return { ok: false, reason: 'specimen_too_large' };
      }
      const usedUnits = this.getLiveBaitStorageUnits(guildId, userId);
      const requiredUnits = catches.reduce((sum, entry) => sum + liveBaitStorageUnits(entry.length_cm), 0);
      if (usedUnits + requiredUnits > capacity) {
        return { ok: false, reason: 'bucket_full', usedUnits, requiredUnits, availableUnits: Math.max(0, capacity - usedUnits), capacityUnits: capacity };
      }
      const update = this.sqlite.prepare(`UPDATE catches SET converted_to_livebait = 1
        WHERE id = ? AND guild_id = ? AND user_id = ? AND status = 'kept'
          AND COALESCE(converted_to_livebait, 0) = 0`);
      for (const entry of catches) {
        const changed = update.run(entry.id, guildId, userId);
        if (!changed.changes) throw new Error('A Sabiki catch was moved before the bucket transfer completed.');
        this.addLiveBait(guildId, userId, entry.fish_id, entry.length_cm, entry.weight_kg);
      }
      return {
        ok: true,
        count: catches.length,
        fish: catches.map((entry) => ({ fishId: entry.fish_id, lengthCm: Number(entry.length_cm), weightKg: Number(entry.weight_kg) })),
        usedUnits: usedUnits + requiredUnits,
        requiredUnits,
        capacityUnits: capacity,
        fishCount: this.getLiveBaitCount(guildId, userId),
      };
    });
    return tx.immediate();
  }

  getCatchCounts(guildId, userId) {
    return this.sqlite.prepare('SELECT status, COUNT(*) AS count FROM catches WHERE guild_id = ? AND user_id = ? GROUP BY status')
      .all(guildId, userId);
  }

  sellAllKeptCatches(guildId, userId) {
    const tx = this.sqlite.transaction(() => {
      const catches = this.getKeptCatches(guildId, userId);
      if (!catches.length) return { count: 0, total: 0 };
      const total = catches.reduce((sum, entry) => sum + entry.value, 0);
      const ids = catches.map((entry) => entry.id);
      const placeholders = ids.map(() => '?').join(',');
      this.sqlite.prepare(`UPDATE catches SET status = 'sold' WHERE guild_id = ? AND user_id = ? AND status = 'kept' AND COALESCE(converted_to_livebait, 0) = 0 AND id IN (${placeholders})`)
        .run(guildId, userId, ...ids);
      this.sqlite.prepare('UPDATE players SET balance = balance + ? WHERE guild_id = ? AND user_id = ?')
        .run(total, guildId, userId);
      this.insertLedger(guildId, userId, 'fish_sale', total, `Sold ${catches.length} fish`);
      return { count: catches.length, total };
    });
    return tx.immediate();
  }


  createTradeOffer(guildId, senderId, recipientId, offer, request = null) {
    const result = this.sqlite.prepare(`INSERT INTO item_trade_offers
      (guild_id, sender_id, recipient_id, offer_json, request_json)
      VALUES (?, ?, ?, ?, ?)`)
      .run(guildId, senderId, recipientId, JSON.stringify(offer), request ? JSON.stringify(request) : null);
    return Number(result.lastInsertRowid);
  }

  getTradeOffer(guildId, tradeId) {
    const row = this.sqlite.prepare('SELECT * FROM item_trade_offers WHERE guild_id = ? AND id = ?')
      .get(guildId, Number(tradeId));
    if (!row) return null;
    try {
      return { ...row, offer: JSON.parse(row.offer_json), request: row.request_json ? JSON.parse(row.request_json) : null };
    } catch {
      return null;
    }
  }

  declineTradeOffer(guildId, tradeId, recipientId) {
    const changed = this.sqlite.prepare(`UPDATE item_trade_offers SET status = 'declined', completed_at = CURRENT_TIMESTAMP
      WHERE guild_id = ? AND id = ? AND recipient_id = ? AND status = 'pending'`)
      .run(guildId, Number(tradeId), recipientId);
    return changed.changes === 1;
  }

  cancelTradeOffer(guildId, tradeId, senderId) {
    const changed = this.sqlite.prepare(`UPDATE item_trade_offers SET status = 'cancelled', completed_at = CURRENT_TIMESTAMP
      WHERE guild_id = ? AND id = ? AND sender_id = ? AND status = 'pending'`)
      .run(guildId, Number(tradeId), senderId);
    return changed.changes === 1;
  }

  completeTradeOffer(guildId, tradeId, recipientId) {
    const tx = this.sqlite.transaction(() => {
      const row = this.sqlite.prepare('SELECT * FROM item_trade_offers WHERE guild_id = ? AND id = ?')
        .get(guildId, Number(tradeId));
      if (!row) return { ok: false, reason: 'That trade offer no longer exists.' };
      if (row.status !== 'pending') return { ok: false, reason: `This trade has already been ${row.status}.` };
      if (row.recipient_id !== recipientId) return { ok: false, reason: 'Only the intended recipient can accept this trade.' };
      const sender = this.getPlayer(guildId, row.sender_id);
      const recipient = this.getPlayer(guildId, row.recipient_id);
      if (!sender || !recipient) return { ok: false, reason: 'Both players must still have fishing accounts in this server.' };
      if (sender.is_busy || recipient.is_busy) return { ok: false, reason: 'Both players must finish their current fishing or game activity before trading.' };

      let offer;
      let request;
      try {
        offer = JSON.parse(row.offer_json);
        request = row.request_json ? JSON.parse(row.request_json) : null;
      } catch {
        return { ok: false, reason: 'This trade offer is corrupted and cannot be completed.' };
      }
      // Older pending offers store one asset object; multi-item offers store
      // arrays. Normalize both shapes before validating or moving anything.
      const offerAssets = Array.isArray(offer) ? offer : [offer];
      const requestAssets = request == null ? [] : Array.isArray(request) ? request : [request];
      if (!offerAssets.length || offerAssets.length > 8 || requestAssets.length > 8) {
        return { ok: false, reason: 'This trade contains an invalid number of assets. Each side may include up to 8 assets.' };
      }
      const transfers = [
        ...offerAssets.map((asset) => ({ from: row.sender_id, to: row.recipient_id, asset })),
        ...requestAssets.map((asset) => ({ from: row.recipient_id, to: row.sender_id, asset })),
      ];

      const loaded = [];
      for (const transfer of transfers) {
        const asset = transfer.asset || {};
        if (asset.type === 'item') {
          const quantity = Number(asset.quantity);
          if (!asset.id || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) {
            return { ok: false, reason: 'This trade contains an invalid item quantity.' };
          }
          const rowOwned = this.sqlite.prepare(`SELECT quantity FROM inventory
            WHERE guild_id = ? AND user_id = ? AND item_id = ?`).get(guildId, transfer.from, asset.id);
          if (!rowOwned || rowOwned.quantity < quantity) return { ok: false, reason: `The player offering ${asset.id} no longer has ${quantity} available.` };
          const owner = transfer.from === row.sender_id ? sender : recipient;
          if (owner.active_item_id === asset.id
            && ['bait', 'lure', 'sabiki'].includes(owner.active_presentation)
            && rowOwned.quantity - quantity < 1) {
            return { ok: false, reason: `That ${asset.id} is currently selected as the player's active presentation. They must select another bait, lure or rig before trading their last copy.` };
          }
          loaded.push({ ...transfer, row: null, quantity });
        } else if (asset.type === 'catch') {
          const catchRow = this.getKeptCatchById(guildId, transfer.from, asset.id);
          if (!catchRow) return { ok: false, reason: 'A retained fish in this trade is no longer available. It may have been sold or moved.' };
          // Retained fish that are valid live-bait specimens are delivered
          // directly into the recipient's tank. Non-bait species/sizes remain
          // ordinary retained catches in the recipient's fish inventory.
          const species = fishById.get(catchRow.fish_id);
          const storeAsLiveBait = isLiveBaitEligible(species, catchRow.length_cm);
          loaded.push({ ...transfer, row: catchRow, quantity: 1, storeAsLiveBait });
        } else if (asset.type === 'livebait') {
          const baitRow = this.getLiveBaitById(guildId, transfer.from, asset.id);
          if (!baitRow) return { ok: false, reason: 'A live-bait fish in this trade is no longer in the sender’s tank.' };
          loaded.push({ ...transfer, row: baitRow, quantity: 1 });
        } else {
          return { ok: false, reason: 'This trade contains an unsupported item type.' };
        }
      }

      // Validate each destination tank against the final net storage load. A
      // reciprocal live-bait trade may free capacity before receiving a fish.
      const liveBaitTransfers = loaded.filter((entry) => entry.asset.type === 'livebait'
        || (entry.asset.type === 'catch' && entry.storeAsLiveBait));
      const involvedPlayers = new Set(liveBaitTransfers.flatMap((entry) => [entry.from, entry.to]));
      for (const playerId of involvedPlayers) {
        const incoming = liveBaitTransfers.filter((entry) => entry.to === playerId);
        if (!incoming.length) continue;
        const equippedBucket = this.sqlite.prepare(`SELECT item_id FROM equipment
          WHERE guild_id = ? AND user_id = ? AND slot = 'bucket'`).get(guildId, playerId);
        const bucket = catalogById.get(equippedBucket?.item_id);
        if (!bucket || bucket.category !== 'bucket') return { ok: false, reason: `The receiving player must equip a live-bait tank before receiving live bait.` };
        const playerRow = playerId === row.sender_id ? sender : recipient;
        const level = getLevelFromXp(playerRow.fishing_xp);
        const bucketLevel = Number(bucket.levelReq) || 1;
        if (level < bucketLevel) return { ok: false, reason: `The receiving player needs Fishing Level ${bucketLevel} to use their equipped ${bucket.name}.` };
        const maxLength = bucketMaxBaitLengthCm(bucket);
        for (const entry of incoming) {
          const length = Number(entry.row.length_cm);
          const requiredTank = (catalogGroups.bucket || [])
            .filter((candidate) => bucketMaxBaitLengthCm(candidate) >= length)
            .sort((a, b) => bucketMaxBaitLengthCm(a) - bucketMaxBaitLengthCm(b))[0];
          const requiredLevel = Math.max(bucketLevel, Number(requiredTank?.levelReq) || 1);
          if (length > maxLength) {
            return { ok: false, reason: `The receiving player’s ${bucket.name} only holds live bait up to ${maxLength} cm. This fish is ${length.toFixed(1)} cm.` };
          }
          if (level < requiredLevel) {
            return { ok: false, reason: `The receiving player needs Fishing Level ${requiredLevel} for a ${length.toFixed(1)} cm live-bait fish and a suitable tank.` };
          }
        }
        const usedUnits = this.getLiveBaitStorageUnits(guildId, playerId);
        // Only specimens already in this player's tank free capacity when
        // moved out. A retained catch converted directly into the other
        // player's tank was never occupying the sender's tank.
        const outgoingUnits = liveBaitTransfers.filter((entry) => entry.from === playerId
          && entry.asset.type === 'livebait')
          .reduce((sum, entry) => sum + liveBaitStorageUnits(entry.row.length_cm), 0);
        const incomingUnits = incoming.reduce((sum, entry) => sum + liveBaitStorageUnits(entry.row.length_cm), 0);
        const finalUnits = Math.max(0, usedUnits - outgoingUnits) + incomingUnits;
        const capacity = bucketCapacityUnits(bucket);
        if (finalUnits > capacity) {
          return { ok: false, reason: `The receiving player’s ${bucket.name} would be over capacity. It would need ${finalUnits}/${capacity} storage units after this trade.` };
        }
      }

      const completedLiveBaitTransfers = [];
      for (const transfer of loaded) {
        const asset = transfer.asset;
        if (asset.type === 'item') {
          const removed = this.sqlite.prepare(`UPDATE inventory SET quantity = quantity - ?
            WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity >= ?`)
            .run(transfer.quantity, guildId, transfer.from, asset.id, transfer.quantity);
          if (!removed.changes) throw new Error('An item changed ownership before the trade completed.');
          this.sqlite.prepare('DELETE FROM inventory WHERE guild_id = ? AND user_id = ? AND item_id = ? AND quantity <= 0')
            .run(guildId, transfer.from, asset.id);
          this.addItem(guildId, transfer.to, asset.id, transfer.quantity);
          // A traded line item may be a partially used spool that was
          // previously unequipped. Move its remaining-length record with the
          // item so the recipient never receives a free full refill and the
          // sender cannot retain a stale spool record after the trade.
          if (catalogById.get(asset.id)?.category === 'line') {
            const spools = this.sqlite.prepare(`SELECT id, remaining_m AS remainingM FROM line_spools
              WHERE guild_id = ? AND user_id = ? AND item_id = ? ORDER BY id LIMIT ?`)
              .all(guildId, transfer.from, asset.id, transfer.quantity);
            const insertSpool = this.sqlite.prepare(`INSERT INTO line_spools
              (guild_id, user_id, item_id, remaining_m) VALUES (?, ?, ?, ?)`);
            const deleteSpool = this.sqlite.prepare('DELETE FROM line_spools WHERE id = ?');
            for (const spool of spools) {
              insertSpool.run(guildId, transfer.to, asset.id, spool.remainingM);
              deleteSpool.run(spool.id);
            }
          }
        } else if (asset.type === 'catch') {
          if (transfer.storeAsLiveBait) {
            // Convert the retained-catch row instead of changing its catch
            // inventory owner. The new specimen is inserted straight into the
            // recipient's live_bait tank inside this same transaction.
            const converted = this.sqlite.prepare(`UPDATE catches SET converted_to_livebait = 1
              WHERE id = ? AND guild_id = ? AND user_id = ? AND status = 'kept'
                AND COALESCE(converted_to_livebait, 0) = 0`)
              .run(transfer.row.id, guildId, transfer.from);
            if (!converted.changes) throw new Error('A retained fish changed ownership before the live-bait trade completed.');
            const inserted = this.sqlite.prepare(`INSERT INTO live_bait
              (guild_id, user_id, fish_id, length_cm, weight_kg)
              VALUES (?, ?, ?, ?, ?)`)
              .run(guildId, transfer.to, transfer.row.fish_id, transfer.row.length_cm, transfer.row.weight_kg);
            const received = this.sqlite.prepare(`SELECT id, fish_id, length_cm, weight_kg
              FROM live_bait WHERE id = ? AND guild_id = ? AND user_id = ?`)
              .get(Number(inserted.lastInsertRowid), guildId, transfer.to);
            if (!received) throw new Error('A traded live-bait fish did not enter the recipient’s tank.');
            completedLiveBaitTransfers.push({
              userId: transfer.to,
              id: Number(received.id),
              fish_id: received.fish_id,
              length_cm: Number(received.length_cm),
              weight_kg: Number(received.weight_kg),
            });
          } else {
            // Non-live-bait catches remain in the recipient's retained fish inventory.
            // caught_by_user_id preserves PB and record credit.
            const moved = this.sqlite.prepare(`UPDATE catches SET user_id = ?
              WHERE id = ? AND guild_id = ? AND user_id = ? AND status = 'kept'
                AND COALESCE(converted_to_livebait, 0) = 0`)
              .run(transfer.to, transfer.row.id, guildId, transfer.from);
            if (!moved.changes) throw new Error('A retained fish changed ownership before the trade completed.');
          }
        } else if (asset.type === 'livebait') {
          const moved = this.sqlite.prepare(`UPDATE live_bait SET user_id = ?
            WHERE id = ? AND guild_id = ? AND user_id = ?`)
            .run(transfer.to, transfer.row.id, guildId, transfer.from);
          if (!moved.changes) throw new Error('A live-bait fish changed tanks before the trade completed.');
          // Verify the row is now queryable through the recipient's tank. This
          // prevents an accepted trade from reporting a live-bait delivery if
          // ownership did not actually move to the receiving player.
          const received = this.sqlite.prepare(`SELECT id, fish_id, length_cm, weight_kg
            FROM live_bait WHERE id = ? AND guild_id = ? AND user_id = ?`)
            .get(transfer.row.id, guildId, transfer.to);
          if (!received) throw new Error('A traded live-bait fish did not enter the recipient’s tank.');
          completedLiveBaitTransfers.push({
            userId: transfer.to,
            id: Number(received.id),
            fish_id: received.fish_id,
            length_cm: Number(received.length_cm),
            weight_kg: Number(received.weight_kg),
          });
        }
      }

      // If either player had an individually selected live-bait specimen that
      // was moved to the other tank, switch that stale selection to FIFO mode.
      // Newly received fish remain in the recipient's live_bait rows and are
      // therefore immediately visible to /inventory and automatic live-bait.
      for (const playerId of [row.sender_id, row.recipient_id]) {
        const player = this.getPlayer(guildId, playerId);
        if (player?.active_presentation !== 'livebait'
          || String(player.active_item_id || '') === 'livebait:auto') continue;

        const selection = /^livebait:([a-z0-9_]+)(?::(\d+))?$/.exec(String(player.active_item_id || ''));
        if (!selection) continue;
        const stored = selection[2]
          ? this.getLiveBaitById(guildId, playerId, Number(selection[2]))
          : this.getLiveBait(guildId, playerId).find((entry) => entry.fish_id === selection[1]);
        if (!stored) {
          this.sqlite.prepare(`UPDATE players SET active_item_id = 'livebait:auto'
            WHERE guild_id = ? AND user_id = ? AND active_presentation = 'livebait'`)
            .run(guildId, playerId);
        }
      }

      this.sqlite.prepare(`UPDATE item_trade_offers SET status = 'accepted', completed_at = CURRENT_TIMESTAMP
        WHERE guild_id = ? AND id = ? AND status = 'pending'`).run(guildId, Number(tradeId));
      return {
        ok: true,
        offer,
        request,
        senderId: row.sender_id,
        recipientId: row.recipient_id,
        liveBaitTransfers: completedLiveBaitTransfers,
      };
    });
    try {
      return tx.immediate();
    } catch (error) {
      if (/changed ownership|changed tanks|did not enter the recipient/.test(error.message)) return { ok: false, reason: error.message };
      throw error;
    }
  }

  insertLedger(guildId, userId, entryType, amount, description, reference = null) {
    this.sqlite.prepare(`
      INSERT INTO economy_ledger (guild_id, user_id, entry_type, amount, description, reference)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(guildId, userId, entryType, amount, String(description).slice(0, 500), reference);
  }

  beginGamblingSession(guildId, userId, stake, reason = 'Gambling session wager') {
    stake = assertMoney(stake);
    const tx = this.sqlite.transaction(() => {
      const player = this.getPlayer(guildId, userId);
      if (!player) return { ok: false, reason: 'not_started' };
      if (player.is_busy) return { ok: false, reason: 'busy' };
      const result = this.sqlite.prepare(`
        UPDATE players SET balance = balance - ?, is_busy = 1, busy_reason = 'gambling session'
        WHERE guild_id = ? AND user_id = ? AND balance >= ? AND is_busy = 0
      `).run(stake, guildId, userId, stake);
      if (!result.changes) return { ok: false, reason: 'insufficient_funds' };
      if (stake > 0) {
        this.insertLedger(guildId, userId, 'gambling_stake', -stake, reason);
        this.adjustTreasury(guildId, stake, userId, 'wager_received', reason);
      }
      return { ok: true };
    });
    return tx.immediate();
  }

  moveWagerToTreasury(guildId, userId, amount, description = 'Gambling wager') {
    amount = assertMoney(amount);
    const tx = this.sqlite.transaction(() => {
      const debit = this.sqlite.prepare(`UPDATE players SET balance = balance - ?
        WHERE guild_id = ? AND user_id = ? AND balance >= ?`).run(amount, guildId, userId, amount);
      if (!debit.changes) return false;
      if (amount > 0) {
        this.insertLedger(guildId, userId, 'gambling_stake', -amount, description);
        this.adjustTreasury(guildId, amount, userId, 'wager_received', description);
      }
      return true;
    });
    return tx.immediate();
  }

  payPlayerFromTreasury(guildId, userId, amount, description = 'Gambling payout', entryType = 'gambling_payout') {
    amount = assertMoney(amount);
    const tx = this.sqlite.transaction(() => {
      const player = this.getPlayer(guildId, userId);
      if (!player) return false;
      this.sqlite.prepare('UPDATE players SET balance = balance + ? WHERE guild_id = ? AND user_id = ?')
        .run(amount, guildId, userId);
      if (amount > 0) {
        this.insertLedger(guildId, userId, entryType, amount, description);
        this.adjustTreasury(guildId, -amount, userId, 'payout_paid', description);
      }
      return true;
    });
    return tx.immediate();
  }

  adjustTreasury(guildId, amount, userId, entryType, description) {
    this.sqlite.prepare('INSERT OR IGNORE INTO guild_treasury (guild_id, balance) VALUES (?, 0)').run(guildId);
    this.sqlite.prepare('UPDATE guild_treasury SET balance = balance + ? WHERE guild_id = ?').run(amount, guildId);
    this.sqlite.prepare(`INSERT INTO treasury_ledger (guild_id, user_id, entry_type, amount, description)
      VALUES (?, ?, ?, ?, ?)`).run(guildId, userId || null, entryType, amount, String(description).slice(0, 500));
  }

  getTreasuryBalance(guildId) {
    return this.sqlite.prepare('SELECT balance FROM guild_treasury WHERE guild_id = ?').get(guildId)?.balance ?? 0;
  }

  getEconomySummary(guildId) {
    const players = this.sqlite.prepare(`SELECT COUNT(*) AS accounts, COALESCE(SUM(balance), 0) AS playerBalances
      FROM players WHERE guild_id = ?`).get(guildId);
    const flows = this.sqlite.prepare(`SELECT
      COALESCE(SUM(CASE WHEN entry_type = 'fish_sale' AND amount > 0 THEN amount ELSE 0 END), 0) AS fishSales,
      COALESCE(SUM(CASE WHEN entry_type = 'purchase' AND amount < 0 THEN -amount ELSE 0 END), 0) AS shopSpending,
      COALESCE(SUM(CASE WHEN entry_type = 'charter_fee' AND amount < 0 THEN -amount ELSE 0 END), 0) AS charterSpending,
      COALESCE(SUM(CASE WHEN entry_type = 'gambling_stake' AND amount < 0 THEN -amount ELSE 0 END), 0) AS gamblingStaked,
      COALESCE(SUM(CASE WHEN entry_type IN ('gambling_payout','legacy_gold_payout','legacy_coin_payout') AND amount > 0 THEN amount ELSE 0 END), 0) AS gamblingPaid,
      COALESCE(SUM(CASE WHEN entry_type = 'admin_give' AND amount > 0 THEN amount ELSE 0 END), 0) AS adminCredits
      FROM economy_ledger WHERE guild_id = ?`).get(guildId);
    const treasury = this.getTreasuryBalance(guildId);
    return { ...players, ...flows, treasury, combinedBalances: players.playerBalances + treasury };
  }

  getTreasuryHistory(guildId, limit = 15) {
    return this.sqlite.prepare('SELECT * FROM treasury_ledger WHERE guild_id = ? ORDER BY id DESC LIMIT ?')
      .all(guildId, limit);
  }

  transferTreasuryToPlayer(guildId, userId, amount, description = 'Administrator credit', moderatorId = null) {
    amount = assertMoney(amount);
    const tx = this.sqlite.transaction(() => {
      if (!this.getPlayer(guildId, userId)) return { ok: false, reason: 'Player account does not exist.' };
      this.sqlite.prepare('UPDATE players SET balance = balance + ? WHERE guild_id = ? AND user_id = ?').run(amount, guildId, userId);
      if (amount > 0) {
        this.insertLedger(guildId, userId, 'admin_give', amount, `${description} · by ${moderatorId || 'admin'}`);
        this.adjustTreasury(guildId, -amount, userId, 'admin_credit', description);
      }
      return { ok: true, balance: this.getPlayer(guildId, userId).balance };
    });
    return tx.immediate();
  }

  trySetBusy(guildId, userId, reason = 'active session') {
    const result = this.sqlite.prepare(`UPDATE players SET is_busy = 1, busy_reason = ?
      WHERE guild_id = ? AND user_id = ? AND is_busy = 0`).run(String(reason).slice(0, 80), guildId, userId);
    return result.changes === 1;
  }

  tryDebitBalance(guildId, userId, amount, entryType = 'spend', description = 'Balance debit') {
    amount = assertMoney(amount);
    const tx = this.sqlite.transaction(() => {
      const result = this.sqlite.prepare(`
        UPDATE players SET balance = balance - ?
        WHERE guild_id = ? AND user_id = ? AND balance >= ?
      `).run(amount, guildId, userId, amount);
      if (!result.changes) return false;
      if (amount > 0) this.insertLedger(guildId, userId, entryType, -amount, description);
      return true;
    });
    return tx.immediate();
  }

  creditBalance(guildId, userId, amount, entryType = 'credit', description = 'Balance credit') {
    amount = assertMoney(amount);
    const tx = this.sqlite.transaction(() => {
      const result = this.sqlite.prepare('UPDATE players SET balance = balance + ? WHERE guild_id = ? AND user_id = ?')
        .run(amount, guildId, userId);
      if (!result.changes) return false;
      if (amount > 0) this.insertLedger(guildId, userId, entryType, amount, description);
      return true;
    });
    return tx.immediate();
  }

  setPlayerBalance(guildId, userId, newBalance, description = 'Administrator balance adjustment', moderatorId = null) {
    newBalance = assertMoney(newBalance);
    const tx = this.sqlite.transaction(() => {
      const player = this.getPlayer(guildId, userId);
      if (!player) return { ok: false, reason: 'Player account does not exist.' };
      const delta = newBalance - player.balance;
      this.sqlite.prepare('UPDATE players SET balance = ? WHERE guild_id = ? AND user_id = ?')
        .run(newBalance, guildId, userId);
      if (delta !== 0) {
        this.insertLedger(guildId, userId, 'admin_set', delta, description, moderatorId);
        this.adjustTreasury(guildId, -delta, userId, 'admin_adjustment', description);
      }
      return { ok: true, previous: player.balance, balance: newBalance, delta };
    });
    return tx.immediate();
  }

  transferBalance(guildId, fromUserId, toUserId, amount, description = 'Player transfer') {
    amount = assertMoney(amount);
    if (fromUserId === toUserId) return { ok: false, reason: 'You cannot transfer money to yourself.' };
    const tx = this.sqlite.transaction(() => {
      const debit = this.sqlite.prepare('UPDATE players SET balance = balance - ? WHERE guild_id = ? AND user_id = ? AND balance >= ?')
        .run(amount, guildId, fromUserId, amount);
      if (!debit.changes) return { ok: false, reason: 'Insufficient funds.' };
      const credit = this.sqlite.prepare('UPDATE players SET balance = balance + ? WHERE guild_id = ? AND user_id = ?')
        .run(amount, guildId, toUserId);
      if (!credit.changes) throw new Error('Recipient account does not exist.');
      this.insertLedger(guildId, fromUserId, 'transfer_out', -amount, description, toUserId);
      this.insertLedger(guildId, toUserId, 'transfer_in', amount, description, fromUserId);
      return { ok: true };
    });
    return tx.immediate();
  }

  getLeaderboard(guildId, limit = 10) {
    return this.sqlite.prepare(`
      SELECT user_id AS userId, username, balance, fishing_xp AS fishingXp, total_catches AS totalCatches,
        gambling_net_profit AS gamblingNetProfit
      FROM players WHERE guild_id = ? ORDER BY balance DESC, fishing_xp DESC LIMIT ?
    `).all(guildId, limit);
  }

  getRecentCatchCount(guildId, userId) {
    return this.sqlite.prepare("SELECT COUNT(*) AS count FROM catches WHERE guild_id = ? AND user_id = ? AND status IN ('kept','sold','released')")
      .get(guildId, userId).count;
  }

  getTransactionHistory(guildId, userId, limit = 15) {
    return this.sqlite.prepare(`SELECT * FROM economy_ledger WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT ?`)
      .all(guildId, userId, limit);
  }

  setBusy(guildId, userId, busy, reason = null) {
    this.sqlite.prepare('UPDATE players SET is_busy = ?, busy_reason = ? WHERE guild_id = ? AND user_id = ?')
      .run(busy ? 1 : 0, busy ? String(reason || 'active session').slice(0, 80) : null, guildId, userId);
  }

  isBusy(guildId, userId) {
    return Boolean(this.getPlayer(guildId, userId)?.is_busy);
  }

  trackGamblingStats(guildId, userId, netProfit) {
    const profit = Math.trunc(Number(netProfit) || 0);
    this.sqlite.prepare(`UPDATE players SET gambling_net_profit = gambling_net_profit + ?,
      gambling_wins = gambling_wins + ?, gambling_losses = gambling_losses + ?
      WHERE guild_id = ? AND user_id = ?`)
      .run(profit, profit > 0 ? 1 : 0, profit < 0 ? 1 : 0, guildId, userId);
  }

  addWarning(guildId, userId, moderatorId, reason) {
    const result = this.sqlite.prepare('INSERT INTO warnings (guild_id, user_id, moderator_id, reason) VALUES (?, ?, ?, ?)')
      .run(guildId, userId, moderatorId, String(reason).slice(0, 1000));
    this.addModerationLog(guildId, userId, moderatorId, 'warn', reason, `warning_id=${result.lastInsertRowid}`);
    return Number(result.lastInsertRowid);
  }

  getWarnings(guildId, userId, limit = 20) {
    return this.sqlite.prepare('SELECT * FROM warnings WHERE guild_id = ? AND user_id = ? AND active = 1 ORDER BY id DESC LIMIT ?')
      .all(guildId, userId, limit);
  }

  clearWarnings(guildId, userId, moderatorId) {
    const result = this.sqlite.prepare('UPDATE warnings SET active = 0 WHERE guild_id = ? AND user_id = ? AND active = 1')
      .run(guildId, userId);
    this.addModerationLog(guildId, userId, moderatorId, 'clear_warnings', 'Warnings cleared', `count=${result.changes}`);
    return result.changes;
  }

  addModerationLog(guildId, targetId, moderatorId, action, reason, details = null) {
    const result = this.sqlite.prepare(`INSERT INTO moderation_log (guild_id, target_id, moderator_id, action, reason, details)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(guildId, targetId, moderatorId, action, String(reason || 'No reason provided').slice(0, 1000), details);
    return Number(result.lastInsertRowid);
  }

  getModerationLogs(guildId, targetId = null, limit = 15) {
    if (targetId) return this.sqlite.prepare('SELECT * FROM moderation_log WHERE guild_id = ? AND target_id = ? ORDER BY id DESC LIMIT ?')
      .all(guildId, targetId, limit);
    return this.sqlite.prepare('SELECT * FROM moderation_log WHERE guild_id = ? ORDER BY id DESC LIMIT ?').all(guildId, limit);
  }

  setGuildSetting(guildId, key, value) {
    this.sqlite.prepare(`INSERT INTO guild_settings (guild_id, setting_key, setting_value) VALUES (?, ?, ?)
      ON CONFLICT(guild_id, setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = CURRENT_TIMESTAMP`)
      .run(guildId, key, String(value));
  }

  getGuildSetting(guildId, key) {
    return this.sqlite.prepare('SELECT setting_value AS value FROM guild_settings WHERE guild_id = ? AND setting_key = ?')
      .get(guildId, key)?.value ?? null;
  }

  addCustomShopItem(guildId, createdBy, { name, description = '', price, stock = null }) {
    const cleanName = String(name || '').trim().slice(0, 80);
    if (!cleanName) throw new Error('Item name is required.');
    price = assertMoney(price);
    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) throw new Error('Stock must be a non-negative whole number or unlimited.');
    const result = this.sqlite.prepare(`INSERT INTO custom_shop_items (guild_id, name, description, price, stock, created_by)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(guildId, cleanName, String(description).slice(0, 500), price, stock, createdBy);
    return this.getCustomShopItem(guildId, Number(result.lastInsertRowid));
  }

  getCustomShopItem(guildId, itemId) {
    return this.sqlite.prepare('SELECT * FROM custom_shop_items WHERE guild_id = ? AND id = ?').get(guildId, itemId) || null;
  }

  listCustomShopItems(guildId, activeOnly = true) {
    return this.sqlite.prepare(`SELECT * FROM custom_shop_items WHERE guild_id = ? ${activeOnly ? 'AND active = 1' : ''} ORDER BY id DESC`)
      .all(guildId);
  }

  removeCustomShopItem(guildId, itemId) {
    const result = this.sqlite.prepare('UPDATE custom_shop_items SET active = 0 WHERE guild_id = ? AND id = ? AND active = 1')
      .run(guildId, itemId);
    return result.changes > 0;
  }

  buyCustomShopItem(guildId, userId, itemId, quantity = 1) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return { ok: false, reason: 'Choose 1–20 units.' };
    const tx = this.sqlite.transaction(() => {
      const item = this.getCustomShopItem(guildId, itemId);
      if (!item || !item.active) return { ok: false, reason: 'That custom shop item is no longer available.' };
      if (item.stock !== null && item.stock < quantity) return { ok: false, reason: 'There is not enough stock available.' };
      const total = item.price * quantity;
      const debit = this.sqlite.prepare('UPDATE players SET balance = balance - ? WHERE guild_id = ? AND user_id = ? AND balance >= ?')
        .run(total, guildId, userId, total);
      if (!debit.changes) return { ok: false, reason: 'Insufficient funds.' };
      this.addItem(guildId, userId, `custom_shop_${item.id}`, quantity);
      if (item.stock !== null) this.sqlite.prepare('UPDATE custom_shop_items SET stock = stock - ? WHERE guild_id = ? AND id = ?').run(quantity, guildId, item.id);
      this.insertLedger(guildId, userId, 'purchase', -total, `Purchased ${quantity} x ${item.name}`);
      return { ok: true, item, quantity, totalCost: total };
    });
    return tx.immediate();
  }

  getCustomShopItemByInventoryId(guildId, inventoryItemId) {
    const match = /^custom_shop_(\d+)$/.exec(inventoryItemId);
    return match ? this.getCustomShopItem(guildId, Number(match[1])) : null;
  }

  saveButtonPanel(panel, buttons) {
    const tx = this.sqlite.transaction(() => {
      this.sqlite.prepare(`INSERT INTO button_panels (id, guild_id, channel_id, message_id, title, description, single_select, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(panel.id, panel.guildId, panel.channelId, panel.messageId, panel.title, panel.description || '', panel.singleSelect ? 1 : 0, panel.createdBy);
      const insert = this.sqlite.prepare(`INSERT INTO button_panel_buttons (custom_id, panel_id, label, action_type, action_value, style, row_index)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const button of buttons) {
        if (button.actionType === 'url') continue;
        insert.run(button.customId, panel.id, button.label, button.actionType, button.actionValue, button.style || 'Primary', button.rowIndex || 0);
      }
    });
    tx.immediate();
  }

  getPanelButton(customId) {
    return this.sqlite.prepare(`SELECT b.*, p.guild_id AS guildId, p.message_id AS messageId,
      p.channel_id AS channelId, p.single_select AS singleSelect, p.id AS panelId
      FROM button_panel_buttons b JOIN button_panels p ON p.id = b.panel_id WHERE b.custom_id = ?`)
      .get(customId) || null;
  }

  getPanelButtons(panelId) {
    return this.sqlite.prepare('SELECT * FROM button_panel_buttons WHERE panel_id = ? ORDER BY row_index, custom_id').all(panelId);
  }

  getLeaderboardCount(guildId) {
    return this.sqlite.prepare('SELECT COUNT(*) AS count FROM players WHERE guild_id = ?').get(guildId).count;
  }

  close() {
    if (this.sqlite?.open) this.sqlite.close();
  }
}

module.exports = FishingDatabase;
