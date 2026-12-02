const {
	SlashCommandBuilder,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	ActionRowBuilder,
} = require('discord.js');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('giveaway')
		.setDescription('Start a new giveaway'),

	async execute(interaction) {
		const modal = new ModalBuilder()
			.setCustomId('giveaway_modal')
			.setTitle('Create Giveaway');

		const durationInput = new TextInputBuilder()
			.setCustomId('giveaway_duration')
			.setLabel('Duration')
			.setStyle(TextInputStyle.Short)
			.setPlaceholder('Example: 10 minutes, 1 hour, 2 days')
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
			.setPlaceholder('What is the prize?')
			.setRequired(true);

		const descriptionInput = new TextInputBuilder()
			.setCustomId('giveaway_description')
			.setLabel('Description')
			.setStyle(TextInputStyle.Paragraph)
			.setPlaceholder('Describe the giveaway in detail...')
			.setRequired(false);

		const codeInput = new TextInputBuilder()
			.setCustomId('giveaway_code')
			.setLabel('Giveaway Code (Optional)')
			.setStyle(TextInputStyle.Short)
			.setPlaceholder('Example: 12345')
			.setRequired(false);

		const durationRow = new ActionRowBuilder().addComponents(durationInput);
		const winnersRow = new ActionRowBuilder().addComponents(winnersInput);
		const prizeRow = new ActionRowBuilder().addComponents(prizeInput);
		const descriptionRow = new ActionRowBuilder().addComponents(
			descriptionInput,
		);
		const codeRow = new ActionRowBuilder().addComponents(codeInput);

		modal.addComponents(
			durationRow,
			winnersRow,
			prizeRow,
			descriptionRow,
			codeRow,
		);

		await interaction.showModal(modal);
	},
};
