const { MessageEmbed } = require('discord.js');

module.exports = {
  name: 'messageCreate',
  async execute(message) {
    const HONEYPOT_CHANNEL_ID = '1506584557460389888';
    const LOG_CHANNEL_ID = '694946864948314222';
    const TIMEOUT_DURATION = 28 * 24 * 60 * 60 * 1000; // 28 days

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
          const embed = new MessageEmbed()
            .setTitle('🚨 Honeypot Triggered')
            .setColor('#FF0000')
            .setDescription(`A user triggered the honeypot channel (<#${HONEYPOT_CHANNEL_ID}>).`)
            .addField('User', `${message.author.tag} (<@${message.author.id}>)`)
            .addField('User ID', message.author.id)
            .addField('Action Taken', timedOut ? 'Timed out for 28 days' : `Timeout failed: ${errorMsg}`)
            .addField('Message Content', message.content || '*No text content*')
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
    const SHARING_CHANNELS = [
      '690042077303930894',
      '968721545054810152',
      '817182866252234762',
      '817183333149573171',
      '817205303170695208',
      '835011845072224256',
      '821591833662324736',
      '954264028572688404',
    ];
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
    const TAKEROLE = ['833603821149224980'];
    if (TAKEROLE.includes(message.channelId) && !message.author.bot) {
      if (
        message.content.toLowerCase() == 'english' ||
        message.content.toLowerCase() == 'indonesia'
      ) {
        setTimeout(() => message.delete(), 15000);
        if (message.content.toLowerCase() == 'english') {
          let role = await message.guild.roles.cache.find(
            (role) => role.name === 'English'
          );
          message.member.roles.add(role);
        } else if (message.content.toLowerCase() == 'indonesia') {
          let role = message.guild.roles.cache.find(
            (role) => role.name === 'Indonesia'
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
