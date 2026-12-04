(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const state = { initData: '', data: null, page: 'home', category: 'all', orderService: null, admin: null, adminTab: 'orders' };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const pageContent = $('#pageContent');
  const loadingState = $('#loadingState');
  const gateState = $('#gateState');
  const bottomNav = $('#bottomNav');
  const toastBox = $('#toast');

  if (tg) { tg.ready(); tg.expand(); }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function formatDate(value) {
    if (!value) return '—';
    return new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  }
  function statusLabel(status) {
    return ({ pending: 'قيد المراجعة', processing: 'قيد التنفيذ', completed: 'مكتمل', rejected: 'مرفوض' })[status] || status;
  }
  function categoryName(id) {
    return state.data?.categories?.find((category) => category.id === id)?.name || 'أخرى';
  }
  function showToast(message, error = false) {
    toastBox.textContent = message;
    toastBox.classList.toggle('error', error);
    toastBox.classList.remove('hidden');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toastBox.classList.add('hidden'), 3200);
  }
  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `tma ${state.initData}`, ...(options.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'تعذر إتمام الطلب.');
    return payload;
  }
  function setAvatar() {
    const avatar = $('#headerAvatar');
    const person = state.data?.me;
    if (person?.photoUrl) {
      avatar.innerHTML = `<img src="${escapeHTML(person.photoUrl)}" alt="">`;
    } else {
      avatar.textContent = (person?.displayName || 'S').trim().charAt(0) || 'S';
    }
  }
  function setNav(page) {
    state.page = page;
    $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.page === page));
  }
  function render() {
    loadingState.classList.add('hidden');
    gateState.classList.add('hidden');
    pageContent.classList.remove('hidden');
    bottomNav.classList.remove('hidden');
    $('#adminNav').classList.toggle('hidden', !state.data.isAdmin);
    setAvatar();
    if (state.page === 'home') renderHome();
    else if (state.page === 'services') renderServices();
    else if (state.page === 'orders') renderOrders();
    else if (state.page === 'profile') renderProfile();
    else if (state.page === 'admin' && state.data.isAdmin) renderAdmin();
    else { state.page = 'home'; renderHome(); }
  }
  function renderHome() {
    const person = state.data.me;
    const latest = state.data.orders[0];
    pageContent.innerHTML = `
      <section class="hero-card">
        <div class="hero-orb orb-a"></div><div class="hero-orb orb-b"></div>
        <div class="hero-top"><div><span class="eyebrow">أهلاً بك</span><h1>${escapeHTML(person.displayName)}</h1><p>كل خدماتك وطلباتك في مكان واحد</p></div><div class="hero-star">✦</div></div>
        <div class="balance-card"><div><span>رصيد نقاطك</span><strong>${Number(person.points).toLocaleString('ar-SA')} <small>نقطة</small></strong></div><span class="coin-icon">✧</span></div>
      </section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">ابدأ من هنا</span><h2>الأقسام</h2></div><button class="text-button" data-go="services">كل الخدمات <span>←</span></button></div>
        <div class="category-grid">${state.data.categories.map((item) => `<button class="category-card" data-category="${escapeHTML(item.id)}"><span class="category-icon">${escapeHTML(item.icon)}</span><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.description)}</small></button>`).join('')}</div>
      </section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">متابعة سريعة</span><h2>آخر طلب</h2></div><button class="text-button" data-go="orders">عرض الطلبات <span>←</span></button></div>
        ${latest ? orderCard(latest) : `<div class="empty-card"><span class="empty-icon">▤</span><strong>ما عندك طلبات حتى الآن</strong><p>تصفّح الأقسام واختر الخدمة المناسبة لك.</p><button class="primary-button compact" data-go="services">استعرض الخدمات</button></div>`}
      </section>`;
    bindPageActions();
  }
  function renderServices() {
    const list = state.data.services.filter((service) => state.category === 'all' || service.category === state.category);
    pageContent.innerHTML = `
      <section class="page-heading"><span class="eyebrow">كتالوج المنصة</span><h1>الخدمات</h1><p>اختر القسم والخدمة لإرسال طلبك للإدارة.</p></section>
      <div class="filter-row"><button class="filter-chip ${state.category === 'all' ? 'selected' : ''}" data-filter="all">الكل</button>${state.data.categories.map((item) => `<button class="filter-chip ${state.category === item.id ? 'selected' : ''}" data-filter="${escapeHTML(item.id)}">${escapeHTML(item.name)}</button>`).join('')}</div>
      ${state.orderService ? orderForm(state.orderService) : ''}
      <div class="service-list">${list.length ? list.map(serviceCard).join('') : `<div class="empty-card"><span class="empty-icon">✦</span><strong>ما فيه خدمات مضافة لهذا القسم</strong><p>تُضاف الخدمات من لوحة الإدارة بعد تحديد تفاصيلها.</p></div>`}</div>`;
    $$('[data-filter]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.filter; state.orderService = null; renderServices(); }));
    $$('[data-order-service]').forEach((button) => button.addEventListener('click', () => { state.orderService = button.dataset.orderService; renderServices(); document.querySelector('.order-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
    const form = $('#newOrderForm');
    if (form) form.addEventListener('submit', submitOrder);
    bindPageActions();
  }
  function serviceCard(service) {
    return `<article class="service-card"><div class="service-icon">${escapeHTML(state.data.categories.find((cat) => cat.id === service.category)?.icon || '✦')}</div><div class="service-info"><div class="service-heading"><strong>${escapeHTML(service.name)}</strong><span class="tag">${escapeHTML(categoryName(service.category))}</span></div><p>${escapeHTML(service.description || 'تفاصيل الخدمة تُراجع عند إرسال الطلب.')}</p></div><button class="arrow-button" data-order-service="${escapeHTML(service.id)}" aria-label="اطلب الخدمة">←</button></article>`;
  }
  function orderForm(serviceId) {
    const service = state.data.services.find((item) => item.id === serviceId);
    if (!service) return '';
    return `<section class="form-card order-form"><div class="form-title"><div><span class="eyebrow">طلب جديد</span><h2>${escapeHTML(service.name)}</h2></div><button type="button" class="close-button" id="closeOrder">×</button></div><form id="newOrderForm"><input type="hidden" name="serviceId" value="${escapeHTML(service.id)}"><label>رابط الحساب أو المنشور<input name="target" required type="url" inputmode="url" placeholder="https://…"></label><label>الكمية المطلوبة<input name="quantity" required type="number" min="1" max="1000000" value="100" inputmode="numeric"></label><div class="hint-box">سيصل الطلب إلى لوحة الإدارة لمراجعته. لا يتم خصم نقاط تلقائيًا في هذه النسخة.</div><button class="primary-button" type="submit">إرسال الطلب <span>←</span></button></form></section>`;
  }
  async function submitOrder(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('button[type="submit"]', form);
    button.disabled = true;
    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      payload.quantity = Number(payload.quantity);
      await api('/api/orders', { method: 'POST', body: JSON.stringify(payload) });
      state.orderService = null;
      await reloadData();
      setNav('orders');
      render();
      showToast('تم إرسال طلبك للإدارة بنجاح.');
    } catch (error) { showToast(error.message, true); button.disabled = false; }
  }
  function orderCard(order, admin = false) {
    const details = `<div class="order-details"><span>${escapeHTML(order.serviceName)}</span><span>الكمية: ${Number(order.quantity).toLocaleString('ar-SA')}</span></div><div class="order-meta"><span class="status-badge status-${escapeHTML(order.status)}">${escapeHTML(statusLabel(order.status))}</span><time>${escapeHTML(formatDate(order.createdAt))}</time></div>`;
    return `<article class="order-card"><div class="order-card-head"><span class="order-number">${escapeHTML(order.id.slice(-8).toUpperCase())}</span>${admin ? `<span class="muted">${escapeHTML(order.displayName || order.userId)} · ${escapeHTML(order.userId)}</span>` : ''}</div>${details}<div class="order-target"><span>الرابط</span><a href="${escapeHTML(order.target)}" target="_blank" rel="noopener noreferrer">${escapeHTML(order.target)}</a></div>${admin ? `<div class="admin-order-actions"><label class="visually-hidden" for="status-${escapeHTML(order.id)}">حالة الطلب</label><select id="status-${escapeHTML(order.id)}" data-order-status="${escapeHTML(order.id)}"><option value="pending" ${order.status === 'pending' ? 'selected' : ''}>قيد المراجعة</option><option value="processing" ${order.status === 'processing' ? 'selected' : ''}>قيد التنفيذ</option><option value="completed" ${order.status === 'completed' ? 'selected' : ''}>مكتمل</option><option value="rejected" ${order.status === 'rejected' ? 'selected' : ''}>مرفوض</option></select></div>` : ''}</article>`;
  }
  function renderOrders() {
    const orders = state.data.orders;
    pageContent.innerHTML = `<section class="page-heading"><span class="eyebrow">سجلّك</span><h1>طلباتي</h1><p>تابع حالة كل طلب أرسلته.</p></section>${orders.length ? `<div class="orders-list">${orders.map((order) => orderCard(order)).join('')}</div>` : `<div class="empty-card"><span class="empty-icon">▤</span><strong>لا توجد طلبات بعد</strong><p>ستظهر طلباتك وحالاتها هنا.</p><button class="primary-button compact" data-go="services">استعرض الخدمات</button></div>`}`;
    bindPageActions();
  }
  function renderProfile() {
    const person = state.data.me;
    const history = state.data.pointsHistory;
    pageContent.innerHTML = `<section class="page-heading"><span class="eyebrow">مساحتك الخاصة</span><h1>حسابي</h1><p>عدّل الاسم التعريفي وتابع رصيدك.</p></section>
      <section class="profile-hero"><div class="profile-avatar">${person.photoUrl ? `<img src="${escapeHTML(person.photoUrl)}" alt="">` : escapeHTML(person.displayName.charAt(0) || '؟')}</div><div><strong>${escapeHTML(person.displayName)}</strong><span>${person.username ? '@' + escapeHTML(person.username) : 'حساب Telegram'}</span><small>ID: ${escapeHTML(person.telegramId)}</small></div><div class="profile-points"><span>النقاط</span><strong>${Number(person.points).toLocaleString('ar-SA')}</strong></div></section>
      <section class="form-card"><div class="section-heading"><div><span class="eyebrow">بيانات الملف</span><h2>تعديل الملف الشخصي</h2></div></div><form id="profileForm"><label>الاسم الظاهر<input name="displayName" required maxlength="50" minlength="2" value="${escapeHTML(person.displayName)}"></label><label>نبذة قصيرة <span class="optional">اختياري</span><textarea name="bio" maxlength="140" rows="3" placeholder="اكتب نبذة مختصرة">${escapeHTML(person.bio || '')}</textarea></label><label>اسم Telegram<input value="${person.username ? '@' + escapeHTML(person.username) : 'غير محدد'}" disabled></label><button class="primary-button" type="submit">حفظ التعديلات <span>←</span></button></form></section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">حركة الرصيد</span><h2>سجلّ النقاط</h2></div></div>${history.length ? `<div class="ledger-list">${history.map((entry) => `<div class="ledger-row"><span class="ledger-symbol ${entry.amount > 0 ? 'plus' : 'minus'}">${entry.amount > 0 ? '+' : '−'}</span><div><strong>${escapeHTML(entry.note)}</strong><small>${escapeHTML(formatDate(entry.createdAt))}</small></div><b class="${entry.amount > 0 ? 'positive' : 'negative'}">${entry.amount > 0 ? '+' : ''}${Number(entry.amount).toLocaleString('ar-SA')}</b></div>`).join('')}</div>` : `<div class="empty-card slim"><p>ما فيه حركات نقاط حتى الآن.</p></div>`}</section>`;
    const form = $('#profileForm');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submit = $('button[type="submit"]', form); submit.disabled = true;
      try {
        const payload = Object.fromEntries(new FormData(form).entries());
        await api('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
        await reloadData(); render(); showToast('تم حفظ ملفك الشخصي.');
      } catch (error) { showToast(error.message, true); submit.disabled = false; }
    });
  }
  function renderAdmin() {
    pageContent.innerHTML = `<section class="page-heading admin-heading"><span class="eyebrow">لوحة خاصة</span><h1>الإدارة</h1><p>للمعرّف الإداري المصرّح فقط.</p><div class="admin-metrics"><div><strong>${state.admin.pendingCount || 0}</strong><span>طلبات بانتظار المراجعة</span></div><div><strong>${state.admin.totalUsers || 0}</strong><span>مستخدمون</span></div><div><strong>${state.admin.services.filter((item) => item.enabled).length}</strong><span>خدمات مفعّلة</span></div></div></section>
      <div class="admin-tabs"><button data-admin-tab="orders" class="${state.adminTab === 'orders' ? 'selected' : ''}">الطلبات</button><button data-admin-tab="services" class="${state.adminTab === 'services' ? 'selected' : ''}">الخدمات</button><button data-admin-tab="points" class="${state.adminTab === 'points' ? 'selected' : ''}">النقاط</button></div>
      <div id="adminPanel">${state.adminTab === 'orders' ? adminOrdersPanel() : state.adminTab === 'services' ? adminServicesPanel() : adminPointsPanel()}</div>`;
    $$('[data-admin-tab]').forEach((button) => button.addEventListener('click', () => { state.adminTab = button.dataset.adminTab; renderAdmin(); }));
    $$('[data-order-status]').forEach((select) => select.addEventListener('change', async () => {
      try { await api(`/api/admin/orders/${encodeURIComponent(select.dataset.orderStatus)}`, { method: 'PATCH', body: JSON.stringify({ status: select.value }) }); await reloadAdmin(); renderAdmin(); showToast('تم تحديث حالة الطلب.'); }
      catch (error) { showToast(error.message, true); }
    }));
    $$('[data-toggle-service]').forEach((button) => button.addEventListener('click', async () => {
      const service = state.admin.services.find((item) => item.id === button.dataset.toggleService);
      try { await api(`/api/admin/services/${encodeURIComponent(service.id)}`, { method: 'PUT', body: JSON.stringify({ ...service, enabled: !service.enabled }) }); await reloadAdmin(); renderAdmin(); showToast(service.enabled ? 'تم إيقاف الخدمة.' : 'تم تفعيل الخدمة.'); }
      catch (error) { showToast(error.message, true); }
    }));
    $$('[data-edit-service]').forEach((form) => form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = $('button[type="submit"]', form); button.disabled = true;
      const service = state.admin.services.find((item) => item.id === form.dataset.editService);
      const payload = Object.fromEntries(new FormData(form).entries());
      try {
        await api(`/api/admin/services/${encodeURIComponent(service.id)}`, { method: 'PUT', body: JSON.stringify({ name: payload.name, category: payload.category, description: payload.description, enabled: service.enabled }) });
        await reloadAdmin(); renderAdmin(); showToast('تم حفظ تعديلات الخدمة.');
      } catch (error) { showToast(error.message, true); button.disabled = false; }
    }));
    const serviceForm = $('#adminServiceForm');
    if (serviceForm) serviceForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', serviceForm); button.disabled = true;
      try { await api('/api/admin/services', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(serviceForm).entries())) }); await reloadAdmin(); renderAdmin(); showToast('أُضيفت الخدمة إلى الكتالوج.'); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    const pointsForm = $('#adminPointsForm');
    if (pointsForm) pointsForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', pointsForm); button.disabled = true;
      const payload = Object.fromEntries(new FormData(pointsForm).entries()); payload.amount = Number(payload.amount);
      try { const result = await api('/api/admin/points', { method: 'POST', body: JSON.stringify(payload) }); await reloadAdmin(); await reloadData(); renderAdmin(); showToast(`تم تعديل الرصيد. أصبح ${Number(result.balance).toLocaleString('ar-SA')} نقطة.`); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
  }
  function adminOrdersPanel() {
    const orders = state.admin.orders;
    return `<section class="section-block admin-section"><div class="section-heading"><div><span class="eyebrow">كل الطلبات</span><h2>الواردة</h2></div></div>${orders.length ? `<div class="orders-list">${orders.map((order) => orderCard(order, true)).join('')}</div>` : `<div class="empty-card slim"><p>لا توجد طلبات مسجلة حتى الآن.</p></div>`}</section>`;
  }
  function adminServicesPanel() {
    return `<section class="form-card"><div class="form-title"><div><span class="eyebrow">إضافة إلى الكتالوج</span><h2>خدمة جديدة</h2></div></div><form id="adminServiceForm"><label>اسم الخدمة<input name="name" required maxlength="80" placeholder="مثال: خدمة تفاعل"></label><label>القسم<select name="category">${state.data.categories.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('')}</select></label><label>وصف مختصر<input name="description" maxlength="240" placeholder="التفاصيل التي تظهر للعميل"></label><button class="primary-button" type="submit">إضافة الخدمة <span>←</span></button></form></section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">إدارة الكتالوج</span><h2>الخدمات المضافة</h2></div></div>${state.admin.services.length ? `<div class="service-list">${state.admin.services.map((service) => `<article class="service-card admin-service"><div class="service-info"><div class="service-heading"><strong>${escapeHTML(service.name)}</strong><span class="tag">${escapeHTML(categoryName(service.category))}</span></div><p>${escapeHTML(service.description || 'بدون وصف')}</p><form class="admin-service-edit" data-edit-service="${escapeHTML(service.id)}"><label>اسم الخدمة<input name="name" required maxlength="80" value="${escapeHTML(service.name)}"></label><label>القسم<select name="category">${state.data.categories.map((item) => `<option value="${escapeHTML(item.id)}" ${item.id === service.category ? 'selected' : ''}>${escapeHTML(item.name)}</option>`).join('')}</select></label><label>الوصف<input name="description" maxlength="240" value="${escapeHTML(service.description || '')}"></label><button class="primary-button compact" type="submit">حفظ التعديلات <span>←</span></button></form></div><button class="toggle-button ${service.enabled ? '' : 'off'}" data-toggle-service="${escapeHTML(service.id)}">${service.enabled ? 'مفعّلة' : 'متوقفة'}</button></article>`).join('')}</div>` : `<div class="empty-card slim"><p>أضف أول خدمة من النموذج أعلاه.</p></div>`}</section>`;
  }
  function adminPointsPanel() {
    const users = state.admin.users;
    return `<section class="form-card"><div class="form-title"><div><span class="eyebrow">إدارة الأرصدة</span><h2>تعديل النقاط</h2></div></div><form id="adminPointsForm"><label>Telegram ID للمستخدم<input name="telegramId" required inputmode="numeric" pattern="[0-9]+" placeholder="مثال: 123456789"></label><label>عدد النقاط <span class="optional">استخدم السالب للخصم</span><input name="amount" required type="number" step="1" min="-100000" max="100000" placeholder="مثال: 50 أو -20"></label><label>سبب التعديل<input name="note" required maxlength="120" placeholder="مثال: مكافأة ترحيبية"></label><button class="primary-button" type="submit">تحديث الرصيد <span>←</span></button></form></section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">آخر الحسابات</span><h2>المستخدمون</h2></div></div>${users.length ? `<div class="users-list">${users.map((user) => `<div class="user-row"><div><strong>${escapeHTML(user.displayName)}</strong><small>${escapeHTML(user.username ? '@' + user.username : 'بدون اسم مستخدم')} · ID ${escapeHTML(user.telegramId)}</small></div><b>${Number(user.points).toLocaleString('ar-SA')} نقطة</b></div>`).join('')}</div>` : `<div class="empty-card slim"><p>سيظهر المستخدمون بعد فتحهم للتطبيق.</p></div>`}</section>`;
  }
  function bindPageActions() {
    $$('[data-go]').forEach((button) => button.addEventListener('click', () => { setNav(button.dataset.go); render(); }));
    $$('[data-category]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.category; state.orderService = null; setNav('services'); render(); }));
    $('#closeOrder')?.addEventListener('click', () => { state.orderService = null; renderServices(); });
  }
  async function reloadData() { state.data = await api('/api/bootstrap'); }
  async function reloadAdmin() { state.admin = await api('/api/admin/dashboard'); }
  async function openPage(page) {
    if (page === 'admin') {
      try { if (!state.data.isAdmin) throw new Error('هذه الصفحة مخصصة للإدارة.'); state.admin = await api('/api/admin/dashboard'); }
      catch (error) { showToast(error.message, true); return; }
    }
    setNav(page); render();
  }
  $$('.nav-item').forEach((button) => button.addEventListener('click', () => openPage(button.dataset.page)));

  async function start() {
    state.initData = tg?.initData || '';
    if (!state.initData) {
      loadingState.classList.add('hidden');
      gateState.classList.remove('hidden');
      gateState.innerHTML = `<div class="gate-icon">✦</div><span class="eyebrow">SMM Hub</span><h1>افتح المنصة من Telegram</h1><p>هذا الرابط مخصص للعمل كتطبيق ويب داخل Telegram. اربط عنوان Render ببوتك من إعدادات Telegram Mini Apps، ثم افتح التطبيق من البوت.</p><div class="hint-box">بعد إعداد البوت، يلزم إضافة رمز البوت في Render حتى نتحقق من هوية المستخدم ونحمي لوحة الإدارة.</div>`;
      return;
    }
    try {
      await reloadData();
      render();
    } catch (error) {
      loadingState.classList.add('hidden');
      gateState.classList.remove('hidden');
      gateState.innerHTML = `<div class="gate-icon">!</div><span class="eyebrow">خطوة إعداد مطلوبة</span><h1>التطبيق جاهز، ويلزم ربط البوت</h1><p>${escapeHTML(error.message)}</p><div class="hint-box">أضف متغير <code>TELEGRAM_BOT_TOKEN</code> في إعدادات خدمة Render بعد اختيار البوت الذي سيستضيف Mini App. لن تُفتح بيانات المستخدمين أو الإدارة قبل تفعيل التحقق.</div>`;
    }
  }
  start();
})();
