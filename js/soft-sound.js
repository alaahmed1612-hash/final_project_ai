/* الدرع الرقمي — صوت ناعم هادئ: مؤثرات واضحة + موسيقى خلفية مستمرة.
   محرك واحد مشترك بين التطبيق والكتاب حتى يكون الطابع نفسه في كل مكان.
   المؤثرات: نغمات sine دافئة مع لمسة triangle خفيفة، غلاف تدريجي بلا نقرة،
   ومرشح منخفض وضاغط بسيط حتى لا يكون الصوت حادًا ولا مشوّشًا.
   الموسيقى: تُولّد برمجيًا بـWebAudio داخل الموقع (لا ملفات خارجية):
   أربيجو بطيء دافئ فوق وسادة هارمونية خفيفة، تتابع Am–F–C–G،
   حلقة سلسة بمستوى منخفض تحت المؤثرات بوضوح.
   الموسيقى تعمل من الصفحة الأم فقط؛ داخل إطار الكتاب لا تبدأ نسخة ثانية
   حتى لا تتضاعف عند التنقل، والكتاب وحده (دون إطار) يشغّلها بنفسه. */
(function () {
  'use strict';
  var ctx = null, master = null;
  var log = [];
  var embedded = false;
  try { embedded = window.parent && window.parent !== window; } catch (e) { embedded = true; }

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.18;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    lp.Q.value = 0.4;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(lp);
    lp.connect(comp);
    comp.connect(ctx.destination);
    return ctx;
  }

  /* نغمة واحدة ناعمة: هجوم تدريجي وانحسار طويل، مع توافقية خافتة للدفء */
  function tone(freq, startAt, dur, peak, glideTo, dest) {
    var t = ctx.currentTime + startAt;
    var out = dest || master;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    var o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
    var h = ctx.createOscillator();
    var hg = ctx.createGain();
    h.type = 'triangle';
    h.frequency.setValueAtTime(freq * 2, t);
    if (glideTo) h.frequency.exponentialRampToValueAtTime(glideTo * 2, t + dur);
    hg.gain.setValueAtTime(0.0001, t);
    hg.gain.exponentialRampToValueAtTime(peak * 0.12, t + 0.04);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.8);
    h.connect(hg);
    hg.connect(out);
    h.start(t);
    h.stop(t + dur + 0.05);
    return o;
  }

  var PATTERNS = {
    /* صح/نجاح: نغمتان صاعدتان لطيفتان (مي ثم سي) */
    ok: function () { tone(659.25, 0, 0.32, 0.26); tone(987.77, 0.12, 0.42, 0.24); },
    /* خطأ: نغمة منخفضة ناعمة واحدة تنزل بلطف، غير عقابية */
    bad: function () { tone(311.13, 0, 0.42, 0.2, 261.63); },
    /* قلب صفحة/نقر: همسة قصيرة خفيفة */
    flip: function () { tone(523.25, 0, 0.16, 0.11, 440); },
    tap: function () { tone(587.33, 0, 0.15, 0.1); },
    /* إنجاز مهمة/شهادة: لحن قصير هادئ من أربع نغمات صاعدة */
    done: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        tone(f, i * 0.14, 0.46, 0.23);
      });
    }
  };

  function play(kind, enabled) {
    if (!enabled) return false;
    if (!PATTERNS[kind]) kind = 'tap';
    try {
      if (!ensureCtx()) return false;
      if (ctx.state === 'suspended') ctx.resume();
      PATTERNS[kind]();
      log.push({ kind: kind, at: Date.now() });
      if (log.length > 100) log.shift();
      return true;
    } catch (e) { return false; }
  }

  /* ---------- موسيقى خلفية مستمرة هادئة ----------
     تتابع أكوردات Am–F–C–G، كل أكورد 4.8 ثانية:
     وسادة هارمونية خفيفة (جذر وخامسة وثالثة) وأربيجو بطيء كل 0.8 ثانية.
     مستوى الموسيقى منخفض (ذروة تقريبية 0.1) تحت المؤثرات (0.26) بوضوح. */
  var CHORDS = [
    { pad: [110.0, 164.81, 261.63], arp: [440.0, 523.25, 659.25, 523.25, 440.0, 329.63] },   /* Am */
    { pad: [87.31, 130.81, 220.0], arp: [349.23, 440.0, 523.25, 440.0, 349.23, 261.63] },     /* F */
    { pad: [130.81, 196.0, 329.63], arp: [523.25, 659.25, 783.99, 659.25, 523.25, 392.0] },   /* C */
    { pad: [98.0, 146.83, 246.94], arp: [392.0, 493.88, 587.33, 493.88, 392.0, 293.66] }      /* G */
  ];
  var CHORD_DUR = 4.8, ARP_STEP = 0.8;
  var musicWanted = false;      /* حالة زر الصوت */
  var musicTimer = null;        /* مجدول واحد فقط مهما تكرر التشغيل */
  var musicBus = null;          /* قناة الموسيقى للتلاشي عند الإيقاف */
  var nextChordAt = 0;          /* زمن الأكورد التالي على ساعة الصوت */
  var chordIndex = 0;
  var generation = 0;           /* يبطل أي مجدول قديم بعد إيقاف/تشغيل */
  var scheduledChords = 0;
  var gestureArmed = false;
  var hiddenPaused = false;

  function padTone(freq, at, dur, peak) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 1.2);
    g.gain.setValueAtTime(peak, at + dur - 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.4);
    g.connect(musicBus);
    var o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, at);
    o.connect(g);
    o.start(at);
    o.stop(at + dur + 0.5);
  }

  function scheduleChord(at) {
    var chord = CHORDS[chordIndex % CHORDS.length];
    chordIndex += 1;
    scheduledChords += 1;
    chord.pad.forEach(function (f) { padTone(f, at, CHORD_DUR, 0.022); });
    chord.arp.forEach(function (f, i) {
      var start = at + i * ARP_STEP;
      var rel = start - ctx.currentTime;
      /* أربيجو دافئ خفيف: ذروة 0.05، أخفض بكثير من مؤثرات صح/غلط */
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.05, start + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
      g.connect(musicBus);
      var o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, start);
      o.connect(g);
      o.start(start);
      o.stop(start + 1.6);
      void rel;
    });
  }

  function schedulerTick(gen) {
    if (gen !== generation || !musicWanted || hiddenPaused) return;
    /* جدولة مسبقة بثانيتين حتى تستمر الحلقة بلا فجوة أو نقرة */
    while (nextChordAt < ctx.currentTime + 2.0) {
      scheduleChord(nextChordAt);
      nextChordAt += CHORD_DUR;
    }
  }

  function startMusic() {
    if (embedded || !musicWanted || hiddenPaused) return false;
    try {
      if (!ensureCtx()) return false;
      if (ctx.state === 'suspended') {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
        armGesture();
      }
      if (musicTimer) return true; /* تعمل أصلًا: لا تضاعف */
      generation += 1;
      var gen = generation;
      musicBus = ctx.createGain();
      musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
      musicBus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
      musicBus.connect(master);
      nextChordAt = ctx.currentTime + 0.08;
      schedulerTick(gen);
      musicTimer = setInterval(function () { schedulerTick(gen); }, 300);
      log.push({ kind: 'music-start', at: Date.now() });
      return true;
    } catch (e) { return false; }
  }

  function stopMusic(fadeSec) {
    generation += 1;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    if (musicBus && ctx) {
      var bus = musicBus;
      musicBus = null;
      try {
        var t = ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), t);
        bus.gain.exponentialRampToValueAtTime(0.0001, t + (fadeSec || 0.45));
        setTimeout(function () { try { bus.disconnect(); } catch (e) {} }, ((fadeSec || 0.45) + 0.2) * 1000);
      } catch (e) { try { bus.disconnect(); } catch (_) {} }
    }
    log.push({ kind: 'music-stop', at: Date.now() });
  }

  /* قيود التشغيل التلقائي: إن كانت الحالة المحفوظة «شغال» عند فتح الصفحة،
     تبدأ الموسيقى عند أول تفاعل للمستخدم دون أخطاء. */
  function armGesture() {
    if (gestureArmed || embedded) return;
    gestureArmed = true;
    var kick = function () {
      document.removeEventListener('pointerdown', kick, true);
      document.removeEventListener('keydown', kick, true);
      document.removeEventListener('touchstart', kick, true);
      gestureArmed = false;
      if (musicWanted) startMusic();
    };
    document.addEventListener('pointerdown', kick, true);
    document.addEventListener('keydown', kick, true);
    document.addEventListener('touchstart', kick, true);
  }

  /* زر الصوت الواحد يتحكم بالموسيقى والمؤثرات معًا */
  function setMusic(on) {
    if (embedded) return false; /* الأم تشغّل المسار الواحد؛ الكتاب داخل الإطار لا يضاعفه */
    musicWanted = !!on;
    if (musicWanted) return startMusic();
    stopMusic(0.45);
    return true;
  }

  /* تفاعل داخل إطار الكتاب يصل للأم كرسالة حتى تبدأ الموسيقى المحفوظة «شغال» */
  function userGesture() {
    if (embedded || !musicWanted) return false;
    return startMusic();
  }

  /* إخفاء التبويب يوقف الموسيقى مؤقتًا، والعودة تستأنفها إن كان الصوت شغالًا */
  if (!embedded && typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (musicWanted && musicTimer) { hiddenPaused = true; stopMusic(0.3); }
      } else if (hiddenPaused) {
        hiddenPaused = false;
        if (musicWanted) startMusic();
      }
    });
  }

  function musicState() {
    return {
      wanted: musicWanted,
      playing: !!musicTimer,
      embedded: embedded,
      chordIndex: chordIndex,
      scheduledChords: scheduledChords,
      generation: generation,
      ctxState: ctx ? ctx.state : 'none',
      hiddenPaused: hiddenPaused
    };
  }

  window.SoftSfx = {
    play: play,
    log: log,
    setMusic: setMusic,
    userGesture: userGesture,
    musicState: musicState
  };
})();
