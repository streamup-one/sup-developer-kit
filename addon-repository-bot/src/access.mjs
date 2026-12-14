const DISCORD_API = 'https://discord.com/api/v10';

export function bearerToken(authorization = '') {
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
  return match ? match[1] : null;
}

// With no server ID set (DISCORD_GUILD_ID), the catalog is open to everyone.
export async function verifyDiscordMembership(
  authorization,
  {
    fetchImpl = fetch,
    guildID = process.env.DISCORD_GUILD_ID
  } = {}
) {
  if (!guildID) return { allowed: true };
  const token = bearerToken(authorization);
  if (!token) {
    return {
      allowed: false,
      status: 401,
      code: 'discord_authorization_required',
      error: 'Connect Discord to access the add-on repository.'
    };
  }

  const response = await fetchImpl(
    `${DISCORD_API}/users/@me/guilds/${guildID}/member`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'User-Agent': 'sUP-Addon-Repository-Bot/1.0'
      },
      signal: AbortSignal.timeout(8_000)
    }
  );

  if (response.status === 200) {
    const member = await response.json();
    if (member.pending === true) {
      return {
        allowed: false,
        status: 403,
        code: 'discord_membership_pending',
        error: 'Finish the Discord membership steps before opening the add-on repository.'
      };
    }
    return { allowed: true };
  }

  if (response.status === 404) {
    return {
      allowed: false,
      status: 403,
      code: 'discord_membership_required',
      error: 'Join the Discord server to open the add-on repository.'
    };
  }

  if (response.status === 401) {
    return {
      allowed: false,
      status: 401,
      code: 'invalid_discord_token',
      error: 'Discord authorization expired. Connect again.'
    };
  }

  if (response.status === 403) {
    return {
      allowed: false,
      status: 403,
      code: 'discord_authorization_required',
      error: 'Approve Discord membership access to open the add-on repository.'
    };
  }

  throw new Error(`Discord membership check returned ${response.status}.`);
}
