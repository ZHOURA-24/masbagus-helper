require('dotenv').config();
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v9');
const { MessageEmbed } = require('discord.js');

module.exports = {
  name: 'ready',
  once: true,
  execute(client, commands) {
    const CLIENT_ID = client.user.id;

    // Send honeypot warning message if not already present
    (async () => {
      try {
        const guild = await client.guilds.fetch(process.env.GUILD_ID);
        const HONEYPOT_CHANNEL_ID = '1506584557460389888';
        const channel = await guild.channels.fetch(HONEYPOT_CHANNEL_ID).catch(() => null);

        if (channel && channel.isText()) {
          const messages = await channel.messages.fetch({ limit: 50 });
          const hasWarning = messages.some(
            (msg) => msg.author.id === client.user.id && msg.embeds.some(emb => emb.description && emb.description.includes('JANGAN CHAT DI SINI'))
          );

          if (!hasWarning) {
            const warningMsg = await channel.send({
              embeds: [
                new MessageEmbed()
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
                  .setFooter('Masbagus Safety System'),
              ],
            });
            await warningMsg.pin().catch(console.error);
            console.log('Honeypot warning message posted and pinned.');
          }
        }
      } catch (err) {
        console.error('Failed to setup honeypot warning placeholder:', err);
      }
    })();

    const rest = new REST({
      version: '9',
    }).setToken(process.env.TOKEN);

    setInterval(() => {
      client.guilds.fetch(process.env.GUILD_ID).then((guild) => {
        client.user.setPresence({
          activities: [
            { name: `${guild.memberCount} members`, type: 'WATCHING' },
          ],
          status: 'online',
        });
      });
    }, 10000);

    (async () => {
      try {
        if (process.env.ENV === 'production') {
          await rest.put(Routes.applicationCommands(CLIENT_ID), {
            body: commands,
          });
          console.log('Successfully registered commands globally.');
        } else {
          await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, process.env.GUILD_ID),
            {
              body: commands,
            }
          );
          console.log('Successfully registered commands locally.');
        }
      } catch (err) {
        if (err) console.error(err);
      }
    })();
  },
};
