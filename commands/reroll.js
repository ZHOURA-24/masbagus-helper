const {
	SlashCommandBuilder,
	EmbedBuilder,
	MessageFlags,
} = require('discord.js');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('reroll')
		.setDescription('Reroll giveaway winners')
		.addStringOption((option) =>
			option
				.setName('message_id')
				.setDescription('ID of the giveaway message')
				.setRequired(true),
		)
		.addUserOption((option) =>
			option
				.setName('winner')
				.setDescription('Exclude a specific user from the reroll')
				.setRequired(false),
		)
		.addStringOption((option) =>
			option
				.setName('reason')
				.setDescription('Reason for the reroll')
				.setRequired(false),
		),

	async execute(interaction) {
		const messageId = interaction.options.getString('message_id', true);
		const specificWinner = interaction.options.getUser('winner');
		const reason = interaction.options.getString('reason');

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		const guild = interaction.guild;
		if (!guild) {
			await interaction.editReply('This command can only be used in a server.');
			return;
		}

		let giveawayMessage;
		const currentChannel = interaction.channel;

		try {
			giveawayMessage = await currentChannel.messages.fetch(messageId);
		} catch {
			const channels = guild.channels.cache.filter((ch) => ch.isTextBased());
			for (const [, ch] of channels) {
				try {
					giveawayMessage = await ch.messages.fetch(messageId);
					if (giveawayMessage) break;
				} catch {
					continue;
				}
			}
		}

		if (!giveawayMessage) {
			await interaction.editReply(
				'Giveaway message not found. Make sure the message ID is correct.',
			);
			return;
		}

		const embed = giveawayMessage.embeds[0];
		if (!embed || embed.title !== '🎉 Giveaway Ended') {
			await interaction.editReply(
				'This is not an ended giveaway. Only ended giveaways can be rerolled.',
			);
			return;
		}

		const desc = embed.description ?? '';
		const prizeMatch = desc.match(/\*\*Prize:\*\* (.+)/);
		const winnersMatch = desc.match(/\*\*Winners:\*\* (\d+)/);
		const prize = prizeMatch?.[1] ?? 'Unknown';
		const descriptionMatch = desc.match(/\*\*Description:\*\* (.+)/);
		const description = descriptionMatch?.[1] ?? null;
		const winnersCount = parseInt(winnersMatch?.[1] ?? '1', 10);
		const hostMatch = desc.match(/\*\*Hosted by:\*\* (.+)/);
		const hostText = hostMatch?.[1] ?? 'Unknown';
		const endsMatch = desc.match(/\*\*Ends:\*\* (.+)/);
		const endsText = endsMatch?.[1] ?? '';

		const existingWinnerIds = [...desc.matchAll(/<@(\d+)>/g)].map((m) => m[1]);

		const reaction = giveawayMessage.reactions.cache.get('🎉');
		let participantIds = [];
		if (reaction) {
			const users = await reaction.users.fetch();
			participantIds = users
				.filter((u) => u.id !== interaction.client.user.id)
				.filter((u) => !existingWinnerIds.includes(u.id))
				.map((u) => u.id);
		}

		if (specificWinner) {
			participantIds = participantIds.filter((id) => id !== specificWinner.id);
		}

		if (participantIds.length === 0) {
			await interaction.editReply('No eligible participants found.');
			return;
		}

		const shuffled = participantIds.sort(() => Math.random() - 0.5);
		const winners = shuffled.slice(0, winnersCount);

		const reasonText = reason ? `\n**Reason:** ${reason}` : '';
		const rerollFooter = reason
			? `-# Last reroll by ${interaction.user} — ${reason}`
			: `-# Last reroll by ${interaction.user}`;

		const channel = giveawayMessage.channel;
		await channel.send(
			`🎉 **Reroll!** Congratulations ${winners
				.map((id) => `<@${id}>`)
				.join(', ')}! You won **${prize}**!${reasonText}`,
		);

		const updatedEmbed = EmbedBuilder.from(embed)
			.setDescription(
				`**Prize:** ${prize}${
					description ? `\n**Description:** ${description}` : ''
				}\n**Winners:** ${winners.map((id) => `<@${id}>`).join(', ')}\n${
					endsText ? `**Ends:** ${endsText}\n` : ''
				}**Hosted by:** ${hostText}\n${rerollFooter}`,
			)
			.setTimestamp();

		await giveawayMessage.edit({ embeds: [updatedEmbed] });

		await interaction.editReply(
			`Reroll completed! New winners in [this message](${giveawayMessage.url}).`,
		);
	},
};
