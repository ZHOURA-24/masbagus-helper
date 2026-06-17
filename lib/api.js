// Thin client for the FiveM Creators backend bot API (see backend BOT_API.md).
// Single-creator deployment: the creator key comes from env and is used for every guild.
require('dotenv').config();
const store = require('./store');

const BASE = process.env.API_BASE_URL; // e.g. https://<domain>/api/bot
const MACHINE = process.env.DISCORD_BOT_API_KEY; // shared machine secret (X-Bot-Token)
// Optional fallback key (legacy single-creator deploy). The real key is stored
// per-guild via /verify and lives in store.json — env is only a last resort.
const ENV_CREATOR_KEY = process.env.DISCORD_CREATOR_KEY;

if (!BASE) console.warn('[api] API_BASE_URL not set — backend calls will fail.');
if (!MACHINE) console.warn('[api] DISCORD_BOT_API_KEY not set — backend calls will fail.');

// The creator key for a guild: the one saved at /verify, else the env fallback.
// Returns undefined if neither exists (guild not linked yet).
function keyForGuild(guildId) {
  return store.getGuild(guildId).creatorKey || ENV_CREATOR_KEY || undefined;
}

// Error that carries the HTTP status so callers can branch (e.g. 403 = not verified).
class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function botFetch(path, { method = 'GET', body, creatorKey } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'X-Bot-Token': MACHINE,
      'X-Bot-Key': creatorKey,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `HTTP ${res.status}`, res.status);
  return data;
}

// --- Endpoint wrappers ---

// POST /verify — bind this guild to the creator. The key is passed explicitly
// (it isn't stored yet — the caller persists it only after this succeeds).
function verifyGuild(guildId, key) {
  return botFetch('/verify', { method: 'POST', body: { guild_id: guildId }, creatorKey: key });
}

// GET /products — for the testimonial product picker.
async function listProducts(guildId, search = '') {
  const q = search ? `?search=${encodeURIComponent(search)}` : '';
  const { products } = await botFetch(`/products${q}`, { creatorKey: keyForGuild(guildId) });
  return products || [];
}

// POST /testimonials — submit/update a review. Key resolved from payload.guild_id.
function submitTestimonial(payload) {
  return botFetch('/testimonials', {
    method: 'POST',
    body: payload,
    creatorKey: keyForGuild(payload.guild_id),
  });
}

// --- Guild config (GET/PUT) with a short cache to avoid hammering the API ---

const configCache = new Map(); // guildId -> { config, ts }
const CONFIG_TTL = 60 * 1000;

async function getConfig(guildId, { fresh = false } = {}) {
  const hit = configCache.get(guildId);
  if (!fresh && hit && Date.now() - hit.ts < CONFIG_TTL) return hit.config;
  const { config } = await botFetch(`/guilds/${guildId}/config`, { creatorKey: keyForGuild(guildId) });
  configCache.set(guildId, { config, ts: Date.now() });
  return config;
}

// PUT is a FULL replace — GET current, merge one+ fields, PUT the whole object back.
async function updateConfig(guildId, patch) {
  const current = await getConfig(guildId, { fresh: true });
  const body = {
    ticket_log_channel_id: current.ticket_log_channel_id || '',
    honeypot_log_channel_id: current.honeypot_log_channel_id || '',
    honeypot_channel_id: current.honeypot_channel_id || '',
    ticket_open_message: current.ticket_open_message || '',
    ticket_category_id: current.ticket_category_id || '',
    ticket_close_dm: current.ticket_close_dm || '',
    ...patch,
  };
  const { config } = await botFetch(`/guilds/${guildId}/config`, {
    method: 'PUT',
    body,
    creatorKey: keyForGuild(guildId),
  });
  configCache.set(guildId, { config, ts: Date.now() });
  return config;
}

// True if the guild is verified + owned by this creator. Used to gate commands.
async function isVerified(guildId) {
  // No stored key (and no env fallback) → guild was never linked.
  if (!keyForGuild(guildId)) return false;
  try {
    const config = await getConfig(guildId);
    return !!config.verified;
  } catch (err) {
    if (err.status === 401 || err.status === 403 || err.status === 404) return false;
    throw err; // 503/network — real failure, let caller surface it
  }
}

function invalidateConfig(guildId) {
  configCache.delete(guildId);
}

module.exports = {
  ApiError,
  botFetch,
  verifyGuild,
  listProducts,
  submitTestimonial,
  getConfig,
  updateConfig,
  isVerified,
  invalidateConfig,
};
