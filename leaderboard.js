import { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { pool } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('selfrole')
  .setDescription('Create a self-role button panel')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addStringOption(o => o.setName('title').setDescription('Panel title').setRequired(true))
  .addStringOption(o => o.setName('roles').setDescription('Comma-separated role mentions or IDs').setRequired(true));

export async function execute(i) {
  const title = i.options.getString('title');
  const raw = i.options.getString('roles');
  const ids = [...raw.matchAll(/\d{17,20}/g)].map(m => m[0]);
  const roles = ids.map(id => i.guild.roles.cache.get(id)).filter(Boolean);
  if (!roles.length) return i.reply({ content: '❌ No valid roles', ephemeral: true });

  const embed = new EmbedBuilder().setTitle(title).setDescription(roles.map(r => `• ${r}`).join('\n')).setColor(0x5865f2);
  const rows = [];
  for (let x = 0; x < roles.length; x += 5) {
    const row = new ActionRowBuilder().addComponents(
      roles.slice(x, x + 5).map(r => new ButtonBuilder().setCustomId(`selfrole:${r.id}`).setLabel(r.name).setStyle(ButtonStyle.Secondary))
    );
    rows.push(row);
  }
  const msg = await i.channel.send({ embeds: [embed], components: rows });
  await pool.query('INSERT INTO selfroles(message_id,guild_id,channel_id,roles) VALUES($1,$2,$3,$4)',
    [msg.id, i.guildId, i.channelId, JSON.stringify(roles.map(r => r.id))]);
  return i.reply({ content: '✅ Panel created', ephemeral: true });
}
