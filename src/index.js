import { Client, Events, GatewayIntentBits, PermissionFlagsBits } from 'discord.js';
import { config } from './config.js';
import { logEvent } from './webhook.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMembers],
});

const pending = new Map();

const offenceOf = (state) => {
  if (!state.channelId) return null;
  if (config.watch.has('deaf') && state.selfDeaf) return 'self-deafened';
  if (config.watch.has('mute') && state.selfMute) return 'self-muted';
  return null;
};

const isExempt = (member, channelId) =>
  config.exemptUserIds.has(member.id) ||
  config.exemptChannelIds.has(channelId) ||
  member.roles.cache.some((role) => config.exemptRoleIds.has(role.id));

async function enforce(state, offence) {
  const member = state.member;
  const channel = state.channel;

  const required = config.action === 'kick' ? PermissionFlagsBits.KickMembers : PermissionFlagsBits.MoveMembers;
  if (!state.guild.members.me?.permissions.has(required)) {
    await logEvent({
      level: 'error',
      title: 'Missing permission',
      member,
      channel,
      details: `Bot lacks ${config.action === 'kick' ? 'Kick Members' : 'Move Members'}`,
    });
    return;
  }

  // member.kickable also covers role hierarchy and guild ownership, which permissions alone do not.
  if (config.action === 'kick' && !member.kickable) {
    await logEvent({ level: 'skipped', title: 'Not kickable', member, channel, details: 'Role hierarchy or guild owner' });
    return;
  }

  if (config.dryRun) {
    await logEvent({ level: 'skipped', title: `Would ${config.action} (${offence})`, member, channel, details: 'DRY_RUN=true' });
    return;
  }

  try {
    if (config.action === 'kick') {
      await member.kick(`${config.reason}: ${offence}`);
    } else {
      await member.voice.disconnect(`${config.reason}: ${offence}`);
    }
    await logEvent({ level: 'acted', title: `${config.action === 'kick' ? 'Kicked' : 'Disconnected'} (${offence})`, member, channel });
  } catch (error) {
    await logEvent({ level: 'error', title: `Failed to ${config.action}`, member, channel, details: error.message });
  }
}

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  const member = newState.member;
  if (!member || member.user.bot) return;
  if (config.guildIds.size > 0 && !config.guildIds.has(newState.guild.id)) return;

  const key = `${newState.guild.id}:${member.id}`;
  const offence = offenceOf(newState);

  if (!offence) {
    const timer = pending.get(key);
    if (timer) {
      clearTimeout(timer);
      pending.delete(key);
    }
    return;
  }

  if (isExempt(member, newState.channelId)) return;
  if (pending.has(key)) return;

  if (config.graceMs === 0) {
    await enforce(newState, offence);
    return;
  }

  pending.set(
    key,
    setTimeout(async () => {
      pending.delete(key);
      // Re-read live state: the member may have unmuted or left during the grace period.
      const current = newState.guild.voiceStates.cache.get(member.id);
      const stillOffending = current && offenceOf(current);
      if (stillOffending) await enforce(current, stillOffending);
    }, config.graceMs),
  );
});

client.once(Events.ClientReady, (ready) => {
  console.log(
    `Logged in as ${ready.user.tag} — action=${config.action} watch=${[...config.watch].join(',')} grace=${config.graceMs}ms dryRun=${config.dryRun}`,
  );
});

process.on('SIGINT', () => client.destroy().finally(() => process.exit(0)));
process.on('SIGTERM', () => client.destroy().finally(() => process.exit(0)));

await client.login(config.token);
