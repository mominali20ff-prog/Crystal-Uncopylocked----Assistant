import pg from 'pg';
const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('railway') || process.env.DATABASE_URL?.includes('sslmode=require')
    ? { rejectUnauthorized: false }
    : false,
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS guild_settings (
      guild_id TEXT PRIMARY KEY,
      welcome_channel TEXT,
      welcome_message TEXT,
      log_channel TEXT,
      ticket_category TEXT,
      ticket_log_channel TEXT,
      antinuke_enabled BOOLEAN DEFAULT TRUE
    );
    CREATE TABLE IF NOT EXISTS levels (
      guild_id TEXT,
      user_id TEXT,
      xp BIGINT DEFAULT 0,
      level INT DEFAULT 0,
      last_msg BIGINT DEFAULT 0,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS autoroles (
      guild_id TEXT,
      role_id TEXT,
      PRIMARY KEY (guild_id, role_id)
    );
    CREATE TABLE IF NOT EXISTS selfroles (
      message_id TEXT PRIMARY KEY,
      guild_id TEXT,
      channel_id TEXT,
      roles JSONB
    );
    CREATE TABLE IF NOT EXISTS tickets (
      channel_id TEXT PRIMARY KEY,
      guild_id TEXT,
      user_id TEXT,
      created_at BIGINT
    );
    CREATE TABLE IF NOT EXISTS antinuke_trusted (
      guild_id TEXT,
      user_id TEXT,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS antinuke_actions (
      guild_id TEXT,
      user_id TEXT,
      action TEXT,
      ts BIGINT
    );
    CREATE INDEX IF NOT EXISTS antinuke_actions_idx ON antinuke_actions(guild_id, user_id, ts);
    CREATE TABLE IF NOT EXISTS roblox_pending (
      user_id TEXT PRIMARY KEY,
      roblox_username TEXT,
      code TEXT,
      created_at BIGINT
    );
    CREATE TABLE IF NOT EXISTS roblox_verified (
      user_id TEXT PRIMARY KEY,
      roblox_id TEXT,
      roblox_username TEXT,
      verified_at BIGINT
    );
  `);
}

export async function getSettings(guildId) {
  const r = await pool.query('SELECT * FROM guild_settings WHERE guild_id=$1', [guildId]);
  if (r.rows[0]) return r.rows[0];
  await pool.query('INSERT INTO guild_settings(guild_id) VALUES($1) ON CONFLICT DO NOTHING', [guildId]);
  return (await pool.query('SELECT * FROM guild_settings WHERE guild_id=$1', [guildId])).rows[0];
}

export async function updateSettings(guildId, patch) {
  await getSettings(guildId);
  const keys = Object.keys(patch);
  if (!keys.length) return;
  const sets = keys.map((k, i) => `${k}=$${i + 2}`).join(', ');
  await pool.query(`UPDATE guild_settings SET ${sets} WHERE guild_id=$1`, [guildId, ...keys.map(k => patch[k])]);
}
