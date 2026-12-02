require('dotenv').config();
const { REST, Routes, EmbedBuilder, ActivityType } = require('discord.js');
const config = require('../config');
const { startReminderCron } = require('../lib/ticketReminder');
const { initGiveawayCron } = require('../utils/giveaway');


// Register slash commands. In production: once globally. Otherwise: to every
// guild the bot is currently in (instant availability, no fixed GUILD_ID needed).
async function registerCommands(client, commands) {
  const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
  const CLIENT_ID = client.user.id;

  if (process.env.ENV === 'production') {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log('Successfully registered commands globally.');
    return;
  }

  const guildIds = [...client.guilds.cache.keys()];
  for (const gid of guildIds) {
    try {
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, gid), { body: commands });
    } catch (err) {
      console.error(`Failed to register commands in guild ${gid}:`, err);
    }
  }
  console.log(`Successfully registered commands in ${guildIds.length} guild(s).`);
}

// Post + pin the honeypot warning in any guild that has the configured honeypot
// channel (channel IDs are globally unique, so this matches the right guild only).
async function postHoneypotWarning(client) {
  const honeypotId = config.channels.honeypot;
  for (const guild of client.guilds.cache.values()) {
    try {
      const channel = await guild.channels.fetch(honeypotId).catch(() => null);
      if (!channel || !channel.isTextBased()) continue;

      const messages = await channel.messages.fetch({ limit: 50 });
      const hasWarning = messages.some(
        (msg) =>
          msg.author.id === client.user.id &&
          msg.embeds.some((emb) => emb.description && emb.description.includes('JANGAN CHAT DI SINI'))
      );
      if (hasWarning) continue;

      const warningMsg = await channel.send({
        embeds: [
          new EmbedBuilder()
            .setTitle('⚠️ SALURAN KHUSUS BOT / BOT ONLY CHANNEL ⚠️')
            .setColor('#FFCC00')
            .setDescription(
              '**JANGAN CHAT DI SINI!**\n\n' +
                'Ini adalah saluran jebakan untuk mendeteksi bot spam. ' +
                'Setiap pesan yang dikirim di channel ini oleh pengguna biasa akan mengakibatkan **akun Anda di-timeout secara otomatis**.\n\n' +
                '--- \n\n' +
                '**DO NOT CHAT HERE!**\n\n' +
                'Any message sent here by a regular user will result in an **automatic account timeout**.'
            )
            .setFooter({ text: 'Masbagus Safety System' }),
        ],
      });
      await warningMsg.pin().catch(console.error);
      console.log(`Honeypot warning message posted and pinned in guild ${guild.id}.`);
    } catch (err) {
      console.error(`Failed to setup honeypot warning in guild ${guild.id}:`, err);
    }
  }
}

// Rotating presence messages.
const PRESENCES = [
  { name: 'Supporting Indonesian Creators', type: ActivityType.Watching },
  { name: 'Visit masbagus.id', type: ActivityType.Playing },
];
let presenceIndex = 0;

function rotatePresence(client) {
  const activity = PRESENCES[presenceIndex % PRESENCES.length];
  presenceIndex += 1;
  client.user.setPresence({ activities: [activity], status: 'online' });
}

module.exports = {
  name: 'clientReady',
  once: true,
  async execute(client, commands) {
    await registerCommands(client, commands);
    await postHoneypotWarning(client);
    rotatePresence(client);
    // 15s avoids the gateway presence-update rate limit (~5/min).
    setInterval(() => rotatePresence(client), 15000);
    startReminderCron(client);
    initGiveawayCron(client);
  },
};

