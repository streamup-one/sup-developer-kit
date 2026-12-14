import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCatalog,
  githubRawCandidates,
  isSafeHTTPSURL,
  validateSubmissionDocument
} from '../src/repository.mjs';

test('only credential-free HTTPS manifest URLs are accepted', () => {
  assert.equal(isSafeHTTPSURL('https://example.com/manifest.json', { manifest: true }), true);
  assert.equal(isSafeHTTPSURL('http://example.com/manifest.json', { manifest: true }), false);
  assert.equal(isSafeHTTPSURL('https://user:pass@example.com/manifest.json', { manifest: true }), false);
  assert.equal(isSafeHTTPSURL('https://example.com/addon.json', { manifest: true }), false);
  assert.equal(isSafeHTTPSURL('https://127.0.0.1/manifest.json', { manifest: true }), false);
  assert.equal(isSafeHTTPSURL('https://192.168.1.5/manifest.json', { manifest: true }), false);
  assert.equal(isSafeHTTPSURL('https://metadata.internal/manifest.json', { manifest: true }), false);
});

test('GitHub file and repository links resolve to raw JSON candidates', () => {
  assert.deepEqual(
    githubRawCandidates('https://github.com/example/addon/blob/main/streamup-addon.json'),
    ['https://raw.githubusercontent.com/example/addon/main/streamup-addon.json']
  );
  const repositoryCandidates = githubRawCandidates('https://github.com/example/addon');
  assert.ok(repositoryCandidates.includes('https://raw.githubusercontent.com/example/addon/main/addon.json'));
  assert.ok(repositoryCandidates.includes('https://raw.githubusercontent.com/example/addon/master/manifest.json'));
});

test('submission validation fetches and records the canonical manifest identity', async () => {
  const response = {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify({
      id: 'example.manifest',
      name: 'Example',
      version: '1.0.0',
      resources: ['stream'],
      types: ['movie']
    })
  };
  const item = await validateSubmissionDocument({
    id: 'example',
    name: 'Example Addon',
    description: 'A test addon.',
    manifestURL: 'https://example.com/manifest.json'
  }, 'https://example.com/addon.json', 'verified', async () => response);

  assert.equal(item.manifestID, 'example.manifest');
  assert.equal(item.category, 'verified');
});

test('Comet is published with required personal debrid setup', async () => {
  const response = {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify({
      id: 'comet.example',
      name: 'Comet (example)',
      version: '2.0.0',
      resources: ['stream'],
      types: ['movie', 'series'],
      behaviorHints: { configurable: true }
    })
  };
  const item = await validateSubmissionDocument({
    id: 'comet',
    name: 'Comet (example)',
    description: 'Comet',
    manifestURL: 'https://comet.example.com/manifest.json'
  }, 'https://example.com/addon.json', 'verified', async () => response);

  assert.deepEqual(item.setup, {
    required: true,
    kind: 'debrid',
    usesStreamUpDebrid: false,
    configurationURL: 'https://comet.example.com/configure'
  });
});

test('duplicate manifests prefer the verified category', () => {
  const shared = {
    id: 'example',
    manifestID: 'example.manifest',
    name: 'Example',
    description: 'Example',
    manifestURL: 'https://example.com/manifest.json',
    author: null,
    iconURL: null,
    sourceURL: null,
    tags: [],
    updatedAt: '2026-08-05T00:00:00Z'
  };
  const catalog = buildCatalog('Test', [
    { ...shared, category: 'verified', updatedAt: '2026-08-05T02:00:00Z' },
    { ...shared, category: 'beta', updatedAt: '2026-08-05T03:00:00Z' }
  ]);
  assert.equal(catalog.document.addons.length, 1);
  assert.equal(catalog.document.addons[0].category, 'verified');
});
