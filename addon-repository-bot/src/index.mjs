import { createServer } from 'node:http';
import {
  Client,
  Events,
  GatewayIntentBits
} from 'discord.js';
import {
  buildCatalog,
  CATEGORY_CHANNEL_KEYS,
  resolveMessageSubmission
} from './repository.mjs';
import { verifyDiscordMembership } from './access.mjs';

const requiredEnvironment = [
  'DISCORD_BOT_TOKEN',
  'DISCORD_DEVELOPER_UPLOADS_CHANNEL_ID',
  ...CATEGORY_CHANNEL_KEYS.values()
];
const missingEnvironment = requiredEnvironment.filter((key) => !process.env[key]);
if (missingEnvironment.length) {
  throw new Error(`Missing environment variables: ${missingEnvironment.join(', ')}`);
}

const repositoryName = process.env.REPOSITORY_NAME || 'sUP Add-on Repository';
const developerChannelID = process.env.DISCORD_DEVELOPER_UPLOADS_CHANNEL_ID;
const categoryByChannelID = new Map(
  [...CATEGORY_CHANNEL_KEYS].map(([category, environmentKey]) => [process.env[environmentKey], category])
);
const refreshInterval = Math.max(60_000, Number(process.env.CATALOG_REFRESH_INTERVAL_MS || 300_000));
let catalog = buildCatalog(repositoryName, []);
let refreshPromise = null;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

async function recentMessages(channelID) {
  const channel = await client.channels.fetch(channelID);
  if (!channel?.isTextBased() || !('messages' in channel)) {
    throw new Error(`Channel ${channelID} is not a text channel.`);
  }
  return [...(await channel.messages.fetch({ limit: 100 })).values()]
    .filter((message) => !message.author.bot)
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

async function rebuildCatalog() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const entries = [];
    for (const [channelID, category] of categoryByChannelID) {
      const messages = await recentMessages(channelID);
      for (const message of messages) {
        try {
          entries.push(await resolveMessageSubmission(message, category));
        } catch (error) {
          console.warn(`Skipping invalid ${category} submission ${message.id}: ${error.message}`);
        }
      }
    }
    catalog = buildCatalog(repositoryName, entries);
    console.log(`Catalog rebuilt with ${catalog.document.addons.length} addon(s).`);
  })().finally(() => { refreshPromise = null; });
  return refreshPromise;
}

async function validateDeveloperUpload(message) {
  try {
    const item = await resolveMessageSubmission(message, 'beta');
    await message.reply({
      content: `✅ **${item.name}** passed validation. A moderator can now repost it in **verified-addons** or **beta-addons** to publish it.`,
      allowedMentions: { repliedUser: false }
    });
  } catch (error) {
    await message.reply({
      content: `❌ This submission could not be validated: ${String(error.message).slice(0, 1_500)}`,
      allowedMentions: { repliedUser: false }
    });
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Discord bot signed in as ${readyClient.user.tag}.`);
  await rebuildCatalog().catch((error) => console.error('Initial catalog rebuild failed:', error));
  setInterval(() => {
    rebuildCatalog().catch((error) => console.error('Scheduled catalog rebuild failed:', error));
  }, refreshInterval).unref();
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (message.channelId === developerChannelID) {
    await validateDeveloperUpload(message);
    return;
  }
  if (categoryByChannelID.has(message.channelId)) {
    await rebuildCatalog().catch((error) => console.error('Catalog rebuild failed:', error));
  }
});

client.on(Events.MessageUpdate, async (_oldMessage, newMessage) => {
  if (categoryByChannelID.has(newMessage.channelId)) {
    await rebuildCatalog().catch((error) => console.error('Catalog rebuild failed:', error));
  }
});

client.on(Events.MessageDelete, async (message) => {
  if (categoryByChannelID.has(message.channelId)) {
    await rebuildCatalog().catch((error) => console.error('Catalog rebuild failed:', error));
  }
});

function jsonResponse(response, status, body) {
  response.writeHead(status, {
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/json; charset=utf-8'
  });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  const requestURL = new URL(request.url || '/', 'http://localhost');
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end('Method not allowed');
    return;
  }

  if (requestURL.pathname === '/health') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({
      ok: client.isReady(),
      addons: catalog.document.addons.length,
      generatedAt: catalog.document.generatedAt
    }));
    return;
  }

  if (requestURL.pathname === '/catalog.json' || requestURL.pathname === '/api/addons') {
    try {
      const membership = await verifyDiscordMembership(request.headers.authorization);
      if (!membership.allowed) {
        jsonResponse(response, membership.status, {
          code: membership.code,
          error: membership.error
        });
        return;
      }
    } catch (error) {
      console.error('Discord membership verification failed:', error);
      jsonResponse(response, 503, {
        code: 'discord_verification_unavailable',
        error: 'Discord membership could not be verified right now.'
      });
      return;
    }

    response.writeHead(200, {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'application/json; charset=utf-8',
      ETag: catalog.etag
    });
    response.end(catalog.body);
    return;
  }

  response.writeHead(404).end('Not found');
});

const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`Catalog server listening on port ${port}.`));
await client.login(process.env.DISCORD_BOT_TOKEN);
