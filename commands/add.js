const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { ownerIdFromTopic } = require('../lib/tickets');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('add')
    .setDescription('Add a user to this ticket channel')
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user to add to the ticket')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const { channel, member } = interaction;

    // 1. Check if the executor has Manage Channels or Administrator permissions.
    if (
      !member.permissions.has(PermissionFlagsBits.ManageChannels) &&
      !member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      return interaction.reply({
        content: '❌ You do not have permission to use this command. You need **Manage Channels** or **Administrator** permission.',
        ephemeral: true,
      });
    }

    // 2. Verify that the command is run inside a ticket channel.
    const ownerId = ownerIdFromTopic(channel?.topic);
    if (!ownerId) {
      return interaction.reply({
        content: '❌ This command can only be run inside a ticket channel.',
        ephemeral: true,
      });
    }

    const targetUser = interaction.options.getUser('user');

    // 3. Check if the target user is already the owner of the ticket.
    if (targetUser.id === ownerId) {
      return interaction.reply({
        content: `❌ ${targetUser} is already the owner of this ticket.`,
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    try {
      // 4. Update permission overwrites to allow the target user to see and send messages in the channel.
      await channel.permissionOverwrites.create(targetUser, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });

      await interaction.editReply({
        content: `✅ Added ${targetUser} to this ticket channel.`,
      });
    } catch (err) {
      console.error('Failed to add user to ticket channel:', err);
      await interaction.editReply({
        content: '❌ Failed to add the user. Make sure the bot has the **Manage Channels** permission.',
      });
    }
  },
};
