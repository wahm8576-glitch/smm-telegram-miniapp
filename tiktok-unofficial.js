'use strict';

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const INBOX_AGENT = `Mozilla/5.0 5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36`;

function cookieMap(header) {
  const result = new Map();
  for (const part of String(header || '').split(';')) {
    const at = part.indexOf('=');
    if (at < 1) continue;
    result.set(part.slice(0, at).trim(), part.slice(at + 1).trim());
  }
  return result;
}

function encodeVarint(value) {
  let n = BigInt(value);
  const bytes = [];
  while (n > 127n) { bytes.push(Number((n & 127n) | 128n)); n >>= 7n; }
  bytes.push(Number(n));
  return Buffer.from(bytes);
}
function fieldVarint(field, value) { return Buffer.concat([encodeVarint((field << 3) | 0), encodeVarint(value)]); }
function fieldBytes(field, value) {
  const data = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return Buffer.concat([encodeVarint((field << 3) | 2), encodeVarint(data.length), data]);
}
function fieldString(field, value) { return fieldBytes(field, Buffer.from(String(value), 'utf8')); }
function contextField(key, value) { return fieldBytes(15, Buffer.concat([fieldString(1, key), fieldString(2, value)])); }
function buildInboxInitRequest(cookies) {
  const pairs = [
    ['aid', '1988'], ['app_name', 'tiktok_web'], ['channel', 'web'], ['device_platform', 'web_pc'],
    ['device_id', '0'], ['region', 'SA'], ['priority_region', 'SA'], ['os', 'windows'],
    ['referer', 'https://www.tiktok.com/messages'], ['root_referer', ''], ['cookie_enabled', 'true'],
    ['screen_width', '1920'], ['screen_height', '1080'], ['browser_language', 'ar-SA'],
    ['browser_platform', 'Win32'], ['browser_name', 'Mozilla'], ['browser_version', INBOX_AGENT.slice('Mozilla/5.0 '.length)],
    ['browser_online', 'true'], ['verifyFp', cookies.get('s_v_web_id') || ''], ['app_language', 'ar'],
    ['webcast_language', 'ar'], ['tz_name', 'Asia/Riyadh'], ['is_page_visible', 'true'],
    ['focus_state', 'true'], ['is_fullscreen', 'false'], ['history_len', '2'], ['user_is_login', 'true'],
    ['data_collection_enabled', 'true'], ['from_appID', '1988'], ['locale', 'ar'], ['user_agent', INBOX_AGENT],
    ['Web-Sdk-Ms-Token', cookies.get('msToken') || ''],
  ];
  const inner = Buffer.concat([fieldVarint(1, 0)]);
  return Buffer.concat([
    fieldVarint(1, 203), fieldVarint(2, 10002), fieldString(3, '1.7.0'), fieldString(4, ''),
    fieldVarint(5, 3), fieldVarint(6, 1), fieldString(7, '3035f17:feat/call-trace-plugin'),
    fieldBytes(8, fieldBytes(203, inner)), fieldString(9, '0'), fieldString(11, 'web'),
    ...pairs.map(([key, value]) => contextField(key, value)), fieldVarint(18, 1),
  ]);
}

function readVarint(buf, offset) {
  let value = 0n;
  let shift = 0n;
  let i = offset;
  for (; i < buf.length && i - offset < 10; i += 1) {
    const byte = buf[i];
    value |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [value, i + 1];
    shift += 7n;
  }
  throw new Error('Malformed protobuf varint');
}
function parseFields(buf) {
  const fields = new Map();
  let i = 0;
  while (i < buf.length) {
    let tag; [tag, i] = readVarint(buf, i);
    const field = Number(tag >> 3n);
    const wire = Number(tag & 7n);
    if (!field) throw new Error('Malformed protobuf field');
    let value;
    if (wire === 0) [value, i] = readVarint(buf, i);
    else if (wire === 2) {
      let len; [len, i] = readVarint(buf, i);
      if (len > BigInt(buf.length - i)) throw new Error('Malformed protobuf length');
      const size = Number(len);
      value = buf.subarray(i, i + size);
      i += size;
    } else if (wire === 1) { value = buf.subarray(i, i + 8); i += 8; }
    else if (wire === 5) { value = buf.subarray(i, i + 4); i += 4; }
    else throw new Error('Unsupported protobuf wire type');
    if (i > buf.length) throw new Error('Malformed protobuf body');
    if (!fields.has(field)) fields.set(field, []);
    fields.get(field).push(value);
  }
  return fields;
}
function text(fields, field) {
  const value = fields.get(field)?.[0];
  return Buffer.isBuffer(value) ? value.toString('utf8') : value === undefined ? '' : String(value);
}
function num(fields, field, fallback = 0) {
  const value = fields.get(field)?.[0];
  return typeof value === 'bigint' ? Number(value) : Number.isFinite(Number(value)) ? Number(value) : fallback;
}
function parseInboxConversations(body) {
  const top = parseFields(body);
  const conversations = [];
  for (const f6 of top.get(6) || []) {
    if (!Buffer.isBuffer(f6)) continue;
    for (const f203 of parseFields(f6).get(203) || []) {
      if (!Buffer.isBuffer(f203)) continue;
      for (const convBytes of parseFields(f203).get(2) || []) {
        if (!Buffer.isBuffer(convBytes)) continue;
        const conv = parseFields(convBytes);
        const convId = text(conv, 1);
        if (convId) conversations.push({ id: convId, unread: num(conv, 11) });
      }
    }
  }
  return conversations;
}

