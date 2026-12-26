/* الدرع الرقمي - غرفة عمليات المعلم (11 تبويبًا + Excel + تقارير A4 + 24 طالبًا تجريبيًا) */
(function () {
  'use strict';

  const D = window.SEC6_DATA;
  const E = window.SEC6_ENGINE;
  const STORE_KEY = 'sec6.teacher';
  const PASS_KEY = 'sec6.teacher.pass';
  const AUTH_KEY = 'sec6.teacher.auth';

  const TABS = [
    { id: 'overview', label: 'نظرة عامة' },
    { id: 'concepts', label: 'المفاهيم' },
    { id: 'paths', label: 'المسارات' },
    { id: 'questions', label: 'تحليل الأسئلة' },
    { id: 'book', label: 'الكتاب' },
    { id: 'confidence', label: 'الثقة والتنظيم الذاتي' },
    { id: 'groups', label: 'مجموعات الدعم' },
    { id: 'students', label: 'الطلاب' },
    { id: 'reports', label: 'التقارير' },
    { id: 'editor', label: 'التحرير' },
    { id: 'settings', label: 'الإعدادات' }
  ];

  let store = loadStore();
  let directRecords = [];
  let directMessage = '';
  let activeTab = 'overview';
  let searchQuery = '';
  let sectionFilter = 'ALL';
  const direct = window.SEC6_DIRECT;
  const directEnabled = !!(direct && direct.isConfigured());
  const progressSync = window.SEC6_PROGRESS;
  let cloudProgress = null; // null = لم تُجلب بعد، false = غير مفعّلة بعد

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { records: [], customBank: null, customBook: null };
  }
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) {}
  }

  function normalizeDigits(s) {
    return String(s || '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim();
  }

  function getPassword() {
    return localStorage.getItem(PASS_KEY) || '15123';
  }

  /* منع التكرار: الرمز نفسه لا يضاف مرتين، والمحاولة الأحدث تحفظ */
  function addRecord(rec) {
    if (!rec || !rec.name) return false;
    const sig = rec.certId + '|' + (rec.finishedAt || '');
    if (store.records.some(r => (r.certId + '|' + (r.finishedAt || '')) === sig)) return false;
    store.records.push(rec);
    saveStore();
    return true;
  }

  function allRecords() {
    const bySubmission = {};
    /* المحلي أولًا ثم المباشر، حتى تظهر بيانات المرجع والحذف عند التطابق. */
    store.records.concat(directRecords).forEach(r => {
      const sig = (r.certId || '') + '|' + (r.finishedAt || '');
      bySubmission[sig] = r;
    });
    return Object.values(bySubmission);
  }

  function getLatestStudents() {
    const map = {};
    allRecords().forEach(r => {
      const k = (r.name || '').trim() + '|' + (r.section || '');
      if (!map[k] || new Date(r.finishedAt || 0) >= new Date(map[k].finishedAt || 0)) {
        map[k] = r;
      }
    });
    return Object.values(map);
  }

  /* توليد 24 طالبًا تجريبيًا على شعبتين */
  function generateDemoStudents() {
    const names6A = ['سارة أحمد', 'أحمد خالد', 'ليلى محمود', 'عمر يوسف', 'نور الهدى', 'يوسف سامي', 'مريم عادل', 'كريم حسن', 'جنى طارق', 'رامي ناصر', 'هبة وليد', 'زيد مازن'];
    const names6B = ['دانا خليل', 'طارق جمال', 'سلمى فادي', 'بلال عماد', 'تالا رشيد', 'آدم حسام', 'رغد سمير', 'مازن رائد', 'لين إياد', 'حمزة نبيل', 'شهد مروان', 'فارس منير'];
    const all = names6A.map(n => ({ n, sec: '6A' })).concat(names6B.map(n => ({ n, sec: '6B' })));
    const concepts = Object.keys(D.concepts);
    const diagQs = D.bank.diagnostic || [];
    const lvl1Qs = D.bank.levels['1'] || [];
    const mastQs = D.bank.mastery || [];
    const confs = ['sure', 'unsure', 'guess'];

    let added = 0;
    all.forEach((item, idx) => {
      const profile = idx % 3 === 0 ? 'high' : (idx % 3 === 1 ? 'mid' : 'low');
      const preBase = profile === 'high' ? 88 : (profile === 'mid' ? 50 : 25);
      const postBase = profile === 'high' ? 95 : (profile === 'mid' ? 84 : 78);
      const preScores = {};
      const postScores = {};
      concepts.forEach((c, ci) => {
        preScores[c] = Math.min(100, Math.max(0, preBase + ((idx + ci) % 3 - 1) * 15));
        postScores[c] = Math.min(100, Math.max(40, postBase + ((idx + ci) % 2 === 0 ? 5 : -5)));
      });
      const startLevel = preBase >= 85 ? 4 : (preBase >= 65 ? 3 : (preBase >= 40 ? 2 : 1));
      const endLevel = profile === 'low' ? 3 : 4;
      const startMs = Date.now() - (48 - idx) * 3600 * 1000;
      const durMin = profile === 'high' ? 14 : (profile === 'mid' ? 21 : 28);

      const diagAns = diagQs.map((q, qi) => ({
        id: q.id, concept: q.concept, type: q.type,
        correct: profile === 'high' ? (qi !== 6) : (profile === 'mid' ? qi % 2 === 0 : qi % 4 === 0),
        seconds: 10 + ((idx + qi) % 18), hintsUsed: 0, confidence: null
      }));
      const lvlAns = lvl1Qs.map((q, qi) => ({
        id: q.id, concept: q.concept, level: startLevel, type: q.type,
        correct: profile === 'low' ? qi % 2 === 0 : true,
        seconds: 14 + ((idx + qi) % 20),
        hintsUsed: profile === 'low' ? 2 : (profile === 'mid' ? 1 : 0),
        confidence: confs[(idx + qi) % 3]
      }));
      const mastAns = mastQs.map((q, qi) => ({
        id: q.id, concept: q.concept, type: q.type,
        correct: profile === 'high' ? true : (profile === 'mid' ? qi < 8 : qi < 8),
        seconds: 12 + ((idx + qi) % 15),
        hintsUsed: 0,
        confidence: confs[(idx + qi) % 2]
      }));

      const bookPages = {};
      for (let p = 1; p <= D.bookPages.length; p++) {
        bookPages[p] = {
          concept: D.bookPages[p - 1] ? D.bookPages[p - 1].concept : '',
          seconds: 18 + ((idx + p) % 35),
          wrong: profile === 'low' && (p === 6 || p === 11) ? 2 : ((idx + p) % 5 === 0 ? 1 : 0)
        };
      }

      const rec = {
        v: 1,
        id: 'AG-' + (2000 + idx),
        name: item.n,
        section: item.sec,
        avatar: ['shield', 'radar', 'key', 'bio', 'falcon', 'star'][idx % 6],
        device: idx % 4 === 0 ? 'جوال' : 'حاسوب',
        startedAt: new Date(startMs).toISOString(),
        finishedAt: new Date(startMs + durMin * 60000).toISOString(),
        xp: profile === 'high' ? 340 : (profile === 'mid' ? 260 : 210),
        rank: endLevel,
        badges: profile === 'high' ? D.badges.map(b => b.id) : ['navigator', 'privacy', 'certified'],
        certId: 'CERT-SEC6-' + (500100 + idx),
        diag: { done: true, score: preBase, answers: diagAns, conceptScores: preScores, weakConcepts: concepts.filter(c => preScores[c] < 50), startLevel },
        book: {
          done: true, pages: bookPages, totalSeconds: durMin * 25,
          wrong: profile === 'low' ? 6 : 2,
          texts: { 7: 'منصة المدرسة، البنك، البريد الإلكتروني', 13: 'I love Gaza 2026!' }
        },
        levels: {
          currentLevel: endLevel,
          history: [{ level: startLevel, correct: profile === 'low' ? 4 : 5, total: 6 }],
          answers: lvlAns,
          remedialShown: profile === 'low' ? ['C2', 'C5'] : [],
          reflections: { [startLevel]: { learned: 'طريقة الجملة لكلمات المرور', hard: profile === 'low' ? 'نطاق الصلاحيات' : '' } }
        },
        mastery: { bestScore: postBase, lastScore: postBase, conceptScores: postScores, attempts: [{ score: postBase, answers: mastAns }] }
      };
      if (addRecord(rec)) added++;
    });
    return added;
  }

  /* الحسابات الإحصائية */
  function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }

  function calcHake(pre, post) {
    if (pre >= 100) return 0;
    return Number(((post - pre) / (100 - pre)).toFixed(2));
  }

  function renderTabs() {
    const nav = document.getElementById('teacherTabs');
    nav.innerHTML = TABS.map(t =>
      `<button type="button" role="tab" aria-selected="${activeTab === t.id}" class="t-tab ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
    ).join('');
    nav.querySelectorAll('.t-tab').forEach(b => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.tab;
        renderTabs();
        renderActiveTab();
      });
    });
  }

  function renderActiveTab() {
    const box = document.getElementById('tabContent');
    const students = getLatestStudents();

    if (!students.length && !['editor', 'settings'].includes(activeTab)) {
      box.innerHTML = `<div class="state-box">
        <p style="margin:0 0 10px">لا توجد بيانات طلاب بعد.</p>
        <p style="color:var(--tx2);margin:0">${directEnabled ? 'النتائج النهائية المباشرة ستظهر هنا بعد وصولها. يمكنك أيضًا استيراد رمز احتياطي أو ملف .json.' : 'الصق رموز النتائج (SEC6.) أو أسقط ملفات .json أو اضغط «تحميل 24 طالبًا تجريبيًا».'}</p>
      </div>`;
      return;
    }

    switch (activeTab) {
      case 'overview': renderOverview(box, students); break;
      case 'concepts': renderConcepts(box, students); break;
      case 'paths': renderPaths(box, students); break;
      case 'questions': renderQuestions(box, students); break;
      case 'book': renderBookTab(box, students); break;
      case 'confidence': renderConfidence(box, students); break;
      case 'groups': renderGroups(box, students); break;
      case 'students': renderStudentsTab(box, students); break;
      case 'reports': renderReports(box, students); break;
      case 'editor': renderEditor(box); break;
      case 'settings': renderSettingsTab(box); break;
    }
  }

  function renderOverview(box, students) {
    const completed = students.filter(s => s.mastery && s.mastery.bestScore >= 80);
    const avgPre = Math.round(avg(students.map(s => s.diag ? s.diag.score : 0)));
    const avgPost = Math.round(avg(students.map(s => s.mastery ? s.mastery.bestScore : 0)));
    const hake = calcHake(avgPre, avgPost);
    const masteryPct = Math.round((completed.length / students.length) * 100);
    const avgMins = Math.round(avg(students.map(s => {
      const d = (new Date(s.finishedAt || Date.now()) - new Date(s.startedAt || Date.now())) / 60000;
      return d > 0 && d < 180 ? d : 18;
    })));

    const bars = students.slice(0, 14).map((s, i) => {
      const x = 35 + i * 52;
      const preH = Math.round(((s.diag ? s.diag.score : 0) / 100) * 130);
      const postH = Math.round(((s.mastery ? s.mastery.bestScore : 0) / 100) * 130);
      return `<g>
        <rect x="${x}" y="${150 - preH}" width="16" height="${preH}" rx="3" fill="#FF5D73"/>
        <rect x="${x + 18}" y="${150 - postH}" width="16" height="${postH}" rx="3" fill="#2DD4BF"/>
        <text x="${x + 17}" y="168" fill="#C6C0E8" font-size="9" text-anchor="middle">${escapeHtml(s.name.split(' ')[0])}</text>
      </g>`;
    }).join('');

    box.innerHTML = `
      <h2 style="margin:0 0 14px">نظرة عامة على الصف</h2>
      <div class="kpi-grid">
        <div class="kpi-card"><span>عدد الطلاب</span><strong>${students.length}</strong></div>
        <div class="kpi-card"><span>المجتازون للإتقان (80%+)</span><strong>${completed.length} (${masteryPct}%)</strong></div>
        <div class="kpi-card"><span>متوسط القبلي ← البعدي</span><strong>${avgPre}% → ${avgPost}%</strong></div>
        <div class="kpi-card"><span>مكسب التعلم المعياري (Hake)</span><strong>${hake}</strong></div>
        <div class="kpi-card"><span>متوسط زمن الرحلة</span><strong>${avgMins} د</strong></div>
      </div>
      <p style="color:var(--tx2);font-size:.88rem">ملاحظة: لوحظ تحسن مصاحب في متوسط الأداء بين القياس القبلي والبعدي بمقدار <span class="num">${avgPost - avgPre}%</span>.</p>
      <div style="overflow-x:auto">
        <svg viewBox="0 0 780 185" style="width:100%;min-width:580px;height:auto;background:var(--card2);border-radius:12px;border:1px solid var(--line);padding:8px">
          <line x1="25" y1="150" x2="760" y2="150" stroke="#3E3678"/>
          ${bars}
        </svg>
      </div>
    `;
  }

  function renderConcepts(box, students) {
    const cKeys = Object.keys(D.concepts);
    const classAvgs = {};
    cKeys.forEach(c => {
      const postAvg = Math.round(avg(students.map(s => (s.mastery && s.mastery.conceptScores && s.mastery.conceptScores[c]) ?? 0)));
      classAvgs[c] = postAvg;
    });
    const strengths = cKeys.filter(c => classAvgs[c] >= 75);
    const support = cKeys.filter(c => classAvgs[c] < 75);

    box.innerHTML = `
      <h2 style="margin:0 0 14px">خريطة المفاهيم الحرارية (قبل / بعد)</h2>
      <div class="diag-summary-grid" style="margin-bottom:16px">
        <div class="concept-pill-card strong"><div><strong>نقاط القوة للصف</strong><div style="font-size:.85rem;color:var(--tx2)">${strengths.map(c => c + ': ' + D.concepts[c].name).join(' · ') || 'قيد التقدم'}</div></div></div>
        <div class="concept-pill-card weak"><div><strong>مجالات تحتاج دعمًا</strong><div style="font-size:.85rem;color:var(--tx2)">${support.map(c => c + ': ' + D.concepts[c].name).join(' · ') || 'لا توجد حاليًا'}</div></div></div>
      </div>
      <div class="t-table-wrap">
        <table class="t-table">
          <thead><tr><th>الطالب</th><th>الشعبة</th>${cKeys.map(c => `<th>${c}</th>`).join('')}</tr></thead>
          <tbody>
            ${students.map(s => `<tr>
              <td>${escapeHtml(s.name)}</td>
              <td class="num">${s.section}</td>
              ${cKeys.map(c => {
                const pre = (s.diag && s.diag.conceptScores && s.diag.conceptScores[c]) ?? 0;
                const post = (s.mastery && s.mastery.conceptScores && s.mastery.conceptScores[c]) ?? 0;
                const bg = post >= 80 ? 'rgba(61,220,151,.22)' : (post >= 60 ? 'rgba(245,196,81,.20)' : 'rgba(255,93,115,.22)');
                return `<td><div class="hm-cell" style="background:${bg}">${pre}→${post}%</div></td>`;
              }).join('')}
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderPaths(box, students) {
    const startCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const endCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    students.forEach(s => {
      startCounts[s.diag ? s.diag.startLevel : 1]++;
      endCounts[s.rank || 1]++;
    });
    box.innerHTML = `
      <h2 style="margin:0 0 14px">مسارات التعلّم والانتقال بين المستويات</h2>
      <div class="t-table-wrap">
        <table class="t-table">
          <thead><tr><th>المستوى / الرتبة</th><th>عند البدء (القبلي)</th><th>عند النهاية</th></tr></thead>
          <tbody>
            ${[1, 2, 3, 4].map(l => `<tr>
              <td><strong>${D.ranks[l].title}</strong> (${D.ranks[l].official})</td>
              <td class="num">${startCounts[l]}</td>
              <td class="num">${endCounts[l]}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderQuestions(box, students) {
    const qMap = {};
    students.forEach(s => {
      const score = s.mastery ? s.mastery.bestScore : 0;
      const allAns = [].concat(s.diag ? s.diag.answers : [], s.levels ? s.levels.answers : [], (s.mastery && s.mastery.attempts && s.mastery.attempts[0]) ? s.mastery.attempts[0].answers : []);
      allAns.forEach(a => {
        if (!qMap[a.id]) qMap[a.id] = { id: a.id, concept: a.concept, rows: [] };
        qMap[a.id].rows.push({ correct: a.correct, sec: a.seconds || 10, hints: a.hintsUsed || 0, studentScore: score });
      });
    });

    const items = Object.values(qMap).map(q => {
      const sorted = q.rows.slice().sort((a, b) => b.studentScore - a.studentScore);
      const k = Math.max(1, Math.round(sorted.length * 0.27));
      const topPct = avg(sorted.slice(0, k).map(r => r.correct ? 1 : 0));
      const botPct = avg(sorted.slice(-k).map(r => r.correct ? 1 : 0));
      return {
        id: q.id,
        concept: q.concept,
        diff: Math.round(avg(q.rows.map(r => r.correct ? 100 : 0))),
        disc: (topPct - botPct).toFixed(2),
        avgSec: Math.round(avg(q.rows.map(r => r.sec))),
        hintPct: Math.round(avg(q.rows.map(r => r.hints > 0 ? 100 : 0)))
      };
    });

    box.innerHTML = `
      <h2 style="margin:0 0 14px">تحليل الأسئلة (الصعوبة ومعامل التمييز 27%)</h2>
      <div class="t-table-wrap">
        <table class="t-table">
          <thead><tr><th>السؤال</th><th>المفهوم</th><th>نسبة الإجابة الصحيحة</th><th>معامل التمييز</th><th>متوسط الزمن (ث)</th><th>استخدام التلميحات</th></tr></thead>
          <tbody>
            ${items.map(it => `<tr>
              <td class="num">${it.id}</td>
              <td>${it.concept}</td>
              <td class="num">${it.diff}%</td>
              <td class="num">${it.disc}</td>
              <td class="num">${it.avgSec}</td>
              <td class="num">${it.hintPct}%</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderBookTab(box, students) {
    const pageRows = D.bookPages.map(bp => {
      const times = [];
      let errs = 0;
      students.forEach(s => {
        const p = s.book && s.book.pages && s.book.pages[bp.page];
        if (p) { times.push(p.seconds || 0); errs += p.wrong || 0; }
      });
      return { page: bp.page, title: bp.title, avgSec: Math.round(avg(times)), errs };
    });

    const written = [];
    students.forEach(s => {
      if (s.book && s.book.texts) {
        Object.keys(s.book.texts).forEach(p => {
          written.push({ name: s.name, page: p, text: s.book.texts[p] });
        });
      }
    });

    box.innerHTML = `
      <h2 style="margin:0 0 14px">تحليلات صفحات مهمات الكتاب</h2>
      <div class="t-table-wrap">
        <table class="t-table">
          <thead><tr><th>الصفحة</th><th>العنوان</th><th>متوسط الوقت (ث)</th><th>مجموع الأخطاء</th></tr></thead>
          <tbody>
            ${pageRows.map(r => `<tr><td class="num">${r.page}</td><td>${escapeHtml(r.title)}</td><td class="num">${r.avgSec}</td><td class="num">${r.errs}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      <h3 class="mt-18">الإجابات المكتوبة من الطلاب</h3>
      <div class="t-table-wrap">
        <table class="t-table">
          <thead><tr><th>الطالب</th><th>الصفحة</th><th>النص المكتوب</th></tr></thead>
          <tbody>
            ${written.length ? written.map(w => `<tr><td>${escapeHtml(w.name)}</td><td class="num">${w.page}</td><td>${escapeHtml(w.text)}</td></tr>`).join('') : '<tr><td colspan="3">لا توجد إجابات مكتوبة مسجلة</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderConfidence(box, students) {
    let sureRight = 0, sureWrong = 0, unsureTotal = 0, guessTotal = 0, totalHints = 0, totalRem = 0;
    students.forEach(s => {
      totalRem += (s.levels && s.levels.remedialShown) ? s.levels.remedialShown.length : 0;
      const ans = (s.levels && s.levels.answers) || [];
      ans.forEach(a => {
        totalHints += a.hintsUsed || 0;
        if (a.confidence === 'sure') { if (a.correct) sureRight++; else sureWrong++; }
        if (a.confidence === 'unsure') unsureTotal++;
        if (a.confidence === 'guess') guessTotal++;
      });
    });
    box.innerHTML = `
      <h2 style="margin:0 0 14px">الثقة والتنظيم الذاتي</h2>
      <div class="kpi-grid">
        <div class="kpi-card"><span>واثق وإجابته صحيحة</span><strong>${sureRight}</strong></div>
        <div class="kpi-card" style="border-color:var(--coral)"><span>واثق ومخطئ (يحتاج انتباهًا)</span><strong style="color:var(--coral)">${sureWrong}</strong></div>
        <div class="kpi-card"><span>متردد / أخمّن</span><strong>${unsureTotal} / ${guessTotal}</strong></div>
        <div class="kpi-card"><span>إجمالي التلميحات / البطاقات العلاجية</span><strong>${totalHints} / ${totalRem}</strong></div>
      </div>
    `;
  }

  function renderGroups(box, students) {
    const g1 = [], g2 = [], g3 = [];
    students.forEach(s => {
      const sc = s.mastery ? s.mastery.bestScore : 0;
      if (sc < 80) g1.push(s);
      else if (sc < 90) g2.push(s);
      else g3.push(s);
    });
    const groups = [
      { title: 'المجموعة 1: دعم مكثف (أقل من 80%)', list: g1, act: 'مراجعة صفحات الكتاب التفاعلي (3، 4، 11) وتنفيذ نشاط 1:3:2.' },
      { title: 'المجموعة 2: تعزيز متوسط (80% – 89%)', list: g2, act: 'تدريب إضافي في مصنع كلمات المرور (صفحة 11) وصندوق البريد المشبوه (صفحة 13).' },
      { title: 'المجموعة 3: إثراء متقدم (90%+)', list: g3, act: 'مهام قائد فريق الحماية وتصميم إرشادات أمان لزملائهم.' }
    ];
    box.innerHTML = `<h2 style="margin:0 0 14px">مجموعات الدعم المقترحة آليًا</h2>
      <div class="diag-summary-grid">${groups.map(g => `
        <div class="card" style="background:var(--card2)">
          <h3 style="margin:0 0 8px;font-size:1.05rem;color:var(--teal)">${g.title} (<span class="num">${g.list.length}</span>)</h3>
          <p style="font-size:.86rem;color:var(--tx2)">${g.act}</p>
          <div style="font-size:.85rem">${g.list.map(x => escapeHtml(x.name)).join('، ') || 'لا يوجد طلاب في هذه المجموعة'}</div>
        </div>
      `).join('')}</div>`;
  }

  function renderStudentsTab(box, students) {
    const filtered = students.filter(s =>
      (sectionFilter === 'ALL' || s.section === sectionFilter) &&
      (!searchQuery || s.name.includes(searchQuery))
    );
    box.innerHTML = `
      <div class="sec-head">
        <h2 style="margin:0">سجل الطلاب</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input id="stuSearch" class="text-input" style="width:200px;min-height:44px" placeholder="بحث بالاسم..." value="${escapeHtml(searchQuery)}">
          <select id="secSelect" class="select-input" style="width:130px;min-height:44px">
            <option value="ALL">كل الشعب</option>
            ${D.sections.map(sec => `<option value="${sec}" ${sectionFilter === sec ? 'selected' : ''}>${sec}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="t-table-wrap">
        <table class="t-table">
          <thead><tr><th>الطالب</th><th>الشعبة</th><th>القبلي</th><th>الإتقان</th><th>الرتبة</th><th>نقاط الخبرة</th><th>المصدر</th><th>عرض</th></tr></thead>
          <tbody>
            ${filtered.map((s, idx) => `<tr>
              <td>${escapeHtml(s.name)}</td>
              <td class="num">${s.section}</td>
              <td class="num">${s.diag ? s.diag.score : 0}%</td>
              <td class="num">${s.mastery ? s.mastery.bestScore : 0}%</td>
              <td>${(D.ranks[s.rank] && D.ranks[s.rank].title) || 'متدرب'}</td>
              <td class="num">${s.xp || 0}</td>
              <td>${s._source === 'direct' ? 'مباشر' : 'مستورد'}</td>
              <td style="white-space:nowrap"><button type="button" class="btn btn-ghost view-stu-btn" data-idx="${idx}" style="min-height:36px;padding:4px 12px">تقرير الطالب</button>
              <button type="button" class="btn btn-ghost delete-stu-btn" data-idx="${idx}" style="min-height:36px;padding:4px 12px;color:var(--coral)">حذف</button></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('stuSearch').addEventListener('input', e => { searchQuery = e.target.value; renderStudentsTab(box, students); });
    document.getElementById('secSelect').addEventListener('change', e => { sectionFilter = e.target.value; renderStudentsTab(box, students); });
    box.querySelectorAll('.view-stu-btn').forEach(b => {
      b.addEventListener('click', () => openStudentModal(filtered[Number(b.dataset.idx)]));
    });
    box.querySelectorAll('.delete-stu-btn').forEach(b => {
      b.addEventListener('click', async () => {
        const rec = filtered[Number(b.dataset.idx)];
        if (!rec || !window.confirm('حذف نتيجة ' + rec.name + ' نهائيًا؟')) return;
        try {
          if (rec._directId) {
            await direct.deleteTeacherResult(rec._directId);
            directRecords = directRecords.filter(r => r._directId !== rec._directId);
            directMessage = 'حُذفت النتيجة المباشرة من قاعدة البيانات.';
          }
          store.records = store.records.filter(r => !((r.certId || '') === (rec.certId || '') && (r.finishedAt || '') === (rec.finishedAt || '')));
          saveStore();
          renderDirectBar();
          renderActiveTab();
        } catch (err) {
          window.alert(err.message || 'تعذّر الحذف');
        }
      });
    });
  }

  /* ===== تقرير بسيط لكل طالب: أين أخطأ، وشو يحتاج تقوية ===== */
  const CONCEPT_FIX = {
    C1: 'مراجعة صفحتي الكتاب 2 و3، ونشاط تصنيف: معلومة خاصة أم يمكن مشاركتها؟',
    C2: 'مراجعة صفحات الكتاب 4–7، وتدريب على ترتيب خطوات الأمن الثلاث عند الدخول.',
    C3: 'مراجعة صفحتي الكتاب 8 و9، ونشاط تصنيف وسائل التحقق: يعرف / يملك / يتصف.',
    C4: 'مراجعة صفحات الكتاب 10–12 و14، وتدريب على تمييز كلمات المرور الضعيفة ونصائح إدارتها.',
    C5: 'مراجعة صفحة الكتاب 13، وتدريب عملي على بناء كلمة مرور بطريقة الجملة.',
    C6: 'مراجعة صفحة الكتاب 15، ونقاش مواقف: رسالة مشبوهة أو رابط غريب، ماذا تفعل؟'
  };

  function wrongByConcept(answers) {
    const out = {};
    (answers || []).forEach(a => {
      if (a && !a.correct && D.concepts[a.concept]) out[a.concept] = (out[a.concept] || 0) + 1;
    });
    return out;
  }

  function conceptListText(map) {
    return Object.keys(map).sort((a, b) => map[b] - map[a])
      .map(c => D.concepts[c].name + ' (' + map[c] + (map[c] === 1 ? ' خطأ' : ' أخطاء') + ')');
  }

  function buildStudentReport(s) {
    const diagAns = (s.diag && s.diag.answers) || [];
    const lvlAns = (s.levels && s.levels.answers) || [];
    const attempts = (s.mastery && s.mastery.attempts) || [];
    const lastAttempt = attempts[attempts.length - 1] || {};
    const mastAns = lastAttempt.answers || [];
    const hasDetail = diagAns.length || lvlAns.length || mastAns.length;

    const diagWrong = wrongByConcept(diagAns);
    const lvlWrong = wrongByConcept(lvlAns);
    const mastWrong = wrongByConcept(mastAns);

    const bookWrongPages = [];
    const bookWrongByConcept = {};
    D.bookPages.forEach(bp => {
      const page = s.book && s.book.pages && s.book.pages[bp.page];
      const wrong = page ? Number(page.wrong || 0) : 0;
      if (wrong > 0) {
        bookWrongPages.push({ page: bp.page, title: bp.title, concept: bp.concept, wrong });
        if (bp.concept && D.concepts[bp.concept]) bookWrongByConcept[bp.concept] = (bookWrongByConcept[bp.concept] || 0) + wrong;
      }
    });

    const remedial = (s.levels && s.levels.remedialEvents) || [];
    const remedialShown = (s.levels && s.levels.remedialShown) || [];

    /* أولوية التقوية: أخطاء الإتقان أثقل، ثم التكيفية، ثم الكتاب، ثم القبلي */
    const weight = {};
    const addWeight = (map, w) => Object.keys(map).forEach(c => { weight[c] = (weight[c] || 0) + map[c] * w; });
    addWeight(mastWrong, 3); addWeight(lvlWrong, 2); addWeight(bookWrongByConcept, 1); addWeight(diagWrong, 1);
    if (!hasDetail) {
      const scores = (s.mastery && s.mastery.conceptScores) || {};
      Object.keys(D.concepts).forEach(c => { if ((scores[c] ?? 100) < 100) weight[c] = 100 - scores[c]; });
    }
    const strengthen = Object.keys(weight).filter(c => weight[c] > 0)
      .sort((a, b) => weight[b] - weight[a]).slice(0, 3);

    const lines = [];
    const stageLine = (label, map) => {
      const items = conceptListText(map);
      lines.push({ label, text: items.length ? items.join('، ') : (hasDetail ? 'لا أخطاء مسجلة في هذه المرحلة.' : 'تفاصيل هذه المرحلة غير متوفرة في النتيجة القديمة.') });
    };
    stageLine('الاختبار القبلي', diagWrong);
    const bookTotalWrong = bookWrongPages.reduce((sum, p) => sum + p.wrong, 0);
    lines.push({
      label: 'مهام الكتاب',
      text: bookWrongPages.length
        ? bookTotalWrong + (bookTotalWrong === 1 ? ' خطأ' : ' أخطاء') + ' في الصفحات: ' +
          bookWrongPages.map(p => p.page).join('، ') +
          ' — أكثرها في: ' + conceptListText(bookWrongByConcept).join('، ') + '.'
        : (hasDetail ? 'أنجز مهام الكتاب دون أخطاء مسجلة.' : 'تفاصيل مهام الكتاب غير متوفرة في النتيجة القديمة.')
    });
    stageLine('المهمات التكيفية', lvlWrong);
    stageLine('اختبار الإتقان (آخر محاولة)', mastWrong);
    if (remedial.length) {
      lines.push({
        label: 'بطاقات المعالجة',
        text: remedial.map(e => D.concepts[e.concept] ? D.concepts[e.concept].name : e.concept)
          .join('، ') + ' — ظهرت له بطاقة معالجة أثناء المهمات التكيفية.'
      });
    } else if (remedialShown.length) {
      lines.push({
        label: 'بطاقات المعالجة',
        text: [...new Set(remedialShown)].map(c => D.concepts[c] ? D.concepts[c].name : c).join('، ') + '.'
      });
    }

    return { lines, strengthen, hasDetail };
  }

  function openStudentModal(s) {
    const m = document.getElementById('studentModal');
    const report = buildStudentReport(s);
    document.getElementById('smTitle').textContent = 'تقرير الطالب: ' + s.name;
    const strengthenHtml = report.strengthen.length
      ? '<ol class="report-strengthen">' + report.strengthen.map(c =>
          '<li><strong>' + escapeHtml(D.concepts[c].name) + '</strong> — ' + escapeHtml(CONCEPT_FIX[c] || '') + '</li>').join('') + '</ol>'
      : '<p>لا توجد مفاهيم تحتاج تقوية؛ أداؤه ممتاز في كل المفاهيم. يمكن إعطاؤه مهمة إثراء: تصميم إرشادات أمان لزملائه.</p>';
    document.getElementById('smBody').innerHTML = `
      <div class="student-report" id="studentReport">
        <div class="report-summary">
          <p style="margin:0">الشعبة: <strong class="num">${escapeHtml(s.section || '')}</strong> · القبلي: <strong class="num">${s.diag ? s.diag.score : 0}%</strong> · الإتقان: <strong class="num">${s.mastery ? s.mastery.bestScore : 0}%</strong> · الرتبة: <strong>${escapeHtml((D.ranks[s.rank] && D.ranks[s.rank].title) || 'متدرب')}</strong></p>
          <p style="margin:4px 0 0" class="report-note">الشهادة: <span class="num">${escapeHtml(s.certId || '')}</span>${s._referenceCode ? ' · المرجع المباشر: <span class="num">' + escapeHtml(s._referenceCode) + '</span>' : ''} · الأوسمة: ${(s.badges || []).length} من 6</p>
        </div>
        <h3>أين أخطأ؟</h3>
        <ul>${report.lines.map(l => '<li><strong>' + escapeHtml(l.label) + ':</strong> ' + escapeHtml(l.text) + '</li>').join('')}</ul>
        ${report.hasDetail ? '' : '<p class="report-note">ملاحظة: تفاصيل الأسئلة غير متوفرة في هذه النتيجة القديمة، فالتقرير مبني على نسب المفاهيم المتوفرة فقط.</p>'}
        <h3>شو يحتاج تقوية؟ (بالأولوية)</h3>
        ${strengthenHtml}
        <div class="report-actions">
          <button type="button" id="copyReportBtn" class="btn btn-primary">نسخ التقرير</button>
          <button type="button" id="printReportBtn" class="btn btn-gold">طباعة التقرير</button>
          <span id="copyReportMsg" style="color:var(--ok);font-weight:700"></span>
        </div>
      </div>
    `;
    m.classList.remove('hidden');

    const reportText = () => {
      const out = ['تقرير الطالب: ' + s.name + ' (الشعبة ' + (s.section || '') + ')',
        'القبلي: ' + (s.diag ? s.diag.score : 0) + '% · الإتقان: ' + (s.mastery ? s.mastery.bestScore : 0) + '%',
        '', 'أين أخطأ؟'];
      report.lines.forEach(l => out.push('- ' + l.label + ': ' + l.text));
      out.push('', 'شو يحتاج تقوية؟ (بالأولوية)');
      if (report.strengthen.length) {
        report.strengthen.forEach((c, i) => out.push((i + 1) + '. ' + D.concepts[c].name + ' — ' + (CONCEPT_FIX[c] || '')));
      } else out.push('لا توجد مفاهيم تحتاج تقوية؛ أداؤه ممتاز في كل المفاهيم.');
      return out.join('\n');
    };
    document.getElementById('copyReportBtn').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(reportText()); }
      catch (_) {
        const ta = document.createElement('textarea');
        ta.value = reportText(); document.body.appendChild(ta);
        ta.select(); document.execCommand('copy'); ta.remove();
      }
      document.getElementById('copyReportMsg').textContent = 'نُسخ التقرير ✓';
    });
    document.getElementById('printReportBtn').addEventListener('click', () => {
      document.body.classList.add('printing-report');
      window.print();
      setTimeout(() => document.body.classList.remove('printing-report'), 500);
    });
  }

  function renderReports(box, students) {
    const avgPre = Math.round(avg(students.map(s => s.diag ? s.diag.score : 0)));
    const avgPost = Math.round(avg(students.map(s => s.mastery ? s.mastery.bestScore : 0)));
    box.innerHTML = `
      <div class="sec-head no-print">
        <h2 style="margin:0">تقرير الصف القابل للطباعة (A4)</h2>
        <button type="button" id="printRepBtn" class="btn btn-gold">طباعة التقرير / PDF</button>
      </div>
      <div class="cert-sheet" style="text-align:right">
        <h2 style="margin:0 0 6px">تقرير أداء الصف – الدرع الرقمي (أمن وحماية المعلومات)</h2>
        <p style="margin:0 0 12px">${D.signature}</p>
        <p>عدد الطلاب: <strong class="num">${students.length}</strong> · متوسط القبلي: <strong class="num">${avgPre}%</strong> · متوسط البعدي: <strong class="num">${avgPost}%</strong> · مكسب Hake: <strong class="num">${calcHake(avgPre, avgPost)}</strong></p>
        <table class="t-table" style="background:#FFF;color:#100E33">
          <thead><tr><th>الطالب</th><th>الشعبة</th><th>القبلي</th><th>الإتقان</th><th>رقم الشهادة</th></tr></thead>
          <tbody>${students.map(s => `<tr><td>${escapeHtml(s.name)}</td><td class="num">${s.section}</td><td class="num">${s.diag ? s.diag.score : 0}%</td><td class="num">${s.mastery ? s.mastery.bestScore : 0}%</td><td class="num">${s.certId}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    `;
    document.getElementById('printRepBtn').addEventListener('click', () => window.print());
  }

  function renderEditor(box) {
    const q0 = (D.bank.diagnostic && D.bank.diagnostic[0]) || {};
    box.innerHTML = `
      <h2 style="margin:0 0 12px">تحرير الأسئلة والكتاب</h2>
      <div class="field-group">
        <label class="field-label" for="editQPrompt">تعديل نص السؤال الأول في الاختبار القبلي (${q0.id}):</label>
        <input id="editQPrompt" class="text-input" value="${escapeHtml(q0.prompt || '')}">
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" id="saveEditBtn" class="btn btn-primary">حفظ التعديل</button>
        <button type="button" id="exportBankBtn" class="btn btn-ghost">تصدير بنك الأسئلة JSON</button>
        <button type="button" id="restoreBankBtn" class="btn btn-ghost" style="color:var(--coral)">استعادة الأصل</button>
      </div>
      <p id="editMsg" style="color:var(--ok);margin-top:10px"></p>
    `;
    document.getElementById('saveEditBtn').addEventListener('click', () => {
      q0.prompt = document.getElementById('editQPrompt').value.trim() || q0.prompt;
      store.customBank = D.bank;
      saveStore();
      document.getElementById('editMsg').textContent = 'تم حفظ التعديل بنجاح ✓';
    });
    document.getElementById('exportBankBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(D.bank, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'SEC6_question_bank.json';
      a.click();
    });
    document.getElementById('restoreBankBtn').addEventListener('click', () => {
      store.customBank = null;
      saveStore();
      document.getElementById('editMsg').textContent = 'تمت استعادة الإعدادات الأصلية.';
    });
  }


  function stationLabelById(id) {
    const st = ((window.SEC6_DATA && window.SEC6_DATA.stations) || []).find(s => s.id === id);
    return st ? st.label : (id || '—');
  }

  function renderCloudProgress(boxEl) {
    if (cloudProgress === false || cloudProgress === null) {
      boxEl.innerHTML = '<p style="color:var(--tx2);line-height:1.8">حفظ التقدم عبر الأجهزة لم يُفعّل بعد في قاعدة البيانات. شغّلي ملف SQL الخاص بالمزامنة مرة واحدة في Supabase ثم حدّثي القائمة.</p>';
      return;
    }
    if (!cloudProgress.length) {
      boxEl.innerHTML = '<p style="color:var(--tx2)">لا يوجد تقدم سحابي محفوظ بعد. سيظهر هنا أول طالب يدخل باسمه ورقمه السري.</p>';
      return;
    }
    boxEl.innerHTML = '<div style="overflow-x:auto"><table class="t-table"><thead><tr>' +
      '<th>الطالب</th><th>الشعبة</th><th>وصل إلى</th><th>آخر تحديث</th><th>تصفير</th></tr></thead><tbody>' +
      cloudProgress.map(r => '<tr>' +
        '<td>' + escapeHtml(r.display_name || '') + '</td>' +
        '<td><span class="num">' + escapeHtml(r.section || '') + '</span></td>' +
        '<td>' + escapeHtml(stationLabelById(r.station)) + '</td>' +
        '<td><span class="num">' + escapeHtml(r.updated_at ? new Date(r.updated_at).toLocaleString('ar') : '') + '</span></td>' +
        '<td><button type="button" class="btn btn-ghost reset-progress-btn" data-id="' + escapeHtml(r.id) + '" data-name="' + escapeHtml(r.display_name || '') + '" style="min-height:36px;padding:4px 12px;color:var(--coral)">تصفير الملف</button></td>' +
        '</tr>').join('') +
      '</tbody></table></div>';
    boxEl.querySelectorAll('.reset-progress-btn').forEach(b => {
      b.addEventListener('click', async () => {
        if (!window.confirm('تصفير ملف تقدم ' + b.dataset.name + '؟ سيُمسح تقدمه السحابي ويبدأ من جديد برقم سري جديد.')) return;
        b.disabled = true;
        try {
          await progressSync.deleteTeacherProgress(b.dataset.id);
          cloudProgress = cloudProgress.filter(r => r.id !== b.dataset.id);
          renderCloudProgress(boxEl);
          document.getElementById('setMsg').textContent = 'صُفّر ملف الطالب؛ يستطيع البدء برقم سري جديد.';
        } catch (err) {
          b.disabled = false;
          document.getElementById('setMsg').textContent = err.message || 'تعذّر التصفير';
        }
      });
    });
  }

  function renderSettingsTab(box) {
    const session = directEnabled ? direct.loadTeacherSession() : null;
    box.innerHTML = `
      <h2 style="margin:0 0 14px">إعدادات المعلم</h2>
      ${directEnabled ? `
        <p style="color:var(--tx2);line-height:1.8">الإرسال المباشر مفعّل. الدخول هنا بحساب المعلمة الحقيقي${session && session.email ? ' (<bdi class="num">' + escapeHtml(session.email) + '</bdi>)' : ''}، ولا يُستخدم رمز الواجهة القديم.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button type="button" id="refreshDirectSettingsBtn" class="btn btn-primary">تحديث النتائج المباشرة</button>
          <button type="button" id="logoutTeacherBtn" class="btn btn-ghost">تسجيل الخروج</button>
          <button type="button" id="deleteAllDirectBtn" class="btn btn-ghost" style="color:var(--coral)">حذف كل النتائج المباشرة</button>
        </div>
        <hr style="border-color:var(--line);margin:18px 0">
        <h3 style="margin:0 0 8px">تقدم الطلاب المحفوظ سحابيًا (عبر الأجهزة)</h3>
        <p style="color:var(--tx2);line-height:1.8;margin:0 0 10px">كل طالب يحفظ تقدمه باسمه ورقم سري من 4 أرقام يختاره. إذا نسي طالب رقمه، صفّري ملفه هنا فيبدأ من جديد برقم جديد (يُمسح تقدمه السحابي فقط).</p>
        <button type="button" id="refreshCloudProgressBtn" class="btn btn-primary">عرض قائمة التقدم السحابي</button>
        <div id="cloudProgressBox" style="margin-top:12px"></div>` : `
        <div class="field-group" style="max-width:360px">
          <label class="field-label" for="newPinInput">تغيير كلمة السر</label>
          <input id="newPinInput" class="text-input num" placeholder="أدخل كلمة السر الجديدة">
          <button type="button" id="savePinBtn" class="btn btn-primary mt-12">حفظ كلمة السر</button>
        </div>`}
      <hr style="border-color:var(--line);margin:18px 0">
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" id="backupBtn" class="btn btn-ghost">نسخ احتياطي للبيانات (.json)</button>
        <button type="button" id="wipeBtn" class="btn btn-ghost" style="color:var(--coral)">مسح السجلات المحلية فقط</button>
      </div>
      <p id="setMsg" style="color:var(--ok);margin-top:10px"></p>
    `;
    const savePinBtn = document.getElementById('savePinBtn');
    if (savePinBtn) savePinBtn.addEventListener('click', () => {
      const v = normalizeDigits(document.getElementById('newPinInput').value);
      if (v.length >= 4) {
        localStorage.setItem(PASS_KEY, v);
        document.getElementById('setMsg').textContent = 'تم تحديث كلمة السر ✓';
      }
    });
    const refreshBtn = document.getElementById('refreshDirectSettingsBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', async () => {
      await refreshDirectResults();
      renderActiveTab();
    });
    const logoutBtn = document.getElementById('logoutTeacherBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', logoutTeacher);
    const deleteAllBtn = document.getElementById('deleteAllDirectBtn');
    if (deleteAllBtn) deleteAllBtn.addEventListener('click', async () => {
      if (!directRecords.length) { document.getElementById('setMsg').textContent = 'لا توجد نتائج مباشرة لحذفها.'; return; }
      if (!window.confirm('حذف كل النتائج المباشرة الظاهرة نهائيًا من قاعدة البيانات؟')) return;
      try {
        for (const rec of directRecords.slice()) await direct.deleteTeacherResult(rec._directId);
        directRecords = [];
        directMessage = 'حُذفت كل النتائج المباشرة من قاعدة البيانات.';
        renderDirectBar();
        renderActiveTab();
      } catch (err) {
        document.getElementById('setMsg').textContent = err.message || 'تعذّر الحذف';
      }
    });
    const cloudBtn = document.getElementById('refreshCloudProgressBtn');
    if (cloudBtn) cloudBtn.addEventListener('click', async () => {
      const boxEl = document.getElementById('cloudProgressBox');
      boxEl.innerHTML = '<p style="color:var(--tx2)">جارٍ جلب القائمة…</p>';
      try {
        cloudProgress = progressSync ? await progressSync.fetchTeacherProgress() : false;
      } catch (err) {
        boxEl.innerHTML = '<p style="color:var(--coral)">' + escapeHtml(err.message || 'تعذّر جلب القائمة') + '</p>';
        return;
      }
      renderCloudProgress(boxEl);
    });
    if (cloudProgress !== null) {
      const boxEl = document.getElementById('cloudProgressBox');
      if (boxEl) renderCloudProgress(boxEl);
    }
    document.getElementById('backupBtn').addEventListener('click', () => {
      const backup = Object.assign({}, store, { records: allRecords() });
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'SEC6_teacher_backup.json';
      a.click();
    });
    document.getElementById('wipeBtn').addEventListener('click', () => {
      store = { records: [], customBank: null, customBook: null };
      saveStore();
      renderActiveTab();
    });
  }

  /* تصدير Excel متعدد الأوراق */
  function exportExcel() {
    if (!window.XLSX) return;
    const students = getLatestStudents();
    const wb = window.XLSX.utils.book_new();
    const avgPre = Math.round(avg(students.map(s => s.diag ? s.diag.score : 0)));
    const avgPost = Math.round(avg(students.map(s => s.mastery ? s.mastery.bestScore : 0)));

    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet([
      { 'المؤشر': 'عدد الطلاب', 'القيمة': students.length },
      { 'المؤشر': 'متوسط القبلي', 'القيمة': avgPre + '%' },
      { 'المؤشر': 'متوسط الإتقان', 'القيمة': avgPost + '%' },
      { 'المؤشر': 'مكسب التعلم المعياري (Hake)', 'القيمة': calcHake(avgPre, avgPost) }
    ]), 'ملخص');

    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(students.map(s => ({
      'الاسم': s.name, 'الشعبة': s.section,
      'القبلي %': s.diag ? s.diag.score : 0,
      'الإتقان %': s.mastery ? s.mastery.bestScore : 0,
      'XP': s.xp || 0, 'رقم الشهادة': s.certId
    }))), 'الطلاب');

    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(students.map(s => {
      const row = { 'الاسم': s.name };
      Object.keys(D.concepts).forEach(c => { row[c] = (s.mastery && s.mastery.conceptScores && s.mastery.conceptScores[c]) ?? 0; });
      return row;
    })), 'المفاهيم');

    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(
      D.bookPages.map(bp => ({ 'الصفحة': bp.page, 'العنوان': bp.title, 'المفهوم': bp.concept || '-' }))
    ), 'الكتاب');

    window.XLSX.writeFile(wb, 'SEC6_Teacher_Report.xlsx');
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function renderDirectBar() {
    const bar = document.getElementById('teacherDirectBar');
    if (!bar) return;
    if (!directEnabled) { bar.classList.add('hidden'); return; }
    const session = direct.loadTeacherSession();
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span><strong>النتائج المباشرة:</strong> <span class="num">${directRecords.length}</span> نتيجة${session && session.email ? ' · <bdi class="num">' + escapeHtml(session.email) + '</bdi>' : ''}${directMessage ? ' · ' + escapeHtml(directMessage) : ''}</span>
      <span style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" id="refreshDirectBtn" class="btn btn-primary">تحديث النتائج</button>
        <button type="button" id="logoutDirectBtn" class="btn btn-ghost">تسجيل الخروج</button>
      </span>`;
    document.getElementById('refreshDirectBtn').addEventListener('click', async () => {
      await refreshDirectResults();
      renderActiveTab();
    });
    document.getElementById('logoutDirectBtn').addEventListener('click', logoutTeacher);
  }

  async function refreshDirectResults() {
    if (!directEnabled) return false;
    directMessage = 'جارٍ جلب النتائج…';
    renderDirectBar();
    try {
      directRecords = await direct.fetchTeacherResults();
      directMessage = directRecords.length ? 'آخر تحديث الآن.' : 'لا نتائج مباشرة بعد.';
      renderDirectBar();
      return true;
    } catch (err) {
      directMessage = err.message || 'تعذّر جلب النتائج المباشرة.';
      renderDirectBar();
      return false;
    }
  }

  async function logoutTeacher() {
    await direct.signOutTeacher();
    directRecords = [];
    directMessage = '';
    sessionStorage.removeItem(AUTH_KEY);
    document.getElementById('teacherDash').classList.add('hidden');
    document.getElementById('exportExcelBtn').classList.add('hidden');
    document.getElementById('loginGate').classList.remove('hidden');
    setupTeacherLogin();
  }

  function unlockDashboard() {
    if (!directEnabled) sessionStorage.setItem(AUTH_KEY, '1');
    document.getElementById('loginGate').classList.add('hidden');
    document.getElementById('teacherDash').classList.remove('hidden');
    document.getElementById('exportExcelBtn').classList.remove('hidden');
    renderDirectBar();
    renderTabs();
    renderActiveTab();
  }

  function setupTeacherLogin() {
    const gate = document.getElementById('loginGate');
    if (!gate) return;
    if (directEnabled) {
      gate.innerHTML = `
        <span class="kicker" style="justify-content:center">TEACHER COMMAND CENTER</span>
        <h1 style="margin:8px 0 6px;font-size:1.5rem">غرفة عمليات المعلم</h1>
        <p style="color:var(--tx2);margin:0">سجّلي الدخول بحساب المعلمة لعرض النتائج النهائية المباشرة لصفك.</p>
        <form id="teacherAuthForm" class="teacher-login-fields">
          <label class="field-label" for="teacherEmail">بريد المعلمة</label>
          <input id="teacherEmail" class="text-input num" type="email" autocomplete="username" required placeholder="teacher@example.com">
          <label class="field-label" for="teacherPassword">كلمة السر</label>
          <input id="teacherPassword" class="text-input" type="password" autocomplete="current-password" required placeholder="كلمة سر حساب المعلمة">
          <button type="submit" id="teacherLoginBtn" class="btn btn-primary">دخول غرفة عمليات المعلم</button>
        </form>
        <p id="teacherAuthError" role="alert" aria-live="polite" style="color:var(--coral);min-height:22px;margin:10px 0 0;font-weight:600"></p>`;
      document.getElementById('teacherAuthForm').addEventListener('submit', async event => {
        event.preventDefault();
        const btn = document.getElementById('teacherLoginBtn');
        const errBox = document.getElementById('teacherAuthError');
        btn.disabled = true;
        errBox.textContent = '';
        try {
          await direct.signInTeacher(
            document.getElementById('teacherEmail').value,
            document.getElementById('teacherPassword').value
          );
          unlockDashboard();
          await refreshDirectResults();
          renderActiveTab();
        } catch (err) {
          errBox.textContent = err.message || 'تعذّر تسجيل الدخول';
        } finally {
          btn.disabled = false;
        }
      });
      return;
    }

    const pinInput = document.getElementById('pinInput');
    const pinErr = document.getElementById('pinError');
    const keypad = document.getElementById('pinKeypad');
    if (!pinInput || !pinErr || !keypad) return;
    const tryLogin = () => {
      if (normalizeDigits(pinInput.value) === getPassword()) unlockDashboard();
      else pinErr.textContent = 'رمز الدخول غير صحيح';
    };
    keypad.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const k = btn.dataset.k;
      if (k === 'clear') pinInput.value = '';
      else if (k === 'enter') tryLogin();
      else pinInput.value += k;
      pinErr.textContent = '';
    });
    pinInput.addEventListener('input', () => { pinErr.textContent = ''; });
    pinInput.addEventListener('keydown', e => { if (e.key === 'Enter') tryLogin(); });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setupTeacherLogin();
    if (directEnabled) {
      const session = await direct.validTeacherSession();
      if (session) {
        unlockDashboard();
        await refreshDirectResults();
        renderActiveTab();
      }
    } else if (sessionStorage.getItem(AUTH_KEY) === '1') {
      unlockDashboard();
    }

    document.getElementById('importCodesBtn').addEventListener('click', () => {
      const lines = document.getElementById('codesInput').value.split(/\s+/).filter(Boolean);
      let count = 0;
      lines.forEach(code => {
        const rec = E.decodeResultCode(code);
        if (rec && addRecord(rec)) count++;
      });
      document.getElementById('ingestMsg').textContent = count ? `تم استيراد ${count} سجلًا بنجاح ✓` : 'لم يُضف سجل جديد (تأكد من صحة الرمز أو عدم تكراره).';
      renderActiveTab();
    });

    document.getElementById('loadDemoBtn').addEventListener('click', () => {
      const count = generateDemoStudents();
      document.getElementById('ingestMsg').textContent = count ? `تمت إضافة ${count} طالبًا تجريبيًا ✓` : 'الطلاب التجريبيون محمّلون مسبقًا.';
      renderActiveTab();
    });

    const dz = document.getElementById('jsonDropZone');
    const fi = document.getElementById('jsonFileInput');
    document.getElementById('pickJsonBtn').addEventListener('click', () => fi.click());
    const handleFiles = files => {
      Array.from(files).forEach(f => {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const rec = JSON.parse(reader.result);
            if (addRecord(rec)) renderActiveTab();
          } catch (_) {}
        };
        reader.readAsText(f);
      });
    };
    fi.addEventListener('change', e => handleFiles(e.target.files));
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('hot'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('hot'));
    dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('hot'); handleFiles(e.dataTransfer.files); });

    document.getElementById('exportExcelBtn').addEventListener('click', exportExcel);
    document.getElementById('closeSmBtn').addEventListener('click', () => document.getElementById('studentModal').classList.add('hidden'));
  });
})();

document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=document.getElementById('studentModal'); if(m) m.classList.add('hidden');}});
