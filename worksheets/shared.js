(function () {
  const THEME_KEY = 'hkdse_b4_ws_theme_v1';
  const SUMMARY_KEY = 'hkdse_b4_ws_summary_v1';
  const LANG_KEY = 'hkdse_b4_ws_lang_v1';

  const I18N_ANS = window.I18N_ANS || {};
  const I18N_SVG = window.I18N_SVG || {};
  const I18N_UI = window.I18N_UI || {};
  const I18N_BLOCKS = window.I18N_BLOCKS || {};

  // ---------------------------------------------------------------------------
  // 1. THEME TOGGLE
  // ---------------------------------------------------------------------------
  const themeBtn = document.getElementById('btn-theme');
  let isDark = false;
  try { isDark = localStorage.getItem(THEME_KEY) === 'dark'; } catch (_) {}
  if (isDark) document.body.classList.add('dark');

  // ---------------------------------------------------------------------------
  // 2. LANGUAGE SWITCHER INJECTION (EN | 中英 | 中文)
  // ---------------------------------------------------------------------------
  let currentLang = 'bi';
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang === 'en' || savedLang === 'bi' || savedLang === 'zh') currentLang = savedLang;
  } catch (_) {}

  const actionsEl = document.querySelector('.toolbar-actions');
  if (actionsEl && !document.querySelector('.lang-switch')) {
    const sw = document.createElement('div');
    sw.className = 'lang-switch';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', 'Language mode');
    sw.innerHTML = `
      <button type="button" class="lang-btn" data-lang="en">EN</button>
      <button type="button" class="lang-btn" data-lang="bi">中英</button>
      <button type="button" class="lang-btn" data-lang="zh">中文</button>
    `;
    actionsEl.prepend(sw);
  }

  // Prepare SVG <text> nodes with original EN saved
  const svgTexts = Array.from(document.querySelectorAll('svg text'));
  svgTexts.forEach(t => {
    const raw = (t.textContent || '').trim();
    if (I18N_SVG[raw]) t.dataset.enSvg = raw;
  });

  // Prepare blank elements & remember English anchors + original teacher text
  const fields = Array.from(document.querySelectorAll('input.blank, select.blank-select'));
  const blankRegistry = {};

  function getAnsInfo(primaryEn) {
    return I18N_ANS[String(primaryEn || '').trim().toLowerCase()] || null;
  }

  fields.forEach(f => {
    const id = f.dataset.id;
    const wrap = f.closest('.blank-wrap') || f.parentElement;
    const tAns = wrap.querySelector('.teacher-ans');
    const enAnsText = tAns ? tAns.textContent.trim() : (f.dataset.ans || '').split('|')[0];
    const primaryKey = (f.dataset.ans || '').split('|')[0];
    const info = getAnsInfo(primaryKey);
    const zhAnsText = info ? info.zh : enAnsText;

    const anchor = document.createComment('en-anchor-' + id);
    wrap.parentNode.insertBefore(anchor, wrap);

    // Save original <select> option labels & lock explicit value so bilingual/zh label updates never mutate option.value
    if (f.tagName === 'SELECT') {
      Array.from(f.options).forEach(opt => {
        const origText = opt.textContent.trim();
        if (!opt.dataset.enOpt) opt.dataset.enOpt = origText;
        if (!opt.hasAttribute('value')) {
          opt.value = (origText === '--') ? '' : origText;
        }
      });
    }

    blankRegistry[id] = {
      id,
      field: f,
      wrap,
      tAns,
      enAnsText,
      zhAnsText,
      enAnchor: anchor,
      zhSlot: null,
      zhMirror: null
    };
  });

  // Prepare all [data-i18n] and [data-zh] blocks
  const i18nNodes = Array.from(document.querySelectorAll('[data-i18n], [data-zh]'));
  const INLINE_TAGS = new Set(['SPAN', 'A', 'BUTTON', 'STRONG', 'EM', 'H1', 'H2', 'H3', 'TH', 'TD']);

  i18nNodes.forEach(el => {
    const key = el.dataset.i18n;
    const zhTemplate = el.dataset.zh || (key && I18N_BLOCKS[key]) || '';
    if (!zhTemplate) return;

    const isInline = el.dataset.i18nMode === 'inline' || (INLINE_TAGS.has(el.tagName) && !el.querySelector('.blank-wrap') && !el.dataset.i18nMode);
    const enSpan = document.createElement('span');
    enSpan.className = 'en-main';
    while (el.firstChild) enSpan.appendChild(el.firstChild);

    const zhSpan = document.createElement('span');
    zhSpan.className = 'zh-sub ' + (isInline ? 'zh-inline' : 'zh-block');
    // Replace {{id}} markers with slot + mirror
    zhSpan.innerHTML = zhTemplate.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, bid) => {
      return `<span class="zh-slot" data-slot="${bid}"></span><span class="zh-mirror" data-mirror="${bid}"></span>`;
    });

    el.appendChild(enSpan);
    el.appendChild(zhSpan);

    zhSpan.querySelectorAll('.zh-slot').forEach(slot => {
      const bid = slot.dataset.slot;
      if (blankRegistry[bid]) blankRegistry[bid].zhSlot = slot;
    });
    zhSpan.querySelectorAll('.zh-mirror').forEach(mir => {
      const bid = mir.dataset.mirror;
      if (blankRegistry[bid]) blankRegistry[bid].zhMirror = mir;
    });
  });

  function syncMirrors() {
    const teacherOn = document.body.classList.contains('teacher-mode');
    Object.values(blankRegistry).forEach(entry => {
      if (!entry.zhMirror) return;
      if (teacherOn) {
        entry.zhMirror.textContent = entry.zhAnsText;
      } else {
        const val = entry.field.value.trim();
        if (val === '') {
          entry.zhMirror.textContent = '_____';
        } else {
          const info = getAnsInfo(val);
          entry.zhMirror.textContent = info ? info.zh : val;
        }
      }
    });
  }

  function updateToolbarLabels() {
    const l = currentLang;
    const hubLink = document.querySelector('.nav-link[href="index.html"]');
    if (hubLink && I18N_UI.hub) hubLink.textContent = I18N_UI.hub[l];

    const checkBtn = document.getElementById('btn-check-all');
    if (checkBtn && I18N_UI.check) checkBtn.textContent = I18N_UI.check[l];

    const resetBtn = document.getElementById('btn-reset');
    if (resetBtn && I18N_UI.reset) resetBtn.textContent = I18N_UI.reset[l];

    const printBtn = document.getElementById('btn-print');
    if (printBtn && I18N_UI.print) printBtn.textContent = I18N_UI.print[l];

    const teacherBtn = document.getElementById('btn-teacher-mode');
    if (teacherBtn) {
      const active = document.body.classList.contains('teacher-mode');
      teacherBtn.textContent = active ? I18N_UI.teacherOn[l] : I18N_UI.teacherOff[l];
    }

    if (themeBtn) {
      const dark = document.body.classList.contains('dark');
      themeBtn.textContent = dark ? I18N_UI.light[l] : I18N_UI.dark[l];
    }

    // Student meta labels
    document.querySelectorAll('.meta-field').forEach(lbl => {
      const inp = lbl.querySelector('input');
      if (!inp) return;
      if (inp.id === 'meta-name') lbl.firstChild.textContent = l === 'zh' ? '姓名：' : l === 'bi' ? 'Name 姓名: ' : 'Name: ';
      if (inp.id === 'meta-class') lbl.firstChild.textContent = l === 'zh' ? '班级：' : l === 'bi' ? 'Class 班级: ' : 'Class: ';
      if (inp.id === 'meta-date') lbl.firstChild.textContent = l === 'zh' ? '日期：' : l === 'bi' ? 'Date 日期: ' : 'Date: ';
    });

    // Fragmented section / Quick Check mini buttons
    document.querySelectorAll('.mini-check-btn').forEach(btn => {
      const kind = btn.dataset.checkKind;
      if (kind === 'sec' && I18N_UI.checkSec) btn.textContent = I18N_UI.checkSec[l];
      else if (kind === 'qc' && I18N_UI.checkQc) btn.textContent = I18N_UI.checkQc[l];
    });
  }

  function applyLang(lang) {
    currentLang = lang;
    document.body.dataset.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}

    document.querySelectorAll('.lang-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === lang);
    });

    // Teleport live blanks & update teacher answers & select options
    Object.values(blankRegistry).forEach(entry => {
      if (lang === 'zh' && entry.zhSlot) {
        entry.zhSlot.appendChild(entry.wrap);
      } else if (entry.enAnchor && entry.enAnchor.parentNode) {
        entry.enAnchor.parentNode.insertBefore(entry.wrap, entry.enAnchor.nextSibling);
      }

      if (entry.tAns) {
        entry.tAns.textContent = (lang === 'zh') ? entry.zhAnsText : entry.enAnsText;
      }

      const corrEl = entry.wrap.querySelector('.inline-correction');
      if (corrEl) {
        const corrText = lang === 'zh'
          ? entry.zhAnsText
          : (lang === 'bi' && entry.zhAnsText !== entry.enAnsText)
            ? `${entry.enAnsText} / ${entry.zhAnsText}`
            : entry.enAnsText;
        corrEl.textContent = `(${corrText})`;
      }

      if (entry.field.tagName === 'SELECT') {
        Array.from(entry.field.options).forEach(opt => {
          const raw = opt.dataset.enOpt || opt.textContent.trim();
          if (raw === '--' || raw === '') return;
          const info = getAnsInfo(raw);
          if (!info) return;
          if (lang === 'en') opt.textContent = raw;
          else if (lang === 'zh') opt.textContent = info.zh;
          else opt.textContent = `${raw} (${info.zh})`;
        });
      }
    });

    // Translate SVG <text> nodes
    svgTexts.forEach(t => {
      const en = t.dataset.enSvg;
      if (!en) return;
      const zh = I18N_SVG[en];
      if (lang === 'en') t.textContent = en;
      else if (lang === 'zh') t.textContent = zh;
      else t.textContent = zh; // keep SVG crisp without overflow in bilingual mode
    });

    updateToolbarLabels();
    syncMirrors();
    updateScorePill();
    updateBlockPills();
    document.dispatchEvent(new CustomEvent('ws-lang-change', { detail: { lang } }));
  }

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
  });

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      document.body.classList.toggle('dark');
      const dark = document.body.classList.contains('dark');
      try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (_) {}
      updateToolbarLabels();
    });
  }

  // ---------------------------------------------------------------------------
  // 3. WORKSHEET PERSISTENCE, FRAGMENTED GRADING & CONTROLS
  // ---------------------------------------------------------------------------
  const chapterKey = document.body.dataset.chapter;
  const scoreDisplay = document.getElementById('score-display');
  const blockTrackers = [];

  function countFilled(list) {
    return (list || fields).filter(f => f.value.trim() !== '').length;
  }

  function getGradedStats(list) {
    const arr = list || fields;
    let correct = 0;
    let checked = 0;
    arr.forEach(f => {
      if (f.classList.contains('correct')) {
        correct++;
        checked++;
      } else if (f.classList.contains('wrong')) {
        checked++;
      }
    });
    return { correct, checked, filled: countFilled(arr), total: arr.length };
  }

  function setPillTone(el, checked, correct) {
    if (!el) return;
    el.classList.remove('pill-good', 'pill-mid', 'pill-low');
    if (checked <= 0) return;
    const acc = correct / checked;
    if (acc >= 0.8) el.classList.add('pill-good');
    else if (acc >= 0.5) el.classList.add('pill-mid');
    else el.classList.add('pill-low');
  }

  function updateScorePill() {
    if (!scoreDisplay || !chapterKey) return;
    const st = getGradedStats(fields);
    setPillTone(scoreDisplay, st.checked, st.correct);
    if (st.checked > 0) {
      const acc = Math.round((st.correct / st.checked) * 100);
      const scoreLbl = (I18N_UI.score && I18N_UI.score[currentLang]) || 'Acc';
      const progLbl = (I18N_UI.progress && I18N_UI.progress[currentLang]) || 'Done';
      scoreDisplay.textContent = `✓ ${scoreLbl} ${st.correct}/${st.checked} (${acc}%) · ${progLbl} ${st.filled}/${st.total}`;
    } else {
      const blkLbl = (I18N_UI.blanks && I18N_UI.blanks[currentLang]) || 'Done';
      scoreDisplay.textContent = `${blkLbl}: ${st.filled} / ${st.total}`;
    }
  }

  function updateBlockPills() {
    blockTrackers.forEach(tr => {
      const st = getGradedStats(tr.fields);
      setPillTone(tr.pill, st.checked, st.correct);
      if (st.checked > 0) {
        const acc = Math.round((st.correct / st.checked) * 100);
        tr.pill.textContent = `✓ ${st.correct}/${st.checked} (${acc}%)`;
        tr.pill.style.display = '';
      } else if (st.filled > 0) {
        tr.pill.textContent = `${st.filled}/${st.total}`;
        tr.pill.style.display = '';
      } else {
        tr.pill.textContent = `0/${st.total}`;
        tr.pill.style.display = '';
      }
    });
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById('ws-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ws-toast';
      el.className = 'ws-toast no-print';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  if (!chapterKey) {
    applyLang(currentLang);
    return;
  }

  const STORE_KEY = 'hkdse_b4_ws_data_' + chapterKey;
  const nameEl = document.getElementById('meta-name');
  const classEl = document.getElementById('meta-class');
  const dateEl = document.getElementById('meta-date');

  function updateSummary(filledCount, scoreVal, checkedVal) {
    try {
      const summary = JSON.parse(localStorage.getItem(SUMMARY_KEY) || '{}');
      const prev = summary[chapterKey] || {};
      const nextScore = scoreVal === null ? undefined : (scoreVal !== undefined ? scoreVal : prev.score);
      const nextChecked = checkedVal === null ? 0 : (checkedVal !== undefined ? checkedVal : prev.checked);
      summary[chapterKey] = {
        total: fields.length,
        filled: filledCount,
        checked: nextChecked,
        score: nextScore,
        updated: new Date().toISOString().slice(0, 10)
      };
      localStorage.setItem(SUMMARY_KEY, JSON.stringify(summary));
    } catch (_) {}
  }

  const SUP_MAP = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+'};
  const SUB_MAP = {'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','ₐ':'a','ₑ':'e','ₕ':'h','ᵢ':'i','ⱼ':'j','ₖ':'k','ₗ':'l','ₘ':'m','ₙ':'n','ₒ':'o','ₚ':'p','ᵣ':'r','ₛ':'s','ₜ':'t','ᵤ':'u','ᵥ':'v','ₓ':'x'};

  function norm(s) {
    return String(s || '')
      .trim()
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, m => '^' + m.replace(/./g, ch => SUP_MAP[ch] || ch))
      .replace(/[₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]/g, ch => SUB_MAP[ch] || ch)
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/½/g, '1/2')
      .replace(/ϵ/g, 'ε')
      .replace(/[×✕]/g, '*')
      .replace(/[−–—]/g, '-')
      .replace(/Ω/g, 'ohm')
      .replace(/\.+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function loadSaved() {
    let data = {};
    try { data = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) {}
    fields.forEach(f => {
      if (data[f.dataset.id] === undefined) return;
      const savedVal = data[f.dataset.id];
      f.value = savedVal;
      // Backward-compat: migrate legacy saved bilingual/Chinese dropdown labels (e.g. "Possible (可能)") back to locked option.value
      if (f.tagName === 'SELECT' && savedVal && f.value !== savedVal) {
        const target = norm(savedVal);
        const matchOpt = Array.from(f.options).find(opt => {
          const en = opt.dataset.enOpt || opt.value;
          const info = getAnsInfo(en);
          if (norm(opt.value) === target || norm(en) === target) return true;
          if (info && (norm(info.zh) === target || norm(`${en} (${info.zh})`) === target)) return true;
          return false;
        });
        if (matchOpt) f.value = matchOpt.value;
      }
    });
    if (nameEl && data._name) nameEl.value = data._name;
    if (classEl && data._class) classEl.value = data._class;
    if (dateEl) dateEl.value = data._date || new Date().toISOString().slice(0, 10);
    updateSummary(countFilled(), undefined, undefined);
  }

  function saveAll(scoreVal, checkedVal) {
    const data = {
      _name: nameEl ? nameEl.value : '',
      _class: classEl ? classEl.value : '',
      _date: dateEl ? dateEl.value : ''
    };
    fields.forEach(f => { data[f.dataset.id] = f.value; });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (_) {}
    const filledNow = countFilled();
    updateSummary(filledNow, scoreVal, checkedVal);
    if (filledNow > 0 || (checkedVal && checkedVal > 0)) {
      if (window.STUDY && window.STUDY.recordWS) {
        window.STUDY.recordWS(filledNow, fields.length, scoreVal, checkedVal);
      } else {
        window.__STUDY_Q__ = window.__STUDY_Q__ || [];
        window.__STUDY_Q__.push(['recordWS', filledNow, fields.length, scoreVal, checkedVal]);
      }
    }
  }

  loadSaved();

  function clearFieldGrade(f) {
    f.classList.remove('correct', 'wrong');
    const old = f.parentElement && f.parentElement.querySelector('.inline-correction');
    if (old) old.remove();
  }

  function gradeOneField(f) {
    const userVal = norm(f.value);
    clearFieldGrade(f);
    // Fragmented check-in: leave untouched empty blanks clean (no red penalty or answer spoiler)
    if (userVal === '') return null;

    const rawList = (f.dataset.ans || '').split('|');
    const accepted = rawList.map(norm);

    rawList.forEach(item => {
      const info = getAnsInfo(item);
      if (info) {
        accepted.push(norm(info.zh));
        (info.accept || []).forEach(a => accepted.push(norm(a)));
      }
    });

    const userCompact = userVal.replace(/[\s_]+/g, '');
    const ok = accepted.some(a =>
      a === userVal || a.replace(/[\s_]+/g, '') === userCompact
    );

    if (ok) {
      f.classList.add('correct');
      return true;
    } else {
      f.classList.add('wrong');
      const entry = blankRegistry[f.dataset.id];
      const corrText = currentLang === 'zh'
        ? entry.zhAnsText
        : (currentLang === 'bi' && entry.zhAnsText !== entry.enAnsText)
          ? `${entry.enAnsText} / ${entry.zhAnsText}`
          : entry.enAnsText;
      const span = document.createElement('span');
      span.className = 'inline-correction';
      span.textContent = `(${corrText})`;
      f.parentElement.appendChild(span);
      return false;
    }
  }

  function checkFieldList(targetFields, isWholePage) {
    const filledTargets = targetFields.filter(f => f.value.trim() !== '');
    if (filledTargets.length === 0) {
      const tipKey = isWholePage ? 'emptyTip' : 'emptyScopeTip';
      const msg = (I18N_UI[tipKey] && I18N_UI[tipKey][currentLang]) || 'Fill in at least one blank first!';
      showToast(msg);
      return;
    }
    targetFields.forEach(f => gradeOneField(f));
    const st = getGradedStats(fields);
    updateScorePill();
    updateBlockPills();
    saveAll(st.correct, st.checked);
  }

  // Inject fragmented mini check-in buttons into every Section & Quick Check that contains blanks
  function injectFragmentedControls() {
    document.querySelectorAll('.section-block').forEach(sec => {
      const banner = sec.querySelector('.sec-banner');
      if (!banner) return;
      const secFields = Array.from(sec.querySelectorAll('input.blank, select.blank-select'));
      if (secFields.length === 0) return;

      const group = document.createElement('div');
      group.className = 'mini-check-group no-print';
      const pill = document.createElement('span');
      pill.className = 'mini-score-pill';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-check-btn';
      btn.dataset.checkKind = 'sec';
      btn.addEventListener('click', () => checkFieldList(secFields, false));

      group.appendChild(pill);
      group.appendChild(btn);
      banner.appendChild(group);
      blockTrackers.push({ fields: secFields, pill });
    });

    document.querySelectorAll('.quick-check').forEach(qc => {
      const header = qc.querySelector('.qc-header');
      if (!header) return;
      const qcFields = Array.from(qc.querySelectorAll('input.blank, select.blank-select'));
      if (qcFields.length === 0) return;

      // Group existing right-side header buttons (e.g. Show Model Steps) with mini check controls
      const actions = document.createElement('div');
      actions.className = 'qc-actions no-print';
      const existingButtons = Array.from(header.children).filter(el => !el.classList.contains('qc-badge'));

      const group = document.createElement('div');
      group.className = 'mini-check-group no-print';
      const pill = document.createElement('span');
      pill.className = 'mini-score-pill';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-check-btn';
      btn.dataset.checkKind = 'qc';
      btn.addEventListener('click', () => checkFieldList(qcFields, false));

      group.appendChild(pill);
      group.appendChild(btn);
      actions.appendChild(group);
      existingButtons.forEach(b => actions.appendChild(b));
      header.appendChild(actions);
      blockTrackers.push({ fields: qcFields, pill });
    });
  }

  injectFragmentedControls();

  fields.forEach(f => {
    const ev = f.tagName === 'SELECT' ? 'change' : 'input';
    f.addEventListener(ev, () => {
      clearFieldGrade(f);
      const st = getGradedStats(fields);
      updateScorePill();
      updateBlockPills();
      syncMirrors();
      saveAll(st.checked > 0 ? st.correct : null, st.checked);
    });
    if (f.tagName === 'INPUT') {
      f.addEventListener('keydown', e => {
        if (e.key === 'Enter' && f.value.trim() !== '') {
          e.preventDefault();
          gradeOneField(f);
          const st = getGradedStats(fields);
          updateScorePill();
          updateBlockPills();
          saveAll(st.correct, st.checked);
        }
      });
    }
  });

  [nameEl, classEl, dateEl].forEach(el => {
    if (el) el.addEventListener('input', () => saveAll(undefined, undefined));
  });

  function checkAll() {
    checkFieldList(fields, true);
  }

  const checkBtn = document.getElementById('btn-check-all');
  if (checkBtn) checkBtn.addEventListener('click', checkAll);

  const teacherBtn = document.getElementById('btn-teacher-mode');
  if (teacherBtn) {
    teacherBtn.addEventListener('click', () => {
      const active = document.body.classList.toggle('teacher-mode');
      teacherBtn.classList.toggle('btn-teacher-active', active);
      updateToolbarLabels();
      syncMirrors();
    });
  }

  const resetBtn = document.getElementById('btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      fields.forEach(f => {
        f.value = '';
        clearFieldGrade(f);
      });
      updateScorePill();
      updateBlockPills();
      syncMirrors();
      saveAll(null, null);
    });
  }

  const printBtn = document.getElementById('btn-print');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  document.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const el = document.getElementById(btn.dataset.toggle);
      if (el) el.classList.toggle('hidden');
    });
  });

  // Multi-canvas drawing pad
  document.querySelectorAll('.canvas-shell').forEach(shell => {
    const canvas = shell.querySelector('canvas.draw-pad');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let drawing = false;
    let penColor = '#0f172a';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: (cx - rect.left) * sx, y: (cy - rect.top) * sy };
    }

    function start(e) { e.preventDefault(); drawing = true; const p = getPos(e); ctx.strokeStyle = penColor; ctx.beginPath(); ctx.moveTo(p.x, p.y); }
    function move(e) { if (!drawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    function stop() { drawing = false; }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', stop);

    shell.querySelectorAll('.pen-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        penColor = dot.dataset.color;
        shell.querySelectorAll('.pen-dot').forEach(d => d.classList.toggle('active', d === dot));
      });
    });

    const clearBtn = shell.querySelector('.btn-canvas-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => ctx.clearRect(0, 0, canvas.width, canvas.height));
  });

  // Apply initial language
  applyLang(currentLang);
})();

