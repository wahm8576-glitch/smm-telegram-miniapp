'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ADMIN_TELEGRAM_ID = '8349168441';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'store.json');
const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;

const CATEGORIES = [
  { id: 'followers', name: 'متابعون', icon: '◎', description: 'خدمات نمو الحسابات' },
  { id: 'likes', name: 'إعجابات', icon: '♡', description: 'تفاعل المنشورات' },
  { id: 'views', name: 'مشاهدات', icon: '▶', description: 'مشاهدات المحتوى' },
  { id: 'comments', name: 'تعليقات', icon: '▤', description: 'تعليقات وتفاعل' },
  { id: 'other', name: 'خدمات أخرى', icon: '✦', description: 'خدمات متنوعة' },
];

function emptyState() {
  return { version: 1, users: {}, services: [], orders: [], pointsLedger: [] };
}

function ensureStore() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(emptyState(), null, 2));
  try {
    const loaded = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return {
      ...emptyState(),
      ...loaded,
      users: loaded.users && typeof loaded.users === 'object' ? loaded.users : {},
      services: Array.isArray(loaded.services) ? loaded.services : [],
      orders: Array.isArray(loaded.orders) ? loaded.orders : [],
      pointsLedger: Array.isArray(loaded.pointsLedger) ? loaded.pointsLedger : [],
    };
  } catch (error) {
    console.error('Could not read app data:', error.message);
    throw new Error('تعذرت قراءة بيانات التطبيق.');
  }
}

let store = ensureStore();
function persist() {
  const dir = path.dirname(DATA_FILE);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DATA_FILE);
}

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
  }
  next();
});

function verifyInitData(initData) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    const error = new Error('إعداد التحقق من Telegram غير مكتمل.');
    error.status = 503;
    throw error;
  }
  if (typeof initData !== 'string' || initData.length < 10 || initData.length > 10000) {
    const error = new Error('افتح التطبيق من Telegram لإتمام التحقق.');
    error.status = 401;
    throw error;
  }

  const params = new URLSearchParams(initData);
  const receivedHash = params.get('hash');
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
    const error = new Error('تعذر التحقق من جلسة Telegram.');
    error.status = 401;
    throw error;
  }

  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== 'hash')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  const expected = Buffer.from(expectedHash, 'hex');
  const received = Buffer.from(receivedHash, 'hex');
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    const error = new Error('تعذر التحقق من جلسة Telegram.');
    error.status = 401;
    throw error;
  }

  const authDate = Number(params.get('auth_date'));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate > now + 60 || now - authDate > MAX_AUTH_AGE_SECONDS) {
    const error = new Error('انتهت صلاحية جلسة Telegram. أعد فتح التطبيق.');
    error.status = 401;
    throw error;
  }

  let user;
  try { user = JSON.parse(params.get('user') || '{}'); } catch (_) { user = null; }
  if (!user || !/^\d+$/.test(String(user.id || ''))) {
    const error = new Error('بيانات مستخدم Telegram غير صالحة.');
    error.status = 401;
    throw error;
  }
  return {
    id: String(user.id),
    firstName: String(user.first_name || '').slice(0, 64),
    lastName: String(user.last_name || '').slice(0, 64),
    username: String(user.username || '').slice(0, 64),
    photoUrl: String(user.photo_url || '').slice(0, 500),
  };
}

