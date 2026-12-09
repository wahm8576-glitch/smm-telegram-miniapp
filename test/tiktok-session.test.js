'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { emptyState } = require('../firestore-store');

const botToken = 'local-tiktok-session-test-token';
process.env.FIRESTORE_PROJECT_ID = 'test-project';
process.env.DATA_FILE = `/tmp/wahm-tiktok-unused-${process.pid}.json`;
process.env.TELEGRAM_BOT_TOKEN = botToken;
process.env.PROVIDER_SETTINGS_SECRET = 'local-test-encryption-secret-123456';
const server = require('../server');
const originalFetch = global.fetch;

function auth(id) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Admin' }) });
  const data = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', crypto.createHmac('sha256', key).update(data).digest('hex'));
  return `tma ${params}`;
}

function jsonResponse(body) { return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }); }

test('TikTok cookie parser accepts full cookie headers and JSON exports without losing cookie fields', () => {
  const header = server.normalizeTikTokCookies('Cookie: sessionid=abc123; sessionid_ss=xyz; msToken=abc==; tt-target-idc=useast1');
  assert.equal(header, 'sessionid=abc123; sessionid_ss=xyz; msToken=abc==; tt-target-idc=useast1');

  const exported = server.normalizeTikTokCookies(JSON.stringify([
    { name: 'sessionid', value: 'logged-in', domain: '.tiktok.com' },
    { name: 'msToken', value: 'token123', domain: '.www.tiktok.com' },
    { name: 'other', value: 'ignored', domain: '.example.org' },
  ]));
  assert.equal(exported, 'sessionid=logged-in; msToken=token123');
  assert.throws(() => server.normalizeTikTokCookies('msToken=abc; tt-target-idc=useast1'), /لم أجد Cookie جلسة تيليجرام/);
});

test('admin TikTok session settings save encrypted cookies, test account identity, and delete credentials', async () => {
  let saved = emptyState();
  const persistence = {
    async load() { return structuredClone(saved); },
    async commit(snapshot) { saved = structuredClone(snapshot); },
  };
  await server.initializeStore({ persistence });
  let observedCookie = '';
  global.fetch = async (url, options) => {
    if (String(url).includes('www.tiktok.com/passport/web/account/info/')) {
      observedCookie = options.headers.Cookie;
      return jsonResponse({ status_code: 0, data: { user: { unique_id: 'wahmsec', user_id: '777' } } });
    }
    return originalFetch(url, options);
  };

  const http = server.app.listen(0, '127.0.0.1');
  await new Promise((resolve) => http.once('listening', resolve));
  const base = `http://127.0.0.1:${http.address().port}`;
  async function request(route, { method = 'GET', body } = {}) {
    return fetch(base + route, {
      method,
      headers: { Authorization: auth('5653088167'), 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  try {
    const cookieSecret = 'DO_NOT_RETURN_THIS_TEST_COOKIE';
    let response = await request('/api/admin/tiktok-session', { method: 'POST', body: { cookies: `sessionid=${cookieSecret}; sessionid_ss=secondary; msToken=tok==` } });
    assert.equal(response.status, 200);
    const savedResponse = await response.json();
    assert.equal(savedResponse.tiktokSettings.cookieConfigured, true);
    assert.equal(JSON.stringify(savedResponse).includes(cookieSecret), false);
    assert.equal(JSON.stringify(server.getStore().settings.tiktok).includes(cookieSecret), false);
    assert.ok(server.getStore().settings.tiktok.cookieCiphertext.startsWith('v1.'));

    response = await request('/api/admin/tiktok-session/test', { method: 'POST', body: {} });
    assert.equal(response.status, 200);
    const tested = await response.json();
    assert.equal(tested.tiktokSettings.connected, true);
    assert.equal(tested.tiktokSettings.username, 'wahmsec');
    assert.equal(observedCookie.includes(`sessionid=${cookieSecret}`), true);
    assert.equal(JSON.stringify(tested).includes(cookieSecret), false);

    response = await request('/api/admin/tiktok-session', { method: 'DELETE', body: {} });
    assert.equal(response.status, 200);
    assert.deepEqual(server.getStore().settings.tiktok, {});
  } finally {
    global.fetch = originalFetch;
    await new Promise((resolve) => http.close(resolve));
  }
});
