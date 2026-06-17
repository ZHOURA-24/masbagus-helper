const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { verifyGuild, invalidateConfig, ApiError } = require('../lib/api');
const { setGuild } = require('../lib/store');
const { requireGuildOwner } = require('../lib/gate');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('verify')
		.setDescription(
			'Link this server to your FiveM Creators account (enables the other commands)',
		)
		.addStringOption((o) =>
			o
				.setName('key')
				.setDescription('Your FiveM Creators bot API key (starts with fcb_)')
				.setRequired(true),
		)
		.setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
	async execute(interaction) {
		// Only the server owner may bind the guild (the key is a secret credential).
		if (!(await requireGuildOwner(interaction))) return;

		const key = interaction.options.getString('key').trim();

		await interaction.deferReply({ ephemeral: true });
		try {
			// Validate the key server-side first; only persist it if /verify succeeds.
			await verifyGuild(interaction.guildId, key);
			setGuild(interaction.guildId, { creatorKey: key });
			invalidateConfig(interaction.guildId);
			await interaction.editReply(
				'✅ Server linked and key saved. You can now use `/setconfig`, `/setsupport`, `/ticketmsg`, and members can use `/testimonial`.',
			);
		} catch (err) {
			const msg =
				err instanceof ApiError
					? `Failed to link (${err.status}): ${err.message}`
					: `Could not reach the backend: ${err.message}`;
			await interaction.editReply(`❌ ${msg}`);
		}
	},
};
