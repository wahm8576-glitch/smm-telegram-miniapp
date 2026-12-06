'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { emptyState } = require('../firestore-store');

const botToken = 'local-telegram-membership-test-token';
process.env.FIRESTORE_PROJECT_ID = 'test-project';
process.env.DATA_FILE = `/tmp/wahm-membership-unused-${process.pid}.json`;
process.env.TELEGRAM_BOT_TOKEN = botToken;

const server = require('../server');
const originalFetch = global.fetch;

function auth(id) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Test', username: 'tester' }) });
  const data = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', crypto.createHmac('sha256', key).update(data).digest('hex'));
  return `tma ${params}`;
}

function telegramResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

test('Telegram membership tasks are admin-only and reward once, only after confirmed membership', async () => {
  let saved = emptyState();
  saved.users['42'] = { telegramId: '42', displayName: 'Test User', username: 'tester', photoUrl: '', points: 0, createdAt: '', updatedAt: '' };
  const persistence = {
    async load() { return structuredClone(saved); },
    async commit(snapshot) { saved = structuredClone(snapshot); },
    async transaction(mutator) {
      const operation = await mutator(structuredClone(saved));
      saved = structuredClone(operation.state);
      return operation;
    },
  };
  await server.initializeStore({ persistence });

  let membershipStatus = 'left';
  let botMembershipStatus = 'administrator';
  let telegramFailure = false;
  let telegramChecks = 0;
  global.fetch = async (url, options) => {
    if (String(url).startsWith('https://api.telegram.org/')) {
      const method = String(url).split('/').pop();
      if (method === 'getMe') return telegramResponse({ ok: true, result: { id: 999, is_bot: true, username: 'UrlHackerBot' } });
      assert.equal(method, 'getChatMember');
      telegramChecks += 1;
      const body = JSON.parse(options.body);
      assert.equal(body.chat_id, '@samplechannel');
      if (body.user_id === 999) return telegramResponse({ ok: true, result: { status: botMembershipStatus } });
      assert.equal(body.user_id, 42);
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (telegramFailure) return telegramResponse({ ok: false, error_code: 400, description: 'Bad Request: not enough rights' }, 400);
      return telegramResponse({ ok: true, result: { status: membershipStatus } });
    }
    return originalFetch(url, options);
  };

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
    let response = await request('/api/admin/tasks', { method: 'POST', body: { title: 'Join channel', type: 'telegram_membership', chatId: '@samplechannel', actionUrl: 'https://t.me/samplechannel', rewardPoints: 10 } });
    assert.equal(response.status, 403, 'non-admin users cannot create membership tasks');

    response = await request('/api/admin/tasks', { id: '8349168441', method: 'POST', body: { title: 'Join channel', type: 'telegram_membership', chatId: '@samplechannel', actionUrl: 'https://t.me/samplechannel', rewardPoints: 10 } });
    assert.equal(response.status, 403, 'the previous admin ID no longer has access');

    response = await request('/api/admin/tasks', { id: '5653088167', method: 'POST', body: { title: 'Join channel', type: 'telegram_membership', chatId: 'https://t.me/samplechannel', actionUrl: 'https://t.me/samplechannel', rewardPoints: 10 } });
    assert.equal(response.status, 400, 'an invite URL cannot be used as a chat identifier');

    response = await request('/api/admin/tasks', { id: '5653088167', method: 'POST', body: { title: 'Join channel', description: 'Join and verify', type: 'telegram_membership', chatId: '@samplechannel', actionUrl: 'https://t.me/samplechannel', rewardPoints: 10 } });
    assert.equal(response.status, 201);
    const task = (await response.json()).task;
    assert.equal(task.chatId, '@samplechannel');

    botMembershipStatus = 'member';
    membershipStatus = 'member';
    response = await request(`/api/tasks/${task.id}/check-membership`, { method: 'POST', body: {} });
    assert.equal(response.status, 409, 'a non-admin bot must not award points');
    assert.match((await response.json()).error, /صلاحية مشرف/);
    assert.equal(server.getStore().users['42'].points, 0);
    assert.equal(server.getStore().taskCompletions.length, 0);

    botMembershipStatus = 'administrator';
    membershipStatus = 'left';
    response = await request(`/api/tasks/${task.id}/check-membership`, { method: 'POST', body: {} });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).member, false);
    assert.equal(server.getStore().users['42'].points, 0);
    assert.equal(server.getStore().taskCompletions.length, 0);

    telegramFailure = true;
    response = await request(`/api/tasks/${task.id}/check-membership`, { method: 'POST', body: {} });
    assert.equal(response.status, 502);
    const failure = await response.json();
    assert.match(failure.error, /لم تُمنح نقاط/);
    assert.match(failure.error, /مشرف/);
    assert.equal(server.getStore().users['42'].points, 0);
    assert.equal(server.getStore().taskCompletions.length, 0);

    telegramFailure = false;
    membershipStatus = 'member';
    const [first, second] = await Promise.all([
      request(`/api/tasks/${task.id}/check-membership`, { method: 'POST', body: {} }),
      request(`/api/tasks/${task.id}/check-membership`, { method: 'POST', body: {} }),
    ]);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    const results = await Promise.all([first.json(), second.json()]);
    assert.equal(results.filter((item) => item.awarded).length, 1);
    assert.equal(results.filter((item) => item.alreadyCompleted).length, 1);
    assert.equal(server.getStore().users['42'].points, 10);
    assert.equal(server.getStore().pointsLedger.filter((item) => item.adminId === 'telegram-membership').length, 1);
    assert.equal(server.getStore().taskCompletions.filter((item) => item.taskId === task.id && item.userId === '42').length, 1);

    const checksBeforeRepeat = telegramChecks;
    response = await request(`/api/tasks/${task.id}/check-membership`, { method: 'POST', body: {} });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).alreadyCompleted, true);
    assert.equal(telegramChecks, checksBeforeRepeat, 'a previously awarded task does not call Telegram again');
  } finally {
    global.fetch = originalFetch;
    await new Promise((resolve) => http.close(resolve));
  }
});
