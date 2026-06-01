import { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ChannelType } from 'discord.js';
import { updateSettings, pool } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('Ticket system')
  .addSubcommand(s => s.setName('setup').setDescription('Post the ticket panel')
    .addChannelOption(o => o.setName('category').setDescription('Category for tickets').setRequired(true).addChannelTypes(ChannelType.GuildCategory))
    .addChannelOption(o => o.setName('log').setDescription('Log channel').setRequired(false)))
  .addSubcommand(s => s.setName('close').setDescription('Close current ticket'))
  .addSubcommand(s => s.setName('add').setDescription('Add user to ticket').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
  .addSubcommand(s => s.setName('remove').setDescription('Remove user from ticket').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
  .setDefaultMemberPermissions(null);

export async function execute(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'setup') {
    if (!i.memberPermissions.has(PermissionFlagsBits.ManageGuild))
      return i.reply({ content: '❌ Need Manage Server', ephemeral: true });
    const cat = i.options.getChannel('category');
    const log = i.options.getChannel('log');
    await updateSettings(i.guildId, { ticket_category: cat.id, ticket_log_channel: log?.id ?? null });
    const embed = new EmbedBuilder().setTitle('🎫 Support Tickets').setDescription('Click below to open a ticket.').setColor(0x5865f2);
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket:open').setLabel('Open Ticket').setEmoji('🎫').setStyle(ButtonStyle.Primary)
    );
    await i.channel.send({ embeds: [embed], components: [row] });
    return i.reply({ content: '✅ Panel posted', ephemeral: true });
  }

  const t = await pool.query('SELECT * FROM tickets WHERE channel_id=$1', [i.channelId]);
  if (!t.rows[0]) return i.reply({ content: '❌ Not a ticket channel', ephemeral: true });

  if (sub === 'close') {
    await i.reply('🔒 Closing ticket in 5s…');
    await pool.query('DELETE FROM tickets WHERE channel_id=$1', [i.channelId]);
    setTimeout(() => i.channel.delete().catch(() => {}), 5000);
    return;
  }
  if (sub === 'add') {
    const u = i.options.getUser('user');
    await i.channel.permissionOverwrites.edit(u.id, { ViewChannel: true, SendMessages: true });
    return i.reply(`✅ Added ${u}`);
  }
  if (sub === 'remove') {
    const u = i.options.getUser('user');
    await i.channel.permissionOverwrites.edit(u.id, { ViewChannel: false });
    return i.reply(`✅ Removed ${u}`);
  }
}
