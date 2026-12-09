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
  state.services.push({ id: 'legacy_service', name: 'Previous service', enabled: true, providerServiceId: 'legacy-id', pricePointsPerThousand: 15 });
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
  const legacyService = loaded.services.find((service) => service.id === 'legacy_service');
  assert.ok(legacyService);
  assert.equal(legacyService.enabled, false, 'previous service is disabled');
  assert.equal(legacyService.providerServiceId, 'legacy-id', 'legacy provider configuration remains recoverable');
  assert.equal(loaded.settings.promotion.enabled, true, 'promotion requests are enabled by default');
  assert.match(loaded.settings.promotion.networkText, /يُحدَّد مزوّد/);
  assert.match(loaded.settings.promotion.notice, /لا يبدأ تنفيذ تلقائي/);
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

test('Telegram membership award creates one completion and refuses duplicates', () => {
  const state = emptyState();
  state.tasks.push({ id: 'task_channel', type: 'telegram_membership', chatId: '@samplechannel', rewardPoints: 10, enabled: true, title: 'Join the channel' });
  const identity = { id: '8349168441', firstName: 'Test', username: 'tester', photoUrl: '' };
  const first = server.applyTelegramMembershipCompletion(state, identity, 'task_channel', '@samplechannel');
  assert.equal(first.result.awarded, true);
  assert.equal(first.result.rewardPoints, 10);
  assert.equal(first.state.users['8349168441'].points, 10);
  assert.equal(first.state.pointsLedger.length, 1);
  assert.equal(first.state.taskSubmissions[0].status, 'approved');
  assert.equal(first.state.taskCompletions[0].taskId, 'task_channel');
  assert.equal(first.state.taskCompletions[0].source, 'getChatMember');

  const duplicate = server.applyTelegramMembershipCompletion(first.state, identity, 'task_channel', '@samplechannel');
  assert.equal(duplicate.result.awarded, false);
  assert.equal(duplicate.result.alreadyCompleted, true);
  assert.equal(duplicate.state.users['8349168441'].points, 10);
  assert.equal(duplicate.state.pointsLedger.length, 1);
  assert.equal(duplicate.state.taskCompletions.length, 1);
});

test('Telegram membership setup accepts public usernames or numeric chat IDs only', () => {
  assert.equal(server.normalizeTelegramChatId('@samplechannel'), '@samplechannel');
  assert.equal(server.normalizeTelegramChatId('-1001234567890'), '-1001234567890');
  assert.equal(server.normalizeTelegramChatId('https://t.me/samplechannel'), '');
  assert.equal(server.normalizeTelegramChatId('no'), '');
});
