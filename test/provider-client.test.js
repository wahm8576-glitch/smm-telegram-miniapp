'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  API_ENDPOINT,
  ProviderApiError,
  createProviderClient,
  isTelegramMembersService,
  validateServiceConfiguration,
} = require('../provider-client');

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, async text() { return JSON.stringify(payload); } };
}

test('SmmNine adapter sends read-only actions and add/status fields as URL-encoded form data', async () => {
  const calls = [];
  const client = createProviderClient({
    baseUrl: API_ENDPOINT,
    apiKey: 'unit-test-secret',
    fetchImpl: async (url, options) => {
      calls.push({ url, method: options.method, contentType: options.headers['Content-Type'], form: new URLSearchParams(options.body) });
      const action = new URLSearchParams(options.body).get('action');
      if (action === 'services') return response([{ service: 42, name: 'Telegram Channel/Group Members', category: 'Telegram', type: 'Default', rate: '0.1422', min: '10', max: '50000' }]);
      if (action === 'balance') return response({ balance: '23.50', currency: 'USD' });
      if (action === 'add') return response({ order: 98765 });
      if (action === 'status') return response({ status: 'In progress', charge: '0.0014', start_count: '5', remains: '5', currency: 'USD' });
      throw new Error('unexpected action');
    },
  });

  const services = await client.listServices();
  assert.equal(services[0].id, '42');
  assert.equal(services[0].rate, 0.1422);
  assert.deepEqual(await client.getBalance(), { balance: 23.5, currency: 'USD' });
  assert.deepEqual(await client.addOrder({ serviceId: '42', target: 'https://t.me/samplechannel', quantity: 10 }), { orderId: '98765' });
  assert.equal((await client.getOrderStatus('98765')).status, 'In progress');
  assert.deepEqual(calls.map((call) => call.form.get('action')), ['services', 'balance', 'add', 'status']);
  assert.ok(calls.every((call) => call.url === API_ENDPOINT && call.method === 'POST' && call.contentType === 'application/x-www-form-urlencoded'));
  assert.equal(calls[2].form.get('service'), '42');
  assert.equal(calls[2].form.get('link'), 'https://t.me/samplechannel');
  assert.equal(calls[2].form.get('quantity'), '10');
  assert.ok(calls.every((call) => call.form.get('key') === 'unit-test-secret'));
});

test('SmmNine adapter rejects other domains and hides the API key in provider errors', async () => {
  assert.throws(() => createProviderClient({ baseUrl: 'https://smm9ine.com/api/v2', apiKey: 'secret' }), /smmnine.com/);
  const client = createProviderClient({
    baseUrl: API_ENDPOINT,
    apiKey: 'never-echo-this-key',
    fetchImpl: async () => response({ error: 'invalid key never-echo-this-key' }),
  });
  await assert.rejects(client.listServices(), (error) => {
    assert.ok(error instanceof ProviderApiError);
    assert.equal(error.kind, 'rejected');
    assert.doesNotMatch(error.message, /never-echo-this-key/);
    return true;
  });
});

test('service readiness requires Telegram members, live provider pricing, matching ID, and contained quantity limits', () => {
  const service = { providerServiceId: '42', pricePointsPerThousand: 250, minQuantity: 10, maxQuantity: 1000 };
  const providerService = { id: '42', name: 'Telegram Channel/Group Members', category: 'Telegram', rate: 0.1422, min: 10, max: 50000 };
  assert.equal(isTelegramMembersService(providerService), true);
  assert.deepEqual(validateServiceConfiguration({ service, providerService, balance: { balance: 1, currency: 'USD' } }), []);
  assert.ok(validateServiceConfiguration({ service, providerService: { ...providerService, name: 'Telegram comments' }, balance: { balance: 1, currency: 'USD' } }).some((issue) => /أعضاء\/مشتركين/.test(issue)));
  assert.ok(validateServiceConfiguration({ service: { ...service, maxQuantity: 60000 }, providerService, balance: { balance: 1, currency: 'USD' } }).some((issue) => /حدود/.test(issue)));
  assert.ok(validateServiceConfiguration({ service: { ...service, pricePointsPerThousand: 0 }, providerService, balance: { balance: 1, currency: 'USD' } }).some((issue) => /سعر الخدمة بالنقاط/.test(issue)));
});

test('provider response bodies are cancelled as soon as the streaming byte limit is exceeded', async () => {
  let cancelled = false;
  const oversizedResponse = {
    ok: true,
    status: 200,
    body: new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(2 * 1024 * 1024 + 1)); },
      cancel() { cancelled = true; },
    }),
  };
  const client = createProviderClient({ baseUrl: API_ENDPOINT, apiKey: 'unit-test-secret', fetchImpl: async () => oversizedResponse });
  await assert.rejects(client.listServices(), /أكبر من الحد المسموح/);
  assert.equal(cancelled, true);
});

test('provider response stream read failures produce a bounded safe error', async () => {
  const brokenResponse = {
    ok: true,
    status: 200,
    body: new ReadableStream({ pull(controller) { controller.error(new Error('private stream failure')); } }),
  };
  const client = createProviderClient({ baseUrl: API_ENDPOINT, apiKey: 'unit-test-secret', fetchImpl: async () => brokenResponse });
  await assert.rejects(client.listServices(), (error) => {
    assert.equal(error.kind, 'response');
    assert.doesNotMatch(error.message, /private stream failure/);
    return true;
  });
});
