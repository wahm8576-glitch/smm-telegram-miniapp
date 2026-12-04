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
  state.settings.topupConfig = { customPointsPerStar: 12 };
  await persistence.commit(state, 'op-1');
  const loaded = await persistence.load();
  assert.equal(loaded.users['42'].points, 10);
  assert.equal(loaded.settings.provider.apiKeyCiphertext, 'ciphertext-only');
  assert.equal(loaded.settings.topupConfig.customPointsPerStar, 12);
  const result = await persistence.transaction((current) => ({ state: current, value: 'ok' }), 'op-2');
  assert.equal(result.value, 'ok');
  const replay = await persistence.transaction(() => { throw new Error('replay must not execute mutator'); }, 'op-2');
  assert.equal(replay.value, 'ok');
  assert.ok(firestore.store.has('_persistence/state'));
});
