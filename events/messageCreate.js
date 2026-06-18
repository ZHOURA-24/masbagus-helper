const { EmbedBuilder } = require('discord.js');
const config = require('../config');
const { getConfig } = require('../lib/api');

module.exports = {
  name: 'messageCreate',
  async execute(message) {
    const TIMEOUT_DURATION = config.honeypotTimeoutMs;

    // Honeypot + log channels come from the backend config (set via /setconfig),
    // falling back to the hardcoded config.js values if the API has none.
    let HONEYPOT_CHANNEL_ID = config.channels.honeypot;
    let LOG_CHANNEL_ID = config.channels.log;
    if (message.guild && !message.author.bot) {
      try {
        const cfg = await getConfig(message.guild.id);
        if (cfg.honeypot_channel_id) HONEYPOT_CHANNEL_ID = cfg.honeypot_channel_id;
        if (cfg.honeypot_log_channel_id) LOG_CHANNEL_ID = cfg.honeypot_log_channel_id;
      } catch {
        /* keep config.js fallback */
      }
    }

    if (message.channelId === HONEYPOT_CHANNEL_ID && !message.author.bot) {
      try {
        await message.delete();
      } catch (err) {
        console.error('Failed to delete honeypot message:', err);
      }

      let timedOut = false;
      let errorMsg = null;
      if (message.member) {
        try {
          await message.member.timeout(TIMEOUT_DURATION, 'Triggered honeypot channel');
          timedOut = true;
        } catch (err) {
          errorMsg = err.message;
          console.error(`Failed to timeout user ${message.author.tag}:`, err);
        }
      } else {
        errorMsg = 'Member object not found';
      }

      try {
        const logChannel = message.guild.channels.cache.get(LOG_CHANNEL_ID);
        if (logChannel) {
          const embed = new EmbedBuilder()
            .setTitle('🚨 Honeypot Triggered')
            .setColor('#FF0000')
            .setDescription(`A user triggered the honeypot channel (<#${HONEYPOT_CHANNEL_ID}>).`)
            .addFields(
              { name: 'User', value: `${message.author.tag} (<@${message.author.id}>)` },
              { name: 'User ID', value: message.author.id },
              { name: 'Action Taken', value: timedOut ? 'Timed out for 28 days' : `Timeout failed: ${errorMsg}` },
              { name: 'Message Content', value: message.content || '*No text content*' }
            )
            .setTimestamp();

          await logChannel.send({ embeds: [embed] });
        } else {
          console.error('Honeypot log channel not found in cache.');
        }
      } catch (err) {
        console.error('Failed to send honeypot log:', err);
      }

      return;
    }

    let urlRegex = new RegExp(
      /https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)/
    );
    let codeRegex = new RegExp('```', 'g');
    const SHARING_CHANNELS = config.channels.sharing;
    if (SHARING_CHANNELS.includes(message.channelId) && !message.author.bot) {
      if (
        !urlRegex.test(message.content) &&
        message.attachments.size === 0 &&
        !codeRegex.test(message.content)
      ) {
        setTimeout(() => message.delete(), 5000);
        message
          .reply(
            `<@${message.author.id}> mohon menggunakan channel sesuai tempatnya. <#684931531751292939>\nJika ingin bertanya atau request silahkan ke <#825798640580689961>.`
          )
          .then((msg) => setTimeout(() => msg.delete(), 5000));
      }
    }
    const TAKEROLE = config.channels.takeRole;
    if (TAKEROLE.includes(message.channelId) && !message.author.bot) {
      if (
        message.content.toLowerCase() == 'english' ||
        message.content.toLowerCase() == 'indonesia'
      ) {
        setTimeout(() => message.delete(), 15000);
        if (message.content.toLowerCase() == 'english') {
          let role = await message.guild.roles.cache.find(
            (role) => role.name === config.roles.english
          );
          message.member.roles.add(role);
        } else if (message.content.toLowerCase() == 'indonesia') {
          let role = message.guild.roles.cache.find(
            (role) => role.name === config.roles.indonesia
          );
          message.member.roles.add(role);
        }
        message
          .reply(
            `Thanks <@${message.author.id}> for taking your role! Feel free to browse the discord!`
          )
          .then((msg) => setTimeout(() => msg.delete(), 10000));
      } else {
        setTimeout(() => message.delete(), 5000);
        message
          .reply(
            `<@${message.author.id}> invalid input! Please type either **english** or **indonesia**!`
          )
          .then((msg) => setTimeout(() => msg.delete(), 10000));
      }
    }
  },
};