async function fetchWithTimeout(url, options = {}, ms = 12000) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(ms) });
}
async function probeInbox(cookieHeader) {
  const cookies = cookieMap(cookieHeader);
  const response = await fetchWithTimeout('https://im-api-sg.tiktok.com/v2/message/get_by_user_init', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-protobuf', Accept: 'application/x-protobuf',
      Origin: 'https://www.tiktok.com', Referer: 'https://www.tiktok.com/messages',
      'User-Agent': INBOX_AGENT, Cookie: cookieHeader,
    },
    body: buildInboxInitRequest(cookies),
  }, 15000);
  const body = Buffer.from(await response.arrayBuffer());
  let conversations = [];
  let parseOk = false;
  try { conversations = parseInboxConversations(body); parseOk = true; } catch (_) { /* summarize only */ }
  return {
    httpOk: response.ok,
    httpStatus: response.status,
    responseBytes: body.length,
    parseOk,
    conversationCount: conversations.length,
    unreadCount: conversations.reduce((sum, item) => sum + item.unread, 0),
  };
}
async function fetchJson(url, cookieHeader) {
  const response = await fetchWithTimeout(url, {
    headers: {
      Accept: 'application/json, text/plain, */*', Cookie: cookieHeader,
      Referer: 'https://www.tiktok.com/', 'User-Agent': USER_AGENT,
    },
  });
  const payload = await response.json().catch(() => null);
  return { response, payload };
}
async function probeFollowerList(cookieHeader, username) {
  const params = new URLSearchParams({ uniqueId: username, aid: '1988', app_name: 'tiktok_web' });
  const detail = await fetchJson(`https://www.tiktok.com/api/user/detail/?${params}`, cookieHeader);
  const profile = detail.payload?.userInfo?.user || detail.payload?.user || {};
  const secUid = String(profile.secUid || profile.sec_uid || '');
  if (!detail.response.ok || !secUid) {
    return { profileHttpOk: detail.response.ok, profileStatus: Number(detail.payload?.statusCode ?? detail.payload?.status_code ?? -1), targetResolved: false, followerListAccessible: false };
  }
  const listParams = new URLSearchParams({ secUid, count: '1', minCursor: '0', scene: '67', aid: '1988', app_name: 'tiktok_web', device_platform: 'web_pc' });
  const list = await fetchJson(`https://www.tiktok.com/api/user/list/?${listParams}`, cookieHeader);
  const payload = list.payload || {};
  const users = Array.isArray(payload.userList) ? payload.userList : Array.isArray(payload.user_list) ? payload.user_list : [];
  const status = Number(payload.status_code ?? payload.statusCode ?? payload.status_code ?? -1);
  return {
    profileHttpOk: detail.response.ok,
    targetResolved: true,
    listHttpOk: list.response.ok,
    listStatus: status,
    followerListAccessible: list.response.ok && status === 0 && Array.isArray(users),
    sampleCount: users.length,
    hasMore: Boolean(payload.hasMore ?? payload.has_more ?? false),
  };
}
async function probeTikTokCapabilities(cookieHeader, username) {
  const results = await Promise.allSettled([probeInbox(cookieHeader), probeFollowerList(cookieHeader, username)]);
  return {
    inbox: results[0].status === 'fulfilled' ? results[0].value : { error: results[0].reason?.name || 'RequestError' },
    followers: results[1].status === 'fulfilled' ? results[1].value : { error: results[1].reason?.name || 'RequestError' },
  };
}

module.exports = { probeTikTokCapabilities, buildInboxInitRequest, parseInboxConversations };
