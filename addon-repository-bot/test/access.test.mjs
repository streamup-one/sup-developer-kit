import test from 'node:test';
import assert from 'node:assert/strict';
import { bearerToken, verifyDiscordMembership } from '../src/access.mjs';

test('catalog access requires a Discord bearer token', async () => {
  assert.equal(bearerToken(''), null);
  assert.equal(bearerToken('Basic credentials'), null);

  const result = await verifyDiscordMembership('', {
    guildID: '123',
    fetchImpl: async () => { throw new Error('fetch should not run'); }
  });
  assert.equal(result.allowed, false);
  assert.equal(result.status, 401);
});

test('catalog access requires completed membership', async () => {
  const result = await verifyDiscordMembership('Bearer member-token', {
    guildID: '123',
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers.Authorization, 'Bearer member-token');
      return {
        status: 200,
        async json() { return { pending: true }; }
      };
    }
  });

  assert.equal(result.allowed, false);
  assert.equal(result.code, 'discord_membership_pending');
});

test('catalog access allows a confirmed member', async () => {
  const result = await verifyDiscordMembership('Bearer member-token', {
    guildID: '123',
    fetchImpl: async () => ({
      status: 200,
      async json() { return { pending: false }; }
    })
  });

  assert.equal(result.allowed, true);
});

test('with no Discord server set, the catalog is open', async () => {
  const result = await verifyDiscordMembership('', {
    guildID: undefined,
    fetchImpl: async () => { throw new Error('fetch should not run'); }
  });
  assert.equal(result.allowed, true);
});
