'use strict';

/**
 * SMM WAHM Server - Full Integration with Telegram Account Selling & Session Control
 * مضمّن بداخله قائمة البروكسيات + التبديل التلقائي بين الأجهزة (iPhone 11-18 و Galaxy/Android)
 *
 * المتطلبات في package.json:
 * npm install telegram input
 *
 * المتغيرات البيئية المطلوبة لتشغيل ميزة حسابات تيليجرام:
 * TELEGRAM_API_ID=1234567
 * TELEGRAM_API_HASH=your_api_hash_here
 * PROVIDER_SETTINGS_SECRET=your_strong_secret_key_at_least_16_chars
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const admin = require('firebase-admin');
const { TelegramClient, Api } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { computeCheck } = require('telegram/Password');

const {
  emptyState: persistenceEmptyState,
  firestoreConfigured,
  productionConfigurationError,
  createFirestorePersistence,
} = require('./firestore-store');
const {
  DEFAULT_TOPUP_PACKAGES,
  normalizeTopupConfig,
  calculateCustomTopup,
  MAX_STARS,
} = require('./topup-rules');
const {
  API_ENDPOINT: SMMNINE_API_ENDPOINT,
  ProviderApiError,
  createProviderClient,
  validateServiceConfiguration,
} = require('./provider-client');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ADMIN_TELEGRAM_ID = '5653088167';
const BOT_USERNAME = String(process.env.TELEGRAM_BOT_USERNAME || 'UrlHackerBot').replace(/^@/, '');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'store.json');
const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;
const FEATURED_SERVICE_ID = 'tiktok_comment_likes';
const HOME_SCREEN_TASK_ID = 'home-screen-shortcut';

// إعدادات Telegram Client API (MTProto)
const TG_API_ID = Number(process.env.TELEGRAM_API_ID || 0);
const TG_API_HASH = String(process.env.TELEGRAM_API_HASH || '');

// قائمة البروكسيات المضمّنة مباشرة داخل الملف (صيغة ip:port:username:password)
const RAW_EMBEDDED_PROXIES = [
  '45.38.107.97:6014:ymnlsmha:5zhxfipjw1er',
  '64.137.96.74:6641:ymnlsmha:5zhxfipjw1er',
  '198.23.243.226:6361:ymnlsmha:5zhxfipjw1er',
  '38.154.185.97:6370:ymnlsmha:5zhxfipjw1er',
  '84.247.60.125:6095:ymnlsmha:5zhxfipjw1er',
  '191.96.254.138:6185:ymnlsmha:5zhxfipjw1er',
  '198.46.161.42:5092:ymnlsmha:5zhxfipjw1er',
  '64.137.10.153:5803:ymnlsmha:5zhxfipjw1er',
  '104.164.49.38:7693:ymnlsmha:5zhxfipjw1er',
  '23.26.71.145:5628:ymnlsmha:5zhxfipjw1er',
];

function parseProxyLine(line) {
  const raw = String(line || '').trim();
  if (!raw) return null;
  const parts = raw.split(':');
  if (parts.length < 4) return null;
  const ip = parts[0].trim();
  const port = Number(parts[1].trim());
  const username = parts[2].trim();
  const password = parts.slice(3).join(':').trim();
  if (!ip || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return {
    ip,
    port,
    username,
    password,
    label: `${ip}:${port}`,
    gramProxy: {
      ip,
      port,
      socksType: 5, // SOCKS5 افتراضيًا في GramJS
      username,
      password,
      timeout: 12,
    },
  };
}

const EMBEDDED_PROXIES = RAW_EMBEDDED_PROXIES.map(parseProxyLine).filter(Boolean);
let proxyCursor = 0;

function pickProxy(preferredIndex = null) {
  if (!EMBEDDED_PROXIES.length) return { index: -1, proxy: null };
  if (typeof preferredIndex === 'number' && preferredIndex >= 0 && EMBEDDED_PROXIES[preferredIndex]) {
    return { index: preferredIndex, proxy: EMBEDDED_PROXIES[preferredIndex] };
  }
  const index = proxyCursor % EMBEDDED_PROXIES.length;
  proxyCursor = (proxyCursor + 1) % EMBEDDED_PROXIES.length;
  return { index, proxy: EMBEDDED_PROXIES[index] };
}

// قائمة أجهزة متنوعة للتبديل بينها في كل محاولة (iPhone 11-18 و Galaxy/Android)
const DEVICE_PROFILES = [
  { deviceModel: 'iPhone 18 Pro Max', systemVersion: 'iOS 18.2', appVersion: '11.4.2' },
  { deviceModel: 'iPhone 18 Pro', systemVersion: 'iOS 18.2', appVersion: '11.4.2' },
  { deviceModel: 'iPhone 17 Pro Max', systemVersion: 'iOS 18.1', appVersion: '11.3.1' },
  { deviceModel: 'iPhone 16 Pro Max', systemVersion: 'iOS 18.0', appVersion: '11.2.0' },
  { deviceModel: 'iPhone 15 Pro', systemVersion: 'iOS 17.6', appVersion: '11.1.1' },
  { deviceModel: 'iPhone 14', systemVersion: 'iOS 17.5', appVersion: '11.0.3' },
  { deviceModel: 'iPhone 13', systemVersion: 'iOS 17.4', appVersion: '10.15.2' },
  { deviceModel: 'iPhone 12', systemVersion: 'iOS 17.2', appVersion: '10.14.5' },
  { deviceModel: 'iPhone 11', systemVersion: 'iOS 16.7', appVersion: '10.13.4' },
  { deviceModel: 'Samsung Galaxy S25 Ultra', systemVersion: 'Android 15', appVersion: '11.4.2' },
  { deviceModel: 'Samsung Galaxy S24 Ultra', systemVersion: 'Android 14', appVersion: '11.3.1' },
  { deviceModel: 'Samsung Galaxy S23', systemVersion: 'Android 14', appVersion: '11.2.0' },
  { deviceModel: 'Samsung Galaxy A55', systemVersion: 'Android 14', appVersion: '11.1.1' },
  { deviceModel: 'Google Pixel 9 Pro', systemVersion: 'Android 15', appVersion: '11.4.0' },
];

let deviceCursor = 0;
function pickDeviceProfile(preferredIndex = null) {
  if (typeof preferredIndex === 'number' && DEVICE_PROFILES[preferredIndex]) {
    return { index: preferredIndex, profile: DEVICE_PROFILES[preferredIndex] };
  }
  const index = deviceCursor % DEVICE_PROFILES.length;
  deviceCursor = (deviceCursor + 1) % DEVICE_PROFILES.length;
  return { index, profile: DEVICE_PROFILES[index] };
}

function buildClientOptions(deviceIndex = null, proxyIndex = null) {
  const { index: chosenDeviceIndex, profile } = pickDeviceProfile(deviceIndex);
  const { index: chosenProxyIndex, proxy } = pickProxy(proxyIndex);
  const options = {
    connectionRetries: 3,
    deviceModel: profile.deviceModel,
    systemVersion: profile.systemVersion,
    appVersion: profile.appVersion,
  };
  if (proxy && proxy.gramProxy) {
    options.proxy = proxy.gramProxy;
  }
  return {
    options,
    deviceIndex: chosenDeviceIndex,
    deviceModel: profile.deviceModel,
    proxyIndex: chosenProxyIndex,
    proxyLabel: proxy ? proxy.label : 'direct',
  };
}

const CATEGORIES = [
  { id: 'comments', name: 'مشتركو قنوات تيليجرام وأعضاء مجموعاتها', icon: '♡', description: 'زيادة مشتركي القنوات وأعضاء المجموعات في Telegram' },
];

// قائمة شاملة لدول العالم لدعم تسليم الأرقام من أي دولة
const SUPPORTED_COUNTRIES = [
  { code: 'SA', name: 'السعودية', dial: '+966', flag: '🇸🇦' },
  { code: 'AE', name: 'الإمارات', dial: '+971', flag: '🇦🇪' },
  { code: 'KW', name: 'الكويت', dial: '+965', flag: '🇰🇼' },
  { code: 'QA', name: 'قطر', dial: '+974', flag: '🇶🇦' },
  { code: 'BH', name: 'البحرين', dial: '+973', flag: '🇧🇭' },
  { code: 'OM', name: 'عمان', dial: '+968', flag: '🇴🇲' },
  { code: 'EG', name: 'مصر', dial: '+20', flag: '🇪🇬' },
  { code: 'JO', name: 'الأردن', dial: '+962', flag: '🇯🇴' },
  { code: 'IQ', name: 'العراق', dial: '+964', flag: '🇮🇶' },
  { code: 'YE', name: 'اليمن', dial: '+967', flag: '🇾🇪' },
  { code: 'SY', name: 'سوريا', dial: '+963', flag: '🇸🇾' },
  { code: 'LB', name: 'لبنان', dial: '+961', flag: '🇱🇧' },
  { code: 'PS', name: 'فلسطين', dial: '+970', flag: '🇵🇸' },
  { code: 'SD', name: 'السودان', dial: '+249', flag: '🇸🇩' },
  { code: 'LY', name: 'ليبيا', dial: '+218', flag: '🇱🇾' },
  { code: 'TN', name: 'تونس', dial: '+216', flag: '🇹🇳' },
  { code: 'DZ', name: 'الجزائر', dial: '+213', flag: '🇩🇿' },
  { code: 'MA', name: 'المغرب', dial: '+212', flag: '🇲🇦' },
  { code: 'MR', name: 'موريتانيا', dial: '+222', flag: '🇲🇷' },
  { code: 'TR', name: 'تركيا', dial: '+90', flag: '🇹🇷' },
  { code: 'US', name: 'أمريكا', dial: '+1', flag: '🇺🇸' },
  { code: 'GB', name: 'بريطانيا', dial: '+44', flag: '🇬🇧' },
  { code: 'DE', name: 'ألمانيا', dial: '+49', flag: '🇩🇪' },
  { code: 'FR', name: 'فرنسا', dial: '+33', flag: '🇫🇷' },
  { code: 'RU', name: 'روسيا', dial: '+7', flag: '🇷🇺' },
  { code: 'ID', name: 'إندونيسيا', dial: '+62', flag: '🇮🇩' },
  { code: 'MY', name: 'ماليزيا', dial: '+60', flag: '🇲🇾' },
  { code: 'IN', name: 'الهند', dial: '+91', flag: '🇮🇳' },
  { code: 'PK', name: 'باكستان', dial: '+92', flag: '🇵🇰' },
  { code: 'BD', name: 'بنغلاديش', dial: '+880', flag: '🇧🇩' },
  { code: 'NG', name: 'نيجيريا', dial: '+234', flag: '🇳🇬' },
  { code: 'KE', name: 'كينيا', dial: '+254', flag: '🇰🇪' },
  { code: 'ZA', name: 'جنوب أفريقيا', dial: '+27', flag: '🇿🇦' },
  { code: 'BR', name: 'البرازيل', dial: '+55', flag: '🇧🇷' },
  { code: 'AR', name: 'الأرجنتين', dial: '+54', flag: '🇦🇷' },
  { code: 'MX', name: 'المكسيك', dial: '+52', flag: '🇲🇽' },
  { code: 'OTHER', name: 'دولة أخرى (أدخل الرمز)', dial: '+', flag: '🌍' },
];

// تخزين مؤقت في الذاكرة لعمليات تسجيل الدخول الجارية قبل اكتمالها
const pendingTgLogins = new Map();
const orderIdempotencyLocks = new Map();
const providerStatusRefreshLocks = new Map();
const providerStatusRefreshAttempts = new Map();
const PROVIDER_STATUS_REFRESH_INTERVAL_MS = 60_000;
const PROVIDER_STATUS_REFRESH_BATCH_SIZE = 5;

const persistenceConfigurationError = productionConfigurationError(process.env);
if (persistenceConfigurationError) throw persistenceConfigurationError;
let firestorePersistence = null;
let persistenceQueue = Promise.resolve();
let persistenceReady = Promise.resolve();
let persistenceFailure = null;
if (firestoreConfigured(process.env)) {
  if (!admin.apps.length) admin.initializeApp();
  firestorePersistence = createFirestorePersistence({ firestore: admin.firestore() });
}

function emptyState() {
  return {
    version: 2,
    users: {},
    services: [],
    orders: [],
    pointsLedger: [],
    tasks: [],
    taskSubmissions: [],
    homeScreenCompletions: [],
    taskCompletions: [],
    topupPackages: [],
    topups: [],
    telegramAccounts: [], // مخزن حسابات تيليجرام المسلمة
    settings: {
      provider: {},
      tiktok: {},
      topupConfig: normalizeTopupConfig(),
      tgAccountSale: {
        enabled: true,
        rewardPoints: 300, // الرصيد الممنوح لكل حساب (مثلاً 300 نقطة تعادل 0.3$)
        customCountryRates: {}, // أسعار مخصصة لكل دولة إذا رغبت الإدارة
      },
    },
  };
}

function ensureStore() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(emptyState(), null, 2), { mode: 0o600 });
  try {
    const loaded = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return {
      ...emptyState(),
      ...loaded,
      version: 2,
      users: loaded.users && typeof loaded.users === 'object' ? loaded.users : {},
      services: Array.isArray(loaded.services) ? loaded.services : [],
      orders: Array.isArray(loaded.orders) ? loaded.orders : [],
      pointsLedger: Array.isArray(loaded.pointsLedger) ? loaded.pointsLedger : [],
      tasks: Array.isArray(loaded.tasks) ? loaded.tasks : [],
      taskSubmissions: Array.isArray(loaded.taskSubmissions) ? loaded.taskSubmissions : [],
      homeScreenCompletions: Array.isArray(loaded.homeScreenCompletions) ? loaded.homeScreenCompletions : [],
      taskCompletions: Array.isArray(loaded.taskCompletions) ? loaded.taskCompletions : [],
      topupPackages: Array.isArray(loaded.topupPackages) ? loaded.topupPackages : [],
      topups: Array.isArray(loaded.topups) ? loaded.topups : [],
      telegramAccounts: Array.isArray(loaded.telegramAccounts) ? loaded.telegramAccounts : [],
      settings: {
        ...(loaded.settings && typeof loaded.settings === 'object' ? loaded.settings : {}),
        provider: loaded.settings?.provider && typeof loaded.settings.provider === 'object' ? loaded.settings.provider : {},
        tiktok: loaded.settings?.tiktok && typeof loaded.settings.tiktok === 'object' ? loaded.settings.tiktok : {},
        topupConfig: normalizeTopupConfig(loaded.settings?.topupConfig),
        tgAccountSale: {
          enabled: loaded.settings?.tgAccountSale?.enabled !== false,
          rewardPoints: Number(loaded.settings?.tgAccountSale?.rewardPoints || 300),
          customCountryRates: loaded.settings?.tgAccountSale?.customCountryRates || {},
        },
      },
    };
  } catch (error) {
    console.error('Could not read app data:', error.message);
    throw new Error('تعذرت قراءة بيانات التطبيق.');
  }
}

let store = firestorePersistence ? persistenceEmptyState() : ensureStore();
if (!Array.isArray(store.telegramAccounts)) store.telegramAccounts = [];

function persist() {
  if (firestorePersistence) {
    if (persistenceFailure) return Promise.reject(persistenceFailure);
    const operation = persistenceQueue.then(() => {
      if (persistenceFailure) throw persistenceFailure;
      const snapshot = JSON.parse(JSON.stringify(store));
      return firestorePersistence.commit(snapshot);
    });
    persistenceQueue = operation.catch((error) => { persistenceFailure = persistenceFailure || error; });
    operation.catch(() => {});
    return operation;
  }
  const dir = path.dirname(DATA_FILE);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DATA_FILE);
}

function queueFirestoreTransaction(mutator, afterCommit) {
  if (!firestorePersistence || typeof firestorePersistence.transaction !== 'function') return Promise.reject(new Error('Firestore transactions are required for this reward.'));
  if (persistenceFailure) return Promise.reject(persistenceFailure);
  const operation = persistenceQueue.then(async () => {
    if (persistenceFailure) throw persistenceFailure;
    const result = await firestorePersistence.transaction(mutator);
    if (afterCommit) afterCommit(result);
    return result;
  });
  persistenceQueue = operation.catch((error) => { persistenceFailure = persistenceFailure || error; });
  operation.catch(() => {});
  return operation;
}

function makeId(prefix) { return `${prefix}_${crypto.randomBytes(8).toString('hex')}`; }
async function withOrderIdempotencyLock(key, operation) {
  while (orderIdempotencyLocks.has(key)) await orderIdempotencyLocks.get(key);
  let release;
  const lock = new Promise((resolve) => { release = resolve; });
  orderIdempotencyLocks.set(key, lock);
  try { return await operation(); }
  finally {
    if (orderIdempotencyLocks.get(key) === lock) orderIdempotencyLocks.delete(key);
    release();
  }
}
function cleanText(value, maxLength) { return String(value || '').trim().slice(0, maxLength); }
function isHttpsUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch (_) { return false; }
}
function isTelegramChatUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['t.me', 'telegram.me'].includes(url.hostname.toLowerCase()) || url.username || url.password || url.search || url.hash) return false;
    const pathParts = url.pathname.split('/').filter(Boolean);
    return (pathParts.length === 1 && /^(?:[A-Za-z0-9_]{5,32}|\+[A-Za-z0-9_-]{8,})$/.test(pathParts[0]))
      || (pathParts.length === 2 && pathParts[0] === 'joinchat' && /^[A-Za-z0-9_-]{8,}$/.test(pathParts[1]));
  } catch (_) { return false; }
}
function nowIso() { return new Date().toISOString(); }

function ensureFeaturedService() {
  if (!Array.isArray(store.homeScreenCompletions)) store.homeScreenCompletions = [];
  if (!Array.isArray(store.telegramAccounts)) store.telegramAccounts = [];
  if (!store.settings.tgAccountSale) {
    store.settings.tgAccountSale = { enabled: true, rewardPoints: 300, customCountryRates: {} };
  }
  let featured = store.services.find((item) => item.id === FEATURED_SERVICE_ID);
  if (!featured) {
    featured = {
      id: FEATURED_SERVICE_ID,
      name: 'مشتركو قنوات تيليجرام وأعضاء مجموعاتها',
      category: 'comments',
      description: 'أرسل رابط القناة أو المجموعة التي تريد زيادة عدد المشتركين أو الأعضاء فيها. يُراجع الطلب قبل التنفيذ.',
      providerServiceId: '',
      pricePointsPerThousand: 0,
      minQuantity: 1,
      maxQuantity: 1000,
      enabled: true,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    store.services.push(featured);
  }
  store.services = store.services.map((service) => ({
    providerServiceId: '',
    pricePointsPerThousand: 0,
    minQuantity: 1,
    maxQuantity: 1000,
    ...service,
    enabled: service.id === FEATURED_SERVICE_ID ? Boolean(service.enabled) : false,
  }));
  if (store.services.some((service) => service.id === FEATURED_SERVICE_ID && !Object.hasOwn(service, 'enabled'))) featured.enabled = true;
  store.settings.topupConfig = normalizeTopupConfig(store.settings.topupConfig);
  if (!store.settings.tiktok || typeof store.settings.tiktok !== 'object') store.settings.tiktok = {};
  if (store.topupPackages.length === 0) {
    store.topupPackages = DEFAULT_TOPUP_PACKAGES.map((item) => ({ ...item, createdAt: nowIso(), updatedAt: nowIso() }));
  }
  for (const task of store.tasks) {
    if ((task.id === HOME_SCREEN_TASK_ID || task.type === 'home_screen') && task.enabled) {
      task.enabled = false;
      task.updatedAt = nowIso();
    }
  }
  return persist();
}

async function initializeStore({ persistence = firestorePersistence } = {}) {
  if (persistence) {
    firestorePersistence = persistence;
    store = await persistence.load();
    await ensureFeaturedService();
    return store;
  }
  store = ensureStore();
  await ensureFeaturedService();
  return store;
}

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use(async (_req, res, next) => {
  try {
    await persistenceReady;
    if (persistenceFailure) {
      const error = new Error('Durable storage is unavailable; refusing to acknowledge writes.');
      error.status = 503;
      throw error;
    }
    if (firestorePersistence) {
      const sendJson = res.json.bind(res);
      res.json = (body) => persistenceQueue.then(() => {
        if (persistenceFailure) {
          if (!res.headersSent) res.status(503);
          return sendJson({ error: 'تعذر حفظ البيانات الدائمة؛ لم يتم تأكيد العملية.' });
        }
        return sendJson(body);
      });
    }
    next();
  } catch (error) {
    next(error);
  }
});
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
    const error = new Error('إعداد التحقق من Telegram غير مكتمل.'); error.status = 503; throw error;
  }
  if (typeof initData !== 'string' || initData.length < 10 || initData.length > 10000) {
    const error = new Error('افتح التطبيق من Telegram لإتمام التحقق.'); error.status = 401; throw error;
  }
  const params = new URLSearchParams(initData);
  const receivedHash = params.get('hash');
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
    const error = new Error('تعذر التحقق من جلسة Telegram.'); error.status = 401; throw error;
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
    const error = new Error('تعذر التحقق من جلسة Telegram.'); error.status = 401; throw error;
  }
  const authDate = Number(params.get('auth_date'));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate > now + 60 || now - authDate > MAX_AUTH_AGE_SECONDS) {
    const error = new Error('انتهت صلاحية جلسة Telegram. أعد فتح التطبيق.'); error.status = 401; throw error;
  }
  let user;
  try { user = JSON.parse(params.get('user') || '{}'); } catch (_) { user = null; }
  if (!user || !/^\d+$/.test(String(user.id || ''))) {
    const error = new Error('بيانات مستخدم Telegram غير صالحة.'); error.status = 401; throw error;
  }
  return {
    id: String(user.id),
    firstName: String(user.first_name || '').slice(0, 64),
    lastName: String(user.last_name || '').slice(0, 64),
    username: String(user.username || '').slice(0, 64),
    photoUrl: String(user.photo_url || '').slice(0, 500),
    startParam: cleanText(params.get('start_param'), 100),
  };
}

function requireTelegram(req, res, next) {
  try {
    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^tma\s+(.+)$/i);
    req.telegramUser = verifyInitData(match ? match[1] : '');
    next();
  } catch (error) { res.status(error.status || 401).json({ error: error.message || 'تعذر التحقق من المستخدم.' }); }
}

function requireAdmin(req, res, next) {
  if (!req.telegramUser || req.telegramUser.id !== ADMIN_TELEGRAM_ID) return res.status(403).json({ error: 'هذه الصفحة مخصصة للإدارة.' });
  next();
}

function upsertUser(identity) {
  let user = store.users[identity.id];
  if (!user) {
    const referral = identity.startParam.match(/^ref_(\d{1,24})$/);
    const referrerId = referral && referral[1] !== identity.id && store.users[referral[1]] ? referral[1] : '';
    user = {
      telegramId: identity.id,
      displayName: [identity.firstName, identity.lastName].filter(Boolean).join(' ') || 'مستخدم Telegram',
      username: identity.username,
      photoUrl: identity.photoUrl,
      bio: '',
      points: 0,
      referrerId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    store.users[identity.id] = user;
    persist();
  } else {
    user.username = identity.username;
    user.photoUrl = identity.photoUrl;
    user.updatedAt = nowIso();
    persist();
  }
  return user;
}

function providerEncryptionKey() {
  let secret = process.env.PROVIDER_SETTINGS_SECRET;
  if (!secret && process.env.PROVIDER_SETTINGS_SECRET_FILE) {
    try { secret = fs.readFileSync(process.env.PROVIDER_SETTINGS_SECRET_FILE, 'utf8').trim(); }
    catch (_) { return null; }
  }
  if (!secret || secret.length < 16) return null;
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptSecret(value) {
  const key = providerEncryptionKey();
  if (!key) throw new Error('يلزم إعداد PROVIDER_SETTINGS_SECRET في بيئة الخادم لحفظ الجلسات بأمان.');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`;
}

function decryptSecret(value) {
  const key = providerEncryptionKey();
  if (!key) throw new Error('إعداد التشفير غير متاح على الخادم.');
  const [version, iv, tag, ciphertext] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !ciphertext) throw new Error('تعذر قراءة البيانات المشفرة.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64url')), decipher.final()]).toString('utf8');
}

function addPoints(userId, amount, note, adminId = 'system') {
  const user = store.users[userId];
  if (!user) throw new Error('المستخدم غير موجود.');
  user.points = Number(user.points || 0) + amount;
  user.updatedAt = nowIso();
  const entry = { id: makeId('pts'), userId, amount, note: cleanText(note, 120), createdAt: nowIso(), adminId };
  store.pointsLedger.push(entry);
  return entry;
}

// ============================================================================
// قسم إدارة حسابات تيليجرام (MTProto Client & Session Verification)
// ============================================================================

function ensureTelegramClientConfigured() {
  if (!TG_API_ID || !TG_API_HASH) {
    const err = new Error('إعدادات TELEGRAM_API_ID و TELEGRAM_API_HASH غير مضافة في الخادم.');
    err.status = 503;
    throw err;
  }
}

function normalizePhoneNumber(countryCode, rawPhone) {
  const digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (digits.length < 5 || digits.length > 16) {
    throw new Error('رقم الهاتف غير صالح. تأكد من إدخال الرقم بشكل صحيح.');
  }
  const cleanDial = String(countryCode || '').replace(/[^\d]/g, '');
  if (!cleanDial && digits.length < 8) {
    throw new Error('أدخل رمز الدولة مع الرقم.');
  }
  const fullNumber = cleanDial ? `+${cleanDial}${digits.replace(/^0+/, '')}` : `+${digits}`;
  if (!/^\+\d{7,16}$/.test(fullNumber)) {
    throw new Error('صيغة رقم الهاتف الدولي غير صحيحة.');
  }
  return fullNumber;
}

function getRewardForCountry(countryCode) {
  const cfg = store.settings.tgAccountSale || { rewardPoints: 300, customCountryRates: {} };
  const custom = cfg.customCountryRates && cfg.customCountryRates[countryCode];
  return Number(custom > 0 ? custom : cfg.rewardPoints || 300);
}

/**
 * إنشاء عميل تيليجرام من StringSession مشفرة بنفس الجهاز والبروكسي المحفوظين
 */
