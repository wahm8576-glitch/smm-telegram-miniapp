(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const i18n = {
    ar: {
      brand_subtitle: 'منصة الخدمات الذكية', loading: 'نجهّز مساحتك…', nav_home: 'الرئيسية', nav_services: 'الخدمات', nav_tasks: 'المهام', nav_orders: 'طلباتي', nav_profile: 'حسابي', nav_admin: 'الإدارة',
      home_eyebrow: 'مساحتك الرقمية', welcome: 'أهلًا، {name}', home_desc: 'تابع رصيدك وطلباتك ومهامك من مكان واحد.', balance: 'رصيدك الحالي', points: 'نقطة', add_balance: 'شحن الرصيد', quick_stats: 'ملخص حسابك', orders: 'الطلبات', tasks: 'المهام', invites: 'الدعوات', completed: 'مكتمل', pending: 'قيد المراجعة', go_services: 'اطلب خدمة', all_services: 'عرض الخدمات', latest_order: 'آخر طلب', no_orders: 'ما عندك طلبات حتى الآن', explore_services: 'استعرض الخدمة المتاحة', available_service: 'الخدمة المتاحة الآن', featured: 'الخدمة المفعّلة', other_services: 'خدمات أخرى', coming_soon: 'غير متاحة حاليًا', unavailable_desc: 'سيتم تفعيل خدمات أخرى لاحقًا من لوحة الإدارة.',
      services_title: 'الخدمات', services_desc: 'الخدمة المتاحة حاليًا: إعجابات تعليقات تيك توك.', tik_comment_title: 'إعجابات على تعليقات تيك توك', provider_connected: 'إعدادات المزوّد مكتملة', provider_missing: 'بانتظار إعداد المزوّد', price_unset: 'لم يحدد السعر بعد', rate: 'لكل 1,000', service_unconfigured_note: 'يلزم على الإدارة ضبط السعر وربط المزوّد ومعرّف الخدمة قبل قبول الطلبات.', service_manual_note: 'الطلبات تصل إلى الإدارة للمراجعة؛ الإرسال الآلي للمزوّد غير مفعّل حتى اعتماد تفاصيل الربط.', order_now: 'إنشاء طلب', order_form: 'طلب جديد', target_link: 'رابط تعليق تيك توك', target_hint: 'ألصق رابط التعليق المحدد، وليس رابط الحساب فقط.', quantity: 'الكمية', expected_cost: 'التكلفة التقديرية', submit_order: 'إرسال الطلب', cancel: 'إلغاء', order_created: 'تم إرسال الطلب للإدارة للمراجعة.',
      tasks_title: 'المهام والمكافآت', tasks_desc: 'أكمل المهام وأرسل الإثبات لتحصل على النقاط بعد مراجعة الإدارة.', task_follow: 'متابعة قناة', task_social: 'مهمة تواصل اجتماعي', reward: 'المكافأة', open_task: 'فتح المهمة', proof: 'رابط أو وصف الإثبات', submit_proof: 'إرسال للمراجعة', task_pending: 'قيد مراجعة الإثبات', task_approved: 'تم اعتماد المهمة', task_rejected: 'لم تُعتمد — يمكنك إرسال إثبات جديد', no_tasks: 'لا توجد مهام متاحة الآن', task_sent: 'وصل إثبات المهمة للإدارة.',
      orders_title: 'طلباتي', orders_desc: 'سجل الطلبات وحالاتها الحالية.', order_num: 'طلب', order_service: 'الخدمة', qty: 'الكمية', target: 'الرابط', cost: 'التكلفة', status_pending: 'قيد المراجعة', status_processing: 'قيد التنفيذ', status_completed: 'مكتمل', status_rejected: 'مرفوض', rejected_refund: 'تمت إعادة النقاط إلى رصيدك.', no_orders_desc: 'ستظهر طلباتك هنا بعد إرسالها.',
      profile_title: 'ملفي الشخصي', profile_desc: 'بياناتك، إحصائياتك، رصيدك وسجلّك.', profile_data: 'الملف الشخصي', display_name: 'الاسم الظاهر', bio: 'نبذة مختصرة', optional: 'اختياري', telegram_user: 'اسم Telegram', save_profile: 'حفظ التعديلات', profile_saved: 'تم حفظ الملف الشخصي.', account_stats: 'إحصائيات الحساب', completed_orders: 'طلبات مكتملة', pending_orders: 'طلبات مفتوحة', approved_tasks: 'مهام معتمدة', points_earned: 'نقاط مكتسبة', referral_title: 'رابط الدعوة', referral_desc: 'شارك رابطك؛ تُسجل الإحالة عند فتح التطبيق عبر رابط البوت الداعم للإحالات.', copy_link: 'نسخ الرابط', copied: 'تم نسخ رابط الدعوة.', referral_count: 'دعوة', points_history: 'حركة الرصيد', no_points: 'لا توجد حركات رصيد بعد.',
      topup_title: 'شحن عبر Telegram Stars', topup_desc: 'اختر الباقة. تُضاف النقاط بعد تأكيد الدفع من Telegram.', no_packages: 'لا توجد باقات مفعّلة الآن.', stars: 'Stars', topup_status_pending: 'بانتظار الدفع', topup_status_paid: 'مدفوعة', topup_status_failed: 'تعذر إنشاء الفاتورة', topup_history: 'سجل الشحن', package_title: 'الباقة', package_points: 'النقاط', purchase: 'متابعة الدفع', payment_paid: 'تأكد الدفع؛ جارٍ تحديث الرصيد.', payment_cancelled: 'تم إلغاء عملية الدفع.', topup_not_ready: 'شحن Stars متوقف حاليًا. يلزم إعداد البوت وتفعيل TELEGRAM_STARS_ENABLED وربط webhook يستقبل pre_checkout_query وsuccessful_payment ويتحقق من TELEGRAM_WEBHOOK_SECRET.',
      admin_title: 'لوحة الإدارة', admin_desc: 'إدارة الخدمة والطلبات والمهام والرصيد.', tab_orders: 'الطلبات', tab_service: 'الخدمة', tab_tasks: 'المهام', tab_settings: 'الإعدادات', tab_points: 'الأرصدة', metric_users: 'المستخدمون', metric_orders: 'طلبات معلقة', metric_task_submissions: 'إثباتات معلقة', metric_services: 'الخدمة المفعّلة', change_status: 'تحديث الحالة', service_settings: 'ضبط الخدمة الوحيدة المفعّلة', service_name: 'اسم الخدمة', service_description: 'الوصف', provider_service_id: 'معرّف الخدمة لدى المزوّد', price_1000: 'النقاط لكل 1,000 وحدة', min_quantity: 'أقل كمية', max_quantity: 'أعلى كمية', enabled: 'مفعّلة', save_service: 'حفظ إعدادات الخدمة', service_saved: 'تم حفظ إعدادات الخدمة.', provider_setup: 'ربط مزوّد SMM', provider_url: 'رابط API للمزوّد', provider_key: 'مفتاح API', keep_key: 'اتركه فارغًا للإبقاء على المفتاح الحالي', encryption_ready: 'تشفير الخادم جاهز', encryption_missing: 'يلزم إعداد مفتاح تشفير الخادم قبل حفظ API key', key_saved: 'تم حفظ إعدادات المزوّد بشكل آمن.', key_configured: 'المفتاح محفوظ على الخادم', key_not_configured: 'لا يوجد مفتاح محفوظ', save_provider: 'حفظ إعدادات الربط', provider_not_live: 'لن تُرسل طلبات إلى المزوّد في هذه النسخة. يلزم تزويد رابط API ومفتاحه ومعرّف الخدمة، ثم اعتماد بروتوكول المزوّد واختباره قبل أي إرسال آلي.', add_task: 'إضافة مهمة', task_type: 'نوع المهمة', channel_task: 'متابعة قناة', social_task: 'حساب تواصل اجتماعي', task_title: 'عنوان المهمة', task_description: 'تعليمات للمستخدم', task_url: 'رابط القناة أو الحساب', task_reward: 'مكافأة النقاط', create_task: 'إنشاء المهمة', save_task: 'حفظ المهمة', task_created: 'تمت إضافة المهمة.', submissions: 'إثباتات المستخدمين', approve: 'اعتماد', reject: 'رفض', user: 'المستخدم', review_note: 'ملاحظة المراجعة', no_submissions: 'لا توجد إثباتات بانتظار المراجعة.', topup_packages: 'باقات شحن Stars', package_name: 'اسم الباقة', package_stars: 'قيمة Stars', package_points_admin: 'النقاط المضافة', add_package: 'إضافة باقة', package_created: 'تمت إضافة باقة الشحن.', provider_section: 'إعداد المزوّد', storage_warning: 'تنبيه التخزين: على Render Free، ملفات JSON المحلية مؤقتة وقد تُفقد عند إعادة التشغيل أو النشر. يلزم تخزين دائم قبل الاعتماد على بيانات حقيقية.', stars_webhook_warning: 'تتطلب Telegram Stars إعداد webhook للبوت ليستقبل pre_checkout_query وsuccessful_payment، وضبط TELEGRAM_WEBHOOK_SECRET وTELEGRAM_STARS_ENABLED. لا تغيّر webhook قائمًا قبل التحقق من إعداداته الحالية.', admin_points: 'تعديل رصيد مستخدم', telegram_id: 'Telegram ID', points_amount: 'عدد النقاط (السالب للخصم)', adjustment_reason: 'سبب التعديل', adjust: 'تحديث الرصيد', users: 'المستخدمون',
      empty: 'لا توجد بيانات للعرض الآن.', back: 'عودة', gate_title: 'افتح SMM WAHM من Telegram', gate_desc: 'هذه المنصة تعمل كتطبيق ويب داخل Telegram. افتحها من البوت المرتبط لإتمام التحقق الآمن.', gate_setup: 'يلزم إعداد TELEGRAM_BOT_TOKEN في بيئة الخادم قبل استخدام الحسابات ولوحة الإدارة.', admin_only: 'هذه الصفحة مخصصة للإدارة.', error_generic: 'تعذر إتمام الطلب.',
    },
    en: {
      brand_subtitle: 'Your social growth workspace', loading: 'Preparing your workspace…', nav_home: 'Home', nav_services: 'Services', nav_tasks: 'Tasks', nav_orders: 'Orders', nav_profile: 'Profile', nav_admin: 'Admin',
      home_eyebrow: 'Your digital workspace', welcome: 'Welcome, {name}', home_desc: 'Track your balance, orders, and tasks in one place.', balance: 'Available balance', points: 'points', add_balance: 'Top up', quick_stats: 'Account overview', orders: 'Orders', tasks: 'Tasks', invites: 'Invites', completed: 'Completed', pending: 'In review', go_services: 'Place an order', all_services: 'View services', latest_order: 'Latest order', no_orders: 'No orders yet', explore_services: 'Browse the available service', available_service: 'Available service', featured: 'Active service', other_services: 'Other services', coming_soon: 'Currently unavailable', unavailable_desc: 'More services can be enabled later from the admin panel.',
      services_title: 'Services', services_desc: 'Currently available: likes on TikTok comments.', tik_comment_title: 'TikTok comment likes', provider_connected: 'Provider settings complete', provider_missing: 'Provider setup required', price_unset: 'Price not set', rate: 'per 1,000', service_unconfigured_note: 'An admin must set the price, provider, and service ID before orders can be accepted.', service_manual_note: 'Orders are reviewed by the admin; automatic provider submission is not enabled until the provider API details are confirmed.', order_now: 'Create order', order_form: 'New order', target_link: 'TikTok comment URL', target_hint: 'Paste the specific comment link, not only the profile URL.', quantity: 'Quantity', expected_cost: 'Estimated cost', submit_order: 'Submit order', cancel: 'Cancel', order_created: 'Order submitted for admin review.',
      tasks_title: 'Tasks & rewards', tasks_desc: 'Complete tasks and submit proof to earn points after admin review.', task_follow: 'Follow a channel', task_social: 'Social account task', reward: 'Reward', open_task: 'Open task', proof: 'Proof URL or description', submit_proof: 'Submit for review', task_pending: 'Proof is under review', task_approved: 'Task approved', task_rejected: 'Not approved — you can resubmit proof', no_tasks: 'No tasks are available right now', task_sent: 'Task proof sent to the admin.',
      orders_title: 'My orders', orders_desc: 'Review your order history and current status.', order_num: 'Order', order_service: 'Service', qty: 'Quantity', target: 'Link', cost: 'Cost', status_pending: 'In review', status_processing: 'Processing', status_completed: 'Completed', status_rejected: 'Rejected', rejected_refund: 'Points were returned to your balance.', no_orders_desc: 'Orders will appear here after you submit one.',
      profile_title: 'My profile', profile_desc: 'Your details, statistics, balance, and activity.', profile_data: 'Profile details', display_name: 'Display name', bio: 'Short bio', optional: 'Optional', telegram_user: 'Telegram username', save_profile: 'Save changes', profile_saved: 'Profile saved.', account_stats: 'Account statistics', completed_orders: 'Completed orders', pending_orders: 'Open orders', approved_tasks: 'Approved tasks', points_earned: 'Points earned', referral_title: 'Invite link', referral_desc: 'Share your link. Referral attribution requires the bot to pass the referral parameter into the Mini App.', copy_link: 'Copy link', copied: 'Invite link copied.', referral_count: 'invites', points_history: 'Balance activity', no_points: 'No balance activity yet.',
      topup_title: 'Top up with Telegram Stars', topup_desc: 'Choose a package. Points are credited after Telegram confirms payment.', no_packages: 'No active packages right now.', stars: 'Stars', topup_status_pending: 'Awaiting payment', topup_status_paid: 'Paid', topup_status_failed: 'Invoice unavailable', topup_history: 'Top-up history', package_title: 'Package', package_points: 'points', purchase: 'Continue to payment', payment_paid: 'Payment confirmed; refreshing your balance.', payment_cancelled: 'Payment was cancelled.', topup_not_ready: 'Stars top-ups are currently disabled. Configure the bot, enable TELEGRAM_STARS_ENABLED, and connect a webhook that handles pre_checkout_query and successful_payment using TELEGRAM_WEBHOOK_SECRET.',
      admin_title: 'Admin panel', admin_desc: 'Manage the service, orders, tasks, and balances.', tab_orders: 'Orders', tab_service: 'Service', tab_tasks: 'Tasks', tab_settings: 'Settings', tab_points: 'Balances', metric_users: 'Users', metric_orders: 'Pending orders', metric_task_submissions: 'Pending proofs', metric_services: 'Active service', change_status: 'Update status', service_settings: 'Configure the single active service', service_name: 'Service name', service_description: 'Description', provider_service_id: 'Provider service ID', price_1000: 'Points per 1,000 units', min_quantity: 'Minimum quantity', max_quantity: 'Maximum quantity', enabled: 'Enabled', save_service: 'Save service settings', service_saved: 'Service settings saved.', provider_setup: 'Connect SMM provider', provider_url: 'Provider API URL', provider_key: 'API key', keep_key: 'Leave blank to keep the saved key', encryption_ready: 'Server encryption is ready', encryption_missing: 'Configure the server encryption secret before saving an API key', key_saved: 'Provider settings saved securely.', key_configured: 'Key is stored server-side', key_not_configured: 'No key stored', save_provider: 'Save connection settings', provider_not_live: 'This build does not send orders to the provider. Supply the API URL, key, and service ID, then confirm and test the provider protocol before enabling any automatic submission.', add_task: 'Add task', task_type: 'Task type', channel_task: 'Follow a channel', social_task: 'Social account', task_title: 'Task title', task_description: 'Instructions for users', task_url: 'Channel or account URL', task_reward: 'Reward points', create_task: 'Create task', save_task: 'Save task', task_created: 'Task added.', submissions: 'User submissions', approve: 'Approve', reject: 'Reject', user: 'User', review_note: 'Review note', no_submissions: 'No proofs awaiting review.', topup_packages: 'Telegram Stars packages', package_name: 'Package name', package_stars: 'Stars amount', package_points_admin: 'Points credited', add_package: 'Add package', package_created: 'Top-up package added.', provider_section: 'Provider settings', storage_warning: 'Storage warning: local JSON files on Render Free are temporary and may be lost on restart or deploy. Set up persistent storage before relying on real records.', stars_webhook_warning: 'Telegram Stars requires a bot webhook that handles pre_checkout_query and successful_payment, plus TELEGRAM_WEBHOOK_SECRET and TELEGRAM_STARS_ENABLED. Check the bot’s current webhook before changing it.', admin_points: 'Adjust user balance', telegram_id: 'Telegram ID', points_amount: 'Points (negative to deduct)', adjustment_reason: 'Reason', adjust: 'Update balance', users: 'Users',
      empty: 'Nothing to show yet.', back: 'Back', gate_title: 'Open SMM WAHM in Telegram', gate_desc: 'This Mini App runs inside Telegram. Open it from the connected bot to complete secure verification.', gate_setup: 'Set TELEGRAM_BOT_TOKEN in the server environment before enabling accounts and admin features.', admin_only: 'This page is admin-only.', error_generic: 'Unable to complete the request.',
    },
  };

  Object.assign(i18n.ar, {
    topup_desc: 'اختر باقة جاهزة أو اكتب عدد النقاط. يظهر سعر النجوم قبل فتح تأكيد الشراء في Telegram.',
    topup_custom_title: 'اشحن بالمبلغ الذي تختاره', topup_custom_desc: 'حدد النقاط المطلوبة وشاهد سعرها النهائي بالنجوم.',
    custom_points: 'كم نقطة تريد؟', custom_points_result: 'النقاط التي ستحصل عليها', custom_price: 'السعر النهائي',
    custom_rate: '{rate} نقطة لكل نجمة', custom_min: 'أقل شحن {min} نقاط. يُقرّب السعر للأعلى إلى نجمة كاملة.',
    topup_bonus: 'زيادة +{points} نقطة', purchase_custom: 'شراء هذا المبلغ', price_changed: 'تغيّر السعر قبل إنشاء الفاتورة. راجع السعر المحدّث ثم حاول مجددًا.',
    admin_points_per_star: 'نقاط الشحن المخصص لكل نجمة', save_topup_settings: 'حفظ معدل التحويل', topup_settings_saved: 'تم حفظ معدل التحويل.',
    storage_warning: 'حفظ الرصيد والطلبات يتم في Firestore. لم تُفعّل نسخ احتياطية مجدولة؛ تجنب حذف البيانات يدويًا.',
    stars_webhook_warning: 'لا تُفعّل الشحن قبل ضبط Webhook البوت والتحقق من pre_checkout_query وsuccessful_payment ومفتاح TELEGRAM_WEBHOOK_SECRET.',
  });
  Object.assign(i18n.en, {
    topup_desc: 'Choose a ready-made package or enter your points amount. The Stars price is shown before Telegram purchase confirmation.',
    topup_custom_title: 'Choose your own amount', topup_custom_desc: 'Enter the points you want and preview the final Stars price.',
    custom_points: 'How many points do you want?', custom_points_result: 'Points you will receive', custom_price: 'Final price',
    custom_rate: '{rate} points per Star', custom_min: 'Minimum {min} points. Star amounts are rounded up to a whole Star.',
    topup_bonus: 'Bonus +{points} points', purchase_custom: 'Buy this amount', price_changed: 'The price changed before the invoice was created. Review the updated amount and try again.',
    admin_points_per_star: 'Custom points per Star', save_topup_settings: 'Save conversion rate', topup_settings_saved: 'Conversion rate saved.',
    storage_warning: 'Balances and orders are stored in Firestore. Scheduled backups are not enabled; avoid deleting data manually.',
    stars_webhook_warning: 'Do not enable top-ups until the bot webhook and pre_checkout_query, successful_payment, and TELEGRAM_WEBHOOK_SECRET have been verified.',
  });
  Object.assign(i18n.ar, {
    tasks_desc: 'أكمل المهام بحسب تعليماتها. مكافأة الاختصار لا تُصرف إلا بعد تأكيد Telegram، وقد لا يصل التأكيد في بعض الأجهزة.',
    task_home_screen: 'اختصار الشاشة الرئيسية', home_screen_add: 'أضف إلى الشاشة الرئيسية',
    home_screen_title: 'إضافة SMM WAHM إلى الشاشة الرئيسية', home_screen_desc: 'أنشئ اختصارًا للتطبيق. تُمنح المكافأة مرة واحدة فقط بعد تأكيد Telegram.',
    home_screen_unsupported: 'نسخة Telegram لديك لا تدعم فحص أو إضافة اختصار الشاشة الرئيسية؛ لم تُمنح نقاط.',
    home_screen_unknown: 'تعذر على Telegram تحديد حالة الاختصار؛ لم تُمنح نقاط. حدّث Telegram أو جرّب لاحقًا.',
    home_screen_already: 'يبدو أن الاختصار موجود مسبقًا. المكافأة مرة واحدة فقط ولا تُصرف بعد إضافة سابقة.',
    home_screen_wait: 'إذا أظهر Telegram أن الاختصار غير موجود، أضفه من نافذته. تعتمد المكافأة على حدث homeScreenAdded الذي يصل للجهاز، وقد لا ترسله بعض الأجهزة. الحدث غير موقّع للخادم ويمكن تزويره من مستخدم متقدم، لكن المكافأة تُصرف مرة واحدة لكل حساب.',
    home_screen_waiting: 'بانتظار تأكيد Telegram لإضافة الاختصار…',
    home_screen_no_event: 'لم يصل تأكيد Telegram، لذلك لم تُمنح نقاط. قد لا تُرسل بعض الأجهزة حدث التأكيد.',
    home_screen_awarded: 'أكد Telegram إضافة الاختصار؛ أُضيفت {points} نقطة إلى رصيدك.',
    home_screen_duplicate: 'سبق صرف مكافأة الاختصار لهذا الحساب.',
    home_screen_error: 'تعذر حفظ المكافأة في Firestore؛ لم يتم تأكيدها. تواصل مع الإدارة قبل المحاولة مجددًا.',
    home_screen_admin_note: 'مهمة نظام تلقائية: العنوان والتعليمات ثابتة. يمكنك تعديل المكافأة وتفعيل المهمة أو إيقافها.',
  });
  Object.assign(i18n.en, {
    tasks_desc: 'Complete each task as instructed. The shortcut reward is granted only after Telegram confirms it, and some devices may not send that confirmation.',
    task_home_screen: 'Home-screen shortcut', home_screen_add: 'Add to home screen',
    home_screen_title: 'Add SMM WAHM to your home screen', home_screen_desc: 'Create an app shortcut. The reward is granted once, after Telegram confirms it.',
    home_screen_unsupported: 'Your Telegram version does not support checking or adding a home-screen shortcut. No points were awarded.',
    home_screen_unknown: 'Telegram could not determine the shortcut status. No points were awarded. Update Telegram or try again later.',
    home_screen_already: 'The shortcut appears to already exist. This reward is one-time and is not granted for a previous addition.',
    home_screen_wait: 'If Telegram reports that the shortcut is missing, add it from its prompt. The reward depends on the homeScreenAdded event received by the device, which some devices may not send. The event is not signed for server verification and an advanced user can spoof it, but the reward is limited to once per account.',
    home_screen_waiting: 'Waiting for Telegram to confirm the shortcut…',
    home_screen_no_event: 'Telegram did not send confirmation, so no points were awarded. Some devices may omit the confirmation event.',
    home_screen_awarded: 'Telegram confirmed the shortcut; {points} points were added to your balance.',
    home_screen_duplicate: 'The shortcut reward was already granted to this account.',
    home_screen_error: 'Firestore could not save the reward, so it was not confirmed. Contact the admin before trying again.',
    home_screen_admin_note: 'Automatic system task: title and instructions are fixed. You can change the reward and enable or disable the task.',
  });

  const state = { initData: '', data: null, page: 'home', category: 'all', orderService: null, admin: null, adminTab: 'orders', language: 'ar', theme: 'light', homeScreenPending: false };
  Object.assign(i18n.ar, {
    home_screen_unsupported: 'Telegram على هذه المنصة لا يدعم واجهة الاختصار. لم تُمنح نقاط؛ حدّث Telegram وافتح التطبيق من داخله، واتبع إرشادات جهازك أدناه.',
    home_screen_unknown_trying: 'Telegram يدعم الإضافة لكنه لا يستطيع تحديد إن كان الاختصار موجودًا. سنحاول فتح نافذة الإضافة؛ لا تُمنح النقاط إلا بعد حدث التأكيد.',
    home_screen_fallback_ios: 'iPhone أو iPad: افتح المهمة من تطبيق Telegram الرسمي وحدّثه إلى أحدث إصدار، ثم جرّب زر الإضافة. إذا بقيت الحالة unsupported فلا تدعم هذه النسخة أو المنصة الإضافة؛ لا يمكن اعتماد إضافة يدوية للمكافأة.',
    home_screen_fallback_android: 'Android: افتح المهمة من تطبيق Telegram الرسمي، لا من متصفح خارجي، وحدّثه إلى أحدث إصدار ثم جرّب زر الإضافة. إذا بقيت الحالة unsupported فلا تدعم هذه النسخة أو المنصة الإضافة؛ لا يمكن اعتماد إضافة يدوية للمكافأة.',
    home_screen_fallback_desktop: 'سطح المكتب أو Telegram Web: اختصارات Mini Apps موجّهة أساسًا للشاشة الرئيسية على الهاتف. افتح المهمة من تطبيق Telegram على iPhone أو Android؛ اختصار المتصفح لا يرسل تأكيد Telegram ولا يمنح نقاطًا.',
    home_screen_fallback_other: 'استخدم أحدث تطبيق Telegram الرسمي على هاتف iOS أو Android وافتح المهمة من داخله. لا تُمنح النقاط إلا مع حدث homeScreenAdded؛ اختصار المتصفح ليس بديلًا للتأكيد.',
    home_screen_wait: 'عند الحالة missed أو unknown سنحاول أداة الإضافة الرسمية. قد لا يصل حدث homeScreenAdded حتى بعد نجاح الإضافة. الدعم يختلف حسب إصدار Telegram والمنصة؛ والحدث غير موقّع للخادم ويمكن لمستخدم متقدم تزويره مرة واحدة لكل حساب.',
    home_screen_no_event: 'لم يصل تأكيد Telegram خلال المهلة، لذلك لم تُمنح نقاط. قد لا ترسل بعض الأجهزة الحدث حتى إذا أُضيف الاختصار.',
  });
  Object.assign(i18n.en, {
    home_screen_unsupported: 'This Telegram client/platform reports home-screen shortcuts as unsupported. No points were awarded. Update Telegram, open the Mini App inside it, and follow the device guidance below.',
    home_screen_unknown_trying: 'Telegram supports shortcuts but cannot tell whether one already exists. We will try the add prompt; points are granted only after Telegram sends its confirmation event.',
    home_screen_fallback_ios: 'iPhone or iPad: open this task in the official Telegram app, update Telegram to the latest version, then try the add button. If it still reports unsupported, this client/platform does not expose the feature; manual installation cannot qualify for the reward.',
    home_screen_fallback_android: 'Android: open this task in the official Telegram app, not an external browser, update Telegram to the latest version, then try the add button. If it still reports unsupported, this client/platform does not expose the feature; manual installation cannot qualify for the reward.',
    home_screen_fallback_desktop: 'Desktop or Telegram Web: Mini App shortcuts are primarily for mobile home screens. Open this task in Telegram on iPhone or Android; a browser shortcut does not send Telegram confirmation and cannot earn points.',
    home_screen_fallback_other: 'Use the latest official Telegram app on an iOS or Android phone and open the task inside it. Points require the homeScreenAdded event; a browser shortcut is not a substitute for Telegram confirmation.',
    home_screen_wait: 'For missed or unknown status, we will try Telegram’s official add flow. The homeScreenAdded event may not arrive even if the shortcut is added. Support varies by Telegram version and platform; the event is not signed for the server and an advanced user could spoof it once per account.',
    home_screen_no_event: 'Telegram did not send confirmation before the timeout, so no points were awarded. Some devices may omit the event even if the shortcut was added.',
  });
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const pageContent = $('#pageContent');
  const loadingState = $('#loadingState');
  const gateState = $('#gateState');
  const bottomNav = $('#bottomNav');
  const toastBox = $('#toast');

  if (tg) { tg.ready(); tg.expand(); }
  try { state.language = localStorage.getItem('smmwahm-language') === 'en' ? 'en' : 'ar'; state.theme = localStorage.getItem('smmwahm-theme') === 'dark' ? 'dark' : 'light'; } catch (_) { /* local storage may be unavailable */ }

  function t(key, vars = {}) {
    let value = i18n[state.language][key] || i18n.ar[key] || key;
    for (const [name, replacement] of Object.entries(vars)) value = value.replaceAll(`{${name}}`, String(replacement));
    return value;
  }
  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  const iconPaths = {
    orders: '<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h8"/>',
    tasks: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 4.5h6M8 12l2.3 2.3L16 9"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8"/>',
    referral: '<path d="M7 17 17 7M7 7h10v10"/><circle cx="6" cy="18" r="2"/>',
    spark: '<path d="m12 3 2.15 6.85L21 12l-6.85 2.15L12 21l-2.15-6.85L3 12l6.85-2.15L12 3Z"/>',
    heart: '<path d="M20.8 8.8c0 5.3-8.8 11-8.8 11s-8.8-5.7-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8Z"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>',
  };
  function icon(name) {
    return `<svg class="icon ${name === 'arrow' ? 'icon-arrow' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.spark}</svg>`;
  }
  function lang(ar, en) { return state.language === 'ar' ? ar : en; }
  function num(value) { return Number(value || 0).toLocaleString(state.language === 'ar' ? 'ar-SA' : 'en-US'); }
  function formatDate(value) {
    if (!value) return '—';
    try { return new Intl.DateTimeFormat(state.language === 'ar' ? 'ar-SA' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
    catch (_) { return '—'; }
  }
  function statusLabel(status) {
    return ({ pending: t('status_pending'), processing: t('status_processing'), completed: t('status_completed'), rejected: t('status_rejected') })[status] || status;
  }
  function showToast(message, error = false) {
    toastBox.textContent = message;
    toastBox.classList.toggle('error', error);
    toastBox.classList.remove('hidden');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toastBox.classList.add('hidden'), 3400);
  }
  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `tma ${state.initData}`, ...(options.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || t('error_generic'));
    return payload;
  }
  function setAvatar() {
    const avatar = $('#headerAvatar');
    const person = state.data?.me;
    if (person?.photoUrl) avatar.innerHTML = `<img src="${escapeHTML(person.photoUrl)}" alt="">`;
    else avatar.textContent = (person?.displayName || 'W').trim().charAt(0) || 'W';
  }
  function applyPreferences() {
    const root = document.documentElement;
    root.lang = state.language;
    root.dir = state.language === 'ar' ? 'rtl' : 'ltr';
    root.dataset.theme = state.theme;
    document.body.classList.toggle('english', state.language === 'en');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.theme === 'dark' ? '#060914' : '#edf2fa');
    $('#langToggle').textContent = state.language === 'ar' ? 'EN' : 'عربي';
    $('#themeIcon').textContent = state.theme === 'dark' ? '☼' : '☾';
    try { localStorage.setItem('smmwahm-language', state.language); localStorage.setItem('smmwahm-theme', state.theme); } catch (_) { /* ignore */ }
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $('#bottomNav').setAttribute('aria-label', state.language === 'ar' ? 'التنقل الرئيسي' : 'Main navigation');
    $('#themeToggle').setAttribute('aria-label', state.language === 'ar' ? 'تغيير المظهر' : 'Toggle theme');
    $('#langToggle').setAttribute('aria-label', state.language === 'ar' ? 'تغيير اللغة' : 'Change language');
  }
  function setNav(page) {
    state.page = page;
    $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.page === page));
  }
  function render() {
    if (!state.data) return;
    loadingState.classList.add('hidden');
    gateState.classList.add('hidden');
    pageContent.classList.remove('hidden');
    bottomNav.classList.remove('hidden');
    $('#adminNav').classList.toggle('hidden', !state.data.isAdmin);
    setAvatar();
    applyPreferences();
    if (state.page === 'home') renderHome();
    else if (state.page === 'services') renderServices();
    else if (state.page === 'tasks') renderTasks();
    else if (state.page === 'orders') renderOrders();
    else if (state.page === 'profile') renderProfile();
    else if (state.page === 'admin' && state.data.isAdmin) renderAdmin();
    else { state.page = 'home'; renderHome(); }
  }
  function orderCard(order, admin = false) {
    return `<article class="order-card">
      <div class="order-card-head"><span class="order-number">${escapeHTML(t('order_num'))} #${escapeHTML(String(order.id).slice(-8).toUpperCase())}</span><span class="status-badge status-${escapeHTML(order.status)}">${escapeHTML(statusLabel(order.status))}</span></div>
      <div class="order-details"><span>${escapeHTML(order.serviceName || t('tik_comment_title'))}</span><span>${escapeHTML(t('qty'))}: ${num(order.quantity)}</span></div>
      ${admin ? `<div class="order-user">${escapeHTML(order.displayName || order.userId)} · ID ${escapeHTML(order.userId)}</div>` : ''}
      <div class="order-target"><span>${escapeHTML(t('target'))}</span><a href="${escapeHTML(order.target)}" target="_blank" rel="noopener noreferrer">${escapeHTML(order.target)}</a></div>
      <div class="order-footer"><span>${escapeHTML(t('cost'))}: <b>${num(order.costPoints)} ${escapeHTML(t('points'))}</b></span><time>${escapeHTML(formatDate(order.createdAt))}</time></div>
      ${admin ? `<label class="admin-select-label">${escapeHTML(t('change_status'))}<select data-order-status="${escapeHTML(order.id)}"><option value="pending" ${order.status === 'pending' ? 'selected' : ''}>${escapeHTML(t('status_pending'))}</option><option value="processing" ${order.status === 'processing' ? 'selected' : ''}>${escapeHTML(t('status_processing'))}</option><option value="completed" ${order.status === 'completed' ? 'selected' : ''}>${escapeHTML(t('status_completed'))}</option><option value="rejected" ${order.status === 'rejected' ? 'selected' : ''}>${escapeHTML(t('status_rejected'))}</option></select></label>` : ''}
      ${order.refundedAt ? `<div class="refund-note">${escapeHTML(t('rejected_refund'))}</div>` : ''}
    </article>`;
  }
  function statCard(label, value, iconName, accent = '') {
    return `<div class="stat-card ${accent}"><span class="stat-icon">${icon(iconName)}</span><div><strong>${num(value)}</strong><small>${escapeHTML(label)}</small></div></div>`;
  }
  function serviceCard(service, compact = false) {
    const priced = Number(service.pricePointsPerThousand || 0) > 0;
    return `<article class="service-card ${compact ? 'compact-card' : ''}">
      <div class="service-icon">${icon('heart')}</div>
      <div class="service-info"><div class="service-heading"><strong>${escapeHTML(service.name)}</strong><span class="tag">TikTok</span></div>
        <p>${escapeHTML(service.description || t('tik_comment_title'))}</p>
        <div class="service-meta"><span class="service-state waiting">${escapeHTML(service.configured ? lang('إعدادات الربط محفوظة — الإرسال الآلي غير مفعّل', 'Settings saved — automatic submission is disabled') : t('provider_missing'))}</span>${priced ? `<span>${num(service.pricePointsPerThousand)} ${escapeHTML(t('points'))} / 1,000</span>` : `<span class="price-unset">${escapeHTML(t('price_unset'))}</span>`}</div>
      </div>
      <button class="arrow-button" data-order-service="${escapeHTML(service.id)}" ${!priced ? 'disabled' : ''} aria-label="${escapeHTML(t('order_now'))}">${icon('arrow')}</button>
    </article>`;
  }
  function renderHome() {
    const person = state.data.me;
    const stats = person.stats || {};
    const latest = state.data.orders[0];
    pageContent.innerHTML = `
      <section class="hero-card">
        <div class="hero-glow glow-one"></div><div class="hero-glow glow-two"></div>
        <div class="hero-layout">
          <div class="hero-copy">
            <div class="hero-top"><span class="eyebrow">${escapeHTML(t('home_eyebrow'))}</span><h1>${escapeHTML(lang('أهلًا،', 'Welcome,'))} <span class="hero-name">${escapeHTML(person.displayName)}</span></h1><p>${escapeHTML(t('home_desc'))}</p></div>
            <div class="hero-meta"><span><i></i>${escapeHTML(lang('حسابك وطلباتك ومهامك في مكان واحد', 'Your account, orders, and tasks in one place'))}</span></div>
            <div class="balance-card"><div><span>${escapeHTML(t('balance'))}</span><strong>${num(person.points)} <small>${escapeHTML(t('points'))}</small></strong></div><button class="balance-action" data-go="profile">${icon('plus')} <span>${escapeHTML(t('add_balance'))}</span></button></div>
          </div>
          <div class="hero-visual" aria-hidden="true"><span class="hero-orbit"></span><span class="hero-orbit second"></span><span class="hero-planet">W</span><i class="hero-satellite"></i><span class="hero-visual-label">SMM · WAHM</span></div>
        </div>
      </section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('quick_stats'))}</span><h2>${escapeHTML(t('quick_stats'))}</h2></div><button class="text-button" data-go="profile">${escapeHTML(t('profile_title'))}${icon('arrow')}</button></div>
        <div class="stats-grid">${statCard(t('orders'), stats.totalOrders, 'orders')}${statCard(t('tasks'), stats.approvedTasks, 'tasks', 'mint')}${statCard(t('invites'), stats.referrals, 'referral', 'violet')}</div>
      </section>
      <div class="home-grid">
        <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('available_service'))}</span><h2>${escapeHTML(t('tik_comment_title'))}</h2></div><button class="text-button" data-go="services">${escapeHTML(t('all_services'))}${icon('arrow')}</button></div>
          ${state.data.services.length ? `<div class="service-list">${state.data.services.map((service) => serviceCard(service, true)).join('')}</div>` : `<div class="empty-card"><span class="empty-icon">${icon('spark')}</span><strong>${escapeHTML(t('coming_soon'))}</strong><p>${escapeHTML(t('unavailable_desc'))}</p></div>`}
        </section>
        <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('latest_order'))}</span><h2>${escapeHTML(t('orders'))}</h2></div><button class="text-button" data-go="orders">${escapeHTML(t('orders_title'))}${icon('arrow')}</button></div>
          ${latest ? orderCard(latest) : `<div class="empty-card slim"><p>${escapeHTML(t('no_orders'))}</p><button class="primary-button compact" data-go="services">${escapeHTML(t('explore_services'))}${icon('arrow')}</button></div>`}
        </section>
      </div>`;
    bindPageActions();
  }
  function renderServices() {
    const services = state.data.services;
    const selected = state.orderService && services.find((item) => item.id === state.orderService);
    pageContent.innerHTML = `<section class="page-heading"><span class="eyebrow">${escapeHTML(t('featured'))}</span><h1>${escapeHTML(t('services_title'))}</h1><p>${escapeHTML(t('services_desc'))}</p></section>
      ${selected ? orderForm(selected) : ''}
      ${services.length ? `<div class="service-list">${services.map((service) => serviceCard(service)).join('')}</div>` : `<div class="empty-card"><span class="empty-icon">${icon('spark')}</span><strong>${escapeHTML(t('coming_soon'))}</strong><p>${escapeHTML(t('unavailable_desc'))}</p></div>`}
      <section class="section-block unavailable-section"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('other_services'))}</span><h2>${escapeHTML(t('coming_soon'))}</h2></div></div><div class="unavailable-card"><span class="unavailable-icon">${icon('spark')}</span><div><strong>${escapeHTML(t('coming_soon'))}</strong><p>${escapeHTML(t('unavailable_desc'))}</p></div><span class="soon-pill">${escapeHTML(t('coming_soon'))}</span></div></section>
      <p class="fine-print">${escapeHTML(t('service_manual_note'))}</p>`;
    $$('[data-order-service]').forEach((button) => button.addEventListener('click', () => {
      if (button.disabled) return;
      state.orderService = button.dataset.orderService;
      renderServices();
      document.querySelector('.order-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
    $('#closeOrder')?.addEventListener('click', () => { state.orderService = null; renderServices(); });
    const form = $('#newOrderForm');
    if (form) {
      const quantity = $('[name="quantity"]', form);
      quantity.addEventListener('input', () => updateEstimate(selected, quantity.value));
      form.addEventListener('submit', submitOrder);
    }
    bindPageActions();
  }
  function updateEstimate(service, quantity) {
    const amount = Number(quantity || 0);
    const price = Number(service.pricePointsPerThousand || 0);
    const estimate = price > 0 && amount > 0 ? Math.max(1, Math.ceil(amount * price / 1000)) : 0;
    const target = $('#estimatedCost');
    if (target) target.textContent = `${num(estimate)} ${t('points')}`;
  }
  function orderForm(service) {
    const priced = Number(service.pricePointsPerThousand || 0) > 0;
    const configured = Boolean(service.configured);
    return `<section class="form-card order-form"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('order_form'))}</span><h2>${escapeHTML(service.name)}</h2></div><button type="button" class="close-button" id="closeOrder">×</button></div>
      <p class="form-help">${escapeHTML(t('target_hint'))}</p>
      ${!priced ? `<div class="hint-box warning-box">${escapeHTML(t('service_unconfigured_note'))}</div>` : ''}
      ${priced && !configured ? `<div class="hint-box">${escapeHTML(t('service_manual_note'))}</div>` : ''}
      <form id="newOrderForm"><input type="hidden" name="serviceId" value="${escapeHTML(service.id)}">
        <label>${escapeHTML(t('target_link'))}<input name="target" required type="url" inputmode="url" placeholder="https://www.tiktok.com/…" dir="ltr"></label>
        <label>${escapeHTML(t('quantity'))}<input name="quantity" required type="number" min="${Number(service.minQuantity)}" max="${Number(service.maxQuantity)}" value="${Math.max(1, Number(service.minQuantity))}" inputmode="numeric"></label>
        <div class="estimate-row"><span>${escapeHTML(t('expected_cost'))}</span><strong id="estimatedCost">${num(priced ? Math.max(1, Math.ceil(Number(service.minQuantity) * Number(service.pricePointsPerThousand) / 1000)) : 0)} ${escapeHTML(t('points'))}</strong></div>
        <button class="primary-button" type="submit" ${!priced ? 'disabled' : ''}>${escapeHTML(t('submit_order'))} ${icon('arrow')}</button>
      </form></section>`;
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
      setNav('orders'); render(); showToast(t('order_created'));
    } catch (error) { showToast(error.message, true); button.disabled = false; }
  }
  function renderOrders() {
    const orders = state.data.orders || [];
    pageContent.innerHTML = `<section class="page-heading"><span class="eyebrow">${escapeHTML(t('orders'))}</span><h1>${escapeHTML(t('orders_title'))}</h1><p>${escapeHTML(t('orders_desc'))}</p></section>
      ${orders.length ? `<div class="orders-list">${orders.map((order) => orderCard(order)).join('')}</div>` : `<div class="empty-card"><span class="empty-icon">${icon('orders')}</span><strong>${escapeHTML(t('no_orders'))}</strong><p>${escapeHTML(t('no_orders_desc'))}</p><button class="primary-button compact" data-go="services">${escapeHTML(t('explore_services'))}</button></div>`}`;
    bindPageActions();
  }
  function latestSubmission(taskId) {
    return (state.data.mySubmissions || []).filter((item) => item.taskId === taskId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  }
  function homeScreenFallbackKey() {
    const platform = String(tg?.platform || '').toLowerCase();
    const userAgent = String(navigator.userAgent || '').toLowerCase();
    if (platform === 'ios' || /iphone|ipad|ipod/.test(userAgent)) return 'home_screen_fallback_ios';
    if (platform === 'android' || /android/.test(userAgent)) return 'home_screen_fallback_android';
    if (['macos', 'tdesktop', 'weba', 'webk', 'web', 'windows', 'linux', 'unigram'].includes(platform) || !/mobile|iphone|ipad|android/.test(userAgent)) return 'home_screen_fallback_desktop';
    return 'home_screen_fallback_other';
  }
  function setHomeScreenHelp(message) {
    const help = $('[data-home-screen-help]');
    if (help) help.textContent = message;
  }
  function hasHomeScreenApi() {
    if (typeof tg?.checkHomeScreenStatus !== 'function' || typeof tg?.addToHomeScreen !== 'function' || typeof tg?.onEvent !== 'function' || typeof tg?.offEvent !== 'function') return false;
    if (typeof tg.isVersionAtLeast === 'function') {
      try { if (!tg.isVersionAtLeast('8.0')) return false; } catch (_) { /* use feature detection if version detection is unavailable */ }
    }
    return true;
  }
  function checkHomeScreenStatus() {
    return new Promise((resolve) => {
      if (!hasHomeScreenApi()) return resolve('unsupported');
      let settled = false;
      const finish = (status) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(['added', 'missed', 'unsupported', 'unknown'].includes(status) ? status : 'unknown');
      };
      const timer = setTimeout(() => finish('unknown'), 5000);
      try {
        const returned = tg.checkHomeScreenStatus((status) => finish(status));
        if (typeof returned === 'string') finish(returned);
      } catch (_) { finish('unknown'); }
    });
  }
  async function requestHomeScreenAdd(button) {
    if (state.homeScreenPending) return;
    if (!hasHomeScreenApi()) {
      setHomeScreenHelp(`${t('home_screen_unsupported')} ${t(homeScreenFallbackKey())}`);
      showToast(t('home_screen_unsupported'), true);
      return;
    }
    state.homeScreenPending = true;
    button.disabled = true;
    const status = await checkHomeScreenStatus();
    if (status !== 'missed' && status !== 'unknown') {
      state.homeScreenPending = false;
      button.disabled = false;
      const message = t(status === 'added' ? 'home_screen_already' : 'home_screen_unsupported');
      setHomeScreenHelp(`${message} ${t(homeScreenFallbackKey())}`);
      showToast(message, true);
      return;
    }
    if (status === 'unknown') {
      const message = t('home_screen_unknown_trying');
      setHomeScreenHelp(`${message} ${t(homeScreenFallbackKey())}`);
      showToast(message);
    }
    let received = false;
    let timeout;
    let listening = false;
    const stopListening = () => {
      clearTimeout(timeout);
      if (listening) {
        try { tg.offEvent('homeScreenAdded', onAdded); } catch (_) { /* cleanup must not block state reset */ }
        listening = false;
      }
      state.homeScreenPending = false;
      if (button.isConnected) button.disabled = false;
    };
    const onAdded = async () => {
      if (received) return;
      received = true;
      stopListening();
      setHomeScreenHelp(t('home_screen_waiting'));
      showToast(t('home_screen_waiting'));
      try {
        const result = await api('/api/tasks/home-screen/complete', {
          method: 'POST', body: JSON.stringify({ event: 'homeScreenAdded', statusBeforeAdd: status }),
        });
        await reloadData();
        render();
        showToast(result.awarded ? t('home_screen_awarded', { points: num(result.rewardPoints) }) : t('home_screen_duplicate'));
      } catch (error) {
        setHomeScreenHelp(error.message || t('home_screen_error'));
        try { await reloadData(); render(); } catch (_) { /* retain the task explanation if refresh is unavailable */ }
        showToast(error.message || t('home_screen_error'), true);
      }
    };
    try {
      tg.onEvent('homeScreenAdded', onAdded);
      listening = true;
      timeout = setTimeout(() => {
        if (received) return;
        stopListening();
        setHomeScreenHelp(`${t('home_screen_no_event')} ${t(homeScreenFallbackKey())}`);
        showToast(t('home_screen_no_event'), true);
      }, 60000);
      if (status === 'missed') showToast(t('home_screen_waiting'));
      tg.addToHomeScreen();
    } catch (_) {
      stopListening();
      setHomeScreenHelp(`${t('home_screen_unsupported')} ${t(homeScreenFallbackKey())}`);
      showToast(t('home_screen_unsupported'), true);
    }
  }
  function renderTasks() {
    const tasks = state.data.tasks || [];
    pageContent.innerHTML = `<section class="page-heading"><span class="eyebrow">${escapeHTML(t('reward'))}</span><h1>${escapeHTML(t('tasks_title'))}</h1><p>${escapeHTML(t('tasks_desc'))}</p></section>
      ${tasks.length ? `<div class="task-list">${tasks.map((task) => {
        const submission = latestSubmission(task.id);
        const isHomeScreen = task.type === 'home_screen';
        const homeCompleted = isHomeScreen && Boolean(task.completed);
        const locked = homeCompleted || submission && ['pending', 'approved'].includes(submission.status);
        const status = submission ? submission.status === 'approved' ? t('task_approved') : submission.status === 'pending' ? t('task_pending') : t('task_rejected') : '';
        return `<article class="task-card"><div class="task-card-top"><span class="task-icon">${isHomeScreen ? icon('plus') : task.type === 'follow_channel' ? icon('users') : icon('referral')}</span><span class="reward-pill">+${num(task.rewardPoints)} ${escapeHTML(t('points'))}</span></div>
          <div class="task-type">${escapeHTML(isHomeScreen ? t('task_home_screen') : task.type === 'follow_channel' ? t('task_follow') : t('task_social'))}</div><h2>${escapeHTML(isHomeScreen ? t('home_screen_title') : task.title)}</h2><p>${escapeHTML(isHomeScreen ? t('home_screen_desc') : task.description || '')}</p>
          ${isHomeScreen ? `<button class="secondary-button" type="button" data-home-screen-add ${homeCompleted ? 'disabled' : ''}>${escapeHTML(homeCompleted ? t('task_approved') : t('home_screen_add'))} ${icon('arrow')}</button><div class="hint-box home-screen-note" data-home-screen-help>${escapeHTML(t('home_screen_wait'))} ${escapeHTML(t(homeScreenFallbackKey()))}</div>` : `<a class="secondary-button" href="${escapeHTML(task.actionUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(t('open_task'))} ${icon('arrow')}</a>`}
          ${homeCompleted ? `<div class="task-status status-approved">${escapeHTML(t('task_approved'))}</div>` : submission && !isHomeScreen ? `<div class="task-status status-${escapeHTML(submission.status)}">${escapeHTML(status)}</div>` : ''}
          ${isHomeScreen || locked ? '' : `<form class="task-proof-form" data-task-proof="${escapeHTML(task.id)}"><label>${escapeHTML(t('proof'))}<input name="proof" required maxlength="500" value="" placeholder="https://…"></label><button class="primary-button compact" type="submit">${escapeHTML(t('submit_proof'))}</button></form>`}
        </article>`;
      }).join('')}</div>` : `<div class="empty-card"><span class="empty-icon">${icon('check')}</span><strong>${escapeHTML(t('no_tasks'))}</strong></div>`}`;
    $$('[data-home-screen-add]').forEach((button) => button.addEventListener('click', () => requestHomeScreenAdd(button)));
    $$('[data-task-proof]').forEach((form) => form.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', form); button.disabled = true;
      try {
        const proof = new FormData(form).get('proof');
        await api(`/api/tasks/${encodeURIComponent(form.dataset.taskProof)}/submit`, { method: 'POST', body: JSON.stringify({ proof }) });
        await reloadData(); renderTasks(); showToast(t('task_sent'));
      } catch (error) { showToast(error.message, true); button.disabled = false; }
    }));
    bindPageActions();
  }
  function renderProfile() {
    const person = state.data.me;
    const stats = person.stats || {};
    const history = state.data.pointsHistory || [];
    const packages = (state.data.topupPackages || []).slice().sort((a, b) => Number(a.stars) - Number(b.stars) || Number(a.points) - Number(b.points));
    const topups = state.data.myTopups || [];
    const topupRate = Number(state.data.topupConfig?.customPointsPerStar || 10);
    pageContent.innerHTML = `<section class="page-heading"><span class="eyebrow">${escapeHTML(t('profile_data'))}</span><h1>${escapeHTML(t('profile_title'))}</h1><p>${escapeHTML(t('profile_desc'))}</p></section>
      <section class="profile-hero"><div class="profile-avatar">${person.photoUrl ? `<img src="${escapeHTML(person.photoUrl)}" alt="">` : escapeHTML((person.displayName || '?').charAt(0))}</div><div class="profile-identity"><strong>${escapeHTML(person.displayName)}</strong><span>${person.username ? '@' + escapeHTML(person.username) : escapeHTML(t('telegram_user'))}</span><small>ID: ${escapeHTML(person.telegramId)}</small></div><div class="profile-points"><span>${escapeHTML(t('balance'))}</span><strong>${num(person.points)}</strong><small>${escapeHTML(t('points'))}</small></div></section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('account_stats'))}</span><h2>${escapeHTML(t('account_stats'))}</h2></div></div><div class="stats-grid profile-stats">${statCard(t('completed_orders'), stats.completedOrders, 'check', 'mint')}${statCard(t('pending_orders'), stats.pendingOrders, 'orders')}${statCard(t('approved_tasks'), stats.approvedTasks, 'tasks', 'violet')}${statCard(t('points_earned'), stats.totalEarned, 'spark', 'mint')}${statCard(t('invites'), stats.referrals, 'referral', 'violet')}</div></section>
      <section class="form-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('profile_data'))}</span><h2>${escapeHTML(t('profile_data'))}</h2></div></div><form id="profileForm"><label>${escapeHTML(t('display_name'))}<input name="displayName" required maxlength="50" minlength="2" value="${escapeHTML(person.displayName)}"></label><label>${escapeHTML(t('bio'))} <span class="optional">${escapeHTML(t('optional'))}</span><textarea name="bio" maxlength="140" rows="3">${escapeHTML(person.bio || '')}</textarea></label><label>${escapeHTML(t('telegram_user'))}<input value="${escapeHTML(person.username ? '@' + person.username : '—')}" disabled></label><button class="primary-button" type="submit">${escapeHTML(t('save_profile'))}</button></form></section>
      <section class="referral-card"><div class="referral-orb">${icon('referral')}</div><div class="referral-copy"><span class="eyebrow">${escapeHTML(t('referral_title'))}</span><h2>${escapeHTML(t('referral_title'))} · ${num(stats.referrals || 0)}</h2><p>${escapeHTML(t('referral_desc'))}</p></div><div class="referral-link-row"><code>${escapeHTML(person.referralLink)}</code><button class="secondary-button" id="copyReferral">${escapeHTML(t('copy_link'))}</button></div></section>
      <section class="form-card topup-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('topup_title'))}</span><h2>${escapeHTML(t('topup_title'))}</h2></div><span class="stars-logo">${icon('star')}</span></div><p class="form-help">${escapeHTML(t('topup_desc'))}</p>${!state.data.topupsEnabled ? `<div class="hint-box warning-box">${escapeHTML(t('topup_not_ready'))}</div>` : ''}
        ${packages.length ? `<div class="package-grid">${packages.map((item) => { const bonus = Math.max(0, Number(item.points) - Number(item.stars) * topupRate); return `<article class="package-card"><span class="stars-logo">${icon('star')}</span><span class="package-name">${escapeHTML(item.title || t('package_title'))}</span><strong>${num(item.points)} ${escapeHTML(t('points'))}</strong>${bonus ? `<small class="package-bonus">${escapeHTML(t('topup_bonus', { points: num(bonus) }))}</small>` : ''}<small>${num(item.stars)} ${escapeHTML(t('stars'))}</small><button class="primary-button compact" data-buy-package="${escapeHTML(item.id)}" data-points="${Number(item.points)}" data-stars="${Number(item.stars)}" ${state.data.topupsEnabled ? '' : 'disabled'}>${escapeHTML(t('purchase'))}</button></article>`; }).join('')}</div>` : `<div class="empty-card slim"><p>${escapeHTML(t('no_packages'))}</p></div>`}
        <form class="custom-topup-form" id="customTopupForm"><div><h3>${escapeHTML(t('topup_custom_title'))}</h3><p class="form-help">${escapeHTML(t('topup_custom_desc'))}</p></div><label>${escapeHTML(t('custom_points'))}<input name="points" type="number" inputmode="numeric" min="10" max="10000000" step="1" value="100" required></label><div class="custom-topup-rate">${escapeHTML(t('custom_rate', { rate: num(topupRate) }))} · ${escapeHTML(t('custom_min', { min: num(10) }))}</div><div class="estimate-row"><span>${escapeHTML(t('custom_points_result'))}</span><strong id="customPointsPreview">${num(100)} ${escapeHTML(t('points'))}</strong></div><div class="estimate-row"><span>${escapeHTML(t('custom_price'))}</span><strong id="customStarsPreview">${num(Math.ceil(100 / topupRate))} ${escapeHTML(t('stars'))}</strong></div><button class="primary-button" id="buyCustomTopup" type="submit" ${state.data.topupsEnabled ? '' : 'disabled'}>${escapeHTML(t('purchase_custom'))}</button></form>
        ${topups.length ? `<div class="topup-history"><h3>${escapeHTML(t('topup_history'))}</h3>${topups.map((item) => `<div class="topup-row"><span>${num(item.stars)} ${escapeHTML(t('stars'))} → ${num(item.points)} ${escapeHTML(t('points'))}</span><b class="topup-${escapeHTML(item.status)}">${escapeHTML(t(`topup_status_${item.status}`))}</b></div>`).join('')}</div>` : ''}
      </section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('points_history'))}</span><h2>${escapeHTML(t('points_history'))}</h2></div></div>${history.length ? `<div class="ledger-list">${history.map((entry) => `<div class="ledger-row"><span class="ledger-symbol ${entry.amount > 0 ? 'plus' : 'minus'}">${entry.amount > 0 ? '+' : '−'}</span><div><strong>${escapeHTML(entry.note)}</strong><small>${escapeHTML(formatDate(entry.createdAt))}</small></div><b class="${entry.amount > 0 ? 'positive' : 'negative'}">${entry.amount > 0 ? '+' : ''}${num(entry.amount)}</b></div>`).join('')}</div>` : `<div class="empty-card slim"><p>${escapeHTML(t('no_points'))}</p></div>`}</section>`;
    const profileForm = $('#profileForm');
    profileForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', profileForm); button.disabled = true;
      try { await api('/api/profile', { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(profileForm).entries())) }); await reloadData(); render(); showToast(t('profile_saved')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    $('#copyReferral').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(person.referralLink); showToast(t('copied')); }
      catch (_) { showToast(person.referralLink); }
    });
    $$('[data-buy-package]').forEach((button) => button.addEventListener('click', () => startTopup({ packageId: button.dataset.buyPackage }, button, { points: Number(button.dataset.points), stars: Number(button.dataset.stars) })));
    const customTopupForm = $('#customTopupForm');
    if (customTopupForm) {
      const pointsInput = $('[name="points"]', customTopupForm);
      pointsInput.addEventListener('input', () => updateCustomTopupEstimate(customTopupForm));
      customTopupForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const amount = updateCustomTopupEstimate(customTopupForm);
        if (amount) startTopup({ points: amount.points }, $('#buyCustomTopup'), amount);
      });
    }
    bindPageActions();
  }
  function updateCustomTopupEstimate(form) {
    const points = Number($('[name="points"]', form).value);
    const rate = Number(state.data.topupConfig?.customPointsPerStar || 10);
    const valid = Number.isInteger(points) && points >= 10 && points <= 10000000;
    const stars = valid ? Math.ceil(points / rate) : 0;
    $('#customPointsPreview').textContent = valid ? `${num(points)} ${t('points')}` : '—';
    $('#customStarsPreview').textContent = valid && stars <= 100000 ? `${num(stars)} ${t('stars')}` : '—';
    $('#buyCustomTopup').disabled = !state.data.topupsEnabled || !valid || stars < 1 || stars > 100000;
    return valid && stars <= 100000 ? { points, stars } : null;
  }
  async function startTopup(selection, button, expected) {
    button.disabled = true;
    try {
      const result = await api('/api/topups', { method: 'POST', body: JSON.stringify(selection) });
      if (result.points !== expected.points || result.stars !== expected.stars) {
        await reloadData(); renderProfile(); throw new Error(t('price_changed'));
      }
      if (tg?.openInvoice) {
        tg.openInvoice(result.invoiceUrl, async (status) => {
          if (status === 'paid') { showToast(t('payment_paid')); await new Promise((resolve) => setTimeout(resolve, 900)); await reloadData(); renderProfile(); }
          else if (status === 'cancelled') showToast(t('payment_cancelled'));
        });
      } else {
        window.open(result.invoiceUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (error) { showToast(error.message, true); button.disabled = false; }
  }
  function adminHeading() {
    const admin = state.admin || {};
    return `<section class="page-heading admin-heading"><span class="eyebrow">${escapeHTML(t('admin_title'))}</span><h1>${escapeHTML(t('admin_title'))}</h1><p>${escapeHTML(t('admin_desc'))}</p><div class="admin-metrics">${statCard(t('metric_users'), admin.totalUsers, 'users')}${statCard(t('metric_orders'), admin.pendingCount, 'orders', 'mint')}${statCard(t('metric_task_submissions'), admin.pendingTaskCount, 'check', 'violet')}</div></section>`;
  }
  function renderAdmin() {
    if (!state.admin) { loadAdmin().then(render); return; }
    const tabs = [['orders', t('tab_orders')], ['service', t('tab_service')], ['tasks', t('tab_tasks')], ['settings', t('tab_settings')], ['points', t('tab_points')]];
    pageContent.innerHTML = `${adminHeading()}<div class="admin-tabs">${tabs.map(([id, label]) => `<button data-admin-tab="${id}" class="${state.adminTab === id ? 'selected' : ''}">${escapeHTML(label)}</button>`).join('')}</div><div id="adminPanel">${state.adminTab === 'orders' ? adminOrdersPanel() : state.adminTab === 'service' ? adminServicePanel() : state.adminTab === 'tasks' ? adminTasksPanel() : state.adminTab === 'settings' ? adminSettingsPanel() : adminPointsPanel()}</div>`;
    $$('[data-admin-tab]').forEach((button) => button.addEventListener('click', () => { state.adminTab = button.dataset.adminTab; renderAdmin(); }));
    bindAdminActions();
  }
  function adminOrdersPanel() {
    const orders = state.admin.orders || [];
    return `<section class="section-block admin-section"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('orders'))}</span><h2>${escapeHTML(t('tab_orders'))} · ${num(orders.length)}</h2></div></div>${orders.length ? `<div class="orders-list">${orders.map((item) => orderCard(item, true)).join('')}</div>` : `<div class="empty-card slim"><p>${escapeHTML(t('empty'))}</p></div>`}</section>`;
  }
  function adminServicePanel() {
    const service = (state.admin.services || []).find((item) => item.id === 'tiktok_comment_likes');
    if (!service) return `<div class="empty-card"><p>${escapeHTML(t('empty'))}</p></div>`;
    return `<section class="form-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('featured'))}</span><h2>${escapeHTML(t('service_settings'))}</h2></div></div><form id="adminServiceForm" data-service-id="${escapeHTML(service.id)}">
      <label>${escapeHTML(t('service_name'))}<input name="name" required maxlength="80" value="${escapeHTML(service.name)}"></label>
      <label>${escapeHTML(t('service_description'))}<textarea name="description" maxlength="240" rows="2">${escapeHTML(service.description || '')}</textarea></label>
      <label>${escapeHTML(t('provider_service_id'))}<input name="providerServiceId" maxlength="100" value="${escapeHTML(service.providerServiceId || '')}" dir="ltr"></label>
      <label>${escapeHTML(t('price_1000'))}<input name="pricePointsPerThousand" type="number" min="0" max="1000000" step="1" required value="${Number(service.pricePointsPerThousand || 0)}"></label>
      <div class="two-field-row"><label>${escapeHTML(t('min_quantity'))}<input name="minQuantity" type="number" min="1" max="1000000" required value="${Number(service.minQuantity || 1)}"></label><label>${escapeHTML(t('max_quantity'))}<input name="maxQuantity" type="number" min="1" max="1000000" required value="${Number(service.maxQuantity || 1000)}"></label></div>
      <label class="switch-row"><span>${escapeHTML(t('enabled'))}</span><input type="checkbox" name="enabled" ${service.enabled ? 'checked' : ''}><i></i></label>
      <button class="primary-button" type="submit">${escapeHTML(t('save_service'))}</button></form></section>
      <div class="hint-box">${escapeHTML(t('service_unconfigured_note'))}</div><p class="fine-print">${escapeHTML(t('service_manual_note'))}</p>`;
  }
  function taskStatusLabel(status) {
    return status === 'pending' ? t('task_pending') : status === 'approved' ? t('task_approved') : t('task_rejected');
  }
  function adminTasksPanel() {
    const tasks = state.admin.tasks || [];
    const submissions = (state.admin.taskSubmissions || []).filter((item) => item.status === 'pending');
    const taskForm = (task = null) => task?.type === 'home_screen' ? `<form class="admin-task-form editing-task" data-task-edit="${escapeHTML(task.id)}"><div class="hint-box">${escapeHTML(t('home_screen_admin_note'))}</div>
      <label>${escapeHTML(t('task_reward'))}<input name="rewardPoints" type="number" min="1" max="100000" required value="${Number(task.rewardPoints || 10)}"></label>
      <label class="switch-row"><span>${escapeHTML(t('enabled'))}</span><input type="checkbox" name="enabled" ${task.enabled ? 'checked' : ''}><i></i></label>
      <button class="primary-button compact" type="submit">${escapeHTML(t('save_task'))}</button></form>` : `<form class="admin-task-form ${task ? 'editing-task' : ''}" ${task ? `data-task-edit="${escapeHTML(task.id)}"` : 'id="adminTaskForm"'}>
      <label>${escapeHTML(t('task_title'))}<input name="title" required maxlength="80" value="${escapeHTML(task?.title || '')}"></label>
      <label>${escapeHTML(t('task_type'))}<select name="type"><option value="follow_channel" ${task?.type === 'follow_channel' ? 'selected' : ''}>${escapeHTML(t('channel_task'))}</option><option value="social_account" ${task?.type === 'social_account' ? 'selected' : ''}>${escapeHTML(t('social_task'))}</option></select></label>
      <label>${escapeHTML(t('task_description'))}<textarea name="description" maxlength="240" rows="2">${escapeHTML(task?.description || '')}</textarea></label>
      <label>${escapeHTML(t('task_url'))}<input name="actionUrl" required type="url" dir="ltr" value="${escapeHTML(task?.actionUrl || '')}" placeholder="https://…"></label>
      <label>${escapeHTML(t('task_reward'))}<input name="rewardPoints" type="number" min="1" max="100000" required value="${Number(task?.rewardPoints || 10)}"></label>
      ${task ? `<label class="switch-row"><span>${escapeHTML(t('enabled'))}</span><input type="checkbox" name="enabled" ${task.enabled ? 'checked' : ''}><i></i></label>` : ''}
      <button class="primary-button compact" type="submit">${escapeHTML(task ? t('save_task') : t('create_task'))}</button>
    </form>`;
    return `<section class="form-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('tasks'))}</span><h2>${escapeHTML(t('add_task'))}</h2></div></div>${taskForm()}</section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('tasks'))}</span><h2>${escapeHTML(t('tab_tasks'))} · ${num(tasks.length)}</h2></div></div>${tasks.length ? `<div class="admin-task-list">${tasks.map((task) => `<article class="admin-task-card"><div class="task-card-top"><span class="task-type">${escapeHTML(task.type === 'home_screen' ? t('task_home_screen') : task.type === 'follow_channel' ? t('task_follow') : t('task_social'))}</span><span class="reward-pill">+${num(task.rewardPoints)} ${escapeHTML(t('points'))}</span></div><h3>${escapeHTML(task.type === 'home_screen' ? t('home_screen_title') : task.title)}</h3>${taskForm(task)}</article>`).join('')}</div>` : `<div class="empty-card slim"><p>${escapeHTML(t('empty'))}</p></div>`}</section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('submissions'))}</span><h2>${escapeHTML(t('submissions'))} · ${num(submissions.length)}</h2></div></div>${submissions.length ? `<div class="submission-list">${submissions.map((item) => `<article class="submission-card"><div class="submission-head"><strong>${escapeHTML(item.taskTitle)}</strong><span>${escapeHTML(item.displayName || item.userId)} · ${escapeHTML(item.username ? '@' + item.username : item.userId)}</span></div><a href="${/^https:\/\//i.test(item.proof) ? escapeHTML(item.proof) : '#'}" ${/^https:\/\//i.test(item.proof) ? 'target="_blank" rel="noopener noreferrer"' : ''}>${escapeHTML(item.proof)}</a><time>${escapeHTML(formatDate(item.createdAt))}</time><div class="review-actions"><input data-review-note="${escapeHTML(item.id)}" maxlength="160" placeholder="${escapeHTML(t('review_note'))}"><button class="approve-button" data-review="approved" data-submission="${escapeHTML(item.id)}">${escapeHTML(t('approve'))}</button><button class="reject-button" data-review="rejected" data-submission="${escapeHTML(item.id)}">${escapeHTML(t('reject'))}</button></div></article>`).join('')}</div>` : `<div class="empty-card slim"><p>${escapeHTML(t('no_submissions'))}</p></div>`}</section>`;
  }
  function adminSettingsPanel() {
    const provider = state.admin.providerSettings || {};
    const packages = state.admin.topupPackages || [];
    const topupConfig = state.admin.topupConfig || { customPointsPerStar: 10 };
    return `<section class="form-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('provider_section'))}</span><h2>${escapeHTML(t('provider_setup'))}</h2></div><span class="status-dot ${provider.keyConfigured ? 'ready' : ''}"></span></div>
      <p class="form-help">${escapeHTML(t('provider_not_live'))}</p><form id="providerForm"><label>${escapeHTML(t('provider_url'))}<input name="baseUrl" type="url" dir="ltr" placeholder="https://" value="${escapeHTML(provider.baseUrl || '')}"></label><label>${escapeHTML(t('provider_key'))}<input name="apiKey" type="password" autocomplete="new-password" placeholder="${escapeHTML(provider.keyConfigured ? t('keep_key') : '')}" ${provider.encryptionReady ? '' : 'disabled'}></label><div class="hint-box ${provider.encryptionReady ? '' : 'warning-box'}">${escapeHTML(provider.encryptionReady ? (provider.keyConfigured ? t('key_configured') : t('encryption_ready')) : t('encryption_missing'))}</div><button class="primary-button" type="submit">${escapeHTML(t('save_provider'))}</button></form></section>
      <section class="form-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('topup_title'))}</span><h2>${escapeHTML(t('topup_packages'))}</h2></div></div><form id="adminTopupSettingsForm"><label>${escapeHTML(t('admin_points_per_star'))}<input name="customPointsPerStar" type="number" min="1" max="100000" step="1" value="${Number(topupConfig.customPointsPerStar)}" required></label><p class="form-help">${escapeHTML(t('custom_min', { min: num(10) }))}</p><button class="primary-button" type="submit">${escapeHTML(t('save_topup_settings'))}</button></form><form id="adminPackageForm" class="package-form"><label>${escapeHTML(t('package_name'))}<input name="title" required maxlength="32" placeholder="${escapeHTML(t('package_title'))}"></label><div class="two-field-row"><label>${escapeHTML(t('package_stars'))}<input name="stars" required type="number" min="1" max="100000"></label><label>${escapeHTML(t('package_points_admin'))}<input name="points" required type="number" min="1" max="10000000"></label></div><button class="primary-button" type="submit">${escapeHTML(t('add_package'))}</button></form>
      ${packages.length ? `<div class="admin-package-list">${packages.map((item) => `<form class="admin-package-row" data-edit-package="${escapeHTML(item.id)}"><label><span>${escapeHTML(t('package_name'))}</span><input name="title" value="${escapeHTML(item.title)}" maxlength="32" required></label><label><span>${escapeHTML(t('package_stars'))}</span><input name="stars" type="number" min="1" value="${Number(item.stars)}" required></label><label><span>${escapeHTML(t('package_points_admin'))}</span><input name="points" type="number" min="1" value="${Number(item.points)}" required></label><label class="switch-row"><span>${escapeHTML(t('enabled'))}</span><input type="checkbox" name="enabled" ${item.enabled ? 'checked' : ''}><i></i></label><button class="secondary-button" type="submit">${escapeHTML(t('save_task'))}</button></form>`).join('')}</div>` : ''}</section>
      <div class="hint-box warning-box">${escapeHTML(t('stars_webhook_warning'))}</div><div class="hint-box warning-box">${escapeHTML(t('storage_warning'))}</div>`;
  }
  function adminPointsPanel() {
    const users = state.admin.users || [];
    return `<section class="form-card"><div class="form-title"><div><span class="eyebrow">${escapeHTML(t('admin_points'))}</span><h2>${escapeHTML(t('admin_points'))}</h2></div></div><form id="adminPointsForm"><label>${escapeHTML(t('telegram_id'))}<input name="telegramId" required inputmode="numeric" pattern="[0-9]+" placeholder="123456789"></label><label>${escapeHTML(t('points_amount'))}<input name="amount" required type="number" step="1" min="-100000" max="100000" placeholder="50"></label><label>${escapeHTML(t('adjustment_reason'))}<input name="note" required maxlength="120"></label><button class="primary-button" type="submit">${escapeHTML(t('adjust'))}</button></form></section>
      <section class="section-block"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(t('users'))}</span><h2>${escapeHTML(t('users'))} · ${num(state.admin.totalUsers)}</h2></div></div>${users.length ? `<div class="users-list">${users.map((user) => `<div class="user-row"><div><strong>${escapeHTML(user.displayName)}</strong><small>${escapeHTML(user.username ? '@' + user.username : '—')} · ID ${escapeHTML(user.telegramId)}</small></div><b>${num(user.points)} ${escapeHTML(t('points'))}</b></div>`).join('')}</div>` : `<div class="empty-card slim"><p>${escapeHTML(t('empty'))}</p></div>`}</section>`;
  }
  function bindAdminActions() {
    $$('[data-order-status]').forEach((select) => select.addEventListener('change', async () => {
      try { await api(`/api/admin/orders/${encodeURIComponent(select.dataset.orderStatus)}/status`, { method: 'POST', body: JSON.stringify({ status: select.value }) }); await refreshAdmin(); renderAdmin(); showToast(t('change_status')); }
      catch (error) { showToast(error.message, true); }
    }));
    const serviceForm = $('#adminServiceForm');
    if (serviceForm) serviceForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', serviceForm); button.disabled = true;
      const formData = Object.fromEntries(new FormData(serviceForm).entries());
      formData.enabled = $('[name="enabled"]', serviceForm).checked;
      formData.pricePointsPerThousand = Number(formData.pricePointsPerThousand); formData.minQuantity = Number(formData.minQuantity); formData.maxQuantity = Number(formData.maxQuantity);
      try { await api(`/api/admin/services/${encodeURIComponent(serviceForm.dataset.serviceId)}`, { method: 'PUT', body: JSON.stringify(formData) }); await refreshAdmin(); renderAdmin(); showToast(t('service_saved')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    const providerForm = $('#providerForm');
    if (providerForm) providerForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', providerForm); button.disabled = true;
      try { await api('/api/admin/provider', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(providerForm).entries())) }); await refreshAdmin(); renderAdmin(); showToast(t('key_saved')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    const topupSettingsForm = $('#adminTopupSettingsForm');
    if (topupSettingsForm) topupSettingsForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', topupSettingsForm); button.disabled = true;
      const payload = Object.fromEntries(new FormData(topupSettingsForm).entries()); payload.customPointsPerStar = Number(payload.customPointsPerStar);
      try { const result = await api('/api/admin/topup-settings', { method: 'POST', body: JSON.stringify(payload) }); state.data.topupConfig = result.topupConfig; await refreshAdmin(); renderAdmin(); showToast(t('topup_settings_saved')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    const packageForm = $('#adminPackageForm');
    if (packageForm) packageForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', packageForm); button.disabled = true;
      const payload = Object.fromEntries(new FormData(packageForm).entries()); payload.stars = Number(payload.stars); payload.points = Number(payload.points);
      try { await api('/api/admin/topup-packages', { method: 'POST', body: JSON.stringify(payload) }); await refreshAdmin(); renderAdmin(); showToast(t('package_created')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    $$('[data-edit-package]').forEach((form) => form.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', form); button.disabled = true;
      const payload = Object.fromEntries(new FormData(form).entries()); payload.stars = Number(payload.stars); payload.points = Number(payload.points); payload.enabled = $('[name="enabled"]', form).checked;
      try { await api(`/api/admin/topup-packages/${encodeURIComponent(form.dataset.editPackage)}`, { method: 'PUT', body: JSON.stringify(payload) }); await refreshAdmin(); renderAdmin(); showToast(t('package_created')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    }));
    const taskForm = $('#adminTaskForm');
    if (taskForm) taskForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', taskForm); button.disabled = true;
      const payload = Object.fromEntries(new FormData(taskForm).entries()); payload.rewardPoints = Number(payload.rewardPoints);
      try { await api('/api/admin/tasks', { method: 'POST', body: JSON.stringify(payload) }); await refreshAdmin(); renderAdmin(); showToast(t('task_created')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
    $$('[data-task-edit]').forEach((form) => form.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', form); button.disabled = true;
      const payload = Object.fromEntries(new FormData(form).entries()); payload.rewardPoints = Number(payload.rewardPoints); payload.enabled = $('[name="enabled"]', form).checked;
      try { await api(`/api/admin/tasks/${encodeURIComponent(form.dataset.taskEdit)}`, { method: 'PUT', body: JSON.stringify(payload) }); await refreshAdmin(); renderAdmin(); showToast(t('task_created')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    }));
    $$('[data-review]').forEach((button) => button.addEventListener('click', async () => {
      button.disabled = true;
      const submissionId = button.dataset.submission;
      const note = $(`[data-review-note="${CSS.escape(submissionId)}"]`)?.value || '';
      try { await api(`/api/admin/task-submissions/${encodeURIComponent(submissionId)}/review`, { method: 'POST', body: JSON.stringify({ status: button.dataset.review, reviewNote: note }) }); await refreshAdmin(); renderAdmin(); showToast(button.dataset.review === 'approved' ? t('approve') : t('reject')); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    }));
    const pointsForm = $('#adminPointsForm');
    if (pointsForm) pointsForm.addEventListener('submit', async (event) => {
      event.preventDefault(); const button = $('button[type="submit"]', pointsForm); button.disabled = true;
      const payload = Object.fromEntries(new FormData(pointsForm).entries()); payload.amount = Number(payload.amount);
      try { const result = await api('/api/admin/points', { method: 'POST', body: JSON.stringify(payload) }); await refreshAdmin(); await reloadData(); renderAdmin(); showToast(`${num(result.balance)} ${t('points')}`); }
      catch (error) { showToast(error.message, true); button.disabled = false; }
    });
  }
  function bindPageActions() {
    $$('[data-go]').forEach((button) => button.addEventListener('click', () => { setNav(button.dataset.go); render(); }));
  }
  async function reloadData() { state.data = await api('/api/bootstrap'); }
  async function loadAdmin() { state.admin = await api('/api/admin/dashboard'); }
  async function refreshAdmin() { await loadAdmin(); }
  async function openPage(page) {
    if (page === 'admin') {
      try { if (!state.data.isAdmin) throw new Error(t('admin_only')); await loadAdmin(); }
      catch (error) { showToast(error.message, true); return; }
    }
    setNav(page); render();
  }
  $$('.nav-item').forEach((button) => button.addEventListener('click', () => openPage(button.dataset.page)));
  $('#langToggle').addEventListener('click', () => { state.language = state.language === 'ar' ? 'en' : 'ar'; applyPreferences(); if (state.data) render(); });
  $('#themeToggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyPreferences(); if (state.data) render(); });

  async function start() {
    applyPreferences();
    state.initData = tg?.initData || '';
    if (!state.initData) {
      loadingState.classList.add('hidden');
      gateState.classList.remove('hidden');
      gateState.innerHTML = `<div class="gate-icon">W</div><span class="eyebrow">SMM WAHM</span><h1>${escapeHTML(t('gate_title'))}</h1><p>${escapeHTML(t('gate_desc'))}</p><div class="hint-box">${escapeHTML(t('gate_setup'))}</div>`;
      return;
    }
    try { await reloadData(); render(); }
    catch (error) {
      loadingState.classList.add('hidden'); gateState.classList.remove('hidden');
      gateState.innerHTML = `<div class="gate-icon">!</div><span class="eyebrow">SMM WAHM</span><h1>${escapeHTML(t('gate_title'))}</h1><p>${escapeHTML(error.message)}</p><div class="hint-box">${escapeHTML(t('gate_setup'))}</div>`;
    }
  }
  start();
})();
