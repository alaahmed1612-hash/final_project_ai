/* الدرع الرقمي — مؤثرات صوتية ناعمة هادئة وواضحة السماع.
   محرك واحد مشترك بين التطبيق والكتاب حتى يكون الطابع نفسه في كل مكان.
   نغمات sine دافئة مع لمسة triangle خفيفة، غلاف تدريجي بلا نقرة،
   ومرشح منخفض وضاغط بسيط حتى لا يكون الصوت حادًا ولا مشوّشًا.
   المستوى أعلى بوضوح من النغمات الضعيفة السابقة لكنه يبقى هادئًا. */
(function () {
  'use strict';
  var ctx = null, master = null;
  var log = [];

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
  function tone(freq, startAt, dur, peak, glideTo) {
    var t = ctx.currentTime + startAt;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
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
    hg.connect(master);
    h.start(t);
    h.stop(t + dur + 0.05);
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

  window.SoftSfx = { play: play, log: log };
})();
