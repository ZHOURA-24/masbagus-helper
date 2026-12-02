const testimonial = require('../commands/testimonial');
const setconfig = require('../commands/setconfig');
const ticketmsg = require('../commands/ticketmsg');
const setsupport = require('../commands/setsupport');
const setclosemsg = require('../commands/setclosemsg');
const tickets = require('../lib/tickets');
const { startGiveaway, joinGiveaway } = require('../utils/giveaway');

async function reportError(interaction, err) {
  console.error(err);
  const payload = {
    content: 'An error occurred while handling that interaction.',
    ephemeral: true,
  };
  try {
    if (interaction.replied || interaction.deferred) await interaction.followUp(payload);
    else await interaction.reply(payload);
  } catch {
    /* interaction already gone (e.g. modal timeout) */
  }
}

module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    try {
      // --- Slash commands ---
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        return await command.execute(interaction);
      }

      // --- String select (testimonial product picker) ---
      if (interaction.isStringSelectMenu()) {
        if (interaction.customId === testimonial.ids.PRODUCT_SELECT) {
          return await testimonial.handleSelect(interaction);
        }
        return;
      }

      // --- Channel select (/setconfig guided pickers) ---
      if (interaction.isChannelSelectMenu()) {
        if (interaction.customId.startsWith(setconfig.ids.PREFIX)) {
          return await setconfig.handleSelect(interaction);
        }
        return;
      }

      // --- Buttons (ticket panel) ---
      if (interaction.isButton()) {
        if (interaction.customId === tickets.ids.CREATE_BTN) return await tickets.handleCreate(interaction);
        if (interaction.customId === tickets.ids.CLOSE_BTN) return await tickets.handleClose(interaction);
        return;
      }

      // --- Modal submits ---
      if (interaction.isModalSubmit()) {
        if (interaction.customId.startsWith(testimonial.ids.MODAL_PREFIX)) {
          return await testimonial.handleModal(interaction);
        }
        if (interaction.customId === ticketmsg.ids.MODAL) return await ticketmsg.handleModal(interaction);
        if (interaction.customId === setsupport.ids.MODAL) return await setsupport.handleModal(interaction);
        if (interaction.customId === setclosemsg.ids.MODAL) return await setclosemsg.handleModal(interaction);
        if (interaction.customId === 'giveaway_modal') {
          const duration = interaction.fields.getTextInputValue('giveaway_duration');
          const winners = interaction.fields.getTextInputValue('giveaway_winners');
          const prize = interaction.fields.getTextInputValue('giveaway_prize');
          const description = interaction.fields.getTextInputValue('giveaway_description');
          const code = interaction.fields.getTextInputValue('giveaway_code').trim();
          return await startGiveaway(interaction, duration, winners, prize, description, code);
        }
        if (interaction.customId === 'joingiveaway_modal') {
          const code = interaction.fields.getTextInputValue('giveaway_code').trim();
          const winners = interaction.fields.getTextInputValue('giveaway_winners');
          const prize = interaction.fields.getTextInputValue('giveaway_prize');
          const description = interaction.fields.getTextInputValue('giveaway_description');
          return await joinGiveaway(interaction, code, winners, prize, description);
        }
        return;
      }
    } catch (err) {
      await reportError(interaction, err);
    }
  },
};