function requireTelegram(req, res, next) {
  try {
    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^tma\s+(.+)$/i);
    req.telegramUser = verifyInitData(match ? match[1] : '');
    next();
  } catch (error) {
    res.status(error.status || 401).json({ error: error.message || 'تعذر التحقق من المستخدم.' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.telegramUser || req.telegramUser.id !== ADMIN_TELEGRAM_ID) {
    return res.status(403).json({ error: 'هذه الصفحة مخصصة للإدارة.' });
  }
  next();
}

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function upsertUser(identity) {
  let user = store.users[identity.id];
  if (!user) {
    user = {
      telegramId: identity.id,
      displayName: [identity.firstName, identity.lastName].filter(Boolean).join(' ') || 'مستخدم Telegram',
      username: identity.username,
      photoUrl: identity.photoUrl,
      bio: '',
      points: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.users[identity.id] = user;
    persist();
  } else {
    user.username = identity.username;
    user.photoUrl = identity.photoUrl;
    user.updatedAt = new Date().toISOString();
  }
  return user;
}

function orderForClient(order) {
  const service = store.services.find((item) => item.id === order.serviceId);
  return { ...order, serviceName: service ? service.name : order.serviceName || 'خدمة محذوفة' };
}

function cleanText(value, maxLength) {
  return String(value || '').trim().slice(0, maxLength);
}

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.get('/api/bootstrap', requireTelegram, (req, res) => {
  const user = upsertUser(req.telegramUser);
  res.json({
    me: {
      telegramId: user.telegramId,
      displayName: user.displayName,
      username: user.username,
      photoUrl: user.photoUrl,
      bio: user.bio,
      points: user.points,
    },
    isAdmin: req.telegramUser.id === ADMIN_TELEGRAM_ID,
    categories: CATEGORIES,
    services: store.services.filter((item) => item.enabled),
    orders: store.orders.filter((item) => item.userId === req.telegramUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(orderForClient),
    pointsHistory: store.pointsLedger.filter((item) => item.userId === req.telegramUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30),
  });
});

app.put('/api/profile', requireTelegram, (req, res) => {
  const displayName = cleanText(req.body && req.body.displayName, 50);
  const bio = cleanText(req.body && req.body.bio, 140);
  if (displayName.length < 2) return res.status(400).json({ error: 'اكتب اسمًا من حرفين على الأقل.' });
  const user = upsertUser(req.telegramUser);
  user.displayName = displayName;
  user.bio = bio;
  user.updatedAt = new Date().toISOString();
  persist();
  res.json({ ok: true, displayName: user.displayName, bio: user.bio });
});

app.post('/api/orders', requireTelegram, (req, res) => {
  const serviceId = cleanText(req.body && req.body.serviceId, 80);
  const service = store.services.find((item) => item.id === serviceId && item.enabled);
  if (!service) return res.status(400).json({ error: 'الخدمة غير متاحة حاليًا.' });
  const target = cleanText(req.body && req.body.target, 500);
  const quantity = Number(req.body && req.body.quantity);
  if (!/^https:\/\//i.test(target)) return res.status(400).json({ error: 'أدخل رابطًا يبدأ بـ https://.' });
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) return res.status(400).json({ error: 'الكمية يجب أن تكون رقمًا صحيحًا بين 1 و1,000,000.' });
  const user = upsertUser(req.telegramUser);
  const order = {
    id: makeId('ord'),
    userId: req.telegramUser.id,
    displayName: user.displayName,
    username: user.username,
    serviceId: service.id,
    serviceName: service.name,
    category: service.category,
    target,
    quantity,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.orders.push(order);
  persist();
  res.status(201).json({ ok: true, order: orderForClient(order) });
});

app.get('/api/admin/dashboard', requireTelegram, requireAdmin, (_req, res) => {
  const users = Object.values(store.users)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 100)
    .map(({ telegramId, displayName, username, points, updatedAt }) => ({ telegramId, displayName, username, points, updatedAt }));
  res.json({
    services: store.services,
    orders: store.orders.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(orderForClient),
    users,
    pendingCount: store.orders.filter((item) => item.status === 'pending').length,
    totalUsers: Object.keys(store.users).length,
  });
});

app.post('/api/admin/services', requireTelegram, requireAdmin, (req, res) => {
  const name = cleanText(req.body && req.body.name, 80);
  const category = cleanText(req.body && req.body.category, 40);
  const description = cleanText(req.body && req.body.description, 240);
  if (!name || !CATEGORIES.some((item) => item.id === category)) return res.status(400).json({ error: 'أدخل اسم الخدمة واختر قسمًا صحيحًا.' });
  const service = { id: makeId('svc'), name, category, description, enabled: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  store.services.push(service);
  persist();
  res.status(201).json({ ok: true, service });
});

app.put('/api/admin/services/:id', requireTelegram, requireAdmin, (req, res) => {
  const service = store.services.find((item) => item.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'الخدمة غير موجودة.' });
  const name = cleanText(req.body && req.body.name, 80);
  const category = cleanText(req.body && req.body.category, 40);
  if (!name || !CATEGORIES.some((item) => item.id === category)) return res.status(400).json({ error: 'أدخل اسم الخدمة واختر قسمًا صحيحًا.' });
  service.name = name;
  service.category = category;
  service.description = cleanText(req.body && req.body.description, 240);
  service.enabled = Boolean(req.body && req.body.enabled);
  service.updatedAt = new Date().toISOString();
  persist();
  res.json({ ok: true, service });
});

app.patch('/api/admin/orders/:id', requireTelegram, requireAdmin, (req, res) => {
  const order = store.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود.' });
  const status = cleanText(req.body && req.body.status, 30);
  if (!['pending', 'processing', 'completed', 'rejected'].includes(status)) return res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
  order.status = status;
  order.updatedAt = new Date().toISOString();
  persist();
  res.json({ ok: true, order: orderForClient(order) });
});

app.post('/api/admin/points', requireTelegram, requireAdmin, (req, res) => {
  const userId = cleanText(req.body && req.body.telegramId, 30);
  const amount = Number(req.body && req.body.amount);
  const note = cleanText(req.body && req.body.note, 120);
  if (!/^\d+$/.test(userId)) return res.status(400).json({ error: 'أدخل Telegram ID رقميًا.' });
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 100000) return res.status(400).json({ error: 'أدخل عدد نقاط صحيحًا غير صفري (حتى 100,000).' });
  if (!note) return res.status(400).json({ error: 'اكتب سبب التعديل.' });
  let user = store.users[userId];
  if (!user) {
    user = { telegramId: userId, displayName: 'مستخدم جديد', username: '', photoUrl: '', bio: '', points: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    store.users[userId] = user;
  }
  if (user.points + amount < 0) return res.status(400).json({ error: 'لا يمكن أن يصبح الرصيد أقل من صفر.' });
  user.points += amount;
  user.updatedAt = new Date().toISOString();
  const entry = { id: makeId('pts'), userId, amount, note, createdAt: new Date().toISOString(), adminId: req.telegramUser.id };
  store.pointsLedger.push(entry);
  persist();
  res.json({ ok: true, balance: user.points, entry });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'المسار غير موجود.' }));
app.use(express.static(path.join(__dirname, 'public'), { etag: true, maxAge: '1h' }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'حدث خطأ داخلي. حاول مرة أخرى.' });
});

app.listen(PORT, '0.0.0.0', () => console.log(`SMM Mini App listening on ${PORT}`));
