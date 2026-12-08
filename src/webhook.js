import { config } from './config.js';

const COLORS = { acted: 0xe03131, skipped: 0xf59f00, error: 0x868e96 };

export async function logEvent({ level, title, member, channel, details }) {
  const line = `[${level}] ${title} — ${member?.user?.tag ?? 'unknown'}${details ? ` (${details})` : ''}`;
  console.log(line);

  if (!config.webhookUrl) return;

  const body = {
    username: 'mute-police',
    embeds: [
      {
        title,
        color: COLORS[level] ?? COLORS.error,
        timestamp: new Date().toISOString(),
        fields: [
          { name: 'Member', value: member ? `<@${member.id}> (\`${member.id}\`)` : 'unknown' },
          { name: 'Channel', value: channel ? `<#${channel.id}>` : 'n/a', inline: true },
          { name: 'Action', value: config.dryRun ? `${config.action} (dry run)` : config.action, inline: true },
          ...(details ? [{ name: 'Details', value: details }] : []),
        ],
      },
    ],
  };

  try {
    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      console.error(`Webhook rejected the log: ${response.status} ${await response.text()}`);
    }
  } catch (error) {
    console.error(`Webhook log failed: ${error.message}`);
  }
}
