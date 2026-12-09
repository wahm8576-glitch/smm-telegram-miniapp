'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { emptyState } = require('../firestore-store');

const botToken = 'local-promotion-request-test-token';
process.env.FIRESTORE_PROJECT_ID = 'test-project';
process.env.DATA_FILE = `/tmp/wahm-promotion-unused-${process.pid}.json`;
process.env.TELEGRAM_BOT_TOKEN = botToken;

const server = require('../server');

function auth(id) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Test', username: 'tester' }) });
  const data = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', crypto.createHmac('sha256', key).update(data).digest('hex'));
  return `tma ${params}`;
}

test('promotion replaces new comment orders, preserves history, and is configurable by the admin', async () => {
  let saved = emptyState();
  saved.users['42'] = { telegramId: '42', displayName: 'Test User', username: 'tester', photoUrl: '', points: 73, createdAt: '', updatedAt: '' };
  saved.settings.provider = { baseUrl: 'https://provider.example', apiKeyCiphertext: 'keep-this-setting' };
  saved.services.push({ id: 'legacy_service', name: 'Legacy comments', category: 'comments', enabled: true, providerServiceId: 'legacy-id', pricePointsPerThousand: 15 });
  saved.orders.push({ id: 'legacy-order', userId: '42', serviceId: 'legacy_service', status: 'completed', target: 'https://legacy.example/old' });
  const persistence = {
    async load() { return structuredClone(saved); },
    async commit(snapshot) { saved = structuredClone(snapshot); },
  };
  await server.initializeStore({ persistence });

  const http = server.app.listen(0, '127.0.0.1');
  await new Promise((resolve) => http.once('listening', resolve));
  const base = `http://127.0.0.1:${http.address().port}`;
  async function request(route, { id = '42', method = 'GET', body } = {}) {
    return fetch(base + route, {
      method,
      headers: { Authorization: auth(id), 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  try {
    assert.equal(server.getStore().services[0].enabled, false, 'the old comment service is disabled without deleting its settings');
    assert.equal(server.getStore().services[0].providerServiceId, 'legacy-id');
    assert.equal(server.getStore().orders.length, 1, 'historical comment orders remain preserved');

    let response = await request('/api/promotion-requests', { method: 'POST', body: { target: 'https://example.com/not-telegram' } });
    assert.equal(response.status, 400, 'only Telegram channel/group URLs are accepted');

    response = await request('/api/orders', { method: 'POST', body: { serviceId: 'legacy_service', target: 'https://legacy.example/new', quantity: 100 } });
    assert.equal(response.status, 410, 'new legacy comment orders are rejected');
    assert.equal(server.getStore().orders.length, 1, 'the old order endpoint does not append records');
    assert.equal(server.getStore().users['42'].points, 73, 'the old order endpoint does not deduct points');

    response = await request('/api/promotion-requests', { method: 'POST', body: { target: 'https://t.me/samplechannel' } });
    assert.equal(response.status, 201);
    const created = (await response.json()).request;
    assert.equal(created.target, 'https://t.me/samplechannel');
    assert.equal(created.status, 'pending');
    assert.equal(server.getStore().promotionRequests.length, 1);
    assert.equal(server.getStore().orders.length, 1, 'promotion is stored separately from preserved comment history');
    assert.equal(server.getStore().users['42'].points, 73, 'promotion request does not deduct points');
    assert.deepEqual(server.getStore().settings.provider, { baseUrl: 'https://provider.example', apiKeyCiphertext: 'keep-this-setting' });
    assert.equal(saved.promotionRequests.length, 1, 'the request is persisted');

    response = await request('/api/promotion-requests', { method: 'POST', body: { target: 'https://t.me/samplechannel' } });
    assert.equal(response.status, 409, 'a duplicate open request is prevented');

    response = await request('/api/admin/promotion-settings', { method: 'PUT', body: { enabled: false, title: 'غير مسموح' } });
    assert.equal(response.status, 403, 'regular users cannot change campaign settings');

    response = await request('/api/admin/promotion-settings', { id: '5653088167', method: 'PUT', body: {
      enabled: true,
      eyebrow: 'حملة جديدة',
      title: 'تمويل خاص',
      description: 'أرسل رابط قناتك.',
      audienceText: 'حملة موجهة إلى جمهور عربي.',
      networkText: 'قنوات تيليجرام مختارة',
      linkLabel: 'رابط القناة',
      linkHelp: 'أرسل رابطًا صالحًا.',
      linkPlaceholder: 'https://t.me/example',
      submitLabel: 'ابدأ الآن',
      notice: 'يراجع المدير الطلب أولًا.',
      pausedText: 'لا نستقبل الطلبات الآن.',
    } });
    assert.equal(response.status, 200);
    const savedPromotion = (await response.json()).promotionSettings;
    assert.equal(savedPromotion.title, 'تمويل خاص');
    assert.equal(savedPromotion.eyebrow, 'حملة جديدة');
    assert.equal(savedPromotion.linkLabel, 'رابط القناة');
    assert.equal(savedPromotion.submitLabel, 'ابدأ الآن');
    assert.equal(savedPromotion.pausedText, 'لا نستقبل الطلبات الآن.');
    assert.equal(saved.settings.promotion.networkText, 'قنوات تيليجرام مختارة');

    response = await request(`/api/admin/promotion-requests/${created.id}/status`, { method: 'POST', body: { status: 'reviewing' } });
    assert.equal(response.status, 403, 'regular users cannot review promotion requests');

    response = await request(`/api/admin/promotion-requests/${created.id}/status`, { id: '5653088167', method: 'POST', body: { status: 'reviewing' } });
    assert.equal(response.status, 200);
    assert.equal(server.getStore().promotionRequests[0].status, 'reviewing');
    assert.equal(saved.promotionRequests[0].status, 'reviewing');

    response = await request('/api/bootstrap');
    assert.equal(response.status, 200);
    const bootstrap = await response.json();
    assert.equal(bootstrap.promotionRequests[0].status, 'reviewing');
    assert.equal(bootstrap.services.length, 0, 'old services are not exposed to customers');
    assert.equal(bootstrap.promotionSettings.title, 'تمويل خاص');
    assert.equal(bootstrap.promotionSettings.linkHelp, 'أرسل رابطًا صالحًا.');

    response = await request('/api/admin/dashboard', { id: '5653088167' });
    assert.equal(response.status, 200);
    const dashboard = await response.json();
    assert.equal(dashboard.promotionRequests[0].target, 'https://t.me/samplechannel');

    response = await request('/api/admin/promotion-settings', { id: '5653088167', method: 'PUT', body: {
      enabled: false,
      title: 'موقوف مؤقتًا',
      description: 'توقف استقبال الطلبات مؤقتًا.',
      audienceText: 'جمهور عربي.',
      networkText: 'قنوات وبوتات تيليجرام.',
      notice: 'مغلق حاليًا.',
    } });
    assert.equal(response.status, 200);
    response = await request('/api/promotion-requests', { method: 'POST', body: { target: 'https://t.me/anotherchannel' } });
    assert.equal(response.status, 403, 'the admin can pause new promotion requests');
    assert.deepEqual(server.getStore().settings.provider, { baseUrl: 'https://provider.example', apiKeyCiphertext: 'keep-this-setting' });
  } finally {
    await new Promise((resolve) => http.close(resolve));
  }
});
