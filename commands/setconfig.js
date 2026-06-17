const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
} = require('discord.js');
const { updateConfig, ApiError } = require('../lib/api');
const { setGuild } = require('../lib/store');
const { requireVerified, requireGuildOwner } = require('../lib/gate');

const PREFIX = 'cfg:'; // + field key

// field key -> { label, target: 'api'|'local', apiField|localField, channelType }
const FIELDS = {
  ticket_log: { label: 'Ticket log channel', target: 'api', apiField: 'ticket_log_channel_id' },
  honeypot_log: { label: 'Honeypot log channel', target: 'api', apiField: 'honeypot_log_channel_id' },
  honeypot: { label: 'Honeypot channel', target: 'api', apiField: 'honeypot_channel_id' },
  testimonial: { label: 'Testimonial channel', target: 'local', localField: 'testimonialChannelId' },
  ticket_category: {
    label: 'Ticket category (new tickets go here)',
    target: 'api',
    apiField: 'ticket_category_id',
    channelType: ChannelType.GuildCategory,
  },
};

function row(key) {
  return new ActionRowBuilder().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId(PREFIX + key)
      .setPlaceholder(FIELDS[key].label)
      .addChannelTypes(FIELDS[key].channelType || ChannelType.GuildText)
      .setMinValues(1)
      .setMaxValues(1)
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setconfig')
    .setDescription('Set the bot channels (ticket log, honeypot, testimonial)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!(await requireGuildOwner(interaction))) return;
    if (!(await requireVerified(interaction))) return;
    await interaction.reply({
      content:
        'Pick a channel for each setting. Each selection saves immediately — you can change them any time by running `/setconfig` again.',
      components: Object.keys(FIELDS).map(row),
      ephemeral: true,
    });
  },

  async handleSelect(interaction) {
    const key = interaction.customId.slice(PREFIX.length);
    const spec = FIELDS[key];
    if (!spec) return;
    const channelId = interaction.values[0];

    try {
      if (spec.target === 'local') {
        setGuild(interaction.guildId, { [spec.localField]: channelId });
      } else {
        await updateConfig(interaction.guildId, { [spec.apiField]: channelId });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? `(${err.status}) ${err.message}` : err.message;
      return interaction.reply({ content: `❌ Could not save ${spec.label}: ${msg}`, ephemeral: true });
    }

    await interaction.reply({ content: `✅ ${spec.label} set to <#${channelId}>.`, ephemeral: true });
  },
};

module.exports.ids = { PREFIX };
