// Tiny local persistence for settings the backend API has no field for:
// testimonial channel + support-panel (channel + custom message), keyed by guildId.
// Atomic sync writes; volume is tiny (admin commands only).
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'store.json');

function read() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return { guilds: {} };
  }
}

function write(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE); // atomic replace
}

// Returns the guild's local settings (always an object).
function getGuild(guildId) {
  const data = read();
  return data.guilds[guildId] || {};
}

// Merge-patch the guild's local settings.
function setGuild(guildId, patch) {
  const data = read();
  data.guilds[guildId] = { ...(data.guilds[guildId] || {}), ...patch };
  write(data);
  return data.guilds[guildId];
}

module.exports = { getGuild, setGuild };
