'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildInboxInitRequest, parseInboxConversations, probeTikTokCapabilities } = require('../tiktok-unofficial');

function varint(value) {
  let n = BigInt(value);
  const parts = [];
  while (n > 127n) { parts.push(Number((n & 127n) | 128n)); n >>= 7n; }
  parts.push(Number(n));
  return Buffer.from(parts);
}
function bytes(field, body) { return Buffer.concat([varint((field << 3) | 2), varint(body.length), body]); }
function string(field, value) { return bytes(field, Buffer.from(value)); }
function int(field, value) { return Buffer.concat([varint(field << 3), varint(value)]); }

const convId = '0:1:10001:20002';
const oneConversation = bytes(6, bytes(203, bytes(2, Buffer.concat([string(1, convId), int(11, 2)]))));

test('inbox request uses an encrypted-session cookie and parses only conversation metadata', () => {
  const request = buildInboxInitRequest(new Map([['msToken', 'example-ms-token']]));
  assert.ok(Buffer.isBuffer(request));
  assert.ok(request.includes(Buffer.from('Web-Sdk-Ms-Token')));
  assert.deepEqual(parseInboxConversations(oneConversation), [{ id: convId, unread: 2 }]);
});

test('capability probe reports inbox and follower accessibility without exposing cookies or message content', async (t) => {
  const originalFetch = global.fetch;
  const cookieSecret = 'PRIVATE-TEST-COOKIE';
  const messageText = 'PRIVATE-INBOX-CONTENT';
  global.fetch = async (url, options) => {
    assert.equal(options.headers.Cookie, `sessionid=${cookieSecret}; msToken=sample-token`);
    if (String(url).includes('/v2/message/get_by_user_init')) return new Response(oneConversation, { status: 200, headers: { 'Content-Type': 'application/x-protobuf' } });
    if (String(url).includes('/api/user/detail/')) return new Response(JSON.stringify({ statusCode: 0, userInfo: { user: { secUid: 'target-secuid' } } }), { status: 200 });
    if (String(url).includes('/api/user/list/')) return new Response(JSON.stringify({ status_code: 0, userList: [{ id: 'private-user-id', uniqueId: messageText }], hasMore: true }), { status: 200 });
    throw new Error('Unexpected URL');
  };
  t.after(() => { global.fetch = originalFetch; });

  const result = await probeTikTokCapabilities(`sessionid=${cookieSecret}; msToken=sample-token`, 'target');
  assert.deepEqual(result.inbox, { httpOk: true, httpStatus: 200, responseBytes: oneConversation.length, parseOk: true, conversationCount: 1, unreadCount: 2 });
  assert.equal(result.followers.followerListAccessible, true);
  assert.equal(result.followers.sampleCount, 1);
  assert.equal(JSON.stringify(result).includes(cookieSecret), false);
  assert.equal(JSON.stringify(result).includes(messageText), false);
});
