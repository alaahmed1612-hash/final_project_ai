/* روبوت «حارس» — دردشة داخل الموقع فقط:
   يجاوب عن الدرس من محتواه المكتوب مسبقًا، ويرشد الطالب حسب محطته
   الحقيقية وتقدمه. لا خدمة خارجية، لا مفاتيح، يعمل دون نت،
   والمحادثة لا تُحفظ ولا تُرسل لأي مكان. */
(function () {
  'use strict';
  if (window.GuardChat) return;

  var KB = [
    { keys: ['خصوصي', 'معلومات خاص', 'معلوماتي', 'انشر', 'صوره', 'صورة', 'عنواني', 'رقم هاتف', 'بياناتي الشخصي'],
      title: 'الخصوصية والمعلومات الخاصة',
      text: 'معلوماتك الخاصة مثل عنوان بيتك ورقم هاتف أهلك وكلمات مرورك وصور عائلتك ما بنشاركها مع الغرباء، وبنستشير ولي الأمر قبل نشر أي معلومة. أما اسم لعبتك المفضلة فممكن مشاركته.',
      page: 3 },
    { keys: ['خطوات الامن', 'خطوات الأمن', 'دخول للانظمه', 'دخول للأنظمة', 'صلاحيات', 'اسم المستخدم', 'المصادقه', 'المصادقة', 'تحديد الهويه', 'تحديد الهوية'],
      title: 'خطوات الأمن الثلاث عند الدخول للأنظمة',
      text: 'عند الدخول لأي نظام بنمر بثلاث خطوات بالترتيب: أولًا تحديد الهوية بكتابة اسم المستخدم، ثانيًا المصادقة بكلمة المرور، ثالثًا تحديد الصلاحيات (شو بتقدر تقرأ أو تعدّل أو تحذف).',
      page: 4 },
    { keys: ['تحقق من الهويه', 'تحقق من الهوية', 'بصمه', 'بصمة', 'وجه', 'صوت', 'بطاقه دخول', 'بطاقة', 'شيء يملكه', 'شيء يعرفه', 'يتصف'],
      title: 'وسائل التحقق من الهوية الثلاث',
      text: 'وسائل التحقق ثلاثة أنواع: شيء بتعرفه (كلمة المرور أو الرقم السري)، وشيء بتملكه (بطاقة الدخول)، وشيء بتتصف فيه (بصمتك أو وجهك أو صوتك).',
      page: 8 },
    { keys: ['كلمه سر قويه', 'كلمة سر قوية', 'كلمه مرور قويه', 'كلمة مرور', 'كلمات المرور', 'كلمه السر', 'كلمة السر', 'احمي حسابي', 'أحمي حسابي', 'حسابي', '123456', 'password'],
      title: 'كلمات المرور ونصائح إدارتها',
      text: 'كلمة المرور القوية طويلة ومعقدة وفيها أحرف وأرقام ورموز، ومش كلمة شائعة مثل 123456. ما تكررها بأكثر من موقع، وما تكتبها بمكان ظاهر، وما تشاركها مع حدا، وغيّرها كل فترة.',
      page: 12 },
    { keys: ['طريقه الجمله', 'طريقة الجملة', 'جمله ذكيه', 'جملة', 'اصنع كلمه', 'أنشئ كلمة', 'انشئ كلمه'],
      title: 'إنشاء كلمة مرور بطريقة الجملة',
      text: 'اختر جملة بتحبها وسهل تتذكرها، وخد أول حرف من كل كلمة فيها، وزيد عليها أرقام ورموز. هيك بتصير كلمة مرور طويلة وقوية وسهل عليك تتذكرها وصعب على غيرك يخمّنها.',
      page: 13 },
    { keys: ['رابط غريب', 'رساله غريبه', 'رسالة', 'مشبوه', 'احتيال', 'انترنت امن', 'إنترنت آمن', 'موقع غريب', 'مزعجه', 'مزعجة', 'غريب طلب'],
      title: 'الاستخدام الآمن للإنترنت',
      text: 'إذا وصلك رابط أو رسالة غريبة بتطلب كلمة مرورك: ما تضغطها وما ترد عليها، وخبّر معلمتك أو أهلك فورًا. وابعد عن المواقع المشبوهة، وما تنشر معلوماتك الخاصة.',
      page: 15 }
  ];
  var TECH = [
    { keys: ['نسيت الرقم', 'رقمي السري', 'الرقم السري', 'pin'],
      text: 'رقمك السري من 4 أرقام اخترته أنت وقت التسجيل، وبه بترجع لتقدمك حتى لو غيّرت الجهاز. إذا نسيته، خبّر معلمتك وهي بتصفّره من صفحتها، وما تبدأ باسم جديد.' },
    { keys: ['الصوت', 'موسيقى', 'استمع', 'اقرأ السؤال', 'اقرا السؤال'],
      text: 'زر الصوت فوق الشاشة بيشغّل الموسيقى والمؤثرات أو بيطفيها. وجنب كل سؤال في زر «استمع للسؤال» بيقرألك السؤال والخيارات بصوت عربي.' },
    { keys: ['دون نت', 'بدون نت', 'انترنت', 'إنترنت', 'اوفلاين', 'انقطع'],
      text: 'بعد أول فتح كامل بالإنترنت، الموقع بيشتغل دون نت وتقدمك بينحفظ على جهازك. نتيجتك النهائية بتنتظر وبتنرسل لحالها بس يرجع النت.' },
    { keys: ['تقدمي', 'مكان وصولي', 'رجع', 'استئناف', 'سكرت', 'سكّرت', 'غيرت الجهاز', 'جهاز ثاني'],
      text: 'تقدمك بينحفظ لحاله. ارجع بنفس اسمك الثنائي أو الثلاثي وشعبتك ورقمك السري، وبترجع لمكان وصولك حتى لو غيّرت الجهاز — أول دخول من جهاز جديد بيحتاج إنترنت.' }
  ];
  var QUICK = ['شو يعني كلمة سر قوية؟', 'كيف أحمي حسابي؟', 'شو أعمل إذا وصلني رابط غريب؟', 'وين أروح هلق؟', 'نسيت رقمي السري'];
  var STATION_LABEL = {
    register: 'التسجيل', diagnostic: 'الاختبار القبلي', book: 'الكتاب التفاعلي',
    levels: 'المهمات التكيفية', mastery: 'اختبار الإتقان',
    certificate: 'الشهادة', code: 'الشهادة'
  };

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ٰٟ]/g, '').replace(/[إأآ]/g, 'ا')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  }
  function app() { return window.SEC6_APP || null; }
  function state() { var a = app(); return a && a.getState ? a.getState() : null; }
  function stationId() { var st = state(); return (st && st.station) || 'register'; }
  function stationLabel() { return STATION_LABEL[stationId()] || 'الموقع'; }

  /* ===== إرشاد حسب المحطة الحقيقية والتقدم ===== */
  function guidance() {
    var st = state() || {};
    var id = stationId();
    var done = st.completedStations || [];
    if (id === 'register') {
      return { text: 'أنت هلق بـ«التسجيل». اكتب اسمك الثنائي أو الثلاثي والشعبة، واختر رقمًا سريًا من 4 أرقام واحفظه، وبعدها بيفتح الاختبار القبلي.',
               action: null };
    }
    if (id === 'diagnostic') {
      if (st.diagnostic && st.diagnostic.done) {
        return { text: 'أنت خلّصت الاختبار القبلي. الخطوة التالية هي الكتاب التفاعلي (16 مهمة، مهمة واحدة بكل صفحة).',
                 action: { label: 'افتح الكتاب', run: function () { app().goStation('book'); } } };
      }
      var n = (st.diagnostic && st.diagnostic.answers || []).length;
      return { text: 'أنت هلق بـ«الاختبار القبلي»، جاوبت ' + n + ' من 8 أسئلة. كمّل لحالك دون مساعدة، وبعدها بيفتح الكتاب التفاعلي.',
               action: null };
    }
    if (id === 'book') {
      var pages = Object.keys((st.book && st.book.pages) || {}).length;
      if (st.book && st.book.done) {
        return { text: 'أنت أكملت مهام الكتاب الـ16. الخطوة التالية هي المهمات التكيفية.',
                 action: { label: 'روح للمهمات التكيفية', run: function () { app().goStation('levels'); } } };
      }
      return { text: 'أنت هلق بـ«الكتاب التفاعلي»، أنجزت ' + pages + ' من 16 مهمة. كمّل المهمة الحالية صفحة صفحة، وبعد إكمال الكتاب بتفتح المهمات التكيفية.',
               action: null };
    }
    if (id === 'levels') {
      var lvl = (st.levels && st.levels.currentLevel) || 1;
      var sess = st.levels && st.levels.session;
      var q = sess && sess.level === lvl ? (sess.qIdx || 0) + 1 : 1;
      if (done.indexOf('levels') !== -1) {
        return { text: 'أنت أنجزت المهمات التكيفية. الخطوة التالية هي اختبار الإتقان.',
                 action: { label: 'روح لاختبار الإتقان', run: function () { app().goStation('mastery'); } } };
      }
      return { text: 'أنت هلق بـ«المهمات التكيفية»، المستوى ' + lvl + '، حوالي السؤال ' + Math.min(q, 6) + ' من 6. جاوب أسئلة مستواك، وإذا أتقنته بتنتقل لمستوى أعلى، وبعدها اختبار الإتقان.',
               action: null };
    }
    if (id === 'mastery') {
      var best = (st.mastery && st.mastery.bestScore) || 0;
      if (st.mastery && st.mastery.done && best >= 80) {
        return { text: 'أنت اجتزت اختبار الإتقان. شهادتك جاهزة بالمحطة التالية.',
                 action: { label: 'شوف الشهادة', run: function () { app().goStation('certificate'); } } };
      }
      return { text: 'أنت هلق بـ«اختبار الإتقان» (10 أسئلة، النجاح من 80%). ركّز وجاوب لحالك، وإذا نجحت بتظهر شهادتك ونتيجتك بتوصل لمعلمتك.',
               action: null };
    }
    return { text: 'أنت خلّصت الرحلة ووصلت للشهادة. حمّل شهادتك أو اطبعها من الأزرار الظاهرة، ونتيجتك وصلت لمعلمتك.',
             action: null };
  }

  /* ===== انتقال لصفحة كتاب من رد، دون فقدان تقدم ===== */
  function bookPageAction(page) {
    var st = state() || {};
    var id = stationId();
    if (id === 'book') {
      return { label: 'افتح صفحة ' + page + ' بالكتاب', run: function () {
        var f = document.getElementById('bookIframe');
        try {
          if (f && f.contentWindow && f.contentWindow.BookAPI) f.contentWindow.BookAPI.goPage(page);
        } catch (_) {}
      } };
    }
    var bookUnlocked = (st.diagnostic && st.diagnostic.done) ||
      (st.completedStations || []).indexOf('book') !== -1 ||
      ['levels', 'mastery', 'certificate', 'code'].indexOf(id) !== -1;
    if (bookUnlocked && app() && app().openBookPageModal) {
      return { label: 'راجع صفحة ' + page + ' بالكتاب', run: function () { app().openBookPageModal(page); } };
    }
    return null;
  }

  /* ===== بناء الواجهة ===== */
  var btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'guardChatBtn';
  btn.setAttribute('aria-label', 'افتح دردشة حارس');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span class="guard-dot" aria-hidden="true"></span>🛡️ حارس — اسألني';

  var chat = document.createElement('section');
  chat.id = 'guardChat'; chat.setAttribute('aria-label', 'دردشة حارس');
  chat.innerHTML =
    '<div class="guard-head">' +
      '<div class="guard-avatar" aria-hidden="true">🛡️</div>' +
      '<div><b>حارس الدرع</b><small>بيجاوب عن الدرس وبيرشدك بالموقع · دون إنترنت</small></div>' +
      '<button type="button" id="guardClose" aria-label="إغلاق الدردشة">✕</button>' +
    '</div>' +
    '<div id="guardMsgs" aria-live="polite"></div>' +
    '<div class="guard-quick" id="guardQuick"></div>' +
    '<form class="guard-composer" id="guardComposer">' +
      '<input id="guardInput" type="text" placeholder="اكتب سؤالك عن الدرس…" autocomplete="off" aria-label="اكتب سؤالك عن الدرس">' +
      '<button type="submit">إرسال</button>' +
    '</form>' +
    '<div class="guard-safety">حارس ما بيحل أسئلة الاختبار، وما بيطلب بياناتك الشخصية أبدًا.</div>';

  document.body.appendChild(btn);
  document.body.appendChild(chat);

  var msgs = chat.querySelector('#guardMsgs');
  var input = chat.querySelector('#guardInput');
  var greeted = false;

  function add(text, who, ref, action) {
    var d = document.createElement('div');
    d.className = 'guard-msg ' + who;
    d.textContent = text;
    if (ref) {
      var r = document.createElement('span');
      r.className = 'guard-ref'; r.textContent = ref; d.appendChild(r);
    }
    if (action) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'guard-act'; b.textContent = action.label;
      b.addEventListener('click', function () {
        closeChat();
        action.run();
      });
      d.appendChild(b);
    }
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  function answer(raw) {
    var q = norm(raw);
    /* حماية: الطالب يشارك سرًّا فعليًا — ننبّه ولا نحفظ شيئًا */
    if (/(كلمه مروري|كلمه سري|رقمي السري|كلمه السر تبعتي|باسووردي)\s*(هو|هي|:|=)/.test(q) || /\d{7,}/.test(q)) {
      add('وقف! ما تشارك كلمة مرورك أو رقمك السري أو أي بيانات شخصية مع حدا، حتى معي. أنا ما بحفظ محادثتنا، بس إذا هاد سر حقيقي غيّره وخبّر معلمتك أو أهلك.', 'bot');
      return;
    }
    if (/(حل|اجابه|جواب|الصح|اختر لي|شو اختار)/.test(q) && /(سؤال|اختبار|قبلي|اتقان|تكيف|هاد|هذا)/.test(q)) {
      add('ما بقدر أحل سؤال الاختبار عنك، لأنه بيقيس مستواك أنت. بس بقدر أشرحلك فكرة الدرس: ركّز على شو بيطلب السؤال، واستبعد الخيارات الضعيفة أولًا. وإذا بدك شرح المفهوم، اسألني عنه بالاسم أو ارجع لصفحة شرحه بالكتاب.', 'bot');
      return;
    }
    if (/(وين اروح|شو الخطوه|التالي|اكمل|ضايع|مش عارف وين)/.test(q)) {
      var g = guidance();
      add(g.text, 'bot', null, g.action);
      return;
    }
    for (var i = 0; i < TECH.length; i++) {
      if (TECH[i].keys.some(function (k) { return q.indexOf(norm(k)) !== -1; })) {
        add(TECH[i].text, 'bot'); return;
      }
    }
    var best = null, bestScore = 0;
    KB.forEach(function (e) {
      var s = 0;
      e.keys.forEach(function (k) { if (q.indexOf(norm(k)) !== -1) s += norm(k).length; });
      if (s > bestScore) { bestScore = s; best = e; }
    });
    if (best) {
      add(best.text, 'bot',
        '📖 راجعها بالكتاب: صفحة ' + best.page + ' من 16 — ' + best.title,
        bookPageAction(best.page));
      return;
    }
    add('هاد السؤال برا درسنا «أمن وحماية المعلومات»، فما بقدر أجاوب عنه. جرّب تسألني عن: كلمات المرور، الخصوصية، التحقق من الهوية، أو شو تعمل إذا وصلك رابط غريب. أو اسألني «وين أروح هلق؟» وبيرشدك.', 'bot');
  }

  function ask(text) {
    add(text, 'me');
    setTimeout(function () { answer(text); }, 250);
  }

  function openChat() {
    chat.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    if (!greeted) {
      greeted = true;
      add('أهلًا! أنا حارس 🛡️ بجاوبك عن درس «أمن وحماية المعلومات» وبيرشدك وين تروح بالموقع. أنت هلق بـ«' + stationLabel() + '». اسألني أو اختر سؤالًا جاهزًا تحت.', 'bot');
    }
    input.focus();
  }
  function closeChat() {
    chat.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  }

  btn.addEventListener('click', function () {
    if (chat.classList.contains('open')) closeChat(); else openChat();
  });
  chat.querySelector('#guardClose').addEventListener('click', closeChat);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && chat.classList.contains('open')) closeChat();
  });

  var qBox = chat.querySelector('#guardQuick');
  QUICK.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = t;
    b.addEventListener('click', function () { ask(t); });
    qBox.appendChild(b);
  });
  chat.querySelector('#guardComposer').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return;
    input.value = '';
    ask(v);
  });

  window.GuardChat = { open: openChat, close: closeChat, ask: ask, answer: answer, guidance: guidance };
})();
