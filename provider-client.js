'use strict';

const API_ENDPOINT = 'https://smmnine.com/api/v2';
const REQUEST_TIMEOUT_MS = 12000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

class ProviderApiError extends Error {
  constructor(message, { kind = 'provider', action = '', statusCode = 0 } = {}) {
    super(message);
    this.name = 'ProviderApiError';
    this.kind = kind;
    this.action = action;
    this.statusCode = statusCode;
  }
}

function normalizeEndpoint(baseUrl) {
  let parsed;
  try { parsed = new URL(String(baseUrl || '').trim()); }
  catch (_) { throw new ProviderApiError('رابط SmmNine غير صالح.', { kind: 'configuration' }); }
  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'smmnine.com'
      || parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash
      || parsed.pathname.replace(/\/$/, '') !== '/api/v2') {
    throw new ProviderApiError('يجب ضبط رابط API على https://smmnine.com/api/v2.', { kind: 'configuration' });
  }
  return API_ENDPOINT;
}

function safeProviderMessage(value, apiKey) {
  const message = String(value || '').replace(/[\r\n\0]/g, ' ').slice(0, 240);
  return apiKey ? message.split(apiKey).join('[redacted]') : message;
}

async function readLimitedBody(response, maxBytes, action) {
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new ProviderApiError('استجابة SmmNine أكبر من الحد المسموح.', { kind: 'response', action, statusCode: response.status });
        }
        chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks, totalBytes).toString('utf8');
    } catch (error) {
      if (error instanceof ProviderApiError) throw error;
      throw new ProviderApiError('تعذرت قراءة استجابة SmmNine.', { kind: 'response', action, statusCode: response.status });
    }
  }
  let text;
  try { text = await response.text(); }
  catch (_) { throw new ProviderApiError('تعذرت قراءة استجابة SmmNine.', { kind: 'response', action, statusCode: response.status }); }
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new ProviderApiError('استجابة SmmNine أكبر من الحد المسموح.', { kind: 'response', action, statusCode: response.status });
  }
  return text;
}

