import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { pool } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('autorole')
  .setDescription('Auto-assign roles when members join')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addSubcommand(s => s.setName('add').setDescription('Add an autorole')
    .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
  .addSubcommand(s => s.setName('remove').setDescription('Remove an autorole')
    .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
  .addSubcommand(s => s.setName('list').setDescription('List autoroles'));

export async function execute(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const role = i.options.getRole('role');
    await pool.query('INSERT INTO autoroles(guild_id,role_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [i.guildId, role.id]);
    return i.reply({ content: `✅ Added ${role}`, ephemeral: true });
  }
  if (sub === 'remove') {
    const role = i.options.getRole('role');
    await pool.query('DELETE FROM autoroles WHERE guild_id=$1 AND role_id=$2', [i.guildId, role.id]);
    return i.reply({ content: `✅ Removed ${role}`, ephemeral: true });
  }
  const r = await pool.query('SELECT role_id FROM autoroles WHERE guild_id=$1', [i.guildId]);
  return i.reply({ content: r.rows.length ? r.rows.map(x => `<@&${x.role_id}>`).join(', ') : 'None', ephemeral: true });
}
