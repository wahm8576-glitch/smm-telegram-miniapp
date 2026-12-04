'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { emptyState } = require('../firestore-store');

const botToken = 'local-home-screen-test-token';
process.env.FIRESTORE_PROJECT_ID = 'test-project';
process.env.DATA_FILE = `/tmp/wahm-home-screen-unused-${process.pid}.json`;
process.env.TELEGRAM_BOT_TOKEN = botToken;

const serverModule = require('../server');

function auth(id) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Test' }) });
  const data = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', crypto.createHmac('sha256', key).update(data).digest('hex'));
  return `tma ${params}`;
}

test('shortcut task enforces one Firestore-backed reward per user and admin controls', async () => {
  let saved = emptyState();
  const persistence = {
    async load() { return structuredClone(saved); },
    async commit(snapshot) { saved = structuredClone(snapshot); },
    async transaction(mutator) {
      const result = await mutator(structuredClone(saved));
      saved = structuredClone(result.state);
      return result;
    },
  };
  await serverModule.initializeStore({ persistence });
  const http = serverModule.app.listen(0, '127.0.0.1');
  await new Promise((resolve) => http.once('listening', resolve));
  const base = `http://127.0.0.1:${http.address().port}`;
  async function request(route, { id = '42', method = 'GET', body, authorization = auth(id) } = {}) {
    return fetch(base + route, {
      method,
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  try {
    let response = await request('/api/bootstrap');
    let boot = await response.json();
    assert.equal(boot.tasks.find((item) => item.type === 'home_screen').rewardPoints, 10);
    assert.equal(boot.tasks.find((item) => item.type === 'home_screen').completed, false);
    const event = { event: 'homeScreenAdded', statusBeforeAdd: 'missed' };
    response = await request('/api/tasks/home-screen/complete', { method: 'POST', body: event, authorization: '' });
    assert.equal(response.status, 401);
    for (const status of ['unsupported', 'added']) {
      response = await request('/api/tasks/home-screen/complete', { method: 'POST', body: { ...event, statusBeforeAdd: status } });
      assert.equal(response.status, 400);
    }
    response = await request('/api/tasks/home-screen/complete', { method: 'POST', body: { event: 'notHomeScreenAdded', statusBeforeAdd: 'unknown' } });
    assert.equal(response.status, 400);
    response = await request('/api/tasks/home-screen-shortcut/submit', { method: 'POST', body: { proof: 'fake proof' } });
    assert.equal(response.status, 400);
    response = await request('/api/admin/tasks/home-screen-shortcut', { method: 'PUT', body: { rewardPoints: 27, enabled: true } });
    assert.equal(response.status, 403);
    response = await request('/api/admin/tasks/home-screen-shortcut', { id: '8349168441', method: 'PUT', body: { rewardPoints: 27, enabled: true } });
    assert.equal(response.status, 200);
    const responses = await Promise.all(Array.from({ length: 5 }, () => request('/api/tasks/home-screen/complete', { method: 'POST', body: event })));
    const results = await Promise.all(responses.map((item) => item.json()));
    assert.equal(results.filter((item) => item.awarded).length, 1);
    assert.equal(results.filter((item) => item.alreadyCompleted).length, 4);
    assert.equal(saved.homeScreenCompletions.length, 1);
    assert.equal(saved.homeScreenCompletions[0].id, '42');
    assert.equal(saved.pointsLedger.length, 1);
    assert.equal(saved.users['42'].points, 27);
    assert.equal(saved.taskSubmissions.filter((item) => item.status === 'approved').length, 1);
    await serverModule.initializeStore({ persistence });
    response = await request('/api/bootstrap');
    boot = await response.json();
    assert.equal(boot.me.points, 27);
    assert.equal(boot.tasks.find((item) => item.type === 'home_screen').completed, true);
    response = await request('/api/tasks/home-screen/complete', { method: 'POST', body: event });
    assert.equal((await response.json()).alreadyCompleted, true);
    assert.equal(saved.users['42'].points, 27);
    response = await request('/api/tasks/home-screen/complete', { id: '43', method: 'POST', body: { event: 'homeScreenAdded', statusBeforeAdd: 'unknown' } });
    const unknownResult = await response.json();
    assert.equal(response.status, 200);
    assert.equal(unknownResult.awarded, true);
    assert.equal(unknownResult.rewardPoints, 27);
    assert.equal(saved.homeScreenCompletions.find((item) => item.userId === '43').sourceEvent, 'homeScreenAdded');
    response = await request('/api/tasks/home-screen/complete', { id: '43', method: 'POST', body: { event: 'homeScreenAdded', statusBeforeAdd: 'unknown' } });
    assert.equal((await response.json()).alreadyCompleted, true);
    assert.equal(saved.users['43'].points, 27);
    response = await request('/api/admin/tasks/home-screen-shortcut', { id: '8349168441', method: 'PUT', body: { rewardPoints: 27, enabled: false } });
    assert.equal(response.status, 200);
    response = await request('/api/tasks/home-screen/complete', { id: '43', method: 'POST', body: event });
    assert.equal(response.status, 404);
  } finally {
    await new Promise((resolve) => http.close(resolve));
  }
});
