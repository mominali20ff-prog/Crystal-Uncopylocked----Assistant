import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { updateSettings, pool } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('antinuke')
  .setDescription('Anti-nuke protection')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand(s => s.setName('enable').setDescription('Enable antinuke'))
  .addSubcommand(s => s.setName('disable').setDescription('Disable antinuke'))
  .addSubcommand(s => s.setName('trust').setDescription('Add trusted user')
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
  .addSubcommand(s => s.setName('untrust').setDescription('Remove trusted user')
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
  .addSubcommand(s => s.setName('status').setDescription('Show status'));

export async function execute(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'enable') { await updateSettings(i.guildId, { antinuke_enabled: true }); return i.reply({ content: '🛡️ Enabled', ephemeral: true }); }
  if (sub === 'disable') { await updateSettings(i.guildId, { antinuke_enabled: false }); return i.reply({ content: '⚠️ Disabled', ephemeral: true }); }
  if (sub === 'trust') {
    const u = i.options.getUser('user');
    await pool.query('INSERT INTO antinuke_trusted(guild_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [i.guildId, u.id]);
    return i.reply({ content: `✅ Trusted ${u}`, ephemeral: true });
  }
  if (sub === 'untrust') {
    const u = i.options.getUser('user');
    await pool.query('DELETE FROM antinuke_trusted WHERE guild_id=$1 AND user_id=$2', [i.guildId, u.id]);
    return i.reply({ content: `✅ Untrusted ${u}`, ephemeral: true });
  }
  const t = await pool.query('SELECT user_id FROM antinuke_trusted WHERE guild_id=$1', [i.guildId]);
  return i.reply({ content: `Trusted: ${t.rows.length ? t.rows.map(r => `<@${r.user_id}>`).join(', ') : 'none'}`, ephemeral: true });
}
