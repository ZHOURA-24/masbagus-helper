const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
} = require('discord.js');
const { listProducts, submitTestimonial, ApiError } = require('../lib/api');
const { getGuild } = require('../lib/store');
const { requireVerified } = require('../lib/gate');

const PRODUCT_SELECT = 'tmonial:product';
const MODAL_PREFIX = 'tmonial:modal:'; // + productId

module.exports = {
  data: new SlashCommandBuilder()
    .setName('testimonial')
    .setDescription('Rate and review a product'),

  async execute(interaction) {
    if (!(await requireVerified(interaction))) return;

    await interaction.deferReply({ ephemeral: true });
    let products;
    try {
      products = await listProducts(interaction.guildId);
    } catch (err) {
      return interaction.editReply(`❌ Could not load products: ${err.message}`);
    }
    if (!products.length) {
      return interaction.editReply('No products are available to review right now.');
    }

    // Discord select menus allow at most 25 options.
    const options = products.slice(0, 25).map((p) => ({
      label: p.title.slice(0, 100),
      description: p.category ? p.category.slice(0, 100) : undefined,
      value: String(p.id),
    }));

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(PRODUCT_SELECT)
        .setPlaceholder('Select the product you are reviewing')
        .addOptions(options)
    );

    const note =
      products.length > 25 ? '\n*Showing the first 25 products.*' : '';
    await interaction.editReply({ content: `Which product?${note}`, components: [row] });
  },

  // Product chosen → open the rating/comment modal (modals can't hold select menus).
  async handleSelect(interaction) {
    const productId = interaction.values[0];
    const modal = new ModalBuilder()
      .setCustomId(MODAL_PREFIX + productId)
      .setTitle('Write your review');

    const rating = new TextInputBuilder()
      .setCustomId('rating')
      .setLabel('Rating (1-5)')
      .setStyle(TextInputStyle.Short)
      .setMinLength(1)
      .setMaxLength(1)
      .setPlaceholder('5')
      .setRequired(true);

    const comment = new TextInputBuilder()
      .setCustomId('comment')
      .setLabel('Comment')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(2000)
      .setRequired(true);

    modal.addComponents(
      new ActionRowBuilder().addComponents(rating),
      new ActionRowBuilder().addComponents(comment)
    );
    await interaction.showModal(modal);
  },

  // Modal submitted → validate, submit to backend, post to the testimonial channel.
  async handleModal(interaction) {
    const productId = parseInt(interaction.customId.slice(MODAL_PREFIX.length), 10);
    const rating = parseInt(interaction.fields.getTextInputValue('rating').trim(), 10);
    const comment = interaction.fields.getTextInputValue('comment').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return interaction.reply({ content: '❌ Rating must be a number from 1 to 5.', ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    let result;
    try {
      result = await submitTestimonial({
        guild_id: interaction.guildId,
        product_id: productId,
        discord_id: interaction.user.id,
        username: interaction.user.displayName || interaction.user.username,
        avatar: interaction.user.displayAvatarURL({ extension: 'png' }),
        rating,
        comment,
      });
    } catch (err) {
      const msg =
        err instanceof ApiError ? `(${err.status}) ${err.message}` : err.message;
      return interaction.editReply(`❌ Could not submit review: ${msg}`);
    }

    await interaction.editReply(`✅ ${result.message || 'Review submitted!'}`);

    // Mirror to the configured testimonial channel (local setting), best-effort.
    const { testimonialChannelId } = getGuild(interaction.guildId);
    if (!testimonialChannelId) return;

    // Resolve the product name for the embed (best-effort).
    let productName = `Product #${productId}`;
    try {
      const products = await listProducts(interaction.guildId);
      const match = products.find((p) => String(p.id) === String(productId));
      if (match) productName = match.title;
    } catch {
      /* keep fallback */
    }

    try {
      const channel = await interaction.guild.channels.fetch(testimonialChannelId);
      if (!channel || !channel.isTextBased()) return;

      const stars = '⭐'.repeat(rating) + '▫️'.repeat(5 - rating);
      const embed = new EmbedBuilder()
        .setColor('#FFD700')
        .setAuthor({
          name: interaction.user.displayName || interaction.user.username,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTitle('New Review')
        .setDescription(comment)
        .addFields(
          { name: 'Product', value: productName, inline: true },
          { name: 'Rating', value: stars, inline: true }
        )
        .setTimestamp();
      await channel.send({ embeds: [embed] });
    } catch (err) {
      console.error('Failed to post testimonial to channel:', err);
    }
  },
};

module.exports.ids = { PRODUCT_SELECT, MODAL_PREFIX };
