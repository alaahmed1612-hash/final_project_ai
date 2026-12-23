/* الدرع الرقمي — مزامنة تقدم الطالب عبر الأجهزة بالاسم + رقم سري من 4 أرقام
   - الرقم السري يبقى في ذاكرة الجلسة فقط (sessionStorage لنفس التبويب)،
     ولا يُحفظ في localStorage ولا يظهر في رابط أو سجل. الخادم يخزن hash فقط.
   - قبل تشغيل SQL المزامنة أو عند انقطاع النت يتدهور كل شيء بهدوء إلى
     الحفظ المحلي، ولا يُحظر الطالب أبدًا بسبب المزامنة.
   - إرسال النتيجة النهائية (direct-results.js) منفصل تمامًا ولا يتأثر. */
(function () {
  'use strict';

  const PIN_SESSION_KEY = 'sec6.progressPin.v1';
  const QUEUE_KEY = 'sec6.progressQueue.v1';
  const TIMEOUT_MS = 8000;
  const DEBOUNCE_MS = 1200;

  let identity = null;       // { norm, displayName, section }
  let payloadProvider = null;
  let onSaved = null;        // (revision, updatedAt) => {}
  let onConflict = null;     // (payload, revision, updatedAt) => {}
  let onStatus = null;       // (state) => {}  synced|pending|offline|not-enabled|wrong-pin|locked|invalid-class
  let debounceTimer = null;
  let saving = null;
  let dirty = false;
  let baseRevision = 0;

  function config() {
    const c = window.SEC6_SUPABASE_CONFIG || {};
    const projectUrl = String(c.projectUrl || '').trim().replace(/\/+$/, '');
    const publishableKey = String(c.publishableKey || '').trim();
    let urlOk = false;
    try {
      const u = new URL(projectUrl);
      urlOk = u.protocol === 'https:' && /\.supabase\.co$/i.test(u.hostname);
      if (window.SEC6_DIRECT_TEST_MODE === true && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) urlOk = true;
    } catch (_) {}
    const keyOk = /^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(publishableKey) ||
      /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(publishableKey);
    return { enabled: c.enabled === true && urlOk && keyOk, projectUrl, publishableKey };
  }

  function isConfigured() { return config().enabled; }

  function classCode() {
    return (window.SEC6_DIRECT && window.SEC6_DIRECT.getClassCode()) || '';
  }

  function normalizePin(pin) {
    return String(pin || '')
      .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '')
      .slice(0, 4);
  }

  function validPin(pin) { return /^[0-9]{4}$/.test(normalizePin(pin)); }

  /* الرقم السري في جلسة التبويب فقط، مربوط بهوية الطالب الحالي */
  function rememberPin(norm, section, pin) {
    try {
      sessionStorage.setItem(PIN_SESSION_KEY, JSON.stringify({ norm, section, pin: normalizePin(pin) }));
    } catch (_) {}
  }

  function sessionPin(norm, section) {
    try {
      const raw = sessionStorage.getItem(PIN_SESSION_KEY);
      if (!raw) return '';
      const s = JSON.parse(raw);
      if (s && s.norm === norm && s.section === section && validPin(s.pin)) return normalizePin(s.pin);
    } catch (_) {}
    return '';
  }

  function forgetPin() {
    try { sessionStorage.removeItem(PIN_SESSION_KEY); } catch (_) {}
    identity = null;
    dirty = false;
    baseRevision = 0;
    clearTimeout(debounceTimer);
  }

  function readQueue() {
    try {
      const q = JSON.parse(localStorage.getItem(QUEUE_KEY));
      return q && q.norm && q.payload ? q : null;
    } catch (_) { return null; }
  }

  function writeQueue(item) {
    try {
      if (item) localStorage.setItem(QUEUE_KEY, JSON.stringify(item));
      else localStorage.removeItem(QUEUE_KEY);
    } catch (_) {}
  }

  function emit(state) { if (onStatus) { try { onStatus(state); } catch (_) {} } }

  async function rpc(name, body, opts) {
    const c = config();
    const controller = typeof AbortController !== 'undefined' && !(opts && opts.keepalive)
      ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
    try {
      const response = await fetch(c.projectUrl + '/rest/v1/rpc/' + name, {
        method: 'POST',
        headers: { apikey: c.publishableKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: !!(opts && opts.keepalive),
        signal: controller ? controller.signal : undefined
      });
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_) {}
      return { response, data };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* تصنيف نتيجة RPC: الدالة غير موجودة بعد (SQL لم يُشغّل) = not-enabled بهدوء */
  function classify(response, data) {
    if (response.ok) {
      const row = Array.isArray(data) ? data[0] : data;
      return row && row.status ? row : { status: 'error' };
    }
    const code = data && data.code;
    const message = String((data && (data.message || data.hint)) || '');
    if (response.status === 404 || code === 'PGRST202' ||
        /could not find the function|function .* does not exist/i.test(message)) {
      return { status: 'not-enabled' };
    }
    return { status: 'error', httpStatus: response.status };
  }

  async function callRpc(name, body, opts) {
    if (!isConfigured()) return { status: 'not-enabled' };
    if (!classCode()) return { status: 'invalid-class' };
    try {
      const { response, data } = await rpc(name, body, opts);
      return classify(response, data);
    } catch (_) {
      return { status: 'offline' };
    }
  }

  function loadProgress(norm, section, pin) {
    return callRpc('load_digital_shield_progress', {
      p_class_code: classCode(),
      p_name_norm: norm,
      p_section: section,
      p_pin: normalizePin(pin)
    });
  }

  function deleteProgress(norm, section, pin) {
    return callRpc('delete_digital_shield_progress', {
      p_class_code: classCode(),
      p_name_norm: norm,
      p_section: section,
      p_pin: normalizePin(pin)
    });
  }

  /* ربط الجلسة الحالية: الهوية + الرقم + آخر مراجعة سحابية معروفة لهذا الجهاز */
  function attach(id, pin, revision, hooks) {
    identity = id;
    baseRevision = Number(revision) || 0;
    payloadProvider = hooks && hooks.payloadProvider;
    onSaved = hooks && hooks.onSaved;
    onConflict = hooks && hooks.onConflict;
    onStatus = hooks && hooks.onStatus;
    rememberPin(id.norm, id.section, pin);
    const queued = readQueue();
    if (queued && queued.norm === id.norm && queued.section === id.section) dirty = true;
  }

  function currentBaseRevision() { return baseRevision; }
  function hasPending() {
    const q = readQueue();
    return !!(dirty || (identity && q && q.norm === identity.norm && q.section === identity.section));
  }

  function hasPendingFor(norm, section) {
    const q = readQueue();
    return !!(q && q.norm === norm && q.section === section);
  }

  function scheduleSave() {
    if (!identity || !payloadProvider) return;
    dirty = true;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { flush(); }, DEBOUNCE_MS);
  }

  async function flush(opts) {
    if (!identity || !payloadProvider) return { status: 'idle' };
    if (saving) { dirty = true; return saving; }
    clearTimeout(debounceTimer);
    const pin = sessionPin(identity.norm, identity.section);
    if (!pin) return { status: 'no-pin' };
    const payload = payloadProvider();
    if (!payload) return { status: 'idle' };

    /* الطابور المحلي بلا رقم سري: يبقى التقدم محفوظًا حتى عودة النت/الدخول */
    writeQueue({
      norm: identity.norm,
      displayName: identity.displayName,
      section: identity.section,
      payload,
      baseRevision,
      queuedAt: new Date().toISOString()
    });
    dirty = false;
    emit('pending');

    saving = (async () => {
      const row = await callRpc('save_digital_shield_progress', {
        p_class_code: classCode(),
        p_name_norm: identity.norm,
        p_display_name: identity.displayName,
        p_section: identity.section,
        p_pin: pin,
        p_payload: payload,
        p_base_revision: baseRevision
      }, opts);

      if (row.status === 'ok') {
        baseRevision = Number(row.revision) || baseRevision + 1;
        if (!dirty) writeQueue(null);
        if (onSaved) { try { onSaved(baseRevision, row.updated_at || ''); } catch (_) {} }
        emit('synced');
      } else if (row.status === 'conflict') {
        baseRevision = Number(row.revision) || baseRevision;
        writeQueue(null);
        dirty = false;
        emit('conflict');
        if (onConflict) { try { onConflict(row.payload, baseRevision, row.updated_at || ''); } catch (_) {} }
      } else if (row.status === 'wrong_pin') {
        emit('wrong-pin');
      } else if (row.status === 'locked') {
        emit('locked');
      } else if (row.status === 'invalid_class') {
        emit('invalid-class');
      } else if (row.status === 'not-enabled') {
        emit('not-enabled');
      } else {
        emit('offline');
      }
      return row;
    })();

    try {
      const row = await saving;
      saving = null;
      if (dirty && row.status === 'ok') scheduleSave();
      return row;
    } catch (_) {
      saving = null;
      return { status: 'offline' };
    }
  }

  /* محاولة أخيرة عند إخفاء/إغلاق الصفحة دون حظر الإغلاق */
  function flushOnHide() {
    if (identity && (dirty || hasPending())) flush({ keepalive: true });
  }

  window.addEventListener('online', () => { if (identity && hasPending()) flush(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushOnHide();
  });
  window.addEventListener('pagehide', flushOnHide);

  /* ===== صفحة المعلمة: قائمة التقدم السحابي وتصفير ملف طالب ===== */
  async function teacherFetch(path, options) {
    const session = window.SEC6_DIRECT ? await window.SEC6_DIRECT.validTeacherSession() : null;
    if (!session) throw new Error('انتهت جلسة المعلمة، سجّلي الدخول من جديد');
    const c = config();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
    try {
      const opts = options || {};
      const response = await fetch(c.projectUrl + path, {
        method: opts.method || 'GET',
        body: opts.body,
        headers: Object.assign({
          apikey: c.publishableKey,
          Authorization: 'Bearer ' + session.accessToken,
          'Content-Type': 'application/json'
        }, opts.headers || {}),
        signal: controller ? controller.signal : undefined
      });
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_) {}
      return { response, data };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchTeacherProgress() {
    if (!isConfigured()) return [];
    const withStation = '?select=id,display_name,section,revision,updated_at,station:payload->app->>station&order=updated_at.desc&limit=1000';
    let { response, data } = await teacherFetch('/rest/v1/digital_shield_progress' + withStation, { method: 'GET' });
    if (!response.ok) {
      /* جدول غير موجود بعد (SQL لم يُشغّل) أو صيغة المحطة غير مدعومة */
      const fallback = '?select=id,display_name,section,revision,updated_at&order=updated_at.desc&limit=1000';
      const second = await teacherFetch('/rest/v1/digital_shield_progress' + fallback, { method: 'GET' });
      response = second.response; data = second.data;
      if (!response.ok) {
        const message = String((data && data.message) || '');
        if (response.status === 404 || /does not exist|schema cache/i.test(message)) return null;
        throw new Error('تعذّر جلب قائمة التقدم السحابي');
      }
    }
    return Array.isArray(data) ? data : [];
  }

  async function deleteTeacherProgress(id) {
    const { response } = await teacherFetch(
      '/rest/v1/digital_shield_progress?id=eq.' + encodeURIComponent(id),
      { method: 'DELETE', headers: { Prefer: 'return=minimal' } }
    );
    if (!response.ok) throw new Error('تعذّر حذف ملف التقدم من قاعدة البيانات');
    return true;
  }

  window.SEC6_PROGRESS = {
    isConfigured,
    normalizePin,
    validPin,
    rememberPin,
    sessionPin,
    forgetPin,
    loadProgress,
    deleteProgress,
    attach,
    scheduleSave,
    flush,
    flushOnHide,
    hasPending,
    hasPendingFor,
    currentBaseRevision,
    fetchTeacherProgress,
    deleteTeacherProgress
  };
})();
