'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  emptyState, productionConfigurationError, validateImportState,
  createFirestorePersistence,
} = require('../firestore-store');

class FakeDoc {
  constructor(store, collection, id) { this.store = store; this.collection = collection; this.id = id; }
  async get() { const value = this.store.get(`${this.collection}/${this.id}`); return { exists: Boolean(value), id: this.id, data: () => value }; }
}
class FakeCollection {
  constructor(store, name) { this.store = store; this.name = name; }
  doc(id) { return new FakeDoc(this.store, this.name, id); }
  async get() {
    const prefix = `${this.name}/`;
    const docs = [...this.store.entries()].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ id: key.slice(prefix.length), data: () => value }));
    return { docs };
  }
}
class FakeTransaction {
  constructor(store) { this.store = store; this.writes = []; }
  async get(ref) { return ref.get(); }
  set(ref, value) { this.writes.push(() => this.store.set(`${ref.collection}/${ref.id}`, value)); }
  create(ref, value) { this.set(ref, value); }
  delete(ref) { this.writes.push(() => this.store.delete(`${ref.collection}/${ref.id}`)); }
  apply() { this.writes.forEach((write) => write()); }
}
class FakeFirestore {
  constructor() { this.store = new Map(); }
  collection(name) { return new FakeCollection(this.store, name); }
  async runTransaction(callback) { const tx = new FakeTransaction(this.store); const result = await callback(tx); tx.apply(); return result; }
}

test('production refuses missing Firestore configuration', () => {
  assert.equal(productionConfigurationError({ NODE_ENV: 'production' }).code, 'FIRESTORE_REQUIRED');
  assert.equal(productionConfigurationError({ NODE_ENV: 'development' }), null);
});

test('import validation preserves stable IDs and rejects duplicates', () => {
  const state = emptyState();
  state.users['42'] = { telegramId: '42', points: 3 };
  assert.equal(validateImportState(state).users['42'].telegramId, '42');
  assert.throws(() => validateImportState({ ...emptyState(), orders: [{ id: 'same' }, { id: 'same' }] }), /duplicate stable ID/);
});

test('transaction commits separate records and operation IDs are idempotent', async () => {
  const firestore = new FakeFirestore();
  const persistence = createFirestorePersistence({ firestore, env: { NODE_ENV: 'development' } });
  const state = emptyState();
  state.users['42'] = { telegramId: '42', points: 10 };
  state.settings.provider = { baseUrl: 'https://provider.example', apiKeyCiphertext: 'ciphertext-only' };
  state.settings.tiktok = { cookieCiphertext: 'encrypted-only', connected: true, username: 'wahmsec' };
  state.settings.topupConfig = { customPointsPerStar: 12 };
  state.settings.promotion = { enabled: false, title: 'Paused campaign', description: 'Not accepting requests.', audienceText: 'Arabic audience.', networkText: 'Telegram network.', notice: 'Paused.' };
  state.promotionRequests.push({ id: 'promo_1', userId: '42', target: 'https://t.me/samplechannel', status: 'pending' });
  await persistence.commit(state, 'op-1');
  const loaded = await persistence.load();
  assert.equal(loaded.users['42'].points, 10);
  assert.equal(firestore.store.get('promotionRequests/promo_1').target, 'https://t.me/samplechannel');
  assert.equal(loaded.promotionRequests[0].status, 'pending');
  assert.equal(loaded.settings.provider.apiKeyCiphertext, 'ciphertext-only');
  assert.equal(loaded.settings.tiktok.cookieCiphertext, 'encrypted-only');
  assert.equal(loaded.settings.tiktok.username, 'wahmsec');
  assert.equal(loaded.settings.topupConfig.customPointsPerStar, 12);
  assert.equal(firestore.store.get('settings/provider').promotion.title, 'Paused campaign');
  assert.equal(loaded.settings.promotion.enabled, false);
  assert.equal(loaded.settings.promotion.networkText, 'Telegram network.');
  const result = await persistence.transaction((current) => ({ state: current, value: 'ok' }), 'op-2');
  assert.equal(result.value, 'ok');
  const replay = await persistence.transaction(() => { throw new Error('replay must not execute mutator'); }, 'op-2');
  assert.equal(replay.value, 'ok');
  assert.ok(firestore.store.has('_persistence/state'));
});

test('legacy and Telegram task completion records persist and remain append-only', async () => {
  const firestore = new FakeFirestore();
  const persistence = createFirestorePersistence({ firestore, env: { NODE_ENV: 'development' } });
  const state = emptyState();
  state.tasks.push({ id: 'home-screen-shortcut', type: 'home_screen', rewardPoints: 10, enabled: true });
  state.homeScreenCompletions.push({ id: '8349168441', userId: '8349168441', taskId: 'home-screen-shortcut', rewardPoints: 10, sourceEvent: 'homeScreenAdded' });
  state.tasks.push({ id: 'task_channel', type: 'telegram_membership', chatId: '@samplechannel', rewardPoints: 10, enabled: true });
  state.taskCompletions.push({ id: 'telegram_membership_task_channel_42', userId: '42', taskId: 'task_channel', chatId: '@samplechannel', rewardPoints: 10, source: 'getChatMember' });
  await persistence.commit(state);
  assert.ok(firestore.store.has('homeScreenCompletions/8349168441'));
  const loaded = await persistence.load();
  assert.equal(loaded.homeScreenCompletions.length, 1);
  assert.equal(loaded.homeScreenCompletions[0].userId, '8349168441');
  assert.equal(loaded.tasks[0].id, 'home-screen-shortcut');
  assert.equal(loaded.taskCompletions.length, 1);
  assert.equal(loaded.taskCompletions[0].taskId, 'task_channel');
  const stale = structuredClone(loaded);
  stale.homeScreenCompletions = [];
  stale.taskCompletions = [];
  await persistence.commit(stale);
  assert.equal((await persistence.load()).homeScreenCompletions.length, 1);
  assert.equal((await persistence.load()).taskCompletions.length, 1);
  await persistence.transaction((current) => {
    current.homeScreenCompletions[0].rewardPoints = 999;
    current.taskCompletions[0].rewardPoints = 999;
    return { state: current };
  });
  assert.equal((await persistence.load()).homeScreenCompletions[0].rewardPoints, 10);
  assert.equal((await persistence.load()).taskCompletions[0].rewardPoints, 10);
  assert.throws(() => validateImportState({
    ...loaded,
    homeScreenCompletions: [
      { id: '8349168441', userId: '8349168441' },
      { id: '8349168441', userId: '8349168441' },
    ],
  }), /duplicate stable ID in homeScreenCompletions/);
});
