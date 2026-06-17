// Ticket lifecycle: button on the support panel creates a private text channel;
// a Close button deletes it. No categories (per requirements).
const {
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');
const { getConfig } = require('./api');
const { buildTranscript, toAttachment } = require('./transcript');

const CREATE_BTN = 'ticket:create';
const CLOSE_BTN = 'ticket:close';

// Default DM sent to the ticket owner on close (owner can override via /setclosemsg).
const DEFAULT_CLOSE_DM =
  'Your ticket has been closed — the full transcript is attached.\n\n' +
  'We would love your feedback! Please use the `/testimonial` command in the server to leave a review.';

function topicFor(userId) {
  return `ticket:${userId}`;
}

function ownerIdFromTopic(topic) {
  return topic && topic.startsWith('ticket:') ? topic.slice('ticket:'.length) : null;
}

async function handleCreate(interaction) {
  await interaction.deferReply({ ephemeral: true });
  const { guild, user } = interaction;

  // One open ticket per user.
  const existing = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && c.topic === topicFor(user.id)
  );
  if (existing) {
    return interaction.editReply(`You already have an open ticket: ${existing}.`);
  }

  // Pull guild config (best-effort): opening message + ticket category.
  let openMessage = 'A staff member will be with you shortly.';
  let ticketCategoryId = '';
  try {
    const config = await getConfig(guild.id);
    if (config.ticket_open_message) openMessage = config.ticket_open_message;
    ticketCategoryId = config.ticket_category_id || '';
  } catch {
    /* keep defaults */
  }

  // Optional category: put new tickets under it if the owner set one and it
  // still exists; otherwise leave at the top (default behaviour).
  let parent;
  if (ticketCategoryId) {
    const cat = guild.channels.cache.get(ticketCategoryId);
    if (cat && cat.type === ChannelType.GuildCategory) parent = cat.id;
  }

  let channel;
  try {
    channel = await guild.channels.create({
      name: `ticket-${(user.username || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user'}`,
      type: ChannelType.GuildText,
      topic: topicFor(user.id),
      parent,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
        {
          id: interaction.client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
          ],
        },
      ],
    });
  } catch (err) {
    console.error('Failed to create ticket channel:', err);
    return interaction.editReply(
      '❌ Could not create the ticket. The bot needs the **Manage Channels** permission.'
    );
  }

  const closeRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CLOSE_BTN)
      .setLabel('Close ticket')
      .setStyle(ButtonStyle.Danger)
      .setEmoji('🔒')
  );
  await channel.send({ content: `${user}`, embeds: [
    new EmbedBuilder().setColor('#5865F2').setDescription(openMessage),
  ], components: [closeRow] });

  await interaction.editReply(`✅ Ticket created: ${channel}`);
  await logTicket(guild, `🎫 Ticket opened by ${user.tag} → ${channel}`);
}

async function handleClose(interaction) {
  const { channel, guild, member, user } = interaction;
  const ownerId = ownerIdFromTopic(channel.topic);
  const isOwner = ownerId === user.id;
  const isStaff = member.permissions.has(PermissionFlagsBits.ManageChannels);
  if (!isOwner && !isStaff) {
    return interaction.reply({ content: 'Only the ticket owner or staff can close this.', ephemeral: true });
  }

  // Reply immediately (3s interaction window), then do the slow work.
  await interaction.reply({ content: 'Closing this ticket — generating transcript…' });

  // Build the transcript once; reuse the buffer for each send.
  let transcript = null;
  try {
    transcript = await buildTranscript(channel);
  } catch (err) {
    console.error('Failed to build transcript:', err);
  }

  // Resolve the close DM message from guild config (best-effort).
  let dmMessage = DEFAULT_CLOSE_DM;
  try {
    const config = await getConfig(guild.id);
    if (config.ticket_close_dm) dmMessage = config.ticket_close_dm;
  } catch {
    /* keep default */
  }

  // DM the transcript + close message to the ticket owner (best-effort: DMs may be closed).
  if (ownerId) {
    try {
      const owner = await interaction.client.users.fetch(ownerId);
      await owner.send({
        content: dmMessage,
        files: transcript ? [toAttachment(transcript)] : [],
      });
    } catch (err) {
      console.error(`Failed to DM transcript to ticket owner ${ownerId}:`, err);
    }
  }

  await logTicket(
    guild,
    `🔒 Ticket ${channel.name} closed by ${user.tag}`,
    transcript ? toAttachment(transcript) : null
  );

  setTimeout(() => channel.delete().catch(console.error), 5000);
}

async function logTicket(guild, content, attachment) {
  try {
    const config = await getConfig(guild.id);
    const id = config.ticket_log_channel_id;
    if (!id) return;
    const log = await guild.channels.fetch(id).catch(() => null);
    if (log && log.isTextBased()) {
      await log.send({ content, files: attachment ? [attachment] : [] });
    }
  } catch (err) {
    console.error('Failed to write ticket log:', err);
  }
}

module.exports = {
  handleCreate,
  handleClose,
  ownerIdFromTopic,
  ids: { CREATE_BTN, CLOSE_BTN },
};
