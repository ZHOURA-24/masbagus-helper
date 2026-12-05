const {
	SlashCommandBuilder,
	PermissionFlagsBits,
	ActionRowBuilder,
	StringSelectMenuBuilder,
	ButtonBuilder,
	ButtonStyle,
	MessageFlags,
} = require('discord.js');
const {
	getGiveawayById,
	getAccessibleGiveaways,
	isGiveawayAccessible,
	removeGiveawayPrize,
} = require('../utils/giveaway');

const PRIZE_SELECT = 'removeprize:select';
const CONFIRM_PREFIX = 'removeprize:confirm:';
const CANCEL_BTN = 'removeprize:cancel';

function truncate(str, max) {
	if (!str) return '';
	return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

function formatPrizeSummary(g) {
	const guildName = g.guildName ?? 'Server';
	const winnersCount = g.winnersCount ?? 1;
	const prize = g.prize ?? 'Unknown prize';
	return `${guildName} — ${winnersCount}x ${prize}`;
}

function buildConfirmationPayload(target) {
	const summary = formatPrizeSummary(target);
	const messageLink =
		target.guildId && target.channelId && target.messageId
			? ` ([jump to message](https://discord.com/channels/${target.guildId}/${target.channelId}/${target.messageId}))`
			: '';

	const scopeText = target.code
		? `from giveaway \`${target.code}\`? This will delete its giveaway message and update all remaining linked giveaways.`
		: '? This will cancel this standalone giveaway and delete its message.';

	const row = new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setCustomId(CONFIRM_PREFIX + target.messageId)
			.setLabel('Remove Prize')
			.setStyle(ButtonStyle.Danger),
		new ButtonBuilder()
			.setCustomId(CANCEL_BTN)
			.setLabel('Cancel')
			.setStyle(ButtonStyle.Secondary),
	);

	return {
		content: `Are you sure you want to remove **${summary}**${messageLink} ${scopeText}`,
		components: [row],
	};
}

module.exports = {
	data: new SlashCommandBuilder()
		.setName('removeprize')
		.setDescription('Remove a prize from an ongoing giveaway')
		.setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
		.addStringOption((option) =>
			option
				.setName('code')
				.setDescription('Filter prizes by giveaway code')
				.setRequired(false),
		)
		.addStringOption((option) =>
			option
				.setName('message_id')
				.setDescription('Directly target a giveaway prize by its message ID')
				.setRequired(false),
		),

	async execute(interaction) {
		if (!interaction.guildId) {
			return interaction.reply({
				content: 'This command can only be used in a server.',
				flags: MessageFlags.Ephemeral,
			});
		}

		const code = interaction.options.getString('code')?.trim() ?? '';
		const messageId = interaction.options.getString('message_id')?.trim() ?? '';

		if (messageId) {
			if (!isGiveawayAccessible(interaction.guildId, messageId)) {
				return interaction.reply({
					content:
						'❌ No ongoing giveaway prize found with that message ID for this server.',
					flags: MessageFlags.Ephemeral,
				});
			}

			const target = getGiveawayById(messageId);
			return interaction.reply({
				...buildConfirmationPayload(target),
				flags: MessageFlags.Ephemeral,
			});
		}

		const items = getAccessibleGiveaways(interaction.guildId, code);
		if (items.length === 0) {
			const msg = code
				? `No ongoing giveaway found with code \`${code.toLowerCase()}\` in this server.`
				: 'There are no ongoing giveaways in this server.';
			return interaction.reply({
				content: msg,
				flags: MessageFlags.Ephemeral,
			});
		}

		const options = items.slice(0, 25).map((g) => ({
			label: truncate(formatPrizeSummary(g), 100),
			description: truncate(
				`${g.code ? `Code: ${g.code}` : 'Standalone'} • ID: ${g.messageId}`,
				100,
			),
			value: g.messageId,
		}));

		const row = new ActionRowBuilder().addComponents(
			new StringSelectMenuBuilder()
				.setCustomId(PRIZE_SELECT)
				.setPlaceholder('Select a prize to remove')
				.addOptions(options),
		);

		const note =
			items.length > 25
				? '\n*Showing the first 25 prizes. Use the `code` or `message_id` option to narrow down.*'
				: '';

		return interaction.reply({
			content: `Select the prize you want to remove from the ongoing giveaway:${note}`,
			components: [row],
			flags: MessageFlags.Ephemeral,
		});
	},

	async handleSelect(interaction) {
		const messageId = interaction.values[0];
		if (!isGiveawayAccessible(interaction.guildId, messageId)) {
			return interaction.update({
				content: '❌ That prize is no longer part of an active giveaway.',
				components: [],
			});
		}

		const target = getGiveawayById(messageId);
		return interaction.update(buildConfirmationPayload(target));
	},

	async handleButton(interaction) {
		if (interaction.customId === CANCEL_BTN) {
			return interaction.update({
				content: 'Cancelled. No prize was removed.',
				components: [],
			});
		}

		if (!interaction.customId.startsWith(CONFIRM_PREFIX)) return;

		const messageId = interaction.customId.slice(CONFIRM_PREFIX.length);
		if (!isGiveawayAccessible(interaction.guildId, messageId)) {
			return interaction.update({
				content: '❌ That prize is no longer part of an active giveaway.',
				components: [],
			});
		}

		await interaction.deferUpdate();

		const result = await removeGiveawayPrize(interaction.client, messageId);
		if (!result.ok) {
			return interaction.editReply({
				content: '❌ That prize is no longer part of an active giveaway.',
				components: [],
			});
		}

		const label = formatPrizeSummary(result.removed);
		let content;
		if (result.removed.code) {
			content =
				result.remainingCount > 0
					? `✅ Removed **${label}** from giveaway \`${result.removed.code}\` (${result.remainingCount} remaining prize(s) synced).`
					: `✅ Removed **${label}** from giveaway \`${result.removed.code}\` (no prizes remaining; giveaway cancelled).`;
		} else {
			content = `✅ Removed **${label}** (standalone giveaway cancelled).`;
		}

		return interaction.editReply({
			content,
			components: [],
		});
	},
};

module.exports.ids = { PRIZE_SELECT, CONFIRM_PREFIX, CANCEL_BTN };
