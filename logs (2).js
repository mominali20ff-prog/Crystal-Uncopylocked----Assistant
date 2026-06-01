import { Events, ChannelType, PermissionFlagsBits } from 'discord.js';
import { pool, getSettings } from '../db/index.js';

export const name = Events.InteractionCreate;

export async function execute(interaction, client) {
  try {
    if (interaction.isChatInputCommand()) {
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd) return;
      return await cmd.execute(interaction);
    }

    if (interaction.isButton()) {
      const [kind, arg] = interaction.customId.split(':');

      if (kind === 'selfrole') {
        const role = interaction.guild.roles.cache.get(arg);
        if (!role) return interaction.reply({ content: '❌ Role missing', ephemeral: true });
        const has = interaction.member.roles.cache.has(role.id);
        if (has) await interaction.member.roles.remove(role);
        else await interaction.member.roles.add(role);
        return interaction.reply({ content: has ? `Removed ${role}` : `Added ${role}`, ephemeral: true });
      }

      if (kind === 'ticket' && arg === 'open') {
        const s = await getSettings(interaction.guildId);
        if (!s.ticket_category) return interaction.reply({ content: '❌ Tickets not configured', ephemeral: true });
        const existing = await pool.query('SELECT channel_id FROM tickets WHERE guild_id=$1 AND user_id=$2', [interaction.guildId, interaction.user.id]);
        if (existing.rows[0]) return interaction.reply({ content: `❌ You already have a ticket: <#${existing.rows[0].channel_id}>`, ephemeral: true });
        await interaction.deferReply({ ephemeral: true });
        const ch = await interaction.guild.channels.create({
          name: `ticket-${interaction.user.username}`.slice(0, 90),
          type: ChannelType.GuildText,
          parent: s.ticket_category,
          permissionOverwrites: [
            { id: interaction.guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
            { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
            { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] },
          ],
        });
        await pool.query('INSERT INTO tickets(channel_id,guild_id,user_id,created_at) VALUES($1,$2,$3,$4)',
          [ch.id, interaction.guildId, interaction.user.id, Date.now()]);
        await ch.send({ content: `${interaction.user} — staff will be with you shortly. Use \`/ticket close\` to close.` });
        return interaction.editReply({ content: `✅ Created ${ch}` });
      }
    }
  } catch (e) {
    console.error('[interaction]', e);
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred)
      interaction.reply({ content: '❌ Error', ephemeral: true }).catch(() => {});
  }
}
