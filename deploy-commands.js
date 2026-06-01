import { Events, AuditLogEvent, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import { pool, getSettings } from '../db/index.js';

const THRESHOLD = 3;          // actions
const WINDOW_MS = 10_000;     // within 10 seconds

async function isTrusted(guildId, userId, guild) {
  if (guild.ownerId === userId) return true;
  const owners = (process.env.OWNER_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (owners.includes(userId)) return true;
  const r = await pool.query('SELECT 1 FROM antinuke_trusted WHERE guild_id=$1 AND user_id=$2', [guildId, userId]);
  return r.rowCount > 0;
}

async function punish(guild, userId, reason) {
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return;
  // Strip all roles with dangerous perms
  const dangerous = [
    PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageGuild,
    PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.BanMembers, PermissionFlagsBits.KickMembers,
  ];
  const toRemove = member.roles.cache.filter(r => dangerous.some(p => r.permissions.has(p)) && r.editable);
  for (const r of toRemove.values()) await member.roles.remove(r, `[antinuke] ${reason}`).catch(() => {});
  await member.timeout(7 * 24 * 60 * 60 * 1000, `[antinuke] ${reason}`).catch(() => {});

  const s = await getSettings(guild.id);
  if (s.log_channel) {
    const ch = guild.channels.cache.get(s.log_channel);
    ch?.send({ embeds: [new EmbedBuilder().setColor(0xff0000).setTitle('🛡️ Antinuke Triggered')
      .setDescription(`**User:** ${member} (${member.id})\n**Reason:** ${reason}\n**Action:** roles stripped + 7d timeout`)
      .setTimestamp()] }).catch(() => {});
  }
}

async function track(guild, userId, action) {
  const now = Date.now();
  await pool.query('INSERT INTO antinuke_actions(guild_id,user_id,action,ts) VALUES($1,$2,$3,$4)', [guild.id, userId, action, now]);
  const r = await pool.query('SELECT COUNT(*)::int AS c FROM antinuke_actions WHERE guild_id=$1 AND user_id=$2 AND action=$3 AND ts > $4',
    [guild.id, userId, action, now - WINDOW_MS]);
  if (r.rows[0].c >= THRESHOLD) {
    await punish(guild, userId, `mass ${action} (${r.rows[0].c} in ${WINDOW_MS / 1000}s)`);
    await pool.query('DELETE FROM antinuke_actions WHERE guild_id=$1 AND user_id=$2', [guild.id, userId]);
  }
}

async function executorFromAudit(guild, type, targetId) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 5 });
    const entry = logs.entries.find(e => (e.target?.id ?? e.targetId) === targetId && Date.now() - e.createdTimestamp < 10_000);
    return entry?.executor?.id ?? null;
  } catch { return null; }
}

async function maybeAct(guild, type, targetId, actionName) {
  const s = await getSettings(guild.id);
  if (!s.antinuke_enabled) return;
  const uid = await executorFromAudit(guild, type, targetId);
  if (!uid) return;
  if (await isTrusted(guild.id, uid, guild)) return;
  await track(guild, uid, actionName);
}

export const name = Events.ClientReady;
export const once = true;

export function execute(_, client) {
  client.on(Events.ChannelDelete, (c) => maybeAct(c.guild, AuditLogEvent.ChannelDelete, c.id, 'channelDelete'));
  client.on(Events.ChannelCreate, (c) => maybeAct(c.guild, AuditLogEvent.ChannelCreate, c.id, 'channelCreate'));
  client.on(Events.GuildRoleDelete, (r) => maybeAct(r.guild, AuditLogEvent.RoleDelete, r.id, 'roleDelete'));
  client.on(Events.GuildRoleCreate, (r) => maybeAct(r.guild, AuditLogEvent.RoleCreate, r.id, 'roleCreate'));
  client.on(Events.GuildBanAdd, (b) => maybeAct(b.guild, AuditLogEvent.MemberBanAdd, b.user.id, 'ban'));
  client.on(Events.GuildMemberRemove, async (m) => {
    // detect kicks via audit log
    const uid = await executorFromAudit(m.guild, AuditLogEvent.MemberKick, m.id);
    if (!uid) return;
    const s = await getSettings(m.guild.id);
    if (!s.antinuke_enabled) return;
    if (await isTrusted(m.guild.id, uid, m.guild)) return;
    await track(m.guild, uid, 'kick');
  });
}
