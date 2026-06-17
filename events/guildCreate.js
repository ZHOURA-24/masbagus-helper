require('dotenv').config();
const { REST, Routes } = require('discord.js');

// When the bot joins a new guild, register the slash commands there immediately
// (dev/default mode). In production, global commands already cover every guild.
module.exports = {
  name: 'guildCreate',
  async execute(guild, commands) {
    if (process.env.ENV === 'production') return;
    try {
      const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
      await rest.put(Routes.applicationGuildCommands(guild.client.user.id, guild.id), { body: commands });
      console.log(`Registered commands in newly joined guild ${guild.id}.`);
    } catch (err) {
      console.error(`Failed to register commands in new guild ${guild.id}:`, err);
    }
  },
};
