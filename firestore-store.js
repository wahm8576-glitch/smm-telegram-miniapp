'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const COLLECTIONS = [
  'users', 'orders', 'pointsLedger', 'tasks', 'taskSubmissions',
  'homeScreenCompletions', 'taskCompletions', 'topupPackages', 'topups', 'services', 'promotionRequests', 'settings',
];
const PERMANENT_COLLECTIONS = new Set(['homeScreenCompletions', 'taskCompletions']);
const META_COLLECTION = '_persistence';
const META_ID = 'state';
const IDEMPOTENCY_COLLECTION = '_idempotency';

function emptyState() {
  return {
    version: 2, users: {}, orders: [], pointsLedger: [], tasks: [],
    taskSubmissions: [], homeScreenCompletions: [], taskCompletions: [], topupPackages: [], topups: [], services: [], promotionRequests: [],
    settings: {
      provider: {}, tiktok: {}, topupConfig: { customPointsPerStar: 10 },
      promotion: {
        enabled: true,
        eyebrow: 'ترويج تيليجرام',
        title: 'تمويل قنوات ومجموعات تيليجرام',
        description: 'أرسل رابط القناة أو المجموعة فقط؛ نراجع الطلب ونتواصل معك لتأكيد تفاصيل الحملة قبل التنفيذ.',
        audienceText: 'هدف الحملة: الوصول إلى أعضاء عرب حقيقيين ومتفاعلين عبر ترويج مناسب على تيليجرام.',
        networkText: 'يُحدَّد مزوّد وقنوات الترويج المناسبة بعد مراجعة الطلب.',
        linkLabel: 'رابط القناة أو المجموعة',
        linkHelp: 'أدخل رابطًا عامًا أو رابط دعوة من t.me أو telegram.me.',
        linkPlaceholder: 'https://t.me/YourChannel',
        submitLabel: 'إرسال طلب التمويل',
        notice: 'الطلب للمراجعة فقط؛ لا يبدأ تنفيذ تلقائي ولا يُخصم رصيد في هذه النسخة.',
        pausedText: 'طلبات التمويل متوقفة مؤقتًا. يرجى المحاولة لاحقًا.',
      },
    },
  };
}

function firestoreConfigured(env = process.env) {
  return Boolean(env.FIRESTORE_PROJECT_ID || env.GOOGLE_CLOUD_PROJECT || env.FIREBASE_CONFIG || env.GOOGLE_APPLICATION_CREDENTIALS);
}

function productionConfigurationError(env = process.env) {
  const production = env.NODE_ENV === 'production' || env.RENDER === 'true';
  if (production && !firestoreConfigured(env)) {
    const error = new Error('Firestore is required in production; refusing ephemeral JSON persistence.');
    error.code = 'FIRESTORE_REQUIRED';
    return error;
  }
  return null;
}

function idOf(collection, record) {
  if (collection === 'users') return String(record.telegramId || record.id);
  return String(record.id);
}

function recordsFor(collection, state) {
  if (collection === 'users') return Object.values(state.users || {});
  if (collection === 'settings') return [{
    id: 'provider',
    ...(state.settings && state.settings.provider ? { provider: state.settings.provider } : {}),
    ...(state.settings && state.settings.tiktok ? { tiktok: state.settings.tiktok } : {}),
    ...(state.settings && state.settings.topupConfig ? { topupConfig: state.settings.topupConfig } : {}),
    ...(state.settings && state.settings.promotion ? { promotion: state.settings.promotion } : {}),
  }];
  return Array.isArray(state[collection]) ? state[collection] : [];
}

function normalizeState(raw) {
  const state = { ...emptyState(), ...(raw || {}) };
  state.users = state.users && typeof state.users === 'object' && !Array.isArray(state.users) ? state.users : {};
  for (const collection of COLLECTIONS.filter((name) => name !== 'users' && name !== 'settings')) {
    state[collection] = Array.isArray(state[collection]) ? state[collection] : [];
  }
  const defaults = emptyState().settings;
  state.settings = {
    ...(state.settings && typeof state.settings === 'object' ? state.settings : {}),
    provider: { ...(state.settings && state.settings.provider ? state.settings.provider : {}) },
    tiktok: { ...(state.settings && state.settings.tiktok ? state.settings.tiktok : {}) },
    topupConfig: { ...defaults.topupConfig, ...(state.settings && state.settings.topupConfig ? state.settings.topupConfig : {}) },
    promotion: { ...defaults.promotion, ...(state.settings && state.settings.promotion ? state.settings.promotion : {}) },
  };
  return state;
}

function validateImportState(state) {
  const normalized = normalizeState(state);
  for (const collection of COLLECTIONS) {
    const seen = new Set();
    for (const record of recordsFor(collection, normalized)) {
      const id = idOf(collection, record);
      if (!id || id === 'undefined' || seen.has(id)) throw new Error(`Invalid or duplicate stable ID in ${collection}.`);
      seen.add(id);
    }
  }
  return normalized;
}

