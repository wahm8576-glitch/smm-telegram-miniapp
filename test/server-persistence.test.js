'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { emptyState } = require('../firestore-store');

// Force the server module down its Firestore path without creating a local JSON
// file. The test injects a fake persistence object into initializeStore().
process.env.FIRESTORE_PROJECT_ID = 'fake-project-for-tests';
process.env.DATA_FILE = `/tmp/wahm-smm-no-local-${process.pid}.json`;
const server = require('../server');

function stateWithExistingData() {
  const state = emptyState();
  state.users['42'] = { telegramId: '42', displayName: 'Existing', points: 17 };
  state.services.push({ id: 'existing-service', name: 'Existing service', enabled: false });
  state.settings.provider = { baseUrl: 'https://provider.example', apiKeyCiphertext: 'ciphertext' };
  return state;
}

test('startup loads existing Firestore state before adding defaults and committing', async () => {
  const existing = stateWithExistingData();
  const commits = [];
  const persistence = {
    async load() { return structuredClone(existing); },
    async commit(snapshot) { commits.push(snapshot); },
  };

  const loaded = await server.initializeStore({ persistence });
  assert.equal(loaded.users['42'].points, 17);
  assert.equal(loaded.settings.provider.apiKeyCiphertext, 'ciphertext');
  assert.ok(loaded.services.some((service) => service.id === 'existing-service'));
  assert.ok(loaded.services.some((service) => service.id === 'tiktok_comment_likes'));
  assert.equal(commits.length, 1);
});

test('a rejected durable write is rejected immediately and subsequent writes remain fail-closed', async () => {
  let attempts = 0;
  let fail = false;
  const persistence = {
    async load() { return emptyState(); },
    async commit() { attempts += 1; if (fail) throw new Error('fake Firestore outage'); },
  };

  await server.initializeStore({ persistence });
  fail = true;
  await assert.rejects(server.persist(), /fake Firestore outage/);
  await assert.rejects(server.persist(), /fake Firestore outage/);
  assert.equal(attempts, 2); // one startup commit plus one attempted application write
  assert.match(server.getPersistenceFailure().message, /fake Firestore outage/);
});
