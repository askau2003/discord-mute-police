import { PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';
import { logEvent } from './webhook.js';

export const isExempt = (member, channelId) =>
  config.exemptUserIds.has(member.id) ||
  config.exemptChannelIds.has(channelId) ||
  member.roles.cache.some((role) => config.exemptRoleIds.has(role.id));

export async function enforce(state, offence) {
  const member = state.member;
  const channel = state.channel;

  if (!state.guild.members.me?.permissions.has(PermissionFlagsBits.MoveMembers)) {
    await logEvent({ level: 'error', title: 'Missing permission', member, channel, details: 'Bot lacks Move Members' });
    return;
  }

  if (config.dryRun) {
    await logEvent({ level: 'skipped', title: `Would disconnect (${offence})`, member, channel, details: 'DRY_RUN=true' });
    return;
  }

  try {
    await member.voice.disconnect(`${config.reason}: ${offence}`);
    await logEvent({ level: 'acted', title: `🚜 Hour farmer caught — disconnected (${offence})`, member, channel });
  } catch (error) {
    await logEvent({ level: 'error', title: 'Failed to disconnect', member, channel, details: error.message });
  }
}
