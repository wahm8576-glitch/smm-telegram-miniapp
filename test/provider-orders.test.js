'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const { once } = require('node:events');
const { emptyState } = require('../firestore-store');
const { API_ENDPOINT } = require('../provider-client');

process.env.FIRESTORE_PROJECT_ID = 'fake-project-for-provider-tests';
process.env.DATA_FILE = `/tmp/wahm-smm-provider-test-${process.pid}.json`;
process.env.PROVIDER_SETTINGS_SECRET = 'test-encryption-secret-123';
process.env.TELEGRAM_BOT_TOKEN = 'local-provider-test-bot-token';
const server = require('../server');

const USER_ID = '42';
const ADMIN_ID = '5653088167';
const APP_SERVICE_ID = 'tiktok_comment_likes';
const PROVIDER_SERVICE_ID = 'TEST-MEMBER-42';
const API_KEY = 'unit-test-provider-key';
const LIVE_SERVICE = {
  service: PROVIDER_SERVICE_ID,
  name: 'Telegram Channel/Group Members',
  category: 'Telegram',
  type: 'Default',
  rate: '0.1422',
  min: '10',
  max: '50000',
  currency: 'USD',
};

function encryptForTest(value) {
  const key = crypto.createHash('sha256').update(process.env.PROVIDER_SETTINGS_SECRET).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${encrypted.toString('base64url')}`;
}

function makeSignedInitData(id) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: String(id), first_name: id === ADMIN_ID ? 'Admin' : 'Test' }),
  });
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(process.env.TELEGRAM_BOT_TOKEN).digest();
  params.set('hash', crypto.createHmac('sha256', secretKey).update(check).digest('hex'));
  return params.toString();
}

function providerReply(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, async text() { return JSON.stringify(payload); } };
}

async function context(t, fetchHandler, overrides = {}) {
  const previousFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    const form = new URLSearchParams(options.body);
    calls.push({ url, action: form.get('action'), form });
    return fetchHandler({ url, options, form, calls });
  };

  const state = emptyState();
  state.users[USER_ID] = { telegramId: USER_ID, displayName: 'Test', username: '', photoUrl: '', points: 1000, createdAt: new Date().toISOString() };
  state.services.push({
    id: APP_SERVICE_ID,
    name: 'مشتركو قنوات تيليجرام وأعضاء مجموعاتها',
    category: 'comments',
    description: 'Telegram channel/group members',
    providerServiceId: PROVIDER_SERVICE_ID,
    pricePointsPerThousand: 500,
    minQuantity: 10,
    maxQuantity: 1000,
    enabled: true,
  });
  state.settings.provider = {
    baseUrl: API_ENDPOINT,
    apiKeyCiphertext: encryptForTest(API_KEY),
    autoSubmitEnabled: true,
    verifiedService: {
      id: PROVIDER_SERVICE_ID,
      name: LIVE_SERVICE.name,
      category: LIVE_SERVICE.category,
      type: LIVE_SERVICE.type,
      rate: Number(LIVE_SERVICE.rate),
      min: Number(LIVE_SERVICE.min),
      max: Number(LIVE_SERVICE.max),
      currency: LIVE_SERVICE.currency,
      pointsPerThousand: 500,
      appMin: 10,
      appMax: 1000,
    },
    ...overrides.provider,
  };
  if (overrides.serviceId !== undefined) state.services[0].providerServiceId = overrides.serviceId;
  if (overrides.orders) state.orders = structuredClone(overrides.orders);

  let durableState = structuredClone(state);
  const persistence = {
    async load() { return structuredClone(durableState); },
    async commit(snapshot) {
      if (overrides.failProviderIdCommit && snapshot.orders.some((order) => order.providerOrderId)) throw new Error('simulated provider-ID persistence failure');
      durableState = structuredClone(snapshot);
    },
  };
  await server.initializeStore({ persistence });
  const instance = server.app.listen(0, '127.0.0.1');
  await once(instance, 'listening');
  t.after(async () => {
    global.fetch = previousFetch;
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
  });
  return { calls, persistence, instance, store: server.getStore(), get durableState() { return structuredClone(durableState); } };
}

async function request(ctx, path, { method = 'POST', body, userId = USER_ID, idempotencyKey = 'test-idempotency-key-001' } = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  const headers = {
    authorization: `tma ${makeSignedInitData(userId)}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) }),
  };
  if (path === '/api/orders') headers['idempotency-key'] = idempotencyKey;
  const response = await new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port: ctx.instance.address().port, method, path, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
  return { status: response.status, body: JSON.parse(response.body) };
}

