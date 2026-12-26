/* ============ محرك الكتاب التفاعلي 3D (مشترك) ============
   يقرأ window.BOOK من pages.js ويبني كتابًا ثلاثي الأبعاد يُقلب من اليسار إلى اليمين.
   الأحداث الصادرة (للموقع المضيف):
     window 'book:page-done'  detail: {pageId, concept, seconds, wrong, response}
     window 'book:complete'   detail: {pages:{...}, totalSeconds}
     parent.postMessage({source:'book', type:'page-done'|'complete'|'ready', ...})
   معاملات الرابط: ?name=اسم الطالب &focus=C2,C4 &embed=1 &reset=1
*/
(function () {
  'use strict';
  const B = window.BOOK; if (!B) return;
  const Q = new URLSearchParams(location.search);
  /* تقدم الكتاب منفصل لكل طالب باسمه المطبّع على نفس الجهاز/المتصفح */
  const normalizeName = name => String(name || '')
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
  const LEGACY_KEY = B.id + '.book';
  let studentNorm = normalizeName(Q.get('student') || Q.get('name') || '');
  let legacyBook = null;
  try { legacyBook = JSON.parse(localStorage.getItem(LEGACY_KEY)); } catch (e) {}
  if (!studentNorm && legacyBook && legacyBook.name) studentNorm = normalizeName(legacyBook.name);
  const KEY = studentNorm ? B.id + '.book.' + encodeURIComponent(studentNorm) : LEGACY_KEY;
  if (studentNorm && legacyBook && normalizeName(legacyBook.name || '') === studentNorm) {
    /* ترحيل حالة الكتاب القديمة لصاحبها فقط، دون الكتابة فوق ملف أحدث */
    try {
      if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify(legacyBook));
      localStorage.removeItem(LEGACY_KEY);
    } catch (e) {}
  }
  const $ = (s, r = document) => r.querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let S; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  if (Q.has('reset')) S = {};
  S.done = S.done || {}; S.time = S.time || {}; S.wrong = S.wrong || {}; S.resp = S.resp || {}; S.at = S.at || 0;
  /* ترحيل تخطيط المهمات v2: صفحتا المهمتين (p6/p9) صارتا صفحتين لكلٍّ منهما
     (p6a+p6b وp9a+p9b) فيصبح مجموع صفحات المهمات 16. من أنجز الصفحة
     المزدوجة قديمًا يُحسب منجزًا للصفحتين، وموضعه الحالي ينتقل دون فقدان. */
  let migratedLayout = false;
  if (S.layoutV !== 2) {
    migratedLayout = true;
    const split = { p6: ['p6a', 'p6b'], p9: ['p9a', 'p9b'] };
    Object.keys(split).forEach(oldId => {
      const [a, b] = split[oldId];
      if (S.done[oldId]) { S.done[a] = S.done[oldId]; S.done[b] = S.done[oldId]; delete S.done[oldId]; }
      if (S.time[oldId] != null) { if (S.time[a] == null) S.time[a] = S.time[oldId]; delete S.time[oldId]; }
      if (S.wrong[oldId] != null) { if (S.wrong[a] == null) S.wrong[a] = S.wrong[oldId]; delete S.wrong[oldId]; }
      if (S.resp[oldId] != null) { const dest = oldId === 'p6' ? b : a; if (S.resp[dest] == null) S.resp[dest] = S.resp[oldId]; delete S.resp[oldId]; }
    });
    if (S.texts && typeof S.texts === 'object') {
      Object.keys(S.texts).forEach(k => {
        if (k.indexOf('p6:') === 0) { const nk = 'p6b:' + k.slice(3); if (S.texts[nk] == null) S.texts[nk] = S.texts[k]; delete S.texts[k]; }
      });
    }
    /* فهرس الصفحة الحالية: القديم 0 غلاف، 1-14 مهمات، 15 نهاية.
       الجديد: 0 غلاف، 1-16 مهمات، 17 نهاية. */
    const at = Number(S.at) || 0;
    S.at = at <= 6 ? at : (at <= 9 ? at + 1 : at + 2);
    S.layoutV = 2;
  }
  let notifyTimer = null;
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    /* إشعار التطبيق الأم لجدولة مزامنة سحابية مجمّعة لحالة الكتاب */
    if (window.parent && window.parent !== window && studentNorm) {
      clearTimeout(notifyTimer);
      notifyTimer = setTimeout(() => {
        try { window.parent.postMessage({ source: 'book', type: 'book-state', student: studentNorm }, '*'); } catch (e) {}
      }, 600);
    }
  };
  /* حفظ فوري عند إغلاق الرابط أو إخفاء الصفحة حتى لا تضيع آخر خطوة */
  if (migratedLayout) save();
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  const name = Q.get('name') || S.name || ''; if (name) { S.name = name; save(); }
  const focus = (Q.get('focus') || (S.focus || []).join(',')).split(',').map(s => s.trim()).filter(Boolean);
  S.focus = focus;

  const pages = B.pages.slice();
  if (pages.length % 2) pages.push({ id: 'end', end: true });
  const N = pages.length, L = N / 2;
  const taskPages = pages.filter(p => p.task);

  /* ---------- أصوات خفيفة (مغلقة افتراضيًا) ----------
     حالة صوت واحدة مشتركة مع التطبيق الأم عبر sec6.sound؛
     الزر الواضح المسمّى في الشريط العلوي للتطبيق يتحكم بالاثنين. */
  const SOUND_KEY = 'sec6.sound';
  let snd = S.sound === true, AC = null;
  try {
    const shared = localStorage.getItem(SOUND_KEY);
    if (shared != null) snd = shared === '1';
  } catch (e) {}
  S.sound = snd;
  /* مؤثرات ناعمة هادئة وواضحة عبر المحرك المشترك مع التطبيق */
  const sfx = {
    ok: () => window.SoftSfx && window.SoftSfx.play('ok', snd),
    bad: () => window.SoftSfx && window.SoftSfx.play('bad', snd),
    flip: () => window.SoftSfx && window.SoftSfx.play('flip', snd),
    done: () => window.SoftSfx && window.SoftSfx.play('done', snd)
  };

  /* ---------- الهيكل ---------- */
  const app = el('div', 'app');
  app.innerHTML = `
  <header class="topbar">
    <div class="brand">${B.logo || ''}<b>الملف السري · مهمات الكتاب</b></div>
    <div class="grow"></div>
    <div class="prog-wrap"><div class="prog-label" id="pc">أنجزت 0 من ${taskPages.length} مهمة</div><div class="progress"><i id="pbar"></i></div></div>
    <button class="tb-btn snd-btn" id="sndBtn" aria-label="تشغيل أو إيقاف الصوت" aria-pressed="false"></button>
  </header>
  <main class="stage" id="stage"><div class="book" id="book"><div class="spread" id="spread"></div></div></main>
  <nav class="navbar">
    <button class="nav-btn" id="prevBtn" aria-label="الصفحة السابقة"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg><span>السابق</span></button>
    <div class="nav-center"><span class="pcount" id="pcount"></span><span class="next-label" id="nextLabel"></span></div>
    <button class="nav-btn" id="nextBtn" aria-label="الصفحة التالية"><span>التالي</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button>
    <button class="nav-btn finish" id="finBtn">${esc(B.finishLabel || 'انتقل إلى المستويات')}</button>
  </nav>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
  document.body.appendChild(app);
  if (Q.has('embed')) document.body.classList.add('embed');

  const ICON_SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/></svg>';
  const ICON_SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  const sndBtn = $('#sndBtn');
  const paintSnd = () => {
    sndBtn.innerHTML = snd ? ICON_SND_ON : ICON_SND_OFF;
    sndBtn.setAttribute('aria-label', snd ? 'إيقاف الصوت' : 'تشغيل الصوت');
    sndBtn.setAttribute('title', snd ? 'إيقاف الصوت' : 'تشغيل الصوت');
    sndBtn.setAttribute('aria-pressed', String(snd));
    sndBtn.classList.toggle('is-on', snd);
  };
  const setSound = (on, notifyParent) => {
    snd = !!on; S.sound = snd;
    /* الكتاب وحده يشغّل الموسيقى المستمرة؛ داخل الإطار الأم هي صاحبة
       المسار الواحد فلا تتضاعف الموسيقى عند التنقل. */
    if (window.SoftSfx && window.SoftSfx.setMusic) window.SoftSfx.setMusic(snd);
    try { localStorage.setItem(SOUND_KEY, snd ? '1' : '0'); } catch (e) {}
    save(); paintSnd();
    if (notifyParent && window.parent && window.parent !== window) {
      try { window.parent.postMessage({ source: 'book', type: 'sound', on: snd }, '*'); } catch (e) {}
    }
  };
  sndBtn.onclick = () => { setSound(!snd, true); if (snd) sfx.ok(); };
  /* داخل الموقع: الزر الموحّد المسمّى في الشريط العلوي هو المتحكم،
     فلا يظهر زر ثانٍ داخل الكتاب يربك الطالب بحالة مختلفة. */
  if (Q.has('embed')) sndBtn.style.display = 'none';
  addEventListener('message', e => {
    const m = e.data;
    if (m && m.source === 'app' && m.type === 'sound') setSound(!!m.on, false);
  });
  paintSnd();
  if (snd && window.SoftSfx && window.SoftSfx.setMusic) window.SoftSfx.setMusic(true);
  /* إبلاغ الأم بأول تفاعل داخل الكتاب حتى تبدأ موسيقاها إن كان الصوت شغالًا */
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => {
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ source: 'book', type: 'interaction' }, '*'); } catch (e) {}
    }
  }, { passive: true }));

  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }

  /* ---------- المهام ---------- */
  function buildTask(box, p, i) {
    const list = Array.isArray(p.task) ? p.task : [p.task];
    const state = list.map(() => false);
    list.forEach((t, k) => {
      const wrap = el('div', 'sub-task'); box.appendChild(wrap);
      const finish = (resp) => {
        if (state[k]) return; state[k] = true;
        if (resp != null) { S.resp[p.id] = (S.resp[p.id] ? S.resp[p.id] + ' | ' : '') + resp; }
        if (state.every(Boolean)) markDone(p, i);
      };
      const fail = () => { S.wrong[p.id] = (S.wrong[p.id] || 0) + 1; save(); sfx.bad(); };
      const already = !!S.done[p.id];
      const T = (B.custom && B.custom[t.type]) || W[t.type];
      if (T) T(wrap, t, finish, fail, already, { p, sfx, toast, el, esc, shuffle, S, save, name, pages });
      if (!['pwfactory', 'signup'].includes(t.type) && !wrap.querySelector(':scope > .task-msg')) msg(wrap, '', '');
    });
  }
  const msg = (box, txt, cls) => { let m = box.querySelector(':scope > .task-msg'); if (!m) { m = el('div', 'task-msg'); m.setAttribute('aria-live', 'polite'); box.appendChild(m); } m.className = 'task-msg ' + (cls || ''); m.textContent = txt; };

  /* نص قراءة مهمة الكتاب: التعليمات والعناصر المعروضة فقط، دون ما هو
     مخفي خلف البطاقات أو الإجابة الصحيحة. الترتيب يُقرأ كما هو معروض. */
  function taskSpeechText(p, tk) {
    const t = Array.isArray(p.task) ? p.task[0] : p.task;
    const qEl = tk.querySelector('.task-q');
    const fallback = {
      tap: 'اضغط على كل بطاقة لتكشف ما فيها.',
      flip: 'اقلب كل بطاقة لتقرأ ما خلفها.'
    }[t.type] || p.title || '';
    const parts = [qEl ? qEl.textContent.replace(/\s+/g, ' ').trim() : fallback];
    const texts = sel => Array.from(tk.querySelectorAll(sel))
      .map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (t.type === 'tap') parts.push(texts('.tap b').join('، '));
    else if (t.type === 'hotspots') parts.push(Array.from(tk.querySelectorAll('.hot')).map(e => e.getAttribute('aria-label')).filter(Boolean).join('، '));
    else if (t.type === 'sort') {
      const chips = texts('.chip'); if (chips.length) parts.push('البطاقات: ' + chips.join('، '));
      const bins = texts('.bin h4'); if (bins.length) parts.push('السلال: ' + bins.join('، '));
    }
    else if (t.type === 'order') { const items = texts('.order-list li .t'); if (items.length) parts.push('الخطوات المعروضة: ' + items.join('، ')); }
    else if (t.type === 'flip') parts.push(texts('.fcard .ff').join('، '));
    else if (t.type === 'choice') { const opts = texts('.opts .opt'); if (opts.length) parts.push('الخيارات: ' + opts.join('، ')); }
    return parts.filter(Boolean).join('. ');
  }
  const head = (box, t) => { if (t.q) box.appendChild(el('div', 'task-q', `<span class="ti">${B.taskIcon || '◆'}</span><span>${t.q}</span>`)); };

  const W = {
    /* اضغط على كل العناصر لكشفها */
    tap(box, t, done, fail, already) {
      head(box, t); const g = el('div', 'tap-grid'); box.appendChild(g); let n = 0;
      t.items.forEach(it => {
        const b = el('button', 'tap', `<b>${it.label}</b><span class="rv">${it.reveal || ''}</span>`); g.appendChild(b);
        const on = () => { if (b.classList.contains('on')) return; b.classList.add('on'); n++; sfx.flip(); if (n === t.items.length) { msg(box, t.okMsg || 'ممتاز! كشفت كل العناصر.', 'good'); sfx.ok(); done(); } };
        b.onclick = on; if (already) on();
      });
    },
    /* نقاط ساخنة فوق رسم */
    hotspots(box, t, done, fail, already) {
      head(box, t); const w = el('div', 'hot-wrap', t.svg); box.appendChild(w); const info = el('div', 'hot-info', t.intro || 'اضغط على النقاط المرقّمة.'); box.appendChild(info); let n = 0;
      t.items.forEach((it, k) => {
        const h = el('button', 'hot', String(k + 1)); h.style.left = it.x + '%'; h.style.top = it.y + '%'; h.setAttribute('aria-label', it.label); w.appendChild(h);
        const on = (silent) => { if (!silent) info.innerHTML = `<b>${it.label}:</b> ${it.reveal}`; if (h.classList.contains('on')) return; h.classList.add('on'); n++; if (!silent) sfx.flip(); if (n === t.items.length) { if (!silent) { msg(box, t.okMsg || 'أحسنت! تعرّفت على كل الأجزاء.', 'good'); sfx.ok(); } done(); } };
        h.onclick = () => on(); if (already) on(true);
      });
    },
    /* تصنيف بالسحب أو بالنقر */
    sort(box, t, done, fail, already) {
      box.classList.add('sort-task'); head(box, t); const pool = el('div', 'chips pool'); box.appendChild(pool);
      const bins = el('div', 'bins'); bins.dataset.count = t.bins.length; bins.style.gridTemplateColumns = `repeat(${Math.min(t.bins.length, 3)},1fr)`; box.appendChild(bins);
      const binEls = t.bins.map((b, k) => { const e = el('div', 'bin', `<h4>${b}</h4><div class="chips"></div>`); e.dataset.k = k; bins.appendChild(e); return e; }); msg(box, '', '');
      let left = t.items.length, sel = null;
      const place = (c, k) => {
        if (+c.dataset.k !== k) { c.classList.add('shake'); setTimeout(() => c.classList.remove('shake'), 400); msg(box, t.hint || 'فكّر مرة أخرى… جرّب سلة أخرى.', 'bad'); fail(); return false; }
        c.classList.remove('sel'); c.classList.add('ok'); binEls[k].querySelector('.chips').appendChild(c); left--; sfx.flip();
        if (!left) { msg(box, t.okMsg || 'تصنيف صحيح بالكامل!', 'good'); sfx.ok(); done(); } else msg(box, 'صحيح ✓', 'good'); return true;
      };
      shuffle(t.items).forEach(([lab, k]) => {
        const c = el('button', 'chip', lab); c.dataset.k = k; pool.appendChild(c);
        if (already) { c.classList.add('ok'); binEls[k].querySelector('.chips').appendChild(c); left--; return; }
        c.onclick = () => { if (c.dataset.dragged) { delete c.dataset.dragged; return; } if (sel) sel.classList.remove('sel'); sel = (sel === c ? null : c); if (sel) sel.classList.add('sel'); };
        dragify(c, (x, y) => { const tg = document.elementFromPoint(x, y); const b = tg && tg.closest('.bin'); binEls.forEach(e => e.classList.toggle('drop-hot', e === b)); return b; }, b => { binEls.forEach(e => e.classList.remove('drop-hot')); if (b) place(c, +b.dataset.k); });
      });
      if (already && !left) done();
      binEls.forEach(b => b.addEventListener('click', e => { if (sel && !e.target.closest('.chip')) { const s = sel; sel = null; place(s, +b.dataset.k) || (s.classList.remove('sel')); } }));
    },
    /* ترتيب: انقر عنصرين للتبديل أو استخدم الأسهم */
    order(box, t, done, fail, already) {
      head(box, t); const ul = el('ol', 'order-list'); box.appendChild(ul);
      let arr = already ? t.items.slice() : shuffle(t.items); if (!already && arr.join() === t.items.join()) arr = arr.slice(1).concat(arr[0]);
      let sel = -1;
      const draw = () => { ul.innerHTML = ''; arr.forEach((x, k) => {
        const li = el('li', k === sel ? 'sel' : '', `<span class="n">${k + 1}</span><span class="t">${x}</span><span class="mv"><button aria-label="أعلى">▲</button><button aria-label="أسفل">▼</button></span>`);
        const [up, dn] = li.querySelectorAll('.mv button');
        up.onclick = e => { e.stopPropagation(); if (k > 0) { [arr[k - 1], arr[k]] = [arr[k], arr[k - 1]]; sel = -1; draw(); } };
        dn.onclick = e => { e.stopPropagation(); if (k < arr.length - 1) { [arr[k + 1], arr[k]] = [arr[k], arr[k + 1]]; sel = -1; draw(); } };
        li.onclick = () => { if (sel < 0) sel = k; else { [arr[sel], arr[k]] = [arr[k], arr[sel]]; sel = -1; } draw(); };
        ul.appendChild(li); }); };
      draw();
      const b = el('button', 'btn primary', t.check || 'تحقّق من الترتيب'); box.appendChild(el('div', 'row')).appendChild(b);
      b.onclick = () => { if (arr.join('|') === t.items.join('|')) { msg(box, t.okMsg || 'ترتيب صحيح تمامًا!', 'good'); sfx.ok(); b.disabled = true; done(); } else { const ok = arr.filter((x, k) => x === t.items[k]).length; msg(box, `${ok} من ${arr.length} في مكانها الصحيح. حاول مجددًا.`, 'bad'); fail(); } };
      if (already) { b.disabled = true; done(); }
    },
    /* بطاقات تنقلب */
    flip(box, t, done, fail, already) {
      head(box, t); const g = el('div', 'flip-grid'); box.appendChild(g); let n = 0;
      t.cards.forEach(c => { const b = el('button', 'fcard', `<div class="fi"><div class="ff">${c.front}</div><div class="fb">${c.back}</div></div>`); g.appendChild(b);
        const on = () => { b.classList.toggle('on'); if (!b.dataset.seen) { b.dataset.seen = 1; n++; sfx.flip(); if (n === t.cards.length) { msg(box, t.okMsg || 'قرأت كل البطاقات.', 'good'); sfx.ok(); done(); } } };
        b.onclick = on; if (already) { b.dataset.seen = 1; n++; } });
      if (already) done();
    },
    /* اختيار من متعدد قصير */
    choice(box, t, done, fail, already) {
      head(box, t); const o = el('div', 'opts'); box.appendChild(o);
      shuffle(t.options.map((x, k) => [x, k])).forEach(([x, k]) => { const b = el('button', 'opt', x); o.appendChild(b);
        const ok = () => { [...o.children].forEach(c => c.disabled = true); b.classList.add('right'); msg(box, t.explain || 'إجابة صحيحة!', 'good'); done(t.keep ? x : null); };
        b.onclick = () => { if (k === t.answer) { sfx.ok(); ok(); } else { b.classList.add('bad', 'wrong'); setTimeout(() => b.classList.remove('bad'), 400); msg(box, t.hint || 'ليست هذه… فكّر مجددًا.', 'bad'); fail(); } };
        if (already && k === t.answer) ok(); });
    },
    /* كتابة قصيرة */
    text(box, t, done, fail, already, ctx) {
      head(box, t); const ta = el('textarea', 'tin'); ta.placeholder = t.placeholder || 'اكتب هنا…'; ta.setAttribute('aria-label', t.q || 'إجابتك'); box.appendChild(ta);
      const key = ctx.p.id + ':' + (t.key || 'text'); ta.value = (ctx.S.texts || {})[key] || '';
      ta.addEventListener('input', () => { ctx.S.texts = ctx.S.texts || {}; ctx.S.texts[key] = ta.value; ctx.save(); });
      const b = el('button', 'btn primary', t.btn || 'احفظ إجابتي'); box.appendChild(el('div', 'row')).appendChild(b);
      b.onclick = () => { const v = ta.value.trim(); if (v.length < (t.min || 10)) { msg(box, `اكتب ${t.min || 10} أحرف على الأقل.`, 'bad'); return; }
        ctx.S.texts = ctx.S.texts || {}; ctx.S.texts[key] = v; ctx.save(); msg(box, t.okMsg || 'حُفظت إجابتك ✓', 'good'); sfx.ok(); done(v); };
      if (already && ta.value) done();
    },
    /* اضغط مطوّلًا */
    hold(box, t, done, fail, already) {
      head(box, t); const b = el('button', 'hold', `<svg class="ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46" stroke-dasharray="289" stroke-dashoffset="289"/></svg>${t.icon || ''}<span class="hl">${t.label || 'اضغط مطوّلًا'}</span>`);
      box.appendChild(b); const fg = b.querySelector('.fg'); let st = 0, raf = 0, ok = false;
      const tick = () => { const p = Math.min(1, (performance.now() - st) / (t.ms || 1600)); fg.style.strokeDashoffset = 289 * (1 - p); if (p >= 1) { ok = true; b.classList.add('ok'); b.querySelector('.hl').textContent = t.okLabel || 'تم التحقق ✓'; msg(box, t.okMsg || 'تم التحقق من الهوية.', 'good'); sfx.ok(); done(); return; } raf = requestAnimationFrame(tick); };
      const down = e => { if (ok) return; e.preventDefault(); st = performance.now(); b.classList.add('pressing'); raf = requestAnimationFrame(tick); };
      const up = () => { if (ok) return; cancelAnimationFrame(raf); b.classList.remove('pressing'); fg.style.strokeDashoffset = 289; };
      b.addEventListener('pointerdown', down); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, up));
      b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !st) down(e); }); b.addEventListener('keyup', up);
      if (already) { ok = true; b.classList.add('ok'); fg.style.strokeDashoffset = 0; b.querySelector('.hl').textContent = t.okLabel || 'تم التحقق ✓'; done(); }
    }
  };

  B.__W = W;

  /* سحب بالمؤشر (لمس + فأرة) */
  function dragify(c, over, drop) {
    let sx, sy, moving = false, ghost = null, target = null;
    c.addEventListener('pointerdown', e => { if (c.classList.contains('ok')) return; sx = e.clientX; sy = e.clientY; moving = false; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (sx == null) return; if (!moving && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) { moving = true; ghost = c.cloneNode(true); ghost.classList.add('dragging'); ghost.style.width = c.offsetWidth + 'px'; ghost.style.height = c.offsetHeight + 'px'; ghost.style.margin = '0'; document.body.classList.add('dragging-active'); document.body.appendChild(ghost); c.classList.add('drag-source'); }
      if (moving) { ghost.style.left = (e.clientX - ghost.offsetWidth / 2) + 'px'; ghost.style.top = (e.clientY - ghost.offsetHeight / 2) + 'px'; target = over(e.clientX, e.clientY); } });
    const end = () => { if (sx == null) return; sx = null; document.body.classList.remove('dragging-active'); if (moving) { c.dataset.dragged = 1; const g = ghost, tg = target; target = null;
      if (tg) { g.remove(); c.classList.remove('drag-source'); drop(tg); }
      else { const r = c.getBoundingClientRect(); g.style.transition = 'left .25s ease, top .25s ease'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; setTimeout(() => { g.remove(); c.classList.remove('drag-source'); }, 260); drop(null); } } moving = false; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  }

  /* ---------- بناء الصفحات ---------- */
  let bookBuilt = false; // مهام منجزة سلفًا تُستدعى أثناء البناء؛ لا نلمس الصفحات قبل اكتماله
  const pageEls = pages.map((p, i) => {
    const pg = el('section', 'pg ' + (p.cls || '') + (p.cover ? ' cover' : '') + (p.end ? ' endpaper' : ''));
    pg.dataset.i = i; pg.setAttribute('aria-label', p.title || ('صفحة ' + i));
    if (p.cover || p.end) { pg.innerHTML = (p.end ? (B.endHtml || '') + '<div class="end-guide" id="endGuide" aria-live="polite"></div>' : p.html.replace(/\{name\}/g, esc(name || 'المتعلّم'))); return pg; }
    const inner = el('div', 'pg-in split-in');
    const split = el('div', 'pg-split');
    const contentPane = el('div', 'pane pane-content');
    contentPane.innerHTML = `<div class="pane-head"><span class="pane-tag">الشرح</span><span class="pane-summary"><span class="kicker">${p.kicker || ''}<span class="focus-tag">${B.focusLabel || 'ركّز هنا'}</span><span class="done-mark">${B.doneLabel || '✓ أُنجزت'}</span></span><strong>${p.title}</strong></span><button type="button" class="explain-toggle" aria-expanded="false">عرض الشرح</button></div>
      <div class="pane-body"><h2>${p.title}</h2>${p.html || '<p>اقرأ النشاط في الجهة المقابلة ونفّذه خطوة خطوة.</p>'}</div>`;
    const explainBtn = contentPane.querySelector('.explain-toggle');
    explainBtn.onclick = () => {
      const open = pg.classList.toggle('explain-open');
      explainBtn.setAttribute('aria-expanded', String(open));
      explainBtn.textContent = open ? 'إغلاق الشرح' : 'عرض الشرح';
    };
    split.appendChild(contentPane);
    if (focus.includes(p.concept)) pg.classList.add('is-focus');
    if (p.task) {
      const taskPane = el('div', 'pane pane-task');
      taskPane.innerHTML = '<div class="task-pane-head"><div class="pane-tag task-tag">مهمة واحدة</div><span class="q-listen-slot"></span></div>';
      const tk = el('div', 'task'); taskPane.appendChild(tk); split.appendChild(taskPane); buildTask(tk, p, i);
      /* زر «استمع للسؤال» بجانب تعليمات كل مهمة، يضغطه الطالب */
      const listenSlot = taskPane.querySelector('.q-listen-slot');
      if (listenSlot && window.QuestionVoice) {
        listenSlot.appendChild(window.QuestionVoice.createButton(() => taskSpeechText(p, tk)));
      }
    }
    inner.appendChild(split);
    pg.appendChild(inner);
    if (S.done[p.id]) pg.classList.add('is-done');
    return pg;
  });

  bookBuilt = true;

  /* ---------- الإنجاز والوقت ---------- */
  function markDone(p, i) {
    if (!bookBuilt) return; // استئناف مهمة منجزة أثناء البناء: حالتها محفوظة أصلًا
    if (S.done[p.id]) { pageEls[i].classList.add('is-done'); return; }
    S.done[p.id] = Date.now(); pageEls[i].classList.add('is-done'); save(); paintProgress();
    const detail = { pageId: p.id, concept: p.concept, seconds: Math.round(S.time[p.id] || 0), wrong: S.wrong[p.id] || 0, response: S.resp[p.id] || null };
    window.dispatchEvent(new CustomEvent('book:page-done', { detail })); post('page-done', detail);
    if (B.onPageDone) B.onPageDone(p, ctxObj);
    if (allDone()) { toast(B.allDoneMsg || 'أنجزت الكتاب كاملًا!'); sfx.done(); }
  }
  const allDone = () => taskPages.every(p => S.done[p.id]);
  function paintProgress() {
    if (!bookBuilt) return;
    const n = taskPages.filter(p => S.done[p.id]).length; $('#pc').textContent = 'أنجزت ' + n + ' من ' + taskPages.length + ' مهمة'; $('#pbar').style.width = (n / taskPages.length * 100) + '%';
    $('#finBtn').classList.toggle('show', allDone());
    const guide = pageEls[pageEls.length-1].querySelector('#endGuide') || document.getElementById('endGuide');
    if (guide) {
      const remaining = taskPages.map((p,k)=>({p,idx:pages.indexOf(p)})).filter(x=>!S.done[x.p.id]);
      if (remaining.length) {
        guide.innerHTML = '<p><strong>لم تكتمل مهام الكتاب بعد.</strong><br>بقيت <bdi class="num">' + remaining.length + '</bdi> من <bdi class="num">' + taskPages.length + '</bdi> مهمة. اختر صفحة متبقية لإكمالها، وبعدها ستُفتح المهمات التكيفية.</p><div class="remaining-list">' + remaining.map(x=>'<button type="button" data-go="' + x.idx + '">صفحة <bdi class="num">' + x.idx + '</bdi>: ' + esc(x.p.title || '') + '</button>').join('') + '</div>';
        guide.querySelectorAll('[data-go]').forEach(btn=>btn.onclick=()=>goPage(+btn.dataset.go));
      } else {
        guide.innerHTML = '<p><strong>أكملت مهام الكتاب كلها ✓</strong><br>اضغط زر الإنهاء أسفل الكتاب للانتقال إلى المهمات التكيفية.</p><div class="remaining-list"><button type="button" id="endFinishBtn">انطلق إلى المهمات التكيفية ←</button></div>';
        const fb=guide.querySelector('#endFinishBtn'); if(fb) fb.onclick=()=>document.getElementById('finBtn').click();
      }
    }
    if (B.onProgress) B.onProgress(n, taskPages.length, ctxObj);
  }
  const post = (type, data) => { try { if (parent !== window) parent.postMessage(Object.assign({ source: 'book', book: B.id, type }, data || {}), '*'); } catch (e) {} };
  const ctxObj = { S, save, toast, sfx, pages, el };
  let lastTick = performance.now();
  setInterval(() => { const now = performance.now(), dt = (now - lastTick) / 1000; lastTick = now; if (document.hidden || dt > 5) return; visible().forEach(k => { const p = pages[k]; if (p.task && !S.done[p.id]) S.time[p.id] = (S.time[p.id] || 0) + dt; }); }, 1000);
  setInterval(save, 5000);

  /* ---------- التخطيط والتقليب: كل عرض مهمة واحدة ---------- */
  const book = $('#book'), spread = $('#spread'), stage = $('#stage');
  let mode = 'single', cur = 0; // cur = رقم الصفحة الحالية (نفس ترقيم الحفظ القديم)
  function visible() { return [cur]; }

  function size() {
    const vw = stage.clientWidth - 12, vh = Math.max(340, stage.clientHeight - 10);
    const w = innerWidth >= 900 ? Math.min(vw, 1240) : Math.min(vw, 680);
    book.style.width = w + 'px'; book.style.height = vh + 'px';
    document.body.classList.toggle('single', innerWidth < 900);
    document.body.classList.toggle('spread-mode', innerWidth >= 900);
    if (!spread.querySelector('.sp')) render(true);
  }

  function render(instant) {
    book.style.transform = '';
    if (instant || !spread.querySelector('.sp')) { spread.innerHTML = ''; const sp = el('div', 'sp'); sp.appendChild(pageEls[cur]); spread.appendChild(sp); }
    pageEls.forEach((e, k) => { if (k !== cur) e.setAttribute('aria-hidden', 'true'); else e.removeAttribute('aria-hidden'); e.inert = k !== cur; });
    dotsPaint(); $('#prevBtn').disabled = cur === 0; $('#nextBtn').disabled = cur === N - 1;
    S.at = cur; save();
    if (B.onView) B.onView(visible(), ctxObj);
  }
  function next() { turnSingle(cur + 1, 'next'); }
  function prev() { turnSingle(cur - 1, 'prev'); }
  function turnSingle(to, dir) {
    if (to < 0 || to >= N || to === cur) return;
    /* قلب الصفحة يوقف قراءة السؤال السابقة */
    if (window.QuestionVoice) window.QuestionVoice.stop();
    const old = spread.querySelector('.sp'); const sp = el('div', 'sp in-start'); sp.appendChild(pageEls[to]);
    spread.insertBefore(sp, spread.firstChild); cur = to; sfx.flip();
    requestAnimationFrame(() => { sp.classList.remove('in-start'); if (old) { old.classList.add(dir === 'next' ? 'out-next' : 'out-prev'); setTimeout(() => old.remove(), RM ? 0 : 450); } });
    render();
    pageEls.forEach(e => { e.classList.remove('explain-open'); const b = e.querySelector('.explain-toggle'); if (b) { b.setAttribute('aria-expanded', 'false'); b.textContent = 'عرض الشرح'; } });
    const sc = pageEls[cur].querySelector('.pane-task'); if (sc) sc.scrollTop = 0;
    const cc = pageEls[cur].querySelector('.pane-content'); if (cc) cc.scrollTop = 0;
    const pin = pageEls[cur].querySelector('.pg-in'); if (pin) pin.scrollTop = 0;
  }
  function goPage(k) { turnSingle(Math.max(0, Math.min(N - 1, k)), k > cur ? 'next' : 'prev'); }

  function dotsPaint() {
    const total = taskPages.length;
    const pc = $('#pcount'), nl = $('#nextLabel');
    if (cur === 0) pc.textContent = 'الغلاف · بعده ' + total + ' مهمة';
    else if (cur <= total) pc.textContent = 'أنت في صفحة ' + cur + ' من ' + total;
    else pc.textContent = 'نهاية الملف';
    const nxt = pages[cur + 1];
    nl.textContent = nxt && nxt.title ? 'المهمة التالية: ' + nxt.title : (nxt && nxt.end ? 'بعدها: نهاية الملف' : '');
  }

  $('#nextBtn').onclick = next; $('#prevBtn').onclick = prev;
  $('#finBtn').onclick = () => { const detail = { pages: S.done, time: S.time, wrong: S.wrong, responses: S.resp, texts: S.texts || {}, totalSeconds: Math.round(Object.values(S.time).reduce((a, b) => a + b, 0)) };
    window.dispatchEvent(new CustomEvent('book:complete', { detail })); post('complete', detail); if (B.onFinish) B.onFinish(detail, ctxObj); else toast('أحسنت! الكتاب مكتمل.'); };
  addEventListener('keydown', e => { if (e.target.closest('textarea,input')) return; if (e.key === 'ArrowLeft') next(); if (e.key === 'ArrowRight') prev(); });
  /* سحب أفقي على مساحة غير تفاعلية: لليمين = التالي */
  let px = null, py = 0;
  stage.addEventListener('pointerdown', e => { if (e.target.closest('button,textarea,input,.chip,.task,a')) { px = null; return; } px = e.clientX; py = e.clientY; });
  stage.addEventListener('pointerup', e => { if (px == null) return; const dx = e.clientX - px, dy = Math.abs(e.clientY - py); px = null; if (Math.abs(dx) > 60 && dy < 60) dx > 0 ? next() : prev(); });

  addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(size, 120); });
  if (B.onInit) B.onInit(ctxObj);
  const start = Q.has('reset') ? 0 : (S.at || 0); // تُقرأ قبل size() لأن التخطيط يعيد كتابة S.at
  cur = 0; size();
  if (start) goPage(start);
  paintProgress();
  window.BookAPI = { next, prev, goPage, state: S, reset() { localStorage.removeItem(KEY); location.reload(); }, setFocus(arr) { S.focus = arr; save(); location.reload(); } };
  post('ready', { pages: pages.length, donePages: Object.keys(S.done) });
})();
