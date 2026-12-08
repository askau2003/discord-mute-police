const bool = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const idList = (value) =>
  new Set(
    (value ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  );

const int = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const token = process.env.DISCORD_TOKEN;
if (!token) {
  throw new Error('DISCORD_TOKEN is required. A webhook URL alone cannot moderate voice.');
}

const action = (process.env.ACTION ?? 'disconnect').toLowerCase();
if (!['kick', 'disconnect'].includes(action)) {
  throw new Error(`ACTION must be "kick" or "disconnect", got "${action}".`);
}

const watch = new Set(
  (process.env.WATCH ?? 'mute,deaf')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean),
);
for (const entry of watch) {
  if (!['mute', 'deaf'].includes(entry)) {
    throw new Error(`WATCH accepts "mute" and "deaf", got "${entry}".`);
  }
}

export const config = {
  token,
  action,
  watch,
  guildIds: idList(process.env.GUILD_IDS),
  exemptRoleIds: idList(process.env.EXEMPT_ROLE_IDS),
  exemptUserIds: idList(process.env.EXEMPT_USER_IDS),
  exemptChannelIds: idList(process.env.EXEMPT_CHANNEL_IDS),
  graceMs: int(process.env.GRACE_MS, 0),
  webhookUrl: process.env.WEBHOOK_URL ?? '',
  dryRun: bool(process.env.DRY_RUN, false),
  reason: process.env.REASON ?? 'Self-muted or self-deafened in a voice channel',
};
