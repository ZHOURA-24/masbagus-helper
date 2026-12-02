const {
	SlashCommandBuilder,
	EmbedBuilder,
	MessageFlags,
} = require('discord.js');
const { pickEligibleWinners } = require('../utils/giveaway');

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
		const prizeBlockMatch = desc.match(
			/\*\*Prize:\*\*\s*([\s\S]*?)(?=\n\*\*(?:Description|Winners|Required Server|Ends|Hosted by):)/,
		);
		const prizeDisplay = prizeBlockMatch?.[1]?.trim() ?? 'Unknown';
		const serverPrizeLine = prizeDisplay
			.split('\n')
			.find((line) => line.includes(guild.name));
		const serverPrizeMatch = serverPrizeLine?.match(/—\s*\d+x\s+(.+)$/);
		const winPrizeText = serverPrizeMatch
			? `1x ${serverPrizeMatch[1].trim()}`
			: prizeDisplay;
		const descriptionMatch = desc.match(/\*\*Description:\*\* (.+)/);
		const description = descriptionMatch?.[1] ?? null;
		const existingWinnerIds = [...desc.matchAll(/<@(\d+)>/g)].map((m) => m[1]);
		const winnersMatch = desc.match(/\*\*Winners:\*\* (\d+)/);
		const winnersCount = parseInt(
			winnersMatch?.[1] ?? String(existingWinnerIds.length || 1),
			10,
		);
		const hostMatch = desc.match(/\*\*Hosted by:\*\* (.+)/);
		const hostText = hostMatch?.[1] ?? 'Unknown';
		const endsMatch = desc.match(/\*\*Ends:\*\* (.+)/);
		const endsText = endsMatch?.[1] ?? '';
		const requiredServerMatch = desc.match(
			/\*\*Required Server(?:\(s\))?:\*\* (.+)/,
		);
		const requiredServerLine = requiredServerMatch?.[1] ?? null;
		const requiredGuildIds = requiredServerLine
			? [...requiredServerLine.matchAll(/\(`(\d+)`\)/g)].map((m) => m[1])
			: [];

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

		const channel = giveawayMessage.channel;
		const allRequiredGuildIds =
			requiredGuildIds.length > 0 ? [guild.id, ...requiredGuildIds] : [];

		const winners = await pickEligibleWinners(
			interaction.client,
			participantIds,
			winnersCount,
			allRequiredGuildIds,
			async (userId, missingGuilds) => {
				await channel.send(
					`⚠️ **Auto-reroll:** <@${userId}> is not eligible (not in server(s): **${missingGuilds.join(', ')}**), rerolling...`,
				);
			},
		);

		if (winners.length === 0) {
			await interaction.editReply('No eligible participants found.');
			return;
		}

		const reasonText = reason ? `\n**Reason:** ${reason}` : '';
		const rerollFooter = reason
			? `-# Last reroll by ${interaction.user} — ${reason}`
			: `-# Last reroll by ${interaction.user}`;

		await channel.send(
			`🎉 **Reroll!** Congratulations ${winners
				.map((id) => `<@${id}>`)
				.join(', ')}! You won **${winPrizeText}**!${reasonText}`,
		);

		const updatedLines = [
			prizeDisplay.includes('\n') || prizeDisplay.startsWith('- ')
				? `**Prize:**\n${prizeDisplay}`
				: `**Prize:** ${prizeDisplay}`,
		];
		if (description) updatedLines.push(`**Description:** ${description}`);
		updatedLines.push(
			`**Winners:** ${winners.map((id) => `<@${id}>`).join(', ')}`,
		);
		if (requiredServerLine) {
			updatedLines.push(`**Required Server(s):** ${requiredServerLine}`);
		}
		if (endsText) updatedLines.push(`**Ends:** ${endsText}`);
		updatedLines.push(`**Hosted by:** ${hostText}`);
		updatedLines.push(rerollFooter);

		const updatedEmbed = EmbedBuilder.from(embed)
			.setDescription(updatedLines.join('\n'))
			.setTimestamp();

		await giveawayMessage.edit({ embeds: [updatedEmbed] });

		await interaction.editReply(
			`Reroll completed! New winners in [this message](${giveawayMessage.url}).`,
		);
	},
};
