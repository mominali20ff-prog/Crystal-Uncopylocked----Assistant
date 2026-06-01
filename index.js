import { Events, EmbedBuilder } from 'discord.js';
import { pool, getSettings } from '../db/index.js';

export const name = Events.MessageCreate;

export async function execute(message) {
  if (!message.guild || message.author.bot) return;

  const now = Date.now();
  const r = await pool.query('SELECT xp,level,last_msg FROM levels WHERE guild_id=$1 AND user_id=$2',
    [message.guildId, message.author.id]);
  const row = r.rows[0] ?? { xp: 0, level: 0, last_msg: 0 };
  if (now - Number(row.last_msg) < 60_000) return; // 1 min cooldown

  const gain = 15 + Math.floor(Math.random() * 11);
  let xp = Number(row.xp) + gain;
  let level = row.level;
  const need = 5 * (level ** 2) + 50 * level + 100;
  let leveled = false;
  if (xp >= need) { xp -= need; level += 1; leveled = true; }

  await pool.query(
    `INSERT INTO levels(guild_id,user_id,xp,level,last_msg) VALUES($1,$2,$3,$4,$5)
     ON CONFLICT (guild_id,user_id) DO UPDATE SET xp=$3, level=$4, last_msg=$5`,
    [message.guildId, message.author.id, xp, level, now]
  );

  if (leveled) {
    const embed = new EmbedBuilder().setColor(0x57f287)
      .setDescription(`🎉 ${message.author} reached **Level ${level}**!`);
    message.channel.send({ embeds: [embed] }).catch(() => {});
  }
}