function createProviderClient({ baseUrl, apiKey, fetchImpl } = {}) {
  const endpoint = normalizeEndpoint(baseUrl);
  const key = String(apiKey || '').trim();
  if (!key) throw new ProviderApiError('مفتاح SmmNine غير محفوظ.', { kind: 'configuration' });
  const fetcher = fetchImpl || globalThis.fetch;
  if (typeof fetcher !== 'function') throw new ProviderApiError('اتصال HTTP غير متاح في الخادم.', { kind: 'configuration' });

  async function call(action, fields = {}) {
    const form = new URLSearchParams({ key, action });
    for (const [name, value] of Object.entries(fields)) {
      if (value !== undefined && value !== null) form.set(name, String(value));
    }
    let response;
    try {
      response = await fetcher(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (_) {
      throw new ProviderApiError('تعذر الاتصال بـ SmmNine؛ لم تُعد محاولة الإرسال تلقائيًا.', { kind: 'network', action });
    }

    const bodyText = await readLimitedBody(response, MAX_RESPONSE_BYTES, action);
    let payload;
    try { payload = JSON.parse(bodyText); }
    catch (_) { throw new ProviderApiError('أعاد SmmNine ردًا غير صالح بصيغة JSON.', { kind: 'response', action, statusCode: response.status }); }
    if (!response.ok) {
      throw new ProviderApiError(`رفض SmmNine الطلب (HTTP ${response.status}).`, { kind: 'http', action, statusCode: response.status });
    }
    if (!payload || typeof payload !== 'object' || (Array.isArray(payload) && action !== 'services')) {
      throw new ProviderApiError('بنية استجابة SmmNine غير صالحة.', { kind: 'response', action, statusCode: response.status });
    }
    if (payload.error) {
      throw new ProviderApiError(safeProviderMessage(payload.error, key) || 'رفض SmmNine العملية.', { kind: 'rejected', action, statusCode: response.status });
    }
    return payload;
  }

  return {
    endpoint,
    async listServices() {
      const payload = await call('services');
      const services = Array.isArray(payload) ? payload : Array.isArray(payload.services) ? payload.services : null;
      if (!services) throw new ProviderApiError('لم تُرجع SmmNine قائمة خدمات قابلة للقراءة.', { kind: 'response', action: 'services' });
      return services.map((item) => ({
        id: String(item ? (item.service ?? item.id ?? '') : '').trim(),
        name: String(item ? (item.name ?? item.description ?? '') : '').trim(),
        category: String(item?.category ?? '').trim(),
        type: String(item?.type ?? '').trim(),
        rate: Number(item?.rate),
        min: Number(item?.min),
        max: Number(item?.max),
        currency: String(item?.currency ?? '').trim(),
      }));
    },
    async getBalance() {
      const payload = await call('balance');
      const balance = Number(payload.balance);
      const currency = String(payload.currency || '').trim();
      if (!Number.isFinite(balance) || balance < 0 || !currency) {
        throw new ProviderApiError('أعاد SmmNine رصيدًا أو عملة غير صالحة.', { kind: 'response', action: 'balance' });
      }
      return { balance, currency };
    },
    async addOrder({ serviceId, target, quantity }) {
      const payload = await call('add', { service: serviceId, link: target, quantity });
      const orderId = payload.order ?? payload.order_id ?? payload.id;
      if ((typeof orderId !== 'string' && typeof orderId !== 'number') || !String(orderId).trim()) {
        throw new ProviderApiError('لم يُرجع SmmNine معرّفًا للطلب؛ تحقّق من الحالة قبل أي إعادة إرسال.', { kind: 'ambiguous', action: 'add' });
      }
      return { orderId: String(orderId).trim() };
    },
    async getOrderStatus(orderId) {
      const payload = await call('status', { order: orderId });
      const status = String(payload.status || '').trim();
      if (!status) throw new ProviderApiError('لم يُرجع SmmNine حالة للطلب.', { kind: 'response', action: 'status' });
      return {
        status: safeProviderMessage(status, key),
        charge: payload.charge === undefined ? '' : String(payload.charge).slice(0, 64),
        startCount: payload.start_count === undefined ? '' : String(payload.start_count).slice(0, 64),
        remains: payload.remains === undefined ? '' : String(payload.remains).slice(0, 64),
        currency: String(payload.currency || '').slice(0, 32),
      };
    },
  };
}

function isTelegramMembersService(service) {
  const text = [service?.name, service?.category, service?.type].join(' ').toLocaleLowerCase();
  const hasTelegram = /telegram|تيليجرام|تليجرام|تلجرام/.test(text);
  const hasMembers = /member|subscriber|follower|مشترك|اعضاء|أعضاء/.test(text);
  const isOtherWork = /comment|like|view|star|تعليق|اعجاب|إعجاب|مشاهدة|نجوم/.test(text);
  return hasTelegram && hasMembers && !isOtherWork;
}

function validateServiceConfiguration({ service, providerService, balance }) {
  const issues = [];
  if (!service) issues.push('خدمة التطبيق غير موجودة.');
  if (!providerService) issues.push('معرّف الخدمة غير موجود في قائمة SmmNine.');
  if (!service || !providerService) return issues;

  if (!isTelegramMembersService(providerService)) issues.push('الخدمة المطابقة ليست خدمة أعضاء/مشتركين في تيليجرام.');
  const rate = Number(providerService.rate);
  const providerMin = Number(providerService.min);
  const providerMax = Number(providerService.max);
  const appPrice = Number(service.pricePointsPerThousand);
  const appMin = Number(service.minQuantity);
  const appMax = Number(service.maxQuantity);
  if (!Number.isFinite(rate) || rate <= 0) issues.push('سعر الخدمة لدى SmmNine غير صالح.');
  if (!Number.isInteger(providerMin) || !Number.isInteger(providerMax) || providerMin < 1 || providerMax < providerMin) issues.push('حدود الكمية لدى SmmNine غير صالحة.');
  if (!Number.isFinite(appPrice) || appPrice <= 0) issues.push('سعر الخدمة بالنقاط في التطبيق غير مضبوط.');
  if (!Number.isInteger(appMin) || !Number.isInteger(appMax) || appMin < providerMin || appMax > providerMax || appMax < appMin) {
    issues.push('نطاق الكميات في التطبيق لا يقع بالكامل ضمن حدود الخدمة لدى SmmNine.');
  }
  if (!balance || !Number.isFinite(Number(balance.balance)) || Number(balance.balance) <= 0 || !balance.currency) {
    issues.push('رصيد SmmNine غير كافٍ أو تعذّر التحقق منه.');
  }
  return issues;
}

module.exports = { API_ENDPOINT, ProviderApiError, createProviderClient, isTelegramMembersService, validateServiceConfiguration, normalizeEndpoint };
