/* الدرع الرقمي - منطق التطبيق وإدارة رحلة الطالب */
(function () {
  'use strict';

  const D = window.SEC6_DATA;
  const KEY = D.storageKey;
  /* صفحات مهمات الكتاب بعد فصل صفحتي المهمتين: 16 مهمة بمهمة واحدة لكل صفحة */
  const BOOK_TOTAL = (D.bookPages || []).length || 16;
  const BOOK_PAGE_IDS = (D.bookPages || []).map(b => b.id).filter(Boolean);

  const AVATARS = [
    {
      id: 'shield',
      name: 'حارس الدرع',
      svg: '<svg viewBox="0 0 48 48" fill="none"><path d="M24 5L9 11.5V23C9 33 15.5 41 24 44C32.5 41 39 33 39 23V11.5L24 5Z" fill="#1A1650" stroke="#2DD4BF" stroke-width="2"/><circle cx="24" cy="22" r="6" stroke="#F5C451" stroke-width="2"/><path d="M24 19v6M21 22h6" stroke="#2DD4BF" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'radar',
      name: 'راصد الشبكة',
      svg: '<svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" fill="#1A1650" stroke="#2DD4BF" stroke-width="2"/><circle cx="24" cy="24" r="10" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="24" cy="24" r="3" fill="#F5C451"/><path d="M24 24L35 13" stroke="#2DD4BF" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'key',
      name: 'صانع المفاتيح',
      svg: '<svg viewBox="0 0 48 48" fill="none"><rect x="7" y="7" width="34" height="34" rx="10" fill="#1A1650" stroke="#F5C451" stroke-width="2"/><circle cx="19" cy="24" r="6" stroke="#2DD4BF" stroke-width="2"/><path d="M25 24h11M32 24v4M36 24v3" stroke="#2DD4BF" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'bio',
      name: 'خبير البصمة',
      svg: '<svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" fill="#1A1650" stroke="#A78BFA" stroke-width="2"/><path d="M16 25c0-4.4 3.6-8 8-8s8 3.6 8 8" stroke="#2DD4BF" stroke-width="2" stroke-linecap="round"/><path d="M19 29c0-2.8 2.2-5 5-5s5 2.2 5 5" stroke="#3DDC97" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="29" r="1.8" fill="#F5C451"/></svg>'
    },
    {
      id: 'falcon',
      name: 'صقر الحماية',
      svg: '<svg viewBox="0 0 48 48" fill="none"><polygon points="24,6 40,16 34,38 24,43 14,38 8,16" fill="#1A1650" stroke="#3DDC97" stroke-width="2"/><path d="M16 22l8-5 8 5-8 11-8-11z" fill="rgba(45,212,191,.18)" stroke="#2DD4BF" stroke-width="1.8"/></svg>'
    },
    {
      id: 'star',
      name: 'قائد الفريق',
      svg: '<svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" fill="#1A1650" stroke="#2DD4BF" stroke-width="2"/><path d="M24 12l3.4 7 7.6 1.1-5.5 5.4 1.3 7.5-6.8-3.6-6.8 3.6 1.3-7.5-5.5-5.4 7.6-1.1L24 12z" fill="rgba(245,196,81,.22)" stroke="#F5C451" stroke-width="1.8" stroke-linejoin="round"/></svg>'
    }
  ];

  function createDefaultState() {
    return {
      station: 'register',
      completedStations: [],
      student: {
        name: '',
        section: '6A',
        avatar: 'shield',
        agentCode: 'AG-' + String(Math.floor(1000 + Math.random() * 9000)),
        startedAt: new Date().toISOString(),
        finishedAt: null,
        device: window.innerWidth < 768 ? 'جوال' : 'حاسوب'
      },
      xp: 0,
      rank: 1,
      badges: [],
      diagnostic: { done: false, score: 0, answers: [], conceptScores: {}, weakConcepts: [], startLevel: 1 },
      book: { done: false, pages: {}, totalSeconds: 0, wrong: 0, responses: {}, texts: {} },
      levels: { currentLevel: 1, history: [], answers: [], remedialShown: [], remedialEvents: [], conceptWrong: {}, remedialAtLevel: {}, reflections: {}, session: null },
      mastery: { done: false, attempts: [], bestScore: 0, session: null },
      certId: '',
      settings: {
        theme: 'dark',
        font: 'normal',
        spacing: 'normal',
        contrast: 'normal',
        motion: 'normal',
        sound: false
      }
    };
  }

  /* ===== حفظ منفصل لكل طالب باسمه على نفس الجهاز/المتصفح =====
     لكل طالب ملف مستقل بمفتاح مرتبط باسمه المطبّع، فلا يختلط تقدم طالب
     بآخر على الجهاز نفسه. الحفظ محلي فقط (localStorage): تغيير الجهاز أو
     مسح بيانات المتصفح لا يسترجع التقدم بالاسم وحده. */
  const INDEX_KEY = 'sec6.profiles.v2';
  const SETTINGS_KEY = 'sec6.settings.v2';
  const SOUND_KEY = 'sec6.sound'; // حالة صوت واحدة للتطبيق والكتاب معًا
  const LEGACY_BOOK_KEY = 'sec6.book';
  const profileKey = norm => 'sec6.student.' + encodeURIComponent(norm);
  const bookKeyFor = norm => 'sec6.book.' + encodeURIComponent(norm);

  /* تطبيع الاسم حتى يتعرف الموقع على الطالب العائد رغم اختلاف الكتابة:
     مسافات زائدة، أشكال الألف والهمزات، التشكيل والتطويل، ة/ه، ى/ي */
  function normalizeName(name) {
    return String(name || '')
      .normalize('NFKC')
      .replace(/[ً-ٰٟۖ-ۭ]/g, '')
      .replace(/ـ/g, '')
      .replace(/[آأإٱ]/g, 'ا')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[.,،؛:!?؟'"«»()\-_]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function mergeState(parsed) {
    const base = createDefaultState();
    const merged = Object.assign(base, parsed || {});
    merged.student = Object.assign(createDefaultState().student, (parsed && parsed.student) || {});
    merged.diagnostic = Object.assign(createDefaultState().diagnostic, (parsed && parsed.diagnostic) || {});
    merged.book = Object.assign(createDefaultState().book, (parsed && parsed.book) || {});
    merged.levels = Object.assign(createDefaultState().levels, (parsed && parsed.levels) || {});
    merged.mastery = Object.assign(createDefaultState().mastery, (parsed && parsed.mastery) || {});
    merged.settings = Object.assign(createDefaultState().settings, (parsed && parsed.settings) || {});
    /* ترحيل صفحتي المهمتين القديمتين (p6/p9) إلى الصفحات المفصولة دون فقدان:
       من أنجز الصفحة المزدوجة يُحسب منجزًا لصفحتيها، والنص المكتوب ينتقل. */
    try {
      const pages = merged.book.pages || (merged.book.pages = {});
      [['p6', 'p6a', 'p6b'], ['p9', 'p9a', 'p9b']].forEach(([oldId, a, b]) => {
        if (pages[oldId]) {
          if (!pages[a]) pages[a] = Object.assign({}, pages[oldId]);
          if (!pages[b]) pages[b] = Object.assign({}, pages[oldId], { seconds: 0, wrong: 0 });
          delete pages[oldId];
        }
      });
      const texts = merged.book.texts || {};
      Object.keys(texts).forEach(k => {
        if (k.indexOf('p6:') === 0) { const nk = 'p6b:' + k.slice(3); if (texts[nk] == null) texts[nk] = texts[k]; delete texts[k]; }
      });
      merged.book.texts = texts;
      if (merged.book.responses && merged.book.responses.p6 && !merged.book.responses.p6b) {
        merged.book.responses.p6b = merged.book.responses.p6; delete merged.book.responses.p6;
      }
      if (BOOK_PAGE_IDS.length && BOOK_PAGE_IDS.every(id => pages[id])) merged.book.done = true;
    } catch (_) {}
    return merged;
  }

  function readIndex() {
    try {
      const idx = JSON.parse(localStorage.getItem(INDEX_KEY));
      if (idx && typeof idx === 'object' && idx.students) return idx;
    } catch (_) {}
    return { version: 2, current: null, students: {} };
  }

  let profileIndex = readIndex();
  let currentKey = null;      // الاسم المطبّع للطالب الحالي، أو null أثناء تسجيل طالب جديد
  let resumedStudent = false; // هل استُعيد تقدم محفوظ عند فتح الصفحة؟

  function saveIndex() {
    try { localStorage.setItem(INDEX_KEY, JSON.stringify(profileIndex)); } catch (_) {}
  }

  function loadProfile(norm) {
    try {
      const raw = localStorage.getItem(profileKey(norm));
      if (raw) return mergeState(JSON.parse(raw));
    } catch (_) {}
    return null;
  }

  function hasProgress(st) {
    return !!(st && (st.station !== 'register' || st.xp > 0 ||
      (st.diagnostic && st.diagnostic.answers && st.diagnostic.answers.length) ||
      (st.book && st.book.pages && Object.keys(st.book.pages).length) ||
      (st.completedStations && st.completedStations.length > 1)));
  }

  /* ترحيل آمن للحالة القديمة أحادية الطالب (sec6.s وحالة الكتاب القديمة)
     إلى ملف صاحب الاسم الموجود فيها، دون فقدان ودون الكتابة فوق ملف أحدث */
  function migrateLegacy() {
    let legacyName = '';
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        legacyName = (parsed && parsed.student && parsed.student.name) || '';
        const norm = normalizeName(legacyName);
        if (norm) {
          if (!localStorage.getItem(profileKey(norm))) {
            localStorage.setItem(profileKey(norm), JSON.stringify(mergeState(parsed)));
          }
          if (!profileIndex.students[norm]) {
            profileIndex.students[norm] = {
              name: legacyName.trim(),
              section: (parsed.student && parsed.student.section) || '6A',
              updatedAt: new Date().toISOString()
            };
          }
          if (!profileIndex.current) profileIndex.current = norm;
        }
        localStorage.removeItem(KEY);
      }
    } catch (_) {}
    try {
      const rawBook = localStorage.getItem(LEGACY_BOOK_KEY);
      if (rawBook) {
        const parsedBook = JSON.parse(rawBook);
        const owner = (parsedBook && parsedBook.name) || legacyName;
        const norm = normalizeName(owner);
        if (norm) {
          if (!localStorage.getItem(bookKeyFor(norm))) {
            parsedBook.name = owner;
            localStorage.setItem(bookKeyFor(norm), JSON.stringify(parsedBook));
          }
          localStorage.removeItem(LEGACY_BOOK_KEY);
        }
        /* بلا اسم صاحب: تُترك حالة الكتاب القديمة كما هي ولا تُنسب لطالب آخر */
      }
    } catch (_) {}
    saveIndex();
  }

  const params = new URLSearchParams(window.location.search);
  const isDemo = params.has('demo');
  migrateLegacy();
  if (params.has('new')) {
    /* ?new يفتح تسجيل طالب جديد فقط، ولا يمسح تقدم أي طالب محفوظ */
    profileIndex.current = null;
    saveIndex();
    try {
      params.delete('new');
      const qs = params.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    } catch (_) {}
  }

  let state = (function initialState() {
    const norm = profileIndex.current;
    if (norm) {
      const prof = loadProfile(norm);
      if (prof) {
        currentKey = norm;
        resumedStudent = hasProgress(prof);
        return prof;
      }
      profileIndex.current = null;
      saveIndex();
    }
    const draft = createDefaultState();
    try {
      const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      if (savedSettings) draft.settings = Object.assign(draft.settings, savedSettings);
      const sharedSound = localStorage.getItem(SOUND_KEY);
      if (sharedSound != null) draft.settings.sound = sharedSound === '1';
    } catch (_) {}
    return draft;
  })();

  function saveState() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); } catch (_) {}
    if (!currentKey) return; // مسودة تسجيل: لا تُكتب فوق ملف أي طالب قبل اعتماد الاسم
    try {
      localStorage.setItem(profileKey(currentKey), JSON.stringify(state));
      profileIndex.students[currentKey] = {
        name: state.student.name,
        section: state.student.section,
        updatedAt: new Date().toISOString()
      };
      profileIndex.current = currentKey;
      saveIndex();
    } catch (_) {}
    /* مزامنة سحابية مجمّعة بعد الحفظ المحلي، إن كان الطالب دخل برقمه السري */
    if (window.SEC6_PROGRESS && currentKey) window.SEC6_PROGRESS.scheduleSave();
  }

  /* ===== مزامنة التقدم عبر الأجهزة (الاسم + رقم سري من 4 أرقام) =====
     الحفظ المحلي يبقى الأساس الفوري؛ السحابة نسخة إضافية تسمح بالرجوع من
     جهاز آخر. قبل تشغيل SQL أو عند انقطاع النت يستمر كل شيء محليًا بهدوء. */
  const cloudMetaKey = norm => 'sec6.cloudMeta.' + encodeURIComponent(norm);
  let cloudNote = '';

  function readCloudMeta(norm) {
    try {
      const m = JSON.parse(localStorage.getItem(cloudMetaKey(norm)));
      if (m && typeof m === 'object') return m;
    } catch (_) {}
    return { revision: 0, section: '', updatedAt: '' };
  }

  function writeCloudMeta(norm, revision, section, updatedAt) {
    try {
      localStorage.setItem(cloudMetaKey(norm), JSON.stringify({
        revision: Number(revision) || 0,
        section: section || '',
        updatedAt: updatedAt || new Date().toISOString()
      }));
    } catch (_) {}
  }

  function buildCloudPayload() {
    if (!currentKey) return null;
    let bookState = null;
    try {
      const raw = localStorage.getItem(bookKeyFor(currentKey));
      if (raw) bookState = JSON.parse(raw);
    } catch (_) {}
    const appState = JSON.parse(JSON.stringify(state));
    delete appState.settings; // إعدادات الجهاز لا تنتقل بين الأجهزة
    return { v: 1, app: appState, book: bookState, savedAtClient: new Date().toISOString() };
  }

  function restoreCloudPayload(payload, norm) {
    if (!payload || !payload.app) return false;
    const settings = state.settings;
    state = mergeState(payload.app);
    state.settings = settings;
    currentKey = norm;
    try {
      if (payload.book && typeof payload.book === 'object') {
        localStorage.setItem(bookKeyFor(norm), JSON.stringify(payload.book));
      }
    } catch (_) {}
    return true;
  }

  function attachCloudSync(norm, section, pin, revision) {
    if (!window.SEC6_PROGRESS) return;
    window.SEC6_PROGRESS.attach(
      { norm, displayName: state.student.name, section },
      pin,
      revision,
      {
        payloadProvider: buildCloudPayload,
        onSaved: (rev, updatedAt) => writeCloudMeta(norm, rev, section, updatedAt),
        onConflict: (payload, rev, updatedAt) => {
          /* تقدم أحدث من جهاز آخر: يُحمّل بدل الكتابة فوقه بصمت */
          if (restoreCloudPayload(payload, norm)) {
            writeCloudMeta(norm, rev, section, updatedAt);
            saveStateLocalOnly();
            applySettings();
            updateHud();
            renderJourney();
            renderCurrentScreen();
            showSyncNote('وجدنا تقدمًا أحدث لك من جهاز آخر، وتم تحميله. أكمل من وين وصلت هناك.');
          }
        },
        onStatus: status => {
          if (status === 'not-enabled') cloudNote = 'المزامنة السحابية لم تُفعّل بعد؛ تقدمك محفوظ على هذا الجهاز.';
          else if (status === 'offline') cloudNote = 'لا اتصال الآن؛ تقدمك محفوظ على الجهاز وسيتزامن عند عودة النت.';
          else if (status === 'wrong-pin') cloudNote = 'الرقم السري لا يطابق التقدم السحابي؛ لم يُكتب فوق أي تقدم.';
          else if (status === 'locked') cloudNote = 'حُظر الدخول مؤقتًا لكثرة محاولات الرقم السري؛ جرّب بعد دقائق.';
          else if (status === 'synced') cloudNote = '';
        }
      }
    );
  }

  /* حفظ محلي فقط دون جدولة مزامنة (عند استعادة نسخة سحابية أحدث) */
  function saveStateLocalOnly() {
    if (!currentKey) return;
    try {
      localStorage.setItem(profileKey(currentKey), JSON.stringify(state));
      profileIndex.students[currentKey] = {
        name: state.student.name,
        section: state.student.section,
        updatedAt: new Date().toISOString()
      };
      profileIndex.current = currentKey;
      saveIndex();
    } catch (_) {}
  }

  function showSyncNote(text) {
    const box = document.getElementById('welcomeBack');
    if (!box) return;
    box.innerHTML = '<span>' + escapeHtml(text) + '</span>' +
      '<button type="button" class="welcome-close" aria-label="إغلاق التنبيه">✕</button>';
    box.classList.remove('hidden');
    box.querySelector('.welcome-close').addEventListener('click', () => box.classList.add('hidden'));
    clearTimeout(welcomeTimer);
    welcomeTimer = setTimeout(() => box.classList.add('hidden'), 9000);
  }

  /* حفظ فوري عند إغلاق الرابط أو إخفاء الصفحة حتى لا تضيع آخر خطوة */
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
  });

  function stationLabel(id) {
    const st = (D.stations || []).find(s => s.id === id);
    return st ? st.label : '';
  }

  let welcomeTimer;
  function showWelcomeBack() {
    const box = document.getElementById('welcomeBack');
    if (!box || !state.student.name) return;
    const where = stationLabel(state.station);
    box.innerHTML = '<span>أهلًا بعودتك يا <strong>' + escapeHtml(state.student.name) + '</strong>، أكمل من وين وقفت' +
      (where && state.station !== 'register' ? ' — وصلت إلى: ' + escapeHtml(where) : '') + '.</span>' +
      '<button type="button" class="welcome-close" aria-label="إغلاق رسالة العودة">✕</button>';
    box.classList.remove('hidden');
    box.querySelector('.welcome-close').addEventListener('click', () => box.classList.add('hidden'));
    clearTimeout(welcomeTimer);
    welcomeTimer = setTimeout(() => box.classList.add('hidden'), 8000);
  }

  /* تبديل الطالب: يحفظ تقدم الحالي ويفتح التسجيل لطالب آخر دون مسح أي تقدم */
  function switchStudent() {
    saveState();
    if (window.SEC6_PROGRESS) {
      window.SEC6_PROGRESS.flush();
      window.SEC6_PROGRESS.forgetPin();
    }
    cloudNote = '';
    currentKey = null;
    profileIndex.current = null;
    saveIndex();
    const settings = state.settings;
    state = createDefaultState();
    state.settings = settings;
    const box = document.getElementById('welcomeBack');
    if (box) box.classList.add('hidden');
    applySettings();
    updateHud();
    renderJourney();
    renderCurrentScreen();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    sayMascot('اكتب اسم الطالب الجديد، أو اسمك إذا كان لك تقدم محفوظ لتكمل من مكانك.', 'celebrate');
  }

  function paintSwitchBtn() {
    const btn = document.getElementById('switchStudentBtn');
    if (btn) btn.classList.toggle('hidden', !currentKey);
  }

  /* العنوان يظهر مباشرة حتى تبقى الحروف العربية متصلة وواضحة */
  function decryptText(el, finalStr) {
    if (el) el.textContent = finalStr;
  }

  /* مؤثرات ناعمة هادئة وواضحة عبر المحرك المشترك مع الكتاب (مغلقة افتراضيًا) */
  function sfx(kind) {
    if (window.SoftSfx) window.SoftSfx.play(kind, !!state.settings.sound);
  }

  let mascotHideTimer;
  function sayMascot(text, mood) {
    const bubble = document.getElementById('mascotBubble');
    const txt = document.getElementById('mascotText');
    const btn = document.getElementById('mascotBtn');
    if (!bubble || !txt || !btn) return;
    txt.textContent = text;
    /* على شاشات المهمات لا تظهر الفقاعة تلقائيًا حتى لا تحجب المحتوى؛
       تظهر فقط حين يضغط الطالب زر حارس في الأعلى. */
    if (!document.body.classList.contains('task-focus')) bubble.classList.remove('hidden');
    else bubble.classList.add('hidden');
    btn.classList.remove('celebrate', 'nudge');
    void btn.offsetWidth;
    if (mood === 'celebrate') btn.classList.add('celebrate');
    if (mood === 'nudge') btn.classList.add('nudge');
    clearTimeout(mascotHideTimer);
    mascotHideTimer = setTimeout(() => bubble.classList.add('hidden'), 4500);
  }

  function syncSoundToBook() {
    try { localStorage.setItem(SOUND_KEY, state.settings.sound ? '1' : '0'); } catch (_) {}
    const frame = document.getElementById('bookIframe');
    if (frame && frame.contentWindow) {
      try { frame.contentWindow.postMessage({ source: 'app', type: 'sound', on: !!state.settings.sound }, '*'); } catch (_) {}
    }
  }

  function applySettings() {
    const r = document.documentElement;
    r.setAttribute('data-theme', state.settings.theme);
    r.setAttribute('data-font', state.settings.font);
    r.setAttribute('data-spacing', state.settings.spacing);
    r.setAttribute('data-contrast', state.settings.contrast);
    r.setAttribute('data-motion', state.settings.motion);
    document.querySelectorAll('.seg-btn').forEach(b => {
      const k = b.dataset.set;
      b.classList.toggle('active', state.settings[k] === b.dataset.val);
      b.setAttribute('aria-pressed', String(state.settings[k] === b.dataset.val));
    });
    const sb = document.getElementById('soundBtn');
    if (sb) {
      const on = !!state.settings.sound;
      sb.setAttribute('aria-pressed', String(on));
      sb.classList.toggle('is-on', on);
      /* أيقونة فقط: سماعة مع X عند الإيقاف، وسماعة مع موجات عند التشغيل */
      sb.setAttribute('aria-label', on ? 'إيقاف الصوت' : 'تشغيل الصوت');
      sb.setAttribute('title', on ? 'إيقاف الصوت' : 'تشغيل الصوت');
      sb.innerHTML = '<span class="sound-icon" aria-hidden="true">' + (on
        ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2DD4BF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
        : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>')
        + '</span>';
    }
    syncSoundToBook();
    /* زر الصوت الواحد: الموسيقى الخلفية المستمرة والمؤثرات معًا.
       إن كانت الحالة المحفوظة «شغال» تبدأ الموسيقى عند أول تفاعل. */
    if (window.SoftSfx && window.SoftSfx.setMusic) window.SoftSfx.setMusic(!!state.settings.sound);
  }

  function updateHud() {
    const xpEl = document.getElementById('hudXp');
    const rkEl = document.getElementById('hudRank');
    const rk = D.ranks[state.rank] || D.ranks[1];
    if (xpEl) xpEl.innerHTML = '<span class="num">' + state.xp + '</span> XP';
    if (rkEl) rkEl.textContent = 'رتبة: ' + rk.title;
    paintSwitchBtn();
  }

  function renderJourney() {
    const track = document.getElementById('journeyTrack');
    if (!track) return;
    track.innerHTML = D.stations.map((st, idx) => {
      const done = state.completedStations.includes(st.id);
      const active = state.station === st.id;
      const cls = ['j-step'];
      if (done) cls.push('done');
      if (active) cls.push('active');
      if (isDemo && !done && !active) cls.push('demo-unlocked');
      const locked = !isDemo && !done && !active;
      return '<button type="button" class="' + cls.join(' ') + '" data-station="' + st.id + '" ' +
        (locked ? 'disabled title="مقفلة: أكمل المحطة الحالية أولًا" aria-label="' + st.label + '، مقفلة: أكمل المحطة الحالية أولًا"' : 'aria-label="' + st.label + (done ? '، مكتملة' : '، المحطة الحالية') + '"') + '>' +
        '<span class="j-num" aria-hidden="true">' + (done ? '✓' : locked ? '🔒' : idx + 1) + '</span>' +
        '<span>' + st.label + '</span></button>';
    }).join('');

    track.querySelectorAll('.j-step').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.station;
        if (isDemo || state.completedStations.includes(target) || state.station === target) {
          goStation(target);
        }
      });
    });
  }

  function goStation(stId) {
    state.station = stId;
    saveState();
    renderJourney();
    renderCurrentScreen();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCurrentScreen() {
    const main = document.getElementById('appMain');
    if (!main) return;
    /* الانتقال لشاشة أخرى يوقف قراءة السؤال السابقة */
    if (window.QuestionVoice) window.QuestionVoice.stop();
    document.body.classList.toggle('task-focus', state.station === 'book' || state.station === 'levels');
    document.body.classList.toggle('cert-focus', state.station === 'certificate' || state.station === 'code');
    if (state.station === 'register') {
      renderRegisterScreen(main);
    } else if (state.station === 'diagnostic') {
      renderDiagnosticScreen(main);
    } else if (state.station === 'book') {
      renderBookScreen(main);
    } else if (state.station === 'levels') {
      renderLevelsScreen(main);
    } else if (state.station === 'mastery') {
      renderMasteryScreen(main);
    } else if (state.station === 'certificate' || state.station === 'code') {
      renderEndScreen(main);
    }
  }

  /* ============ المحطة 2: الاختبار القبلي التشخيصي (8 أسئلة بلا تلميحات) ============ */
  function renderDiagnosticScreen(main) {
    const E = window.SEC6_ENGINE;
    const questions = D.bank.diagnostic || [];
    if (state.diagnostic.done) {
      renderDiagnosticSummary(main);
      return;
    }

    let qIdx = state.diagnostic.answers.length;
    if (qIdx >= questions.length) {
      /* أُغلق الرابط بعد آخر إجابة قبل إظهار النتيجة: تُحسب النتيجة من الإجابات المحفوظة */
      finishDiagnostic(main, E);
      return;
    }

    function drawDiagQ() {
      const q = questions[qIdx];
      const pct = Math.round((qIdx / questions.length) * 100);
      main.innerHTML = `
        <section class="screen">
          <div class="card">
            <div class="sec-head">
              <div>
                <span class="kicker">DIAGNOSTIC SCAN · NO HINTS</span>
                <h2 style="margin:4px 0 0">الاختبار القبلي التشخيصي</h2>
              </div>
              <span class="stamp-secret">سري للغاية</span>
            </div>
            <p style="color:var(--tx2);margin:0 0 12px">أجب عن الأسئلة الثمانية لنحدد نقطة انطلاقك في الوكالة والمفاهيم التي تحتاج تركيزًا. (بدون تلميحات)</p>
            <div class="q-progress-bar" aria-label="تقدم الاختبار القبلي"><i style="width:${pct}%"></i></div>
            <div id="diagQBox"></div>
          </div>
        </section>
      `;
      const box = document.getElementById('diagQBox');
      E.renderQuestion(box, q, {
        showConfidence: false,
        showHints: false,
        showFeedback: false,
        badgeText: 'سؤال <bdi class="num">' + (qIdx + 1) + '</bdi> من <bdi class="num">' + questions.length + '</bdi>',
        onSubmit: res => {
          state.diagnostic.answers.push(res);
          sfx(res.correct ? 'ok' : 'bad');
          qIdx++;
          saveState();
          if (qIdx < questions.length) {
            drawDiagQ();
          } else {
            finishDiagnostic(main, E);
          }
        }
      });
    }

    sayMascot('اقرأ كل سؤال بهدوء، هذه الجولة تحدد خطة تدريبك الخاصة.', 'celebrate');
    drawDiagQ();
  }

  function finishDiagnostic(main, E) {
    const evalRes = E.evaluateDiagnostic(state.diagnostic.answers);
    state.diagnostic = Object.assign(state.diagnostic, evalRes, { done: true });
    state.levels.currentLevel = evalRes.startLevel;
    state.rank = evalRes.startLevel;
    if (!state.completedStations.includes('diagnostic')) {
      state.completedStations.push('diagnostic');
      state.xp += 40;
    }
    saveState();
    updateHud();
    renderJourney();
    renderDiagnosticSummary(main);
    sayMascot('انتهى الفحص التشخيصي! لنفتح الآن الملف السري للتدريب.', 'celebrate');
  }

  function renderDiagnosticSummary(main) {
    const diag = state.diagnostic;
    const rk = D.ranks[diag.startLevel] || D.ranks[1];
    main.innerHTML = `
      <section class="screen">
        <div class="card">
          <div class="sec-head">
            <div>
              <span class="kicker">DIAGNOSTIC REPORT</span>
              <h2 style="margin:4px 0 0">نتيجة الفحص التشخيصي</h2>
            </div>
            <span class="stamp-secret">تم الفحص ✓</span>
          </div>

          <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin:14px 0">
            <div class="stat-pill xp" style="font-size:1.1rem;padding:10px 18px">النتيجة القبلية: <span class="num">${diag.score}%</span></div>
            <div class="stat-pill rank" style="font-size:1.05rem;padding:10px 18px">رتبة البدء: ${rk.title} (${rk.official})</div>
          </div>

          <h3 style="margin:18px 0 8px;font-size:1.1rem">خريطة المفاهيم الستة:</h3>
          <div class="diag-summary-grid">
            ${Object.keys(D.concepts).map(cId => {
              const pct = diag.conceptScores[cId] ?? 0;
              const isWeak = pct < 50;
              return `<div class="concept-pill-card ${isWeak ? 'weak' : 'strong'}">
                <div>
                  <strong style="display:block;font-size:.92rem">${D.concepts[cId].name}</strong>
                  <span style="font-size:.8rem;color:${isWeak ? 'var(--coral)' : 'var(--ok)'}">${isWeak ? 'مجال يحتاج دعمًا' : 'نقطة قوة'}</span>
                </div>
                <span class="num" style="font-weight:700;font-size:1.05rem">${pct}%</span>
              </div>`;
            }).join('')}
          </div>

          <div class="mt-24" style="display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap">
            <button type="button" id="goBookBtn" class="btn btn-primary">
              <span>فتح الملف السري التفاعلي 3D</span>
              <span aria-hidden="true">←</span>
            </button>
          </div>
        </div>
      </section>
    `;
    document.getElementById('goBookBtn').addEventListener('click', () => {
      sfx('tap');
      goStation('book');
    });
  }

  /* ============ المحطة 3: الكتاب التفاعلي 3D الجاهز (/book) ============ */
  let bookMsgBound = false;
  function renderBookScreen(main) {
    const focus = (state.diagnostic.weakConcepts || []).join(',');
    const src = 'book/index.html?embed=1&name=' + encodeURIComponent(state.student.name || 'المتعلّم') +
      '&student=' + encodeURIComponent(currentKey || normalizeName(state.student.name)) +
      (focus ? '&focus=' + encodeURIComponent(focus) : '');

    main.innerHTML = `
      <section class="screen task-screen book-screen">
        <div class="task-bar" aria-live="polite">
          <p class="task-bar-text"><strong id="bookProgressText"></strong> <span id="bookNextText"></span></p>
          <button type="button" id="continueLevelsBtn" class="btn btn-primary">الانتقال إلى المهمات التكيفية ←</button>
        </div>
        <div class="book-frame-wrap">
          <iframe id="bookIframe" class="book-frame" src="${src}" title="الملف السري للتدريب – الكتاب التفاعلي 3D"></iframe>
        </div>
      </section>
    `;

    sayMascot('أنجز مهام الكتاب الـ' + BOOK_TOTAL + '، مهمة واحدة في كل صفحة، ثم اضغط «انطلق إلى المهمات».', 'celebrate');
    const contBtn = document.getElementById('continueLevelsBtn');
    const paintBookNext = () => {
      const doneCount = BOOK_PAGE_IDS.filter(id => (state.book.pages || {})[id]).length;
      const nt = document.getElementById('bookNextText');
      const pt = document.getElementById('bookProgressText');
      if (!nt || !pt || !contBtn) return;
      pt.textContent = 'أنجزت ' + doneCount + ' من ' + BOOK_TOTAL + ' مهمة في الكتاب.';
      if (state.book.done || isDemo) {
        nt.textContent = 'اكتمل الكتاب؛ يمكنك الانتقال إلى المهمات التكيفية.';
        contBtn.disabled = false; contBtn.removeAttribute('aria-disabled');
      } else {
        nt.textContent = 'أكمل المهمات المتبقية داخل الكتاب؛ تُفتح المهمات التكيفية عند الإكمال.';
        contBtn.disabled = true; contBtn.setAttribute('aria-disabled','true');
        contBtn.title = 'مقفلة حتى إكمال مهام الكتاب الـ' + BOOK_TOTAL;
      }
    };
    paintBookNext();
    window.__paintBookNext = paintBookNext;
    if (contBtn) contBtn.addEventListener('click', () => { if (state.book.done || isDemo) goStation('levels'); });

    if (!bookMsgBound) {
      bookMsgBound = true;
      window.addEventListener('message', e => {
        const m = e.data;
        if (!m || m.source !== 'book') return;
        if (m.type === 'sound') {
          state.settings.sound = !!m.on;
          saveState(); applySettings();
          return;
        }
        if (m.type === 'voice-duck') {
          /* قراءة سؤال داخل الكتاب: موسيقى الأم تخفت ثم تعود */
          if (window.SoftSfx && window.SoftSfx.duckMusic) window.SoftSfx.duckMusic(!!m.on);
          return;
        }
        if (m.type === 'interaction') {
          /* أول تفاعل داخل الكتاب يبدأ الموسيقى إن كانت الحالة «شغال» */
          if (state.settings.sound && window.SoftSfx && window.SoftSfx.userGesture) window.SoftSfx.userGesture();
          return;
        }
        if (m.type === 'book-state') {
          if (window.SEC6_PROGRESS && currentKey && m.student === currentKey) {
            window.SEC6_PROGRESS.scheduleSave();
          }
          return;
        }
        if (m.type === 'ready') syncSoundToBook();
        if (m.type === 'ready' && Array.isArray(m.donePages)) {
          /* مزامنة مهام الكتاب المنجزة المحفوظة للطالب الحالي عند فتح الكتاب */
          m.donePages.filter(pageId => BOOK_PAGE_IDS.includes(pageId)).forEach(pageId => {
            if (!state.book.pages[pageId]) {
              state.book.pages[pageId] = { concept: '', seconds: 0, wrong: 0, response: '' };
            }
          });
          if (BOOK_PAGE_IDS.every(id => state.book.pages[id]) && !state.book.done) {
            state.book.done = true;
            if (!state.badges.includes('navigator')) state.badges.push('navigator');
            if (!state.completedStations.includes('book')) {
              state.completedStations.push('book');
              state.xp += 60;
            }
            updateHud();
            renderJourney();
          }
          saveState();
          if (window.__paintBookNext) window.__paintBookNext();
        }
        if (m.type === 'page-done') {
          state.book.pages[m.pageId] = {
            concept: m.concept || '',
            seconds: m.seconds || 0,
            wrong: m.wrong || 0,
            response: m.response || ''
          };
          saveState();
          if (window.__paintBookNext) window.__paintBookNext();
        }
        if (m.type === 'complete') {
          state.book.done = true;
          const completedPages = {};
          Object.keys(m.pages || state.book.pages || {}).forEach(pageId => {
            const raw = (m.pages || {})[pageId];
            const previous = state.book.pages[pageId] || {};
            const meta = (D.bookPages || []).find(p => p.id === pageId) || {};
            completedPages[pageId] = Object.assign({}, previous, raw && typeof raw === 'object' ? raw : {}, {
              concept: (raw && raw.concept) || previous.concept || meta.concept || '',
              seconds: Math.round(Number((raw && raw.seconds) || (m.time && m.time[pageId]) || previous.seconds || 0)),
              wrong: Number((raw && raw.wrong) || (m.wrong && typeof m.wrong === 'object' ? m.wrong[pageId] : 0) || previous.wrong || 0),
              response: (raw && raw.response) || (m.responses && m.responses[pageId]) || previous.response || ''
            });
          });
          state.book.pages = completedPages;
          state.book.totalSeconds = m.totalSeconds || 0;
          state.book.wrong = typeof m.wrong === 'number'
            ? m.wrong
            : Object.values(m.wrong || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
          state.book.responses = m.responses || {};
          state.book.texts = m.texts || {};
          if (!state.badges.includes('navigator')) state.badges.push('navigator');
          if (!state.completedStations.includes('book')) {
            state.completedStations.push('book');
            state.xp += 60;
          }
          saveState();
          updateHud();
          renderJourney();
          sfx('done');
          sayMascot('أحسنت! أتممت الملف السري بنجاح وحصلت على وسام المتصفح الآمن.', 'celebrate');
          goStation('levels');
        }
      });
    }
  }

  function openBookPageModal(pageNum) {
    const existing = document.getElementById('remedialBookModal');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.id = 'remedialBookModal';
    div.className = 'modal-backdrop';
    div.innerHTML = `
      <div class="modal-card" style="max-width:980px;width:95%;padding:16px">
        <div class="sec-head" style="margin-bottom:10px">
          <h3 style="margin:0">مراجعة صفحة <span class="num">${pageNum}</span> من الملف السري</h3>
          <button type="button" id="closeRemBookBtn" class="icon-btn btn-ghost" aria-label="إغلاق">✕</button>
        </div>
        <div class="book-frame-wrap" style="height:68vh;min-height:420px">
          <iframe id="remBookFrame" class="book-frame" src="book/index.html?embed=1&name=${encodeURIComponent(state.student.name || 'المتعلّم')}&student=${encodeURIComponent(currentKey || normalizeName(state.student.name))}" title="مراجعة صفحة الكتاب"></iframe>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    const frame = div.querySelector('#remBookFrame');
    frame.addEventListener('load', () => {
      try {
        if (frame.contentWindow && frame.contentWindow.BookAPI) {
          frame.contentWindow.BookAPI.goPage(pageNum);
        }
      } catch (_) {}
    });
    div.querySelector('#closeRemBookBtn').addEventListener('click', () => div.remove());
    div.addEventListener('click', e => { if (e.target === div) div.remove(); });
  }

  /* ============ المحطة 4: المستويات الأربعة التكيفية ============ */
  function awardBadge(id) {
    if (!state.badges.includes(id)) state.badges.push(id);
  }

  function renderLevelsScreen(main) {
    if (!state.book.done && !isDemo) {
      goStation('book');
      return;
    }
    const E = window.SEC6_ENGINE;
    const lvl = state.levels.currentLevel || 1;
    const rk = D.ranks[lvl] || D.ranks[1];
    const pool = (D.bank.levels[String(lvl)] || []).slice();
    const savedSession = state.levels.session && state.levels.session.level === lvl ? state.levels.session : null;
    let qIdx = savedSession ? (savedSession.qIdx || 0) : 0;
    let levelAnswers = savedSession ? (savedSession.levelAnswers || []) : [];
    /* بطاقة المعالجة: أخطاء كل مفهوم تُتتبَّع عبر الجلسة كلها (لا داخل
       مستوى واحد أسئلته من مفاهيم مختلفة)، وتُبذر مرة من أخطاء القبلي
       بسقف خطأ واحد لكل مفهوم، فخطأ تكيفي واحد في مفهوم ضعيف قبليًا
       يكفي لعرض الدعم، وخطآن تكيفيان يكفيان دائمًا. */
    if (!state.levels.conceptWrong || typeof state.levels.conceptWrong !== 'object') state.levels.conceptWrong = {};
    if (!state.levels.remedialSeeded) {
      (state.diagnostic.answers || []).forEach(a => {
        if (a && !a.correct && a.concept) state.levels.conceptWrong[a.concept] = Math.min(1, (state.levels.conceptWrong[a.concept] || 0) + 1);
      });
      state.levels.remedialSeeded = true;
    }
    if (!Array.isArray(state.levels.remedialEvents)) state.levels.remedialEvents = [];
    if (!state.levels.remedialAtLevel || typeof state.levels.remedialAtLevel !== 'object') state.levels.remedialAtLevel = {};
    let pendingRemedial = savedSession ? (savedSession.pendingRemedial || null) : null;
    let remedialThisLevel = savedSession ? (savedSession.remedialThisLevel || 0) : 0;
    /* أُغلق الرابط بعد تأكيد إجابة السؤال الحالي: نكمل من السؤال التالي
       حتى لا تتكرر الإجابة ولا نقاطها (إلا إذا كانت بطاقة دعم بانتظاره) */
    if (savedSession && savedSession.answeredCurrent && !pendingRemedial) qIdx++;
    let answeredCurrent = false;
    const persistLevelSession = () => { state.levels.session = { level: lvl, qIdx, levelAnswers, pendingRemedial, remedialThisLevel, answeredCurrent }; saveState(); };

    function drawLevelQ() {
      if (pendingRemedial) {
        const rc = D.remedialCards[pendingRemedial.concept] || D.remedialCards.C1;
        const altQ = (D.bank.diagnostic || []).find(x => x.concept === pendingRemedial.concept) || pool[0];
        document.body.classList.add('task-focus');
        main.innerHTML = `
          <section class="screen task-screen">
            <div class="task-progress-row"><span class="task-progress-title">المهمات التكيفية · بطاقة دعم</span></div>
            <div class="card task-card">
              <div class="remedial-card">
                <h3>بطاقة معالجة · ${rc.title}</h3>
                <p style="margin:0 0 10px">${rc.summary}</p>
                ${rc.example ? `<p class="remedial-example">${rc.example}</p>` : ''}
                <button type="button" id="openRemPageBtn" class="btn btn-gold">افتح صفحة <span class="num">${rc.bookPage}</span> في الكتاب</button>
              </div>
              <p class="remedial-check-note">سؤال تحقق قصير بعد الشرح، ثم تكمل مهمتك من مكانك:</p>
              <div id="altQWrap" class="mt-18"></div>
            </div>
          </section>
        `;
        document.getElementById('openRemPageBtn').addEventListener('click', () => openBookPageModal(rc.bookPage));
        E.renderQuestion(document.getElementById('altQWrap'), altQ, {
          showConfidence: false,
          showHints: true,
          showFeedback: true,
          badgeText: 'سؤال دعم إضافي',
          taskLayout: true,
          onSubmit: res => {
            const concept = pendingRemedial.concept;
            state.levels.remedialEvents.push({ concept, level: lvl, checkCorrect: !!(res && res.correct), at: new Date().toISOString() });
            state.levels.conceptWrong[concept] = 0;
            state.levels.remedialAtLevel[concept] = lvl;
            pendingRemedial = null;
            persistLevelSession();
            const nextBtn = document.createElement('button');
            nextBtn.className = 'btn btn-primary mt-12';
            nextBtn.textContent = 'متابعة المهمة ←';
            nextBtn.addEventListener('click', advanceLevelLoop);
            document.getElementById('altQWrap').appendChild(nextBtn);
          }
        });
        return;
      }

      if (qIdx >= pool.length) { finishLevel(); return; }
      const q = pool[qIdx];
      const pct = Math.round(((qIdx + 1) / pool.length) * 100);
      const lvlNames = { 1: 'الأول', 2: 'الثاني', 3: 'الثالث', 4: 'الرابع' };
      document.body.classList.add('task-focus');
      main.innerHTML = `
        <section class="screen task-screen">
          <div class="task-progress-row">
            <span class="task-progress-title">المهمات التكيفية · المستوى ${lvlNames[lvl] || lvl}</span>
            <div class="q-progress-bar" role="progressbar" aria-valuenow="${qIdx + 1}" aria-valuemax="${pool.length}" aria-label="تقدم المهمات"><i style="width:${pct}%"></i></div>
            <span class="task-progress-count">سؤال ${qIdx + 1} من ${pool.length}</span>
          </div>
          <div class="card task-card">
            <div id="lvlQBox"></div>
          </div>
          <p class="task-saved-note">تقدمك محفوظ · تكمل من هنا إذا أغلقت الرابط</p>
        </section>
      `;

      E.renderQuestion(document.getElementById('lvlQBox'), q, {
        showConfidence: true,
        showHints: true,
        showFeedback: true,
        badgeText: ({ classify: 'سحب وإفلات', order: 'ترتيب', match: 'مطابقة', multi: 'اختر كل ما ينطبق', fill: 'إكمال', tf: 'صح أم خطأ' })[q.type] || 'سؤال واحد',
        taskLayout: true,
        onHintUsed: () => {
          state.xp = Math.max(0, state.xp - 5);
          saveState();
          updateHud();
        },
        onSubmit: res => {
          res.level = lvl;
          levelAnswers.push(res);
          state.levels.answers.push(res);
          if (res.correct) {
            state.xp += 20;
            state.levels.conceptWrong[q.concept] = 0;
            sfx('ok');
            sayMascot('عمل ممتاز يا عميل! أضفنا 20 XP إلى رصيدك.', 'celebrate');
            if (q.concept === 'C1') awardBadge('privacy');
            if (q.concept === 'C3') awardBadge('biometrics');
            if (q.concept === 'C5') awardBadge('passwords');
            if (q.concept === 'C6') awardBadge('fraud');
          } else {
            state.levels.conceptWrong[q.concept] = (state.levels.conceptWrong[q.concept] || 0) + 1;
            sfx('bad');
            sayMascot('لا بأس، الخطأ يعلمنا! راجع التفسير وصفحة الكتاب.', 'nudge');
            /* حدّ واضح: خطآن متراكمان في نفس المفهوم عبر الجلسة، بحد أقصى
               بطاقتين في المستوى الواحد حتى لا تتكرر بإزعاج؛ الباقي ينتظر
               المستوى/المحاولة التالية وعدّاده محفوظ. */
            if (state.levels.conceptWrong[q.concept] >= 2 && remedialThisLevel < 2) {
              pendingRemedial = { concept: q.concept };
              remedialThisLevel++;
              state.levels.remedialShown.push(q.concept);
            }
          }
          answeredCurrent = true;
          persistLevelSession();
          updateHud();

          const nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'btn btn-primary mt-18';
          nextBtn.textContent = pendingRemedial ? 'عرض بطاقة المعالجة ←' : (qIdx + 1 < pool.length ? 'السؤال التالي ←' : 'إنهاء المستوى وعرض النتيجة ←');
          nextBtn.addEventListener('click', () => {
            if (pendingRemedial) drawLevelQ();
            else advanceLevelLoop();
          });
          document.getElementById('lvlQBox').appendChild(nextBtn);
        }
      });
    }

    function advanceLevelLoop() {
      qIdx++;
      answeredCurrent = false;
      persistLevelSession();
      if (qIdx < pool.length) {
        drawLevelQ();
      } else {
        finishLevel();
      }
    }

    function finishLevel() {
      document.body.classList.remove('task-focus');
      state.levels.session = null;
      const correctCount = levelAnswers.filter(a => a.correct).length;
      const passed = correctCount >= 5;
      state.levels.history.push({ level: lvl, correct: correctCount, total: pool.length, at: new Date().toISOString() });
      if (passed && lvl < 4) {
        state.levels.currentLevel = lvl + 1;
        state.rank = lvl + 1;
      }
      const canMastery = lvl >= 3 && passed;
      if (canMastery && !state.completedStations.includes('levels')) {
        state.completedStations.push('levels');
      }
      saveState();
      updateHud();
      renderJourney();

      main.innerHTML = `
        <section class="screen">
          <div class="card">
            <div class="sec-head">
              <div>
                <span class="kicker">تقرير المستوى</span>
                <h2 style="margin:4px 0 0">أنهيت مستوى ${rk.title} (${rk.official})</h2>
              </div>
              <span class="stamp-secret">${passed ? 'ترقية معتمدة ✓' : 'مراجعة مطلوبة'}</span>
            </div>

            <p style="font-size:1.05rem">نتيجتك في هذا المستوى: <strong class="num" style="color:var(--teal)">${correctCount} / ${pool.length}</strong>
              ${passed ? (lvl < 4 ? ' — تهانينا! تمّت ترقيتك إلى الرتبة التالية.' : ' — وصلت إلى أعلى رتبة في الوكالة!') : ' — تحتاج 5 من 6 للترقية، يمكنك إعادة المحاولة لتثبيت المهارة.'}
            </p>

            <div class="badges-row">
              ${D.badges.map(b => {
                const earned = state.badges.includes(b.id);
                return `<div class="badge-card ${earned ? 'earned' : ''}">
                  <div>${earned ? '🏅' : '🔒'}</div>
                  <strong>${b.title}</strong>
                  <span>${b.desc}</span>
                </div>`;
              }).join('')}
            </div>

            <div class="card mt-18" style="background:var(--card2)">
              <h3 style="margin:0 0 10px;font-size:1.05rem">سجل المتعلم (تأمل قصير)</h3>
              <div class="field-group">
                <label class="field-label" for="refLearned">ما الذي تعلمته في هذا المستوى؟</label>
                <input id="refLearned" class="text-input" type="text" placeholder="اكتب فكرة تعلمتها..." value="${escapeHtml((state.levels.reflections[lvl] && state.levels.reflections[lvl].learned) || '')}">
              </div>
              <div class="field-group" style="margin-bottom:0">
                <label class="field-label" for="refHard">ما الذي ما زال صعبًا وتود مراجعته؟</label>
                <input id="refHard" class="text-input" type="text" placeholder="اختياري..." value="${escapeHtml((state.levels.reflections[lvl] && state.levels.reflections[lvl].hard) || '')}">
              </div>
            </div>

            <div class="mt-24" style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">
              ${!passed ? `<button type="button" id="retryLvlBtn" class="btn btn-gold">إعادة محاولة المستوى</button>` : ''}
              ${passed && lvl < 4 ? `<button type="button" id="nextLvlBtn" class="btn btn-primary">${lvl === 3 ? 'الترقية لقائد فريق الحماية (المستوى 4)' : 'الانتقال للمستوى التالي ←'}</button>` : ''}
              ${canMastery || isDemo ? `<button type="button" id="goMasteryBtn" class="btn btn-gold">الدخول إلى اختبار الإتقان ←</button>` : ''}
            </div>
          </div>
        </section>
      `;

      const saveRef = () => {
        state.levels.reflections[lvl] = {
          learned: (document.getElementById('refLearned').value || '').trim(),
          hard: (document.getElementById('refHard').value || '').trim()
        };
        saveState();
      };
      document.getElementById('refLearned').addEventListener('input', saveRef);
      document.getElementById('refHard').addEventListener('input', saveRef);

      const retryBtn = document.getElementById('retryLvlBtn');
      if (retryBtn) retryBtn.addEventListener('click', () => { saveRef(); renderLevelsScreen(main); });
      const nextLvlBtn = document.getElementById('nextLvlBtn');
      if (nextLvlBtn) nextLvlBtn.addEventListener('click', () => { saveRef(); renderLevelsScreen(main); });
      const goMasteryBtn = document.getElementById('goMasteryBtn');
      if (goMasteryBtn) goMasteryBtn.addEventListener('click', () => { saveRef(); goStation('mastery'); });
    }

    drawLevelQ();
  }

  /* ============ المحطة 5: اختبار الإتقان (10 أسئلة، 80%) ============ */
  function renderMasteryScreen(main) {
    if (!state.completedStations.includes('levels') && !isDemo) {
      goStation('levels');
      return;
    }
    const E = window.SEC6_ENGINE;
    let questions;
    let qIdx = 0;
    let attemptAnswers = [];
    if (state.mastery.session && Array.isArray(state.mastery.session.order) && state.mastery.session.order.length) {
      const byId = {}; (D.bank.mastery || []).forEach(q => { byId[q.id] = q; });
      questions = state.mastery.session.order.map(id => byId[id]).filter(Boolean);
      qIdx = Math.min(state.mastery.session.qIdx || 0, questions.length - 1);
      attemptAnswers = state.mastery.session.attemptAnswers || [];
    } else {
      questions = E.shuffle(D.bank.mastery || []);
      state.mastery.session = { order: questions.map(q => q.id), qIdx: 0, attemptAnswers: [] };
      saveState();
    }

    function drawMasteryQ() {
      const q = questions[qIdx];
      const pct = Math.round((qIdx / questions.length) * 100);
      main.innerHTML = `
        <section class="screen">
          <div class="card">
            <div class="sec-head">
              <div>
                <span class="kicker">FINAL MASTERY TEST · 80% REQUIRED</span>
                <h2 style="margin:4px 0 0">اختبار الإتقان النهائي</h2>
              </div>
              <span class="stamp-secret">بلا تلميحات</span>
            </div>
            <div class="q-progress-bar"><i style="width:${pct}%"></i></div>
            <div id="masteryQBox"></div>
          </div>
        </section>
      `;

      E.renderQuestion(document.getElementById('masteryQBox'), q, {
        showConfidence: true,
        showHints: false,
        showFeedback: false,
        badgeText: 'سؤال <bdi class="num">' + (qIdx + 1) + '</bdi> من <bdi class="num">' + questions.length + '</bdi>',
        onSubmit: res => {
          attemptAnswers.push(res);
          sfx(res.correct ? 'ok' : 'bad');
          qIdx++;
          state.mastery.session = { order: questions.map(q => q.id), qIdx, attemptAnswers };
          saveState();
          if (qIdx < questions.length) {
            drawMasteryQ();
          } else {
            finishMastery();
          }
        }
      });
    }

    function finishMastery() {
      state.mastery.session = null;
      const evalRes = E.evaluateDiagnostic(attemptAnswers);
      const passed = evalRes.score >= 80;
      state.mastery.attempts.push({
        score: evalRes.score,
        conceptScores: evalRes.conceptScores,
        answers: attemptAnswers,
        at: new Date().toISOString()
      });
      if (evalRes.score > state.mastery.bestScore) state.mastery.bestScore = evalRes.score;

      if (passed) {
        state.mastery.done = true;
        state.student.finishedAt = new Date().toISOString();
        if (!state.certId) {
          state.certId = 'CERT-SEC6-' + Math.floor(100000 + Math.random() * 900000);
        }
        awardBadge('certified');
        state.xp += 100;
        if (!state.completedStations.includes('mastery')) state.completedStations.push('mastery');
        if (!state.completedStations.includes('certificate')) state.completedStations.push('certificate');
        if (!state.completedStations.includes('code')) state.completedStations.push('code');
        saveState();
        updateHud();
        renderJourney();
        sfx('done');
        sayMascot('مبارك يا عميل! اجتزت اختبار الإتقان وأصبحت عميلًا معتمدًا!', 'celebrate');
        goStation('certificate');
      } else {
        saveState();
        main.innerHTML = `
          <section class="screen">
            <div class="card">
              <div class="sec-head">
                <span class="kicker">MASTERY ATTEMPT</span>
                <span class="stamp-secret">مطلوب 80%</span>
              </div>
              <h2>نتيجتك في هذه المحاولة: <span class="num" style="color:var(--gold)">${evalRes.score}%</span></h2>
              <p style="color:var(--tx2)">تحتاج إلى <strong>80%</strong> لاجتياز اختبار الإتقان. راجع المفاهيم التي تحتاج دعمًا ثم أعد المحاولة بأسئلة مخلوطة:</p>
              <div class="diag-summary-grid">
                ${evalRes.weakConcepts.map(c => {
                  const rc = D.remedialCards[c];
                  return `<div class="concept-pill-card weak">
                    <div>
                      <strong>${D.concepts[c].name}</strong>
                      <div style="font-size:.82rem;color:var(--tx2);margin-top:4px">${rc ? rc.summary : ''}</div>
                    </div>
                  </div>`;
                }).join('') || '<p>أنت قريب جدًا من 80%!</p>'}
              </div>
              <button type="button" id="retryMasteryBtn" class="btn btn-primary mt-18">إعادة اختبار الإتقان بأسئلة مخلوطة ←</button>
            </div>
          </section>
        `;
        document.getElementById('retryMasteryBtn').addEventListener('click', () => renderMasteryScreen(main));
      }
    }

    drawMasteryQ();
  }

  /* ============ المحطتان 6 و 7: الرادار + الشهادة + رمز النتيجة ============ */
  function buildRadarSvg(preScores, postScores) {
    const keys = Object.keys(D.concepts);
    const cx = 170, cy = 165, r = 105;
    const pts = (scoresObj) => keys.map((k, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / keys.length;
      const val = ((scoresObj[k] ?? 0) / 100) * r;
      return `${(cx + Math.cos(ang) * val).toFixed(1)},${(cy + Math.sin(ang) * val).toFixed(1)}`;
    }).join(' ');

    const gridRings = [0.25, 0.5, 0.75, 1].map(f => {
      const ringPts = keys.map((_, i) => {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / keys.length;
        return `${(cx + Math.cos(ang) * r * f).toFixed(1)},${(cy + Math.sin(ang) * r * f).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${ringPts}" fill="none" stroke="#3E3678" stroke-width="1"/>`;
    }).join('');

    const axes = keys.map((k, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / keys.length;
      const x2 = cx + Math.cos(ang) * r;
      const y2 = cy + Math.sin(ang) * r;
      const lx = cx + Math.cos(ang) * (r + 22);
      const ly = cy + Math.sin(ang) * (r + 18);
      const short = { C1: 'الخصوصية', C2: 'خطوات الأمن', C3: 'التحقق', C4: 'كلمات المرور', C5: 'طريقة الجملة', C6: 'إنترنت آمن' }[k] || k;
      return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#3E3678" stroke-width="1"/>
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#F6F4FF" font-size="11" font-family="Plex,sans-serif" text-anchor="middle" dominant-baseline="middle">${short}</text>`;
    }).join('');

    return `<svg class="radar-svg" viewBox="0 0 340 330" aria-label="رادار المفاهيم الستة قبل وبعد">
      ${gridRings}${axes}
      <polygon points="${pts(preScores)}" fill="rgba(255,93,115,.20)" stroke="#FF5D73" stroke-width="2"/>
      <polygon points="${pts(postScores)}" fill="rgba(45,212,191,.24)" stroke="#2DD4BF" stroke-width="2.5"/>
    </svg>`;
  }

  function buildStudentPayload() {
    const lastAttempt = state.mastery.attempts[state.mastery.attempts.length - 1] || { score: 0, conceptScores: {} };
    const fullPayload = {
      v: 1,
      id: state.student.agentCode,
      name: state.student.name,
      section: state.student.section,
      avatar: state.student.avatar,
      device: state.student.device,
      startedAt: state.student.startedAt,
      finishedAt: state.student.finishedAt || new Date().toISOString(),
      xp: state.xp,
      rank: state.rank,
      badges: state.badges,
      certId: state.certId || 'CERT-SEC6-DEMO',
      diag: state.diagnostic,
      book: state.book,
      levels: state.levels,
      mastery: { bestScore: state.mastery.bestScore, lastScore: lastAttempt.score, conceptScores: lastAttempt.conceptScores, attempts: state.mastery.attempts }
    };
    /* الحمولة المختصرة نفسها للإرسال المباشر ورمز الاحتياط وملف JSON:
       تحافظ على تحليلات المعلم وتحذف البيانات الخام غير المستعملة. */
    return window.SEC6_DIRECT ? window.SEC6_DIRECT.minimizePayload(fullPayload) : fullPayload;
  }

  function directStatusHtml(status) {
    const direct = window.SEC6_DIRECT;
    if (!direct || !direct.isConfigured()) {
      return `<div class="direct-result-status disabled" role="status">
        <strong>رمز الاحتياط جاهز</strong>
        <span>الإرسال المباشر غير مفعّل بعد. انسخ رمز النتيجة من الأسفل وأرسله إلى معلمتك عند طلبها.</span>
      </div>`;
    }
    if (status && status.state === 'sent') {
      return `<div class="direct-result-status" role="status">
        <strong>وصلت نتيجتك للمعلمة ✓</strong>
        <span>الرمز المرجعي: <bdi class="num">${escapeHtml(status.referenceCode || '')}</bdi></span>
      </div>`;
    }
    if (status && status.state === 'needs-class-code') {
      return `<div class="direct-result-status waiting" role="status">
        <strong>لم تُرسل نتيجتك بعد</strong>
        <span>اكتب رمز الفصل الذي أعطتك إياه المعلمة، وستُرسل النتيجة النهائية مباشرة.</span>
        <div class="direct-code-row">
          <input id="classCodeInput" class="text-input num" type="text" autocomplete="off" autocapitalize="characters" placeholder="رمز الفصل" aria-label="رمز الفصل">
          <button type="button" id="sendDirectBtn" class="btn btn-primary">إرسال النتيجة للمعلمة</button>
        </div>
      </div>`;
    }
    if (status && status.state === 'waiting') {
      const rejected = status.lastError === 'rejected';
      return `<div class="direct-result-status waiting" role="status">
        <strong>لم تُرسل نتيجتك بعد</strong>
        <span>${rejected ? 'تأكد من رمز الفصل ثم حاول من جديد.' : 'نتيجتك محفوظة على جهازك وستُرسل تلقائيًا عند عودة الإنترنت وفتح الموقع.'}</span>
        <div class="direct-code-row">
          <input id="classCodeInput" class="text-input num" type="text" autocomplete="off" autocapitalize="characters" placeholder="رمز الفصل" aria-label="رمز الفصل" value="${escapeHtml(direct.getClassCode())}">
          <button type="button" id="sendDirectBtn" class="btn btn-primary">حاول الإرسال الآن</button>
        </div>
      </div>`;
    }
    return `<div class="direct-result-status" role="status">
      <strong>جارٍ إرسال نتيجتك للمعلمة…</strong>
      <span>انتظر لحظة حتى تظهر رسالة الوصول.</span>
    </div>`;
  }

  function renderEndScreen(main) {
    if (!state.mastery.done && !isDemo) { goStation(state.completedStations.includes('levels') ? 'mastery' : 'levels'); return; }
    const E = window.SEC6_ENGINE;
    const payload = buildStudentPayload();
    const resultCode = E.encodeResultCode(payload);
    const preScores = state.diagnostic.conceptScores || {};
    const postScores = (payload.mastery && payload.mastery.conceptScores) || preScores;
    const dateStr = new Date().toLocaleDateString('en-GB');

    const rankTitle = (D.ranks[state.rank] && D.ranks[state.rank].title) || 'متدرب';
    main.innerHTML = `
      <section class="screen cert-screen">
        <div class="cert-sheet cert-compact" id="certSheet">
          <div class="cert-seal">الدرع الرقمي<br>معتمد</div>
          <h2 class="cert-title">شهادة اعتماد عميل أمني رقمي</h2>
          <p class="cert-line">تشهد وكالة الدرع الرقمي بأن الطالب المتدرّب:</p>
          <div class="cert-name">${escapeHtml(state.student.name || 'طالب متميز')}</div>
          <p class="cert-line">الصف السادس الأساسي · الشعبة <span class="num">${state.student.section}</span> — قد أتمّ بنجاح درس <strong>«أمن وحماية المعلومات»</strong> (المنهاج الفلسطيني)، واجتاز اختبار الإتقان.</p>
          <div class="cert-stats">
            <div class="cert-stat">اختبار الإتقان: <strong class="num">${state.mastery.bestScore}%</strong></div>
            <div class="cert-stat">الرتبة: <strong>${rankTitle}</strong></div>
            <div class="cert-stat">الاختبار القبلي: <strong class="num">${state.diagnostic.score}%</strong></div>
            <div class="cert-stat">رقم الشهادة: <strong class="num">${payload.certId}</strong></div>
          </div>
          <div class="cert-meta">
            <span>التاريخ: <span class="num">${dateStr}</span></span>
            <span>${D.signature}</span>
          </div>
        </div>

        <div class="cert-actions no-print">
          <button type="button" id="printCertBtn" class="btn btn-gold">طباعة الشهادة / حفظ PDF</button>
          <button type="button" id="dlCertBtn" class="btn btn-primary">تحميل الشهادة</button>
          <button type="button" id="dlJsonBtn" class="btn btn-ghost">تحميل ملف النتيجة (.json)</button>
        </div>
        <div id="directResultStatus" class="no-print">${directStatusHtml(window.SEC6_DIRECT ? window.SEC6_DIRECT.statusForCertificate(payload.certId) : { state: 'disabled' })}</div>

        <details class="card radar-details no-print">
          <summary>لوحة الإنجاز: تقدّم المفاهيم قبل التدريب وبعده</summary>
          <div class="radar-wrap">
            ${buildRadarSvg(preScores, postScores)}
            <div style="flex:1;min-width:240px">
              <div class="diag-summary-grid" style="margin:0">
                ${Object.keys(D.concepts).map(c => `
                  <div class="concept-pill-card strong">
                    <span style="font-size:.86rem">${D.concepts[c].name}</span>
                    <span class="num" style="font-weight:700">${preScores[c] ?? 0}% → ${postScores[c] ?? 0}%</span>
                  </div>
                `).join('')}
              </div>
              <div class="radar-legend">
                <span><i class="leg-dot" style="background:#FF5D73"></i>القبلي</span>
                <span><i class="leg-dot" style="background:#2DD4BF"></i>بعد التدريب والإتقان</span>
              </div>
            </div>
          </div>
        </details>

        <details class="result-code-details card no-print">
          <summary>رمز النتيجة الاحتياطي (عند الحاجة فقط)</summary>
          <p style="color:var(--tx2);margin:8px 0 0">إذا لم تصل النتيجة مباشرة، انسخ هذا الرمز وأرسله إلى معلمتك ليدرج في غرفة عمليات المعلم. لا تنشره علنًا.</p>
          <textarea id="resultCodeBox" class="code-box" readonly aria-label="رمز النتيجة الاحتياطي">${resultCode}</textarea>
          <div class="mt-12" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <button type="button" id="copyCodeBtn" class="btn btn-primary">نسخ رمز النتيجة</button>
            <span id="copyStatus" style="color:var(--ok);font-weight:700"></span>
          </div>
        </details>
      </section>
    `;

    document.getElementById('printCertBtn').addEventListener('click', () => window.print());
    document.getElementById('dlCertBtn').addEventListener('click', () => {
      const certHtml = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
        '<title>شهادة الدرع الرقمي - ' + escapeHtml(state.student.name || '') + '</title>' +
        '<style>body{font-family:system-ui,sans-serif;background:#05061A;color:#F6F4FF;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}' +
        '.cert{max-width:760px;width:100%;border:3px solid #F5C451;border-radius:16px;padding:36px 28px;text-align:center;background:linear-gradient(155deg,#120F3D,#201B5C)}' +
        '.name{font-size:2rem;color:#C4B5FD;font-weight:700;margin:12px 0}.stats{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin:16px 0}' +
        '.stat{border:1px solid rgba(245,196,81,.4);border-radius:10px;padding:8px 16px}.meta{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;border-top:1px dashed #7A6FB8;padding-top:14px;color:#DDD8F8}</style></head><body>' +
        '<div class="cert"><h1>شهادة اعتماد عميل أمني رقمي</h1><p>تشهد وكالة الدرع الرقمي بأن الطالب المتدرّب:</p>' +
        '<div class="name">' + escapeHtml(state.student.name || 'طالب متميز') + '</div>' +
        '<p>الصف السادس الأساسي · الشعبة ' + escapeHtml(state.student.section) + ' — قد أتمّ بنجاح درس «أمن وحماية المعلومات» واجتاز اختبار الإتقان.</p>' +
        '<div class="stats"><span class="stat">اختبار الإتقان: ' + state.mastery.bestScore + '%</span>' +
        '<span class="stat">الرتبة: ' + escapeHtml(rankTitle) + '</span>' +
        '<span class="stat">رقم الشهادة: ' + escapeHtml(payload.certId) + '</span></div>' +
        '<div class="meta"><span>التاريخ: ' + dateStr + '</span><span>' + escapeHtml(D.signature) + '</span></div></div></body></html>';
      const blob = new Blob([certHtml], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'شهادة-الدرع-الرقمي-' + (state.student.name || 'طالب').replace(/\s+/g, '_') + '.html';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      sfx('ok');
    });

    const direct = window.SEC6_DIRECT;
    const paintDirectStatus = status => {
      const box = document.getElementById('directResultStatus');
      if (!box) return;
      box.innerHTML = directStatusHtml(status);
      const sendBtn = document.getElementById('sendDirectBtn');
      if (sendBtn) {
        sendBtn.addEventListener('click', () => {
          const input = document.getElementById('classCodeInput');
          const code = direct.setClassCode(input ? input.value : '');
          const next = direct.enqueueFinalResult(payload, code);
          paintDirectStatus(next.state === 'queued' ? { state: 'sending' } : next);
          direct.flushQueue();
        });
      }
    };
    if (direct && direct.isConfigured() && state.mastery.done && !isDemo) {
      if (window.__sec6DirectStatusHandler) window.removeEventListener('sec6-direct-status', window.__sec6DirectStatusHandler);
      window.__sec6DirectStatusHandler = event => {
        if (event.detail && event.detail.certId === payload.certId) paintDirectStatus(event.detail);
      };
      window.addEventListener('sec6-direct-status', window.__sec6DirectStatusHandler);
      const queued = direct.enqueueFinalResult(payload, direct.getClassCode());
      paintDirectStatus(queued.state === 'queued' ? { state: 'sending' } : queued);
    } else {
      paintDirectStatus({ state: 'disabled' });
    }

    document.getElementById('copyCodeBtn').addEventListener('click', async () => {
      const box = document.getElementById('resultCodeBox');
      try {
        await navigator.clipboard.writeText(box.value);
      } catch (_) {
        box.select();
        document.execCommand('copy');
      }
      document.getElementById('copyStatus').textContent = 'تم نسخ رمز النتيجة بنجاح ✓';
      sfx('ok');
    });
    document.getElementById('dlJsonBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `SEC6_${(state.student.name || 'student').replace(/\s+/g, '_')}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }

  function renderRegisterScreen(main) {
    const curAvatar = AVATARS.find(a => a.id === state.student.avatar) || AVATARS[0];
    const rk = D.ranks[state.rank] || D.ranks[1];
    main.innerHTML = `
      <section class="screen">
        <div class="hero-banner">
          <div>
            <span class="kicker">MISSION 01 · AGENT BRIEFING</span>
            <h1 id="heroTitle" data-decrypt="أهلًا بك في وكالة الدرع الرقمي">أهلًا بك في وكالة الدرع الرقمي</h1>
            <p>مهمتك اليوم حماية المعلومات الخاصة وبناء كلمات مرور حصينة لتصبح عميلًا أمنيًا معتمدًا.</p>
          </div>
          <span class="stamp-secret">سري للغاية</span>
        </div>

        <div class="reg-grid">
          <div class="card">
            <div class="sec-head">
              <h2 style="margin:0;font-size:1.25rem">بيانات العميل المتدرّب</h2>
              <span class="kicker">STEP 1 OF 7</span>
            </div>

            <div class="field-group">
              <label class="field-label" for="studentName">اسم العميل (الاسم الثلاثي أو الثنائي)</label>
              <input id="studentName" class="text-input" type="text" maxlength="40" autocomplete="name" aria-describedby="regError regNotice" aria-invalid="false"
                placeholder="اكتب اسمك هنا..." value="${escapeHtml(state.student.name)}">
              <div id="regNotice" class="reg-notice hidden" role="status" aria-live="polite"></div>
              <p class="reg-hint">اكتب اسمك الثنائي أو الثلاثي واختر رقمًا سريًا من 4 أرقام أول مرة، واحفظه. بعدها، من أي جهاز، اسمك وشعبتك ورقمك السري يرجّعوك لمكان وصولك.</p>
            </div>

            <div class="field-group">
              <span class="field-label">الشعبة الصفية</span>
              <div class="section-pills" id="sectionPills">
                ${D.sections.map(sec =>
                  `<button type="button" class="sec-pill ${state.student.section === sec ? 'active' : ''}" data-sec="${sec}">${sec}</button>`
                ).join('')}
              </div>
            </div>

            <div class="field-group">
              <label class="field-label" for="studentPin">الرقم السري (4 أرقام تختارها أنت)</label>
              <input id="studentPin" class="text-input pin-input num" type="password" inputmode="numeric" pattern="[0-9]*"
                maxlength="4" autocomplete="off" aria-describedby="regError pinHint" aria-invalid="false"
                placeholder="••••" dir="ltr">
              <p class="reg-hint" id="pinHint">لا تشارك رقمك السري مع أحد. إذا نسيته، اطلب من المعلمة تصفير ملفك.</p>
            </div>

            <div class="field-group">
              <span class="field-label">اختر رمز شخصيتك الأمنية</span>
              <div class="avatar-grid" id="avatarGrid">
                ${AVATARS.map(av =>
                  `<button type="button" class="avatar-opt ${state.student.avatar === av.id ? 'active' : ''}" data-av="${av.id}">
                    ${av.svg}<span>${av.name}</span>
                  </button>`
                ).join('')}
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:20px">
              <span id="regError" role="alert" aria-live="polite" style="color:var(--coral);font-size:.9rem;font-weight:600"></span>
              <button type="button" id="startMissionBtn" class="btn btn-primary">
                <span id="startMissionLabel">اعتماد البطاقة وبدء الاختبار القبلي</span>
                <span aria-hidden="true">←</span>
              </button>
            </div>
          </div>

          <aside class="id-card-wrap" aria-label="بطاقة العميل">
            <div class="id-card" id="agentIdCard">
              <div class="id-top">
                <span class="kicker">AGENT ID CARD</span>
                <span class="num" style="color:var(--gold);font-weight:700">${state.student.agentCode}</span>
              </div>
              <div class="id-body">
                <div class="id-avatar-box" id="idAvatarBox">${curAvatar.svg}</div>
                <div class="id-meta">
                  <div class="id-name" id="idCardName">${escapeHtml(state.student.name) || 'عميل جديد'}</div>
                  <div class="id-rank">الرتبة: ${rk.title} (${rk.official})</div>
                  <div class="id-chips">
                    <span class="id-chip">الصف السادس · <span class="num" id="idCardSec">${state.student.section}</span></span>
                    <span class="id-chip" id="idCardAvatarName">${curAvatar.name}</span>
                  </div>
                </div>
              </div>
              <div class="id-foot">
                <span>وكالة الدرع الرقمي</span>
                <span style="color:var(--teal)">الحالة: جاهز للتدريب</span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    `;

    decryptText(document.getElementById('heroTitle'), 'أهلًا بك في وكالة الدرع الرقمي');

    const nameInput = document.getElementById('studentName');
    const idCard = document.getElementById('agentIdCard');
    const idName = document.getElementById('idCardName');
    const regNotice = document.getElementById('regNotice');
    const startLabel = document.getElementById('startMissionLabel');
    let scanTimeout;
    let matchedNorm = null;
    let matchedProfile = null;

    function paintSectionAvatar() {
      document.querySelectorAll('.sec-pill').forEach(p =>
        p.classList.toggle('active', p.dataset.sec === state.student.section));
      document.getElementById('idCardSec').textContent = state.student.section;
      document.querySelectorAll('.avatar-opt').forEach(b =>
        b.classList.toggle('active', b.dataset.av === state.student.avatar));
      const av = AVATARS.find(a => a.id === state.student.avatar) || AVATARS[0];
      document.getElementById('idAvatarBox').innerHTML = av.svg;
      document.getElementById('idCardAvatarName').textContent = av.name;
    }

    /* التعرف على طالب له تقدم محفوظ أثناء كتابة اسمه، دون الكتابة فوق ملفه */
    function refreshMatch() {
      const norm = normalizeName(nameInput.value);
      const prof = norm.length >= 2 ? loadProfile(norm) : null;
      if (prof && norm !== matchedNorm) {
        /* أول ظهور للمطابقة: نعرض شعبة الطالب ورمزه المحفوظين */
        state.student.section = prof.student.section || state.student.section;
        state.student.avatar = prof.student.avatar || state.student.avatar;
        paintSectionAvatar();
      }
      matchedNorm = prof ? norm : null;
      matchedProfile = prof;
      if (prof) {
        const where = stationLabel(prof.station);
        regNotice.innerHTML = 'وجدنا تقدمًا محفوظًا باسم <strong>' + escapeHtml(prof.student.name) +
          '</strong> على هذا الجهاز — ستكمل من وين وقفت' +
          (where && prof.station !== 'register' ? ' (' + escapeHtml(where) + ')' : '') + '.';
        regNotice.classList.remove('hidden');
        startLabel.textContent = 'أكمل من وين وقفت';
      } else {
        regNotice.classList.add('hidden');
        regNotice.textContent = '';
        startLabel.textContent = 'اعتماد البطاقة وبدء الاختبار القبلي';
      }
    }

    nameInput.addEventListener('input', () => {
      const typed = nameInput.value.trim();
      const regErr = document.getElementById('regError');
      if (typed.length >= 2 && regErr) { regErr.textContent = ''; nameInput.setAttribute('aria-invalid', 'false'); }
      idName.textContent = typed || 'عميل جديد';
      refreshMatch();
      clearTimeout(scanTimeout);
      scanTimeout = setTimeout(() => {
        if (typed.length >= 2) {
          idCard.classList.remove('scanning');
          void idCard.offsetWidth;
          idCard.classList.add('scanning');
          sfx('tap');
          sayMascot(matchedProfile
            ? 'أهلًا بعودتك يا ' + matchedProfile.student.name + '! تقدمك محفوظ، أكمل من وين وقفت.'
            : 'رائع يا ' + typed + '! تم مسح بطاقتك الأمنية بنجاح.', 'celebrate');
        }
      }, 450);
    });

    document.querySelectorAll('.sec-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.student.section = btn.dataset.sec;
        paintSectionAvatar();
        sfx('tap');
      });
    });

    document.querySelectorAll('.avatar-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        state.student.avatar = btn.dataset.av;
        paintSectionAvatar();
        sfx('tap');
      });
    });

    const pinInput = document.getElementById('studentPin');
    pinInput.addEventListener('input', () => {
      const clean = window.SEC6_PROGRESS ? window.SEC6_PROGRESS.normalizePin(pinInput.value) : pinInput.value.replace(/\D/g, '').slice(0, 4);
      if (pinInput.value !== clean) pinInput.value = clean;
      if (clean.length === 4) {
        document.getElementById('regError').textContent = '';
        pinInput.setAttribute('aria-invalid', 'false');
      }
    });

    document.getElementById('startMissionBtn').addEventListener('click', async () => {
      const err = document.getElementById('regError');
      const startBtn = document.getElementById('startMissionBtn');
      const typed = nameInput.value.trim().replace(/\s+/g, ' ');
      const norm = normalizeName(typed);
      const nameParts = norm.split(' ').filter(p => p.length >= 2);
      if (nameParts.length < 2) {
        err.textContent = 'اكتب اسمك الثنائي أو الثلاثي كاملًا، حتى لا يختلط تقدمك مع طالب آخر.';
        nameInput.setAttribute('aria-invalid', 'true');
        sayMascot('اسمك الثنائي أو الثلاثي يحفظ تقدمك باسمك المميز!', 'nudge');
        nameInput.focus();
        return;
      }
      const pin = window.SEC6_PROGRESS ? window.SEC6_PROGRESS.normalizePin(pinInput.value) : '';
      if (!/^[0-9]{4}$/.test(pin)) {
        err.textContent = 'اختر رقمًا سريًا من 4 أرقام واحفظه؛ به ترجع لتقدمك من أي جهاز.';
        pinInput.setAttribute('aria-invalid', 'true');
        pinInput.focus();
        return;
      }
      const chosenSection = state.student.section;
      const chosenAvatar = state.student.avatar;
      const chosenSettings = state.settings;
      const localProfile = (matchedProfile && matchedNorm === norm) ? matchedProfile : loadProfile(norm);
      const meta = readCloudMeta(norm);
      let chosenState = null;
      let restoredFromCloud = false;
      let cloudRevision = (meta.section === chosenSection) ? (Number(meta.revision) || 0) : 0;
      let note = '';

      startBtn.disabled = true;
      startLabel.textContent = 'جارٍ التحقق من تقدمك…';
      err.textContent = '';
      try {
        if (window.SEC6_PROGRESS && window.SEC6_PROGRESS.isConfigured()) {
          const row = await window.SEC6_PROGRESS.loadProgress(norm, chosenSection, pin);
          if (row.status === 'wrong_pin') {
            err.textContent = 'الرقم السري غير صحيح لهذا الاسم والشعبة. تأكد منه وحاول مجددًا؛ لم يُمس أي تقدم. إذا نسيته اطلب من المعلمة تصفير ملفك.';
            pinInput.setAttribute('aria-invalid', 'true');
            pinInput.select();
            return;
          }
          if (row.status === 'locked') {
            err.textContent = 'حُظر الدخول مؤقتًا لكثرة محاولات الرقم السري. انتظر بضع دقائق ثم حاول برقمك الصحيح.';
            return;
          }
          if (row.status === 'ok' && row.payload && row.payload.app) {
            const serverRevision = Number(row.revision) || 0;
            const pendingLocal = window.SEC6_PROGRESS.hasPendingFor(norm, chosenSection) && cloudRevision === serverRevision;
            if (!localProfile || (serverRevision !== cloudRevision && !pendingLocal)) {
              /* نسخة سحابية أحدث (أو جهاز جديد): تُستعاد كما هي مع حالة الكتاب */
              if (restoreCloudPayload(row.payload, norm)) {
                chosenState = state;
                restoredFromCloud = true;
              }
            }
            cloudRevision = serverRevision;
            writeCloudMeta(norm, cloudRevision, chosenSection, row.updated_at || '');
          } else if (row.status === 'not_found') {
            cloudRevision = 0;
            if (localProfile && hasProgress(localProfile)) {
              note = 'وجدنا تقدمك على هذا الجهاز وسنرفعه لحسابك برقمك السري.';
            }
          } else if (row.status === 'not-enabled') {
            note = 'المزامنة السحابية لم تُفعّل بعد؛ تقدمك محفوظ على هذا الجهاز باسمك ورقمك السري جاهز لتفعيلها.';
          } else if (row.status === 'invalid-class') {
            note = 'افتح رابط الصف الذي أعطتك إياه المعلمة لتفعيل الحفظ عبر الأجهزة؛ تقدمك محفوظ على هذا الجهاز الآن.';
          } else {
            note = 'لا اتصال الآن؛ ستدخل بتقدمك على هذا الجهاز وسيتزامن عند عودة النت.';
          }
        }
      } finally {
        startBtn.disabled = false;
        startLabel.textContent = matchedProfile ? 'أكمل من وين وقفت' : 'اعتماد البطاقة وبدء الاختبار القبلي';
      }

      sfx('ok');
      if (!chosenState) {
        if (localProfile) {
          chosenState = localProfile;
        } else {
          chosenState = createDefaultState();
          chosenState.settings = chosenSettings;
        }
        state = chosenState;
        currentKey = norm;
      }
      state.student.name = typed;
      state.student.section = chosenSection;
      if (!restoredFromCloud) state.student.avatar = chosenAvatar;
      if (!state.completedStations.includes('register')) state.completedStations.push('register');
      attachCloudSync(norm, chosenSection, pin, cloudRevision);
      saveState();
      if (window.SEC6_PROGRESS) window.SEC6_PROGRESS.flush();
      applySettings();
      updateHud();
      renderJourney();
      const target = state.station && state.station !== 'register' ? state.station : 'diagnostic';
      goStation(target);
      if (restoredFromCloud || hasProgress(state)) showWelcomeBack();
      if (note) setTimeout(() => showSyncNote(note), restoredFromCloud || hasProgress(state) ? 2500 : 0);
      else if (cloudNote) setTimeout(() => showSyncNote(cloudNote), 2500);
    });
    refreshMatch();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  /* تهيئة المقدمة والإعدادات */
  function initShell() {
    try {
      const sharedSound = localStorage.getItem(SOUND_KEY);
      if (sharedSound != null) state.settings.sound = sharedSound === '1';
    } catch (_) {}
    applySettings();
    updateHud();
    renderJourney();
    renderCurrentScreen();

    const intro = document.getElementById('introOverlay');
    const skipBtn = document.getElementById('skipIntroBtn');
    const introTitle = intro ? intro.querySelector('.intro-title') : null;
    if (introTitle) decryptText(introTitle, 'وكالة الدرع الرقمي');

    const closeIntro = () => {
      if (intro) intro.classList.add('hidden');
    };
    if (state.student.name || isDemo) {
      closeIntro();
    } else {
      const t = setTimeout(closeIntro, 4000);
      if (skipBtn) skipBtn.addEventListener('click', () => { clearTimeout(t); closeIntro(); sfx('tap'); });
    }

    const modal = document.getElementById('settingsModal');
    const settingsBtn = document.getElementById('settingsBtn');
    const closeSettings = () => { modal.classList.add('hidden'); settingsBtn.focus(); };
    settingsBtn.addEventListener('click', () => { modal.classList.remove('hidden'); document.getElementById('closeSettingsBtn').focus(); });
    document.getElementById('closeSettingsBtn').addEventListener('click', closeSettings);
    modal.addEventListener('click', e => { if (e.target === modal) closeSettings(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeSettings(); });

    document.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.settings[btn.dataset.set] = btn.dataset.val;
        saveState();
        applySettings();
        sfx('tap');
      });
    });

    document.getElementById('soundBtn').addEventListener('click', () => {
      state.settings.sound = !state.settings.sound;
      saveState();
      applySettings();
      if (state.settings.sound) sfx('ok');
    });

    const switchBtn = document.getElementById('switchStudentBtn');
    if (switchBtn) switchBtn.addEventListener('click', switchStudent);
    const switchBtn2 = document.getElementById('switchStudentBtn2');
    if (switchBtn2) switchBtn2.addEventListener('click', () => { modal.classList.add('hidden'); switchStudent(); });

    document.getElementById('resetJourneyBtn').addEventListener('click', async () => {
      /* إعادة رحلة الطالب الحالي فقط، دون مسح تقدم بقية الطلاب على الجهاز */
      const who = state.student.name || 'الطالب الحالي';
      if (!window.confirm('إعادة رحلة ' + who + ' من الصفر؟ سيُمسح تقدمه هو فقط على هذا الجهاز وعلى السحابة، ولن يتأثر تقدم بقية الطلاب.')) return;
      if (currentKey) {
        const norm = currentKey;
        const section = state.student.section;
        const pin = window.SEC6_PROGRESS ? window.SEC6_PROGRESS.sessionPin(norm, section) : '';
        if (pin && window.SEC6_PROGRESS.isConfigured()) {
          const row = await window.SEC6_PROGRESS.deleteProgress(norm, section, pin);
          if (row.status !== 'ok' && row.status !== 'not_found' && row.status !== 'not-enabled') {
            window.alert('تعذّر حذف النسخة السحابية الآن، فقد يرجع تقدمك عند الدخول برقمك السري. تأكد من النت وحاول مجددًا، أو اطلب من المعلمة تصفير ملفك.');
          }
        }
        try {
          localStorage.removeItem(profileKey(norm));
          localStorage.removeItem(bookKeyFor(norm));
          localStorage.removeItem(cloudMetaKey(norm));
        } catch (_) {}
        delete profileIndex.students[norm];
        currentKey = null;
        profileIndex.current = null;
        saveIndex();
      }
      if (window.SEC6_PROGRESS) window.SEC6_PROGRESS.forgetPin();
      cloudNote = '';
      const settings = state.settings;
      state = createDefaultState();
      state.settings = settings;
      modal.classList.add('hidden');
      const box = document.getElementById('welcomeBack');
      if (box) box.classList.add('hidden');
      applySettings();
      updateHud();
      renderJourney();
      renderCurrentScreen();
      sayMascot('تم تجهيز رحلة جديدة! اكتب اسمك لنبدأ.', 'celebrate');
    });

    if (resumedStudent) showWelcomeBack();
    /* إعادة تحميل نفس التبويب: الرقم السري في الجلسة يعيد ربط المزامنة */
    if (currentKey && window.SEC6_PROGRESS) {
      const pin = window.SEC6_PROGRESS.sessionPin(currentKey, state.student.section);
      if (pin) {
        const meta = readCloudMeta(currentKey);
        attachCloudSync(currentKey, state.student.section, pin,
          meta.section === state.student.section ? (Number(meta.revision) || 0) : 0);
        if (window.SEC6_PROGRESS.hasPending()) window.SEC6_PROGRESS.flush();
      }
    }

    /* مؤشر اتصال هادئ: يظهر فقط دون نت أو عند انتظار إرسال/مزامنة */
    const paintNetStatus = () => {
      const el = document.getElementById('netStatus');
      if (!el) return;
      const pending = (window.SEC6_DIRECT && window.SEC6_DIRECT.pendingCount) ? window.SEC6_DIRECT.pendingCount() : 0;
      if (!navigator.onLine) {
        el.textContent = pending ? 'دون إنترنت · نتيجتك محفوظة وستُرسل عند عودة النت' : 'دون إنترنت · تقدمك محفوظ على الجهاز';
        el.classList.remove('hidden');
      } else if (pending) {
        el.textContent = 'جارٍ إرسال النتيجة المحفوظة…';
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    };
    window.addEventListener('online', paintNetStatus);
    window.addEventListener('offline', paintNetStatus);
    window.addEventListener('sec6-direct-status', paintNetStatus);
    paintNetStatus();
    setInterval(paintNetStatus, 15000);

    document.getElementById('mascotBtn').addEventListener('click', () => {
      document.getElementById('mascotBubble').classList.toggle('hidden');
    });
  }

  window.SEC6_APP = {
    getState: () => state,
    getCurrentKey: () => currentKey,
    normalizeName,
    readCloudMeta,
    buildCloudPayload,
    switchStudent,
    saveState,
    goStation,
    openBookPageModal,
    sayMascot,
    sfx,
    AVATARS
  };

  document.addEventListener('DOMContentLoaded', () => {
    initShell();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
})();
