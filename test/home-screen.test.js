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

test('home-screen shortcut reward is retired without deleting Firestore history', async () => {
  let saved = emptyState();
  saved.users['42'] = { telegramId: '42', displayName: 'Test', points: 19, createdAt: '', updatedAt: '' };
  saved.tasks.push({ id: serverModule.HOME_SCREEN_TASK_ID, type: 'home_screen', title: 'Shortcut', rewardPoints: 10, enabled: true });
  saved.homeScreenCompletions.push({ id: '42', userId: '42', taskId: serverModule.HOME_SCREEN_TASK_ID, rewardPoints: 10, sourceEvent: 'homeScreenAdded', completedAt: '2026-01-01T00:00:00.000Z' });
  const persistence = {
    async load() { return structuredClone(saved); },
    async commit(snapshot) { saved = structuredClone(snapshot); },
  };
  await serverModule.initializeStore({ persistence });
  assert.equal(saved.tasks.find((item) => item.id === serverModule.HOME_SCREEN_TASK_ID).enabled, false);
  assert.equal(saved.homeScreenCompletions.length, 1);
  assert.equal(saved.homeScreenCompletions[0].userId, '42');

  const http = serverModule.app.listen(0, '127.0.0.1');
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
    let response = await request('/api/bootstrap');
    const boot = await response.json();
    assert.equal(boot.tasks.some((item) => item.type === 'home_screen'), false);

    response = await request('/api/tasks/home-screen/complete', { method: 'POST', body: { event: 'homeScreenAdded', statusBeforeAdd: 'missed' } });
    assert.equal(response.status, 410);
    assert.match((await response.json()).error, /تم إيقاف مكافأة اختصار الشاشة الرئيسية/);

    response = await request(`/api/admin/tasks/${serverModule.HOME_SCREEN_TASK_ID}`, { id: '5653088167', method: 'PUT', body: { enabled: true, rewardPoints: 50 } });
    assert.equal(response.status, 410);
    assert.equal(saved.users['42'].points, 19);
    assert.equal(saved.pointsLedger.length, 0);
    assert.equal(saved.homeScreenCompletions.length, 1);
    assert.equal(saved.homeScreenCompletions[0].userId, '42');
  } finally {
    await new Promise((resolve) => http.close(resolve));
  }
});
