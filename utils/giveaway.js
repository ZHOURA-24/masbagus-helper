const fs = require('fs');
const path = require('path');
const { EmbedBuilder, MessageFlags } = require('discord.js');

const GIVEAWAYS_FILE = path.join(__dirname, '..', 'giveaways.json');
const MAX_TIMEOUT = 2147483647;
const giveaways = new Map();

function saveGiveaways() {
	const data = Array.from(giveaways.values());
	fs.writeFileSync(GIVEAWAYS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function loadGiveaways() {
	try {
		const raw = fs.readFileSync(GIVEAWAYS_FILE, 'utf8');
		const data = JSON.parse(raw);
		giveaways.clear();
		for (const g of data) {
			giveaways.set(g.messageId, g);
		}
	} catch {
		console.log('No giveaways.json found, starting fresh.');
	}
}

function scheduleEnd(client, channelId, messageId, endTime) {
	const remaining = endTime - Date.now();
	if (remaining <= 0) {
		endGiveaway(client, channelId, messageId);
		return;
	}

	console.log(
		`[Timeout] Giveaway ${messageId} ends in ${Math.round(remaining / 1000)}s`,
	);

	if (remaining > MAX_TIMEOUT) {
		setTimeout(() => {
			scheduleEnd(client, channelId, messageId, endTime);
		}, MAX_TIMEOUT);
		return;
	}

	setTimeout(() => {
		console.log(`[Timeout] Ending giveaway ${messageId}`);
		endGiveaway(client, channelId, messageId);
	}, remaining);
}

function parseDuration(input) {
	const match = input
		.trim()
		.match(/^(\d+)\s*(d(ays?)?|h(ours?)?|m(in(utes?)?)?|s(ec(onds?)?)?)$/i);
	if (!match) return null;
	const value = parseInt(match[1], 10);
	const unit = match[2].toLowerCase()[0];
	switch (unit) {
		case 'd':
			return value * 86400000;
		case 'h':
			return value * 3600000;
		case 'm':
			return value * 60000;
		case 's':
			return value * 1000;
		default:
			return null;
	}
}

async function startGiveaway(
	interaction,
	durationStr,
	winnersStr,
	prize,
	description,
) {
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });

	const durationMs = parseDuration(durationStr);
	if (!durationMs) {
		await interaction.editReply(
			'Invalid duration! Use format like `10 minutes`, `1 hour`, `2 days`.',
		);
		return;
	}

	const winnersCount = parseInt(winnersStr, 10);
	if (isNaN(winnersCount) || winnersCount < 1) {
		await interaction.editReply(
			'Invalid number of winners! Must be at least 1.',
		);
		return;
	}

	const endTime = Date.now() + durationMs;
	const endTimestamp = Math.floor(endTime / 1000);

	const embed = new EmbedBuilder()
		.setColor('#4dabf7')
		.setTitle('🎉 Giveaway')
		.setDescription(
			`**Prize:** ${prize}${
				description ? `\n**Description:** ${description}` : ''
			}\n**Winners:** ${winnersCount} winner(s)\n**Ends:** <t:${endTimestamp}:R> (<t:${endTimestamp}:f>)\n**Hosted by:** ${
				interaction.user
			}`,
		)
		.setFooter({ text: 'React 🎉 to enter!' })
		.setTimestamp(endTime);

	if (!interaction.channel || !interaction.channel.isTextBased()) {
		await interaction.editReply('Error: Could not find a valid channel.');
		return;
	}

	const channel = interaction.channel;
	const message = await channel.send({ embeds: [embed] });

	await message.react('🎉');

	giveaways.set(message.id, {
		channelId: channel.id,
		messageId: message.id,
		endTime,
	});
	saveGiveaways();

	scheduleEnd(interaction.client, channel.id, message.id, endTime);

	await interaction.editReply('Giveaway started! 🎉');
}

async function endGiveaway(client, channelId, messageId) {
	giveaways.delete(messageId);
	saveGiveaways();

	try {
		const channel = await client.channels.fetch(channelId);
		if (!channel || !channel.isTextBased()) return;

		const message = await channel.messages.fetch(messageId);

		// Skip if already ended
		const existingEmbed = message.embeds[0];
		if (existingEmbed?.title === '🎉 Giveaway Ended') return;

		const desc = existingEmbed?.description ?? '';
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

		// Get 🎉 reaction users (excluding bot)
		const reaction = message.reactions.cache.get('🎉');
		let participantIds = [];
		if (reaction) {
			const users = await reaction.users.fetch();
			participantIds = users
				.filter((u) => u.id !== client.user.id)
				.map((u) => u.id);
		}

		const shuffled = participantIds.sort(() => Math.random() - 0.5);
		const winners = shuffled.slice(0, winnersCount);

		if (winners.length > 0) {
			await channel.send(
				`🎉 Congratulations ${winners
					.map((id) => `<@${id}>`)
					.join(', ')}! You won **${prize}**!`,
			);
		} else {
			await channel.send('No one entered the giveaway.');
		}

		const endedEmbed = new EmbedBuilder()
			.setColor('#808080')
			.setTitle('🎉 Giveaway Ended')
			.setDescription(
				`**Prize:** ${prize}${
					description ? `\n**Description:** ${description}` : ''
				}\n**Winners:** ${
					winners.length > 0
						? winners.map((id) => `<@${id}>`).join(', ')
						: 'No participants'
				}\n${endsText ? `**Ends:** ${endsText}\n` : ''}**Hosted by:** ${hostText}`,
			)
			.setFooter({ text: 'Giveaway ended' })
			.setTimestamp();

		await message.edit({ embeds: [endedEmbed] });
	} catch (e) {
		console.error('Error ending giveaway:', e);
	}
}

function initGiveawayCron(client) {
	loadGiveaways();
	if (giveaways.size > 0) {
		console.log(
			`Loaded ${giveaways.size} active giveaway(s) from file — scheduling with setTimeout`,
		);
		for (const [, data] of giveaways) {
			scheduleEnd(client, data.channelId, data.messageId, data.endTime);
		}
	}
}

module.exports = {
	startGiveaway,
	endGiveaway,
	initGiveawayCron,
};
