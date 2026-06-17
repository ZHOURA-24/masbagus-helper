// Builds a self-contained HTML transcript of every message in a ticket channel.
// Returns { buffer, filename } — create a fresh AttachmentBuilder per send.
const { AttachmentBuilder } = require('discord.js');

function escapeHtml(str = '') {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Fetch all messages oldest-first (Discord caps each fetch at 100).
async function fetchAllMessages(channel) {
  const all = [];
  let before;
  for (;;) {
    const opts = { limit: 100 };
    if (before) opts.before = before;
    const batch = await channel.messages.fetch(opts);
    if (batch.size === 0) break;
    all.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  return all.reverse();
}

function renderMessage(msg) {
  const ts = msg.createdAt.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const name = escapeHtml(msg.member?.displayName || msg.author.username);
  const avatar = msg.author.displayAvatarURL({ extension: 'png', size: 64 });

  let body = msg.content ? `<div class="content">${escapeHtml(msg.content).replace(/\n/g, '<br>')}</div>` : '';

  const atts = [...msg.attachments.values()];
  if (atts.length) {
    body += '<div class="attachments">' +
      atts.map((a) => `<a href="${escapeHtml(a.url)}">📎 ${escapeHtml(a.name)}</a>`).join('<br>') +
      '</div>';
  }

  for (const emb of msg.embeds) {
    const parts = [];
    if (emb.title) parts.push(`<strong>${escapeHtml(emb.title)}</strong>`);
    if (emb.description) parts.push(escapeHtml(emb.description).replace(/\n/g, '<br>'));
    if (parts.length) body += `<div class="embed">${parts.join('<br>')}</div>`;
  }

  if (!body) body = '<div class="content empty"><em>[no text content]</em></div>';

  return `
    <div class="msg">
      <img class="avatar" src="${escapeHtml(avatar)}" alt="">
      <div class="msg-body">
        <div class="meta"><span class="author">${name}</span><span class="ts">${ts}</span></div>
        ${body}
      </div>
    </div>`;
}

async function buildTranscript(channel) {
  const messages = await fetchAllMessages(channel);
  const guildName = escapeHtml(channel.guild?.name || '');
  const channelName = escapeHtml(channel.name);
  const generated = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Transcript — ${channelName}</title>
<style>
  body { background:#313338; color:#dbdee1; font-family:'gg sans',system-ui,Arial,sans-serif; margin:0; padding:24px; }
  .header { border-bottom:1px solid #3f4147; padding-bottom:12px; margin-bottom:16px; }
  .header h1 { font-size:18px; margin:0 0 4px; color:#fff; }
  .header .sub { font-size:13px; color:#949ba4; }
  .msg { display:flex; gap:12px; padding:6px 0; }
  .avatar { width:40px; height:40px; border-radius:50%; flex-shrink:0; }
  .meta { font-size:13px; margin-bottom:2px; }
  .author { color:#fff; font-weight:600; margin-right:8px; }
  .ts { color:#949ba4; font-size:11px; }
  .content { font-size:15px; line-height:1.4; white-space:normal; word-break:break-word; }
  .content.empty { color:#949ba4; }
  .attachments a { color:#00a8fc; text-decoration:none; font-size:14px; }
  .embed { border-left:4px solid #5865f2; background:#2b2d31; padding:8px 12px; margin-top:4px; border-radius:4px; font-size:14px; }
</style></head>
<body>
  <div class="header">
    <h1>#${channelName}</h1>
    <div class="sub">${guildName} · ${messages.length} messages · generated ${generated}</div>
  </div>
  ${messages.map(renderMessage).join('')}
</body></html>`;

  const safe = channel.name.replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'ticket';
  const filename = `transcript-${safe}-${Date.now()}.html`;
  return { buffer: Buffer.from(html, 'utf8'), filename };
}

// Convenience: a ready-to-send attachment from a built transcript.
function toAttachment({ buffer, filename }) {
  return new AttachmentBuilder(buffer, { name: filename });
}

module.exports = { buildTranscript, toAttachment };
