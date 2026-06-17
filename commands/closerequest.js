const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');
const { requireGuildOwner } = require('../lib/gate');
const { ownerIdFromTopic, ids: ticketIds } = require('../lib/tickets');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('closerequest')
    .setDescription('Ask the ticket owner to close this ticket (posts a Close button)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!(await requireGuildOwner(interaction))) return;

    // Must be run inside a ticket channel (topic carries the owner's ID).
    const ownerId = ownerIdFromTopic(interaction.channel?.topic);
    if (!ownerId) {
      return interaction.reply({
        content: 'Run this inside a ticket channel.',
        ephemeral: true,
      });
    }

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setTitle('Close request')
      .setDescription(
        'If your issue is resolved, please close this ticket using the button below. ' +
          'A transcript will be sent to your DMs.'
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(ticketIds.CLOSE_BTN)
        .setLabel('Close ticket')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('🔒')
    );

    // content mention pings the ticket owner.
    await interaction.reply({ content: `<@${ownerId}>`, embeds: [embed], components: [row] });
  },
};
