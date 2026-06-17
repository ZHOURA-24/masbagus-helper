// Central config — edit channel/role IDs here, not in the code.
module.exports = {
  channels: {
    // Honeypot trap channel: any non-bot message here gets the author timed out.
    honeypot: '1506584557460389888',
    // Where honeypot trigger logs are posted.
    log: '694946864948314222',
    // Channels that require a link, attachment, or code block — plain chat gets pruned.
    sharing: [
      '690042077303930894',
      '968721545054810152',
      '817182866252234762',
      '817183333149573171',
      '817205303170695208',
      '835011845072224256',
      '821591833662324736',
      '954264028572688404',
    ],
    // Channel where users type a language to self-assign a role.
    takeRole: ['833603821149224980'],
  },
  // Role names assigned in the take-role channel, keyed by the typed keyword.
  roles: {
    english: 'English',
    indonesia: 'Indonesia',
  },
  // Timeout length applied to honeypot triggers.
  honeypotTimeoutMs: 28 * 24 * 60 * 60 * 1000, // 28 days
};
