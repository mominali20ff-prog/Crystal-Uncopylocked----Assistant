import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { updateSettings } from '../db/index.js';

export const data = new SlashCommandBuilder()
  .setName('welcome')
  .setDescription('Configure welcome messages')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(s => s.setName('set').setDescription('Set welcome channel/message')
    .addChannelOption(o => o.setName('channel').setDescription('Channel').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Use {user} {server} {count}').setRequired(true)))
  .addSubcommand(s => s.setName('disable').setDescription('Disable welcome'));

export async function execute(i) {
  const sub = i.options.getSubcommand();
  if (sub === 'set') {
    const ch = i.options.getChannel('channel');
    const msg = i.options.getString('message');
    await updateSettings(i.guildId, { welcome_channel: ch.id, welcome_message: msg });
    return i.reply({ content: `✅ Welcome set in ${ch}`, ephemeral: true });
  }
  await updateSettings(i.guildId, { welcome_channel: null, welcome_message: null });
  return i.reply({ content: '✅ Welcome disabled', ephemeral: true });
}
