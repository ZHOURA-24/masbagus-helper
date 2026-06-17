// Shared guard: a command may only run in a guild that has completed /verify.
const { isVerified, ApiError } = require('./api');

// Returns true if allowed. If not, replies to the interaction (ephemeral) and returns false.
async function requireVerified(interaction) {
  if (!interaction.inGuild()) {
    await interaction.reply({ content: 'This command only works inside a server.', ephemeral: true });
    return false;
  }
  try {
    if (await isVerified(interaction.guildId)) return true;
    await interaction.reply({
      content: 'This server is not linked yet. An admin must run `/verify` first.',
      ephemeral: true,
    });
    return false;
  } catch (err) {
    const msg =
      err instanceof ApiError
        ? `Backend error (${err.status}): ${err.message}`
        : `Could not reach the backend: ${err.message}`;
    await interaction.reply({ content: msg, ephemeral: true });
    return false;
  }
}

// Restricts a command to the Discord server owner. Replies (ephemeral) + returns
// false if the caller isn't the owner. Used for all management commands.
async function requireGuildOwner(interaction) {
  if (!interaction.inGuild()) {
    await interaction.reply({ content: 'This command only works inside a server.', ephemeral: true });
    return false;
  }
  if (interaction.guild.ownerId !== interaction.user.id) {
    await interaction.reply({ content: 'Only the server owner can use this command.', ephemeral: true });
    return false;
  }
  return true;
}

module.exports = { requireVerified, requireGuildOwner };