async function createClientFromEncryptedSession(sessionCiphertext, preferredDeviceIndex = null, preferredProxyIndex = null) {
  ensureTelegramClientConfigured();
  const rawSession = decryptSecret(sessionCiphertext);
  const { options } = buildClientOptions(preferredDeviceIndex, preferredProxyIndex);
  const client = new TelegramClient(new StringSession(rawSession), TG_API_ID, TG_API_HASH, options);
  await client.connect();
  return client;
}

/**
 * فحص الجلسات النشطة في الحساب للتأكد أن جلسة التطبيق هي الوحيدة
 */
async function inspectAccountSessions(client) {
  const result = await client.invoke(new Api.account.GetAuthorizations());
  const authorizations = result.authorizations || [];
  const otherSessions = authorizations.filter((auth) => !auth.current);
  return {
    totalSessions: authorizations.length,
    otherSessionsCount: otherSessions.length,
    otherSessions: otherSessions.map((s) => ({
      hash: String(s.hash),
      deviceModel: s.deviceModel,
      platform: s.platform,
      systemVersion: s.systemVersion,
      appName: s.appName,
      country: s.country,
      ip: s.ip,
      dateActive: s.dateActive,
    })),
    isClean: otherSessions.length === 0,
  };
}

/**
 * توليد رابط تحكم سري غير قابل للتخمين (256-bit cryptographically secure token)
 */
function generateUnpredictableToken() {
  return crypto.randomBytes(32).toString('base64url');
}

// ============================================================================
// مسارات API الخاصة بالمستخدم لتسليم حسابات تيليجرام
// ============================================================================

