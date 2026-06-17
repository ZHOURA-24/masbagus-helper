const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { getConfig, updateConfig, ApiError } = require('../lib/api');
const { requireVerified, requireGuildOwner } = require('../lib/gate');

const MODAL = 'setclosemsg:modal';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setclosemsg')
    .setDescription('Set the DM message sent to the ticket owner when their ticket is closed')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!(await requireGuildOwner(interaction))) return;
    if (!(await requireVerified(interaction))) return;

    let current = '';
    try {
      const config = await getConfig(interaction.guildId);
      current = config.ticket_close_dm || '';
    } catch {
      /* fall back to empty if the GET fails */
    }
    const input = new TextInputBuilder()
      .setCustomId('message')
      .setLabel('Ticket close DM message')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(2000)
      .setRequired(true)
      .setPlaceholder('Transcript attached. Use /testimonial to leave us a review!');
    if (current) input.setValue(current);

    const modal = new ModalBuilder()
      .setCustomId(MODAL)
      .setTitle('Ticket close DM message')
      .addComponents(new ActionRowBuilder().addComponents(input));

    await interaction.showModal(modal);
  },

  async handleModal(interaction) {
    const message = interaction.fields.getTextInputValue('message').trim();
    await interaction.deferReply({ ephemeral: true });
    try {
      await updateConfig(interaction.guildId, { ticket_close_dm: message });
    } catch (err) {
      const msg = err instanceof ApiError ? `(${err.status}) ${err.message}` : err.message;
      return interaction.editReply(`❌ Could not save: ${msg}`);
    }
    await interaction.editReply('✅ Ticket close DM message updated.');
  },
};

module.exports.ids = { MODAL };
