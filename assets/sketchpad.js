// HKDSE 物理 · 矢量草稿板 v2（全站 46 章工作纸画板 × 3,911 道题库通用）
// 支持：矢量笔画撤回/重做(80步+清空可撤回)、三色笔、透明图层橡皮、三档粗细、
//       HiDPI 高清渲染+轻点圆点、四款背景纸(空白/方格/横线/坐标)、加高与全屏等比书写、
//       iPad 仅手写笔防误触、自动保存笔迹与文字草稿、高清带水印 PNG 导出
(function () {
  'use strict';
  if (window.PhySketchpad && window.PhySketchpad._v === 2) return;

  var DATA_KEY = 'cindy.phy.pad.v1';
  var PREF_KEY = 'cindy.phy.pad.prefs.v1';
  var MAX_STEPS = 80;
  var LOGICAL_W = 800; // 统一逻辑宽度基准，等比缩放防拉伸变形
  var HEIGHTS = [190, 340, 520];
  var COLORS = [
    { id: 'blk', hex: '#0f172a', label: '黑（主算式）' },
    { id: 'red', hex: '#dc2626', label: '红（标受力/负号/避坑）' },
    { id: 'blu', hex: '#2563eb', label: '蓝（辅助线/法线/磁场）' }
  ];
  var SIZES = [
    { id: 's', label: '细', pen: 1.8, era: 12 },
    { id: 'm', label: '中', pen: 3.0, era: 20 },
    { id: 'l', label: '粗', pen: 5.0, era: 32 }
  ];
  var PAPERS = [
    { id: 'blank', label: '空白' },
    { id: 'grid', label: '方格' },
    { id: 'lined', label: '横线' },
    { id: 'axis', label: '坐标' }
  ];

  // ---------- 本地存储 ----------
  function loadStore() {
    try {
      var o = JSON.parse(localStorage.getItem(DATA_KEY) || '{}');
      return (o && typeof o === 'object') ? o : {};
    } catch (_) { return {}; }
  }
  function saveStore(obj) {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(obj));
    } catch (_) {
      // 容量不足时自动清理最旧的 20% 笔迹记录，确保新笔迹能保存
      try {
        var keys = Object.keys(obj).sort(function (a, b) {
          return ((obj[a] && obj[a].t) || 0) - ((obj[b] && obj[b].t) || 0);
        });
        var drop = Math.max(1, Math.ceil(keys.length * 0.2));
        for (var i = 0; i < drop; i++) delete obj[keys[i]];
        localStorage.setItem(DATA_KEY, JSON.stringify(obj));
      } catch (_2) {}
    }
  }
  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return Object.assign({ penOnly: false, color: '#0f172a', size: 'm' }, p || {});
    } catch (_) { return { penOnly: false, color: '#0f172a', size: 'm' }; }
  }
  function savePrefs(p) {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (_) {}
  }

  var globalPrefs = loadPrefs();
  var activeInstance = null;
  var allInstances = new Set();

  function hasSavedContent(padId) {
    if (!padId) return false;
    var rec = loadStore()[padId];
    if (!rec) return false;
    if (rec.note && String(rec.note).trim() !== '') return true;
    var ops = Array.isArray(rec.ops) ? rec.ops : [];
    var idx = typeof rec.idx === 'number' ? rec.idx : ops.length;
    var lastClear = -1;
    for (var i = 0; i < idx && i < ops.length; i++) {
      if (ops[i] && ops[i].t === 'clear') lastClear = i;
    }
    for (var j = lastClear + 1; j < idx && j < ops.length; j++) {
      if (ops[j] && ops[j].t === 'pen' && ops[j].p && ops[j].p.length) return true;
    }
    return false;
  }

  // ---------- 注入样式（自适应工作纸与题库页，含暗色主题兼容） ----------
  function injectStyles() {
    if (document.getElementById('phy-sp-style')) return;
    var st = document.createElement('style');
    st.id = 'phy-sp-style';
    st.textContent =
      '.psp-wrap{border:1px solid #cbd5e1;border-radius:12px;background:#fff;overflow:hidden;box-shadow:0 2px 10px -6px rgba(15,23,42,.15);font-family:"Microsoft YaHei","PingFang SC",-apple-system,sans-serif;margin:8px 0}' +
      'body.dark .psp-wrap{border-color:#334155;background:#1e293b}' +
      '.psp-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;user-select:none}' +
      'body.dark .psp-bar{background:#0f172a;border-bottom-color:#334155;color:#cbd5e1}' +
      '.psp-grp{display:inline-flex;align-items:center;gap:4px;padding-right:6px;border-right:1px solid #e2e8f0}' +
      'body.dark .psp-grp{border-right-color:#334155}' +
      '.psp-grp:last-child{border-right:0;padding-right:0}' +
      '.psp-dot{width:20px;height:20px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;transition:transform .12s,box-shadow .12s}' +
      '.psp-dot:hover{transform:scale(1.1)}' +
      '.psp-dot.on{border-color:#fff;box-shadow:0 0 0 2px #2563eb;transform:scale(1.08)}' +
      '.psp-btn{border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:7px;padding:3px 8px;font-size:12px;line-height:1.4;cursor:pointer;transition:.12s;font-family:inherit;white-space:nowrap}' +
      'body.dark .psp-btn{border-color:#475569;background:#1e293b;color:#e2e8f0}' +
      '.psp-btn:hover:not(:disabled){border-color:#60a5fa;color:#1d4ed8;background:#eff6ff}' +
      'body.dark .psp-btn:hover:not(:disabled){border-color:#60a5fa;color:#93c5fd;background:#1e3a8a}' +
      '.psp-btn.on{background:#1d4ed8;border-color:#1d4ed8;color:#fff;font-weight:600}' +
      '.psp-btn.warn{color:#b91c1c;border-color:#fecaca;background:#fff5f5}' +
      '.psp-btn.warn:hover:not(:disabled){background:#fee2e2;color:#991b1b;border-color:#f87171}' +
      '.psp-btn:disabled{opacity:.4;cursor:default}' +
      '.psp-stage{position:relative;width:100%;background:#ffffff;overflow:hidden;touch-action:none}' +
      '.psp-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}' +
      '.psp-stage.era canvas{cursor:cell}' +
      '.psp-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:5px 10px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b}' +
      'body.dark .psp-foot{background:#0f172a;border-top-color:#334155;color:#94a3b8}' +
      '.psp-note{width:100%;border:0;border-top:1px dashed #e2e8f0;padding:7px 10px;font-size:13px;font-family:inherit;color:#1e293b;background:#fcfdfe;outline:none;resize:vertical;min-height:36px}' +
      'body.dark .psp-note{background:#162032;color:#e2e8f0;border-top-color:#334155}' +
      '.psp-fs{position:fixed;inset:0;z-index:9990;background:rgba(15,23,42,.82);backdrop-filter:blur(4px);display:flex;flex-direction:column;padding:10px}' +
      '.psp-fs-card{flex:1;min-height:0;display:flex;flex-direction:column;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.45)}' +
      '.psp-fs-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;background:#0f172a;color:#fff;font-size:13.5px}' +
      '.psp-fs-acts{display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
      '.psp-fs-seg{display:inline-flex;background:rgba(255,255,255,.12);border-radius:8px;padding:2px;gap:2px}' +
      '.psp-fs-seg button{border:0;background:transparent;color:#cbd5e1;border-radius:6px;padding:3px 9px;font-size:12px;cursor:pointer;font-family:inherit;white-space:nowrap}' +
      '.psp-fs-seg button:hover{color:#fff}' +
      '.psp-fs-seg button.on{background:#2563eb;color:#fff;font-weight:600}' +
      '.psp-fs-body{flex:1;min-height:0;display:flex;overflow:hidden;background:#f8fafc}' +
      '.psp-fs-body.mode-side{flex-direction:row}' +
      '.psp-fs-body.mode-stack{flex-direction:column}' +
      '.psp-fs-body.mode-full .psp-fs-ref,.psp-fs-body.mode-full .psp-fs-resizer{display:none}' +
      '.psp-fs-ref{flex:0 0 42%;min-width:0;min-height:0;overflow:auto;background:#fff;padding:14px 18px 24px;color:#0f172a;line-height:1.7}' +
      '.psp-fs-body.mode-stack .psp-fs-ref{flex:0 0 38%;border-bottom:1px solid #cbd5e1}' +
      '.psp-fs-ref-tag{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;color:#1d4ed8;background:#eff6ff;border:1px solid #bfdbfe;border-radius:999px;padding:2px 10px;margin-bottom:10px}' +
      '.psp-fs-ref .qbody{padding:0!important}' +
      '.psp-fs-ref .opt{pointer-events:none;cursor:default}' +
      '.psp-fs-ref img.fig{max-width:100%!important;height:auto!important}' +
      '.psp-fs-ref svg{max-width:100%;height:auto}' +
      '.psp-fs-resizer{flex:0 0 8px;background:#e2e8f0;position:relative;touch-action:none;user-select:none;transition:background .12s}' +
      '.psp-fs-resizer:hover,.psp-fs-resizer.drag{background:#93c5fd}' +
      '.psp-fs-body.mode-side .psp-fs-resizer{cursor:col-resize}' +
      '.psp-fs-body.mode-stack .psp-fs-resizer{cursor:row-resize}' +
      '.psp-fs-resizer::after{content:"";position:absolute;inset:0;margin:auto;background:#64748b;border-radius:99px}' +
      '.psp-fs-body.mode-side .psp-fs-resizer::after{width:3px;height:36px}' +
      '.psp-fs-body.mode-stack .psp-fs-resizer::after{height:3px;width:42px}' +
      '.psp-fs-draw{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:#fff}' +
      '.psp-fs-stage{flex:1;min-height:0;position:relative;background:#fff;touch-action:none}' +
      '.psp-fs-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}' +
      '.psp-fs-stage.era canvas{cursor:cell}' +
      '@media(max-width:640px){.psp-fs{padding:4px}.psp-fs-ref{padding:10px 12px 16px}}' +
      '.psp-dot-badge{display:inline-block;width:7px;height:7px;border-radius:50%;background:#2563eb;margin-left:5px;vertical-align:1px}' +
      '@media print{.psp-bar,.psp-foot,.psp-note{display:none!important}.psp-wrap{border:1px solid #cbd5e1;box-shadow:none}}';
    document.head.appendChild(st);
  }

  // ---------- 绘制背景纸（独立于笔迹图层，橡皮永不擦伤底纹） ----------
  function drawPaper(ctx, paperId, w, h, scale) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (paperId === 'grid') {
      var step = 24 * scale;
      ctx.strokeStyle = '#e5edf7';
      ctx.lineWidth = Math.max(1, 0.8 * scale);
      ctx.beginPath();
      for (var x = step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (var y = step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
    } else if (paperId === 'lined') {
      var lstep = 28 * scale;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1, 0.85 * scale);
      ctx.beginPath();
      for (var ly = lstep; ly < h; ly += lstep) { ctx.moveTo(0, ly); ctx.lineTo(w, ly); }
      ctx.stroke();
    } else if (paperId === 'axis') {
      var astep = 24 * scale;
      ctx.strokeStyle = '#eef3fa';
      ctx.lineWidth = Math.max(1, 0.75 * scale);
      ctx.beginPath();
      for (var ax = astep; ax < w; ax += astep) { ctx.moveTo(ax, 0); ctx.lineTo(ax, h); }
      for (var ay = astep; ay < h; ay += astep) { ctx.moveTo(0, ay); ctx.lineTo(w, ay); }
      ctx.stroke();

      var cx = Math.round(w * 0.5);
      var cy = Math.round(h * 0.5);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(1.2, 1.3 * scale);
      ctx.beginPath();
      // x-axis
      ctx.moveTo(14 * scale, cy); ctx.lineTo(w - 14 * scale, cy);
      ctx.lineTo(w - 22 * scale, cy - 5 * scale); ctx.moveTo(w - 14 * scale, cy); ctx.lineTo(w - 22 * scale, cy + 5 * scale);
      // y-axis
      ctx.moveTo(cx, h - 14 * scale); ctx.lineTo(cx, 14 * scale);
      ctx.lineTo(cx - 5 * scale, 22 * scale); ctx.moveTo(cx, 14 * scale); ctx.lineTo(cx + 5 * scale, 22 * scale);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = 'italic 600 ' + Math.round(13 * scale) + 'px Georgia, serif';
      ctx.fillText('x', w - 22 * scale, cy + 16 * scale);
      ctx.fillText('y', cx + 8 * scale, 22 * scale);
      ctx.fillText('O', cx - 15 * scale, cy + 15 * scale);
    }
    ctx.restore();
  }

  // ---------- 渲染单个矢量笔画（平滑贝塞尔 + 轻点圆点） ----------
  function drawOp(ctx, op, scale) {
    if (!op || !op.p || !op.p.length) return;
    var pts = op.p;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (op.t === 'era') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.fillStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = op.c || '#0f172a';
      ctx.fillStyle = op.c || '#0f172a';
    }
    var lw = (op.w || 3) * scale;
    ctx.lineWidth = lw;

    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0][0] * scale, pts[0][1] * scale, Math.max(1.1, lw * 0.52), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(pts[0][0] * scale, pts[0][1] * scale);
    if (pts.length === 2) {
      ctx.lineTo(pts[1][0] * scale, pts[1][1] * scale);
    } else {
      for (var i = 1; i < pts.length - 1; i++) {
        var mx = (pts[i][0] + pts[i + 1][0]) * 0.5 * scale;
        var my = (pts[i][1] + pts[i + 1][1]) * 0.5 * scale;
        ctx.quadraticCurveTo(pts[i][0] * scale, pts[i][1] * scale, mx, my);
      }
      var last = pts[pts.length - 1];
      ctx.lineTo(last[0] * scale, last[1] * scale);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---------- 合成整张画布（底纹 + 透明笔迹离屏层） ----------
  function renderComposite(targetCanvas, inkCanvas, paperId, ops, idx, cssW, cssH, dpr) {
    var pw = Math.max(1, Math.round(cssW * dpr));
    var ph = Math.max(1, Math.round(cssH * dpr));
    if (targetCanvas.width !== pw || targetCanvas.height !== ph) {
      targetCanvas.width = pw;
      targetCanvas.height = ph;
    }
    if (inkCanvas.width !== pw || inkCanvas.height !== ph) {
      inkCanvas.width = pw;
      inkCanvas.height = ph;
    }
    // 等比缩放因子：严格按 cssW / LOGICAL_W 计算（X 与 Y 同比例，图形永不拉伸变形！）
    var scale = (cssW / LOGICAL_W) * dpr;

    var ctx = targetCanvas.getContext('2d');
    drawPaper(ctx, paperId, pw, ph, scale);

    var ictx = inkCanvas.getContext('2d');
    ictx.clearRect(0, 0, pw, ph);
    var start = 0;
    for (var i = 0; i < idx && i < ops.length; i++) {
      if (ops[i] && ops[i].t === 'clear') start = i + 1;
    }
    for (var j = start; j < idx && j < ops.length; j++) {
      drawOp(ictx, ops[j], scale);
    }
    ctx.drawImage(inkCanvas, 0, 0);
  }

  // ---------- 全局快捷键（仅作用于当前活跃草稿板） ----------
  document.addEventListener('keydown', function (e) {
    if (!activeInstance) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    var ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) activeInstance.redo();
      else activeInstance.undo();
    } else if (ctrl && (e.key === 'y' || e.key === 'Y')) {
      e.preventDefault();
      activeInstance.redo();
    } else if (e.key === 'Escape' && activeInstance.isFullscreen()) {
      e.preventDefault();
      activeInstance.closeFullscreen();
    }
  });

  // ---------- 实例化一个矢量草稿板 ----------
  function createPad(opts) {
    injectStyles();
    opts = opts || {};
    var padId = String(opts.id || 'pad_default');
    var label = String(opts.label || padId);
    var showNote = !!opts.showNote;
    var getRefNode = typeof opts.getRefNode === 'function' ? opts.getRefNode : null;
    var onChange = typeof opts.onChange === 'function' ? opts.onChange : null;

    var store = loadStore();
    var rec = store[padId] || {};
    var state = {
      ops: Array.isArray(rec.ops) ? rec.ops : [],
      idx: typeof rec.idx === 'number' ? Math.min(rec.idx, (rec.ops || []).length) : (rec.ops ? rec.ops.length : 0),
      paper: rec.paper || opts.defaultPaper || 'blank',
      note: rec.note || '',
      hIdx: 0,
      tool: 'pen', // 'pen' | 'era'
      color: globalPrefs.color || '#0f172a',
      size: globalPrefs.size || 'm',
      status: '自动保存已开启 · Ctrl+Z 撤回'
    };

    var root = document.createElement('div');
    root.className = 'psp-wrap';
    root.setAttribute('data-pad-id', padId);

    var bar = document.createElement('div');
    bar.className = 'psp-bar no-print';

    var stage = document.createElement('div');
    stage.className = 'psp-stage';
    stage.style.height = (opts.initialHeight || HEIGHTS[0]) + 'px';

    var canvas = document.createElement('canvas');
    var inkCanvas = document.createElement('canvas');
    stage.appendChild(canvas);

    var noteEl = null;
    if (showNote) {
      noteEl = document.createElement('textarea');
      noteEl.className = 'psp-note no-print';
      noteEl.rows = 1;
      noteEl.placeholder = '✍️ 可在此记录公式思路、易错提醒（自动保存）…';
      noteEl.value = state.note;
      noteEl.addEventListener('input', function () {
        state.note = noteEl.value;
        persist();
      });
    }

    var foot = document.createElement('div');
    foot.className = 'psp-foot no-print';
    var statusEl = document.createElement('span');
    var countEl = document.createElement('span');
    foot.appendChild(statusEl);
    foot.appendChild(countEl);

    root.appendChild(bar);
    root.appendChild(stage);
    if (noteEl) root.appendChild(noteEl);
    root.appendChild(foot);

    // 全屏浮层引用
    var fsOverlay = null, fsCanvas = null, fsInk = null, fsStage = null, fsBar = null, fsRo = null, fsNoteEl = null;

    function persist() {
      var db = loadStore();
      // 仅保留有效历史栈（截断过旧超出 MAX_STEPS 的记录）
      if (state.ops.length > MAX_STEPS) {
        var cut = state.ops.length - MAX_STEPS;
        state.ops = state.ops.slice(cut);
        state.idx = Math.max(0, state.idx - cut);
      }
      db[padId] = {
        ops: state.ops,
        idx: state.idx,
        paper: state.paper,
        note: state.note,
        t: Date.now()
      };
      saveStore(db);
      if (onChange) onChange(hasVisibleInk() || !!(state.note && state.note.trim()));
    }

    function hasVisibleInk() {
      var lastClear = -1;
      for (var i = 0; i < state.idx; i++) {
        if (state.ops[i] && state.ops[i].t === 'clear') lastClear = i;
      }
      for (var j = lastClear + 1; j < state.idx; j++) {
        if (state.ops[j] && state.ops[j].t === 'pen') return true;
      }
      return false;
    }

    function curSizeObj() {
      return SIZES.find(function (x) { return x.id === state.size; }) || SIZES[1];
    }

    function redraw() {
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      var rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        renderComposite(canvas, inkCanvas, state.paper, state.ops, state.idx, rect.width, rect.height, dpr);
      }
      if (fsCanvas && fsStage) {
        var frect = fsStage.getBoundingClientRect();
        if (frect.width > 0 && frect.height > 0) {
          renderComposite(fsCanvas, fsInk, state.paper, state.ops, state.idx, frect.width, frect.height, dpr);
        }
      }
      stage.classList.toggle('era', state.tool === 'era');
      if (fsStage) fsStage.classList.toggle('era', state.tool === 'era');
      updateToolbars();
    }

    function buildBarHTML(isFs) {
      var sz = curSizeObj();
      var nextH = HEIGHTS[(state.hIdx + 1) % HEIGHTS.length];
      var h = '';
      // 颜色组
      h += '<span class="psp-grp">';
      COLORS.forEach(function (c) {
        var on = (state.tool === 'pen' && state.color === c.hex);
        h += '<button type="button" class="psp-dot' + (on ? ' on' : '') + '" data-act="col" data-v="' + c.hex + '" style="background:' + c.hex + '" title="' + c.label + '"></button>';
      });
      h += '<button type="button" class="psp-btn' + (state.tool === 'era' ? ' on' : '') + '" data-act="era" title="橡皮擦（不擦底纹，可撤回）">⌫ 橡皮</button>';
      h += '</span>';

      // 粗细组
      h += '<span class="psp-grp">';
      SIZES.forEach(function (s) {
        h += '<button type="button" class="psp-btn' + (sz.id === s.id ? ' on' : '') + '" data-act="sz" data-v="' + s.id + '">' + s.label + '</button>';
      });
      h += '</span>';

      // 撤回 / 重做 / 清空
      h += '<span class="psp-grp">';
      h += '<button type="button" class="psp-btn" data-act="undo"' + (state.idx <= 0 ? ' disabled' : '') + ' title="撤回 (Ctrl+Z)">↶ 撤回</button>';
      h += '<button type="button" class="psp-btn" data-act="redo"' + (state.idx >= state.ops.length ? ' disabled' : '') + ' title="重做 (Ctrl+Shift+Z)">↷ 重做</button>';
      h += '<button type="button" class="psp-btn warn" data-act="clear" title="清空笔迹（点撤回可一键恢复）">清空</button>';
      h += '</span>';

      // 背景纸
      h += '<span class="psp-grp">';
      PAPERS.forEach(function (p) {
        h += '<button type="button" class="psp-btn' + (state.paper === p.id ? ' on' : '') + '" data-act="paper" data-v="' + p.id + '">' + p.label + '</button>';
      });
      h += '</span>';

      // 仅笔迹 + 高度/全屏 + 导出
      h += '<span class="psp-grp">';
      h += '<button type="button" class="psp-btn' + (globalPrefs.penOnly ? ' on' : '') + '" data-act="penonly" title="iPad Apple Pencil 防手掌误触：开启后忽略手指触控">✎ 仅笔迹</button>';
      if (!isFs) {
        h += '<button type="button" class="psp-btn" data-act="height" title="循环切换画布高度">↕ ' + nextH + '</button>';
        h += '<button type="button" class="psp-btn" data-act="fs" title="分屏对照题干放大书写（Esc 退出）">⤢ 分屏放大</button>';
      }
      h += '<button type="button" class="psp-btn" data-act="png" title="导出高清 PNG 图片发给老师">⬇ PNG</button>';
      h += '</span>';
      return h;
    }

    function bindBarEvents(container) {
      container.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          activeInstance = api;
          var act = b.getAttribute('data-act');
          var val = b.getAttribute('data-v');
          if (act === 'col') {
            state.tool = 'pen';
            state.color = val;
            globalPrefs.color = val;
            savePrefs(globalPrefs);
            redraw();
          } else if (act === 'era') {
            state.tool = (state.tool === 'era') ? 'pen' : 'era';
            redraw();
          } else if (act === 'sz') {
            state.size = val;
            globalPrefs.size = val;
            savePrefs(globalPrefs);
            redraw();
          } else if (act === 'undo') {
            api.undo();
          } else if (act === 'redo') {
            api.redo();
          } else if (act === 'clear') {
            api.clear();
          } else if (act === 'paper') {
            state.paper = val;
            state.status = '已切换背景纸（笔迹完整保留）';
            persist();
            redraw();
          } else if (act === 'penonly') {
            globalPrefs.penOnly = !globalPrefs.penOnly;
            savePrefs(globalPrefs);
            state.status = globalPrefs.penOnly ? '已开启「仅笔迹」：手指/手掌触控已屏蔽' : '已关闭「仅笔迹」：手指/鼠标/手写笔均可书写';
            allInstances.forEach(function (inst) { inst.refreshToolbar(); });
          } else if (act === 'height') {
            state.hIdx = (state.hIdx + 1) % HEIGHTS.length;
            stage.style.height = HEIGHTS[state.hIdx] + 'px';
            state.status = '画布高度已切换为 ' + HEIGHTS[state.hIdx] + 'px';
            redraw();
          } else if (act === 'fs') {
            api.openFullscreen();
          } else if (act === 'png') {
            api.exportPNG();
          }
        });
      });
    }

    function updateToolbars() {
      bar.innerHTML = buildBarHTML(false);
      bindBarEvents(bar);
      if (fsBar) {
        fsBar.innerHTML = buildBarHTML(true);
        bindBarEvents(fsBar);
      }
      statusEl.textContent = state.status;
      countEl.textContent = '步数 ' + state.idx + '/' + state.ops.length + (globalPrefs.penOnly ? ' · ✎仅笔迹' : '');
    }

    // ---------- 绑定指针书写逻辑（共用 inline 与 fullscreen 画布） ----------
    function attachPointer(targetCanvas, targetStage) {
      var drawing = false;
      var activePtrId = null;
      var curOp = null;

      function toLogical(e) {
        var rect = targetStage.getBoundingClientRect();
        var scaleToLogical = LOGICAL_W / Math.max(1, rect.width);
        var x = Math.round((e.clientX - rect.left) * scaleToLogical * 2) / 2;
        var y = Math.round((e.clientY - rect.top) * scaleToLogical * 2) / 2;
        return [x, y];
      }

      targetCanvas.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (globalPrefs.penOnly && e.pointerType === 'touch') return; // 防手掌误触
        e.preventDefault();
        activeInstance = api;
        drawing = true;
        activePtrId = e.pointerId;
        if (targetCanvas.setPointerCapture) {
          try { targetCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
        var sz = curSizeObj();
        var pt = toLogical(e);
        curOp = {
          t: state.tool === 'era' ? 'era' : 'pen',
          c: state.color,
          w: state.tool === 'era' ? sz.era : sz.pen,
          p: [pt]
        };
        // 截断 redo 尾部并压入当前笔画
        if (state.idx < state.ops.length) state.ops = state.ops.slice(0, state.idx);
        state.ops.push(curOp);
        state.idx = state.ops.length;
        state.status = state.tool === 'era' ? '橡皮擦除中…' : '书写中…';
        redraw();
      });

      targetCanvas.addEventListener('pointermove', function (e) {
        if (!drawing || e.pointerId !== activePtrId || !curOp) return;
        e.preventDefault();
        var pt = toLogical(e);
        var last = curOp.p[curOp.p.length - 1];
        var dx = pt[0] - last[0], dy = pt[1] - last[1];
        if (dx * dx + dy * dy < 0.8) return; // 过滤过密抖动点，既平滑又省存储
        curOp.p.push(pt);
        // 实时增量渲染（性能丝滑）
        var dpr = Math.min(window.devicePixelRatio || 1, 3);
        var rect = targetStage.getBoundingClientRect();
        renderComposite(targetCanvas, targetCanvas === canvas ? inkCanvas : fsInk, state.paper, state.ops, state.idx, rect.width, rect.height, dpr);
      });

      function endStroke(e) {
        if (!drawing || (activePtrId !== null && e.pointerId !== activePtrId)) return;
        drawing = false;
        activePtrId = null;
        curOp = null;
        state.status = '已自动保存 · Ctrl+Z 可撤回';
        persist();
        redraw();
      }
      targetCanvas.addEventListener('pointerup', endStroke);
      targetCanvas.addEventListener('pointercancel', endStroke);
    }

    attachPointer(canvas, stage);

    // 监听尺寸变化保持清晰
    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { redraw(); });
      ro.observe(stage);
    } else {
      window.addEventListener('resize', redraw);
    }

    var api = {
      el: root,
      id: padId,
      redraw: redraw,
      refreshToolbar: updateToolbars,
      isFullscreen: function () { return !!fsOverlay; },
      undo: function () {
        if (state.idx <= 0) return;
        state.idx--;
        state.status = '已撤回上一步';
        persist();
        redraw();
      },
      redo: function () {
        if (state.idx >= state.ops.length) return;
        state.idx++;
        state.status = '已重做';
        persist();
        redraw();
      },
      clear: function () {
        if (!hasVisibleInk() && state.idx > 0 && state.ops[state.idx - 1] && state.ops[state.idx - 1].t === 'clear') return;
        if (state.idx < state.ops.length) state.ops = state.ops.slice(0, state.idx);
        state.ops.push({ t: 'clear' });
        state.idx = state.ops.length;
        state.status = '已清空 · 点「撤回」可恢复';
        persist();
        redraw();
      },
      openFullscreen: function () {
        if (fsOverlay) return;
        var refNode = getRefNode ? getRefNode() : null;
        var hasRef = !!refNode;
        var defaultMode = hasRef ? (window.innerWidth >= 820 ? 'side' : 'stack') : 'full';
        var fsMode = hasRef ? (globalPrefs.fsLayout || defaultMode) : 'full';
        if (fsMode === 'side' && window.innerWidth < 680) fsMode = 'stack';
        var splitPct = fsMode === 'side' ? 42 : 38;

        fsOverlay = document.createElement('div');
        fsOverlay.className = 'psp-fs no-print';
        var card = document.createElement('div');
        card.className = 'psp-fs-card';

        var head = document.createElement('div');
        head.className = 'psp-fs-head';
        var layoutBtns = hasRef
          ? '<div class="psp-fs-seg" role="group" aria-label="分屏视图">' +
              '<button type="button" data-fsmode="side">◫ 左右分屏</button>' +
              '<button type="button" data-fsmode="stack">⬓ 上下分屏</button>' +
              '<button type="button" data-fsmode="full">⬜ 纯画板</button>' +
            '</div>'
          : '';
        head.innerHTML = '<span>✎ 分屏矢量草稿板 · ' + label.replace(/</g, '&lt;') + '</span>' +
          '<div class="psp-fs-acts">' + layoutBtns +
          '<button type="button" class="psp-btn on" id="psp-fs-done">✓ 完成并返回</button></div>';

        var body = document.createElement('div');
        body.className = 'psp-fs-body mode-' + fsMode;

        var refPane = document.createElement('div');
        refPane.className = 'psp-fs-ref';
        if (refNode) {
          var tag = document.createElement('div');
          tag.className = 'psp-fs-ref-tag';
          tag.textContent = '📋 题干与图示对照 · 可滚动查看（拖动中间分隔条可调宽度）';
          refPane.appendChild(tag);
          refPane.appendChild(refNode);
        }

        var resizer = document.createElement('div');
        resizer.className = 'psp-fs-resizer';
        resizer.title = '拖动调整题目区与草稿板比例';

        var drawPane = document.createElement('div');
        drawPane.className = 'psp-fs-draw';
        fsBar = document.createElement('div');
        fsBar.className = 'psp-bar';
        fsStage = document.createElement('div');
        fsStage.className = 'psp-fs-stage';
        fsCanvas = document.createElement('canvas');
        fsInk = document.createElement('canvas');
        fsStage.appendChild(fsCanvas);
        drawPane.appendChild(fsBar);
        drawPane.appendChild(fsStage);

        if (showNote) {
          fsNoteEl = document.createElement('textarea');
          fsNoteEl.className = 'psp-note';
          fsNoteEl.rows = 1;
          fsNoteEl.placeholder = '✍️ 同步记录公式思路、易错提醒（自动保存）…';
          fsNoteEl.value = state.note;
          fsNoteEl.addEventListener('input', function () {
            state.note = fsNoteEl.value;
            if (noteEl) noteEl.value = state.note;
            persist();
          });
          drawPane.appendChild(fsNoteEl);
        }

        body.appendChild(refPane);
        body.appendChild(resizer);
        body.appendChild(drawPane);
        card.appendChild(head);
        card.appendChild(body);
        fsOverlay.appendChild(card);
        document.body.appendChild(fsOverlay);

        function applyFsMode(m, saveChoice) {
          fsMode = m;
          body.className = 'psp-fs-body mode-' + m;
          if (m === 'side') refPane.style.flexBasis = splitPct + '%';
          else if (m === 'stack') refPane.style.flexBasis = Math.min(splitPct, 52) + '%';
          head.querySelectorAll('[data-fsmode]').forEach(function (b) {
            b.classList.toggle('on', b.getAttribute('data-fsmode') === m);
          });
          if (saveChoice) {
            globalPrefs.fsLayout = m;
            savePrefs(globalPrefs);
          }
          requestAnimationFrame(redraw);
        }

        head.querySelectorAll('[data-fsmode]').forEach(function (b) {
          b.addEventListener('click', function () { applyFsMode(b.getAttribute('data-fsmode'), true); });
        });
        head.querySelector('#psp-fs-done').addEventListener('click', api.closeFullscreen);

        // 拖动分隔条实时调节分屏比例
        var dragging = false;
        resizer.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          dragging = true;
          resizer.classList.add('drag');
          if (resizer.setPointerCapture) try { resizer.setPointerCapture(e.pointerId); } catch (_) {}
        });
        resizer.addEventListener('pointermove', function (e) {
          if (!dragging) return;
          var br = body.getBoundingClientRect();
          if (fsMode === 'side' && br.width > 0) {
            splitPct = Math.max(22, Math.min(65, ((e.clientX - br.left) / br.width) * 100));
            refPane.style.flexBasis = splitPct.toFixed(1) + '%';
          } else if (fsMode === 'stack' && br.height > 0) {
            splitPct = Math.max(20, Math.min(65, ((e.clientY - br.top) / br.height) * 100));
            refPane.style.flexBasis = splitPct.toFixed(1) + '%';
          }
          redraw();
        });
        function endDrag() {
          if (!dragging) return;
          dragging = false;
          resizer.classList.remove('drag');
          redraw();
        }
        resizer.addEventListener('pointerup', endDrag);
        resizer.addEventListener('pointercancel', endDrag);

        attachPointer(fsCanvas, fsStage);
        if (window.ResizeObserver) {
          fsRo = new ResizeObserver(function () { redraw(); });
          fsRo.observe(fsStage);
        }
        activeInstance = api;
        applyFsMode(fsMode, false);
      },
      closeFullscreen: function () {
        if (!fsOverlay) return;
        if (fsRo) { fsRo.disconnect(); fsRo = null; }
        fsOverlay.remove();
        fsOverlay = fsCanvas = fsInk = fsStage = fsBar = fsNoteEl = null;
        redraw();
      },
      exportPNG: function () {
        var rect = stage.getBoundingClientRect();
        var outW = Math.max(800, Math.round(rect.width || 800));
        var outH = Math.max(320, Math.round(rect.height || 340));
        // 若笔迹超出当前矮画布，自动拓展导出高度以完整包含所有笔迹
        var maxY = 0;
        var lastClear = -1;
        for (var i = 0; i < state.idx; i++) if (state.ops[i] && state.ops[i].t === 'clear') lastClear = i;
        for (var j = lastClear + 1; j < state.idx; j++) {
          var pts = (state.ops[j] && state.ops[j].p) || [];
          for (var k = 0; k < pts.length; k++) if (pts[k][1] > maxY) maxY = pts[k][1];
        }
        var logicalNeededH = Math.ceil((maxY + 36) * (outW / LOGICAL_W));
        if (logicalNeededH > outH) outH = logicalNeededH;

        var exp = document.createElement('canvas');
        var expInk = document.createElement('canvas');
        var dpr = 2;
        renderComposite(exp, expInk, state.paper, state.ops, state.idx, outW, outH, dpr);
        var ectx = exp.getContext('2d');
        ectx.save();
        ectx.fillStyle = 'rgba(100,116,139,0.72)';
        ectx.font = '600 ' + (13 * dpr) + 'px "Microsoft YaHei", sans-serif';
        ectx.textAlign = 'right';
        ectx.fillText('Cindy · ' + label, exp.width - 14 * dpr, exp.height - 10 * dpr);
        ectx.restore();

        var a = document.createElement('a');
        a.href = exp.toDataURL('image/png');
        a.download = 'cindy-phy-sketch-' + padId.replace(/[^a-zA-Z0-9_-]+/g, '_') + '.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        state.status = '已导出高清草稿图 PNG';
        updateToolbars();
      },
      destroy: function () {
        api.closeFullscreen();
        if (ro) ro.disconnect();
        allInstances.delete(api);
        if (activeInstance === api) activeInstance = null;
      }
    };

    allInstances.add(api);
    requestAnimationFrame(redraw);
    return api;
  }

  function cloneCleanRef(src) {
    if (!src) return null;
    var c = src.cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
    c.querySelectorAll('.canvas-shell,.psp-wrap,.mini-check-group,.qc-actions,.hidden,.answrap,.qfoot').forEach(function (el) { el.remove(); });
    // 保留当前已填数值供对照，但禁用交互避免误改克隆节点
    var origFields = src.querySelectorAll('input,select,textarea');
    var cloneFields = c.querySelectorAll('input,select,textarea');
    for (var i = 0; i < cloneFields.length; i++) {
      if (origFields[i]) cloneFields[i].value = origFields[i].value;
      cloneFields[i].disabled = true;
    }
    return c;
  }

  // ---------- 一键升级工作纸里已有的全部 .canvas-shell ----------
  function upgradeWorksheetShells(chapterKey) {
    var shells = Array.from(document.querySelectorAll('.canvas-shell'));
    shells.forEach(function (shell, idx) {
      if (shell.dataset.pspUpgraded === '1') return;
      shell.dataset.pspUpgraded = '1';
      var oldCanvas = shell.querySelector('canvas.draw-pad');
      var initH = oldCanvas ? Math.max(190, Math.min(340, parseInt(oldCanvas.getAttribute('height'), 10) || 190)) : 190;
      var padId = 'ws_' + (chapterKey || 'page') + '_pad' + (idx + 1);
      var pad = createPad({
        id: padId,
        label: (chapterKey || 'Worksheet') + ' · 画板 #' + (idx + 1),
        initialHeight: initH,
        defaultPaper: 'grid',
        showNote: false,
        getRefNode: function () {
          var scope = shell.closest('.quick-check') || shell.closest('.part-block') || shell.parentElement;
          return cloneCleanRef(scope);
        }
      });
      shell.innerHTML = '';
      shell.style.border = 'none';
      shell.style.padding = '0';
      shell.style.background = 'transparent';
      shell.appendChild(pad.el);
    });
  }

  window.PhySketchpad = {
    _v: 2,
    DATA_KEY: DATA_KEY,
    PREF_KEY: PREF_KEY,
    create: createPad,
    cloneCleanRef: cloneCleanRef,
    hasSavedContent: hasSavedContent,
    upgradeWorksheetShells: upgradeWorksheetShells
  };
})();