function createFirestorePersistence({ firestore, env = process.env } = {}) {
  const configurationError = productionConfigurationError(env);
  if (configurationError) throw configurationError;
  if (!firestore) throw new Error('A Firestore client is required for Firestore persistence.');

  const metaRef = firestore.collection(META_COLLECTION).doc(META_ID);
  const collectionRef = (name) => firestore.collection(name);

  async function readState(transaction) {
    const snapshots = {};
    for (const name of COLLECTIONS) {
      const snap = transaction ? await transaction.get(collectionRef(name)) : await collectionRef(name).get();
      snapshots[name] = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    }
    const state = emptyState();
    state.users = Object.fromEntries((snapshots.users || []).map((item) => [String(item.telegramId || item.id), item]));
    for (const name of COLLECTIONS.filter((item) => item !== 'users' && item !== 'settings')) state[name] = snapshots[name] || [];
    const provider = (snapshots.settings || []).find((item) => item.id === 'provider');
    const defaults = emptyState().settings;
    state.settings = {
      provider: provider && provider.provider && typeof provider.provider === 'object' ? provider.provider : {},
      tiktok: provider && provider.tiktok && typeof provider.tiktok === 'object' ? provider.tiktok : {},
      topupConfig: { ...defaults.topupConfig, ...(provider && provider.topupConfig && typeof provider.topupConfig === 'object' ? provider.topupConfig : {}) },
      promotion: { ...defaults.promotion, ...(provider && provider.promotion && typeof provider.promotion === 'object' ? provider.promotion : {}) },
    };
    return state;
  }

  async function load() {
    const state = await readState();
    return normalizeState(state);
  }

  async function commit(state, operationId) {
    const next = validateImportState(state);
    return firestore.runTransaction(async (transaction) => {
      const metaSnap = await transaction.get(metaRef);
      const currentVersion = metaSnap.exists ? Number(metaSnap.data().version || 0) : 0;
      const current = await readState(transaction);
      if (operationId) {
        const idemRef = firestore.collection(IDEMPOTENCY_COLLECTION).doc(String(operationId));
        const idem = await transaction.get(idemRef);
        if (idem.exists) return idem.data().result;
        transaction.create(idemRef, { result: { version: currentVersion + 1 }, createdAt: new Date().toISOString() });
      }
      // Full-state snapshots require a single application instance; transaction retries
      // do not make stale snapshots from multiple replicas safe.
      for (const name of COLLECTIONS) {
        const before = new Map(recordsFor(name, current).map((item) => [idOf(name, item), item]));
        const after = new Map(recordsFor(name, next).map((item) => [idOf(name, item), item]));
        if (PERMANENT_COLLECTIONS.has(name)) {
          // Completion documents are permanent: stale snapshots must never
          // delete or rewrite an existing user's award record.
          for (const [id, record] of after) if (!before.has(id)) transaction.create(collectionRef(name).doc(id), record);
          continue;
        }
        for (const [id] of before) if (!after.has(id)) transaction.delete(collectionRef(name).doc(id));
        for (const [id, record] of after) transaction.set(collectionRef(name).doc(id), record);
      }
      const result = { version: currentVersion + 1 };
      transaction.set(metaRef, { version: result.version, updatedAt: new Date().toISOString() });
      return result;
    });
  }

  async function transaction(mutator, operationId) {
    return firestore.runTransaction(async (transactionHandle) => {
      const current = await readState(transactionHandle);
      const existingCompletions = new Map([...PERMANENT_COLLECTIONS].map((name) => [name, new Set(recordsFor(name, current).map((item) => idOf(name, item)))]));
      const idemRef = operationId ? firestore.collection(IDEMPOTENCY_COLLECTION).doc(String(operationId)) : null;
      if (idemRef) {
        const idem = await transactionHandle.get(idemRef);
        if (idem.exists) return idem.data().result;
      }
      const result = await mutator(current);
      const next = validateImportState(result && result.state ? result.state : current);
      const metaSnap = await transactionHandle.get(metaRef);
      const version = Number(metaSnap.exists ? metaSnap.data().version || 0 : 0) + 1;
      for (const name of COLLECTIONS) {
        const before = new Map(recordsFor(name, current).map((item) => [idOf(name, item), item]));
        const after = new Map(recordsFor(name, next).map((item) => [idOf(name, item), item]));
        if (PERMANENT_COLLECTIONS.has(name)) {
          for (const [id, record] of after) if (!existingCompletions.get(name).has(id)) transactionHandle.create(collectionRef(name).doc(id), record);
          continue;
        }
        for (const [id] of before) if (!after.has(id)) transactionHandle.delete(collectionRef(name).doc(id));
        for (const [id, record] of after) transactionHandle.set(collectionRef(name).doc(id), record);
      }
      transactionHandle.set(metaRef, { version, updatedAt: new Date().toISOString() });
      if (idemRef) transactionHandle.create(idemRef, { result, version, createdAt: new Date().toISOString() });
      return result;
    });
  }

  return { load, commit, transaction, normalizeState, validateImportState };
}

async function importJson({ firestore, file, env = process.env }) {
  if (!firestore) throw new Error('A Firestore client is required for import.');
  const raw = JSON.parse(await fs.readFile(path.resolve(file), 'utf8'));
  const state = validateImportState(raw);
  const persistence = createFirestorePersistence({ firestore, env: { ...env, NODE_ENV: 'development' } });
  const destinationCollections = [...COLLECTIONS, META_COLLECTION, IDEMPOTENCY_COLLECTION];
  const snapshots = await Promise.all(destinationCollections.map((name) => firestore.collection(name).limit(1).get()));
  const hasRecords = snapshots.some((snapshot) => !snapshot.empty);
  if (hasRecords) throw new Error('Import refused: destination Firestore is not empty; no records were changed.');
  const importId = `import-${Buffer.from(path.resolve(file)).toString('base64url')}`;
  await persistence.commit(state, importId);
  return { imported: COLLECTIONS.reduce((n, name) => n + recordsFor(name, state).length, 0), version: 1 };
}

module.exports = { COLLECTIONS, emptyState, firestoreConfigured, productionConfigurationError, createFirestorePersistence, importJson, normalizeState, validateImportState };

if (require.main === module) {
  (async () => {
    const file = process.argv[2];
    if (!file) throw new Error('Usage: node firestore-store.js path/to/export.json');
    const admin = require('firebase-admin');
    if (!admin.apps.length) admin.initializeApp();
    const result = await importJson({ firestore: admin.firestore(), file });
    console.log(JSON.stringify(result));
  })().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
