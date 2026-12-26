/* الدرع الرقمي — قراءة الأسئلة بصوت عربي من جهاز الطالب.
   زر «استمع للسؤال» بجانب كل سؤال يضغطه الطالب، بلا قراءة تلقائية.
   الزر نفسه إيماءة صريحة: تعمل القراءة حتى لو موسيقى/مؤثرات الموقع
   مطفأة، والموسيقى الخلفية تخفت مؤقتًا أثناء القراءة ثم تعود إن كانت
   شغالة. لا ملفات صوت خارجية؛ الصوت من SpeechSynthesis على الجهاز،
   ودون نت تعتمد القراءة على الأصوات العربية المنزّلة على الجهاز. */
(function () {
  'use strict';

  var generation = 0;      /* يبطل أي قراءة سابقة عند الإيقاف/الانتقال */
  var activeBtn = null;    /* زر القراءة الجارية حاليًا */
  var speaking = false;
  var log = [];

  function synth() {
    return (typeof window !== 'undefined' && 'speechSynthesis' in window) ? window.speechSynthesis : null;
  }

  function cleanText(text) {
    return String(text || '')
      .replace(/C[1-6]\s*[·:.-]?\s*/g, '')           /* رموز المفاهيم لا تُقرأ */
      .replace(/[✓✕✔✖🔒🔓👁✎🗑🧠💳🧬◆◈🏅⏰⭐🛡]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* تقسيم النص الطويل إلى مقاطع قصيرة حتى لا تتوقف القراءة في منتصفها */
  function chunks(text) {
    var parts = cleanText(text).split(/(?<=[.؟!])\s+/).filter(Boolean);
    var out = [];
    parts.forEach(function (p) {
      while (p.length > 160) {
        var cut = p.lastIndexOf('،', 160);
        if (cut < 60) cut = p.lastIndexOf(' ', 160);
        if (cut < 60) cut = 160;
        out.push(p.slice(0, cut + 1).trim());
        p = p.slice(cut + 1).trim();
      }
      if (p) out.push(p);
    });
    return out.length ? out : [cleanText(text)];
  }

  function arabicVoice(voices) {
    var ar = (voices || []).filter(function (v) {
      return /^ar([-_]|$)/i.test(String(v.lang || ''));
    });
    if (!ar.length) return null;
    /* الأقرب للفصحى المفهومة لصف سادس، والمحلي يفضَّل ليعمل دون نت */
    var score = function (v) {
      var s = 0;
      if (/^ar-SA/i.test(v.lang)) s += 4;
      else if (/^ar-(EG|PS|JO|LB|SY)/i.test(v.lang)) s += 3;
      else if (/^ar/i.test(v.lang)) s += 2;
      if (v.localService) s += 2;
      if (v.default) s += 1;
      return s;
    };
    return ar.slice().sort(function (a, b) { return score(b) - score(a); })[0];
  }

  /* الأصوات قد تصل متأخرة بعد فتح الصفحة؛ ننتظر قليلًا قبل الحكم بغيابها */
  function voicesReady() {
    return new Promise(function (resolve) {
      var s = synth();
      if (!s) return resolve([]);
      var v = s.getVoices() || [];
      if (v.length) return resolve(v);
      var done = false;
      var finish = function () {
        if (done) return; done = true;
        try { s.removeEventListener('voiceschanged', onChange); } catch (e) {}
        resolve(s.getVoices() || []);
      };
      var onChange = function () { if ((s.getVoices() || []).length) finish(); };
      try { s.addEventListener('voiceschanged', onChange); } catch (e) {}
      setTimeout(finish, 700);
    });
  }

  function duck(on) {
    if (window.SoftSfx && window.SoftSfx.duckMusic) window.SoftSfx.duckMusic(on);
  }

  function paintBtn(btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-speaking', !!on);
    btn.setAttribute('aria-pressed', String(!!on));
    btn.setAttribute('aria-label', on ? 'إيقاف قراءة السؤال' : 'استمع للسؤال');
    var label = btn.querySelector('.listen-label');
    if (label) label.textContent = on ? 'إيقاف القراءة' : 'استمع للسؤال';
  }

  function showMsg(btn, text) {
    var wrap = btn && btn.parentNode;
    if (!wrap) return;
    var msg = wrap.querySelector('.listen-msg');
    if (!msg) return;
    msg.textContent = text || '';
    msg.classList.toggle('show', !!text);
    if (text) {
      clearTimeout(msg._t);
      msg._t = setTimeout(function () { msg.textContent = ''; msg.classList.remove('show'); }, 5000);
    }
  }

  function finish(gen) {
    if (gen !== generation) return;
    speaking = false;
    paintBtn(activeBtn, false);
    activeBtn = null;
    duck(false);
  }

  function stop() {
    generation += 1;
    var s = synth();
    if (s) { try { s.cancel(); } catch (e) {} }
    if (speaking || activeBtn) log.push({ kind: 'stop', at: Date.now() });
    speaking = false;
    paintBtn(activeBtn, false);
    activeBtn = null;
    duck(false);
  }

  function speak(text, btn) {
    var s = synth();
    if (!s || typeof SpeechSynthesisUtterance === 'undefined') {
      showMsg(btn, 'القراءة الصوتية غير مدعومة في هذا المتصفح.');
      log.push({ kind: 'unsupported', at: Date.now() });
      return Promise.resolve(false);
    }
    /* ضغطة ثانية على الزر نفسه توقف القراءة */
    if (speaking && activeBtn === btn) { stop(); return Promise.resolve(false); }
    stop();
    var gen = ++generation;
    activeBtn = btn;
    showMsg(btn, '');
    return voicesReady().then(function (voices) {
      if (gen !== generation) return false;
      var voice = arabicVoice(voices);
      if (!voice) {
        showMsg(btn, 'لا يوجد صوت عربي على هذا الجهاز؛ جرّب جهازًا أو متصفحًا آخر.');
        log.push({ kind: 'no-arabic-voice', at: Date.now(), voices: voices.length });
        finish(gen);
        return false;
      }
      var parts = chunks(text);
      speaking = true;
      paintBtn(btn, true);
      duck(true);
      log.push({ kind: 'speak', at: Date.now(), text: parts.join(' '), voice: voice.name, lang: voice.lang });
      parts.forEach(function (part, i) {
        var u = new SpeechSynthesisUtterance(part);
        u.voice = voice;
        u.lang = voice.lang || 'ar-SA';
        u.rate = 0.92;   /* سرعة هادئة مناسبة لصف سادس */
        u.pitch = 1;
        if (i === parts.length - 1) {
          u.onend = function () { finish(gen); };
          u.onerror = function (e) {
            if (gen !== generation) return;
            var err = e && e.error;
            if (err && err !== 'interrupted' && err !== 'canceled') {
              showMsg(btn, 'تعذّرت القراءة الآن؛ تأكد من صوت الجهاز وحاول مجددًا.');
              log.push({ kind: 'error', at: Date.now(), error: String(err) });
            }
            finish(gen);
          };
        }
        s.speak(u);
      });
      return true;
    });
  }

  /* زر جاهز بجانب السؤال؛ getText تُستدعى عند الضغط حتى تقرأ المعروض فعلًا */
  function createButton(getText) {
    var wrap = document.createElement('span');
    wrap.className = 'listen-wrap';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'listen-btn';
    btn.setAttribute('aria-label', 'استمع للسؤال');
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<span class="listen-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg></span><span class="listen-label">استمع للسؤال</span>';
    var msg = document.createElement('span');
    msg.className = 'listen-msg';
    msg.setAttribute('role', 'status');
    msg.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', function () {
      var text = '';
      try { text = typeof getText === 'function' ? getText() : getText; } catch (e) {}
      if (text) speak(text, btn);
    });
    wrap.appendChild(btn);
    wrap.appendChild(msg);
    return wrap;
  }

  /* إخفاء الصفحة يوقف القراءة حتى لا تستمر بالخلفية */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && speaking) stop();
    });
  }

  window.QuestionVoice = {
    speak: speak,
    stop: stop,
    createButton: createButton,
    cleanText: cleanText,
    log: log,
    state: function () { return { speaking: speaking, generation: generation }; }
  };
})();