function successfulReadHandler({ form }) {
  if (form.get('action') === 'services') return providerReply([LIVE_SERVICE]);
  if (form.get('action') === 'balance') return providerReply({ balance: '12.50', currency: 'USD' });
  if (form.get('action') === 'add') return providerReply({ order: 98765 });
  if (form.get('action') === 'status') return providerReply({ status: 'In progress', charge: '0.0014', start_count: '0', remains: '10', currency: 'USD' });
  throw new Error(`Unexpected action: ${form.get('action')}`);
}

const orderRequest = { serviceId: APP_SERVICE_ID, target: 'https://t.me/samplechannel', quantity: 10 };

test('successful submission exposes provider status but hides the provider order ID from the user', async (t) => {
  const ctx = await context(t, successfulReadHandler);
  const result = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(result.status, 201);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.balance, 995);
  assert.equal(result.body.order.providerOrderId, undefined);
  assert.equal(result.body.order.providerTracking, true);
  assert.equal(result.body.order.providerStatus, 'In progress');
  const saved = ctx.store.orders[0];
  assert.equal(saved.providerOrderId, '98765');
  assert.equal(saved.providerSubmissionState, 'submitted');
  assert.equal(saved.providerStatus, 'In progress');
  assert.equal(saved.providerRemaining, '10');
  assert.equal(saved.status, 'processing');
  assert.deepEqual(ctx.calls.map((call) => call.action), ['services', 'balance', 'add', 'status']);
  assert.equal(ctx.calls.find((call) => call.action === 'add').form.get('service'), PROVIDER_SERVICE_ID);
  assert.equal(ctx.calls.find((call) => call.action === 'add').form.get('link'), orderRequest.target);
  assert.equal(ctx.calls.find((call) => call.action === 'add').form.get('quantity'), '10');
  const replay = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.replayed, true);
  assert.equal(ctx.store.users[USER_ID].points, 995);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
  const changedPayload = await request(ctx, '/api/orders', { body: { ...orderRequest, quantity: 11 } });
  assert.equal(changedPayload.status, 409);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
});

test('SmmNine rejection refunds reserved points and stores the rejection', async (t) => {
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'services') return providerReply([LIVE_SERVICE]);
    if (form.get('action') === 'balance') return providerReply({ balance: '12.50', currency: 'USD' });
    if (form.get('action') === 'add') return providerReply({ error: 'service unavailable' });
    throw new Error(`Unexpected action: ${form.get('action')}`);
  });
  const result = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(result.status, 502);
  assert.match(result.body.error, /أُعيدت 5 نقطة/);
  assert.equal(ctx.store.users[USER_ID].points, 1000);
  assert.equal(ctx.store.orders[0].status, 'rejected');
  assert.equal(ctx.store.orders[0].providerSubmissionState, 'rejected');
  assert.equal(ctx.store.orders[0].providerOrderId, undefined);
  assert.equal(ctx.store.pointsLedger.filter((entry) => entry.amount === 5).length, 1);
});

test('ambiguous provider connection failure preserves the order as unknown and never retries add', async (t) => {
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'services') return providerReply([LIVE_SERVICE]);
    if (form.get('action') === 'balance') return providerReply({ balance: '12.50', currency: 'USD' });
    if (form.get('action') === 'add') throw new Error('connection timed out');
    throw new Error(`Unexpected action: ${form.get('action')}`);
  });
  const result = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(result.status, 202);
  assert.equal(result.body.providerReceiptUnknown, true);
  assert.equal(ctx.store.users[USER_ID].points, 995);
  assert.equal(ctx.store.orders[0].providerSubmissionState, 'unknown');
  assert.equal(ctx.store.orders[0].providerOrderId, undefined);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
  const replay = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(replay.status, 202);
  assert.equal(replay.body.providerReceiptUnknown, true);
  assert.equal(ctx.store.users[USER_ID].points, 995);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
});

test('service mismatch disables auto-submit before any order or point deduction', async (t) => {
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'services') return providerReply([{ ...LIVE_SERVICE, rate: '0.20' }]);
    if (form.get('action') === 'balance') return providerReply({ balance: '12.50', currency: 'USD' });
    throw new Error('No add request is permitted during mismatch test');
  });
  const result = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(result.status, 409);
  assert.match(result.body.error, /تغيّرت بيانات الخدمة/);
  assert.equal(ctx.store.settings.provider.autoSubmitEnabled, false);
  assert.equal(ctx.store.orders.length, 0);
  assert.equal(ctx.store.users[USER_ID].points, 1000);
  assert.equal(ctx.calls.some((call) => call.action === 'add'), false);
});

test('saving provider settings without a visible URL field preserves the internal API endpoint', async (t) => {
  const ctx = await context(t, () => { throw new Error('Saving settings must not call the provider.'); });
  const result = await request(ctx, '/api/admin/provider', { userId: ADMIN_ID, body: { apiKey: '' } });
  assert.equal(result.status, 200);
  assert.equal(ctx.store.settings.provider.baseUrl, API_ENDPOINT);
  assert.equal(ctx.store.settings.provider.autoSubmitEnabled, false);
  assert.equal(ctx.calls.length, 0);
});

