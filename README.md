# masbagus-helper

Bot for my community discord, integrated with the FiveM Creators website backend.

## Available commands

Moderation / fun:

- `/prunespecial [amount]`
- `/prune [amount]`
- `/iseng`
- `/ping`

Website integration (require the server to be linked with `/verify` first):

- `/verify` — link this server to your FiveM Creators account (bot owner only).
- `/testimonial` — rate & review a product; mirrors to the testimonial channel.
- `/setconfig` — guided channel pickers (ticket log, honeypot, honeypot log, testimonial).
- `/ticketmsg` — set the message shown inside a newly opened ticket (Discord markdown).
- `/setsupport` — post a support panel with a **Create ticket** button + custom message.

## Installation

1. Node.js v18+ installed. Run `npm install`.
2. Copy `.env.example` to `.env` and fill it in:

```
TOKEN=
ENV=development

API_BASE_URL=http://localhost:3001/api/bot
DISCORD_BOT_API_KEY=        # shared machine secret (same value on bot + backend)
DISCORD_CREATOR_KEY=        # your creator key from the website Hub → Bot API Key
```

3. Run with `node main.js` (or `npm run dev` for auto-reload).

## Notes

- **Privileged intents:** enable **MESSAGE CONTENT** and **SERVER MEMBERS** in the
  Discord Developer Portal → Bot, or message handling and timeouts won't work.
- **Bot permission:** grant **Manage Channels** in the server so `/setsupport` tickets
  can create channels.
- Local-only settings (testimonial channel, support panel) are stored in `data/store.json`
  (gitignored). Everything else lives in the backend via the bot API.
