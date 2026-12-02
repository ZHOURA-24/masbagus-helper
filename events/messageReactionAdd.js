const { getRequiredGuildIds, getMissingGuilds } = require('../utils/giveaway');

module.exports = {
	name: 'messageReactionAdd',
	async execute(reaction, user) {
		if (user.bot) return;
		if (reaction.partial && !(await reaction.fetch().catch(() => null))) return;
		if (reaction.emoji.name !== '🎉') return;

		const ids = getRequiredGuildIds(reaction.message.id);
		if (!ids.length) return;

		const missing = await getMissingGuilds(reaction.client, ids, user.id);
		if (missing.length > 0) {
			await reaction.users.remove(user.id).catch(() => null);
			const formatted = missing.map((name) => `**${name}**`).join(', ');
			const notice = await reaction.message.channel
				.send(
					`<@${user.id}> ❌ You cannot enter this giveaway yet because you haven't joined ${formatted}. Please join first and react 🎉 again!`,
				)
				.catch(() => null);
			if (notice) setTimeout(() => notice.delete().catch(() => null), 5000);
		}
	},
};