test('read-only admin verification enables auto-submit only for the configured live service', async (t) => {
  const ctx = await context(t, successfulReadHandler, { provider: { autoSubmitEnabled: false, verifiedService: null } });
  const result = await request(ctx, '/api/admin/provider/verify', { userId: ADMIN_ID });
  assert.equal(result.status, 200);
  assert.equal(result.body.ready, true);
  assert.equal(result.body.matchedService.id, PROVIDER_SERVICE_ID);
  assert.deepEqual(ctx.calls.map((call) => call.action), ['services', 'balance']);
  assert.equal(ctx.store.settings.provider.autoSubmitEnabled, true);
  assert.equal(ctx.store.settings.provider.verifiedService.id, PROVIDER_SERVICE_ID);
});

test('admin verification remains disabled when the configured service ID is absent from live catalog', async (t) => {
  const ctx = await context(t, successfulReadHandler, { serviceId: 'OWNER_CONFIGURED_ID', provider: { autoSubmitEnabled: false, verifiedService: null } });
  const result = await request(ctx, '/api/admin/provider/verify', { userId: ADMIN_ID });
  assert.equal(result.status, 409);
  assert.equal(result.body.ready, false);
  assert.match(result.body.error, /معرّف الخدمة غير موجود/);
  assert.equal(ctx.store.settings.provider.autoSubmitEnabled, false);
  assert.deepEqual(ctx.calls.map((call) => call.action), ['services', 'balance']);
});

test('admin status refresh uses the saved provider ID and persists the returned state', async (t) => {
  const order = {
    id: 'ord_test1234', userId: USER_ID, serviceId: APP_SERVICE_ID, target: 'https://t.me/samplechannel', quantity: 10,
    costPoints: 5, status: 'processing', providerOrderId: 'SAVED-98765', providerSubmissionState: 'submitted', createdAt: new Date().toISOString(),
  };
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'status') return providerReply({ status: 'completed', charge: '0.0014', start_count: '3', remains: '0', currency: 'USD' });
    throw new Error(`Unexpected action: ${form.get('action')}`);
  }, { provider: { autoSubmitEnabled: false, verifiedService: null }, orders: [order] });
  const result = await request(ctx, `/api/admin/orders/${order.id}/provider-status`, { userId: ADMIN_ID });
  assert.equal(result.status, 200);
  assert.equal(result.body.order.providerOrderId, 'SAVED-98765');
  assert.equal(result.body.order.providerStatus, 'completed');
  assert.equal(result.body.order.status, 'completed');
  assert.equal(ctx.store.orders[0].providerRemaining, '0');
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].form.get('order'), 'SAVED-98765');
});

test('automatic status refresh maps provider statuses case-insensitively using status-only requests', async (t) => {
  const statuses = ['Pending', 'In progress', 'PROCESSING', 'Completed', 'cOmPlEtEd'];
  const orders = statuses.map((providerStatus, index) => ({
    id: `ord_status_${index}`, userId: USER_ID, serviceId: APP_SERVICE_ID, target: orderRequest.target, quantity: 10,
    costPoints: 5, status: 'processing', providerOrderId: `PROVIDER-${index}`, providerSubmissionState: 'submitted', createdAt: new Date(Date.now() - index * 1000).toISOString(),
  }));
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') !== 'status') throw new Error(`Only status lookups are allowed, got ${form.get('action')}`);
    const index = Number(form.get('order').split('-').at(-1));
    return providerReply({ status: statuses[index], remains: '0' });
  }, { provider: { autoSubmitEnabled: false, verifiedService: null }, orders });

  const result = await request(ctx, '/api/admin/orders/refresh-status', { userId: ADMIN_ID });
  assert.equal(result.status, 200);
  assert.deepEqual(ctx.store.orders.map((order) => order.status), ['pending', 'processing', 'processing', 'completed', 'completed']);
  assert.deepEqual(ctx.store.orders.map((order) => order.providerStatus), statuses);
  assert.equal(ctx.calls.length, statuses.length);
  assert.ok(ctx.calls.every((call) => call.action === 'status'));
  assert.equal(ctx.calls.some((call) => call.action === 'add'), false);
});