/* === PHYQUESTIONBANK_BRIDGE === */
(function () {
  var QB_MAP = {"b1ch1":{"book":"heat","ch":"ch01","total":38,"cn":"温度与温度计"},"b1ch2":{"book":"heat","ch":"ch02","total":73,"cn":"热传递：传导、对流与辐射"},"b1ch3":{"book":"heat","ch":"ch03","total":97,"cn":"热量与比热容"},"b1ch4":{"book":"heat","ch":"ch04","total":106,"cn":"潜热与物态变化"},"b1ch5":{"book":"heat","ch":"ch05","total":96,"cn":"气体与理想气体定律"},"b2ch1":{"book":"force","ch":"ch01","total":59,"cn":"运动学基础：距离、位移、速率与速度"},"b2ch2":{"book":"force","ch":"ch02","total":109,"cn":"加速度与运动图像（含自由落体）"},"b2ch3":{"book":"force","ch":"ch03","total":81,"cn":"力与运动 I：牛顿运动定律与摩擦力"},"b2ch4":{"book":"force","ch":"ch04","total":113,"cn":"力与运动 II：力的分解与斜面"},"b2ch5":{"book":"force","ch":"ch05","total":61,"cn":"力矩与物体平衡"},"b2ch6":{"book":"force","ch":"ch06","total":96,"cn":"功、能量与功率"},"b2ch7":{"book":"force","ch":"ch07","total":125,"cn":"动量、冲量与碰撞"},"b2ch8":{"book":"force","ch":"ch08","total":84,"cn":"抛体运动"},"b2ch9":{"book":"force","ch":"ch09","total":77,"cn":"圆周运动"},"b2ch10":{"book":"force","ch":"ch10","total":68,"cn":"万有引力与卫星运动"},"b3ach1":{"book":"wavelight","ch":"ch01","total":83,"cn":"光的反射：平面镜与像"},"b3ach2":{"book":"wavelight","ch":"ch02","total":124,"cn":"光的折射：折射率与全反射"},"b3ach3":{"book":"wavelight","ch":"ch03","total":98,"cn":"透镜与成像"},"b3bch4":{"book":"wavelight","ch":"ch04","total":89,"cn":"波动（一）：波的传播与图像"},"b3bch5":{"book":"wavelight","ch":"ch05","total":109,"cn":"波动（二）：驻波、水波与弦"},"b3bch6":{"book":"wavelight","ch":"ch06","total":100,"cn":"光的波动性：干涉与衍射"},"b3bch7":{"book":"wavelight","ch":"ch07","total":102,"cn":"声波与噪声"},"ch1":{"book":"em","ch":"ch01","total":131,"cn":"静电学：电荷与电场"},"ch2":{"book":"em","ch":"ch02","total":105,"cn":"电流、电阻与电路"},"ch3":{"book":"em","ch":"ch03","total":61,"cn":"电动势、内阻与电路分析"},"ch4":{"book":"em","ch":"ch04","total":107,"cn":"电功率与家庭用电"},"ch5":{"book":"em","ch":"ch05","total":67,"cn":"电流的磁场"},"ch6":{"book":"em","ch":"ch06","total":89,"cn":"磁场对电流与运动电荷的作用力"},"ch7":{"book":"em","ch":"ch07","total":121,"cn":"电磁感应"},"ch8":{"book":"em","ch":"ch08","total":81,"cn":"变压器与电力输送"},"b5ch1":{"book":"nuclear","ch":"ch01","total":70,"cn":"原子模型与放射线的探测"},"b5ch2":{"book":"nuclear","ch":"ch02","total":109,"cn":"放射性衰变与半衰期"},"b5ch3":{"book":"nuclear","ch":"ch03","total":67,"cn":"核能与质能等价"},"e1ch1":{"book":"e1","ch":"ch01","total":55,"cn":"天文学简论"},"e1ch2":{"book":"e1","ch":"ch02","total":77,"cn":"天体在重力下的运动"},"e1ch3":{"book":"e1","ch":"ch03","total":75,"cn":"恒星和宇宙"},"e2ch1":{"book":"e2","ch":"ch01","total":73,"cn":"光电效应"},"e2ch2":{"book":"e2","ch":"ch02","total":107,"cn":"玻尔原子模型与能级"},"e2ch3":{"book":"e2","ch":"ch03","total":69,"cn":"纳米科技与电子显微镜"},"e3ch1":{"book":"e3","ch":"ch01","total":45,"cn":"家居用电与能源效益"},"e3ch2":{"book":"e3","ch":"ch02","total":35,"cn":"照明与光度量"},"e3ch3":{"book":"e3","ch":"ch03","total":67,"cn":"建筑与运输中的能量传递"},"e3ch4":{"book":"e3","ch":"ch04","total":60,"cn":"发电与可再生能源"},"e4ch1":{"book":"e4","ch":"ch01","total":67,"cn":"人类视觉和光纤内窥镜"},"e4ch2":{"book":"e4","ch":"ch02","total":61,"cn":"人类听觉和超声波扫描"},"e4ch3":{"book":"e4","ch":"ch03","total":60,"cn":"致电离辐射医学影像学"}};
  var navLinks = document.querySelector('.toolbar .nav-links');
  var actions = document.querySelector('.toolbar .toolbar-actions');
  var chKey = document.body.dataset.chapter;

  // 1. Add link back to Unified Portal on every worksheet page & worksheet hub
  if (navLinks && !navLinks.querySelector('.qb-portal-link')) {
    var homeA = document.createElement('a');
    homeA.className = 'nav-link qb-portal-link';
    homeA.href = '../index.html';
    homeA.textContent = '🏠 总控台';
    homeA.title = '返回 HKDSE 物理工作纸 × 题库一体化总控台';
    navLinks.prepend(homeA);
  }

  // 2. On an individual worksheet chapter page -> direct jump to matching Question Bank chapter
  if (chKey && QB_MAP[chKey]) {
    var m = QB_MAP[chKey];
    var qbHref = '../books/' + m.book + '/' + m.ch + '.html';
    if (actions && !actions.querySelector('.qb-jump-btn')) {
      var btn = document.createElement('a');
      btn.className = 'btn qb-jump-btn';
      btn.href = qbHref;
      btn.innerHTML = '🎯 本章题库 <small>(' + m.total + '题)</small>';
      btn.title = '前往《' + m.cn + '》配套题库刷题';
      actions.appendChild(btn);
    }
    // Also add a convenient bottom callout card at the end of the worksheet
    var sheet = document.querySelector('article.sheet');
    if (sheet && !sheet.querySelector('.qb-footer-cta')) {
      var cta = document.createElement('div');
      cta.className = 'qb-footer-cta no-print';
      cta.innerHTML =
        '<div><strong>🎯 学完本章工作纸了？趁热打铁刷题巩固！</strong>' +
        '<span>本章《' + m.cn + '》配套牛津题库共收录 ' + m.total + ' 道中英对照题目（含解析与答案）。</span></div>' +
        '<a class="btn btn-primary" href="' + qbHref + '">前往本章题库 →</a>';
      var footer = sheet.querySelector('footer.ws-footer');
      if (footer) sheet.insertBefore(cta, footer);
      else sheet.appendChild(cta);
    }
  }

  // 3. On worksheets/index.html (Worksheet Hub) -> add quick "刷本章题" badge on each chapter card + top link to Question Bank
  if (!chKey) {
    if (actions && !actions.querySelector('.qb-jump-btn')) {
      var repTop = document.createElement('a');
      repTop.className = 'btn';
      repTop.href = '../report.html';
      repTop.textContent = '📊 学习日报 / 周报';
      actions.appendChild(repTop);
      var qbTop = document.createElement('a');
      qbTop.className = 'btn qb-jump-btn';
      qbTop.href = '../index.html';
      qbTop.textContent = '🎯 切换到题库总览';
      actions.appendChild(qbTop);
    }
    document.querySelectorAll('.hub-card[data-ch]').forEach(function (card) {
      var k = card.dataset.ch;
      var m = QB_MAP[k];
      if (!m || card.querySelector('.qb-card-jump')) return;
      var foot = document.createElement('div');
      foot.className = 'qb-card-foot';
      var tip = document.createElement('span');
      tip.textContent = '📝 点击卡片进入互动工作纸';
      var link = document.createElement('button');
      link.type = 'button';
      link.className = 'qb-card-jump';
      link.textContent = '🎯 刷本章题 (' + m.total + '题) →';
      link.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        location.href = '../books/' + m.book + '/' + m.ch + '.html';
      });
      foot.appendChild(tip);
      foot.appendChild(link);
      card.appendChild(foot);
    });
  }

  // 4. Load unified Study Tracker on all worksheet pages
  if (!window.STUDY) {
    var ts = document.createElement('script');
    ts.src = '../assets/tracker.js';
    document.head.appendChild(ts);
  }
})();
