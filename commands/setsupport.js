const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
} = require('discord.js');
const { setGuild, getGuild } = require('../lib/store');
const { requireVerified, requireGuildOwner } = require('../lib/gate');
const { ids: ticketIds } = require('../lib/tickets');

const MODAL = 'setsupport:modal';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setsupport')
    .setDescription('Post a support panel in this channel with a Create-ticket button')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!(await requireGuildOwner(interaction))) return;
    if (!(await requireVerified(interaction))) return;

    const current = getGuild(interaction.guildId).supportMessage || '';
    const input = new TextInputBuilder()
      .setCustomId('message')
      .setLabel('Support panel message')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(2000)
      .setRequired(true)
      .setPlaceholder('Need help? Click the button below to open a ticket.');
    if (current) input.setValue(current);

    const modal = new ModalBuilder()
      .setCustomId(MODAL)
      .setTitle('Support panel message')
      .addComponents(new ActionRowBuilder().addComponents(input));

    await interaction.showModal(modal);
  },

  async handleModal(interaction) {
    const message = interaction.fields.getTextInputValue('message').trim();

    const panel = new EmbedBuilder().setColor('#2B2D31').setDescription(message);
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(ticketIds.CREATE_BTN)
        .setLabel('Create ticket')
        .setStyle(ButtonStyle.Primary)
        .setEmoji('✉️')
    );

    try {
      await interaction.channel.send({ embeds: [panel], components: [row] });
    } catch (err) {
      console.error('Failed to post support panel:', err);
      return interaction.reply({
        content: '❌ Could not post the panel. Check the bot can send messages here.',
        ephemeral: true,
      });
    }

    setGuild(interaction.guildId, {
      supportChannelId: interaction.channelId,
      supportMessage: message,
    });
    await interaction.reply({ content: '✅ Support panel posted.', ephemeral: true });
  },
};

module.exports.ids = { MODAL };
