'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

function signedInitData(userId, token) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: userId, first_name: 'Test' }),
  });
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  params.set('hash', crypto.createHmac('sha256', secret).update(check).digest('hex'));
  return `tma ${params}`;
}

test('Stars top-ups snapshot prices, validate Telegram updates, and credit once', async () => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'smm-topup-test-'));
  const dataFile = path.join(dataDir, 'store.json');
  const botToken = 'local-topup-test-token';
  const webhookSecret = 'local-webhook-test-secret-0123456789';
  await fs.writeFile(dataFile, JSON.stringify({
    version: 2,
    users: { '8349168441': { telegramId: '8349168441', displayName: 'Test Admin', username: '', photoUrl: '', bio: '', points: 0, referrerId: '', createdAt: '', updatedAt: '' } },
    services: [], orders: [], pointsLedger: [], tasks: [], taskSubmissions: [], topupPackages: [], topups: [],
    settings: { provider: {}, topupConfig: { customPointsPerStar: 10 } },
  }));

  const originalEnv = { ...process.env };
  process.env.NODE_ENV = 'test';
  delete process.env.RENDER;
  delete process.env.FIRESTORE_PROJECT_ID;
  delete process.env.GOOGLE_CLOUD_PROJECT;
  delete process.env.FIREBASE_CONFIG;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  process.env.DATA_FILE = dataFile;
  process.env.TELEGRAM_BOT_TOKEN = botToken;
  process.env.TELEGRAM_WEBHOOK_SECRET = webhookSecret;
  process.env.TELEGRAM_STARS_ENABLED = 'true';

  const originalFetch = global.fetch;
  const telegramCalls = [];
  global.fetch = async (url, options = {}) => {
    if (String(url).startsWith(`https://api.telegram.org/bot${botToken}/`)) {
      const method = String(url).split('/').pop();
      const payload = JSON.parse(options.body || '{}');
      telegramCalls.push({ method, payload });
      const result = method === 'createInvoiceLink' ? `https://t.me/$testinvoice${telegramCalls.length}` : true;
      return new Response(JSON.stringify({ ok: true, result }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return originalFetch(url, options);
  };

  let server;
  try {
    const { app, initializeStore, getStore } = require('../server');
    await initializeStore({ persistence: null });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = { Authorization: signedInitData('8349168441', botToken), 'Content-Type': 'application/json' };
    async function request(route, { method = 'GET', body, secret = webhookSecret, authorization = headers.Authorization } = {}) {
      return fetch(base + route, { method, headers: { Authorization: authorization, 'Content-Type': 'application/json', ...(secret ? { 'x-telegram-bot-api-secret-token': secret } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    }

    let response = await request('/api/bootstrap');
    assert.equal(response.status, 200);
    let bootstrap = await response.json();
    assert.equal(bootstrap.topupConfig.customPointsPerStar, 10);
    assert.deepEqual(bootstrap.topupPackages.slice(0, 2).map(({ points, stars }) => ({ points, stars })), [{ points: 100, stars: 10 }, { points: 140, stars: 12 }]);
    assert.equal(bootstrap.topupsEnabled, true);

    response = await request('/api/topups', { method: 'POST', body: { points: 9 } });
    assert.equal(response.status, 400);
    assert.equal(telegramCalls.length, 0);

    response = await request('/api/admin/topup-settings', { method: 'POST', body: { customPointsPerStar: 12 }, authorization: signedInitData('42', botToken) });
    assert.equal(response.status, 403);
    response = await request('/api/admin/topup-settings', { method: 'POST', body: { customPointsPerStar: 12 }, authorization: signedInitData('8349168441', botToken) });
    assert.equal(response.status, 403);
    response = await request('/api/admin/topup-settings', { method: 'POST', body: { customPointsPerStar: 12 }, authorization: signedInitData('5653088167', botToken) });
    assert.equal(response.status, 200);
    assert.equal(getStore().settings.topupConfig.customPointsPerStar, 12);

    response = await request('/api/topups', { method: 'POST', body: { packageId: bootstrap.topupPackages[1].id } });
    assert.equal(response.status, 201);
    const packageInvoice = await response.json();
    assert.deepEqual({ points: packageInvoice.points, stars: packageInvoice.stars }, { points: 140, stars: 12 });
    const packageCall = telegramCalls.find((item) => item.method === 'createInvoiceLink');
    assert.equal(packageCall.payload.prices[0].amount, 12);
    const packageTopup = getStore().topups.find((item) => item.id === packageInvoice.topupId);

    response = await request('/api/topups', { method: 'POST', body: { points: 141 } });
    assert.equal(response.status, 201);
    const customInvoice = await response.json();
    assert.deepEqual({ points: customInvoice.points, stars: customInvoice.stars }, { points: 141, stars: 12 });
    const customTopup = getStore().topups.find((item) => item.id === customInvoice.topupId);
    assert.equal(customTopup.source, 'custom');
    assert.equal(customTopup.packageId, '');
    assert.equal(telegramCalls.filter((item) => item.method === 'createInvoiceLink').at(-1).payload.prices[0].amount, 12);

    const paidBefore = getStore().users['8349168441'].points;
    const validQuery = { id: 'query-1', from: { id: 8349168441 }, invoice_payload: customInvoice.topupId, currency: 'XTR', total_amount: 12 };
    response = await request('/api/telegram/webhook', { method: 'POST', body: { pre_checkout_query: { ...validQuery, total_amount: 13 } } });
    assert.equal(response.status, 200);
    assert.equal(telegramCalls.at(-1).method, 'answerPreCheckoutQuery');
    assert.equal(telegramCalls.at(-1).payload.ok, false);
    assert.equal(getStore().users['8349168441'].points, paidBefore);

    response = await request('/api/telegram/webhook', { method: 'POST', secret: 'wrong-secret', body: { message: { from: { id: 8349168441 }, successful_payment: { invoice_payload: customInvoice.topupId, currency: 'XTR', total_amount: 12 } } } });
    assert.equal(response.status, 401);
    response = await request('/api/telegram/webhook', { method: 'POST', body: { message: { from: { id: 42 }, successful_payment: { invoice_payload: customInvoice.topupId, currency: 'XTR', total_amount: 12 } } } });
    assert.equal(response.status, 400);
    assert.equal(getStore().users['8349168441'].points, paidBefore);

    const payment = { invoice_payload: customInvoice.topupId, currency: 'XTR', total_amount: 12, telegram_payment_charge_id: 'charge-1' };
    response = await request('/api/telegram/webhook', { method: 'POST', body: { message: { from: { id: 8349168441 }, successful_payment: payment } } });
    assert.equal(response.status, 200);
    assert.equal(getStore().users['8349168441'].points, 141);
    response = await request('/api/telegram/webhook', { method: 'POST', body: { message: { from: { id: 8349168441 }, successful_payment: payment } } });
    assert.equal(response.status, 200);
    assert.equal(getStore().users['8349168441'].points, 141);
    assert.equal(getStore().topups.find((item) => item.id === customInvoice.topupId).status, 'paid');
    assert.equal(getStore().topups.find((item) => item.id === packageInvoice.topupId).status, 'pending');
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    global.fetch = originalFetch;
    for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
    for (const [key, value] of Object.entries(originalEnv)) process.env[key] = value;
    delete require.cache[require.resolve('../server')];
    await fs.rm(dataDir, { recursive: true, force: true });
  }
});
