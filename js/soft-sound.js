/* الدرع الرقمي — صوت تقني هادئ: مؤثرات رقمية + أجواء إلكترونية مستمرة.
   محرك واحد مشترك بين التطبيق والكتاب حتى يكون الطابع نفسه في كل مكان.
   المؤثرات: نبضات رقمية قصيرة (تأكيد، تنبيه خفيف، مسح بيانات، فتح قفل)
   بغلاف تدريجي ومرشح منخفض وضاغط حتى لا تكون حادة ولا مزعجة بالصف.
   الموسيقى: تُولّد برمجيًا بـWebAudio داخل الموقع (لا ملفات خارجية):
   وسادة سينث إلكترونية خفيفة + سيكونسر أربيجو رقمي + نبض أساسي خافت
   وصدى قصير، تتابع Am–F–C–G، بمستوى منخفض تحت المؤثرات بوضوح.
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
    lp.frequency.value = 3400;
    lp.Q.value = 0.4;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(lp);
    lp.connect(comp);
    comp.connect(ctx.destination);
    return ctx;
  }

  /* نغمة واحدة ناعمة: هجوم تدريجي وانحسار طويل، مع توافقية خافتة للدفء */
  function tone(freq, startAt, dur, peak, glideTo, dest, wave) {
    var t = ctx.currentTime + startAt;
    var out = dest || master;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    var o = ctx.createOscillator();
    o.type = wave || 'sine';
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
    /* صح: chirp تأكيد رقمي صاعد (نبضتان إلكترونيتان قصيرتان) */
    ok: function () {
      tone(880, 0, 0.16, 0.2, 1174.66, null, 'triangle');
      tone(1318.51, 0.1, 0.3, 0.2, 1567.98, null, 'triangle');
    },
    /* خطأ: طنين إلكتروني منخفض ناعم ينزل بلطف، غير عقابي ولا حاد */
    bad: function () { tone(220, 0, 0.4, 0.16, 164.81, null, 'sawtooth'); },
    /* قلب صفحة: مسح بيانات رقمي سريع صاعد */
    flip: function () { tone(587.33, 0, 0.22, 0.1, 1174.66, null, 'triangle'); },
    /* نقر واجهة: blip رقمي قصير */
    tap: function () { tone(1567.98, 0, 0.1, 0.09, null, null, 'square'); },
    /* إنجاز/شهادة: أربيجو فتح قفل رقمي صاعد مع لمعة أخيرة */
    done: function () {
      [659.25, 880, 1046.5, 1318.51].forEach(function (f, i) {
        tone(f, i * 0.11, 0.4, 0.2, null, null, 'triangle');
      });
      tone(2093, 0.48, 0.5, 0.1, null, null, 'sine');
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

  /* ---------- أجواء تقنية إلكترونية مستمرة ----------
     تتابع أكوردات Am–F–C–G، كل أكورد 4.8 ثانية:
     وسادة سينث إلكترونية (مثلثات مضبوطة بانحراف خفيف) وسيكونسر أربيجو
     رقمي كل 0.6 ثانية مع نبض أساسي خافت وصدى قصير.
     مستوى الموسيقى منخفض تحت المؤثرات بوضوح. */
  var CHORDS = [
    { pad: [110.0, 164.81, 261.63], arp: [440.0, 659.25, 523.25, 880.0, 659.25, 523.25, 440.0, 329.63] },   /* Am */
    { pad: [87.31, 130.81, 220.0], arp: [349.23, 523.25, 440.0, 698.46, 523.25, 440.0, 349.23, 261.63] },     /* F */
    { pad: [130.81, 196.0, 329.63], arp: [523.25, 783.99, 659.25, 1046.5, 783.99, 659.25, 523.25, 392.0] },   /* C */
    { pad: [98.0, 146.83, 246.94], arp: [392.0, 587.33, 493.88, 783.99, 587.33, 493.88, 392.0, 293.66] }      /* G */
  ];
  var CHORD_DUR = 4.8, ARP_STEP = 0.6;
  var musicWanted = false;      /* حالة زر الصوت */
  var musicTimer = null;        /* مجدول واحد فقط مهما تكرر التشغيل */
  var musicBus = null;          /* قناة الموسيقى للتلاشي عند الإيقاف */
  var nextChordAt = 0;          /* زمن الأكورد التالي على ساعة الصوت */
  var chordIndex = 0;
  var generation = 0;           /* يبطل أي مجدول قديم بعد إيقاف/تشغيل */
  var scheduledChords = 0;
  var gestureArmed = false;
  var hiddenPaused = false;
  var musicDucked = false;    /* خفوت مؤقت أثناء قراءة السؤال بصوت الجهاز */

  function padTone(freq, at, dur, peak) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 1.2);
    g.gain.setValueAtTime(peak, at + dur - 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.4);
    g.connect(musicBus);
    [-4, 4].forEach(function (cents) {
      var o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, at);
      if (o.detune) o.detune.setValueAtTime(cents, at);
      o.connect(g);
      o.start(at);
      o.stop(at + dur + 0.5);
    });
  }

  function scheduleChord(at) {
    var chord = CHORDS[chordIndex % CHORDS.length];
    chordIndex += 1;
    scheduledChords += 1;
    chord.pad.forEach(function (f) { padTone(f, at, CHORD_DUR, 0.013); });
    chord.arp.forEach(function (f, i) {
      var start = at + i * ARP_STEP;
      var rel = start - ctx.currentTime;
      /* بلاك رقمي خفيف من السيكونسر، أخفض بكثير من المؤثرات */
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.038, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      g.connect(musicBus);
      var o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f, start);
      o.connect(g);
      o.start(start);
      o.stop(start + 0.65);
      void rel;
      /* نبض أساسي إلكتروني خافت على الخطوات الزوجية */
      if (i % 2 === 0) {
        var bg = ctx.createGain();
        bg.gain.setValueAtTime(0.0001, start);
        bg.gain.exponentialRampToValueAtTime(0.028, start + 0.03);
        bg.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
        bg.connect(musicBus);
        var bo = ctx.createOscillator();
        bo.type = 'sine';
        bo.frequency.setValueAtTime(chord.pad[0] / 2, start);
        bo.connect(bg);
        bo.start(start);
        bo.stop(start + 0.45);
      }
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
      musicBus.gain.exponentialRampToValueAtTime(musicDucked ? 0.12 : 1, ctx.currentTime + 1.2);
      musicBus.connect(master);
      /* صدى رقمي قصير يعطي إحساس الفضاء التقني دون رفع المستوى */
      try {
        var delay = ctx.createDelay(1);
        delay.delayTime.value = 0.36;
        var fb = ctx.createGain(); fb.gain.value = 0.24;
        var wet = ctx.createGain(); wet.gain.value = 0.16;
        var df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 2200;
        musicBus.connect(delay); delay.connect(df); df.connect(fb); fb.connect(delay);
        df.connect(wet); wet.connect(master);
      } catch (e2) {}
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

  /* قراءة السؤال بصوت الجهاز: الموسيقى تخفت مؤقتًا ثم تعود إن كانت شغالة.
     داخل إطار الكتاب تصل الرسالة للأم صاحبة مسار الموسيقى الواحد. */
  function duckMusic(on) {
    if (embedded) {
      try { window.parent.postMessage({ source: 'book', type: 'voice-duck', on: !!on }, '*'); } catch (e) {}
      return true;
    }
    musicDucked = !!on;
    if (musicBus && ctx) {
      try {
        var t = ctx.currentTime;
        musicBus.gain.cancelScheduledValues(t);
        musicBus.gain.setValueAtTime(Math.max(musicBus.gain.value, 0.0001), t);
        musicBus.gain.exponentialRampToValueAtTime(musicDucked ? 0.12 : 1, t + 0.35);
      } catch (e) {}
    }
    log.push({ kind: musicDucked ? 'music-duck' : 'music-unduck', at: Date.now() });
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
      hiddenPaused: hiddenPaused,
      ducked: musicDucked
    };
  }

  window.SoftSfx = {
    play: play,
    log: log,
    setMusic: setMusic,
    duckMusic: duckMusic,
    userGesture: userGesture,
    musicState: musicState
  };
})();
