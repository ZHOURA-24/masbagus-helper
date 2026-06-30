const { ChannelType } = require('discord.js');
const { ownerIdFromTopic } = require('./tickets');

/**
 * Checks all ticket channels in all guilds and sends reminders if needed.
 */
async function checkReminders(client) {
  console.log('[Reminder Cron] Running hourly ticket check...');
  const now = Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  for (const guild of client.guilds.cache.values()) {
    try {
      // Fetch all channels in the guild to make sure cache is current
      const channels = await guild.channels.fetch();
      const ticketChannels = channels.filter(
        (c) => c.type === ChannelType.GuildText && ownerIdFromTopic(c.topic) !== null
      );

      for (const channel of ticketChannels.values()) {
        const ownerId = ownerIdFromTopic(channel.topic);
        if (!ownerId) continue;

        // Fetch the last 10 messages in the channel
        let messages;
        try {
          messages = await channel.messages.fetch({ limit: 10 });
        } catch (err) {
          console.error(`[Reminder Cron] Failed to fetch messages for channel ${channel.id}:`, err);
          continue;
        }

        // Filter out system messages and any bot reminder messages
        const realMessages = messages.filter((msg) => {
          if (msg.system) return false;
          const isBot = msg.author.id === client.user.id;
          const isReminder =
            msg.content.includes('Ticket Reminder') || msg.content.includes('Staff Reminder');
          return !(isBot && isReminder);
        });

        if (realMessages.size === 0) continue;

        const lastRealMessage = realMessages.first();
        const timeSinceLastReply = now - lastRealMessage.createdTimestamp;

        if (timeSinceLastReply >= ONE_DAY_MS) {
          // Check if a reminder has already been sent after the last real message
          const hasBeenReminded = messages.some(
            (msg) =>
              msg.author.id === client.user.id &&
              msg.createdTimestamp > lastRealMessage.createdTimestamp &&
              (msg.content.includes('Ticket Reminder') || msg.content.includes('Staff Reminder'))
          );

          if (hasBeenReminded) {
            // Already reminded for the current turn, wait for a new message
            continue;
          }

          const isLastReplyFromOwner = lastRealMessage.author.id === ownerId;

          if (isLastReplyFromOwner) {
            // Last reply was from the ticket creator -> Remind Staff
            try {
              await channel.send({
                content: `⚠️ **Staff Reminder**\nIt has been over 24 hours since the ticket creator (<@${ownerId}>) last replied. Staff, please look into this ticket when you are available!`,
              });
              console.log(`[Reminder Cron] Sent staff reminder in #${channel.name}`);
            } catch (err) {
              console.error(`[Reminder Cron] Failed to send staff reminder in #${channel.name}:`, err);
            }
          } else {
            // Last reply was from staff -> Remind Ticket Creator
            try {
              await channel.send({
                content: `🔔 **Ticket Reminder**\nHey <@${ownerId}>, it has been over 24 hours since our last reply. Do you still need help? If your issue is resolved, please close the ticket. Otherwise, let us know how we can assist you!`,
              });
              console.log(`[Reminder Cron] Sent creator reminder in #${channel.name}`);
            } catch (err) {
              console.error(`[Reminder Cron] Failed to send creator reminder in #${channel.name}:`, err);
            }
          }
        }
      }
    } catch (err) {
      console.error(`[Reminder Cron] Error processing guild ${guild.id}:`, err);
    }
  }
}

/**
 * Starts the reminder cron job.
 */
function startReminderCron(client) {
  // Run 10 seconds after startup to let the client cache load fully
  setTimeout(() => {
    checkReminders(client).catch(console.error);
  }, 10000);

  // Run every hour
  setInterval(() => {
    checkReminders(client).catch(console.error);
  }, 60 * 60 * 1000);
}

module.exports = { startReminderCron };
