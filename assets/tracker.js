// 全站学习时长与内容自动记录器（智能防挂机 · 题库 × 工作纸 × 词汇通用）
(function () {
  if (window.STUDY && window.STUDY._ready) return;

  var LOG_KEY = 'hkdse_phy_studylog_v1';
  var IDLE_LIMIT_MS = 120000; // 2 分钟无操作自动暂停计时，防止挂机虚增时长
  var TICK_SEC = 5;           // 每 5 秒统计一次

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function timeHM(d) {
    d = d || new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function loadLog() {
    var obj = null;
    try { obj = JSON.parse(localStorage.getItem(LOG_KEY) || '{}'); } catch (e) { obj = {}; }
    if (!obj || typeof obj !== 'object') obj = {};
    if (!obj.days || typeof obj.days !== 'object') obj.days = {};
    obj.v = 1;
    return obj;
  }

  function saveLog(obj) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(obj)); } catch (e) {}
  }

  function ensureDay(log, dk) {
    if (!log.days[dk]) {
      log.days[dk] = {
        qbSec: 0,
        wsSec: 0,
        vocabSec: 0,
        sessions: 0,
        firstAt: '',
        lastAt: '',
        items: {},
        words: []
      };
    }
    var d = log.days[dk];
    if (!d.items) d.items = {};
    if (!Array.isArray(d.words)) d.words = [];
    return d;
  }

  function ensureItem(day, id, meta) {
    if (!day.items[id]) {
      day.items[id] = {
        kind: meta.kind || 'qb',
        bookId: meta.bookId || '',
        bookTitle: meta.bookTitle || '',
        ch: meta.ch || '',
        chTitle: meta.chTitle || '',
        href: meta.href || '',
        sec: 0,
        doneCodes: [],
        okCodes: [],
        failCodes: [],
        starCodes: [],
        wsFilled: 0,
        wsTotal: 0,
        wsCorrect: 0,
        wsChecked: 0
      };
    }
    var it = day.items[id];
    if (meta.bookTitle && !it.bookTitle) it.bookTitle = meta.bookTitle;
    if (meta.chTitle && !it.chTitle) it.chTitle = meta.chTitle;
    if (meta.href && !it.href) it.href = meta.href;
    if (!Array.isArray(it.doneCodes)) it.doneCodes = [];
    if (!Array.isArray(it.okCodes)) it.okCodes = [];
    if (!Array.isArray(it.failCodes)) it.failCodes = [];
    if (!Array.isArray(it.starCodes)) it.starCodes = [];
    return it;
  }

  function addUnique(arr, val) {
    if (val && arr.indexOf(val) < 0) arr.push(val);
  }

  // 检测当前页面类型与归属章节
  function detectContext() {
    var p = (location.pathname || '').replace(/\\/g, '/');
    var rootPrefix = '';
    if (p.indexOf('/books/') >= 0) rootPrefix = '../../';
    else if (p.indexOf('/worksheets/') >= 0) rootPrefix = '../';

    if(p.endsWith('/final.html'))return {mode:'qb',rootPrefix:'',itemId:'f5:final',meta:{kind:'exam',bookId:'final',ch:'Paper 1',bookTitle:'F5 期末复习',chTitle:'期末物理 · 双语真题冲刺',href:'final.html'}}
    if(p.endsWith('/formula-hub.html'))return {mode:'vocab',rootPrefix:'',itemId:'hub:formula',meta:{kind:'vocab',bookId:'hub',ch:'Formula Hub',bookTitle:'常数与跨册公式专馆',chTitle:'HKDSE 常数表 × 公式串联 × 电磁特训',href:'formula-hub.html'}}
    // 1. 题库章节页
    if (window.__CH__ && window.__BOOK_ID__) {
      var b = (window.BOOKS_MAP && window.BOOKS_MAP[window.__BOOK_ID__]) || null;
      var meta = window.__CH__.meta || {};
      var chCode = meta.ch || '';
      return {
        mode: 'qb',
        rootPrefix: rootPrefix || '../../',
        itemId: 'qb:' + window.__BOOK_ID__ + '/' + chCode,
        meta: {
          kind: 'qb',
          bookId: window.__BOOK_ID__,
          bookTitle: b ? b.title : window.__BOOK_ID__,
          ch: chCode,
          chTitle: (meta.no ? ('第 ' + parseInt(meta.no, 10) + ' 章 · ') : '') + (meta.cn || chCode),
          href: 'books/' + window.__BOOK_ID__ + '/' + chCode + '.html'
        }
      };
    }

    // 2. 课堂工作纸页
    var wsCh = document.body && document.body.dataset ? document.body.dataset.chapter : '';
    if (wsCh) {
      var h1 = document.querySelector('.ws-ch-title');
      var titleZh = h1 ? (h1.getAttribute('data-zh') || h1.textContent || '').trim() : wsCh;
      var seriesEl = document.querySelector('.ws-series');
      var seriesZh = seriesEl ? (seriesEl.getAttribute('data-zh') || '').trim() : '';
      var bookTitle = '';
      var bm = seriesZh.match(/第[一二三四五]册|选修\s*E[1-4]|Book\s*\w+/i);
      if (bm) bookTitle = bm[0];
      if (!bookTitle) {
        if (/^b1/.test(wsCh)) bookTitle = '热学与气体';
        else if (/^b2/.test(wsCh)) bookTitle = '力与运动';
        else if (/^b3/.test(wsCh)) bookTitle = '波动、光与声';
        else if (/^ch\d/.test(wsCh)) bookTitle = '电学与磁学';
        else if (/^b5/.test(wsCh)) bookTitle = '放射现象与核能';
        else if (/^e1/.test(wsCh)) bookTitle = '天文学和航天科学';
        else if (/^e2/.test(wsCh)) bookTitle = '原子世界';
        else if (/^e3/.test(wsCh)) bookTitle = '能量与能源使用';
        else if (/^e4/.test(wsCh)) bookTitle = '医学物理';
      }
      var file = p.split('/').pop() || (wsCh + '.html');
      return {
        mode: 'ws',
        rootPrefix: rootPrefix || '../',
        itemId: 'ws:' + wsCh,
        meta: {
          kind: 'ws',
          bookId: wsCh,
          bookTitle: bookTitle || '课堂工作纸',
          ch: wsCh,
          chTitle: titleZh.replace(/\s+/g, ' ').slice(0, 42),
          href: 'worksheets/' + file
        }
      };
    }

    // 3. 词汇表页
    if (/vocab\.html$/i.test(p)) {
      return {
        mode: 'vocab',
        rootPrefix: rootPrefix,
        itemId: 'vocab:all',
        meta: {
          kind: 'vocab',
          bookId: 'vocab',
          bookTitle: '全册词汇表',
          ch: 'vocab',
          chTitle: '物理词汇与生词本复习',
          href: 'vocab.html'
        }
      };
    }

    // 4. 其它页面（首页 / 报告页 / 书册目录页）：不计入有效做题/工作纸时长，但提供工具函数
    return {
      mode: 'hub',
      rootPrefix: rootPrefix,
      itemId: null,
      meta: null
    };
  }

  var ctx = detectContext();
  var lastActiveAt = Date.now();
  var sessionCounted = false;

  function markActive() {
    lastActiveAt = Date.now();
  }

  function touchDayTimestamps(day) {
    var hm = timeHM();
    if (!day.firstAt) day.firstAt = hm;
    day.lastAt = hm;
    if (!sessionCounted) {
      day.sessions = (day.sessions || 0) + 1;
      sessionCounted = true;
    }
  }

  function formatMin(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    if (sec === 0) return '0 分钟';
    if (sec < 60) return sec + ' 秒';
    var m = Math.round(sec / 60);
    if (m < 60) return m + ' 分钟';
    var h = Math.floor(m / 60);
    var r = m % 60;
    return r ? (h + ' 小时 ' + r + ' 分') : (h + ' 小时');
  }

  function formatShort(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    if (sec === 0) return '0分';
    if (sec < 60) return '<1分';
    var m = Math.floor(sec / 60);
    if (m < 60) return m + '分';
    var h = Math.floor(m / 60);
    var r = m % 60;
    return h + 'h' + (r ? r + 'm' : '');
  }

  function dayTotalSec(day) {
    if (!day) return 0;
    return (day.qbSec || 0) + (day.wsSec || 0) + (day.vocabSec || 0);
  }

  function getStreak(log) {
    log = log || loadLog();
    var streak = 0;
    var d = new Date();
    // 如果今天还没开始，允许从昨天起算连续打卡（避免早上刚起床看到 0 天打击积极性）
    var todaySec = dayTotalSec(log.days[dateKey(d)]);
    var todayHasActivity = todaySec >= 10 || (log.days[dateKey(d)] && Object.keys(log.days[dateKey(d)].items || {}).length > 0);
    if (!todayHasActivity) {
      d.setDate(d.getDate() - 1);
    }
    for (var i = 0; i < 400; i++) {
      var dk = dateKey(d);
      var info = log.days[dk];
      var active = info && (dayTotalSec(info) >= 10 || Object.keys(info.items || {}).length > 0);
      if (!active) break;
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  function tick() {
    if (ctx.mode === 'hub') return;
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastActiveAt > IDLE_LIMIT_MS) return;

    var log = loadLog();
    var dk = dateKey();
    var day = ensureDay(log, dk);
    touchDayTimestamps(day);

    if (ctx.mode === 'qb') day.qbSec += TICK_SEC;
    else if (ctx.mode === 'ws') day.wsSec += TICK_SEC;
    else if (ctx.mode === 'vocab') day.vocabSec += TICK_SEC;

    if (ctx.itemId && ctx.meta) {
      var it = ensureItem(day, ctx.itemId, ctx.meta);
      it.sec += TICK_SEC;
    }
    saveLog(log);
    updateLivePill(day);
  }

  // 右下角轻量悬浮学习计时胶囊（点击直达日报/周报，不遮挡正文，打印自动隐藏）
  var pillEl = null;
  function mountLivePill() {
    if (ctx.mode === 'hub') return;
    if (document.getElementById('study-live-pill')) return;
    var a = document.createElement('a');
    a.id = 'study-live-pill';
    a.className = 'no-print';
    a.href = ctx.rootPrefix + 'report.html';
    a.title = '查看今日学习统计与鼓励式日报 / 周报';
    a.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:85;display:inline-flex;align-items:center;gap:6px;' +
      'padding:6px 12px;border-radius:999px;background:rgba(21,32,43,.86);color:#fff;font-size:12px;' +
      'font-family:"Microsoft YaHei","PingFang SC",sans-serif;text-decoration:none;backdrop-filter:blur(6px);' +
      'box-shadow:0 6px 20px -8px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.12);transition:transform .15s,opacity .15s;opacity:.9;';
    a.addEventListener('mouseenter', function () { a.style.opacity = '1'; a.style.transform = 'translateY(-1px)'; });
    a.addEventListener('mouseleave', function () { a.style.opacity = '.9'; a.style.transform = 'none'; });
    document.body.appendChild(a);
    pillEl = a;
    var log = loadLog();
    updateLivePill(log.days[dateKey()]);
  }

  function updateLivePill(day) {
    if (!pillEl) return;
    var sec = dayTotalSec(day);
    pillEl.innerHTML = '<span style="width:7px;height:7px;border-radius:50%;background:#34d399;display:inline-block"></span>' +
      '今日 ' + formatShort(sec) + ' · 日报';
  }

  var api = {
    _ready: true,
    LOG_KEY: LOG_KEY,
    dateKey: dateKey,
    loadLog: loadLog,
    saveLog: saveLog,
    dayTotalSec: dayTotalSec,
    formatMin: formatMin,
    formatShort: formatShort,
    getStreak: getStreak,

    recordQB: function (action, code) {
      markActive();
      if (!ctx.itemId || ctx.mode !== 'qb') return;
      var log = loadLog();
      var day = ensureDay(log, dateKey());
      touchDayTimestamps(day);
      var it = ensureItem(day, ctx.itemId, ctx.meta);
      if (action === 'ok') {
        addUnique(it.doneCodes, code);
        addUnique(it.okCodes, code);
        var fi = it.failCodes.indexOf(code);
        if (fi >= 0) it.failCodes.splice(fi, 1);
      } else if (action === 'fail') {
        addUnique(it.doneCodes, code);
        addUnique(it.failCodes, code);
        var oi = it.okCodes.indexOf(code);
        if (oi >= 0) it.okCodes.splice(oi, 1);
      } else if (action === 'star') {
        addUnique(it.starCodes, code);
      } else if (action === 'ans') {
        // 仅记录浏览活跃
      }
      saveLog(log);
      updateLivePill(day);
    },

    recordWS: function (filled, total, correct, checked) {
      markActive();
      if (!ctx.itemId || ctx.mode !== 'ws') return;
      var log = loadLog();
      var day = ensureDay(log, dateKey());
      touchDayTimestamps(day);
      var it = ensureItem(day, ctx.itemId, ctx.meta);
      it.wsFilled = Math.max(it.wsFilled || 0, filled || 0);
      if (total) it.wsTotal = total;
      if (checked !== undefined && checked !== null) {
        it.wsChecked = Math.max(it.wsChecked || 0, checked || 0);
        it.wsCorrect = Math.max(it.wsCorrect || 0, correct || 0);
      }
      saveLog(log);
      updateLivePill(day);
    },

    recordWord: function (word) {
      markActive();
      if (!word) return;
      var log = loadLog();
      var day = ensureDay(log, dateKey());
      touchDayTimestamps(day);
      addUnique(day.words, String(word).toLowerCase());
      saveLog(log);
      updateLivePill(day);
    }
  };

  window.STUDY = api;

  // 消费在脚本加载前缓存的事件队列
  if (Array.isArray(window.__STUDY_Q__)) {
    window.__STUDY_Q__.forEach(function (ev) {
      if (ev && api[ev[0]]) api[ev[0]].apply(api, ev.slice(1));
    });
    window.__STUDY_Q__ = [];
  }

  // 监听用户活跃行为
  if (ctx.mode !== 'hub') {
    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'input', 'pointerdown'].forEach(function (ev) {
      window.addEventListener(ev, markActive, { passive: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') markActive();
    });
    setInterval(tick, TICK_SEC * 1000);

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountLivePill);
    else mountLivePill();
  }
})();
