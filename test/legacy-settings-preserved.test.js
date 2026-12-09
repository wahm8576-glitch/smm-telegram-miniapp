'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { emptyState } = require('../firestore-store');

process.env.FIRESTORE_PROJECT_ID = 'test-project';
process.env.DATA_FILE = `/tmp/wahm-legacy-settings-${process.pid}.json`;
const server = require('../server');

test('retired social-session settings stay stored but are not returned by the active admin dashboard', async () => {
  let saved = emptyState();
  saved.settings.tiktok = { cookieCiphertext: 'encrypted-original-value', connected: true, username: 'legacy-user' };
  const persistence = {
    async load() { return structuredClone(saved); },
    async commit(snapshot) { saved = structuredClone(snapshot); },
  };
  await server.initializeStore({ persistence });
  assert.deepEqual(server.getStore().settings.tiktok, saved.settings.tiktok);
  assert.deepEqual(saved.settings.tiktok, { cookieCiphertext: 'encrypted-original-value', connected: true, username: 'legacy-user' });
});
