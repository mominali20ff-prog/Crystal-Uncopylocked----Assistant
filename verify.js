import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { pool } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('rank')
  .setDescription('Show your level')
  .addUserOption(o => o.setName('user').setDescription('User').setRequired(false));

export async function execute(i) {
  const u = i.options.getUser('user') ?? i.user;
  const r = await pool.query('SELECT xp,level FROM levels WHERE guild_id=$1 AND user_id=$2', [i.guildId, u.id]);
  const { xp = 0, level = 0 } = r.rows[0] ?? {};
  const need = 5 * (level ** 2) + 50 * level + 100;
  const embed = new EmbedBuilder().setAuthor({ name: u.tag, iconURL: u.displayAvatarURL() })
    .setColor(0x5865f2)
    .addFields({ name: 'Level', value: `${level}`, inline: true }, { name: 'XP', value: `${xp}/${need}`, inline: true });
  return i.reply({ embeds: [embed] });
}
