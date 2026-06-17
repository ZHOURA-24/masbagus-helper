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

const MODAL = 'ticketmsg:modal';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticketmsg')
    .setDescription('Set the message shown inside a newly opened ticket (Discord markdown supported)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!(await requireGuildOwner(interaction))) return;
    if (!(await requireVerified(interaction))) return;

    let current = '';
    try {
      const config = await getConfig(interaction.guildId);
      current = config.ticket_open_message || '';
    } catch {
      /* fall back to empty if the GET fails; user can still type a new one */
    }

    const input = new TextInputBuilder()
      .setCustomId('message')
      .setLabel('Ticket opening message')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(2000)
      .setRequired(true)
      .setPlaceholder('Welcome! Staff will be with you shortly.');
    if (current) input.setValue(current);

    const modal = new ModalBuilder()
      .setCustomId(MODAL)
      .setTitle('Ticket opening message')
      .addComponents(new ActionRowBuilder().addComponents(input));

    await interaction.showModal(modal);
  },

  async handleModal(interaction) {
    const message = interaction.fields.getTextInputValue('message').trim();
    await interaction.deferReply({ ephemeral: true });
    try {
      await updateConfig(interaction.guildId, { ticket_open_message: message });
    } catch (err) {
      const msg = err instanceof ApiError ? `(${err.status}) ${err.message}` : err.message;
      return interaction.editReply(`❌ Could not save: ${msg}`);
    }
    await interaction.editReply('✅ Ticket opening message updated.');
  },
};

module.exports.ids = { MODAL };
