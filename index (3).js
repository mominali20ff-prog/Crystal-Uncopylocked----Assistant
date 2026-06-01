import { Events, EmbedBuilder } from 'discord.js';
import { pool, getSettings } from '../db/index.js';

export const name = Events.GuildMemberAdd;

export async function execute(member) {
  // Autoroles
  const ar = await pool.query('SELECT role_id FROM autoroles WHERE guild_id=$1', [member.guild.id]);
  for (const r of ar.rows) {
    const role = member.guild.roles.cache.get(r.role_id);
    if (role) await member.roles.add(role).catch(() => {});
  }

  // Welcome
  const s = await getSettings(member.guild.id);
  if (s.welcome_channel && s.welcome_message) {
    const ch = member.guild.channels.cache.get(s.welcome_channel);
    if (ch) {
      const text = s.welcome_message
        .replaceAll('{user}', `<@${member.id}>`)
        .replaceAll('{server}', member.guild.name)
        .replaceAll('{count}', String(member.guild.memberCount));
      ch.send({ embeds: [new EmbedBuilder().setDescription(text).setColor(0x5865f2).setThumbnail(member.user.displayAvatarURL())] }).catch(() => {});
    }
  }

  // Log
  if (s.log_channel) {
    const ch = member.guild.channels.cache.get(s.log_channel);
    ch?.send({ embeds: [new EmbedBuilder().setColor(0x57f287).setAuthor({ name: 'Member Joined', iconURL: member.user.displayAvatarURL() })
      .setDescription(`${member} (${member.user.tag})`).setTimestamp()] }).catch(() => {});
  }
}
