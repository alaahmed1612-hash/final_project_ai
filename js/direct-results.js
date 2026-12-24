/* الدرع الرقمي — إرسال النتيجة النهائية فقط إلى Supabase
   - لا يعمل إلا إذا فُعّلت إعدادات عامة صحيحة في supabase-config.js.
   - الطالب يرسل عبر RPC محمي برمز فصل؛ لا يقرأ أي نتائج.
   - المعلمة تقرأ/تحذف بعد تسجيل دخول Supabase Auth، وRLS يقيّدها بفصلها.
   - عند انقطاع الإنترنت تبقى النتيجة في قائمة انتظار محلية وتُعاد دون تكرار. */
(function () {
  'use strict';

  const QUEUE_KEY = 'sec6.directQueue.v1';
  const SENT_KEY = 'sec6.directSent.v1';
  const CLASS_CODE_KEY = 'sec6.classCode.v1';
  const TEACHER_SESSION_KEY = 'sec6.teacherSession.v1';
  const MAX_PAYLOAD_BYTES = 32768;
  let flushing = null;
  let retryTimer = null;

  function rawConfig() {
    return window.SEC6_SUPABASE_CONFIG || {};
  }

  function isJwtWithRole(key, role) {
    try {
      const part = String(key).split('.')[1];
      if (!part) return false;
      const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(json).role === role;
    } catch (_) {
      return false;
    }
  }

  function config() {
    const c = rawConfig();
    const projectUrl = String(c.projectUrl || '').trim().replace(/\/+$/, '');
    const publishableKey = String(c.publishableKey || '').trim();
    let urlOk = false;
    try {
      const u = new URL(projectUrl);
      urlOk = u.protocol === 'https:' && /\.supabase\.co$/i.test(u.hostname);
      /* يسمح بالمحاكاة المحلية في الاختبارات فقط، ولا يُستخدم في الإعداد المنشور. */
      if (window.SEC6_DIRECT_TEST_MODE === true && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) urlOk = true;
    } catch (_) {}
    const keyOk = /^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(publishableKey) || isJwtWithRole(publishableKey, 'anon');
    return {
      enabled: c.enabled === true && urlOk && keyOk,
      projectUrl,
      publishableKey
    };
  }

  function isConfigured() {
    return config().enabled;
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  function normalizeClassCode(code) {
    return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function getClassCode() {
    try { return normalizeClassCode(localStorage.getItem(CLASS_CODE_KEY)); } catch (_) { return ''; }
  }

  function setClassCode(code) {
    const clean = normalizeClassCode(code);
    try {
      if (clean) localStorage.setItem(CLASS_CODE_KEY, clean);
      else localStorage.removeItem(CLASS_CODE_KEY);
    } catch (_) {}
    return clean;
  }

  /* يمكن للمعلمة توزيع رابط خاص بصيغة ?class=CODE؛ يُحفظ الرمز على جهاز
     الطالب ويُحذف من شريط العنوان حتى لا يبقى ظاهرًا في لقطات الشاشة. */
  function captureClassCodeFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('class') || params.get('classCode');
      if (code) {
        setClassCode(code);
        params.delete('class');
        params.delete('classCode');
        const qs = params.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      }
    } catch (_) {}
    return getClassCode();
  }

  function cleanText(value, max) {
    return String(value == null ? '' : value).trim().slice(0, max);
  }

  function cleanNumber(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function cleanConceptScores(scores) {
    const out = {};
    ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'].forEach(c => {
      out[c] = cleanNumber(scores && scores[c], 0, 100);
    });
    return out;
  }

  function cleanAnswers(answers, limit) {
    return (Array.isArray(answers) ? answers : []).slice(0, limit).map(a => {
      const row = {
        id: cleanText(a && a.id, 40),
        concept: /^C[1-6]$/.test(String(a && a.concept)) ? a.concept : 'C1',
        correct: !!(a && a.correct),
        seconds: cleanNumber(a && a.seconds, 0, 3600),
        hintsUsed: cleanNumber(a && a.hintsUsed, 0, 20)
      };
      if (a && ['sure', 'unsure', 'guess'].includes(a.confidence)) row.confidence = a.confidence;
      return row;
    }).filter(a => a.id);
  }

  function cleanIso(value) {
    const d = new Date(value || Date.now());
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }

  /* حمولة نهائية مختصرة تحافظ على كل ما تستخدمه تحليلات المعلم الحالية،
     وتحذف قيم الإجابات الخام والتأملات والاستجابات غير المستعملة. */
  function minimizePayload(payload) {
    const p = payload || {};
    const diag = p.diag || {};
    const book = p.book || {};
    const levels = p.levels || {};
    const mastery = p.mastery || {};
    /* صفحات الكتاب 16 بعد فصل صفحتي المهمتين: تُربط المعرّفات (p6a/p6b…)
       بأرقام العرض، والصفحات القديمة المزدوجة تُرحّل دون فقدان. */
    const bookMeta = (window.SEC6_DATA && window.SEC6_DATA.bookPages) || [];
    const totalPages = bookMeta.length || 16;
    const idByPage = {};
    bookMeta.forEach(b => { if (b && b.id) idByPage[b.page] = b.id; });
    const pageById = {};
    bookMeta.forEach(b => { if (b && b.id) pageById[b.id] = b.page; });
    pageById.p6 = 6; pageById.p9 = 10;
    const pages = {};
    for (let page = 1; page <= totalPages; page++) {
      const id = idByPage[page];
      const legacyId = page === 7 ? 'p6' : (page === 11 ? 'p9' : null);
      const raw = book.pages && ((id && book.pages[id]) || book.pages[page] || book.pages[String(page)] || book.pages['p' + page] || (legacyId && book.pages[legacyId]));
      const src = raw && typeof raw === 'object' ? raw : {};
      const pick = obj => obj && ((id && obj[id]) != null ? obj[id] : (obj[page] != null ? obj[page] : (obj[String(page)] != null ? obj[String(page)] : (obj['p' + page] != null ? obj['p' + page] : (legacyId ? obj[legacyId] : undefined)))));
      const seconds = src.seconds != null ? src.seconds : pick(book.time);
      const wrong = src.wrong != null ? src.wrong : pick(book.wrongByPage);
      pages[String(page)] = {
        concept: /^C[1-6]$/.test(String(src.concept)) ? src.concept : ((bookMeta[page - 1] && bookMeta[page - 1].concept) || ''),
        seconds: cleanNumber(legacyId && !(id && book.pages && book.pages[id]) ? 0 : seconds, 0, 7200),
        wrong: cleanNumber(legacyId && !(id && book.pages && book.pages[id]) ? 0 : wrong, 0, 100)
      };
    }
    const texts = {};
    Object.keys(book.texts || {}).slice(0, 28).forEach(key => {
      const idPart = String(key).split(':')[0];
      let page = pageById[idPart];
      if (idPart === 'p6') page = 7;
      if (!page) {
        const match = idPart.match(/^(?:p)?([1-9]|1[0-6])$/);
        if (match) page = Number(match[1]);
      }
      if (page && !texts[String(page)]) texts[String(page)] = cleanText(book.texts[key], 1000);
    });
    const attempts = (Array.isArray(mastery.attempts) ? mastery.attempts : []).slice(0, 10).map(a => ({
      score: cleanNumber(a && a.score, 0, 100),
      conceptScores: cleanConceptScores(a && a.conceptScores),
      answers: cleanAnswers(a && a.answers, 20),
      at: cleanIso(a && a.at)
    }));
    const lastAttempt = attempts[attempts.length - 1] || { score: 0, conceptScores: cleanConceptScores({}) };

    return {
      v: 2,
      id: cleanText(p.id, 40),
      name: cleanText(p.name, 80),
      section: cleanText(p.section, 12),
      device: cleanText(p.device, 20) || 'حاسوب',
      startedAt: cleanIso(p.startedAt),
      finishedAt: cleanIso(p.finishedAt),
      xp: cleanNumber(p.xp, 0, 10000),
      rank: cleanNumber(p.rank, 1, 4),
      badges: (Array.isArray(p.badges) ? p.badges : []).slice(0, 12).map(b => cleanText(b, 40)).filter(Boolean),
      certId: cleanText(p.certId, 60),
      diag: {
        done: !!diag.done,
        score: cleanNumber(diag.score, 0, 100),
        answers: cleanAnswers(diag.answers, 20),
        conceptScores: cleanConceptScores(diag.conceptScores),
        weakConcepts: (Array.isArray(diag.weakConcepts) ? diag.weakConcepts : []).filter(c => /^C[1-6]$/.test(c)).slice(0, 6),
        startLevel: cleanNumber(diag.startLevel, 1, 4)
      },
      book: {
        done: !!book.done,
        pages,
        totalSeconds: cleanNumber(book.totalSeconds, 0, 86400),
        wrong: cleanNumber(book.wrong, 0, 500),
        texts
      },
      levels: {
        currentLevel: cleanNumber(levels.currentLevel, 1, 4),
        history: (Array.isArray(levels.history) ? levels.history : []).slice(0, 12).map(h => ({
          level: cleanNumber(h && h.level, 1, 4),
          correct: cleanNumber(h && h.correct, 0, 100),
          total: cleanNumber(h && h.total, 0, 100)
        })),
        answers: cleanAnswers(levels.answers, 120),
        remedialShown: (Array.isArray(levels.remedialShown) ? levels.remedialShown : []).filter(c => /^C[1-6]$/.test(c)).slice(0, 12),
        remedialEvents: (Array.isArray(levels.remedialEvents) ? levels.remedialEvents : []).slice(0, 12).map(e => ({
          concept: /^C[1-6]$/.test(String(e && e.concept)) ? e.concept : 'C1',
          level: cleanNumber(e && e.level, 1, 4),
          checkCorrect: !!(e && e.checkCorrect)
        }))
      },
      mastery: {
        bestScore: cleanNumber(mastery.bestScore, 0, 100),
        lastScore: cleanNumber(mastery.lastScore != null ? mastery.lastScore : lastAttempt.score, 0, 100),
        conceptScores: cleanConceptScores(mastery.conceptScores || lastAttempt.conceptScores),
        attempts
      }
    };
  }

  function payloadBytes(payload) {
    return new Blob([JSON.stringify(payload)]).size;
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(bytes) : bytes.forEach((_, i) => { bytes[i] = Math.floor(Math.random() * 256); });
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function loadQueue() {
    const q = readJson(QUEUE_KEY, []);
    return Array.isArray(q) ? q.filter(x => x && x.submissionId && x.payload && x.payload.certId) : [];
  }

  function saveQueue(queue) {
    writeJson(QUEUE_KEY, queue.slice(0, 20));
  }

  function loadSent() {
    const sent = readJson(SENT_KEY, {});
    return sent && typeof sent === 'object' && !Array.isArray(sent) ? sent : {};
  }

  function emitStatus(detail) {
    try { window.dispatchEvent(new CustomEvent('sec6-direct-status', { detail })); } catch (_) {}
  }

  function statusForCertificate(certId) {
    const sent = loadSent()[certId];
    if (sent) return { state: 'sent', referenceCode: sent.referenceCode || '', sentAt: sent.sentAt || '' };
    const queued = loadQueue().find(x => x.payload.certId === certId);
    if (queued) return { state: queued.lastError ? 'waiting' : 'queued', referenceCode: '', lastError: queued.lastError || '' };
    return { state: isConfigured() ? 'not-queued' : 'disabled', referenceCode: '' };
  }

  function enqueueFinalResult(payload, classCode) {
    if (!isConfigured()) return { state: 'disabled' };
    const cleanPayload = minimizePayload(payload);
    if (!cleanPayload.name || !cleanPayload.section || !cleanPayload.certId) {
      return { state: 'invalid', message: 'بيانات النتيجة غير مكتملة' };
    }
    if (payloadBytes(cleanPayload) > MAX_PAYLOAD_BYTES) {
      return { state: 'invalid', message: 'حجم النتيجة أكبر من الحد المسموح' };
    }
    const existingSent = statusForCertificate(cleanPayload.certId);
    if (existingSent.state === 'sent') return existingSent;

    const code = normalizeClassCode(classCode || getClassCode());
    const queue = loadQueue();
    let item = queue.find(x => x.payload.certId === cleanPayload.certId);
    if (!item) {
      item = {
        submissionId: uuid(),
        classCode: code,
        payload: cleanPayload,
        queuedAt: new Date().toISOString(),
        attempts: 0,
        lastError: ''
      };
      queue.push(item);
    } else {
      item.payload = cleanPayload;
      if (code) item.classCode = code;
    }
    saveQueue(queue);
    const status = { state: code ? 'queued' : 'needs-class-code', referenceCode: '' };
    emitStatus(Object.assign({ certId: cleanPayload.certId }, status));
    if (code) flushQueue();
    return status;
  }

  async function fetchJson(url, options) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 30000) : null;
    try {
      const response = await fetch(url, Object.assign({}, options, controller ? { signal: controller.signal } : {}));
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_) {}
      return { response, data, text };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function apiHeaders(accessToken) {
    const c = config();
    const headers = {
      apikey: c.publishableKey,
      'Content-Type': 'application/json'
    };
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    return headers;
  }

  async function submitItem(item) {
    const c = config();
    const { response, data } = await fetchJson(c.projectUrl + '/rest/v1/rpc/submit_digital_shield_result', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({
        p_class_code: item.classCode,
        p_submission_id: item.submissionId,
        p_certificate_id: item.payload.certId,
        p_payload: item.payload
      })
    });
    if (!response.ok) {
      const message = (data && (data.message || data.hint || data.details)) || ('HTTP ' + response.status);
      const err = new Error(message);
      err.status = response.status;
      throw err;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.reference_code) throw new Error('لم يرجع الخادم رمزًا مرجعيًا');
    return row;
  }

  function scheduleRetry(attempts) {
    if (retryTimer) return;
    const delay = Math.min(120000, 15000 * Math.pow(2, Math.min(3, Math.max(0, (attempts || 1) - 1))));
    retryTimer = setTimeout(() => {
      retryTimer = null;
      flushQueue();
    }, delay);
  }

  async function flushQueue() {
    if (!isConfigured()) return { state: 'disabled' };
    if (flushing) return flushing;
    flushing = (async () => {
      let queue = loadQueue();
      for (const item of queue.slice()) {
        if (!item.classCode) {
          item.lastError = 'needs-class-code';
          saveQueue(queue);
          emitStatus({ certId: item.payload.certId, state: 'needs-class-code', referenceCode: '' });
          continue;
        }
        emitStatus({ certId: item.payload.certId, state: 'sending', referenceCode: '' });
        try {
          const row = await submitItem(item);
          const sent = loadSent();
          sent[item.payload.certId] = {
            referenceCode: row.reference_code,
            submissionId: item.submissionId,
            sentAt: new Date().toISOString(),
            duplicate: !!row.duplicate
          };
          writeJson(SENT_KEY, sent);
          queue = queue.filter(x => x.submissionId !== item.submissionId);
          saveQueue(queue);
          emitStatus({ certId: item.payload.certId, state: 'sent', referenceCode: row.reference_code });
        } catch (err) {
          item.attempts = (item.attempts || 0) + 1;
          item.lastError = err && err.status === 400 ? 'rejected' : 'offline-or-server';
          item.lastTriedAt = new Date().toISOString();
          saveQueue(queue);
          emitStatus({ certId: item.payload.certId, state: 'waiting', referenceCode: '', lastError: item.lastError });
          /* إعادة تلقائية متباعدة بنفس submissionId؛ آمنة ضد التكرار حتى لو
             وصل الطلب الأول وفُقد الرد. الرفض الصريح 400 لا يُعاد تلقائيًا. */
          if (err.status !== 400) scheduleRetry(item.attempts);
          if (!err.status) break;
        }
      }
      return { state: 'flushed' };
    })();
    try { return await flushing; } finally { flushing = null; }
  }

  function saveTeacherSession(session) {
    if (!session || !session.access_token) return null;
    const clean = {
      accessToken: session.access_token,
      refreshToken: session.refresh_token || '',
      expiresAt: session.expires_at ? session.expires_at * 1000 : Date.now() + ((session.expires_in || 3600) * 1000),
      email: session.user && session.user.email ? session.user.email : ''
    };
    writeJson(TEACHER_SESSION_KEY, clean);
    return clean;
  }

  function loadTeacherSession() {
    const s = readJson(TEACHER_SESSION_KEY, null);
    return s && s.accessToken ? s : null;
  }

  async function signInTeacher(email, password) {
    if (!isConfigured()) throw new Error('الإرسال المباشر غير مفعّل بعد');
    const c = config();
    const { response, data } = await fetchJson(c.projectUrl + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
    });
    if (!response.ok || !data || !data.access_token) {
      throw new Error('البريد أو كلمة السر غير صحيحة');
    }
    return saveTeacherSession(data);
  }

  async function refreshTeacherSession(session) {
    if (!session || !session.refreshToken) return null;
    const c = config();
    const { response, data } = await fetchJson(c.projectUrl + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({ refresh_token: session.refreshToken })
    });
    if (!response.ok || !data || !data.access_token) return null;
    return saveTeacherSession(data);
  }

  async function validTeacherSession() {
    let session = loadTeacherSession();
    if (!session) return null;
    if (Date.now() > session.expiresAt - 60000) {
      session = await refreshTeacherSession(session);
      if (!session) {
        try { localStorage.removeItem(TEACHER_SESSION_KEY); } catch (_) {}
      }
    }
    return session;
  }

  async function signOutTeacher() {
    const session = loadTeacherSession();
    try { localStorage.removeItem(TEACHER_SESSION_KEY); } catch (_) {}
    if (!isConfigured() || !session) return;
    try {
      const c = config();
      await fetchJson(c.projectUrl + '/auth/v1/logout', {
        method: 'POST',
        headers: apiHeaders(session.accessToken),
        body: '{}'
      });
    } catch (_) {}
  }

  async function fetchTeacherResults() {
    const session = await validTeacherSession();
    if (!session) throw new Error('انتهت جلسة المعلمة، سجّلي الدخول من جديد');
    const c = config();
    const query = '?select=id,reference_code,certificate_id,student_name,section,finished_at,payload,created_at&order=created_at.desc&limit=1000';
    const { response, data } = await fetchJson(c.projectUrl + '/rest/v1/digital_shield_results' + query, {
      method: 'GET',
      headers: apiHeaders(session.accessToken)
    });
    if (!response.ok || !Array.isArray(data)) throw new Error('تعذّر جلب النتائج المباشرة');
    return data.map(row => Object.assign({}, row.payload || {}, {
      _directId: row.id,
      _referenceCode: row.reference_code,
      _source: 'direct',
      _receivedAt: row.created_at
    }));
  }

  async function deleteTeacherResult(id) {
    const session = await validTeacherSession();
    if (!session) throw new Error('انتهت جلسة المعلمة، سجّلي الدخول من جديد');
    const c = config();
    const { response } = await fetchJson(c.projectUrl + '/rest/v1/digital_shield_results?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE',
      headers: Object.assign(apiHeaders(session.accessToken), { Prefer: 'return=minimal' })
    });
    if (!response.ok) throw new Error('تعذّر حذف النتيجة من قاعدة البيانات');
    return true;
  }

  captureClassCodeFromUrl();
  window.addEventListener('online', () => { flushQueue(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') flushQueue();
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { flushQueue(); }, { once: true });
  } else {
    setTimeout(() => { flushQueue(); }, 0);
  }

  function pendingCount() { return loadQueue().length; }

  window.SEC6_DIRECT = {
    pendingCount,
    isConfigured,
    getClassCode,
    setClassCode,
    captureClassCodeFromUrl,
    minimizePayload,
    enqueueFinalResult,
    flushQueue,
    statusForCertificate,
    signInTeacher,
    signOutTeacher,
    validTeacherSession,
    loadTeacherSession,
    fetchTeacherResults,
    deleteTeacherResult
  };
})();