app.get('/api/tg-sell/config', requireTelegram, (req, res) => {
  const cfg = store.settings.tgAccountSale || { enabled: true, rewardPoints: 300, customCountryRates: {} };
  const myAccounts = store.telegramAccounts
    .filter((acc) => acc.sellerUserId === req.telegramUser.id)
    .map((acc) => ({
      id: acc.id,
      phone: acc.phone,
      countryCode: acc.countryCode,
      status: acc.status,
      rewardPoints: acc.rewardPoints,
      otherSessionsCount: acc.otherSessionsCount || 0,
      createdAt: acc.createdAt,
      completedAt: acc.completedAt || '',
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  res.json({
    enabled: Boolean(cfg.enabled && TG_API_ID && TG_API_HASH),
    defaultRewardPoints: Number(cfg.rewardPoints || 300),
    countries: SUPPORTED_COUNTRIES.map((c) => ({
      ...c,
      rewardPoints: getRewardForCountry(c.code),
    })),
    mySubmissions: myAccounts,
  });
});

/**
 * الخطوة 1: المستخدم يدخل الدولة ورقم الهاتف -> الخادم يرسل كود التحقق عبر Telegram
 * يستخدم جهازًا جديدًا وبروكسيًا من القائمة المضمّنة في كل محاولة
 */
app.post('/api/tg-sell/send-code', requireTelegram, async (req, res) => {
  try {
    ensureTelegramClientConfigured();
    const cfg = store.settings.tgAccountSale || {};
    if (!cfg.enabled) return res.status(403).json({ error: 'ميزة تسليم الحسابات متوقفة مؤقتًا من الإدارة.' });

    const countryCode = cleanText(req.body?.countryCode, 10).toUpperCase();
    const dialCode = cleanText(req.body?.dialCode, 10);
    const rawPhone = cleanText(req.body?.phone, 25);
    const phone = normalizePhoneNumber(dialCode, rawPhone);

    // التأكد أن الرقم غير مسلّم مسبقًا ومكتمل
    const alreadySold = store.telegramAccounts.find(
      (item) => item.phone === phone && item.status === 'completed'
    );
    if (alreadySold) {
      return res.status(409).json({ error: 'هذا الرقم تم تسليمه مسبقًا في النظام.' });
    }

    // إغلاق أي محاولة سابقة لنفس المستخدم
    const prevKey = `${req.telegramUser.id}_${phone}`;
    if (pendingTgLogins.has(prevKey)) {
      const old = pendingTgLogins.get(prevKey);
      try { await old.client.disconnect(); } catch (_) {}
      pendingTgLogins.delete(prevKey);
    }

    const { options, deviceIndex, deviceModel, proxyIndex, proxyLabel } = buildClientOptions();
    const client = new TelegramClient(new StringSession(''), TG_API_ID, TG_API_HASH, options);

    await client.connect();
    const sendCodeResult = await client.sendCode(
      { apiId: TG_API_ID, apiHash: TG_API_HASH },
      phone
    );

    const attemptId = makeId('tg_auth');
    pendingTgLogins.set(attemptId, {
      attemptId,
      userId: req.telegramUser.id,
      phone,
      countryCode,
      deviceIndex,
      deviceModel,
      proxyIndex,
      proxyLabel,
      phoneCodeHash: sendCodeResult.phoneCodeHash,
      client,
      expiresAt: Date.now() + 10 * 60 * 1000, // صالح لمدة 10 دقائق
    });

    res.json({
      ok: true,
      attemptId,
      phone,
      deviceModel,
      proxy: proxyLabel,
      rewardPoints: getRewardForCountry(countryCode),
      message: `تم إرسال كود التحقق (${deviceModel}) إلى تطبيق تيليجرام الخاص بالرقم.`,
    });
  } catch (error) {
    console.error('TG send-code error:', error);
    const errMsg = String(error?.errorMessage || error?.message || '');
    if (errMsg.includes('FLOOD_WAIT_')) {
      const secs = errMsg.match(/FLOOD_WAIT_(\d+)/)?.[1];
      return res.status(429).json({
        error: secs
          ? `تيليجرام يطلب الانتظار ${secs} ثانية بسبب تكرار المحاولات.`
          : 'تيليجرام حدّ مؤقتًا من إرسال الأكواد بسبب تكرار المحاولات.',
      });
    }
    res.status(error.status || 400).json({
      error: error.message || 'تعذر إرسال كود التحقق. تأكد من صحة الرقم وأن الحساب مسجل في تيليجرام.',
    });
  }
});

/**
 * الخطوة 2: المستخدم يدخل كود التحقق (وإذا طلب الحساب التحقق بخطوتين 2FA يتم إعلام الواجهة لإظهار حقل كلمة المرور)
 */
app.post('/api/tg-sell/verify-code', requireTelegram, async (req, res) => {
  const attemptId = cleanText(req.body?.attemptId, 60);
  const code = cleanText(req.body?.code, 15).replace(/\s+/g, '');
  const password2FA = String(req.body?.password || '').trim();

  const attempt = pendingTgLogins.get(attemptId);
  if (!attempt || attempt.userId !== req.telegramUser.id) {
    return res.status(404).json({ error: 'انتهت جلسة التحقق أو غير صالحة. أعد طلب الكود من البداية.' });
  }
  if (Date.now() > attempt.expiresAt) {
    try { await attempt.client.disconnect(); } catch (_) {}
    pendingTgLogins.delete(attemptId);
    return res.status(410).json({ error: 'انتهت صلاحية الكود. أعد المحاولة.' });
  }

  const { client, phone, phoneCodeHash, countryCode } = attempt;

  try {
    if (!attempt.codeVerified) {
      if (!code) return res.status(400).json({ error: 'أدخل كود التحقق المرسل إليك.' });
      try {
        await client.invoke(
          new Api.auth.SignIn({
            phoneNumber: phone,
            phoneCodeHash,
            phoneCode: code,
          })
        );
        attempt.codeVerified = true;
      } catch (signInErr) {
        if (signInErr.errorMessage === 'SESSION_PASSWORD_NEEDED') {
          attempt.codeVerified = true;
          attempt.needs2FA = true;
          return res.json({
            ok: true,
            requires2FA: true,
            attemptId,
            message: 'الحساب محمي بالتحقق بخطوتين (2FA). أدخل كلمة مرور الحساب للمتابعة.',
          });
        }
        throw signInErr;
      }
    }

    // إذا كان الحساب يتطلب كلمة مرور التحقق بخطوتين
    if (attempt.needs2FA) {
      if (!password2FA) {
        return res.json({
          ok: true,
          requires2FA: true,
          attemptId,
          message: 'يرجى إدخال كلمة مرور التحقق بخطوتين.',
        });
      }
      const passwordSrp = await client.invoke(new Api.account.GetPassword());
      const passwordCheck = await computeCheck(passwordSrp, password2FA);
      await client.invoke(new Api.auth.CheckPassword({ password: passwordCheck }));
      attempt.needs2FA = false;
    }

    // اكتمل تسجيل الدخول بنجاح! نستخرج معلومات الحساب والجلسة
    const me = await client.getMe();
    const sessionString = client.session.save();
    const sessionsReport = await inspectAccountSessions(client);

    // حفظ الحساب في المخزن بحالة "pending_logout" (بانتظار خروج البائع وحذف الجلسات الأخرى)
    const user = upsertUser(req.telegramUser);
    const rewardPoints = getRewardForCountry(countryCode);
    const accountRecord = {
      id: makeId('tgacc'),
      sellerUserId: user.telegramId,
      sellerName: user.displayName,
      sellerUsername: user.username,
      phone,
      countryCode,
      tgUserId: String(me.id),
      tgUsername: me.username || '',
      tgFirstName: me.firstName || '',
      has2FA: Boolean(password2FA),
      twoFactorPasswordCiphertext: password2FA ? encryptSecret(password2FA) : '',
      sessionCiphertext: encryptSecret(sessionString),
      deviceIndex: attempt.deviceIndex,
      deviceModel: attempt.deviceModel || '',
      proxyIndex: typeof attempt.proxyIndex === 'number' ? attempt.proxyIndex : -1,
      proxyLabel: attempt.proxyLabel || 'direct',
      adminControlToken: generateUnpredictableToken(), // رابط تحكم سري خاص بالمدير
      status: 'pending_logout',
      otherSessionsCount: sessionsReport.otherSessionsCount,
      otherSessions: sessionsReport.otherSessions,
      rewardPoints,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      completedAt: '',
    };

    store.telegramAccounts.push(accountRecord);
    await persist();

    try { await client.disconnect(); } catch (_) {}
    pendingTgLogins.delete(attemptId);

    res.json({
      ok: true,
      requires2FA: false,
      accountId: accountRecord.id,
      phone: accountRecord.phone,
      isClean: sessionsReport.isClean,
      otherSessionsCount: sessionsReport.otherSessionsCount,
      otherSessions: sessionsReport.otherSessions,
      rewardPoints,
      instructions: sessionsReport.isClean
        ? 'لا توجد جلسات أخرى نشطة. اضغط "تأكيد التسليم واستلام الرصيد" الآن (تذكر تسجيل الخروج من هاتفك).'
        : `يوجد عدد (${sessionsReport.otherSessionsCount}) جلسة نشطة أخرى. اذهب إلى الإعدادات > الأجهزة في تيليجرام، أنهِ جميع الجلسات الأخرى ثم سجّل خروجك واضغط "تم".`,
    });
  } catch (error) {
    console.error('TG verify-code error:', error);
    let msg = 'فشل التحقق من الكود أو كلمة المرور.';
    if (error.errorMessage === 'PHONE_CODE_INVALID') msg = 'كود التحقق غير صحيح.';
    else if (error.errorMessage === 'PHONE_CODE_EXPIRED') msg = 'انتهت صلاحية الكود.';
    else if (error.errorMessage === 'PASSWORD_HASH_INVALID') msg = 'كلمة مرور التحقق بخطوتين غير صحيحة.';
    res.status(400).json({ error: msg });
  }
});

/**
 * الخطوة 3: المستخدم يضغط "تم" بعد حذف الجلسات الأخرى وتسجيل الخروج
 * الخادم يفحص الجلسات مجدداً: إذا لم يتبقَ سوى جلسة التطبيق -> يسلم الرصيد فوراً وينقل الرقم للإدارة
 */
app.post('/api/tg-sell/:id/confirm-handover', requireTelegram, async (req, res) => {
  const account = store.telegramAccounts.find(
    (item) => item.id === req.params.id && item.sellerUserId === req.telegramUser.id
  );
  if (!account) return res.status(404).json({ error: 'طلب تسليم الحساب غير موجود.' });
  if (account.status === 'completed') {
    return res.json({
      ok: true,
      completed: true,
      rewardPoints: account.rewardPoints,
      balance: Number(store.users[req.telegramUser.id]?.points || 0),
      message: 'تم تأكيد التسليم وصرف الرصيد مسبقًا.',
    });
  }

  let client;
  try {
    client = await createClientFromEncryptedSession(
      account.sessionCiphertext,
      account.deviceIndex,
      account.proxyIndex
    );
    const sessionsReport = await inspectAccountSessions(client);

    account.otherSessionsCount = sessionsReport.otherSessionsCount;
    account.otherSessions = sessionsReport.otherSessions;
    account.updatedAt = nowIso();

    if (!sessionsReport.isClean) {
      await persist();
      return res.status(409).json({
        ok: false,
        completed: false,
        otherSessionsCount: sessionsReport.otherSessionsCount,
        otherSessions: sessionsReport.otherSessions,
        error: `ما زال هناك (${sessionsReport.otherSessionsCount}) جلسة نشطة مرتبطة بالحساب! يرجى إنهاء جميع الجلسات الأخرى من إعدادات تيليجرام وتسجيل الخروج أولاً ثم الضغط على "تم".`,
      });
    }

    // الحساب نظيف تماماً ولا توجد أي جلسة غير جلسة تطبيقنا -> تسليم الرصيد!
    account.status = 'completed';
    account.completedAt = nowIso();
    const entry = addPoints(
      req.telegramUser.id,
      Number(account.rewardPoints),
      `مكافأة تسليم حساب تيليجرام (${account.phone})`,
      'tg-account-handover'
    );
    await persist();

    res.json({
      ok: true,
      completed: true,
      rewardPoints: account.rewardPoints,
      balance: Number(store.users[req.telegramUser.id]?.points || 0),
      ledgerEntry: entry,
      message: `تم التحقق بنجاح! تمت إضافة ${account.rewardPoints} نقطة إلى رصيدك ونقل الحساب للإدارة.`,
    });
  } catch (error) {
    console.error('TG confirm-handover error:', error);
    res.status(502).json({
      error: 'تعذر الاتصال بجلسة الحساب للتحقق. تأكد أنك لم تقم بإنهاء جلسة التطبيق بالخطأ.',
    });
  } finally {
    if (client) {
      try { await client.disconnect(); } catch (_) {}
    }
  }
});

// ============================================================================
// لوحة تحكم المدير (إدارة الحسابات المسلمة، قراءة الكود، تحميل الجلسة، الرابط السري)
// ============================================================================

app.get('/api/admin/tg-accounts', requireTelegram, requireAdmin, (req, res) => {
  const host = req.get('host');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const baseUrl = `${proto}://${host}`;

  const accounts = sortedNewest(store.telegramAccounts, 300).map((acc) => ({
    id: acc.id,
    phone: acc.phone,
    countryCode: acc.countryCode,
    tgUserId: acc.tgUserId,
    tgUsername: acc.tgUsername,
    tgFirstName: acc.tgFirstName,
    has2FA: acc.has2FA,
    twoFactorPassword: acc.twoFactorPasswordCiphertext ? decryptSecret(acc.twoFactorPasswordCiphertext) : '',
    status: acc.status,
    otherSessionsCount: acc.otherSessionsCount || 0,
    rewardPoints: acc.rewardPoints,
    sellerUserId: acc.sellerUserId,
    sellerName: acc.sellerName,
    deviceModel: acc.deviceModel || '',
    proxyLabel: acc.proxyLabel || '',
    createdAt: acc.createdAt,
    completedAt: acc.completedAt,
    // رابط التحكم السري الخاص بالمدير فقط (غير قابل للتخمين)
    secretControlUrl: `${baseUrl}/tg-web-session/${acc.adminControlToken}`,
  }));

  res.json({
    settings: store.settings.tgAccountSale || { enabled: true, rewardPoints: 300, customCountryRates: {} },
    accounts,
  });
});

/**
 * تحديث إعدادات التسليم والأسعار من لوحة تحكم المدير
 */
app.post('/api/admin/tg-accounts/settings', requireTelegram, requireAdmin, async (req, res) => {
  const enabled = Boolean(req.body?.enabled);
  const rewardPoints = Number(req.body?.rewardPoints);
  if (!Number.isInteger(rewardPoints) || rewardPoints < 1 || rewardPoints > 1000000) {
    return res.status(400).json({ error: 'قيمة المكافأة بالنقاط غير صالحة.' });
  }
  store.settings.tgAccountSale = {
    enabled,
    rewardPoints,
    customCountryRates: req.body?.customCountryRates && typeof req.body.customCountryRates === 'object'
      ? req.body.customCountryRates
      : (store.settings.tgAccountSale?.customCountryRates || {}),
  };
  await persist();
  res.json({ ok: true, settings: store.settings.tgAccountSale });
});

/**
 * جلب كود الدخول الذي وصل للحساب (عندما يقوم المدير بطلب تسجيل الدخول بالرقم من تطبيق تيليجرام آخر)
 */
app.post('/api/admin/tg-accounts/:id/fetch-login-code', requireTelegram, requireAdmin, async (req, res) => {
  const account = store.telegramAccounts.find((item) => item.id === req.params.id);
  if (!account) return res.status(404).json({ error: 'الحساب غير موجود.' });

  let client;
  try {
    client = await createClientFromEncryptedSession(
      account.sessionCiphertext,
      account.deviceIndex,
      account.proxyIndex
    );
    // جلب آخر الرسائل من حساب Telegram الرسمي (777000)
    const messages = await client.getMessages(777000, { limit: 5 });
    const formatted = messages.map((m) => {
      const text = String(m.message || '');
      const codeMatch = text.match(/\b(\d{5,6})\b/);
      return {
        id: m.id,
        date: m.date ? new Date(m.date * 1000).toISOString() : '',
        extractedCode: codeMatch ? codeMatch[1] : null,
        text,
      };
    });

    const latestCode = formatted.find((m) => m.extractedCode)?.extractedCode || null;

    res.json({
      ok: true,
      phone: account.phone,
      twoFactorPassword: account.twoFactorPasswordCiphertext ? decryptSecret(account.twoFactorPasswordCiphertext) : '',
      latestCode,
      messages: formatted,
    });
  } catch (error) {
    console.error('Admin fetch login code error:', error);
    res.status(502).json({ error: 'تعذر جلب الرسائل من الحساب. قد تكون الجلسة منتهية.' });
  } finally {
    if (client) {
      try { await client.disconnect(); } catch (_) {}
    }
  }
});

/**
 * تحميل ملف الجلسة الجاهز (.session / JSON) للمدير
 */
app.get('/api/admin/tg-accounts/:id/download-session', requireTelegram, requireAdmin, (req, res) => {
  const account = store.telegramAccounts.find((item) => item.id === req.params.id);
  if (!account) return res.status(404).json({ error: 'الحساب غير موجود.' });

  const sessionString = decryptSecret(account.sessionCiphertext);
  const twoFactorPassword = account.twoFactorPasswordCiphertext ? decryptSecret(account.twoFactorPasswordCiphertext) : '';

  const payload = {
    phone: account.phone,
    tgUserId: account.tgUserId,
    tgUsername: account.tgUsername,
    twoFactorPassword,
    apiId: TG_API_ID,
    apiHash: TG_API_HASH,
    stringSession: sessionString,
    exportedAt: nowIso(),
  };

  const safeFilename = account.phone.replace(/[^\d]/g, '');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="tg_${safeFilename}.session.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

/**
 * إعادة توليد رابط التحكم السري في حال أراد المدير إلغاء الرابط القديم
 */
app.post('/api/admin/tg-accounts/:id/rotate-token', requireTelegram, requireAdmin, async (req, res) => {
  const account = store.telegramAccounts.find((item) => item.id === req.params.id);
  if (!account) return res.status(404).json({ error: 'الحساب غير موجود.' });

  account.adminControlToken = generateUnpredictableToken();
  account.updatedAt = nowIso();
  await persist();

  const host = req.get('host');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  res.json({
    ok: true,
    secretControlUrl: `${proto}://${host}/tg-web-session/${account.adminControlToken}`,
  });
});

// ============================================================================
// واجهة الويب السرية للتحكم بالحساب (تشبه تيليجرام ويب - محمية بالرمز السري فقط)
// ============================================================================

function findAccountBySecretToken(token) {
  if (!token || token.length < 32) return null;
  const targetBuf = Buffer.from(String(token));
  for (const acc of store.telegramAccounts) {
    if (!acc.adminControlToken) continue;
    const accBuf = Buffer.from(String(acc.adminControlToken));
    if (accBuf.length === targetBuf.length && crypto.timingSafeEqual(accBuf, targetBuf)) {
      return acc;
    }
  }
  return null;
}

// API لجلب المحادثات والرسائل عبر الرابط السري
app.get('/api/tg-web-session/:token/dialogs', async (req, res) => {
  const account = findAccountBySecretToken(req.params.token);
  if (!account) return res.status(404).json({ error: 'Not Found' });

  let client;
  try {
    client = await createClientFromEncryptedSession(
      account.sessionCiphertext,
      account.deviceIndex,
      account.proxyIndex
    );
    const dialogs = await client.getDialogs({ limit: 30 });
    const list = dialogs.map((d) => ({
      id: String(d.id),
      title: d.title || 'محادثة',
      unreadCount: d.unreadCount || 0,
      isUser: d.isUser,
      isGroup: d.isGroup,
      isChannel: d.isChannel,
      lastMessage: d.message?.message || '',
      date: d.date ? new Date(d.date * 1000).toISOString() : '',
    }));
    res.json({
      ok: true,
      account: {
        phone: account.phone,
        tgFirstName: account.tgFirstName,
        tgUsername: account.tgUsername,
        twoFactorPassword: account.twoFactorPasswordCiphertext ? decryptSecret(account.twoFactorPasswordCiphertext) : '',
      },
      dialogs: list,
    });
  } catch (error) {
    res.status(502).json({ error: 'تعذر تحميل المحادثات من الجلسة.' });
  } finally {
    if (client) { try { await client.disconnect(); } catch (_) {} }
  }
});

// API لقراءة رسائل محادثة محددة عبر الرابط السري
app.get('/api/tg-web-session/:token/messages/:peerId', async (req, res) => {
  const account = findAccountBySecretToken(req.params.token);
  if (!account) return res.status(404).json({ error: 'Not Found' });

  let client;
  try {
    client = await createClientFromEncryptedSession(
      account.sessionCiphertext,
      account.deviceIndex,
      account.proxyIndex
    );
    const peerId = req.params.peerId === '777000' ? 777000 : req.params.peerId;
    const msgs = await client.getMessages(peerId, { limit: 35 });
    const list = msgs.reverse().map((m) => ({
      id: m.id,
      out: Boolean(m.out),
      text: m.message || (m.media ? '[وسائط / مرفق]' : ''),
      date: m.date ? new Date(m.date * 1000).toISOString() : '',
    }));
    res.json({ ok: true, messages: list });
  } catch (error) {
    res.status(502).json({ error: 'تعذر جلب الرسائل.' });
  } finally {
    if (client) { try { await client.disconnect(); } catch (_) {} }
  }
});

// API لإرسال رسالة من الحساب عبر الرابط السري
app.post('/api/tg-web-session/:token/messages/:peerId', async (req, res) => {
  const account = findAccountBySecretToken(req.params.token);
  if (!account) return res.status(404).json({ error: 'Not Found' });

  const text = cleanText(req.body?.text, 4000);
  if (!text) return res.status(400).json({ error: 'اكتب نص الرسالة.' });

  let client;
  try {
    client = await createClientFromEncryptedSession(
      account.sessionCiphertext,
      account.deviceIndex,
      account.proxyIndex
    );
    await client.sendMessage(req.params.peerId, { message: text });
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: 'فشل إرسال الرسالة.' });
  } finally {
    if (client) { try { await client.disconnect(); } catch (_) {} }
  }
});

// صفحة واجهة الويب الكاملة التي تحاكي تطبيق تيليجرام عند فتح الرابط السري
app.get('/tg-web-session/:token', (req, res) => {
  const account = findAccountBySecretToken(req.params.token);
  if (!account) {
    return res.status(404).send('<h1>404 - Not Found</h1>');
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.send(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Telegram Web Session - ${account.phone}</title>
  <style>
    :root { --bg: #0e1621; --sidebar: #17212b; --chat: #0e1621; --hover: #202b36; --active: #2b5278; --msg-out: #2b5278; --msg-in: #182533; --text: #f5f5f5; --muted: #7f91a4; --accent: #5288c1; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
    body { background: var(--bg); color: var(--text); height: 100vh; display: flex; overflow: hidden; }
    .sidebar { width: 340px; background: var(--sidebar); border-left: 1px solid #0b121b; display: flex; flex-direction: column; }
    .header { padding: 14px 16px; background: #17212b; border-bottom: 1px solid #0b121b; display: flex; justify-content: space-between; align-items: center; }
    .badge { background: #2b5278; padding: 4px 10px; border-radius: 12px; font-size: 12px; direction: ltr; }
    .dialogs { flex: 1; overflow-y: auto; }
    .dialog-item { padding: 12px 16px; cursor: pointer; border-bottom: 1px solid #101921; transition: 0.15s; }
    .dialog-item:hover { background: var(--hover); }
    .dialog-item.active { background: var(--active); }
    .dialog-title { font-weight: 600; font-size: 14px; margin-bottom: 4px; display: flex; justify-content: space-between; }
    .dialog-sub { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .main { flex: 1; display: flex; flex-direction: column; background: var(--chat); }
    .messages { flex: 1; padding: 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
    .msg { max-width: 70%; padding: 10px 14px; border-radius: 12px; font-size: 14px; line-height: 1.5; word-wrap: break-word; white-space: pre-wrap; }
    .msg.in { background: var(--msg-in); align-self: flex-start; border-bottom-right-radius: 4px; }
    .msg.out { background: var(--msg-out); align-self: flex-end; border-bottom-left-radius: 4px; }
    .msg-time { font-size: 10px; color: var(--muted); margin-top: 4px; text-align: left; }
    .composer { padding: 12px 16px; background: var(--sidebar); display: flex; gap: 10px; }
    .composer input { flex: 1; background: #242f3d; border: none; color: #fff; padding: 12px 16px; border-radius: 8px; outline: none; }
    .composer button { background: var(--accent); color: #fff; border: none; padding: 0 20px; border-radius: 8px; cursor: pointer; font-weight: 600; }
    .quick-code { background: #1e2c3a; padding: 10px 16px; font-size: 13px; color: #64b5f6; display: flex; justify-content: space-between; align-items: center; }
    .btn-sm { background: #2b5278; color: #fff; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; }
    @media (max-width: 768px) { .sidebar { width: 100%; } .main.hidden-mobile { display: none; } .sidebar.hidden-mobile { display: none; } }
  </style>
</head>
<body>
  <div class="sidebar" id="sidebar">
    <div class="header">
      <div>
        <div style="font-weight:700;">Telegram Cloud</div>
        <div style="font-size:12px;color:var(--muted);" id="accInfo">جاري التحميل...</div>
      </div>
      <span class="badge">${account.phone}</span>
    </div>
    <div class="quick-code">
      <span>رسائل كود الدخول (777000)</span>
      <button class="btn-sm" onclick="openChat('777000', 'Telegram Service')">فتح الأكواد</button>
    </div>
    <div class="dialogs" id="dialogsList"></div>
  </div>
  <div class="main" id="mainPanel">
    <div class="header">
      <div style="display:flex;align-items:center;gap:10px;">
        <button class="btn-sm" onclick="backToList()">☰</button>
        <strong id="chatTitle">اختر محادثة</strong>
      </div>
      <button class="btn-sm" onclick="refreshCurrentChat()">تحديث ↻</button>
    </div>
    <div class="messages" id="messagesBox"></div>
    <form class="composer" onsubmit="sendMsg(event)">
      <input type="text" id="msgInput" placeholder="اكتب رسالة هنا..." autocomplete="off" />
      <button type="submit">إرسال</button>
    </form>
  </div>

  <script>
    const TOKEN = ${JSON.stringify(req.params.token)};
    let activePeer = '777000';

    async function loadDialogs() {
      const res = await fetch('/api/tg-web-session/' + TOKEN + '/dialogs');
      const data = await res.json();
      if (!data.ok) return;
      document.getElementById('accInfo').textContent = (data.account.tgFirstName || '') + (data.account.twoFactorPassword ? ' | 2FA: ' + data.account.twoFactorPassword : '');
      const list = document.getElementById('dialogsList');
      list.innerHTML = '';
      data.dialogs.forEach(d => {
        const div = document.createElement('div');
        div.className = 'dialog-item' + (d.id === activePeer ? ' active' : '');
        div.innerHTML = '<div class="dialog-title"><span>' + escapeHtml(d.title) + '</span></div><div class="dialog-sub">' + escapeHtml(d.lastMessage) + '</div>';
        div.onclick = () => openChat(d.id, d.title);
        list.appendChild(div);
      });
    }

    async function openChat(peerId, title) {
      activePeer = peerId;
      document.getElementById('chatTitle').textContent = title;
      document.getElementById('sidebar').classList.add('hidden-mobile');
      document.getElementById('mainPanel').classList.remove('hidden-mobile');
      await refreshCurrentChat();
    }

    function backToList() {
      document.getElementById('sidebar').classList.remove('hidden-mobile');
      document.getElementById('mainPanel').classList.add('hidden-mobile');
    }

    async function refreshCurrentChat() {
      if (!activePeer) return;
      const box = document.getElementById('messagesBox');
      box.innerHTML = '<div style="text-align:center;color:var(--muted);">جاري جلب الرسائل...</div>';
      const res = await fetch('/api/tg-web-session/' + TOKEN + '/messages/' + activePeer);
      const data = await res.json();
      box.innerHTML = '';
      if (!data.ok) { box.innerHTML = '<div>تعذر التحميل</div>'; return; }
      data.messages.forEach(m => {
        const div = document.createElement('div');
        div.className = 'msg ' + (m.out ? 'out' : 'in');
        div.innerHTML = escapeHtml(m.text) + '<div class="msg-time">' + (m.date ? new Date(m.date).toLocaleTimeString() : '') + '</div>';
        box.appendChild(div);
      });
      box.scrollTop = box.scrollHeight;
    }

    async function sendMsg(e) {
      e.preventDefault();
      const input = document.getElementById('msgInput');
      const text = input.value.trim();
      if (!text || !activePeer) return;
      input.value = '';
      await fetch('/api/tg-web-session/' + TOKEN + '/messages/' + activePeer, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      await refreshCurrentChat();
    }

    function escapeHtml(str) {
      return String(str || '').replace(/[&<>"']/g, s => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[s]));
    }

    loadDialogs().then(() => openChat('777000', 'Telegram Service (الأكواد)'));
  </script>
</body>
</html>`);
});

// ============================================================================
// بقية المسارات الأصلية في التطبيق
// ============================================================================

function publicService(service) {
  const provider = store.settings.provider || {};
  return {
    id: service.id, name: service.name, category: service.category, description: service.description,
    pricePointsPerThousand: Number(service.pricePointsPerThousand || 0),
    minQuantity: Number(service.minQuantity || 1), maxQuantity: Number(service.maxQuantity || 1000),
    configured: Boolean(service.providerServiceId && provider.baseUrl && provider.apiKeyCiphertext),
    autoSubmitEnabled: Boolean(provider.autoSubmitEnabled),
  };
}
function orderForClient(order) {
  const service = store.services.find((item) => item.id === order.serviceId);
  const { providerOrderId, providerSubmissionState, providerError, providerCharge, providerStartCount, providerRemaining, providerCurrency, providerStatusCheckError, providerStatusCheckAttemptedAt, idempotencyKeyHash, idempotencyRequestHash, ...publicOrder } = order;
  return { ...publicOrder, providerTracking: Boolean(providerOrderId), serviceName: service ? service.name : order.serviceName || 'خدمة محذوفة' };
}
function orderForAdmin(order) {
  const publicOrder = orderForClient(order);
  return {
    ...publicOrder,
    providerSubmissionState: order.providerSubmissionState || '',
    providerError: order.providerError || '',
    ...(order.providerOrderId ? {
      providerOrderId: order.providerOrderId,
      providerStatus: order.providerStatus || '',
      providerStatusUpdatedAt: order.providerStatusUpdatedAt || '',
      providerCharge: order.providerCharge || '',
      providerStartCount: order.providerStartCount || '',
      providerRemaining: order.providerRemaining || '',
      providerCurrency: order.providerCurrency || '',
      providerStatusCheckError: order.providerStatusCheckError || '',
    } : {}),
  };
}
function publicTask(task) {
  return { id: task.id, title: task.title, description: task.description, type: task.type, actionUrl: task.actionUrl, rewardPoints: task.rewardPoints };
}
function publicPackage(item) { return { id: item.id, title: item.title, stars: item.stars, points: item.points }; }
function sortedNewest(list, limit = 100) { return list.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, limit); }
function userStats(userId) {
  const orders = store.orders.filter((item) => item.userId === userId);
  const referrals = Object.values(store.users).filter((item) => item.referrerId === userId).length;
  const submissions = store.taskSubmissions.filter((item) => item.userId === userId);
  const approvedTasks = submissions.filter((item) => item.status === 'approved').length;
  const totalEarned = store.pointsLedger.filter((item) => item.userId === userId && item.amount > 0).reduce((sum, item) => sum + item.amount, 0);
  return {
    totalOrders: orders.length,
    pendingOrders: orders.filter((item) => item.status === 'pending' || item.status === 'processing').length,
    completedOrders: orders.filter((item) => item.status === 'completed').length,
    approvedTasks,
    pendingTasks: submissions.filter((item) => item.status === 'pending').length,
    referrals,
    totalEarned,
  };
}

function normalizeTikTokCookies(value) {
  const raw = String(value || '').trim();
  if (!raw || raw.length > 24000) throw new Error('ألصق ملف Cookies كاملًا بحجم لا يتجاوز 24 كيلوبايت.');
  let entries;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) entries = parsed;
    else if (parsed && typeof parsed === 'object') entries = Array.isArray(parsed.cookies) ? parsed.cookies : Object.entries(parsed).map(([name, cookieValue]) => ({ name, value: cookieValue }));
    else entries = null;
  } catch (_) { entries = null; }
  const cookies = [];
  if (entries) {
    for (const item of entries) {
      if (!item || typeof item !== 'object') continue;
      const domain = String(item.domain || '').toLowerCase();
      if (domain && !domain.includes('tiktok.com')) continue;
      const name = String(item.name || '').trim();
      const cookieValue = String(item.value ?? '').trim();
      if (/^[A-Za-z0-9_!#$%&'*+.^`|~-]{1,128}$/.test(name) && cookieValue && !/[\r\n;]/.test(cookieValue)) cookies.push([name, cookieValue]);
    }
  } else {
    const header = raw.replace(/^cookie\s*:\s*/i, '');
    for (const part of header.split(';')) {
      const splitAt = part.indexOf('=');
      if (splitAt < 1) continue;
      const name = part.slice(0, splitAt).trim();
      const cookieValue = part.slice(splitAt + 1).trim();
      if (/^[A-Za-z0-9_!#$%&'*+.^`|~-]{1,128}$/.test(name) && cookieValue && !/[\r\n;]/.test(cookieValue)) cookies.push([name, cookieValue]);
    }
  }
  const unique = new Map(cookies);
  const hasSession = unique.has('sessionid') || unique.has('sessionid_ss') || unique.has('sessionid_v2');
  if (!hasSession) throw new Error('لم أجد Cookie جلسة تيليجرام مثل sessionid أو sessionid_ss ضمن البيانات.');
  if (unique.size > 100) throw new Error('ملف Cookies يحتوي على عدد أكبر من المتغيرات المسموح.');
  return [...unique].map(([name, cookieValue]) => `${name}=${cookieValue}`).join('; ');
}
function tiktokSettingsForAdmin() {
  const settings = store.settings.tiktok || {};
  return {
    cookieConfigured: Boolean(settings.cookieCiphertext),
    connected: Boolean(settings.connected),
    username: settings.username || '',
    updatedAt: settings.updatedAt || '',
    lastTestAt: settings.lastTestAt || '',
    encryptionReady: Boolean(providerEncryptionKey()),
  };
}
async function testTikTokSession(cookieHeader) {
  const response = await fetch('https://www.tiktok.com/passport/web/account/info/?aid=1988&app_name=tiktok_web', {
    headers: {
      Accept: 'application/json, text/plain, */*',
      Cookie: cookieHeader,
      Referer: 'https://www.tiktok.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(12000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || (payload.status_code !== undefined && Number(payload.status_code) !== 0)) throw new Error('تعذر تأكيد جلسة تيليجرام من الخدمة.');
  const data = payload.data || payload;
  const account = data.user || data.user_info || data.account || data;
  const username = cleanText(account.unique_id || account.uniqueId || account.username || account.screen_name || '', 64).replace(/^@/, '');
  const userId = cleanText(account.user_id || account.userId || account.uid || '', 64);
  if (!username && !userId) throw new Error('وصل رد تيليجرام لكن لم أستطع تأكيد هوية الحساب.');
  return { username };
}
function providerSettingsForAdmin() {
  const provider = store.settings.provider || {};
  return {
    baseUrl: provider.baseUrl || '',
    keyConfigured: Boolean(provider.apiKeyCiphertext),
    encryptionReady: Boolean(providerEncryptionKey()),
    autoSubmitEnabled: Boolean(provider.autoSubmitEnabled),
    lastVerifiedAt: provider.lastVerifiedAt || '',
    verificationIssue: provider.verificationIssue || '',
    updatedAt: provider.updatedAt || '',
  };
}
function providerClientFromSettings() {
  const provider = store.settings.provider || {};
  if (!provider.apiKeyCiphertext) throw new ProviderApiError('مفتاح وهم غير محفوظ.', { kind: 'configuration' });
  return createProviderClient({ baseUrl: provider.baseUrl, apiKey: decryptSecret(provider.apiKeyCiphertext) });
}
function internalStatusForProvider(value) {
  const status = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (status === 'pending') return 'pending';
  if (status === 'in progress' || status === 'processing') return 'processing';
  if (status === 'completed') return 'completed';
  return '';
}
function providerStatusAttemptTime(order) {
  return providerStatusRefreshAttempts.get(String(order.id))
    || Date.parse(order.providerStatusCheckAttemptedAt || order.providerStatusUpdatedAt || '')
    || 0;
}
async function refreshProviderOrderStatus(order, { force = false } = {}) {
  if (!order?.providerOrderId) return false;
  if (!force && ['completed', 'rejected'].includes(order.status)) return false;
  const existing = providerStatusRefreshLocks.get(String(order.id));
  if (existing) return existing;
  const lastAttempt = providerStatusAttemptTime(order);
  if (!force && lastAttempt && Date.now() - lastAttempt < PROVIDER_STATUS_REFRESH_INTERVAL_MS) return false;

  const operation = (async () => {
    providerStatusRefreshAttempts.set(String(order.id), Date.now());
    order.providerStatusCheckAttemptedAt = nowIso();
    let providerStatus;
    try { providerStatus = await providerClientFromSettings().getOrderStatus(order.providerOrderId); }
    catch (_) {
      order.providerStatusCheckError = 'تعذر تحديث الحالة حاليًا.';
      order.updatedAt = nowIso();
      try { await persist(); } catch (_) { /* keep the last known state */ }
      return false;
    }

    order.providerStatus = providerStatus.status;
    order.providerStatusUpdatedAt = nowIso();
    order.providerCharge = providerStatus.charge;
    order.providerStartCount = providerStatus.startCount;
    order.providerRemaining = providerStatus.remains;
    order.providerCurrency = providerStatus.currency;
    order.providerStatusCheckError = '';
    const mappedStatus = internalStatusForProvider(providerStatus.status);
    if (mappedStatus && order.status !== 'completed' && !order.refundedAt) order.status = mappedStatus;
    order.updatedAt = nowIso();
    try { await persist(); }
    catch (_) {
      order.providerStatusCheckError = 'وصل تحديث الحالة لكن تعذر حفظه.';
      return false;
    }
    return true;
  })();
  providerStatusRefreshLocks.set(String(order.id), operation);
  try { return await operation; }
  finally { if (providerStatusRefreshLocks.get(String(order.id)) === operation) providerStatusRefreshLocks.delete(String(order.id)); }
}
async function refreshProviderStatuses(orders) {
  const due = orders.filter((order) => order.providerOrderId && !order.refundedAt && ['pending', 'processing'].includes(order.status))
    .filter((order) => !providerStatusAttemptTime(order) || Date.now() - providerStatusAttemptTime(order) >= PROVIDER_STATUS_REFRESH_INTERVAL_MS)
    .sort((a, b) => providerStatusAttemptTime(a) - providerStatusAttemptTime(b))
    .slice(0, PROVIDER_STATUS_REFRESH_BATCH_SIZE);
  await Promise.all(due.map((order) => refreshProviderOrderStatus(order)));
}
function providerServiceSnapshot(service) {
  return {
    id: String(service.id), name: String(service.name || ''), category: String(service.category || ''), type: String(service.type || ''),
    rate: Number(service.rate), min: Number(service.min), max: Number(service.max), currency: String(service.currency || ''),
  };
}
function providerSnapshotMatches(saved, current) {
  return Boolean(saved && current && String(saved.id) === String(current.id)
    && Number(saved.rate) === Number(current.rate) && Number(saved.min) === Number(current.min)
    && Number(saved.max) === Number(current.max) && String(saved.name || '') === String(current.name || '')
    && String(saved.category || '') === String(current.category || '') && String(saved.type || '') === String(current.type || '')
    && String(saved.currency || '') === String(current.currency || ''));
}
async function checkLiveProviderConfiguration(service) {
  const provider = store.settings.provider || {};
  if (!provider.autoSubmitEnabled || !provider.verifiedService) return { issues: ['لم يُعتمد فحص وهم بعد.'] };
  const client = providerClientFromSettings();
  const [services, balance] = await Promise.all([client.listServices(), client.getBalance()]);
  const currentRaw = services.find((item) => item.id === String(service.providerServiceId || '').trim());
  const current = currentRaw ? providerServiceSnapshot({ ...currentRaw, currency: currentRaw.currency || balance.currency }) : null;
  const issues = validateServiceConfiguration({ service, providerService: current, balance });
  if (!providerSnapshotMatches(provider.verifiedService, current)) issues.push('تغيّرت بيانات الخدمة أو سعرها لدى وهم منذ آخر تحقق.');
  if (Number(provider.verifiedService.pointsPerThousand) !== Number(service.pricePointsPerThousand)
      || Number(provider.verifiedService.appMin) !== Number(service.minQuantity)
      || Number(provider.verifiedService.appMax) !== Number(service.maxQuantity)) {
    issues.push('تغيّر سعر النقاط أو نطاق الكمية في التطبيق منذ آخر تحقق.');
  }
  return { issues, client, providerService: current, balance };
}
async function telegramApi(method, payload) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('إعداد Telegram Bot Token غير مكتمل.');
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    const error = new Error(result.description || `فشل اتصال Telegram (${response.status}).`);
    error.telegramCode = Number(result.error_code || response.status);
    throw error;
  }
  return result.result;
}
function normalizeTelegramChatId(value) {
  const raw = cleanText(value, 64);
  if (/^-?\d{5,20}$/.test(raw)) return raw;
  const username = raw.startsWith('@') ? raw.slice(1) : raw;
  return /^[A-Za-z0-9_]{5,32}$/.test(username) ? `@${username}` : '';
}
function taskCompletionId(taskId, userId) { return `telegram_membership_${taskId}_${userId}`; }
function hasCompletedTask(state, taskId, userId) {
  return (state.taskCompletions || []).some((item) => item.taskId === taskId && item.userId === userId)
    || (state.taskSubmissions || []).some((item) => item.taskId === taskId && item.userId === userId && item.status === 'approved');
}
function applyTelegramMembershipCompletion(state, identity, taskId, expectedChatId) {
  if (!Array.isArray(state.taskCompletions)) state.taskCompletions = [];
  const userId = String(identity.id);
  const task = state.tasks.find((item) => item.id === taskId && item.type === 'telegram_membership' && item.enabled);
  if (!task || String(task.chatId || '') !== String(expectedChatId)) return { state, result: { unavailable: true } };
  const existing = state.taskCompletions.find((item) => item.taskId === task.id && item.userId === userId);
  const existingSubmission = state.taskSubmissions.find((item) => item.taskId === task.id && item.userId === userId && item.status === 'approved');
  if (existing || existingSubmission) {
    return { state, result: { awarded: false, alreadyCompleted: true, rewardPoints: Number(existing?.rewardPoints || existingSubmission?.rewardPoints || 0) } };
  }
  const rewardPoints = Number(task.rewardPoints);
  if (!Number.isInteger(rewardPoints) || rewardPoints < 1 || rewardPoints > 100000) return { state, result: { unavailable: true } };
  const completedAt = nowIso();
  let user = state.users[userId];
  if (!user) {
    user = {
      telegramId: userId,
      displayName: [identity.firstName, identity.lastName].filter(Boolean).join(' ') || 'مستخدم Telegram',
      username: identity.username || '', photoUrl: identity.photoUrl || '', bio: '', points: 0,
      referrerId: '', createdAt: completedAt, updatedAt: completedAt,
    };
    state.users[userId] = user;
  }
  user.points = Number(user.points || 0) + rewardPoints;
  user.updatedAt = completedAt;
  const id = taskCompletionId(task.id, userId);
  const entry = { id: makeId('pts'), userId, amount: rewardPoints, note: `مكافأة الانضمام: ${cleanText(task.title, 80)}`, createdAt: completedAt, adminId: 'telegram-membership' };
  const submission = {
    id, taskId: task.id, taskTitle: task.title, userId, displayName: user.displayName,
    username: user.username || '', proof: 'تحقق Telegram من العضوية', source: 'telegram_membership',
    status: 'approved', createdAt: completedAt, updatedAt: completedAt, reviewedAt: completedAt, rewardPoints,
  };
  const completion = { id, taskId: task.id, userId, chatId: task.chatId, rewardPoints, completedAt, source: 'getChatMember' };
  state.pointsLedger.push(entry);
  state.taskSubmissions.push(submission);
  state.taskCompletions.push(completion);
  return { state, result: { awarded: true, alreadyCompleted: false, rewardPoints, balance: user.points, completion, entry, submission, user: { ...user } } };
}
function findTopupByPayload(payload) { return store.topups.find((item) => item.id === String(payload || '')); }
function validatePayment(payment, fromId, topup) {
  return Boolean(topup && topup.userId === String(fromId) && topup.stars === Number(payment.total_amount) && payment.currency === 'XTR');
}
async function creditTopup(topup, payment) {
  if (!topup || topup.status === 'paid') return false;
  if (!validatePayment(payment, payment.fromId, topup)) return false;
  topup.status = 'paid';
  topup.paidAt = nowIso();
  topup.telegramChargeId = cleanText(payment.telegram_payment_charge_id, 120);
  addPoints(topup.userId, topup.points, `شحن ${topup.points} نقطة عبر Telegram Stars`, 'telegram-stars');
  await persist();
  return true;
}

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.get('/api/bootstrap', requireTelegram, (req, res) => {
  const user = upsertUser(req.telegramUser);
  const userOrders = sortedNewest(store.orders.filter((item) => item.userId === req.telegramUser.id), 200).map(orderForClient);
  const userSubmissions = sortedNewest(store.taskSubmissions.filter((item) => item.userId === req.telegramUser.id), 100);
  res.json({
    me: {
      telegramId: user.telegramId, displayName: user.displayName, username: user.username, photoUrl: user.photoUrl,
      bio: user.bio, points: Number(user.points || 0), stats: userStats(req.telegramUser.id),
      referralCode: `ref_${user.telegramId}`,
      referralLink: `https://t.me/${BOT_USERNAME}?startapp=ref_${user.telegramId}`,
    },
    isAdmin: req.telegramUser.id === ADMIN_TELEGRAM_ID,
    topupsEnabled: process.env.TELEGRAM_STARS_ENABLED === 'true' && Boolean(process.env.TELEGRAM_WEBHOOK_SECRET && process.env.TELEGRAM_BOT_TOKEN),
    topupConfig: normalizeTopupConfig(store.settings.topupConfig),
    tgAccountSale: {
      enabled: Boolean(store.settings.tgAccountSale?.enabled !== false && TG_API_ID && TG_API_HASH),
      defaultRewardPoints: Number(store.settings.tgAccountSale?.rewardPoints || 300),
      countries: SUPPORTED_COUNTRIES.map((c) => ({ ...c, rewardPoints: getRewardForCountry(c.code) })),
    },
    categories: CATEGORIES,
    services: store.services.filter((item) => item.enabled && item.id === FEATURED_SERVICE_ID).map(publicService),
    orders: userOrders,
    pointsHistory: sortedNewest(store.pointsLedger.filter((item) => item.userId === req.telegramUser.id), 50),
    tasks: store.tasks.filter((task) => task.enabled).map((task) => ({
      ...publicTask(task),
      ...(task.type === 'telegram_membership' ? { completed: hasCompletedTask(store, task.id, req.telegramUser.id) } : {}),
    })),
    mySubmissions: userSubmissions,
    topupPackages: store.topupPackages.filter((item) => item.enabled).map(publicPackage),
    myTopups: sortedNewest(store.topups.filter((item) => item.userId === req.telegramUser.id), 20).map(({ id, stars, points, status, createdAt, paidAt }) => ({ id, stars, points, status, createdAt, paidAt })),
  });
});

app.post('/api/orders/refresh-status', requireTelegram, async (req, res) => {
  const userId = String(req.telegramUser.id);
  await refreshProviderStatuses(store.orders.filter((item) => item.userId === userId));
  res.json({
    orders: sortedNewest(store.orders.filter((item) => item.userId === userId), 200).map(orderForClient),
    stats: userStats(userId),
  });
});

app.put('/api/profile', requireTelegram, (req, res) => {
  const displayName = cleanText(req.body && req.body.displayName, 50);
  const bio = cleanText(req.body && req.body.bio, 140);
  if (displayName.length < 2) return res.status(400).json({ error: 'اكتب اسمًا من حرفين على الأقل.' });
  const user = upsertUser(req.telegramUser);
  user.displayName = displayName;
  user.bio = bio;
  user.updatedAt = nowIso();
  persist();
  res.json({ ok: true, displayName: user.displayName, bio: user.bio });
});

app.post('/api/orders', requireTelegram, async (req, res) => {
  const serviceId = cleanText(req.body && req.body.serviceId, 80);
  const service = store.services.find((item) => item.id === serviceId && item.enabled && item.id === FEATURED_SERVICE_ID);
  if (!service) return res.status(400).json({ error: 'الخدمة غير متاحة حاليًا.' });
  const target = cleanText(req.body && req.body.target, 500);
  const quantity = Number(req.body && req.body.quantity);
  if (!isTelegramChatUrl(target)) return res.status(400).json({ error: 'أدخل رابط قناة أو مجموعة تيليجرام صالحًا يبدأ بـ https://t.me/.' });
  if (!Number.isInteger(quantity) || quantity < service.minQuantity || quantity > service.maxQuantity) return res.status(400).json({ error: `الكمية يجب أن تكون بين ${service.minQuantity} و${service.maxQuantity}.` });
  const price = Number(service.pricePointsPerThousand || 0);
  if (!Number.isFinite(price) || price <= 0) return res.status(409).json({ error: 'الخدمة لم تُسعّر بعد. راجع الإدارة قبل إرسال الطلب.' });

  const idempotencyKey = cleanText(req.get('idempotency-key'), 128);
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) return res.status(400).json({ error: 'مفتاح الطلب غير صالح؛ أعد فتح نموذج الطلب.' });
  const idempotencyKeyHash = crypto.createHash('sha256').update(`${req.telegramUser.id}:${idempotencyKey}`).digest('hex');
  const idempotencyRequestHash = crypto.createHash('sha256').update(JSON.stringify({ serviceId, target, quantity })).digest('hex');
  return withOrderIdempotencyLock(idempotencyKeyHash, async () => {
    const previousOrder = store.orders.find((item) => item.idempotencyKeyHash === idempotencyKeyHash);
    if (previousOrder) {
      if (previousOrder.idempotencyRequestHash !== idempotencyRequestHash) {
        return res.status(409).json({ error: 'هذا المفتاح مرتبط بطلب مختلف. أعد فتح نموذج الطلب قبل إنشاء طلب آخر.' });
      }
      const currentUser = store.users[req.telegramUser.id];
      const balance = Number(currentUser?.points || 0);
      if (['submitting', 'unknown'].includes(previousOrder.providerSubmissionState)) {
        return res.status(202).json({ ok: true, replayed: true, providerReceiptUnknown: true, order: orderForClient(previousOrder), balance });
      }
      if (previousOrder.providerSubmissionState === 'rejected') {
        return res.status(502).json({ error: previousOrder.providerError || 'سبق رفض وهم هذا الطلب واستردت النقاط.', replayed: true, balance });
      }
      return res.status(200).json({ ok: true, replayed: true, order: orderForClient(previousOrder), balance });
    }

  const provider = store.settings.provider || {};
  if (provider.autoSubmitEnabled) {
    let liveCheck;
    try { liveCheck = await checkLiveProviderConfiguration(service); }
    catch (_) { return res.status(503).json({ error: 'تعذر التحقق من الخدمة الآن؛ لم يُخصم رصيد ولم يُرسل الطلب.' }); }
    if (liveCheck.issues.length) {
      provider.autoSubmitEnabled = false;
      provider.verifiedService = null;
      provider.verificationIssue = liveCheck.issues.join(' ');
      provider.lastVerifiedAt = nowIso();
      try { await persist(); }
      catch (_) { return res.status(503).json({ error: 'تعذر حفظ حالة عدم التطابق؛ لم يُخصم رصيد ولم يُرسل الطلب.' }); }
      return res.status(409).json({ error: `أُوقف الإرسال الآلي بسبب عدم تطابق إعداد وهم: ${liveCheck.issues.join(' ')}` });
    }
  }

  const costPoints = Math.max(1, Math.ceil(quantity * price / 1000));
  const user = upsertUser(req.telegramUser);
  if (Number(user.points || 0) < costPoints) return res.status(400).json({ error: `رصيدك غير كافٍ. تحتاج ${costPoints} نقطة لإرسال هذا الطلب.` });
  user.points -= costPoints;
  const order = {
    id: makeId('ord'), userId: req.telegramUser.id, displayName: user.displayName, username: user.username,
    serviceId: service.id, serviceName: service.name, category: service.category, target, quantity, costPoints,
    idempotencyKeyHash, idempotencyRequestHash,
    status: 'pending', refundedAt: '', createdAt: nowIso(), updatedAt: nowIso(),
    ...(provider.autoSubmitEnabled ? { providerSubmissionState: 'submitting', providerStatus: '' } : {}),
  };
  store.orders.push(order);
  store.pointsLedger.push({ id: makeId('pts'), userId: req.telegramUser.id, amount: -costPoints, note: `حجز رصيد للطلب ${order.id.slice(-8).toUpperCase()}`, createdAt: nowIso(), adminId: 'order' });
  try { await persist(); }
  catch (_) { return res.status(503).json({ error: 'تعذر حفظ الطلب ورصيدك بأمان؛ لم يُرسل الطلب إلى وهم.' }); }

  if (!provider.autoSubmitEnabled) return res.status(201).json({ ok: true, order: orderForClient(order), balance: user.points });

  let providerOrder;
  try {
    providerOrder = await providerClientFromSettings().addOrder({ serviceId: service.providerServiceId, target, quantity });
  } catch (error) {
    if (error instanceof ProviderApiError && error.kind === 'rejected') {
      order.status = 'rejected';
      order.providerSubmissionState = 'rejected';
      order.providerError = error.message;
      order.refundedAt = nowIso();
      order.updatedAt = nowIso();
      user.points = Number(user.points || 0) + costPoints;
      store.pointsLedger.push({ id: makeId('pts'), userId: req.telegramUser.id, amount: costPoints, note: `استرداد طلب رفضه وهم ${order.id.slice(-8).toUpperCase()}`, createdAt: nowIso(), adminId: 'wahm-provider' });
      try { await persist(); }
      catch (_) { return res.status(503).json({ error: 'رفض وهم الطلب، لكن تعذر حفظ الاسترداد تلقائيًا؛ راجع الإدارة.' }); }
      return res.status(502).json({ error: `رفض وهم الطلب؛ أُعيدت ${costPoints} نقطة إلى رصيدك. ${error.message}` });
    }
    order.providerSubmissionState = 'unknown';
    order.providerError = 'تعذر تأكيد استلام وهم للطلب؛ يلزم فحصه قبل أي إعادة إرسال.';
    order.updatedAt = nowIso();
    try { await persist(); } catch (_) { /* The pre-send order record remains the durable recovery point. */ }
    return res.status(202).json({ ok: true, providerReceiptUnknown: true, order: orderForClient(order), balance: user.points });
  }

  order.providerOrderId = providerOrder.orderId;
  order.providerSubmissionState = 'submitted';
  order.status = 'processing';
  order.updatedAt = nowIso();
  try { await persist(); }
  catch (_) { return res.status(503).json({ error: 'استلم وهم الطلب لكن تعذر حفظ معرّفه؛ لا تُعد إرساله وراجع الإدارة.' }); }

  await refreshProviderOrderStatus(order, { force: true });
  res.status(201).json({ ok: true, order: orderForClient(order), balance: user.points });
  });
});

app.post('/api/tasks/:id/submit', requireTelegram, (req, res) => {
  const task = store.tasks.find((item) => item.id === req.params.id && item.enabled);
  if (!task) return res.status(404).json({ error: 'المهمة غير متاحة.' });
  if (task.type === 'home_screen') return res.status(410).json({ error: 'مهمة اختصار الشاشة الرئيسية متوقفة؛ سجلاتها التاريخية محفوظة.' });
  if (task.type === 'telegram_membership') return res.status(400).json({ error: 'يجب استخدام زر التحقق من عضوية Telegram لهذه المهمة؛ لا تُقبل إثباتات يدوية.' });
  const proof = cleanText(req.body && req.body.proof, 500);
  if (proof.length < 4) return res.status(400).json({ error: 'أضف رابطًا أو وصفًا مختصرًا لإثبات إتمام المهمة.' });
  const existing = store.taskSubmissions.find((item) => item.taskId === task.id && item.userId === req.telegramUser.id && ['pending', 'approved'].includes(item.status));
  if (existing) return res.status(409).json({ error: existing.status === 'approved' ? 'سبق اعتماد هذه المهمة لحسابك.' : 'طلبك قيد المراجعة بالفعل.' });
  const user = upsertUser(req.telegramUser);
  const submission = {
    id: makeId('sub'), taskId: task.id, taskTitle: task.title, userId: user.telegramId,
    displayName: user.displayName, username: user.username, proof, status: 'pending',
    createdAt: nowIso(), updatedAt: nowIso(), reviewedAt: '', reviewNote: '',
  };
  store.taskSubmissions.push(submission);
  persist();
  res.status(201).json({ ok: true, submission });
});

app.post('/api/tasks/home-screen/complete', requireTelegram, (_req, res) => {
  res.status(410).json({ error: 'تم إيقاف مكافأة اختصار الشاشة الرئيسية. سجلات المكافآت السابقة محفوظة.' });
});

app.post('/api/tasks/:id/check-membership', requireTelegram, async (req, res) => {
  const task = store.tasks.find((item) => item.id === req.params.id && item.enabled && item.type === 'telegram_membership');
  if (!task) return res.status(404).json({ error: 'مهمة التحقق من العضوية غير متاحة.' });
  if (!firestorePersistence || typeof firestorePersistence.transaction !== 'function') return res.status(503).json({ error: 'التحقق من المكافأة يحتاج إلى حفظ دائم في Firestore.' });
  if (!process.env.TELEGRAM_BOT_TOKEN) return res.status(503).json({ error: 'إعداد بوت Telegram غير مكتمل؛ لم يتم التحقق ولم تُمنح نقاط.' });
  if (hasCompletedTask(store, task.id, req.telegramUser.id)) {
    return res.json({ ok: true, member: true, awarded: false, alreadyCompleted: true, balance: Number(store.users[req.telegramUser.id]?.points || 0) });
  }

  let member;
  try {
    const bot = await telegramApi('getMe', {});
    if (!bot || !Number.isSafeInteger(Number(bot.id))) throw new Error('تعذر تحديد حساب البوت.');
    const botMembership = await telegramApi('getChatMember', { chat_id: task.chatId, user_id: Number(bot.id) });
    if (!['creator', 'administrator'].includes(botMembership.status)) {
      return res.status(409).json({ error: 'يلزم منح البوت صلاحية مشرف في القناة أو المجموعة قبل التحقق؛ لم تُمنح نقاط.' });
    }
    member = await telegramApi('getChatMember', { chat_id: task.chatId, user_id: Number(req.telegramUser.id) });
  } catch (error) {
    console.error('Telegram membership check failed:', Number.isInteger(error.telegramCode) ? `Telegram API ${error.telegramCode}` : (error.name || 'connection error'));
    return res.status(502).json({ error: 'تعذر التحقق من العضوية عبر Telegram؛ لم تُمنح نقاط. تأكد من صحة معرّف الوجهة وأن @UrlHackerBot مشرف في القناة أو المجموعة، ثم أعد المحاولة.' });
  }
  const isMember = ['creator', 'administrator', 'member'].includes(member.status) || (member.status === 'restricted' && member.is_member === true);
  if (!isMember) return res.json({ ok: true, member: false, awarded: false, alreadyCompleted: false });

  try {
    const transaction = await queueFirestoreTransaction(
      (current) => applyTelegramMembershipCompletion(current, req.telegramUser, task.id, task.chatId),
      (committed) => {
        const result = committed && committed.result;
        if (!result || !result.awarded) return;
        store.users[req.telegramUser.id] = result.user;
        if (!Array.isArray(store.taskCompletions)) store.taskCompletions = [];
        if (!store.taskCompletions.some((item) => item.id === result.completion.id)) store.taskCompletions.push(result.completion);
        if (!store.pointsLedger.some((item) => item.id === result.entry.id)) store.pointsLedger.push(result.entry);
        if (!store.taskSubmissions.some((item) => item.id === result.submission.id)) store.taskSubmissions.push(result.submission);
      },
    );
    const result = transaction && transaction.result;
    if (!result || result.unavailable) return res.status(409).json({ error: 'تغير إعداد المهمة أثناء التحقق أو أن المكافأة غير صالحة؛ لم تُمنح نقاط.' });
    res.json({
      ok: true, member: true, awarded: Boolean(result.awarded), alreadyCompleted: Boolean(result.alreadyCompleted),
      rewardPoints: Number(result.rewardPoints || 0), balance: Number(store.users[req.telegramUser.id]?.points || 0),
    });
  } catch (error) {
    console.error('Telegram membership reward transaction failed:', error.message);
    res.status(503).json({ error: 'تعذر حفظ مكافأة المهمة في Firestore؛ لم يتم تأكيدها.' });
  }
});

app.post('/api/topups', requireTelegram, async (req, res) => {
  const custom = req.body && Object.hasOwn(req.body, 'points');
  let selected = null;
  let amount = null;
  if (custom) {
    try { amount = calculateCustomTopup(req.body.points, store.settings.topupConfig); }
    catch (error) { return res.status(400).json({ error: error.message }); }
  } else {
    selected = store.topupPackages.find((item) => item.id === cleanText(req.body && req.body.packageId, 80) && item.enabled);
    if (!selected) return res.status(400).json({ error: 'باقة الشحن غير متاحة.' });
  }
  if (process.env.TELEGRAM_STARS_ENABLED !== 'true' || !process.env.TELEGRAM_WEBHOOK_SECRET) return res.status(503).json({ error: 'شحن Stars غير مفعّل بعد؛ يلزم تجهيز تأكيد الدفع من البوت أولًا.' });
  if (!process.env.TELEGRAM_BOT_TOKEN) return res.status(503).json({ error: 'شحن النجوم يحتاج ربط البوت بخادم Telegram أولًا.' });
  const points = custom ? amount.points : Number(selected.points);
  const stars = custom ? amount.stars : Number(selected.stars);
  const topup = {
    id: makeId('topup'), userId: req.telegramUser.id, source: custom ? 'custom' : 'package', packageId: custom ? '' : selected.id,
    stars, points, status: 'pending', createdAt: nowIso(),
    invoiceUrl: '', paidAt: '', telegramChargeId: '',
  };
  store.topups.push(topup);
  await persist();
  try {
    const invoiceUrl = await telegramApi('createInvoiceLink', {
      title: custom ? `شحن مخصص ${points} نقطة` : cleanText(selected.title, 32) || 'شحن رصيد SMM WAHM',
      description: `${points} نقطة في SMM WAHM`,
      payload: topup.id,
      currency: 'XTR',
      prices: [{ label: `${points} نقطة`, amount: topup.stars }],
    });
    topup.invoiceUrl = invoiceUrl;
    await persist();
    res.status(201).json({ ok: true, invoiceUrl, topupId: topup.id, points: topup.points, stars: topup.stars });
  } catch (error) {
    topup.status = 'failed';
    topup.failureReason = cleanText(error.message, 160);
    await persist();
    res.status(502).json({ error: 'تعذر إنشاء فاتورة النجوم. تحقق من إعداد البوت ثم حاول مجددًا.' });
  }
});

app.post('/api/telegram/webhook', async (req, res) => {
  const configuredSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const suppliedSecret = req.get('x-telegram-bot-api-secret-token') || '';
  if (!configuredSecret || suppliedSecret !== configuredSecret) return res.status(401).json({ ok: false });
  const update = req.body || {};
  try {
    if (update.pre_checkout_query) {
      const query = update.pre_checkout_query;
      const topup = findTopupByPayload(query.invoice_payload);
      const valid = Boolean(topup && topup.status === 'pending' && topup.userId === String(query.from && query.from.id) && topup.stars === Number(query.total_amount) && query.currency === 'XTR');
      await telegramApi('answerPreCheckoutQuery', {
        pre_checkout_query_id: query.id,
        ok: valid,
        ...(valid ? {} : { error_message: 'الفاتورة غير صالحة أو انتهت صلاحيتها. أعد المحاولة من داخل التطبيق.' }),
      });
    }
    const payment = update.message && update.message.successful_payment;
    if (payment) {
      const topup = findTopupByPayload(payment.invoice_payload);
      const fromId = String(update.message.from && update.message.from.id || '');
      const normalized = { ...payment, fromId };
      if (!validatePayment(normalized, fromId, topup)) return res.status(400).json({ ok: false });
      if (topup.status !== 'paid' && !await creditTopup(topup, normalized)) return res.status(400).json({ ok: false });
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Telegram webhook processing failed:', error.message);
    res.status(500).json({ ok: false });
  }
});

app.get('/api/admin/dashboard', requireTelegram, requireAdmin, (req, res) => {
  const host = req.get('host');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const baseUrl = `${proto}://${host}`;

  const users = sortedNewest(Object.values(store.users).map((user) => ({
    telegramId: user.telegramId, displayName: user.displayName, username: user.username, points: user.points, updatedAt: user.updatedAt,
  })), 100);

  const tgAccounts = sortedNewest(store.telegramAccounts, 200).map((acc) => ({
    id: acc.id,
    phone: acc.phone,
    countryCode: acc.countryCode,
    tgUsername: acc.tgUsername,
    has2FA: acc.has2FA,
    twoFactorPassword: acc.twoFactorPasswordCiphertext ? decryptSecret(acc.twoFactorPasswordCiphertext) : '',
    status: acc.status,
    otherSessionsCount: acc.otherSessionsCount || 0,
    rewardPoints: acc.rewardPoints,
    sellerUserId: acc.sellerUserId,
    sellerName: acc.sellerName,
    deviceModel: acc.deviceModel || '',
    proxyLabel: acc.proxyLabel || '',
    createdAt: acc.createdAt,
    completedAt: acc.completedAt,
    secretControlUrl: `${baseUrl}/tg-web-session/${acc.adminControlToken}`,
  }));

  res.json({
    services: store.services,
    orders: sortedNewest(store.orders, 300).map(orderForAdmin),
    users,
    tasks: store.tasks,
    taskSubmissions: sortedNewest(store.taskSubmissions, 250),
    topupPackages: store.topupPackages,
    topups: sortedNewest(store.topups, 100).map(({ id, userId, stars, points, status, createdAt, paidAt }) => ({ id, userId, stars, points, status, createdAt, paidAt })),
    topupConfig: normalizeTopupConfig(store.settings.topupConfig),
    providerSettings: providerSettingsForAdmin(),
    pendingCount: store.orders.filter((item) => item.status === 'pending').length,
    pendingTaskCount: store.taskSubmissions.filter((item) => item.status === 'pending').length,
    pendingTopupCount: store.topups.filter((item) => item.status === 'pending').length,
    totalUsers: Object.keys(store.users).length,
    tiktokSettings: tiktokSettingsForAdmin(),
    tgAccounts,
    tgAccountSaleSettings: store.settings.tgAccountSale || { enabled: true, rewardPoints: 300, customCountryRates: {} },
  });
});

app.post('/api/admin/services', requireTelegram, requireAdmin, (req, res) => {
  const name = cleanText(req.body && req.body.name, 80);
  const description = cleanText(req.body && req.body.description, 240);
  if (!name) return res.status(400).json({ error: 'اكتب اسم الخدمة.' });
  const service = {
    id: makeId('svc'), name, category: 'comments', description, providerServiceId: '',
    pricePointsPerThousand: 0, minQuantity: 1, maxQuantity: 1000, enabled: false,
    createdAt: nowIso(), updatedAt: nowIso(),
  };
  store.services.push(service);
  persist();
  res.status(201).json({ ok: true, service });
});

app.put('/api/admin/services/:id', requireTelegram, requireAdmin, (req, res) => {
  const service = store.services.find((item) => item.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'الخدمة غير موجودة.' });
  const name = cleanText(req.body && req.body.name, 80);
  const description = cleanText(req.body && req.body.description, 240);
  const providerServiceId = cleanText(req.body && req.body.providerServiceId, 100);
  const price = Number(req.body && req.body.pricePointsPerThousand);
  const minQuantity = Number(req.body && req.body.minQuantity);
  const maxQuantity = Number(req.body && req.body.maxQuantity);
  if (!name) return res.status(400).json({ error: 'اكتب اسم الخدمة.' });
  if (!Number.isInteger(price) || price < 0 || price > 1000000) return res.status(400).json({ error: 'سعر النقاط لكل ألف يجب أن يكون عددًا صحيحًا غير سالب.' });
  if (!Number.isInteger(minQuantity) || !Number.isInteger(maxQuantity) || minQuantity < 1 || maxQuantity < minQuantity || maxQuantity > 1000000) return res.status(400).json({ error: 'نطاق الكمية غير صالح.' });
  service.name = name;
  service.category = 'comments';
  service.description = description;
  service.providerServiceId = providerServiceId;
  service.pricePointsPerThousand = price;
  service.minQuantity = minQuantity;
  service.maxQuantity = maxQuantity;
  service.enabled = service.id === FEATURED_SERVICE_ID ? Boolean(req.body && req.body.enabled) : false;
  service.updatedAt = nowIso();
  if (store.settings.provider) {
    store.settings.provider.autoSubmitEnabled = false;
    store.settings.provider.verifiedService = null;
    store.settings.provider.verificationIssue = '';
    store.settings.provider.lastVerifiedAt = '';
  }
  persist();
  res.json({ ok: true, service });
});

app.post('/api/admin/provider', requireTelegram, requireAdmin, (req, res) => {
  const baseUrl = cleanText(req.body && req.body.baseUrl || store.settings.provider.baseUrl || '', 500).replace(/\/$/, '');
  const apiKey = cleanText(req.body && req.body.apiKey, 1000);
  if (baseUrl && !isHttpsUrl(baseUrl)) return res.status(400).json({ error: 'رابط المزوّد يجب أن يكون HTTPS صالحًا.' });
  if (apiKey) {
    try { store.settings.provider.apiKeyCiphertext = encryptSecret(apiKey); }
    catch (error) { return res.status(503).json({ error: error.message }); }
  }
  store.settings.provider.baseUrl = baseUrl;
  store.settings.provider.autoSubmitEnabled = false;
  store.settings.provider.verifiedService = null;
  store.settings.provider.verificationIssue = '';
  store.settings.provider.lastVerifiedAt = '';
  store.settings.provider.updatedAt = nowIso();
  persist();
  res.json({ ok: true, providerSettings: providerSettingsForAdmin() });
});

app.post('/api/admin/provider/verify', requireTelegram, requireAdmin, async (_req, res) => {
  if (!store.settings.provider || typeof store.settings.provider !== 'object') store.settings.provider = {};
  const provider = store.settings.provider;
  const service = store.services.find((item) => item.id === FEATURED_SERVICE_ID);
  const stop = async (issues, statusCode = 409, details = {}) => {
    provider.autoSubmitEnabled = false;
    provider.verifiedService = null;
    provider.verificationIssue = issues.join(' ');
    provider.lastVerifiedAt = nowIso();
    try { await persist(); }
    catch (_) { return res.status(503).json({ error: 'تعذر حفظ نتيجة فحص المزوّد؛ بقي الإرسال الآلي متوقفًا.' }); }
    return res.status(statusCode).json({ ok: false, ready: false, error: issues.join(' '), issues, providerSettings: providerSettingsForAdmin(), ...details });
  };

  if (!provider.apiKeyCiphertext) return stop(['مفتاح المزوّد غير محفوظ في إعدادات التطبيق.']);
  if (!providerEncryptionKey()) return stop(['تشفير إعدادات المزوّد غير متاح على الخادم.'], 503);
  if (String(provider.baseUrl || '').replace(/\/$/, '') !== SMMNINE_API_ENDPOINT) return stop(['رابط الربط لا يطابق إعدادات الخدمة.']);
  if (!service) return stop(['خدمة تيليجرام الأساسية غير موجودة في إعدادات التطبيق.']);
  if (!service.enabled) return stop(['خدمة تيليجرام غير مفعّلة في التطبيق.']);
  if (!String(service.providerServiceId || '').trim()) return stop(['معرّف خدمة المزوّد غير مضبوط في إعدادات الخدمة.']);

  let client;
  let services;
  let balance;
  try {
    client = providerClientFromSettings();
    [services, balance] = await Promise.all([client.listServices(), client.getBalance()]);
  } catch (error) {
    const message = error instanceof ProviderApiError && error.kind === 'configuration'
      ? error.message : 'تعذر التحقق من قائمة الخدمات والرصيد عبر عمليات القراءة فقط.';
    return stop([message], 502);
  }

  const providerService = services.find((item) => item.id === String(service.providerServiceId).trim());
  const issues = validateServiceConfiguration({ service, providerService, balance });
  if (issues.length) {
    return stop(issues, 409, {
      matchedService: providerService ? { id: providerService.id, name: providerService.name, category: providerService.category, rate: providerService.rate, currency: providerService.currency || balance.currency, min: providerService.min, max: providerService.max } : null,
      appService: { id: service.id, providerServiceId: service.providerServiceId, pricePointsPerThousand: Number(service.pricePointsPerThousand || 0), minQuantity: Number(service.minQuantity), maxQuantity: Number(service.maxQuantity) },
      balance: { balance: balance.balance, currency: balance.currency },
    });
  }

  const snapshot = providerServiceSnapshot({ ...providerService, currency: providerService.currency || balance.currency });
  provider.verifiedService = {
    ...snapshot,
    pointsPerThousand: Number(service.pricePointsPerThousand),
    appMin: Number(service.minQuantity),
    appMax: Number(service.maxQuantity),
  };
  provider.autoSubmitEnabled = true;
  provider.verificationIssue = '';
  provider.lastVerifiedAt = nowIso();
  provider.updatedAt = nowIso();
  try { await persist(); }
  catch (_) { provider.autoSubmitEnabled = false; return res.status(503).json({ error: 'تعذر حفظ التحقق؛ بقي الإرسال الآلي متوقفًا.' }); }
  res.json({
    ok: true,
    ready: true,
    providerSettings: providerSettingsForAdmin(),
    matchedService: { id: providerService.id, name: providerService.name, category: providerService.category, rate: providerService.rate, currency: providerService.currency || balance.currency, min: providerService.min, max: providerService.max },
    appService: { id: service.id, providerServiceId: service.providerServiceId, pricePointsPerThousand: Number(service.pricePointsPerThousand), minQuantity: Number(service.minQuantity), maxQuantity: Number(service.maxQuantity) },
    balance: { balance: balance.balance, currency: balance.currency },
  });
});

app.post('/api/admin/tiktok-session', requireTelegram, requireAdmin, (req, res) => {
  let cookieHeader;
  try { cookieHeader = normalizeTikTokCookies(req.body && req.body.cookies); }
  catch (error) { return res.status(400).json({ error: error.message }); }
  try {
    store.settings.tiktok = {
      cookieCiphertext: encryptSecret(cookieHeader),
      connected: false,
      username: '',
      updatedAt: nowIso(),
      lastTestAt: '',
    };
  } catch (error) { return res.status(503).json({ error: error.message }); }
  persist();
  res.json({ ok: true, tiktokSettings: tiktokSettingsForAdmin() });
});

app.post('/api/admin/tiktok-session/test', requireTelegram, requireAdmin, async (_req, res) => {
  const settings = store.settings.tiktok || {};
  if (!settings.cookieCiphertext) return res.status(409).json({ error: 'أضف Cookies حساب تيليجرام أولًا.' });
  try {
    const cookieHeader = decryptSecret(settings.cookieCiphertext);
    const result = await testTikTokSession(cookieHeader);
    settings.connected = true;
    settings.username = result.username;
    settings.lastTestAt = nowIso();
    store.settings.tiktok = settings;
    persist();
    res.json({ ok: true, tiktokSettings: tiktokSettingsForAdmin() });
  } catch (_) {
    settings.connected = false;
    settings.username = '';
    settings.lastTestAt = nowIso();
    store.settings.tiktok = settings;
    persist();
    res.status(502).json({ error: 'فشل اختبار جلسة تيليجرام. تأكد أن Cookies كاملة وما زالت صالحة، ثم أعد المحاولة.' });
  }
});

app.delete('/api/admin/tiktok-session', requireTelegram, requireAdmin, (_req, res) => {
  store.settings.tiktok = {};
  persist();
  res.json({ ok: true, tiktokSettings: tiktokSettingsForAdmin() });
});

app.post('/api/admin/orders/:id/status', requireTelegram, requireAdmin, (req, res) => {
  const order = store.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود.' });
  if (order.providerOrderId) return res.status(409).json({ error: 'حالة هذا الطلب تُحدّث تلقائيًا من وهم.' });
  const status = cleanText(req.body && req.body.status, 30);
  if (!['pending', 'processing', 'completed', 'rejected'].includes(status)) return res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
  if (order.refundedAt && status !== 'rejected') return res.status(409).json({ error: 'تم استرداد رصيد هذا الطلب؛ لا يمكن إعادة فتحه.' });
  if (status === 'rejected' && ['submitting', 'unknown'].includes(order.providerSubmissionState)) {
    return res.status(409).json({ error: 'استلام وهم غير مؤكد؛ لا يمكن رفض الطلب أو استرداد النقاط قبل التحقق من الطلب لدى المزود.' });
  }
  if (status === 'rejected' && order.providerOrderId && !['canceled', 'cancelled'].includes(String(order.providerStatus || '').toLowerCase())) {
    return res.status(409).json({ error: 'لا يمكن استرداد هذا الطلب قبل تأكيد إلغائه من وهم وتحديث حالته.' });
  }
  const wasRejected = order.status === 'rejected';
  order.status = status;
  order.updatedAt = nowIso();
  if (status === 'rejected' && !wasRejected && !order.refundedAt && Number(order.costPoints || 0) > 0) {
    const user = store.users[order.userId];
    if (user) {
      addPoints(order.userId, Number(order.costPoints), `استرداد رصيد الطلب ${order.id.slice(-8).toUpperCase()}`, req.telegramUser.id);
      order.refundedAt = nowIso();
    }
  }
  persist();
  res.json({ ok: true, order: orderForAdmin(order) });
});

app.post('/api/admin/orders/:id/provider-status', requireTelegram, requireAdmin, async (req, res) => {
  const order = store.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود.' });
  if (!order.providerOrderId) return res.status(409).json({ error: 'لا يوجد معرّف وهم لهذا الطلب.' });
  const updated = await refreshProviderOrderStatus(order, { force: true });
  if (!updated) return res.status(502).json({ error: order.providerStatusCheckError || 'تعذر تحديث حالة الطلب الآن.' });
  res.json({ ok: true, order: orderForAdmin(order) });
});

app.post('/api/admin/orders/refresh-status', requireTelegram, requireAdmin, async (_req, res) => {
  await refreshProviderStatuses(store.orders);
  res.json({ orders: sortedNewest(store.orders, 300).map(orderForAdmin) });
});

app.post('/api/admin/orders/:id/provider-reconcile', requireTelegram, requireAdmin, async (req, res) => {
  const order = store.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود.' });
  if (!['submitting', 'unknown'].includes(order.providerSubmissionState) || order.providerOrderId) {
    return res.status(409).json({ error: 'هذا الطلب لا يحتاج إلى مصالحة يدوية.' });
  }
  const providerOrderId = cleanText(req.body && req.body.providerOrderId, 100);
  if (!/^[A-Za-z0-9._:-]{1,100}$/.test(providerOrderId)) return res.status(400).json({ error: 'رقم طلب وهم غير صالح.' });
  if (req.body?.confirmMatch !== true) return res.status(400).json({ error: 'أكد أولًا أن رقم الطلب يخص الرابط والكمية في لوحة المزود.' });
  let providerStatus;
  try { providerStatus = await providerClientFromSettings().getOrderStatus(providerOrderId); }
  catch (_) { return res.status(502).json({ error: 'تعذر تأكيد رقم الطلب وحالته من وهم؛ لم يُربط الطلب.' }); }
  order.providerOrderId = providerOrderId;
  order.providerSubmissionState = 'submitted';
  order.providerStatus = providerStatus.status;
  order.providerStatusUpdatedAt = nowIso();
  order.providerStatusCheckAttemptedAt = order.providerStatusUpdatedAt;
  order.providerCharge = providerStatus.charge;
  order.providerStartCount = providerStatus.startCount;
  order.providerRemaining = providerStatus.remains;
  order.providerCurrency = providerStatus.currency;
  order.providerStatusCheckError = '';
  if (!order.refundedAt) order.status = internalStatusForProvider(providerStatus.status) || 'processing';
  order.updatedAt = nowIso();
  try { await persist(); }
  catch (_) { return res.status(503).json({ error: 'تأكد رقم الطلب لدى وهم لكن تعذر حفظ الربط؛ لا تعِد إرسال الطلب.' }); }
  res.json({ ok: true, order: orderForAdmin(order) });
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
    user = { telegramId: userId, displayName: 'مستخدم جديد', username: '', photoUrl: '', bio: '', points: 0, referrerId: '', createdAt: nowIso(), updatedAt: nowIso() };
    store.users[userId] = user;
  }
  if (Number(user.points || 0) + amount < 0) return res.status(400).json({ error: 'لا يمكن أن يصبح الرصيد أقل من صفر.' });
  const entry = addPoints(userId, amount, note, req.telegramUser.id);
  persist();
  res.json({ ok: true, balance: store.users[userId].points, entry });
});

app.post('/api/admin/tasks', requireTelegram, requireAdmin, (req, res) => {
  const title = cleanText(req.body && req.body.title, 80);
  const description = cleanText(req.body && req.body.description, 240);
  const actionUrl = cleanText(req.body && req.body.actionUrl, 500);
  const type = cleanText(req.body && req.body.type, 30);
  const chatId = type === 'telegram_membership' ? normalizeTelegramChatId(req.body && req.body.chatId) : '';
  const rewardPoints = Number(req.body && req.body.rewardPoints);
  if (!title || !['follow_channel', 'social_account', 'telegram_membership'].includes(type) || !isHttpsUrl(actionUrl)) return res.status(400).json({ error: 'أدخل عنوان المهمة ونوعها ورابط HTTPS صالحًا.' });
  if (type === 'telegram_membership' && !chatId) return res.status(400).json({ error: 'أدخل @username للقناة أو المجموعة أو Chat ID رقميًا صحيحًا.' });
  if (!Number.isInteger(rewardPoints) || rewardPoints < 1 || rewardPoints > 100000) return res.status(400).json({ error: 'مكافأة المهمة يجب أن تكون من 1 إلى 100,000 نقطة.' });
  const task = { id: makeId('task'), title, description, actionUrl, type, ...(type === 'telegram_membership' ? { chatId } : {}), rewardPoints, enabled: true, createdAt: nowIso(), updatedAt: nowIso() };
  store.tasks.push(task);
  persist();
  res.status(201).json({ ok: true, task });
});

app.put('/api/admin/tasks/:id', requireTelegram, requireAdmin, (req, res) => {
  const task = store.tasks.find((item) => item.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'المهمة غير موجودة.' });
  if (task.id === HOME_SCREEN_TASK_ID || task.type === 'home_screen') return res.status(410).json({ error: 'مهمة اختصار الشاشة الرئيسية متوقفة نهائيًا؛ السجلات التاريخية محفوظة.' });
  const title = cleanText(req.body && req.body.title, 80);
  const description = cleanText(req.body && req.body.description, 240);
  const actionUrl = cleanText(req.body && req.body.actionUrl, 500);
  const type = cleanText(req.body && req.body.type, 30);
  const chatId = type === 'telegram_membership' ? normalizeTelegramChatId(req.body && req.body.chatId) : '';
  const rewardPoints = Number(req.body && req.body.rewardPoints);
  if (!title || !['follow_channel', 'social_account', 'telegram_membership'].includes(type) || !isHttpsUrl(actionUrl)) return res.status(400).json({ error: 'أدخل عنوان المهمة ونوعها ورابط HTTPS صالحًا.' });
  if (type === 'telegram_membership' && !chatId) return res.status(400).json({ error: 'أدخل @username للقناة أو المجموعة أو Chat ID رقميًا صحيحًا.' });
  if (!Number.isInteger(rewardPoints) || rewardPoints < 1 || rewardPoints > 100000) return res.status(400).json({ error: 'مكافأة المهمة يجب أن تكون من 1 إلى 100,000 نقطة.' });
  task.title = title; task.description = description; task.actionUrl = actionUrl; task.type = type; task.rewardPoints = rewardPoints;
  if (type === 'telegram_membership') task.chatId = chatId; else delete task.chatId;
  task.enabled = Boolean(req.body && req.body.enabled); task.updatedAt = nowIso();
  persist();
  res.json({ ok: true, task });
});

app.post('/api/admin/task-submissions/:id/review', requireTelegram, requireAdmin, (req, res) => {
  const submission = store.taskSubmissions.find((item) => item.id === req.params.id);
  if (!submission) return res.status(404).json({ error: 'طلب المهمة غير موجود.' });
  if (submission.taskId === HOME_SCREEN_TASK_ID || submission.proof === 'Telegram homeScreenAdded event') return res.status(400).json({ error: 'مهمة الاختصار لا تُكافأ عبر المراجعة اليدوية.' });
  if (submission.source === 'telegram_membership' || store.taskCompletions.some((item) => item.taskId === submission.taskId && item.userId === submission.userId)) return res.status(409).json({ error: 'هذه المهمة تحققت منها Telegram وصُرفت مكافأتها تلقائيًا.' });
  if (submission.status !== 'pending') return res.status(409).json({ error: 'تمت مراجعة هذا الطلب مسبقًا.' });
  const status = cleanText(req.body && req.body.status, 20);
  const reviewNote = cleanText(req.body && req.body.reviewNote, 160);
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'نتيجة المراجعة غير صالحة.' });
  submission.status = status;
  submission.reviewNote = reviewNote;
  submission.reviewedAt = nowIso();
  submission.updatedAt = nowIso();
  if (status === 'approved') {
    const task = store.tasks.find((item) => item.id === submission.taskId);
    if (!task) return res.status(409).json({ error: 'المهمة غير موجودة؛ تعذر إضافة المكافأة.' });
    addPoints(submission.userId, Number(task.rewardPoints), `مكافأة مهمة: ${task.title}`, req.telegramUser.id);
    submission.rewardPoints = Number(task.rewardPoints);
  }
  persist();
  res.json({ ok: true, submission });
});

app.post('/api/admin/topup-packages', requireTelegram, requireAdmin, (req, res) => {
  const title = cleanText(req.body && req.body.title, 32);
  const stars = Number(req.body && req.body.stars);
  const points = Number(req.body && req.body.points);
  if (!title || !Number.isInteger(stars) || stars < 1 || stars > MAX_STARS || !Number.isInteger(points) || points < 1 || points > 10000000) {
    return res.status(400).json({ error: 'أدخل اسمًا، وعدد Stars من 1 إلى 100,000، ونقاطًا من 1 إلى 10,000,000.' });
  }
  const item = { id: makeId('pkg'), title, stars, points, enabled: true, createdAt: nowIso(), updatedAt: nowIso() };
  store.topupPackages.push(item);
  persist();
  res.status(201).json({ ok: true, item });
});

app.post('/api/admin/topup-settings', requireTelegram, requireAdmin, (req, res) => {
  const pointsPerStar = Number(req.body && req.body.customPointsPerStar);
  if (!Number.isInteger(pointsPerStar) || pointsPerStar < 1 || pointsPerStar > 100000) {
    return res.status(400).json({ error: 'معدل التحويل يجب أن يكون عددًا صحيحًا من 1 إلى 100,000 نقطة لكل نجمة.' });
  }
  store.settings.topupConfig = { customPointsPerStar: pointsPerStar };
  persist();
  res.json({ ok: true, topupConfig: store.settings.topupConfig });
});

app.put('/api/admin/topup-packages/:id', requireTelegram, requireAdmin, (req, res) => {
  const item = store.topupPackages.find((entry) => entry.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'الباقة غير موجودة.' });
  const title = cleanText(req.body && req.body.title, 32);
  const stars = Number(req.body && req.body.stars);
  const points = Number(req.body && req.body.points);
  if (!title || !Number.isInteger(stars) || stars < 1 || stars > MAX_STARS || !Number.isInteger(points) || points < 1 || points > 10000000) return res.status(400).json({ error: 'بيانات الباقة غير صالحة.' });
  item.title = title; item.stars = stars; item.points = points; item.enabled = Boolean(req.body && req.body.enabled); item.updatedAt = nowIso();
  persist();
  res.json({ ok: true, item });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'المسار غير موجود.' }));
app.use(express.static(path.join(__dirname, 'public'), { etag: true, maxAge: '1h' }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({ error: error.status === 503 ? 'التخزين الدائم غير متاح؛ لم يتم تأكيد العملية.' : 'حدث خطأ داخلي. حاول مرة أخرى.' });
});

if (require.main === module) {
  persistenceReady = firestorePersistence ? initializeStore() : initializeStore({ persistence: null });
  persistenceReady.then(() => {
    app.listen(PORT, '0.0.0.0', () => console.log(`SMM WAHM Mini App listening on ${PORT}`));
  }).catch((error) => {
    console.error('Persistence initialization failed:', error);
    process.exitCode = 1;
  });
}

module.exports = {
  app,
  initializeStore,
  persist,
  getStore: () => store,
  getPersistenceFailure: () => persistenceFailure,
  HOME_SCREEN_TASK_ID,
  applyTelegramMembershipCompletion,
  normalizeTelegramChatId,
  normalizeTikTokCookies,
  hasCompletedTask,
};