test('user status refresh only returns that user’s tracked orders and blocks manual admin status edits', async (t) => {
  const order = {
    id: 'ord_user_tracking', userId: USER_ID, serviceId: APP_SERVICE_ID, target: orderRequest.target, quantity: 10,
    costPoints: 5, status: 'pending', providerOrderId: 'PRIVATE-PROVIDER-ID', providerSubmissionState: 'submitted', createdAt: new Date().toISOString(),
  };
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'status') return providerReply({ status: 'In Progress', charge: 'secret-charge', remains: '4' });
    throw new Error(`Unexpected provider action: ${form.get('action')}`);
  }, { provider: { autoSubmitEnabled: false, verifiedService: null }, orders: [order] });

  const result = await request(ctx, '/api/orders/refresh-status');
  assert.equal(result.status, 200);
  assert.equal(result.body.orders.length, 1);
  assert.equal(result.body.orders[0].id, order.id);
  assert.equal(result.body.orders[0].providerTracking, true);
  assert.equal(result.body.orders[0].providerStatus, 'In Progress');
  assert.equal(result.body.orders[0].providerOrderId, undefined);
  assert.equal(result.body.orders[0].providerCharge, undefined);
  assert.equal(result.body.orders[0].status, 'processing');

  const anotherUser = await request(ctx, '/api/orders/refresh-status', { userId: '99' });
  assert.deepEqual(anotherUser.body.orders, []);
  const manualEdit = await request(ctx, `/api/admin/orders/${order.id}/status`, { userId: ADMIN_ID, body: { status: 'completed' } });
  assert.equal(manualEdit.status, 409);
  assert.equal(ctx.store.orders[0].status, 'processing');
  assert.equal(ctx.calls.length, 1);
  assert.ok(ctx.calls.every((call) => call.action === 'status'));
});

test('concurrent HTTP retries with one idempotency key submit only one provider order', async (t) => {
  let markAddStarted;
  let releaseAdd;
  const addStarted = new Promise((resolve) => { markAddStarted = resolve; });
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'services') return providerReply([LIVE_SERVICE]);
    if (form.get('action') === 'balance') return providerReply({ balance: '12.50', currency: 'USD' });
    if (form.get('action') === 'add') {
      markAddStarted();
      return new Promise((resolve) => { releaseAdd = () => resolve(providerReply({ order: 'IDEMPOTENT-1' })); });
    }
    if (form.get('action') === 'status') return providerReply({ status: 'In progress', remains: '10', currency: 'USD' });
    throw new Error(`Unexpected action: ${form.get('action')}`);
  });
  const first = request(ctx, '/api/orders', { body: orderRequest });
  await addStarted;
  const second = request(ctx, '/api/orders', { body: orderRequest });
  releaseAdd();
  const results = await Promise.all([first, second]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 201]);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
  assert.equal(ctx.store.users[USER_ID].points, 995);
  assert.equal(ctx.store.orders.length, 1);
});

test('ambiguous orders cannot be refunded until a verified provider ID is reconciled', async (t) => {
  const order = {
    id: 'ord_ambiguous1', userId: USER_ID, serviceId: APP_SERVICE_ID, target: orderRequest.target, quantity: 10,
    costPoints: 5, status: 'pending', providerSubmissionState: 'unknown', createdAt: new Date().toISOString(),
  };
  const ctx = await context(t, ({ form }) => {
    if (form.get('action') === 'status' && form.get('order') === 'MANUAL-99') return providerReply({ status: 'completed', charge: '0.0014', remains: '0', currency: 'USD' });
    throw new Error(`Unexpected action: ${form.get('action')}`);
  }, { provider: { autoSubmitEnabled: false, verifiedService: null }, orders: [order] });
  const rejected = await request(ctx, `/api/admin/orders/${order.id}/status`, { userId: ADMIN_ID, body: { status: 'rejected' } });
  assert.equal(rejected.status, 409);
  assert.equal(ctx.store.users[USER_ID].points, 1000);
  assert.equal(ctx.store.orders[0].refundedAt, undefined);
  const reconciled = await request(ctx, `/api/admin/orders/${order.id}/provider-reconcile`, { userId: ADMIN_ID, body: { providerOrderId: 'MANUAL-99', confirmMatch: true } });
  assert.equal(reconciled.status, 200);
  assert.equal(reconciled.body.order.providerOrderId, 'MANUAL-99');
  assert.equal(reconciled.body.order.providerStatus, 'completed');
  assert.equal(ctx.store.orders[0].status, 'completed');
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].action, 'status');
});

test('accepted provider IDs are never retried if saving the post-add receipt fails', async (t) => {
  const ctx = await context(t, successfulReadHandler, { failProviderIdCommit: true });
  const first = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(first.status, 503);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
  assert.equal(ctx.durableState.orders[0].providerSubmissionState, 'submitting');
  assert.equal(ctx.durableState.orders[0].providerOrderId, undefined);
  assert.ok(ctx.durableState.orders[0].idempotencyKeyHash);
  const retry = await request(ctx, '/api/orders', { body: orderRequest });
  assert.equal(retry.status, 503);
  assert.equal(ctx.calls.filter((call) => call.action === 'add').length, 1);
});
