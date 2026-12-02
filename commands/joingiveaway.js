const {
	SlashCommandBuilder,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	ActionRowBuilder,
} = require('discord.js');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('joingiveaway')
		.setDescription('Join an existing giveaway using a code'),

	async execute(interaction) {
		const modal = new ModalBuilder()
			.setCustomId('joingiveaway_modal')
			.setTitle('Join Giveaway');

		const codeInput = new TextInputBuilder()
			.setCustomId('giveaway_code')
			.setLabel('Giveaway Code')
			.setStyle(TextInputStyle.Short)
			.setPlaceholder('Example: 12345')
			.setRequired(true);

		const winnersInput = new TextInputBuilder()
			.setCustomId('giveaway_winners')
			.setLabel('Number of Winners')
			.setStyle(TextInputStyle.Short)
			.setPlaceholder('Example: 3')
			.setRequired(true);

		const prizeInput = new TextInputBuilder()
			.setCustomId('giveaway_prize')
			.setLabel('Prize')
			.setStyle(TextInputStyle.Short)
			.setPlaceholder('What is your server prize?')
			.setRequired(true);

		const descriptionInput = new TextInputBuilder()
			.setCustomId('giveaway_description')
			.setLabel('Description')
			.setStyle(TextInputStyle.Paragraph)
			.setPlaceholder('Describe the giveaway in detail...')
			.setRequired(false);

		modal.addComponents(
			new ActionRowBuilder().addComponents(codeInput),
			new ActionRowBuilder().addComponents(winnersInput),
			new ActionRowBuilder().addComponents(prizeInput),
			new ActionRowBuilder().addComponents(descriptionInput),
		);

		await interaction.showModal(modal);
	},
};
