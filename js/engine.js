/* الدرع الرقمي - محرك الأسئلة (8 أنواع) والتكيّف والتشخيص وضغط الرموز */
(function () {
  'use strict';

  const D = window.SEC6_DATA;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function normalizeText(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/\s+/g, ' ');
  }

  /* تجهيز خيارات السؤال للعرض مع خلط تلقائي */
  function prepareQuestion(q) {
    const clone = JSON.parse(JSON.stringify(q));
    if (clone.type === 'mcq' || clone.type === 'scenario' || clone.type === 'multi') {
      const indexed = clone.options.map((text, origIdx) => ({ text, origIdx }));
      const hasAll = indexed.some(o => o.text.includes('جميع ما سبق') || o.text.includes('جميع ما ذُكر'));
      clone._options = (clone.fixedOrder || hasAll) ? indexed : shuffle(indexed);
    } else if (clone.type === 'order') {
      clone._orderItems = shuffle(clone.items.map((text, origIdx) => ({ text, origIdx })));
    } else if (clone.type === 'match') {
      clone._right = clone.pairs.map((p, idx) => ({ text: p[0], origIdx: idx }));
      clone._left = shuffle(clone.pairs.map((p, idx) => ({ text: p[1], origIdx: idx })));
    } else if (clone.type === 'classify') {
      clone._items = shuffle(clone.items.map((it, idx) => ({ text: it[0], bin: it[1], id: idx })));
    }
    return clone;
  }

  /* تصحيح إجابة السؤال */
  function gradeQuestion(pq, userVal) {
    if (userVal === null || userVal === undefined) return false;
    switch (pq.type) {
      case 'mcq':
      case 'scenario':
        return Number(userVal) === Number(pq.answer);
      case 'tf':
        return Boolean(userVal) === Boolean(pq.answer);
      case 'multi': {
        const expected = (pq.answer || []).slice().sort((a, b) => a - b);
        const got = (Array.isArray(userVal) ? userVal : []).map(Number).sort((a, b) => a - b);
        return expected.length === got.length && expected.every((v, i) => v === got[i]);
      }
      case 'order': {
        if (!Array.isArray(userVal) || userVal.length !== pq.items.length) return false;
        return userVal.every((origIdx, pos) => origIdx === pos);
      }
      case 'match': {
        if (!userVal || typeof userVal !== 'object') return false;
        return pq.pairs.every((_, rIdx) => Number(userVal[rIdx]) === rIdx);
      }
      case 'fill': {
        const val = normalizeText(userVal);
        const accepted = Array.isArray(pq.answer) ? pq.answer : [pq.answer];
        return accepted.some(ans => normalizeText(ans) === val);
      }
      case 'classify': {
        if (!userVal || typeof userVal !== 'object') return false;
        return pq._items.every(it => Number(userVal[it.id]) === Number(it.bin));
      }
      default:
        return false;
    }
  }

  /* نص قراءة السؤال بصوت الجهاز: السؤال والخيارات المعروضة فقط،
     دون الإجابة الصحيحة أو التلميحات أو التغذية الراجعة. الترتيب
     والتصنيف والمطابقة تُقرأ كما هي معروضة على الشاشة عند الضغط. */
  function questionSpeechText(pq, container) {
    const letters = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
    const parts = [];
    if (pq.scenario) parts.push(pq.scenario);
    parts.push(pq.prompt);
    const texts = sel => Array.from(container.querySelectorAll(sel))
      .map(el => (el.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (pq.type === 'mcq' || pq.type === 'scenario' || pq.type === 'multi') {
      const opts = (pq._options || []).map(o => o.text);
      if (opts.length) parts.push('الخيارات: ' + opts.map((t, i) => (letters[i] || (i + 1)) + ': ' + t).join('، '));
    } else if (pq.type === 'tf') {
      parts.push('الخيارات: صح، أو خطأ');
    } else if (pq.type === 'order') {
      const items = texts('.order-item .ord-idx + span');
      if (items.length) parts.push('الخطوات المعروضة: ' + items.join('، '));
    } else if (pq.type === 'match') {
      const cols = container.querySelectorAll('.match-col');
      if (cols.length === 2) {
        const right = Array.from(cols[0].querySelectorAll('.match-btn > span:first-child')).map(el => el.textContent.trim());
        const left = Array.from(cols[1].querySelectorAll('.match-btn > span:first-child')).map(el => el.textContent.trim());
        if (right.length) parts.push('العمود الأول: ' + right.join('، '));
        if (left.length) parts.push('العمود الثاني: ' + left.join('، '));
      }
    } else if (pq.type === 'classify') {
      const chips = texts('.c-chip');
      if (chips.length) parts.push('البطاقات: ' + chips.join('، '));
      if ((pq.bins || []).length) parts.push('السلال: ' + pq.bins.join('، '));
    }
    return parts.filter(Boolean).join('. ');
  }

  /* رسم السؤال التفاعلي وإدارة الإدخال باللمس والفأرة ولوحة المفاتيح */
  function renderQuestion(container, rawQ, opts) {
    /* الانتقال لسؤال آخر يوقف أي قراءة سابقة */
    if (window.QuestionVoice) window.QuestionVoice.stop();
    const options = Object.assign({
      showConfidence: false,
      showHints: false,
      onSubmit: () => {},
      onHintUsed: () => {}
    }, opts || {});

    const pq = prepareQuestion(rawQ);
    const startTime = Date.now();
    let userVal = null;
    let confidence = null;
    let hintsUsed = 0;
    let submitted = false;

    if (pq.type === 'multi') userVal = [];
    if (pq.type === 'order') userVal = pq._orderItems.map(i => i.origIdx);
    if (pq.type === 'match') userVal = {};
    if (pq.type === 'classify') userVal = {};

    const conceptName = (D.concepts[pq.concept] && D.concepts[pq.concept].name) || pq.concept;

    container.innerHTML = `
      <div class="q-header">
        ${options.taskLayout
          ? `<span class="q-badge q-type-badge">${options.badgeText || 'مهمة واحدة'}</span>`
          : `<span class="q-badge">${conceptName}</span>${options.badgeText ? `<span class="q-count">${options.badgeText}</span>` : ''}`}
        <span class="q-listen-slot"></span>
      </div>
      ${pq.scenario ? `<div class="q-scenario-box">${escapeHtml(pq.scenario)}</div>` : ''}
      <h3 class="q-prompt">${escapeHtml(pq.prompt)}</h3>
      <div id="qBody"></div>
      ${options.showConfidence ? `
        <div class="confidence-box">
          <span style="font-size:.9rem;font-weight:700">ما مدى ثقتك بإجابتك قبل التأكيد؟</span>
          <div class="conf-pills">
            <button type="button" class="conf-btn" data-conf="sure">متأكد</button>
            <button type="button" class="conf-btn" data-conf="unsure">متردد</button>
            <button type="button" class="conf-btn" data-conf="guess">أخمّن</button>
          </div>
        </div>
      ` : ''}
      <div id="hintArea"></div>
      <div id="feedbackArea"></div>
      <div class="q-actions">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${options.showHints && pq.hints && pq.hints.length ? `
            <button type="button" id="hintBtn" class="btn-ghost">تلميح (<span class="num" id="hintLeft">${pq.hints.length}</span>)</button>
          ` : ''}
        </div>
        <button type="button" id="submitQBtn" class="btn btn-primary" disabled>تأكيد الإجابة</button>
      </div>
    `;

    /* زر «استمع للسؤال» بجانب كل سؤال، يضغطه الطالب بلا قراءة تلقائية */
    const listenSlot = container.querySelector('.q-listen-slot');
    if (listenSlot && window.QuestionVoice) {
      listenSlot.appendChild(window.QuestionVoice.createButton(() => questionSpeechText(pq, container)));
    }

    const qBody = container.querySelector('#qBody');
    const submitBtn = container.querySelector('#submitQBtn');
    const hintBtn = container.querySelector('#hintBtn');
    const hintArea = container.querySelector('#hintArea');
    const feedbackArea = container.querySelector('#feedbackArea');

    function checkReady() {
      let ready = false;
      if (pq.type === 'mcq' || pq.type === 'scenario' || pq.type === 'tf') ready = userVal !== null;
      else if (pq.type === 'multi') ready = Array.isArray(userVal) && userVal.length > 0;
      else if (pq.type === 'order') ready = true;
      else if (pq.type === 'match') ready = Object.keys(userVal).length === pq.pairs.length;
      else if (pq.type === 'fill') ready = typeof userVal === 'string' && userVal.trim().length > 0;
      else if (pq.type === 'classify') ready = Object.keys(userVal).length === pq._items.length;

      if (options.showConfidence && !confidence) ready = false;
      submitBtn.disabled = submitted || !ready;
    }

    if (options.showConfidence) {
      container.querySelectorAll('.conf-btn').forEach(b => {
        b.addEventListener('click', () => {
          if (submitted) return;
          confidence = b.dataset.conf;
          container.querySelectorAll('.conf-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x===b)); });
          checkReady();
        });
      });
    }

    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        if (submitted || hintsUsed >= pq.hints.length) return;
        const hText = pq.hints[hintsUsed];
        hintsUsed++;
        options.onHintUsed(hintsUsed);
        const leftEl = container.querySelector('#hintLeft');
        if (leftEl) leftEl.textContent = String(pq.hints.length - hintsUsed);
        if (hintsUsed >= pq.hints.length) hintBtn.disabled = true;
        const div = document.createElement('div');
        div.className = 'hint-box';
        div.innerHTML = '<strong>تلميح ' + hintsUsed + ':</strong> ' + escapeHtml(hText);
        hintArea.appendChild(div);
      });
    }

    /* بناء جسم كل نوع سؤال */
    if (pq.type === 'mcq' || pq.type === 'scenario') {
      const letters = ['أ', 'ب', 'ج', 'د'];
      qBody.innerHTML = '<div class="opt-list">' + pq._options.map((o, i) =>
        `<button type="button" class="opt-btn" data-orig="${o.origIdx}">
          <span class="opt-key">${letters[i] || (i + 1)}</span>
          <span>${escapeHtml(o.text)}</span>
        </button>`
      ).join('') + '</div>';
      qBody.querySelectorAll('.opt-btn').forEach(b => {
        b.addEventListener('click', () => {
          if (submitted) return;
          userVal = Number(b.dataset.orig);
          qBody.querySelectorAll('.opt-btn').forEach(x => { x.classList.toggle('selected', x === b); x.setAttribute('aria-pressed', String(x===b)); });
          checkReady();
        });
      });
    } else if (pq.type === 'tf') {
      qBody.innerHTML = `<div class="tf-grid">
        <button type="button" class="opt-btn tf-btn" data-val="true"><span class="opt-key">✓</span><span>صح</span></button>
        <button type="button" class="opt-btn tf-btn" data-val="false"><span class="opt-key">✕</span><span>خطأ</span></button>
      </div>`;
      qBody.querySelectorAll('.tf-btn').forEach(b => {
        b.addEventListener('click', () => {
          if (submitted) return;
          userVal = b.dataset.val === 'true';
          qBody.querySelectorAll('.tf-btn').forEach(x => { x.classList.toggle('selected', x === b); x.setAttribute('aria-pressed', String(x===b)); });
          checkReady();
        });
      });
    } else if (pq.type === 'multi') {
      qBody.innerHTML = '<p style="font-size:.86rem;color:var(--tx2);margin:0 0 10px">يمكنك اختيار أكثر من إجابة صحيحة:</p><div class="opt-list">' +
        pq._options.map((o, i) =>
          `<button type="button" class="opt-btn" data-orig="${o.origIdx}">
            <span class="opt-key">✓</span>
            <span>${escapeHtml(o.text)}</span>
          </button>`
        ).join('') + '</div>';
      qBody.querySelectorAll('.opt-btn').forEach(b => {
        b.addEventListener('click', () => {
          if (submitted) return;
          const orig = Number(b.dataset.orig);
          if (userVal.includes(orig)) userVal = userVal.filter(x => x !== orig);
          else userVal.push(orig);
          b.classList.toggle('selected', userVal.includes(orig)); b.setAttribute('aria-pressed', String(userVal.includes(orig)));
          checkReady();
        });
      });
    } else if (pq.type === 'order') {
      function drawOrder() {
        qBody.innerHTML = '<p style="font-size:.86rem;color:var(--tx2);margin:0 0 10px">رتّب الخطوات من الأعلى إلى الأسفل بالأسهم أو بالسحب:</p><ul class="order-list">' +
          userVal.map((origIdx, pos) => {
            const text = pq.items[origIdx];
            return `<li class="order-item" draggable="false" data-pos="${pos}">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="ord-idx">${pos + 1}</span>
                <span>${escapeHtml(text)}</span>
              </div>
              <div class="ord-arrows">
                <button type="button" class="ord-mv" data-dir="-1" data-pos="${pos}" ${pos === 0 ? 'disabled' : ''} aria-label="تحريك للأعلى">↑</button>
                <button type="button" class="ord-mv" data-dir="1" data-pos="${pos}" ${pos === userVal.length - 1 ? 'disabled' : ''} aria-label="تحريك للأسفل">↓</button>
              </div>
            </li>`;
          }).join('') + '</ul>';

        qBody.querySelectorAll('.ord-mv').forEach(b => {
          b.addEventListener('click', () => {
            if (submitted) return;
            const pos = Number(b.dataset.pos);
            const dir = Number(b.dataset.dir);
            const np = pos + dir;
            if (np < 0 || np >= userVal.length) return;
            [userVal[pos], userVal[np]] = [userVal[np], userVal[pos]];
            drawOrder();
            checkReady();
          });
        });

        qBody.querySelectorAll('.order-item').forEach(li => {
          li.addEventListener('dragstart', e => e.preventDefault());
          li.addEventListener('pointerdown', ev => {
            if (submitted || ev.target.closest('.ord-mv')) return;
            const fromPos = Number(li.dataset.pos);
            const sx = ev.clientX, sy = ev.clientY; let ghost = null, targetLi = null;
            const move = mv => {
              if (!ghost && Math.hypot(mv.clientX - sx, mv.clientY - sy) > 8) {
                ghost = li.cloneNode(true); ghost.classList.add('drag-ghost');
                ghost.style.width = li.offsetWidth + 'px'; ghost.style.listStyle = 'none';
                document.body.appendChild(ghost); li.classList.add('drag-source');
              }
              if (ghost) {
                mv.preventDefault();
                ghost.style.left = (mv.clientX - ghost.offsetWidth / 2) + 'px';
                ghost.style.top = (mv.clientY - ghost.offsetHeight / 2) + 'px';
                const elx = document.elementFromPoint(mv.clientX, mv.clientY);
                targetLi = elx && elx.closest ? elx.closest('.order-item') : null;
                qBody.querySelectorAll('.order-item').forEach(x => x.classList.toggle('drop-target', x === targetLi && x !== li));
              }
            };
            const up = () => {
              document.removeEventListener('pointermove', move);
              document.removeEventListener('pointerup', up);
              document.removeEventListener('pointercancel', up);
              if (!ghost) return;
              qBody.querySelectorAll('.order-item').forEach(x => x.classList.remove('drop-target'));
              if (targetLi && targetLi !== li) {
                const dropPos = Number(targetLi.dataset.pos);
                ghost.remove(); li.classList.remove('drag-source');
                [userVal[fromPos], userVal[dropPos]] = [userVal[dropPos], userVal[fromPos]];
                drawOrder(); checkReady();
              } else {
                const r = li.getBoundingClientRect();
                ghost.style.transition = 'left .25s ease, top .25s ease';
                ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px';
                setTimeout(() => { ghost.remove(); li.classList.remove('drag-source'); }, 260);
              }
            };
            document.addEventListener('pointermove', move, { passive: false });
            document.addEventListener('pointerup', up);
            document.addEventListener('pointercancel', up);
          });
        });
      }
      drawOrder();
      checkReady();
    } else if (pq.type === 'match') {
      let selectedRight = null;
      function drawMatch() {
        qBody.innerHTML = `<p style="font-size:.86rem;color:var(--tx2);margin:0 0 10px">اختر عنصرًا من العمود الأيمن ثم اضغط ما يناسبه من العمود الأيسر:</p>
          <div class="match-grid">
            <div class="match-col">
              ${pq._right.map((r, i) => {
                const pairedLeft = userVal[r.origIdx];
                return `<button type="button" class="match-btn ${selectedRight === r.origIdx ? 'active' : ''} ${pairedLeft !== undefined ? 'paired' : ''}" data-side="r" data-idx="${r.origIdx}">
                  <span>${escapeHtml(r.text)}</span>
                  <span class="pair-tag">${i + 1}</span>
                </button>`;
              }).join('')}
            </div>
            <div class="match-col">
              ${pq._left.map(l => {
                const pairedRight = Object.keys(userVal).find(rk => Number(userVal[rk]) === l.origIdx);
                const rNum = pairedRight !== undefined ? (Number(pairedRight) + 1) : '';
                return `<button type="button" class="match-btn ${pairedRight !== undefined ? 'paired' : ''}" data-side="l" data-idx="${l.origIdx}">
                  <span>${escapeHtml(l.text)}</span>
                  ${rNum ? `<span class="pair-tag">${rNum}</span>` : ''}
                </button>`;
              }).join('')}
            </div>
          </div>`;

        qBody.querySelectorAll('.match-btn').forEach(b => {
          b.addEventListener('click', () => {
            if (submitted) return;
            const side = b.dataset.side;
            const idx = Number(b.dataset.idx);
            if (side === 'r') {
              selectedRight = (selectedRight === idx) ? null : idx;
            } else if (selectedRight !== null) {
              Object.keys(userVal).forEach(k => { if (Number(userVal[k]) === idx) delete userVal[k]; });
              userVal[selectedRight] = idx;
              selectedRight = null;
            }
            drawMatch();
            checkReady();
          });
        });
      }
      drawMatch();
    } else if (pq.type === 'fill') {
      qBody.innerHTML = `<input type="text" id="fillInput" class="text-input" placeholder="اكتب الإجابة هنا..." autocomplete="off">`;
      const inp = qBody.querySelector('#fillInput');
      inp.addEventListener('input', () => {
        if (submitted) return;
        userVal = inp.value;
        checkReady();
      });
    } else if (pq.type === 'classify') {
      let selectedChip = null;
      function drawClassify() {
        const unassigned = pq._items.filter(it => userVal[it.id] === undefined);
        qBody.innerHTML = `
          <p style="font-size:.86rem;color:var(--tx2);margin:0 0 10px">اسحب كل بطاقة إلى السلة المناسبة، أو اضغط البطاقة ثم اضغط السلة:</p>
          <div class="classify-pool" id="cPool">
            ${unassigned.length ? unassigned.map(it =>
              `<button type="button" class="c-chip ${selectedChip === it.id ? 'selected' : ''}" draggable="false" data-cid="${it.id}">${escapeHtml(it.text)}</button>`
            ).join('') : '<span style="color:var(--tx2);font-size:.88rem">تم تصنيف جميع البطاقات</span>'}
          </div>
          <div class="bins-grid">
            ${pq.bins.map((bName, bIdx) => {
              const inBin = pq._items.filter(it => Number(userVal[it.id]) === bIdx);
              return `<div class="c-bin" data-bin="${bIdx}" tabindex="0" role="button" aria-label="سلة ${escapeHtml(bName)}">
                <h4>${escapeHtml(bName)}</h4>
                <div class="bin-items">
                  ${inBin.map(it => `<button type="button" class="c-chip" data-cid="${it.id}" title="اضغط لإعادتها">${escapeHtml(it.text)}</button>`).join('')}
                </div>
              </div>`;
            }).join('')}
          </div>
        `;

        qBody.querySelectorAll('.c-chip').forEach(ch => {
          const cid = Number(ch.dataset.cid);
          ch.addEventListener('click', e => {
            e.stopPropagation();
            if (ch.dataset.dragged) { delete ch.dataset.dragged; return; }
            if (submitted) return;
            if (userVal[cid] !== undefined) {
              delete userVal[cid];
              selectedChip = null;
            } else {
              selectedChip = (selectedChip === cid) ? null : cid;
            }
            drawClassify();
            checkReady();
          });
          ch.addEventListener('dragstart', e => e.preventDefault());
          ch.addEventListener('pointerdown', ev => {
            if (submitted || userVal[cid] !== undefined) return;
            const sx = ev.clientX, sy = ev.clientY; let ghost = null, targetBin = null;
            const move = mv => {
              if (!ghost && Math.hypot(mv.clientX - sx, mv.clientY - sy) > 8) {
                ghost = ch.cloneNode(true); ghost.classList.add('drag-ghost');
                ghost.style.width = ch.offsetWidth + 'px';
                document.body.appendChild(ghost); ch.classList.add('drag-source');
              }
              if (ghost) {
                mv.preventDefault();
                ghost.style.left = (mv.clientX - ghost.offsetWidth / 2) + 'px';
                ghost.style.top = (mv.clientY - ghost.offsetHeight / 2) + 'px';
                const elx = document.elementFromPoint(mv.clientX, mv.clientY);
                targetBin = elx && elx.closest ? elx.closest('.c-bin') : null;
                qBody.querySelectorAll('.c-bin').forEach(x => x.classList.toggle('hot', x === targetBin));
              }
            };
            const up = () => {
              document.removeEventListener('pointermove', move);
              document.removeEventListener('pointerup', up);
              document.removeEventListener('pointercancel', up);
              if (!ghost) return;
              ch.dataset.dragged = '1';
              qBody.querySelectorAll('.c-bin').forEach(x => x.classList.remove('hot'));
              if (targetBin) {
                ghost.remove(); ch.classList.remove('drag-source');
                userVal[cid] = Number(targetBin.dataset.bin); selectedChip = null;
                drawClassify(); checkReady();
              } else {
                const r = ch.getBoundingClientRect();
                ghost.style.transition = 'left .25s ease, top .25s ease';
                ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px';
                setTimeout(() => { ghost.remove(); ch.classList.remove('drag-source'); }, 260);
              }
            };
            document.addEventListener('pointermove', move, { passive: false });
            document.addEventListener('pointerup', up);
            document.addEventListener('pointercancel', up);
          });
        });

        qBody.querySelectorAll('.c-bin').forEach(bin => {
          const bIdx = Number(bin.dataset.bin);
          bin.addEventListener('click', () => {
            if (submitted || selectedChip === null) return;
            userVal[selectedChip] = bIdx;
            selectedChip = null;
            drawClassify();
            checkReady();
          });
          bin.addEventListener('dragover', e => { e.preventDefault(); bin.classList.add('hot'); });
          bin.addEventListener('dragleave', () => bin.classList.remove('hot'));
          bin.addEventListener('drop', e => {
            e.preventDefault();
            bin.classList.remove('hot');
            if (submitted) return;
            const cid = Number(e.dataTransfer.getData('text/plain') || selectedChip);
            if (!Number.isNaN(cid)) {
              userVal[cid] = bIdx;
              selectedChip = null;
              drawClassify();
              checkReady();
            }
          });
        });
      }
      drawClassify();
    }

    submitBtn.addEventListener('click', () => {
      if (submitted) return;
      if (window.QuestionVoice) window.QuestionVoice.stop();
      submitted = true;
      submitBtn.disabled = true;
      if (hintBtn) hintBtn.disabled = true;
      const seconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
      const correct = gradeQuestion(pq, userVal);

      if (options.showFeedback) {
        feedbackArea.innerHTML = `<div class="feedback-box ${correct ? '' : 'bad'}" tabindex="-1">
          <strong>${correct ? 'إجابة صحيحة! أحسنت يا بطل' : 'ليست دقيقة هذه المرة'}</strong>
          <p style="margin:6px 0 0">${escapeHtml(pq.feedback || '')}${!correct && pq.page ? ` (راجع صفحة <bdi class="num">${pq.page}</bdi> في الكتاب)` : ''}</p>
        </div>`;
      }

      const fb = feedbackArea.querySelector('.feedback-box');
      if (fb) fb.focus({ preventScroll: true });
      options.onSubmit({
        id: pq.id,
        concept: pq.concept,
        level: pq.level || null,
        type: pq.type,
        correct,
        seconds,
        hintsUsed,
        confidence,
        answer: userVal
      });
    });
  }

  /* تقييم الاختبار القبلي وتحديد مستوى البدء */
  function evaluateDiagnostic(answers) {
    const conceptStats = {};
    Object.keys(D.concepts).forEach(c => { conceptStats[c] = { total: 0, correct: 0 }; });
    let totalCorrect = 0;
    answers.forEach(a => {
      if (!conceptStats[a.concept]) conceptStats[a.concept] = { total: 0, correct: 0 };
      conceptStats[a.concept].total++;
      if (a.correct) {
        conceptStats[a.concept].correct++;
        totalCorrect++;
      }
    });
    const score = answers.length ? Math.round((totalCorrect / answers.length) * 100) : 0;
    const conceptScores = {};
    const weakConcepts = [];
    Object.keys(conceptStats).forEach(c => {
      const st = conceptStats[c];
      const pct = st.total ? Math.round((st.correct / st.total) * 100) : 100;
      conceptScores[c] = pct;
      if (pct < 50) weakConcepts.push(c);
    });
    let startLevel = 1;
    if (score >= 85) startLevel = 4;
    else if (score >= 65) startLevel = 3;
    else if (score >= 40) startLevel = 2;

    return { score, totalCorrect, total: answers.length, conceptScores, weakConcepts, startLevel };
  }

  /* رمز احتياط مختصر: يحوّل الحمولة المختصرة v2 إلى صفوف قصيرة قبل الضغط،
     ويعيد فكّه إلى الشكل نفسه الذي تفهمه صفحة المعلم. الرموز القديمة تبقى مقروءة. */
  function conceptNum(c) { return /^C[1-6]$/.test(String(c || '')) ? Number(c.slice(1)) : 0; }
  function conceptName(n) { return n >= 1 && n <= 6 ? 'C' + n : ''; }
  function conceptArray(scores) { return [1,2,3,4,5,6].map(n => Number((scores || {})['C' + n] || 0)); }
  function conceptObject(values) {
    const out = {};
    [1,2,3,4,5,6].forEach((n, i) => { out['C' + n] = Number((values || [])[i] || 0); });
    return out;
  }
  function compactAnswers(answers) {
    const conf = { sure: 1, unsure: 2, guess: 3 };
    return (answers || []).map(a => [
      a.id, conceptNum(a.concept), a.correct ? 1 : 0,
      Number(a.seconds || 0), Number(a.hintsUsed || 0), conf[a.confidence] || 0
    ]);
  }
  function expandAnswers(rows) {
    const conf = [null, 'sure', 'unsure', 'guess'];
    return (rows || []).map(r => {
      const a = {
        id: r[0], concept: conceptName(r[1]) || 'C1', correct: !!r[2],
        seconds: Number(r[3] || 0), hintsUsed: Number(r[4] || 0)
      };
      if (conf[r[5]]) a.confidence = conf[r[5]];
      return a;
    });
  }
  function epochSeconds(value) {
    const t = new Date(value || Date.now()).getTime();
    return Number.isNaN(t) ? Math.floor(Date.now() / 1000) : Math.floor(t / 1000);
  }
  function isoFromEpoch(value) { return new Date(Number(value || 0) * 1000).toISOString(); }

  function compactPayload(p) {
    if (!p || p.v !== 2) return p;
    const pages = [];
    for (let page = 1; page <= ((D.bookPages || []).length || 16); page++) {
      const src = (p.book && p.book.pages && p.book.pages[String(page)]) || {};
      pages.push([conceptNum(src.concept), Number(src.seconds || 0), Number(src.wrong || 0)]);
    }
    return {
      v: 3,
      i: p.id, n: p.name, s: p.section, d: p.device,
      a: epochSeconds(p.startedAt), f: epochSeconds(p.finishedAt),
      x: p.xp, r: p.rank, b: p.badges, c: p.certId,
      g: [
        p.diag.done ? 1 : 0, p.diag.score, p.diag.startLevel,
        (p.diag.weakConcepts || []).map(conceptNum),
        conceptArray(p.diag.conceptScores), compactAnswers(p.diag.answers)
      ],
      k: [p.book.done ? 1 : 0, p.book.totalSeconds, p.book.wrong, pages, p.book.texts || {}],
      l: [
        p.levels.currentLevel,
        (p.levels.history || []).map(h => [h.level, h.correct, h.total]),
        compactAnswers(p.levels.answers),
        (p.levels.remedialShown || []).map(conceptNum),
        (p.levels.remedialEvents || []).map(e => [conceptNum(e.concept), Number(e.level || 1), e.checkCorrect ? 1 : 0])
      ],
      m: [
        p.mastery.bestScore, p.mastery.lastScore, conceptArray(p.mastery.conceptScores),
        (p.mastery.attempts || []).map(a => [
          a.score, conceptArray(a.conceptScores), compactAnswers(a.answers), epochSeconds(a.at)
        ])
      ]
    };
  }

  function expandPayload(p) {
    if (!p || p.v !== 3) return p;
    const pages = {};
    (p.k[3] || []).forEach((row, idx) => {
      pages[String(idx + 1)] = {
        concept: conceptName(row[0]), seconds: Number(row[1] || 0), wrong: Number(row[2] || 0)
      };
    });
    return {
      v: 2,
      id: p.i, name: p.n, section: p.s, device: p.d,
      startedAt: isoFromEpoch(p.a), finishedAt: isoFromEpoch(p.f),
      xp: p.x, rank: p.r, badges: p.b || [], certId: p.c,
      diag: {
        done: !!p.g[0], score: p.g[1], startLevel: p.g[2],
        weakConcepts: (p.g[3] || []).map(conceptName).filter(Boolean),
        conceptScores: conceptObject(p.g[4]), answers: expandAnswers(p.g[5])
      },
      book: {
        done: !!p.k[0], totalSeconds: p.k[1], wrong: p.k[2], pages, texts: p.k[4] || {}
      },
      levels: {
        currentLevel: p.l[0],
        history: (p.l[1] || []).map(h => ({ level: h[0], correct: h[1], total: h[2] })),
        answers: expandAnswers(p.l[2]),
        remedialShown: (p.l[3] || []).map(conceptName).filter(Boolean),
        remedialEvents: (p.l[4] || []).map(r => ({ concept: conceptName(r[0]) || 'C1', level: Number(r[1] || 1), checkCorrect: !!r[2] }))
      },
      mastery: {
        bestScore: p.m[0], lastScore: p.m[1], conceptScores: conceptObject(p.m[2]),
        attempts: (p.m[3] || []).map(a => ({
          score: a[0], conceptScores: conceptObject(a[1]),
          answers: expandAnswers(a[2]), at: isoFromEpoch(a[3])
        }))
      }
    };
  }

  function encodeResultCode(payload) {
    const json = JSON.stringify(compactPayload(payload));
    if (window.LZString && window.LZString.compressToEncodedURIComponent) {
      return D.prefix + window.LZString.compressToEncodedURIComponent(json);
    }
    return D.prefix + btoa(unescape(encodeURIComponent(json)));
  }

  function decodeResultCode(code) {
    const clean = String(code || '').trim();
    if (!clean.startsWith(D.prefix)) return null;
    const body = clean.slice(D.prefix.length);
    try {
      if (window.LZString && window.LZString.decompressFromEncodedURIComponent) {
        const s = window.LZString.decompressFromEncodedURIComponent(body);
        if (s) return expandPayload(JSON.parse(s));
      }
      return expandPayload(JSON.parse(decodeURIComponent(escape(atob(body)))));
    } catch (_) {
      return null;
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  window.SEC6_ENGINE = {
    shuffle,
    prepareQuestion,
    gradeQuestion,
    renderQuestion,
    evaluateDiagnostic,
    encodeResultCode,
    decodeResultCode
  };
})();
