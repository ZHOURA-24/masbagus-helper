# masbagus-helper

Bot for my community Discord, integrated with the FiveM Creators website backend
(tickets, testimonials, honeypot anti-spam).

## Available commands

Moderation / fun:

- `/prunespecial [amount]`
- `/prune [amount]`
- `/iseng`
- `/ping`

Website integration (server must be linked with `/verify` first):

- `/verify <key>` — link this server to your FiveM Creators account. **Server owner only.**
- `/testimonial` — rate & review a product; mirrors the review (with product name) to the testimonial channel. **Any member.**

Management (**server owner only**, server must be linked):

- `/setconfig` — guided channel pickers: ticket log, honeypot, honeypot log, testimonial channel, ticket category.
- `/ticketmsg` — set the message shown inside a newly opened ticket (Discord markdown).
- `/setclosemsg` — set the DM sent to the ticket owner when their ticket is closed.
- `/setsupport` — post a support panel with a **Create ticket** button + custom message.
- `/closerequest` — inside a ticket, ping the owner with a **Close** button.

## Installation

1. Node.js v18+ installed. Run `npm install`.
2. Copy `.env.example` to `.env` and fill it in:

```
TOKEN=
ENV=development                 # development = register commands per-guild (instant); production = global (~1h)

API_BASE_URL=https://masbagus.id/api/bot   # public backend URL + /api/bot (no trailing slash)
DISCORD_BOT_API_KEY=            # shared machine secret (SAME value on bot + backend)
DISCORD_CREATOR_KEY=            # optional fallback; normally set per-server via /verify
```

3. **Discord Developer Portal → Bot:** enable privileged intents **MESSAGE CONTENT** and
   **SERVER MEMBERS**.
4. **Invite with permissions:** `Manage Channels` (create/delete tickets, place under category),
   `Manage Messages` (delete honeypot messages), `Moderate Members` (timeout honeypot triggers),
   `Read Message History` (build transcripts). The bot role must sit **above** the roles of
   members it should time out.
5. Run with `node main.js` (or `npm run dev` for auto-reload).

## First-time setup (run in your server, in order)

Everything below is done with slash commands — no env editing per server.

1. **Link the server** — `/verify key:<fcb_...>` (server owner). Get the key from the website
   Hub → **Bot API Key**. The key is saved per-server in `data/store.json`; this enables every
   other integration command.

2. **Set the channels** — `/setconfig`. Pick a channel for each:
   - **Ticket log** — where ticket open/close events + transcripts are posted.
   - **Honeypot** — the trap channel; any non-bot message here = auto-timeout.
   - **Honeypot log** — where honeypot triggers are reported.
   - **Testimonial** — where `/testimonial` reviews are mirrored.
   - **Ticket category** — new ticket channels are created under this category (optional;
     unset = created at the top).

   Each pick saves immediately. Re-run `/setconfig` any time to change them.

3. **Custom messages**
   - `/ticketmsg` — the message shown inside a new ticket channel (markdown supported).
   - `/setclosemsg` — the DM sent to the ticket owner on close. Default asks for a
     `/testimonial` review and notes the transcript is attached.

4. **Post the support panel** — `/setsupport` (run in the channel where the panel should live).
   Type the panel message; the bot posts it with a **Create ticket** button.

### How tickets work

- Member clicks **Create ticket** → a private `ticket-<user>` channel is created (under the
  configured category, else at top), showing your `/ticketmsg` message + a **Close** button.
- `/closerequest` (owner) posts a close prompt that pings the ticket owner.
- On **Close**: the bot builds an HTML transcript of the whole conversation, DMs it to the
  ticket owner with your `/setclosemsg` message, posts it to the ticket-log channel, then
  deletes the channel after 5s. Closeable by the ticket owner or staff with `Manage Channels`.

### How the honeypot works

Any non-bot message in the configured **honeypot** channel is deleted and the author is timed
out (28 days), with a report sent to the **honeypot log** channel. The bot also posts + pins a
bilingual "do not chat here" warning in the honeypot channel on startup.

## Notes

- **Storage split:** per-server channel config, ticket open/close messages, and the verify
  link live in the **backend** (via the bot API). Only the creator key, testimonial channel,
  and support-panel text are local in `data/store.json` (gitignored).
- **Single-creator/multi-server:** each server stores its own creator key from `/verify`, so
  one bot instance can serve multiple linked servers.
