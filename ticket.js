import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { updateSettings } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('logs')
  .setDescription('Configure server logs')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(s => s.setName('set').setDescription('Set log channel')
    .addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true)))
  .addSubcommand(s => s.setName('disable').setDescription('Disable logs'));

export async function execute(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'set') {
    const ch = i.options.getChannel('channel');
    await updateSettings(i.guildId, { log_channel: ch.id });
    return i.reply({ content: `✅ Logs → ${ch}`, ephemeral: true });
  }
  await updateSettings(i.guildId, { log_channel: null });
  return i.reply({ content: '✅ Logs disabled', ephemeral: true });
}
