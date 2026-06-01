import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import fetch from 'node-fetch';
import { pool } from '../db/index.js';

const WORDS = ['apple','tiger','river','cloud','mango','quartz','willow','bronze','copper','silver','golden','crimson','azure','swift','brave','noble','shadow','crystal','phoenix','dragon'];
function code() { return Array.from({length: 4}, () => WORDS[Math.floor(Math.random()*WORDS.length)]).join('-'); }

async function getRoblox(username) {
  const r = await fetch('https://users.roblox.com/v1/usernames/users', {
    method: 'POST', headers: {'content-type':'application/json'},
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
  });
  const j = await r.json();
  return j.data?.[0]; // {id, name, displayName}
}
async function getDescription(id) {
  const r = await fetch(`https://users.roblox.com/v1/users/${id}`);
  const j = await r.json();
  return j.description ?? '';
}

export const data = new SlashCommandBuilder()
  .setName('verify')
  .setDescription('Verify your Roblox account')
  .addSubcommand(s => s.setName('start').setDescription('Begin verification')
    .addStringOption(o => o.setName('username').setDescription('Roblox username').setRequired(true)))
  .addSubcommand(s => s.setName('check').setDescription('Confirm after pasting the code in your Roblox profile description'))
  .addSubcommand(s => s.setName('whois').setDescription('Look up a verified user')
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)));

export async function execute(i) {
  const sub = i.options.getSubcommand();

  if (sub === 'start') {
    const username = i.options.getString('username');
    const ru = await getRoblox(username);
    if (!ru) return i.reply({ content: `❌ Roblox user \`${username}\` not found`, ephemeral: true });
    const c = code();
    await pool.query(
      `INSERT INTO roblox_pending(user_id,roblox_username,code,created_at) VALUES($1,$2,$3,$4)
       ON CONFLICT (user_id) DO UPDATE SET roblox_username=$2, code=$3, created_at=$4`,
      [i.user.id, ru.name, c, Date.now()]
    );
    const embed = new EmbedBuilder().setTitle('🔗 Roblox Verification').setColor(0x00a2ff)
      .setDescription(`**1.** Go to https://www.roblox.com/my/account → About → Description\n**2.** Paste this code:\n\`\`\`${c}\`\`\`\n**3.** Save, then run \`/verify check\``);
    return i.reply({ embeds: [embed], ephemeral: true });
  }

  if (sub === 'check') {
    const p = (await pool.query('SELECT * FROM roblox_pending WHERE user_id=$1', [i.user.id])).rows[0];
    if (!p) return i.reply({ content: '❌ Run `/verify start` first', ephemeral: true });
    const ru = await getRoblox(p.roblox_username);
    if (!ru) return i.reply({ content: '❌ Roblox user vanished', ephemeral: true });
    const desc = await getDescription(ru.id);
    if (!desc.includes(p.code)) return i.reply({ content: '❌ Code not found in your Roblox description. Did you save?', ephemeral: true });
    await pool.query(
      `INSERT INTO roblox_verified(user_id,roblox_id,roblox_username,verified_at) VALUES($1,$2,$3,$4)
       ON CONFLICT (user_id) DO UPDATE SET roblox_id=$2, roblox_username=$3, verified_at=$4`,
      [i.user.id, String(ru.id), ru.name, Date.now()]
    );
    await pool.query('DELETE FROM roblox_pending WHERE user_id=$1', [i.user.id]);
    try { await i.member.setNickname(ru.name).catch(() => {}); } catch {}
    return i.reply({ content: `✅ Verified as **${ru.name}** (ID: ${ru.id})`, ephemeral: true });
  }

  if (sub === 'whois') {
    const u = i.options.getUser('user');
    const v = (await pool.query('SELECT * FROM roblox_verified WHERE user_id=$1', [u.id])).rows[0];
    if (!v) return i.reply({ content: `${u} is not verified`, ephemeral: true });
    return i.reply({ content: `${u} → [${v.roblox_username}](https://roblox.com/users/${v.roblox_id}/profile) (ID: ${v.roblox_id})`, ephemeral: true });
  }
}
