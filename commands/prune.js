const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('prune')
    .setDescription('Delete multiple messages')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addIntegerOption((option) =>
      option
        .setName('messages')
        .setDescription('Messages Amount')
        .setRequired(true)
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
      interaction.reply('You do not have enough permission!');
      return;
    }
    interaction.channel
      .bulkDelete(interaction.options.getInteger('messages'))
      .then((messages) =>
        interaction.reply(`Deleted ${messages.size} messages`)
      )
      .catch(console.error);
  },
};
