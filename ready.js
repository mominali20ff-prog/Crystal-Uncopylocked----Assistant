import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { pool } from '../db/index.js';

export const data = new SlashCommandBuilder().setName('leaderboard').setDescription('Top 10 in this server');

export async function execute(i) {
  const r = await pool.query('SELECT user_id,xp,level FROM levels WHERE guild_id=$1 ORDER BY level DESC, xp DESC LIMIT 10', [i.guildId]);
  if (!r.rows.length) return i.reply('No data yet.');
  const lines = r.rows.map((row, idx) => `**${idx + 1}.** <@${row.user_id}> — Lvl ${row.level} (${row.xp} XP)`);
  return i.reply({ embeds: [new EmbedBuilder().setTitle('🏆 Leaderboard').setDescription(lines.join('\n')).setColor(0xffd700)] });
}
